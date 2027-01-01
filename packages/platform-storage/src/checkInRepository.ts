import { carryKey } from './carriedColumns'
import { onlyWaitingFields, queueChangedFields, type ChangedFieldsRecord } from './changedFields'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { addAnswerChange, addScoreChangeOfRow } from './scoreChanges'
import { isPhoneStamp } from './serverInstant'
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
  sleep_sync: 0 | 1 | 2
  // The person removed the times this night had. Null: it has times, or never had any that this phone knows of.
  sleep_cleared: 1 | null
  // A confirmed log filled in `drinks`. Null: the person answered, another phone did, or there is no number (RF-212).
  drinks_from_log: 1 | null
  done_at: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

// What the account knows of a row's sleep times (RF-210 part S).
// - `same`: what the account has, or this phone never had any. The wire record leaves them out.
// - `changed`: confirmed, changed or cleared here and not yet on the server. The wire record has both, null when cleared.
// - `unsent`: confirmed before they synced (migration 21), or the server lost its columns (a rollback). Left out until the
//   account's copy arrives: it wins when it has times or the person cleared them there, otherwise these are sent as an import
//   (`queueSleepImport`). They stay `unsent` until the server answers, so a time from before never replaces a newer one from
//   another phone.
const sleepSync = { same: 0, changed: 1, unsent: 2 } as const

type SleepColumns = Pick<CheckInRow, 'sleep_start' | 'sleep_end' | 'sleep_sync' | 'sleep_cleared'>

const noSleep: SleepColumns = { sleep_start: null, sleep_end: null, sleep_sync: sleepSync.same, sleep_cleared: null }

// What waits for the account's record of a day. `logged_drinks`: the number a log filled in; the mark belongs to that number.
type CarriedColumns = SleepColumns & { logged_drinks: number | null }

export type SaveCheckInOptions = {
  updatedAt: string
  // The ID for a day's first record. An existing live record keeps its ID.
  newId: () => string
  // This install's device id, written to device_id for sync. Left unchanged when not given.
  deviceId?: string | null
}

/** What goes to the server while a change waits: the sync fields, the day and the changed answers (RF-312). */
export type CheckInSentRecord = ChangedFieldsRecord<CheckInSyncRecord> & Pick<CheckInSyncRecord, 'day'>

