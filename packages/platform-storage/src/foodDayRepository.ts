import { carryKey } from './carriedColumns'
import { saveLogIn } from './checkInRepository'
import { readOtherPhoneSeen } from './otherPhone'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { enqueueSyncChange } from './syncOutboxRepository'
import type { FoodDayLog, FoodDayRecord, FoodDaySyncRecord, SqlDatabase, SyncOperation } from './types'

type FoodDayRow = {
  id: string
  day: string
  good_groups: string
  limit_groups: string
  // Null only on a tombstone (CHECK (deleted = 1 OR source IS NOT NULL), migration 10).
  source: FoodDayRecord['source'] | null
  alcohol_grams: number
  log_count: number
  logged_on_other_phone: 0 | 1
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

// A live row: the table's CHECK makes source present.
type LiveFoodDayRow = FoodDayRow & { source: FoodDayRecord['source'] }

type LocalOnlyColumns = Pick<FoodDayRow, 'alcohol_grams' | 'log_count'>

export type SaveFoodDayOptions = {
  updatedAt: string
  // The ID for a day's first record. An existing live record keeps its ID.
  newId: () => string
  // This install's device id, written to device_id for sync. Left unchanged when not given.
  deviceId?: string | null
}

/** How a log fills in the day's check-in (RF-312). */
export type LogCheckIn = {
  // The log also says how many drinks there were: with an alcoholic drink, and while the person is asked about alcohol.
  fillsDrinks: boolean
  // The number of drinks for grams of alcohol, rounded.
  drinksFor: (alcoholGrams: number) => number
}

export type FoodDayRepository = {
  // The day's confirmed AI results, or null when nothing was confirmed that day.
  loadDay: (day: string) => Promise<FoodDayRecord | null>
  // Days from `fromDay` to `toDay` (inclusive, "YYYY-MM-DD"), oldest first.
  listDays: (fromDay: string, toDay: string) => Promise<FoodDayRecord[]>
  // One confirmed log ("Looks right"): its groups join the day's groups and its grams are added. Returns the day.
  // Queues the record for sync in the same transaction (an insert for the day's first log, else an update).
  // Without a valid health agreement (RF-250) a log with alcohol above 0 g throws `healthConsentRequired`, its food too. One
  // without alcohol is stored, on this phone only, as sync sends nothing then.
  // With `checkIn`, the log also goes into the day's check-in, in the same transaction: both or neither, so that the next log
  // can add only its own drinks. A number of drinks for a log of 0 g is left out without a valid agreement.
  addLog: (day: string, log: FoodDayLog, options: SaveFoodDayOptions & { checkIn?: LogCheckIn }) => Promise<FoodDayRecord>

  // For the sync store (platform-sync SyncStore), like the check-in repository. Records in the wire format
  // (day, groups, source), tombstones included. `alcohol_grams`, `log_count` and `logged_on_other_phone` never leave.
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, FoodDaySyncRecord>>
  // Writes records as given (the merge already happened); local-only columns are kept. A live record for a day
  // that already has another live record locally: skipped if that one has unpushed changes, otherwise the local
  // one becomes a tombstone and its grams and log count move to the incoming record (they are this phone's logs).
  // Marks the day as logged on another phone (RF-157): a record that is new here or comes back, or that names another
  // phone than the row here. Also when the server says that several phones logged the day, whatever name it carries;
  // from a server that doesn't say, every record once another phone uses the account (RF-267). The mark stays until the
  // row is deleted.
  putSyncRecords: (records: readonly FoodDaySyncRecord[]) => Promise<void>
  // Tombstones without queueing anything (the server no longer has these records).
  markDeleted: (ids: readonly string[]) => Promise<void>
  // Hard-deletes records the server never had under these ids (a rekeyed insert); their local-only columns are
  // carried over to the next record written for the same day, or to the tombstone of that day which a sync write
  // revives. With `mergeInto` (the server's record for the day, already on the phone) and that record live, they go
  // onto it now, but only when it has no meal logs on this phone (log_count 0); one that has is never replaced. The
  // mark of another phone's logs always goes onto it (RF-157). An
  // older carry for the day is used when the removed record has no logs. A tombstone target holds no local-only
  // values (the tombstone trigger), so they are carried until its revival. Nothing is queued: these columns never
  // sync (RF-114).
  removeRecords: (ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  listIds: () => Promise<string[]>
}

export const foodDaySyncTable = 'food_days'

const fromJson = (value: string): string[] => {
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: LiveFoodDayRow): FoodDayRecord => ({
  id: row.id,
  day: row.day,
  goodGroups: fromJson(row.good_groups),
  limitGroups: fromJson(row.limit_groups),
  source: row.source,
  alcoholGrams: row.alcohol_grams,
  logCount: row.log_count,
  loggedOnOtherPhone: row.logged_on_other_phone === 1,
  updatedAt: row.updated_at,
})

// Only what the backend `food_days` table holds (apps/backend migration 20261128100200).
const toFoodDaySyncRecord = (row: FoodDayRow): FoodDaySyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  day: row.day,
  goodGroups: fromJson(row.good_groups),
  limitGroups: fromJson(row.limit_groups),
  source: row.source,
})

