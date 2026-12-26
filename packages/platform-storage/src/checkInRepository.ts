import { carryKey } from './carriedColumns'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { enqueueSyncChange } from './syncOutboxRepository'
import type { CheckInAnswers, CheckInRecord, CheckInSyncRecord, SqlDatabase, SqlValue, SyncOperation } from './types'

type CheckInRow = {
  id: string
  day: string
  mood: number | null
  mood_tags: string | null
  rested: number | null
  drinks: number | null
  smoke_free: 0 | 1 | null
  good_groups: string | null
  limit_answer: 0 | 1 | null
  limit_groups: string | null
  extras: string | null
  sleep_start: string | null
  sleep_end: string | null
  done_at: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

// sleep_start and sleep_end stay on the phone. done_at syncs (architecture 5.3.4 decision 9).
type LocalOnlyColumns = Pick<CheckInRow, 'sleep_start' | 'sleep_end'>

export type SaveCheckInOptions = {
  updatedAt: string
  // The ID for a day's first record. An existing live record keeps its ID.
  newId: () => string
  // This install's device id, written to device_id for sync. Left unchanged when not given.
  deviceId?: string | null
}

export type CheckInRepository = {
  // The day's record, or null when nothing was ever saved for it.
  loadDay: (day: string) => Promise<CheckInRecord | null>
  // Saved days from `fromDay` to `toDay` (inclusive, "YYYY-MM-DD"), oldest first.
  listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]>
  // The oldest live day, or null.
  firstDay: () => Promise<string | null>
  // Writes only the answers in `answers`; the others keep their stored value. Called on every tap.
  // When this leaves every answer empty, the day is no longer "done". Queues the record for sync.
  // With `unlessHealthErasedSince` (WriteOptions): throws `healthErased`, nothing written, after an erase since that count.
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>, options: SaveCheckInOptions & { unlessHealthErasedSince?: number }) => Promise<void>
  // Done tapped (a time) or undone (null). Queued for sync like an answer (decision 9); a call that changes
  // nothing queues nothing. `unlessHealthErasedSince`: as in `saveAnswers` (RF-165).
  setDoneAt: (day: string, doneAt: string | null, options: SaveCheckInOptions & { unlessHealthErasedSince?: number }) => Promise<void>
  // Deletes the day's record (a tombstone, so other devices learn about it) and queues the delete.
  deleteDay: (day: string, options: Omit<SaveCheckInOptions, 'newId'>) => Promise<void>

  // For the sync store (platform-sync SyncStore). Records in the wire format, tombstones included.
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, CheckInSyncRecord>>
  // Writes records as given (the merge already happened). Local-only fields are kept. A live record for a
  // day that already has another live record locally: skipped if that one has unpushed changes (the next push
  // adopts it into the server's record), otherwise the local one becomes a tombstone.
  putSyncRecords: (records: readonly CheckInSyncRecord[]) => Promise<void>
  // Tombstones without queueing anything (the server no longer has these records).
  markDeleted: (ids: readonly string[]) => Promise<void>
  // Hard-deletes records the server never had under these ids (a rekeyed insert). Their local-only fields are
  // carried over to the next record written for the same day, or to the tombstone of that day which a sync write
  // revives. With `mergeInto` (the server's record for the day, already on the phone) and that record live, they
  // fill its empty sleep times now, never replacing one it has; an older carry for the day fills what is still
  // empty. A tombstone target holds no local-only values (the tombstone trigger), so they are carried until its
  // revival. Nothing is queued: these columns never sync (RF-114).
  removeRecords: (ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  listIds: () => Promise<string[]>
}

export const checkInSyncTable = 'checkins'

// Answer fields and their columns. Arrays are JSON text, booleans 0 or 1.
const columns = {
  mood: 'mood',
  moodTags: 'mood_tags',
  rested: 'rested',
  drinks: 'drinks',
  smokeFree: 'smoke_free',
  goodGroups: 'good_groups',
  limitAnswer: 'limit_answer',
  limitGroups: 'limit_groups',
  extras: 'extras',
  sleepStart: 'sleep_start',
  sleepEnd: 'sleep_end',
} as const satisfies Record<keyof CheckInAnswers, string>