export type CheckInRepository = {
  // The day's record, or null when nothing was ever saved for it.
  loadDay: (day: string) => Promise<CheckInRecord | null>
  // Saved days from `fromDay` to `toDay` (inclusive, "YYYY-MM-DD"), oldest first.
  listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]>
  // The oldest live day, or null.
  firstDay: () => Promise<string | null>
  // Whether both food questions were answered on a live day before `day`.
  hasFoodBefore: (day: string) => Promise<boolean>
  // Writes only the answers in `answers`; the others keep their stored value. Called on every tap.
  // When this leaves every answer empty, the day is no longer "done". Queues the record for sync.
  // With `unlessHealthErasedSince` (WriteOptions): throws `healthErased`, nothing written, after an erase since that count.
  // With `onlyIfNoRecord`: nothing is written or queued when the day has a record. A deleted one doesn't count.
  // Without a valid health agreement (RF-250) alcohol and smoke-free throw `healthConsentRequired`, and nothing of the call is
  // stored, also other answers in it. The others are stored (`savedWithoutAgreement`), and clearing always works; it creates no
  // record. With `needsHealthConsent` (setup's mood and drinks) every answer throws.
  // `isFromLog`: a confirmed log filled in the number of drinks, so the person can still correct it (RF-212). Every other number
  // is an answer and takes the mark away. The same number does only that: nothing is sent, and no past score follows.
  // A log writes only an empty number or a marked one, as the day is stored at that moment (RF-214).
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>, options: SaveCheckInOptions & { unlessHealthErasedSince?: number; onlyIfNoRecord?: boolean; needsHealthConsent?: boolean; isFromLog?: boolean }) => Promise<void>
  // Done tapped (a time) or undone (null). Queued for sync like an answer (decision 9); a call that changes
  // nothing queues nothing. `unlessHealthErasedSince`: as in `saveAnswers` (RF-165).
  setDoneAt: (day: string, doneAt: string | null, options: SaveCheckInOptions & { unlessHealthErasedSince?: number }) => Promise<void>
  // Deletes the day's record (a tombstone, so other devices learn about it) and queues the delete.
  deleteDay: (day: string, options: Omit<SaveCheckInOptions, 'newId'>) => Promise<void>

  // For the sync store (platform-sync SyncStore). Records in the wire format, tombstones included. While a change waits, only
  // what waits: sync compares this with what it sent, and moves it onto the server's row when another phone made that one first.
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, CheckInSentRecord>>
  // Writes records as given (the merge already happened). Sleep times a record leaves out are kept, and times from before
  // they synced are queued when the account has none (`sleepSync`). The "from a log" mark stays while the
  // number is the same. A live record for a day that already has another live record locally: skipped if that one has unpushed changes (the next push adopts it into the server's record), otherwise
  // the local one becomes a tombstone.
  putSyncRecords: (records: readonly CheckInSyncRecord[]) => Promise<void>
  // Tombstones without queueing anything (the server no longer has these records).
  markDeleted: (ids: readonly string[]) => Promise<void>
  // Hard-deletes records the server never had under these ids (a rekeyed insert). Their sleep times and "from a log" mark are carried
  // over to the next record written for the same day, or to the tombstone of that day which a sync write revives. With
  // `mergeInto` (the server's record for the day, already on the phone) and that record live, they fill it now when it
  // has none, or an older carry for the day does. A tombstone target holds none (the tombstone trigger), so they are
  // carried until its revival (RF-114). Nothing is queued here; times the account turns out not to have are queued when
  // its record is written.
  removeRecords: (ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  // Whether sleep times from before they synced wait in the queue, so the app asks for one more pass (RF-210 part S).
  hasSleepTimesToSend: () => Promise<boolean>
  // The server stored these pushed records: sleep times that are still the same count as sent, and an edit queued during
  // the push leaves them out. Sent again, they could replace a newer change from another phone.
  markSent: (pushed: readonly { record: CheckInSyncRecord; sequence: number }[]) => Promise<void>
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

// Answer columns that are always in the wire record. The sleep times are there only when this phone changed them.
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
  ...(row.sleep_cleared === 1 ? { sleepCleared: true } : {}),
  ...(row.drinks_from_log === 1 ? { drinksFromLog: true } : {}),
})

const longestNightMs = 25 * 3_600_000
const dayMs = 24 * 3_600_000

// The server's checks (20270108200000). A row that breaks one is refused with its other answers, so times that break them
// (a clock change can give an end before the start) are sent as none. The score doesn't count them either.
const isSendableNight = (day: string, { sleep_start: start, sleep_end: end }: Pick<SleepColumns, 'sleep_start' | 'sleep_end'>): boolean => {
  if (start === null || end === null) return false
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)
  const dayStartMs = Date.parse(`${day}T00:00:00.000Z`)
  // Comparisons with NaN (an unreadable time) are false.
  return endMs >= startMs && endMs - startMs <= longestNightMs && endMs >= dayStartMs - dayMs && endMs < dayStartMs + 2 * dayMs
}

// `sleepCleared` only as true: a night that never had times may have some from another phone, which the server then keeps.
const sleepWireFields = (row: CheckInRow): Pick<CheckInSyncRecord, 'sleepStart' | 'sleepEnd' | 'sleepCleared'> => {
  if (row.sleep_sync !== sleepSync.changed) return {}
  if (isSendableNight(row.day, row)) return { sleepStart: row.sleep_start, sleepEnd: row.sleep_end }
  return { sleepStart: null, sleepEnd: null, ...(row.sleep_cleared === 1 ? { sleepCleared: true } : {}) }
}

// The wire record, in the same shape as the backfills in migrations 4 and 7. Without `drinks_from_log`, which stays here.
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
  ...sleepWireFields(row),
})

const selectColumns = `id, day, ${Object.values(columns).join(', ')}, sleep_sync, sleep_cleared, drinks_from_log, done_at, updated_at, deleted, device_id`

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

