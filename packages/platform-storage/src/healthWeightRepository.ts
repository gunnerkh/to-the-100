import { carryKey } from './carriedColumns'
import { randomUuidSql } from './consts/uuid'
import { isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, type HealthRepositoryOptions } from './healthSave'
import { dropOrphanedSavedHere, healthWeightSavedAheadKey, healthWeightSavedHereKey } from './healthWeightKey'
import { periodicAnswersSpec } from './periodicAnswersRepository'
import { keepsWeightBefore, markWrongDates } from './savedEarly'
import { addScoreChangeOfRow } from './scoreChanges'
import { createSyncedTable, queueRow, tombstoneRow, type AroundServerChange, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'

/** A weight from Apple Health or Health Connect: its calendar day ("YYYY-MM-DD") and kilograms, 1 decimal. */
export type HealthWeight = {
  day: string
  kg: number
  /** Only on a saved weight: its date was certainly wrong (RF-286). */
  dateWasWrong?: true
}

export type SavedHealthWeights = {
  /**
   * Newest first. One, or two until the past days' scores are saved, or while the newest is from today and another phone
   * saved the one before it. However old: the low-weight protection needs it. One of a day after today can come before them:
   * it never counts as the newest (RF-277). One with a wrong date has the newest real one next to it, up to
   * day 90 after its date (RF-279).
   */
  weights: HealthWeight[]
  /**
   * Newest first: days whose number went because a later day has a weight, or had one that was deleted in our app. Their
   * saved score keeps Body (RF-234). Not in it: a day deleted in our app, or in the health app without a later one.
   */
  replacedDays: string[]
  /** Newest first: days whose weight was deleted in our app. A saved score that used it loses Body. */
  deletedDays: string[]
}

export type HealthWeightSettled = {
  isChanged: boolean
  /** Days whose weight was gone from the health app at this reading. Their saved score loses Body. */
  goneDays: string[]
}

/** One reading of the health app's weights, after the Health import floor. */
export type HealthWeightReading = {
  /** The last weight of each day. Days in the future are left out here. */
  weights: readonly HealthWeight[]
  /** The first and last day that were read. A saved weight outside them can't be checked. */
  fromDay: string
  toDay: string
  /**
   * Whether a missing day may count as "deleted in the health app": Android with the permission granted, iPhone never by
   * itself (`null`: Apple hides a refused permission, so the reading must have another weight). False: never.
   */
  isAllowed: boolean | null
}

/** The wire record of a day's weight (backend `health_daily`, its weight columns). */
export type HealthDailyRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  day: string
  weightKg: number | null
  /** The person deleted this day's weight here: no weight from the health app comes back for it. */
  weightDeleted: boolean
  /** The date was certainly wrong (RF-286). Left out when not: that never takes a yes back. */
  dateWasWrong?: true
}

type HealthDailyRow = { id: string; day: string; weight_kg: number | null; weight_deleted: 0 | 1; date_was_wrong: 0 | 1; updated_at: string; deleted: 0 | 1; device_id: string | null }

export type SettleHealthWeightOptions = WriteOptions & {
  /** The check-in day: a weight of a later day waits for it (scores count from the check-in day). */
  today: string
  /**
   * The scores of the last 7 days are saved. Until then an older weight stays next to a newer one, or those days would lose
   * Body. True only right after the past days were written.
   */
  arePastDaysSaved: boolean
}

/**
 * The latest weight from the health app (migration 24; architecture 5.3.4, H4; Dr. Fatima, 27 Dec 2026, section 5).
 * One weight, no history: a newer one replaces it, and the older day's row stays without a number. The row of a weight that is
 * gone from the health app becomes a tombstone, so every phone can tell the two apart. A typed weight is in
 * `periodic_answers`. A weight of a day after today (the clock was ahead, or another phone is a day ahead) waits for its day:
 * it stays, keeps no newer one away and clears no older one (RF-277). When a third weight is copied next to two such copies of
 * this phone, the one furthest ahead loses its number. A weight that is
 * certainly too far ahead gets a yes for good at the start of a reading, typed ones too (`markWrongDates`, RF-286). Next to it
 * the newest real one stays, for the low-weight protection only (RF-279). Each deleted weight, here or on another phone, goes on the list the past
 * scores follow (scoreChanges.ts).
 *
 * `putSyncRecords` has one exception to "queues nothing": when the server's tombstone lands on a day that is marked as deleted
 * here, the mark goes on a live row for that day, and that row is queued (`keepMarks`).
 */