// Answer columns that sync. sleep_start and sleep_end stay on the phone.
const wireColumns = {
  mood: 'mood',
  moodTags: 'mood_tags',
  rested: 'rested',
  drinks: 'drinks',
  smokeFree: 'smoke_free',
  goodGroups: 'good_groups',
  limitAnswer: 'limit_answer',
  limitGroups: 'limit_groups',
  extras: 'extras',
} as const

type WireAnswerKey = keyof typeof wireColumns

const answerKeys = Object.keys(columns) as (keyof CheckInAnswers)[]
const wireKeys = Object.keys(wireColumns) as WireAnswerKey[]

const dayCarryKey = (day: string) => carryKey(checkInSyncTable, day)

const toSql = (value: CheckInAnswers[keyof CheckInAnswers]): SqlValue => {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  return JSON.stringify(value)
}

const fromJson = (value: string | null): string[] | null => {
  if (value === null) return null
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : null
}

// The stored value of an answer column, null when not answered.
const recordValue = (row: CheckInRow, key: keyof CheckInAnswers): SqlValue => row[columns[key]]

const fromFlag = (value: 0 | 1 | null): boolean | null => (value === null ? null : value === 1)

const toRecord = (row: CheckInRow): CheckInRecord => ({
  id: row.id,
  day: row.day,
  mood: row.mood,
  moodTags: fromJson(row.mood_tags),
  rested: row.rested,
  drinks: row.drinks,
  smokeFree: fromFlag(row.smoke_free),
  goodGroups: fromJson(row.good_groups),
  limitAnswer: fromFlag(row.limit_answer),
  limitGroups: fromJson(row.limit_groups),
  extras: fromJson(row.extras),
  sleepStart: row.sleep_start,
  sleepEnd: row.sleep_end,
  doneAt: row.done_at,
  updatedAt: row.updated_at,
})

// The wire record, in the same shape as the backfills in migrations 4 and 7.
const toCheckInSyncRecord = (row: CheckInRow): CheckInSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  day: row.day,
  mood: row.mood,
  moodTags: fromJson(row.mood_tags),
  rested: row.rested,
  drinks: row.drinks,
  smokeFree: fromFlag(row.smoke_free),
  goodGroups: fromJson(row.good_groups),
  limitAnswer: fromFlag(row.limit_answer),
  limitGroups: fromJson(row.limit_groups),
  extras: fromJson(row.extras),
  doneAt: row.done_at,
})

const selectColumns = `id, day, ${Object.values(columns).join(', ')}, done_at, updated_at, deleted, device_id`

const placeholders = (count: number) => Array.from({ length: count }, () => '?').join(', ')

const liveId = async (db: SqlDatabase, day: string): Promise<string | null> =>
  (await db.getFirst<{ id: string }>('SELECT id FROM checkins WHERE day = ? AND deleted = 0', [day]))?.id ?? null

const rowById = (db: SqlDatabase, id: string) => db.getFirst<CheckInRow>(`SELECT ${selectColumns} FROM checkins WHERE id = ?`, [id])

// Inserts the day's record if there is none yet. Returns its ID and whether it was created now.
const ensureRecord = async (
  db: SqlDatabase,
  day: string,
  { updatedAt, newId, deviceId }: SaveCheckInOptions,
): Promise<{ id: string; created: boolean }> => {
  const existing = await liveId(db, day)
  if (existing) return { id: existing, created: false }
  const id = newId()
  await db.run('INSERT INTO checkins (id, day, updated_at, device_id) VALUES (?, ?, ?, ?)', [id, day, updatedAt, deviceId ?? null])
  return { id, created: true }
}

// Queues the stored row for sync in the same transaction. A record created on this phone is an insert; an
// earlier waiting insert stays one (enqueueSyncChange). Anything else the server already has.
const queueRow = async (db: SqlDatabase, id: string, operation: SyncOperation) => {
  const row = await rowById(db, id)
  if (row) await enqueueSyncChange(db, checkInSyncTable, toCheckInSyncRecord(row), operation)
}

const deviceAssignment = (deviceId: string | null | undefined): { sql: string[]; values: SqlValue[] } =>
  deviceId === undefined ? { sql: [], values: [] } : { sql: ['device_id = ?'], values: [deviceId] }