// A row sent again after a restore of the server says "no night" with its original stamp, so the server can compare it with a
// night from another phone. An edit has no stamp and would win: it leaves out a "no night" that it only repeats.
// A record without the field said nothing about the night, so clearing it is news.
const forgetRepeatedNoNight = async (db: SqlDatabase, id: string) => {
  const sentAgain = await db.getFirst(
    `SELECT 1 AS found FROM sync_outbox
     WHERE table_name = ? AND record_id = ? AND original_stamp IS NOT NULL AND json_type(record, '$.sleepEnd') = 'null'`,
    [checkInSyncTable, id],
  )
  if (!sentAgain) return
  const row = await rowById(db, id)
  if (!row || row.sleep_sync !== sleepSync.changed || isSendableNight(row.day, row)) return
  await db.run(`UPDATE checkins SET sleep_sync = ${sleepSync.same} WHERE id = ?`, [id])
}

const sentRow = { table: checkInSyncTable, selectColumns, toSyncRecord: toCheckInSyncRecord }

// In each record that goes up, where the row has them: the day finds another phone's row, and the sleep times say themselves
// whether they changed (`sleepWireFields`).
const alwaysNamed = ['day', 'sleepStart', 'sleepEnd', 'sleepCleared'] as const

// Answers that mean nothing apart. The server refuses a list of limit groups without the "Yes" it belongs to. The tags say what
// affects this mood, not the one another phone saved.
const answeredTogether: readonly (readonly (keyof CheckInSyncRecord)[])[] = [
  ['limitAnswer', 'limitGroups'],
  ['mood', 'moodTags'],
]

// Queues what changed in the stored row, with what already waits, in the same transaction (RF-312, changedFields.ts). Otherwise
// old answers, or none, would go along and replace those of another phone. A record created on this phone is an insert; an
// earlier waiting insert stays one (enqueueSyncChange). Anything else the server already has.
const queueChanges = async (db: SqlDatabase, id: string, operation: SyncOperation, changed: readonly (keyof CheckInSyncRecord)[]) => {
  await forgetRepeatedNoNight(db, id)
  const together = answeredTogether.filter((fields) => fields.some((field) => changed.includes(field))).flat()
  await queueChangedFields(db, sentRow, id, [...alwaysNamed, ...changed, ...together], operation)
}

// Sleep times from before they synced (RF-227): only they go, and the server saves them only if it still has none for that
// night. Another phone may have saved the night, or a mood, since the download that showed none. An answer given here before
// the push replaces this entry; the server's answer to that one queues it again.
const queueSleepImport = async (db: SqlDatabase, id: string) => {
  const row = await rowById(db, id)
  if (!row) return
  await enqueueSyncChange(db, checkInSyncTable, { id, sleepStart: row.sleep_start, sleepEnd: row.sleep_end, sleepOnlyIfEmpty: true }, 'update')
}

/** SQL: whether an outbox entry is such an import. */
export const isSleepImportSql = "(json_extract(record, '$.sleepOnlyIfEmpty') IS 1)"

/**
 * After the server was restored from a backup (serverRestore.ts), it may have lost the times this phone left out because
 * the account had them; its answer would then empty them here. So they go once more: with the rows sent again (`ids`) and
 * with every waiting change. "No night" goes only with a row sent again under the server's own stamp, which the server
 * compares. Elsewhere it would remove a night another phone confirmed and this one never downloaded.
 *
 * A waiting change goes with the whole row: the server may have lost the row, and the change alone would make one without the
 * other answers (RF-312).
 */