export type HealthWeightRepository = SyncedTable<HealthDailyRowSyncRecord> & {
  load: () => Promise<SavedHealthWeights>
  /**
   * Brings the saved weight in line with one reading, in one transaction. Call it only after a reading that worked. `null`,
   * when nothing could be read: only marks wrong dates and clears the older weights that are no longer needed. Changes nothing, not even a weight
   * that is gone from the health app, without a valid health agreement in that transaction (RF-250), or after an erase since
   * the reading (`unlessHealthErasedSince`).
   */
  settleReading: (reading: HealthWeightReading | null, options: SettleHealthWeightOptions) => Promise<HealthWeightSettled>
  /**
   * "Delete" in our app: the number goes, and no weight from the health app is copied for that day again. Older weights
   * still saved stay. A day whose number has just gone by itself gets the mark too, so that promise holds for it (in a new
   * row, when its own became a tombstone). False when
   * the day has no weight and never had one, or was deleted here before.
   */
  deleteWeight: (day: string, options: Pick<WriteOptions, 'updatedAt' | 'deviceId'>) => Promise<boolean>
}

export const healthDailySyncTable = 'health_daily'

export const toHealthDailyRowSyncRecord = (row: HealthDailyRow): HealthDailyRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  day: row.day,
  weightKg: row.weight_kg,
  weightDeleted: row.weight_deleted === 1,
  ...(row.date_was_wrong === 1 ? { dateWasWrong: true } : {}),
})

const spec: SyncedTableSpec<HealthDailyRow, HealthDailyRowSyncRecord> = {
  table: healthDailySyncTable,
  selectColumns: 'id, day, weight_kg, weight_deleted, date_was_wrong, updated_at, deleted, device_id',
  toSyncRecord: toHealthDailyRowSyncRecord,
  columns: ['day', 'weight_kg', 'weight_deleted', 'date_was_wrong'],
  values: (record) => [record.day, record.weightKg, record.weightDeleted ? 1 : 0, record.dateWasWrong === true && !record.weightDeleted ? 1 : 0],
  // A yes on either side stays, until the weight is deleted (RF-286).
  onUpdate: {
    date_was_wrong:
      'CASE WHEN excluded.deleted = 0 AND excluded.weight_deleted = 0 THEN max(health_daily.date_was_wrong, excluded.date_was_wrong) ELSE 0 END',
  },
  naturalKey: { column: 'day', value: (record) => record.day },
}

const kgRange = { min: 20, max: 400 }

// How many past days get a missing score (the app's `backfillDayCount`).
const pastScoreDays = 7

const daysBefore = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

const roundedWeights = (weights: readonly HealthWeight[], today: string): HealthWeight[] =>
  weights
    .map(({ day, kg }) => ({ day, kg: Math.round(kg * 10) / 10 }))
    .filter(({ day, kg }) => day <= today && kg >= kgRange.min && kg <= kgRange.max)
    .sort((a, b) => b.day.localeCompare(a.day))

const liveWeights = (db: SqlDatabase) =>
  db.getAll<{ id: string; day: string; kg: number; deviceId: string | null; dateWasWrong: 0 | 1 }>(
    'SELECT id, day, weight_kg AS kg, device_id AS deviceId, date_was_wrong AS dateWasWrong FROM health_daily WHERE deleted = 0 AND weight_kg IS NOT NULL ORDER BY day DESC',
  )

const isFromOtherPhone = (row: { deviceId: string | null }, { deviceId }: Pick<WriteOptions, 'deviceId'>): boolean => row.deviceId !== null && row.deviceId !== deviceId