const wireValues = (record: CheckInSyncRecord): SqlValue[] => wireKeys.map((key) => toSql(record[key]))

const upsertSyncRecord = (db: SqlDatabase, record: CheckInSyncRecord, carried: LocalOnlyColumns | null) =>
  db.run(
    `INSERT INTO checkins (id, day, ${Object.values(wireColumns).join(', ')}, sleep_start, sleep_end, done_at, updated_at, deleted, device_id)
     VALUES (?, ?, ${placeholders(wireKeys.length)}, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET day = excluded.day, ${Object.values(wireColumns)
       .map((column) => `${column} = excluded.${column}`)
       .join(', ')}, done_at = excluded.done_at, updated_at = excluded.updated_at, deleted = excluded.deleted,
       device_id = excluded.device_id`,
    [
      record.id,
      record.day,
      ...wireValues(record),
      carried?.sleep_start ?? null,
      carried?.sleep_end ?? null,
      record.doneAt,
      record.updatedAt,
      record.deleted ? 1 : 0,
      record.deviceId,
    ],
  )

const takeCarried = async (db: SqlDatabase, day: string): Promise<LocalOnlyColumns | null> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  if (!row) return null
  await db.run('DELETE FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  return JSON.parse(row.value) as LocalOnlyColumns
}

const isPending = async (db: SqlDatabase, id: string) =>
  (await db.getFirst('SELECT 1 AS pending FROM sync_outbox WHERE table_name = ? AND record_id = ?', [checkInSyncTable, id])) !== null