export const sendSleepTimesAgain = async (db: SqlDatabase, ids: readonly string[]): Promise<void> => {
  const waiting = await db.getAll<{ id: string }>(`SELECT record_id AS id FROM sync_outbox WHERE table_name = ? AND NOT ${isSleepImportSql}`, [checkInSyncTable])
  const waitingIds = waiting.map(({ id }) => id)
  const markChanged = async (id: string, canSayNoNight: (row: CheckInRow) => boolean) => {
    const row = await rowById(db, id)
    if (row?.deleted !== 0 || row.sleep_sync !== sleepSync.same) return
    if (!isSendableNight(row.day, row) && !canSayNoNight(row)) return
    await db.run(`UPDATE checkins SET sleep_sync = ${sleepSync.changed} WHERE id = ?`, [id])
  }
  for (const id of ids) await markChanged(id, (row) => !isPhoneStamp(row.updated_at))
  for (const id of waitingIds) await markChanged(id, () => false)
  for (const id of waitingIds) {
    const row = await rowById(db, id)
    if (row?.deleted !== 0) continue
    await db.run('UPDATE sync_outbox SET record = ? WHERE table_name = ? AND record_id = ?', [JSON.stringify(toCheckInSyncRecord(row)), checkInSyncTable, id])
  }
}

const deviceAssignment = (deviceId: string | null | undefined): { sql: string[]; values: SqlValue[] } =>
  deviceId === undefined ? { sql: [], values: [] } : { sql: ['device_id = ?'], values: [deviceId] }

const wireValues = (record: CheckInSyncRecord): SqlValue[] => wireKeys.map((key) => toSql(record[key]))

const upsertSyncRecord = (db: SqlDatabase, record: CheckInSyncRecord, sleep: SleepColumns, drinksFromLog: 1 | null) =>
  db.run(
    `INSERT INTO checkins (id, day, ${Object.values(wireColumns).join(', ')}, sleep_start, sleep_end, sleep_sync, sleep_cleared, drinks_from_log, done_at, updated_at, deleted, device_id)
     VALUES (?, ?, ${placeholders(wireKeys.length)}, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET day = excluded.day, ${Object.values(wireColumns)
       .map((column) => `${column} = excluded.${column}`)
       .join(', ')}, sleep_start = excluded.sleep_start, sleep_end = excluded.sleep_end, sleep_sync = excluded.sleep_sync,
       sleep_cleared = excluded.sleep_cleared, drinks_from_log = excluded.drinks_from_log, done_at = excluded.done_at, updated_at = excluded.updated_at, deleted = excluded.deleted,
       device_id = excluded.device_id`,
    [
      record.id,
      record.day,
      ...wireValues(record),
      sleep.sleep_start,
      sleep.sleep_end,
      sleep.sleep_sync,
      sleep.sleep_cleared,
      drinksFromLog,
      record.doneAt,
      record.updatedAt,
      record.deleted ? 1 : 0,
      record.deviceId,
    ],
  )

const hasTimes = ({ sleep_start: start, sleep_end: end }: Pick<SleepColumns, 'sleep_start' | 'sleep_end'>) => start !== null || end !== null

const loggedDrinksOf = (row: CheckInRow): number | null => (row.drinks_from_log === 1 ? row.drinks : null)

const takeCarried = async (db: SqlDatabase, day: string): Promise<CarriedColumns | null> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  if (!row) return null
  await db.run('DELETE FROM sync_state WHERE key = ?', [dayCarryKey(day)])
  // A carry from before migration 21 has no `sleep_sync`: those times never reached the account. Before 22, no
  // `sleep_cleared`; before 30, no `logged_drinks`.
  return { sleep_sync: sleepSync.unsent, sleep_cleared: null, logged_drinks: null, ...(JSON.parse(row.value) as Pick<SleepColumns, 'sleep_start' | 'sleep_end'>) }
}

// The nights with times on this phone: day → the row's id. Null: carried, between a rekey and the server's record.
const nightsWithTimes = async (db: SqlDatabase): Promise<Map<string, string | null>> => {
  const prefix = dayCarryKey('')
  const carried = await db.getAll<{ key: string; value: string }>('SELECT key, value FROM sync_state WHERE substr(key, 1, ?) = ?', [prefix.length, prefix])
  const rows = await db.getAll<{ id: string; day: string }>('SELECT id, day FROM checkins WHERE deleted = 0 AND (sleep_start IS NOT NULL OR sleep_end IS NOT NULL)')
  return new Map<string, string | null>([
    ...carried
      .filter(({ value }) => hasTimes(JSON.parse(value) as Pick<SleepColumns, 'sleep_start' | 'sleep_end'>))
      .map(({ key }) => [key.slice(prefix.length), null] as const),
    ...rows.map(({ id, day }) => [day, id] as const),
  ])
}