const loadSaved = async (db: SqlDatabase): Promise<SavedHealthWeights> => {
  const rows = await db.getAll<{ day: string; kg: number | null; isDeletedHere: 0 | 1; dateWasWrong: 0 | 1 }>(
    'SELECT day, weight_kg AS kg, weight_deleted AS isDeletedHere, date_was_wrong AS dateWasWrong FROM health_daily WHERE deleted = 0 ORDER BY day DESC',
  )
  const saved: SavedHealthWeights = { weights: [], replacedDays: [], deletedDays: [] }
  let hasLater = false
  for (const { day, kg, isDeletedHere, dateWasWrong } of rows) {
    if (kg !== null) saved.weights.push({ day, kg, ...(dateWasWrong === 1 ? { dateWasWrong: true } : {}) })
    else if (isDeletedHere) saved.deletedDays.push(day)
    else if (hasLater) saved.replacedDays.push(day)
    hasLater ||= kg !== null || isDeletedHere === 1
  }
  return saved
}

type SavedCopy = HealthWeight & { key: string }

/** What this phone copied itself: the last weight, and one whose day hadn't come yet when a newer one was copied. */
const readCopies = async (db: SqlDatabase): Promise<SavedCopy[]> => {
  const rows = await db.getAll<{ key: string; day: string | null; kg: number | null }>(
    "SELECT key, json_extract(value, '$.day') AS day, json_extract(value, '$.kg') AS kg FROM sync_state WHERE key IN (?, ?) AND json_valid(value)",
    [healthWeightSavedHereKey, healthWeightSavedAheadKey],
  )
  return rows.flatMap(({ key, day, kg }) => (day === null || kg === null ? [] : [{ key, day, kg }]))
}

const forgetCopy = (db: SqlDatabase, key: string) => db.run('DELETE FROM sync_state WHERE key = ?', [key])

const markCopy = (db: SqlDatabase, { key, day, kg }: SavedCopy) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, JSON.stringify({ day, kg })])

type StampOptions = Pick<WriteOptions, 'updatedAt' | 'deviceId'>

const updateRow = async (transaction: SqlDatabase, id: string, kg: number | null, { updatedAt, deviceId }: StampOptions, isDeletedHere = false) => {
  const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
  const mark = isDeletedHere ? ', date_was_wrong = 0' : ''
  await transaction.run(`UPDATE health_daily SET weight_kg = ?, weight_deleted = ?${mark}, updated_at = ?${device.sql} WHERE id = ?`, [kg, isDeletedHere ? 1 : 0, updatedAt, ...device.values, id])
  await queueRow(transaction, spec, id, 'update')
}

const insertMarkedDay = async (transaction: SqlDatabase, day: string, { updatedAt, deviceId }: StampOptions) => {
  const id = (await transaction.getFirst<{ id: string }>(`SELECT ${randomUuidSql} AS id`))?.id
  if (id === undefined) throw new Error('health weight: no id')
  await transaction.run('INSERT INTO health_daily (id, day, weight_kg, weight_deleted, updated_at, device_id) VALUES (?, ?, NULL, 1, ?, ?)', [id, day, updatedAt, deviceId ?? null])
  await queueRow(transaction, spec, id, 'insert')
}

type MarkedRow = { id: string; day: string; device_id: string | null }

/**
 * A mark is for good: nothing from that day is copied again. The server ignores a mark that reaches it after the row's
 * tombstone (the weight went from another phone's health app first), so the mark goes on another row. Not for a row the server no longer has.
 * The health erase deletes rows, on the server without tombstones, so it leaves no mark to keep.
 */
const keepMarks = async (transaction: SqlDatabase, marked: readonly MarkedRow[]) => {
  // A provisional time in the form of `toISOString`, as every phone write has; the server stamps the row.
  const updatedAt = (await transaction.getFirst<{ now: string }>("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS now"))?.now
  if (updatedAt === undefined) throw new Error('health weight: no time')
  for (const { id, day, device_id: deviceId } of marked) {
    if (!(await transaction.getFirst('SELECT 1 AS gone FROM health_daily WHERE id = ? AND deleted = 1', [id]))) continue
    const live = await transaction.getFirst<{ id: string; isMarked: 0 | 1 }>('SELECT id, weight_deleted AS isMarked FROM health_daily WHERE day = ? AND deleted = 0', [day])
    if (!live) await insertMarkedDay(transaction, day, { updatedAt, deviceId })
    else if (!live.isMarked) await updateRow(transaction, live.id, null, { updatedAt, deviceId }, true)
  }
}