// Typed reads and writes for the daily check-in. Everything stays in the encrypted database on the phone; the
// wire fields are queued in sync_outbox and leave the phone only through sync (health-data consent required).
export const createCheckInRepository = (db: SqlDatabase): CheckInRepository => {
  const listDays = async (fromDay: string, toDay: string): Promise<CheckInRecord[]> => {
    const rows = await db.getAll<CheckInRow>(
      `SELECT ${selectColumns} FROM checkins WHERE deleted = 0 AND day BETWEEN ? AND ? ORDER BY day`,
      [fromDay, toDay],
    )
    return rows.map(toRecord)
  }

  const putOne = async (transaction: SqlDatabase, record: CheckInSyncRecord) => {
    const existing = await rowById(transaction, record.id)
    if (!record.deleted) {
      const other = await liveId(transaction, record.day)
      if (other && other !== record.id) {
        if (await isPending(transaction, other)) return
        await transaction.run('UPDATE checkins SET deleted = 1 WHERE id = ?', [other])
      }
    }
    // A revived tombstone has no sleep times (the tombstone trigger emptied them): the day's carry fills them (RF-114).
    const revives = existing?.deleted === 1 && !record.deleted
    const carried = existing && !revives ? null : await takeCarried(transaction, record.day)
    await upsertSyncRecord(transaction, record, carried)
    if (revives && carried) {
      await transaction.run('UPDATE checkins SET sleep_start = COALESCE(sleep_start, ?), sleep_end = COALESCE(sleep_end, ?) WHERE id = ?', [
        carried.sleep_start,
        carried.sleep_end,
        record.id,
      ])
    }
  }

  return {
    loadDay: async (day) => (await listDays(day, day))[0] ?? null,
    listDays,

    firstDay: async () => (await db.getFirst<{ day: string | null }>('SELECT MIN(day) AS day FROM checkins WHERE deleted = 0'))?.day ?? null,


    saveAnswers: (day, answers, options) =>
      db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) throw healthErasedError()
        const keys = answerKeys.filter((key) => answers[key] !== undefined)
        const { id, created } = await ensureRecord(transaction, day, options)
        // Sleep times are local only: a tap that changes only them has nothing new for the server, and keeps
        // updated_at, which then still holds the server's time for the merge (platform-sync README, clock skew).
        // Unless it clears the last answer, which clears done_at (synced) too.
        const before = await rowById(transaction, id)
        const doneCleared =
          before?.done_at != null && answerKeys.every((key) => (answers[key] !== undefined ? answers[key] : recordValue(before, key)) === null)
        const queues = created || doneCleared || keys.some((key) => key in wireColumns)
        const device = queues ? deviceAssignment(options.deviceId) : { sql: [], values: [] }
        const stamp = queues ? { sql: ['updated_at = ?'], values: [options.updatedAt] } : { sql: [], values: [] }
        // CHECKs run on the finished row, so "No" can clear limit_groups and set limit_answer in one write.
        const assignments = [...keys.map((key) => `${columns[key]} = ?`), ...device.sql, ...stamp.sql]
        const values = keys.map((key) => toSql(answers[key] ?? null))
        if (assignments.length > 0) {
          await transaction.run(`UPDATE checkins SET ${assignments.join(', ')} WHERE id = ?`, [
            ...values,
            ...device.values,
            ...stamp.values,
            id,
          ])
        }
        // Clearing every answer makes the day "not answered" again (daily check-in 5).
        await transaction.run(
          `UPDATE checkins SET done_at = NULL WHERE id = ? AND ${Object.values(columns)
            .map((column) => `${column} IS NULL`)
            .join(' AND ')}`,
          [id],
        )
        if (queues) await queueRow(transaction, id, created ? 'insert' : 'update')
      }),

    setDoneAt: (day, doneAt, options) =>
      db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) throw healthErasedError()
        const { id, created } = await ensureRecord(transaction, day, options)
        const before = await rowById(transaction, id)
        if (!created && before?.done_at === doneAt) return
        const device = deviceAssignment(options.deviceId)
        await transaction.run(`UPDATE checkins SET ${['done_at = ?', 'updated_at = ?', ...device.sql].join(', ')} WHERE id = ?`, [
          doneAt,
          options.updatedAt,
          ...device.values,
          id,
        ])
        await queueRow(transaction, id, created ? 'insert' : 'update')
      }),

    deleteDay: (day, options) =>
      db.transaction(async (transaction) => {
        const id = await liveId(transaction, day)
        if (!id) return
        const device = deviceAssignment(options.deviceId)
        await transaction.run(`UPDATE checkins SET ${[...device.sql, 'deleted = 1', 'updated_at = ?'].join(', ')} WHERE id = ?`, [
          ...device.values,
          options.updatedAt,
          id,
        ])
        await queueRow(transaction, id, 'update')
      }),

    getSyncRecords: async (ids) => {
      if (ids.length === 0) return new Map()
      const rows = await db.getAll<CheckInRow>(`SELECT ${selectColumns} FROM checkins WHERE id IN (${placeholders(ids.length)})`, [
        ...ids,
      ])
      return new Map(rows.map((row) => [row.id, toCheckInSyncRecord(row)]))
    },

    putSyncRecords: (records) =>
      db.transaction(async (transaction) => {
        // Tombstones first, so a day deleted and created again on another phone frees its slot.
        const ordered = [...records.filter((record) => record.deleted), ...records.filter((record) => !record.deleted)]
        for (const record of ordered) await putOne(transaction, record)
      }),

    markDeleted: async (ids) => {
      if (ids.length === 0) return
      await db.run(`UPDATE checkins SET deleted = 1 WHERE id IN (${placeholders(ids.length)})`, [...ids])
    },

    removeRecords: (ids, options) =>
      db.transaction(async (transaction) => {
        for (const id of ids) {
          const row = await rowById(transaction, id)
          if (!row) continue
          const removed: LocalOnlyColumns = { sleep_start: row.sleep_start, sleep_end: row.sleep_end }
          const target = options?.mergeInto === undefined ? null : await rowById(transaction, options.mergeInto)
          if (target && target.id !== id && target.deleted === 0) {
            const older = await takeCarried(transaction, row.day)
            await transaction.run(
              'UPDATE checkins SET sleep_start = COALESCE(sleep_start, ?, ?), sleep_end = COALESCE(sleep_end, ?, ?) WHERE id = ?',
              [removed.sleep_start, older?.sleep_start ?? null, removed.sleep_end, older?.sleep_end ?? null, target.id],
            )
            await transaction.run('DELETE FROM checkins WHERE id = ?', [id])
            continue
          }
          await transaction.run(
            'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
            [dayCarryKey(row.day), JSON.stringify(removed)],
          )
          await transaction.run('DELETE FROM checkins WHERE id = ?', [id])
        }
      }),

    listIds: async () => (await db.getAll<{ id: string }>('SELECT id FROM checkins')).map((row) => row.id),
  }
}