// Around what the server changes: a night this phone had times for and that was cleared, or whose check-in is gone, is one
// the past scores must follow (scoreChanges.ts). Not one that is only empty: then the account lost it, nobody cleared it.
const noteNightsClearedByServer = async (transaction: SqlDatabase, apply: () => Promise<void>) => {
  const before = await nightsWithTimes(transaction)
  await apply()
  if (before.size === 0) return
  const after = await nightsWithTimes(transaction)
  for (const [day, id] of before) {
    if (after.has(day)) continue
    const live = await transaction.getFirst<Pick<CheckInRow, 'id' | 'sleep_cleared'>>('SELECT id, sleep_cleared FROM checkins WHERE day = ? AND deleted = 0', [day])
    const isGone = live === null || (id !== null && live.id !== id)
    if (isGone || live.sleep_cleared === 1) await addScoreChangeOfRow(transaction, { kind: 'sleepCleared', day })
  }
}

const isPending = async (db: SqlDatabase, id: string) =>
  (await db.getFirst('SELECT 1 AS pending FROM sync_outbox WHERE table_name = ? AND record_id = ?', [checkInSyncTable, id])) !== null

/** Whether the waiting change names the sleep times: then they are still to be sent. */
const isSleepPending = async (db: SqlDatabase, id: string) =>
  (await db.getFirst("SELECT 1 AS pending FROM sync_outbox WHERE table_name = ? AND record_id = ? AND json_type(record, '$.sleepEnd') IS NOT NULL", [
    checkInSyncTable,
    id,
  ])) !== null

/**
 * The answers that are saved also without a valid health agreement: on this phone only, as sync sends nothing and no score is
 * worked out then (RF-250; Dr. Fatima, rulings-2026-12-31-setup-profile.md). Any other new answer is refused, a new field too
 * until someone decides.
 */
const savedWithoutAgreement: ReadonlySet<keyof CheckInAnswers> = new Set([
  'mood', 'moodTags', 'rested', 'goodGroups', 'limitAnswer', 'limitGroups', 'extras', 'sleepStart', 'sleepEnd',
])

// Another number than one a log filled in is somebody's answer.
const hasOwnDrinks = ({ drinks, drinks_from_log }: CheckInRow): boolean => drinks !== null && drinks_from_log !== 1

/**
 * Writes the answers in the caller's transaction and queues the record, without asking for the health agreement. A log
 * (`isFromLog`) never replaces a number the person gave, also one that a download stored since the log was made (RF-214).
 * True: an answer was written. A saved score of that day follows it only if the caller puts it on the list.
 */