const union = (current: readonly string[], added: readonly string[]): string[] => [...new Set([...current, ...added])]

// Grams are kept unrounded (snap-confirm 5.1), only bounded so one wrong value cannot break the CHECK.
const maxAlcoholGrams = 2000

const selectColumns = 'id, day, good_groups, limit_groups, source, alcohol_grams, log_count, logged_on_other_phone, updated_at, deleted, device_id'

const placeholders = (count: number) => Array.from({ length: count }, () => '?').join(', ')

const dayCarryKey = (day: string) => carryKey(foodDaySyncTable, day)

const rowById = (db: SqlDatabase, id: string) => db.getFirst<FoodDayRow>(`SELECT ${selectColumns} FROM food_days WHERE id = ?`, [id])

const liveRow = (db: SqlDatabase, day: string) =>
  db.getFirst<LiveFoodDayRow>(`SELECT ${selectColumns} FROM food_days WHERE day = ? AND deleted = 0`, [day])

const queueRow = async (db: SqlDatabase, id: string, operation: SyncOperation) => {
  const row = await rowById(db, id)
  if (row) await enqueueSyncChange(db, foodDaySyncTable, toFoodDaySyncRecord(row), operation)
}

const isPending = async (db: SqlDatabase, id: string) =>
  (await db.getFirst('SELECT 1 AS pending FROM sync_outbox WHERE table_name = ? AND record_id = ?', [foodDaySyncTable, id])) !== null

const markOtherPhone = (db: SqlDatabase, id: string) => db.run('UPDATE food_days SET logged_on_other_phone = 1 WHERE id = ?', [id])

const takeCarried = async (db: SqlDatabase, day: string): Promise<LocalOnlyColumns | null> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  if (!row) return null
  await db.run('DELETE FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  return JSON.parse(row.value) as LocalOnlyColumns
}

type LocalColumns = { carried: LocalOnlyColumns | null; isFromOtherPhone: boolean }

const upsertSyncRecord = (db: SqlDatabase, record: FoodDaySyncRecord, { carried, isFromOtherPhone }: LocalColumns) =>
  db.run(
    `INSERT INTO food_days (id, day, good_groups, limit_groups, source, alcohol_grams, log_count, logged_on_other_phone, updated_at, deleted, device_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET day = excluded.day, good_groups = excluded.good_groups, limit_groups = excluded.limit_groups,
       source = excluded.source, logged_on_other_phone = max(logged_on_other_phone, excluded.logged_on_other_phone), updated_at = excluded.updated_at, deleted = excluded.deleted, device_id = excluded.device_id`,
    [
      record.id,
      record.day,
      JSON.stringify(union([], record.goodGroups)),
      JSON.stringify(union([], record.limitGroups)),
      record.source,
      carried?.alcohol_grams ?? 0,
      carried?.log_count ?? 0,
      isFromOtherPhone ? 1 : 0,
      record.updatedAt,
      record.deleted ? 1 : 0,
      record.deviceId,
    ],
  )