const carriedPrefix = carryKey(healthDailySyncTable, '')

/** The days whose weight has a yes here, each with its row. Null: the row was removed in a rekey, and the server's isn't stored yet. */
const readWrongDays = (db: SqlDatabase) =>
  db.getAll<{ day: string; id: string | null }>(
    `SELECT day, id FROM health_daily WHERE deleted = 0 AND date_was_wrong = 1
     UNION ALL SELECT substr(key, ?), NULL FROM sync_state WHERE substr(key, 1, ?) = ?`,
    [carriedPrefix.length + 1, carriedPrefix.length, carriedPrefix],
  )

/** The server's row took the place of this phone's for the same day: the yes moves onto it. Not when the server deleted this phone's. */
const keepWrongDays = async (transaction: SqlDatabase, before: Awaited<ReturnType<typeof readWrongDays>>, records: readonly HealthDailyRowSyncRecord[]) => {
  const deleted = new Set(records.filter((record) => record.deleted).map(({ id }) => id))
  for (const { day, id } of before) {
    if (id !== null && deleted.has(id)) continue
    const live = await transaction.getFirst<{ id: string }>('SELECT id FROM health_daily WHERE day = ? AND deleted = 0', [day])
    if (!live) continue
    await transaction.run('UPDATE health_daily SET date_was_wrong = 1 WHERE id = ? AND weight_deleted = 0', [live.id])
    await transaction.run('DELETE FROM sync_state WHERE key = ?', [carryKey(healthDailySyncTable, day)])
  }
}

// A day that had a number here and now has a live row without one was replaced; with a mark, or without a live row, it was deleted.
// A day that was replaced before counts once it gets the mark or its last row goes: its weight may still be in past scores. A
// day this phone had no live row for is in none of its scores, so a new phone's first pull is no deletion.
const followServerChange: AroundServerChange<HealthDailyRowSyncRecord> = async (transaction, apply, change, records) => {
  const wrongDays = await readWrongDays(transaction)
  const marked = await transaction.getAll<MarkedRow>('SELECT id, day, device_id FROM health_daily WHERE deleted = 0 AND weight_deleted = 1')
  const copies = await readCopies(transaction)
  // The copies too: in a rekey this phone's row is gone a moment before the server's is stored.
  const before = new Set([...(await liveWeights(transaction)).map(({ day }) => day), ...copies.map(({ day }) => day)])
  const replaced = await transaction.getAll<{ day: string }>('SELECT day FROM health_daily WHERE deleted = 0 AND weight_kg IS NULL AND weight_deleted = 0')
  await apply()
  if (change === 'stored') await keepWrongDays(transaction, wrongDays, records)
  if (change === 'stored' && marked.length > 0) await keepMarks(transaction, marked)
  for (const day of before) {
    const isLeft = await transaction.getFirst('SELECT 1 AS isLeft FROM health_daily WHERE day = ? AND deleted = 0 AND weight_deleted = 0', [day])
    if (!isLeft) await addScoreChangeOfRow(transaction, { kind: 'weightDeleted', day })
  }
  for (const { day } of replaced) {
    const isLeft = await transaction.getFirst('SELECT 1 AS isLeft FROM health_daily WHERE day = ? AND deleted = 0 AND weight_deleted = 0', [day])
    if (!isLeft) await addScoreChangeOfRow(transaction, { kind: 'weightDeleted', day })
  }
  await dropOrphanedSavedHere(transaction)
}

// The second place is only for a copy next to the latest one: a day that is still to come, or the weight a wrong date keeps.
const dropUnneededCopies = async (transaction: SqlDatabase) => {
  await dropOrphanedSavedHere(transaction)
  const [copy, other] = await readCopies(transaction)
  if (!copy || other || copy.key === healthWeightSavedHereKey) return
  await forgetCopy(transaction, copy.key)
  await markCopy(transaction, { ...copy, key: healthWeightSavedHereKey })
}