export const saveAnswersIn = async (
  transaction: SqlDatabase,
  day: string,
  given: Partial<CheckInAnswers>,
  options: SaveCheckInOptions & { onlyIfNoRecord?: boolean; isFromLog?: boolean },
): Promise<boolean> => {
  const existing = await liveId(transaction, day)
  const stored = existing === null ? null : await rowById(transaction, existing)
  const answers = options.isFromLog && stored && hasOwnDrinks(stored) ? { ...given, drinks: undefined } : given
  const keys = answerKeys.filter((key) => answers[key] !== undefined)
  if (options.onlyIfNoRecord && existing) return false
  if (!existing && keys.every((key) => answers[key] === null)) return false
  const { id, created } = await ensureRecord(transaction, day, options)
  const before = stored ?? (await rowById(transaction, id))
  if (before && !options.isFromLog && keys.length === 1 && before.drinks_from_log === 1 && answers.drinks === before.drinks) {
    await transaction.run('UPDATE checkins SET drinks_from_log = NULL WHERE id = ?', [id])
    return false
  }
  // Every answer syncs. A call without one has nothing for the server and keeps updated_at.
  const queues = created || keys.length > 0
  const device = queues ? deviceAssignment(options.deviceId) : { sql: [], values: [] }
  // Set here, the sleep times go with the next push, also as null: that is how a cleared time reaches the account.
  const sleep = keys.some((key) => key === 'sleepStart' || key === 'sleepEnd') ? [`sleep_sync = ${sleepSync.changed}`] : []
  const mark = answers.drinks === undefined ? [] : [`drinks_from_log = ${options.isFromLog && answers.drinks !== null ? 1 : 'NULL'}`]
  const stamp = queues ? { sql: ['updated_at = ?'], values: [options.updatedAt] } : { sql: [], values: [] }
  // CHECKs run on the finished row, so "No" can clear limit_groups and set limit_answer in one write.
  const assignments = [...keys.map((key) => `${columns[key]} = ?`), ...sleep, ...mark, ...device.sql, ...stamp.sql]
  const values = keys.map((key) => toSql(answers[key] ?? null))
  if (assignments.length > 0) {
    await transaction.run(`UPDATE checkins SET ${assignments.join(', ')} WHERE id = ?`, [
      ...values,
      ...device.values,
      ...stamp.values,
      id,
    ])
  }
  if (sleep.length > 0) {
    const hadTimes = before !== null && (hasTimes(before) || before.sleep_cleared === 1)
    await transaction.run(
      'UPDATE checkins SET sleep_cleared = CASE WHEN sleep_start IS NULL AND sleep_end IS NULL THEN ? END WHERE id = ?',
      [hadTimes ? 1 : null, id],
    )
    const after = await rowById(transaction, id)
    if (before && hasTimes(before) && after && !hasTimes(after)) await addScoreChangeOfRow(transaction, { kind: 'sleepCleared', day })
  }
  // Clearing every answer makes the day "not answered" again (daily check-in 5).
  await transaction.run(
    `UPDATE checkins SET done_at = NULL WHERE id = ? AND ${Object.values(columns)
      .map((column) => `${column} IS NULL`)
      .join(' AND ')}`,
    [id],
  )
  if (queues) {
    const isDoneTakenBack = before !== null && before.done_at !== null && (await rowById(transaction, id))?.done_at === null
    await queueChanges(transaction, id, created ? 'insert' : 'update', isDoneTakenBack ? [...keys, 'doneAt'] : keys)
  }
  return keys.length > 0
}