// Typed reads and writes for the AI meal results. Everything stays in the encrypted database on the phone; the
// day's groups and source are queued in sync_outbox and leave the phone only through sync (health-data consent).
export const createFoodDayRepository = (
  db: SqlDatabase,
  { checkHealthAgreement = checkLatestHealthAnswer }: Pick<HealthRepositoryOptions, 'checkHealthAgreement'> = {},
): FoodDayRepository => {
  const listDays = async (fromDay: string, toDay: string): Promise<FoodDayRecord[]> => {
    const rows = await db.getAll<LiveFoodDayRow>(
      `SELECT ${selectColumns} FROM food_days WHERE deleted = 0 AND day BETWEEN ? AND ? ORDER BY day`,
      [fromDay, toDay],
    )
    return rows.map(toRecord)
  }
  const loadDay = async (day: string) => (await listDays(day, day))[0] ?? null

  const putOne = async (transaction: SqlDatabase, record: FoodDaySyncRecord, isOtherPhoneSeen: boolean) => {
    const existing = await rowById(transaction, record.id)
    // A revived tombstone has no logs on this phone (the tombstone trigger emptied them), like a new row (RF-114).
    const revives = existing?.deleted === 1 && !record.deleted
    const takesLocal = !existing || revives
    let carried: LocalOnlyColumns | null = null
    if (!record.deleted) {
      const other = await liveRow(transaction, record.day)
      if (other && other.id !== record.id) {
        if (await isPending(transaction, other.id)) {
          await markOtherPhone(transaction, other.id)
          return
        }
        await transaction.run('UPDATE food_days SET deleted = 1 WHERE id = ?', [other.id])
        // A replaced row with no logs gives nothing, so the day's carry is still taken below.
        carried = takesLocal && other.log_count > 0 ? { alcohol_grams: other.alcohol_grams, log_count: other.log_count } : null
      }
    }
    if (takesLocal && !carried) carried = await takeCarried(transaction, record.day)
    // Also when this phone's own logs move onto the record and it names this phone: when both phones logged the day, the
    // server writes this phone's name onto the other phone's row.
    const isNewOrOtherName = takesLocal || record.deviceId === null || record.deviceId !== existing.device_id
    // A server from before `several_phones` can't say it, so once another phone is known every day may be such a day (RF-267).
    const isFromOtherPhone = isNewOrOtherName || (record.severalPhones ?? isOtherPhoneSeen)
    await upsertSyncRecord(transaction, record, { carried, isFromOtherPhone })
    if (revives && carried) {
      await transaction.run('UPDATE food_days SET alcohol_grams = ?, log_count = ? WHERE id = ? AND log_count = 0', [
        carried.alcohol_grams,
        carried.log_count,
        record.id,
      ])
    }
  }

  return {
    loadDay,
    listDays,
    addLog: async (day, log, { updatedAt, newId, deviceId, checkIn }) => {
      if (!Number.isFinite(log.alcoholGrams) || log.alcoholGrams < 0) throw new Error('alcoholGrams must be a number of 0 or more')
      // Read back inside the transaction: whatever fails here, nothing was stored, so "wasn't saved" is true and a second
      // try never counts the meal twice.
      let saved: FoodDayRecord | null = null
      const finish = async (transaction: SqlDatabase, gramsBefore: number) => {
        const row = await liveRow(transaction, day)
        if (!row) throw new Error('food day was not saved')
        if (checkIn) {
          const fillsDrinks = checkIn.fillsDrinks && (await checkHealthAgreement(transaction)) === null
          const ownDrinks = fillsDrinks ? { before: checkIn.drinksFor(gramsBefore), after: checkIn.drinksFor(row.alcohol_grams) } : undefined
          await saveLogIn(transaction, day, { goodGroups: log.goodGroups, limitGroups: log.limitGroups, ownDrinks }, { updatedAt, newId, deviceId })
        }
        saved = toRecord(row)
      }
      await db.transaction(async (transaction) => {
        if (log.alcoholGrams > 0) await requireHealthAgreement(transaction, checkHealthAgreement)
        const existing = await liveRow(transaction, day)
        if (!existing) {
          const id = newId()
          const carried = await takeCarried(transaction, day)
          await transaction.run(
            `INSERT INTO food_days (id, day, good_groups, limit_groups, source, alcohol_grams, log_count, logged_on_other_phone, updated_at, device_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              day,
              JSON.stringify(union([], log.goodGroups)),
              JSON.stringify(union([], log.limitGroups)),
              log.source,
              Math.min(maxAlcoholGrams, (carried?.alcohol_grams ?? 0) + log.alcoholGrams),
              (carried?.log_count ?? 0) + 1,
              // Values are carried only for a day the server has from another phone.
              carried ? 1 : 0,
              updatedAt,
              deviceId ?? null,
            ],
          )
          await queueRow(transaction, id, 'insert')
          await finish(transaction, carried?.alcohol_grams ?? 0)
          return
        }
        const current = toRecord(existing)
        await transaction.run(
          `UPDATE food_days SET good_groups = ?, limit_groups = ?, source = ?, alcohol_grams = ?, log_count = ?, updated_at = ?${
            deviceId === undefined ? '' : ', device_id = ?'
          } WHERE id = ?`,
          [
            JSON.stringify(union(current.goodGroups, log.goodGroups)),
            JSON.stringify(union(current.limitGroups, log.limitGroups)),
            log.source,
            Math.min(maxAlcoholGrams, current.alcoholGrams + log.alcoholGrams),
            current.logCount + 1,
            updatedAt,
            ...(deviceId === undefined ? [] : [deviceId]),
            current.id,
          ],
        )
        await queueRow(transaction, current.id, 'update')
        await finish(transaction, current.alcoholGrams)
      })
      if (!saved) throw new Error('food day was not saved')
      return saved
    },

    getSyncRecords: async (ids) => {
      if (ids.length === 0) return new Map()
      const rows = await db.getAll<FoodDayRow>(`SELECT ${selectColumns} FROM food_days WHERE id IN (${placeholders(ids.length)})`, [...ids])
      return new Map(rows.map((row) => [row.id, toFoodDaySyncRecord(row)]))
    },

    putSyncRecords: (records) =>
      db.transaction(async (transaction) => {
        // Tombstones first, so a day deleted and created again on another phone frees its slot.
        const ordered = [...records.filter((record) => record.deleted), ...records.filter((record) => !record.deleted)]
        const isOtherPhoneSeen = await readOtherPhoneSeen(transaction)
        for (const record of ordered) await putOne(transaction, record, isOtherPhoneSeen)
      }),

    markDeleted: async (ids) => {
      if (ids.length === 0) return
      await db.run(`UPDATE food_days SET deleted = 1 WHERE id IN (${placeholders(ids.length)})`, [...ids])
    },

    removeRecords: (ids, options) =>
      db.transaction(async (transaction) => {
        for (const id of ids) {
          const row = await rowById(transaction, id)
          if (!row) continue
          const removed: LocalOnlyColumns = { alcohol_grams: row.alcohol_grams, log_count: row.log_count }
          const target = options?.mergeInto === undefined ? null : await rowById(transaction, options.mergeInto)
          if (target && target.id !== id && target.deleted === 0) {
            const older = await takeCarried(transaction, row.day)
            const merged = removed.log_count > 0 ? removed : older
            // The columns are NOT NULL (default 0): "empty" is a record with no meal logs on this phone.
            if (merged && merged.log_count > 0) {
              await transaction.run('UPDATE food_days SET alcohol_grams = ?, log_count = ? WHERE id = ? AND log_count = 0', [
                merged.alcohol_grams,
                merged.log_count,
                target.id,
              ])
            }
            if (row.logged_on_other_phone === 1) await markOtherPhone(transaction, target.id)
            await transaction.run('DELETE FROM food_days WHERE id = ?', [id])
            continue
          }
          await transaction.run(
            'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
            [dayCarryKey(row.day), JSON.stringify(removed)],
          )
          await transaction.run('DELETE FROM food_days WHERE id = ?', [id])
        }
      }),

    listIds: async () => (await db.getAll<{ id: string }>('SELECT id FROM food_days')).map((row) => row.id),
  }
}