/** Next to a weight with a wrong date the real one stays, so its copy does too: the newest without a yes, else the newest. */
const copyOfKeptWeight = async (transaction: SqlDatabase, savedDay: string, others: readonly SavedCopy[]): Promise<SavedCopy | undefined> => {
  const wrongDays = new Set((await readWrongDays(transaction)).map(({ day }) => day))
  if (!wrongDays.has(savedDay)) return undefined
  const newestFirst = [...others].sort((a, b) => b.day.localeCompare(a.day))
  return newestFirst.find(({ day }) => !wrongDays.has(day)) ?? newestFirst[0]
}

const saveWeight = async (transaction: SqlDatabase, { day, kg }: HealthWeight, options: SettleHealthWeightOptions) => {
  const row = await transaction.getFirst<{ id: string }>('SELECT id FROM health_daily WHERE day = ? AND deleted = 0', [day])
  if (row) {
    await updateRow(transaction, row.id, kg, options)
  } else {
    const id = options.newId()
    await transaction.run('INSERT INTO health_daily (id, day, weight_kg, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [id, day, kg, options.updatedAt, options.deviceId ?? null])
    await queueRow(transaction, spec, id, 'insert')
  }
  const copies = await readCopies(transaction)
  for (const copy of copies.filter((other) => other.day === day)) await forgetCopy(transaction, copy.key)
  // Their days still come: only this phone can tell then whether the health app has them.
  const others = copies.filter((copy) => copy.day !== day)
  const [nearest, ...further] = others.filter((copy) => copy.day > options.today).sort((a, b) => a.day.localeCompare(b.day))
  const second = nearest ?? (await copyOfKeptWeight(transaction, day, others))
  if (second) await markCopy(transaction, { ...second, key: healthWeightSavedAheadKey })
  // The clock went back twice, and there is no third place. Without its mark nobody would notice that it was deleted in the
  // health app, so its number goes; if the health app still has it, it is copied again on its day.
  for (const copy of further) {
    const own = (await liveWeights(transaction)).find((saved) => saved.day === copy.day && saved.kg === copy.kg && !isFromOtherPhone(saved, options))
    if (own) await updateRow(transaction, own.id, null, options)
  }
  await markCopy(transaction, { key: healthWeightSavedHereKey, day, kg })
}

const isGoneFromHealthApp = (copied: HealthWeight, { weights, fromDay, toDay, isAllowed }: HealthWeightReading): boolean =>
  copied.day >= fromDay && copied.day <= toDay && !weights.some(({ day }) => day === copied.day) && (isAllowed ?? weights.length > 0)

export const createHealthWeightRepository = (
  db: SqlDatabase,
  { checkHealthAgreement = checkLatestHealthAnswer }: Pick<HealthRepositoryOptions, 'checkHealthAgreement'> = {},
): HealthWeightRepository => ({
  ...createSyncedTable(db, spec, followServerChange),

  // A rekey: the server's record for the day comes next, and may not have the yes.
  removeRecords: (ids) =>
    db.transaction(async (transaction) => {
      for (const id of ids) {
        await transaction.run(
          `INSERT INTO sync_state (key, value) SELECT ? || day, '1' FROM health_daily WHERE id = ? AND deleted = 0 AND date_was_wrong = 1
           ON CONFLICT (key) DO NOTHING`,
          [carriedPrefix, id],
        )
        await transaction.run('DELETE FROM health_daily WHERE id = ?', [id])
      }
    }),

  load: () => loadSaved(db),

  settleReading: async (reading, options) => {
    let isChanged = false
    const goneDays: string[] = []
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) return
      if ((await checkHealthAgreement(transaction)) !== null) return
      const { today, updatedAt: phoneTime } = options
      // First, so that everything below knows them. Emptied days too: the same weight can be copied again on its day.
      const isMarked = [
        await markWrongDates(transaction, spec, { phoneTime, weights: 'SELECT id, day FROM health_daily WHERE deleted = 0 AND weight_deleted = 0 AND date_was_wrong = 0' }),
        await markWrongDates(transaction, periodicAnswersSpec, {
          phoneTime,
          weights: "SELECT id, answered_on AS day FROM periodic_answers WHERE deleted = 0 AND answer_type = 'weight' AND date_was_wrong = 0",
        }),
      ]
      isChanged = isMarked.includes(true)
      // Only the phone that copied a weight can tell that it is gone: another phone's health app may never have had it. So
      // another number for the day, which came from another phone, stays. This phone then only forgets its own copy.
      const copies = await readCopies(transaction)
      for (const copy of copies.filter((other) => reading !== null && isGoneFromHealthApp(other, reading))) {
        const saved = (await liveWeights(transaction)).find(({ day, kg }) => day === copy.day && kg === copy.kg)
        if (saved) {
          await tombstoneRow(transaction, spec, saved.id, options)
          await addScoreChangeOfRow(transaction, { kind: 'weightDeleted', day: saved.day })
          goneDays.push(saved.day)
          isChanged = true
        }
        await forgetCopy(transaction, copy.key)
      }

      const deletedHere = new Set(
        (await transaction.getAll<{ day: string }>('SELECT day FROM health_daily WHERE deleted = 0 AND weight_deleted = 1')).map(({ day }) => day),
      )
      const newest = roundedWeights(reading?.weights ?? [], today).find(({ day }) => !deletedHere.has(day))
      // Never one of a later day (RF-277).
      const weightsUpToToday = async () => (await liveWeights(transaction)).filter(({ day }) => day <= today)
      const latest = (await weightsUpToToday())[0]
      const isNewer = newest !== undefined && (latest === undefined || newest.day > latest.day)
      // Corrected in the health app since this phone copied it. Compared with what this phone read then, so two phones with
      // different numbers for one day don't overwrite each other in turn.
      const isCorrected = newest !== undefined && newest.day === latest?.day && copies.some(({ day, kg }) => day === newest.day && kg !== newest.kg)
      if (newest && (isNewer || isCorrected)) {
        await saveWeight(transaction, newest, options)
        isChanged = true
      }

      const [kept, ...older] = await weightsUpToToday()
      // A weight from 7 or more days ago counts for each past day that may still get a score.
      const isOlderNeeded = !options.arePastDaysSaved && kept !== undefined && kept.day > daysBefore(today, pastScoreDays)
      // Another phone can still be in the day before, where its older weight is the newest: cleared here, it would copy it
      // again, at every round. This phone's own row goes at once (RF-277).
      const isOtherPhones = older[0] !== undefined && isFromOtherPhone(older[0], options)
      // The date of the newest one is wrong: the real one stays for the low-weight protection (RF-279). When each has a yes
      // (the clock was behind once) it can't be told, so the newest of them stays.
      // The protection counts by the same rule (`wrongDateWeightsKg`, setupAnswers.ts in the app): change both.
      const isRealNeeded = kept !== undefined && (await keepsWeightBefore(transaction, kept, today))
      const real = isRealNeeded ? (older.find(({ dateWasWrong }) => dateWasWrong === 0) ?? older[0]) : undefined
      // On its day the one before it stays too, whoever saved it: of two early ones in both health apps, a phone that is a day
      // behind would copy the first again, and the two phones would undo each other.
      const replaced = (kept?.day === today && (isOtherPhones || isRealNeeded) ? older.slice(1) : older).filter((row) => row !== real)
      for (const { id } of isOlderNeeded ? [] : replaced) {
        await updateRow(transaction, id, null, options)
        isChanged = true
      }
      await dropUnneededCopies(transaction)
    })
    return { isChanged, goneDays }
  },

  deleteWeight: async (day, options) => {
    let isDeleted = false
    await db.transaction(async (transaction) => {
      // The live row if there is one, else a tombstone: the weight went from the health app while the window was open.
      const row = await transaction.getFirst<{ id: string; deleted: 0 | 1; isMarked: 0 | 1 }>(
        'SELECT id, deleted, weight_deleted AS isMarked FROM health_daily WHERE day = ? ORDER BY deleted LIMIT 1',
        [day],
      )
      if (!row || row.isMarked) return
      if (row.deleted) await insertMarkedDay(transaction, day, options)
      else await updateRow(transaction, row.id, null, options, true)
      await addScoreChangeOfRow(transaction, { kind: 'weightDeleted', day })
      // The deleted number isn't kept anywhere, only the day (Dr. Fatima, condition 5).
      await dropOrphanedSavedHere(transaction)
      isDeleted = true
    })
    return isDeleted
  },
})