// Typed reads and writes for the daily check-in. Everything stays in the encrypted database on the phone; the
// wire fields are queued in sync_outbox and leave the phone only through sync (health-data consent required).
export const createCheckInRepository = (
  db: SqlDatabase,
  { checkHealthAgreement = checkLatestHealthAnswer }: Pick<HealthRepositoryOptions, 'checkHealthAgreement'> = {},
): CheckInRepository => {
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
    // A new row, or a revived tombstone (its trigger emptied the times), takes the day's carry (RF-114).
    const revives = existing?.deleted === 1 && !record.deleted
    const stays = existing !== null && !revives
    const carried = stays ? null : await takeCarried(transaction, record.day)
    const local: SleepColumns = (stays ? existing : carried) ?? noSleep
    // The record can't say where its number comes from: another number than this phone's log gave is somebody's answer (RF-212).
    const loggedDrinks = stays ? loggedDrinksOf(existing) : (carried?.logged_drinks ?? null)
    const drinksFromLog = !record.deleted && loggedDrinks !== null && record.drinks === loggedDrinks ? 1 : null
    const write = (sleep: SleepColumns) => upsertSyncRecord(transaction, record, sleep, drinksFromLog)
    // A record with a waiting change is this phone's own edit, moved onto the server's row (a rekey): still to be sent.
    const isWaiting = await isPending(transaction, record.id)
    if (record.sleepStart === undefined || record.sleepEnd === undefined) {
      // A server without the columns (a rollback) doesn't have these times, also when this phone just sent them. The
      // other nights are marked in putSyncRecords.
      const isUnknown = !isWaiting && hasTimes(local)
      await write(isUnknown ? { ...local, sleep_sync: sleepSync.unsent } : local)
      return
    }
    // A cleared night is not empty: the person removed its times, so older ones here go too (RF-227).
    const isAccountEmpty = record.sleepStart === null && record.sleepEnd === null && record.sleepCleared !== true
    if (!record.deleted && isAccountEmpty && local.sleep_sync === sleepSync.unsent && isSendableNight(record.day, local)) {
      await write(local)
      if (!isWaiting) await queueSleepImport(transaction, record.id)
      return
    }
    await write({
      sleep_start: record.sleepStart,
      sleep_end: record.sleepEnd,
      sleep_sync: (await isSleepPending(transaction, record.id)) ? sleepSync.changed : sleepSync.same,
      sleep_cleared: record.sleepCleared === true && record.sleepStart === null && record.sleepEnd === null ? 1 : null,
    })
  }

  return {
    loadDay: async (day) => (await listDays(day, day))[0] ?? null,
    listDays,

    firstDay: async () => (await db.getFirst<{ day: string | null }>('SELECT MIN(day) AS day FROM checkins WHERE deleted = 0'))?.day ?? null,

    hasFoodBefore: async (day) =>
      (await db.getFirst(
        `SELECT 1 AS found FROM checkins WHERE deleted = 0 AND day < ? AND good_groups IS NOT NULL
         AND (limit_answer = 0 OR (limit_answer = 1 AND limit_groups IS NOT NULL AND limit_groups <> '[]')) LIMIT 1`,
        [day],
      )) !== null,

    saveAnswers: (day, answers, options) =>
      db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) throw healthErasedError()
        const keys = answerKeys.filter((key) => answers[key] !== undefined)
        // Setup's answers wait without the agreement, mood too (RF-250).
        if (options.needsHealthConsent || keys.some((key) => answers[key] !== null && !savedWithoutAgreement.has(key))) {
          await requireHealthAgreement(transaction, checkHealthAgreement)
        }
        const isAnswered = await saveAnswersIn(transaction, day, answers, options)
        if (isAnswered) await addAnswerChange(transaction, { kind: 'checkInAnswered', day }, options.updatedAt)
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
        await queueChanges(transaction, id, created ? 'insert' : 'update', ['doneAt'])
      }),

    deleteDay: (day, options) =>
      db.transaction(async (transaction) => {
        const id = await liveId(transaction, day)
        if (!id) return
        const before = await rowById(transaction, id)
        if (before && hasTimes(before)) await addScoreChangeOfRow(transaction, { kind: 'sleepCleared', day })
        const device = deviceAssignment(options.deviceId)
        await transaction.run(`UPDATE checkins SET ${[...device.sql, 'deleted = 1', 'updated_at = ?'].join(', ')} WHERE id = ?`, [
          ...device.values,
          options.updatedAt,
          id,
        ])
        await queueChanges(transaction, id, 'update', [])
      }),

    getSyncRecords: async (ids) => {
      if (ids.length === 0) return new Map()
      const rows = await db.getAll<CheckInRow>(`SELECT ${selectColumns} FROM checkins WHERE id IN (${placeholders(ids.length)})`, [
        ...ids,
      ])
      const records = new Map(rows.map((row) => [row.id, toCheckInSyncRecord(row)]))
      const imports = await db.getAll<{ id: string }>(`SELECT record_id AS id FROM sync_outbox WHERE table_name = ? AND ${isSleepImportSql}`, [checkInSyncTable])
      const sent = new Map<string, CheckInSentRecord>()
      for (const [id, record] of await onlyWaitingFields(db, checkInSyncTable, records)) sent.set(id, { ...record, day: records.get(id)!.day })
      // Sleep times waiting alone (RF-227) are no change of the row.
      for (const { id } of imports) {
        const record = records.get(id)
        if (record) sent.set(id, record)
      }
      return sent
    },

    putSyncRecords: (records) =>
      db.transaction(async (transaction) => {
        // Tombstones first, so a day deleted and created again on another phone frees its slot.
        const ordered = [...records.filter((record) => record.deleted), ...records.filter((record) => !record.deleted)]
        // A live record without the fields comes from a server without the columns (a rollback): the account no longer has
        // any night, also those of the days not in this call. A record with a waiting change is this phone's own edit moved
        // onto the server's row (a rekey), which leaves them out too. Read before the writes.
        let isAccountWithoutTimes = false
        for (const record of ordered) {
          const leavesOut = !record.deleted && (record.sleepStart === undefined || record.sleepEnd === undefined)
          if (leavesOut && !(await isPending(transaction, record.id))) isAccountWithoutTimes = true
        }
        await noteNightsClearedByServer(transaction, async () => {
          for (const record of ordered) await putOne(transaction, record)
        })
        if (isAccountWithoutTimes) {
          await transaction.run(
            `UPDATE checkins SET sleep_sync = ${sleepSync.unsent}
             WHERE deleted = 0 AND sleep_sync = ${sleepSync.same} AND (sleep_start IS NOT NULL OR sleep_end IS NOT NULL)`,
          )
        }
      }),

    markDeleted: async (ids) => {
      if (ids.length === 0) return
      await db.transaction((transaction) =>
        noteNightsClearedByServer(transaction, async () => {
          await transaction.run(`UPDATE checkins SET deleted = 1 WHERE id IN (${placeholders(ids.length)})`, [...ids])
        }),
      )
    },

    removeRecords: (ids, options) =>
      db.transaction(async (transaction) => {
        for (const id of ids) {
          const row = await rowById(transaction, id)
          if (!row) continue
          const removed: SleepColumns = { sleep_start: row.sleep_start, sleep_end: row.sleep_end, sleep_sync: row.sleep_sync, sleep_cleared: row.sleep_cleared }
          const target = options?.mergeInto === undefined ? null : await rowById(transaction, options.mergeInto)
          if (target && target.id !== id && target.deleted === 0) {
            const older = await takeCarried(transaction, row.day)
            // Times cleared on the removed row stay cleared, and so do times cleared on the target.
            const own = hasTimes(removed) || removed.sleep_sync === sleepSync.changed || removed.sleep_cleared === 1 ? removed : older
            if (own && (hasTimes(own) || own.sleep_cleared === 1) && !hasTimes(target) && target.sleep_cleared !== 1 && target.sleep_sync !== sleepSync.changed) {
              await transaction.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = ?, sleep_cleared = ? WHERE id = ?', [
                own.sleep_start,
                own.sleep_end,
                hasTimes(own) ? sleepSync.unsent : target.sleep_sync,
                own.sleep_cleared,
                target.id,
              ])
            }
            await transaction.run('DELETE FROM checkins WHERE id = ?', [id])
            continue
          }
          await transaction.run(
            'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
            [dayCarryKey(row.day), JSON.stringify({ ...removed, logged_drinks: loggedDrinksOf(row) } satisfies CarriedColumns)],
          )
          await transaction.run('DELETE FROM checkins WHERE id = ?', [id])
        }
      }),

    hasSleepTimesToSend: async () =>
      (await db.getFirst(
        `SELECT 1 AS found FROM sync_outbox
         WHERE table_name = ? AND rejections = 0 AND parked = 0 AND json_extract(record, '$.sleepOnlyIfEmpty') = 1 LIMIT 1`,
        [checkInSyncTable],
      )) !== null,

    markSent: (pushed) =>
      db.transaction(async (transaction) => {
        for (const { record, sequence } of pushed) {
          if (record.sleepStart === undefined || record.sleepEnd === undefined) continue
          const row = await rowById(transaction, record.id)
          if (row?.sleep_sync !== sleepSync.changed) continue
          const { sleepStart, sleepEnd, sleepCleared } = sleepWireFields(row)
          if (sleepStart !== record.sleepStart || sleepEnd !== record.sleepEnd || sleepCleared !== record.sleepCleared) continue
          await transaction.run(`UPDATE checkins SET sleep_sync = ${sleepSync.same} WHERE id = ?`, [record.id])
          // The entry that was pushed stays whole: after a stop here it is pushed again as it was.
          await transaction.run(
            `UPDATE sync_outbox SET record = json_remove(record, '$.sleepStart', '$.sleepEnd', '$.sleepCleared')
             WHERE table_name = ? AND record_id = ? AND sequence <> ?`,
            [checkInSyncTable, record.id, sequence],
          )
        }
      }),

    listIds: async () => (await db.getAll<{ id: string }>('SELECT id FROM checkins')).map((row) => row.id),
  }
}
