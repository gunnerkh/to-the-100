import { checkInDayFor, isLaterReading, readingDayFor } from '@tothe100/core-scoring'
import { randomUuidSql } from './consts/uuid'
import { isFirstFullPullDone } from './firstFullPull'
import { isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { addScoreChangeOfRow, dayDeletedReadingCounted } from './scoreChanges'
import { createSyncedTable, queueRow, tombstoneRow, type AroundServerChange, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { RecordChangeHook, SqlDatabase, WriteOptions } from './types'

// Health number readings (architecture 5.3.7, F7; phone migration `create_health_numbers`, server `health_numbers`).
// Stored as entered, in the person's unit: nothing here converts or rounds (ruling 1). The entry checks are
// @tothe100/core-health-numbers' `validateHealthReading`, run by the screen before it saves; the table's CHECKs refuse
// only structural mistakes, the same as the server's. No photo, file or extraction column (decision 67).
//
// Blood pressure from the health app is in the same table, source `health` (architecture 5.3.7, "the storage rule"; migration
// `health_numbers_from_health`). Its numbers are in `imported_value` and `imported_value_secondary`, on this phone only; the
// account gets the time, the answer and the source. `measured_at` on a tombstone is the "deleted here" mark: no phone
// copies a reading measured less than a minute from it again.

export type HealthNumberRowType = 'blood_pressure' | 'hba1c' | 'fasting_glucose' | 'ldl_cholesterol' | 'non_hdl_cholesterol'
export type HealthNumberRowUnit = 'mmHg' | 'percent' | 'mmol/mol' | 'mmol/L' | 'mg/dL'
/** Keyboard dictation is `manual`; `lab_photo` means the values were read from a photo that was never kept. */
export type HealthNumberRowSource = 'manual' | 'lab_photo'
export type TargetRangeRowAnswer = 'yes' | 'no' | 'not_sure'

/** What the entry screen or a confirmed lab card saves. */
export type HealthNumberInput = {
  numberType: HealthNumberRowType
  /** Systolic for blood pressure. */
  value: number
  /** Diastolic, blood pressure only (below `value`); null for every other type. */
  valueSecondary: number | null
  unit: HealthNumberRowUnit
  /** "YYYY-MM-DD", the date on the cuff or the lab report. */
  measuredOn: string
  /** Asked with every new reading (ruling 5). */
  inTargetRange: TargetRangeRowAnswer
  source: HealthNumberRowSource
}

/** A live reading as stored, typed or from a lab photo. */
export type HealthNumberRecord = HealthNumberInput & {
  id: string
  /** When the person saved it (export "date saved"); not moved by later edits. Null only on a row from an older server. */
  savedAt: string | null
  /**
   * "YYYY-MM-DD", the check-in day in which the reading got its `measuredOn` (RF-238): set at the save and when the date
   * changes, kept by every other edit. Null on a reading dated before this was stored, or in an older app.
   */
  dateSetOn: string | null
  updatedAt: string
}

/** A live blood pressure from the health app as stored. Only `inTargetRange` can be changed. */
export type ImportedReadingRecord = {
  id: string
  numberType: 'blood_pressure'
  source: 'health'
  /** Systolic and diastolic in mmHg. Null on a phone that didn't read them: they are never in the account. */
  numbers: { value: number; valueSecondary: number } | null
  /** "YYYY-MM-DD", the calendar date where it was read. */
  measuredOn: string
  /** ISO time, from the health app. */
  measuredAt: string
  /** Null until the person answers. Ask only where the numbers are shown (Dr. Fatima, rulings-2026-12-27.md 6.1). */
  inTargetRange: TargetRangeRowAnswer | null
  /** When it was imported, and from the first answer on the time of that answer. */
  savedAt: string
  updatedAt: string
}

/** One blood pressure as the health app gave it, in whole mmHg. */
export type HealthAppReading = { measuredAt: string; measuredOn: string; systolic: number; diastolic: number }

/** One read of the health app's blood pressure, after the Health import floor. */
export type HealthAppReadings = {
  readings: readonly HealthAppReading[]
  /** ISO times between which everything was read. A saved reading outside them can't be checked. */
  from: string
  to: string
  /**
   * Whether a missing reading may count as "deleted in the health app": Android with the permission granted, iPhone never
   * by itself (`null`: Apple hides a refused permission, so there must be another reading). False: never.
   */
  isAllowed: boolean | null
}

export type SettleImportedOptions = WriteOptions & {
  /**
   * The unanswered reading whose page is open (health-numbers 7.1, Q-H8): it isn't replaced and no newer one is saved. Settle
   * again without it when the page closes. Deletions never wait.
   */
  openReadingId?: string
}

/** The wire record (backend `health_numbers`, camelCase; platform-sync's `HealthNumberSyncRecord` has the same shape). */
export type HealthNumberRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  numberType: HealthNumberRowType | null
  value: number | null
  valueSecondary: number | null
  unit: HealthNumberRowUnit | null
  measuredOn: string | null
  inTargetRange: TargetRangeRowAnswer | null
  source: HealthNumberRowSource | 'health' | null
  savedAt: string | null
  /**
   * ISO time, on a reading from the health app and on the tombstone of one deleted in our app. Always sent: null on the
   * tombstone of one that was replaced clears the time the server had.
   */
  measuredAt: string | null
  /** Left out when this phone has none, so the server keeps the day it has while the date stays the same. */
  dateSetOn?: string | null
}

// Every content column is null only on a tombstone (CHECK (deleted = 1 OR ... IS NOT NULL), migration 14).
type HealthNumberRow = {
  id: string
  number_type: HealthNumberRowType | null
  value: number | null
  value_secondary: number | null
  unit: HealthNumberRowUnit | null
  measured_on: string | null
  in_target_range: TargetRangeRowAnswer | null
  source: HealthNumberRowSource | 'health' | null
  saved_at: string | null
  date_set_on: string | null
  measured_at: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

type LiveHealthNumberRow = HealthNumberRow & {
  number_type: HealthNumberRowType
  value: number
  unit: HealthNumberRowUnit
  measured_on: string
  in_target_range: TargetRangeRowAnswer
  source: HealthNumberRowSource
}

export const healthNumbersSyncTable = 'health_numbers'

const selectColumns =
  'id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, saved_at, date_set_on, measured_at, updated_at, deleted, device_id'

const toRecord = (row: LiveHealthNumberRow): HealthNumberRecord => ({
  id: row.id,
  numberType: row.number_type,
  value: row.value,
  valueSecondary: row.value_secondary,
  unit: row.unit,
  measuredOn: row.measured_on,
  inTargetRange: row.in_target_range,
  source: row.source,
  savedAt: row.saved_at,
  dateSetOn: row.date_set_on,
  updatedAt: row.updated_at,
})

type ImportedRow = {
  id: string
  measured_on: string
  measured_at: string
  in_target_range: TargetRangeRowAnswer | null
  saved_at: string
  imported_value: number | null
  imported_value_secondary: number | null
  updated_at: string
}

const importedColumns = 'id, measured_on, measured_at, in_target_range, saved_at, imported_value, imported_value_secondary, updated_at'

const toImportedRecord = (row: ImportedRow): ImportedReadingRecord => ({
  id: row.id,
  numberType: 'blood_pressure',
  source: 'health',
  numbers: row.imported_value === null || row.imported_value_secondary === null ? null : { value: row.imported_value, valueSecondary: row.imported_value_secondary },
  measuredOn: row.measured_on,
  measuredAt: row.measured_at,
  inTargetRange: row.in_target_range,
  savedAt: row.saved_at,
  updatedAt: row.updated_at,
})

export const toHealthNumberRowSyncRecord = (row: HealthNumberRow): HealthNumberRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  numberType: row.number_type,
  value: row.value,
  valueSecondary: row.value_secondary,
  unit: row.unit,
  measuredOn: row.measured_on,
  inTargetRange: row.in_target_range,
  source: row.source,
  savedAt: row.saved_at,
  measuredAt: row.measured_at,
  ...(row.date_set_on === null ? {} : { dateSetOn: row.date_set_on }),
})

const contentColumns = ['number_type', 'value', 'value_secondary', 'unit', 'measured_on', 'in_target_range', 'source'] as const

const contentValues = (input: HealthNumberInput) => [
  input.numberType,
  input.value,
  input.valueSecondary,
  input.unit,
  input.measuredOn,
  input.inTargetRange,
  input.source,
]

// No natural key: several readings a day are fine, and the latest per number scores (scoring spec 6.5).
const spec: SyncedTableSpec<HealthNumberRow, HealthNumberRowSyncRecord> = {
  table: healthNumbersSyncTable,
  selectColumns,
  toSyncRecord: toHealthNumberRowSyncRecord,
  columns: [...contentColumns, 'saved_at', 'date_set_on', 'measured_at'],
  values: (record) => [
    record.numberType,
    record.value,
    record.valueSecondary,
    record.unit,
    record.measuredOn,
    record.inTargetRange,
    record.source,
    record.savedAt,
    record.dateSetOn ?? null,
    record.measuredAt,
  ],
  naturalKey: null,
  // This phone's "deleted here" mark stays when the server's tombstone has none.
  onUpdate: { measured_at: 'CASE WHEN excluded.deleted = 1 AND health_numbers.deleted = 1 THEN coalesce(excluded.measured_at, health_numbers.measured_at) ELSE excluded.measured_at END' },
  // Nobody deleted it in the app, as far as this phone knows. Right side: the row from before.
  onRemoved: 'measured_at = CASE WHEN deleted = 1 THEN measured_at END',
}

export type HealthNumbersRepository = SyncedTable<HealthNumberRowSyncRecord> & {
  /**
   * The live readings that were typed or read from a lab photo, of one number or all, for the history list: newest measurement first, then newest saved, then
   * id (so equal times still have one fixed order on every phone). Scoring uses `latestHealthNumbers`, never
   * `listReadings()[0]`: the first row here is a display order, not the scoring rule. Those from the health app are in
   * `listImportedReadings`: they can have no numbers and no answer.
   */
  listReadings: (numberType?: HealthNumberRowType) => Promise<HealthNumberRecord[]>
  /** The live blood pressures from the health app, newest first. */
  listImportedReadings: () => Promise<ImportedReadingRecord[]>
  /**
   * Brings the saved readings in line with one read of the health app, in one transaction (the storage rule): the numbers this
   * phone doesn't have yet, a reading that is gone there, and the newest one if it isn't saved, wasn't deleted here and is
   * later than every saved blood pressure. Call it only with a valid health agreement and after a read that worked. Writes
   * nothing after an erase since the read (`unlessHealthErasedSince`).
   */
  settleImported: (read: HealthAppReadings, options: SettleImportedOptions) => Promise<{ isChanged: boolean }>
  /**
   * The person's answer for a reading from the health app. The first one sets `savedAt`, so it never counts on an earlier day,
   * and past scores follow it from today on; they don't follow a later correction. Null, with nothing changed, for a
   * reading that is gone or whose numbers aren't on this phone.
   */
  answerImported: (id: string, answer: TargetRangeRowAnswer, options: Omit<WriteOptions, 'newId'>) => Promise<ImportedReadingRecord | null>
  /**
   * What became of an unanswered reading that was on an open page and may be gone because of another phone: null while it is
   * still saved. `reading` as it was when the page opened, because a tombstone doesn't have it. Ask after the whole download is
   * saved. Known limit: gone from the other phone's health app while a newer one is saved looks like "replaced".
   */
  whatBecameOf: (reading: Pick<ImportedReadingRecord, 'id' | 'measuredAt' | 'measuredOn'>) => Promise<'replaced' | 'deleted' | null>
  /**
   * Stores a new reading with a new id and queues the insert in the same transaction. `savedAt` is `updatedAt`, and
   * `dateSetOn` its check-in day in the phone's time zone. Returns it as stored. A structurally wrong reading (a unit of
   * another type, a diastolic not below the systolic) is refused by the table's checks and nothing is queued.
   * The past scores follow it (scoreChanges.ts): the app can be closed before the day it was saved gets its score.
   */
  insertReading: (input: HealthNumberInput, options: WriteOptions) => Promise<HealthNumberRecord>
  /**
   * Changes a live reading and queues the update in one transaction. `savedAt` stays the first save time, and
   * `dateSetOn` changes only with `measuredOn`. Returns the reading as stored, or null for an unknown or deleted id
   * (nothing changes or is queued), and for one from the health app (`answerImported`). Past scores don't follow a
   * correction (scoring spec 8.1).
   */
  updateReading: (id: string, input: HealthNumberInput, options: Omit<WriteOptions, 'newId'>) => Promise<HealthNumberRecord | null>
  /**
   * Tombstones the reading and queues the delete (delete wins; the row keeps no content). Unknown ids are skipped. Past scores
   * follow it. For one from the health app the tombstone keeps its time, so no phone copies it again, and another saved
   * reading measured less than a minute from it goes too. False when it was gone already, deleted or replaced: nothing changed.
   */
  deleteReading: (id: string, options: Omit<WriteOptions, 'newId'>) => Promise<boolean>
}

const liveReading = async (db: SqlDatabase, id: string) => {
  const row = await db.getFirst<LiveHealthNumberRow>(`SELECT ${selectColumns} FROM health_numbers WHERE id = ? AND deleted = 0 AND source <> 'health'`, [id])
  return row ? toRecord(row) : null
}

// `saved_at` is never empty on a live row (the table's CHECK).
type DatedRow = { id: string; number_type: HealthNumberRowType; measured_on: string; saved_at: string; date_set_on: string | null; measured_at: string | null; updated_at: string }

const datedColumns = 'id, number_type, measured_on, saved_at, date_set_on, measured_at, updated_at'

// Only those with an answer: one without is in no score, so no past day follows it.
const answeredRows = async (transaction: SqlDatabase): Promise<Map<string, DatedRow>> => {
  const rows = await transaction.getAll<DatedRow>(`SELECT ${datedColumns} FROM health_numbers WHERE deleted = 0 AND in_target_range IS NOT NULL`)
  return new Map(rows.map((row) => [row.id, row]))
}

const forScore = (row: Omit<DatedRow, 'number_type'>) => ({
  id: row.id,
  measuredOn: row.measured_on,
  savedAt: row.saved_at,
  measuredAt: row.measured_at,
  changedAt: row.updated_at,
  dateSetOn: row.date_set_on,
})

// In this phone's time zone of now, like the end of the day `latestHealthNumbers` compares the save time with (`savedBy`).
const savedDayOf = (row: DatedRow): string => checkInDayFor(new Date(row.saved_at))

const noteDeleted = (transaction: SqlDatabase, row: DatedRow) =>
  addScoreChangeOfRow(transaction, { kind: 'readingDeleted', day: dayDeletedReadingCounted({ savedAt: row.saved_at, dateSetOn: row.date_set_on }) })

const noteArrived = async (transaction: SqlDatabase, row: DatedRow) => {
  const ownDay = readingDayFor(forScore(row))
  const savedDay = savedDayOf(row)
  await addScoreChangeOfRow(transaction, { kind: 'readingArrived', day: ownDay > savedDay ? ownDay : savedDay })
}

/**
 * Runs `change` and puts the readings that came and went on the list past scores follow. Compares which answered readings are
 * live, so a correction, this phone's own readings coming back and a tombstone of an unknown reading add nothing, and the
 * first answer of one from the health app counts as its arrival.
 */
const withScoreChanges = async (transaction: SqlDatabase, change: () => Promise<void>, isArrivalNew: () => Promise<boolean> = async () => true) => {
  const before = await answeredRows(transaction)
  await change()
  const after = await answeredRows(transaction)
  for (const [id, row] of before) if (!after.has(id)) await noteDeleted(transaction, row)
  const arrived = [...after.values()].filter(({ id }) => !before.has(id))
  if (arrived.length === 0 || !(await isArrivalNew())) return
  for (const row of arrived) await noteArrived(transaction, row)
}

/** Readings from the health app measured less than this apart are the same one, whatever the numbers (`copiedReadingMaxGapMs`). */
export const sameImportedReadingMs = 60_000

const gapBetween = (first: string, second: string) => Math.abs(Date.parse(first) - Date.parse(second))
const isSameReading = (first: string, second: string) => gapBetween(first, second) < sameImportedReadingMs

type Stamp = Pick<WriteOptions, 'updatedAt' | 'deviceId'>
type ImportWrite = { transaction: SqlDatabase; stamp: Stamp; onRecordChanged?: RecordChangeHook }

const importedRows = (db: SqlDatabase) =>
  db.getAll<ImportedRow>(`SELECT ${importedColumns} FROM health_numbers WHERE deleted = 0 AND source = 'health' ORDER BY measured_at DESC, id DESC`)

const markedTimes = async (db: SqlDatabase) =>
  (await db.getAll<{ measured_at: string }>('SELECT measured_at FROM health_numbers WHERE deleted = 1 AND measured_at IS NOT NULL')).map((row) => row.measured_at)

const bloodPressures = async (db: SqlDatabase) =>
  (await db.getAll<DatedRow>(`SELECT ${datedColumns} FROM health_numbers WHERE deleted = 0 AND number_type = 'blood_pressure'`)).map(forScore)

const deviceSql = ({ deviceId }: Stamp) => (deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] })

// Not "deleted here": the tombstone loses the time, so the reading may come back if the rule allows it.
const dropImported = async ({ transaction, stamp, onRecordChanged }: ImportWrite, id: string) => {
  const device = deviceSql(stamp)
  await transaction.run(`UPDATE health_numbers SET deleted = 1, measured_at = NULL, updated_at = ?${device.sql} WHERE id = ?`, [stamp.updatedAt, ...device.values, id])
  await queueRow(transaction, spec, id, 'update', onRecordChanged)
}

const keepNumbers = (transaction: SqlDatabase, id: string, { value, valueSecondary }: { value: number | null; valueSecondary: number | null }) =>
  transaction.run('UPDATE health_numbers SET imported_value = ?, imported_value_secondary = ? WHERE id = ? AND imported_value IS NULL', [value, valueSecondary, id])

// The numbers of the same reading saved twice, from the nearest copy that has them.
const takeNumbers = async (transaction: SqlDatabase, row: ImportedRow, copies: readonly ImportedRow[]) => {
  if (row.imported_value !== null) return
  const [nearest] = copies
    .filter((copy) => copy.imported_value !== null && isSameReading(copy.measured_at, row.measured_at))
    .sort((first, second) => gapBetween(first.measured_at, row.measured_at) - gapBetween(second.measured_at, row.measured_at))
  if (nearest) await keepNumbers(transaction, row.id, { value: nearest.imported_value, valueSecondary: nearest.imported_value_secondary })
}

// A tombstone from the server clears the numbers of its copy before `settleSaved` can compare the two (RF-282).
const takeNumbersOfGone = async (transaction: SqlDatabase, withNumbers: readonly ImportedRow[]) => {
  const saved = await importedRows(transaction)
  const gone = withNumbers.filter(({ id }) => !saved.some((row) => row.id === id))
  for (const row of saved) await takeNumbers(transaction, row, gone)
}

type BloodPressure = Parameters<typeof isLaterReading>[0]

/**
 * Two from the health app go by the moment they were measured, then the id: the same on every phone, in any time zone.
 * Otherwise the order of the score.
 */
export const isLaterBloodPressure = (a: BloodPressure, b: BloodPressure): boolean => {
  if (!a.measuredAt || !b.measuredAt) return isLaterReading(a, b)
  const difference = Date.parse(a.measuredAt) - Date.parse(b.measuredAt)
  return difference === 0 ? a.id > b.id : difference > 0
}

/**
 * The storage rule for the saved readings, after anything that adds, answers or deletes a blood pressure here or on another
 * phone. What is measured less than a minute from a mark goes, answered too. One without an answer also goes when it is the
 * same reading as an answered one, or when any other blood pressure is later. So of the same reading saved twice without an
 * answer the later one stays, and two answered ones both stay.
 *
 * "Later" is one fixed order, so the latest one stays on every phone, whatever each has downloaded so far. A choice between
 * neighbours isn't safe: a may be the same reading as b and b as c, but not a as c, and two phones could each drop the one the
 * other kept.
 */
const settleSaved = async (write: ImportWrite, openReadingId?: string) => {
  const { transaction } = write
  const marks = await markedTimes(transaction)
  for (const row of await importedRows(transaction)) if (marks.some((mark) => isSameReading(mark, row.measured_at))) await dropImported(write, row.id)

  const saved = await importedRows(transaction)
  const others = await bloodPressures(transaction)
  const mustGo = (row: ImportedRow): boolean => {
    if (row.in_target_range !== null || row.id === openReadingId) return false
    const own = others.find(({ id }) => id === row.id)
    return (
      saved.some((other) => other.in_target_range !== null && isSameReading(other.measured_at, row.measured_at)) ||
      (own !== undefined && others.some((other) => isLaterBloodPressure(other, own)))
    )
  }
  const gone = saved.filter(mustGo)
  // From the rows as they were, so numbers never get lost on the way through a third copy.
  for (const row of saved) if (!gone.includes(row)) await takeNumbers(transaction, row, gone)
  for (const { id } of gone) await dropImported(write, id)
}

/** Fills in the numbers of saved readings this phone's health app has. Only here: nothing is queued. */
const fillInNumbers = async (transaction: SqlDatabase, readings: readonly HealthAppReading[]): Promise<boolean> => {
  let isFilled = false
  for (const row of await importedRows(transaction)) {
    if (row.imported_value !== null) continue
    const [nearest] = readings
      .filter(({ measuredAt }) => isSameReading(measuredAt, row.measured_at))
      .sort((a, b) => gapBetween(a.measuredAt, row.measured_at) - gapBetween(b.measuredAt, row.measured_at))
    if (!nearest) continue
    await keepNumbers(transaction, row.id, { value: nearest.systolic, valueSecondary: nearest.diastolic })
    isFilled = true
  }
  return isFilled
}

// Only for a reading whose numbers are here: another phone's health app may have readings this one never had.
const isGoneFromHealthApp = (row: ImportedRow, { readings, from, to, isAllowed }: HealthAppReadings): boolean => {
  const at = Date.parse(row.measured_at)
  return (
    row.imported_value !== null &&
    at >= Date.parse(from) &&
    at <= Date.parse(to) &&
    (isAllowed ?? readings.length > 0) &&
    !readings.some(({ measuredAt }) => isSameReading(measuredAt, row.measured_at))
  )
}

const saveNewest = async ({ transaction, stamp, onRecordChanged }: ImportWrite, { readings, to }: HealthAppReadings, newId: () => string): Promise<boolean> => {
  const marks = await markedTimes(transaction)
  const [newest] = readings
    .filter(({ measuredAt }) => Date.parse(measuredAt) <= Date.parse(to) && !marks.some((mark) => isSameReading(mark, measuredAt)))
    .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))
  if (!newest) return false
  const saved = await bloodPressures(transaction)
  if (saved.some(({ measuredAt }) => measuredAt !== null && isSameReading(measuredAt, newest.measuredAt))) return false
  const id = newId()
  const { updatedAt, deviceId } = stamp
  const measuredAt = new Date(newest.measuredAt).toISOString()
  const reading = { id, measuredOn: newest.measuredOn, measuredAt, savedAt: updatedAt }
  if (saved.some((other) => !isLaterBloodPressure(reading, other))) return false
  // `date_set_on` stays empty: the account gets the time, the answer and the source only (Dr. Fatima, rulings 6.1 point 6).
  await transaction.run(
    `INSERT INTO health_numbers (id, number_type, unit, measured_on, measured_at, source, imported_value, imported_value_secondary, saved_at, updated_at, device_id)
     VALUES (?, 'blood_pressure', 'mmHg', ?, ?, 'health', ?, ?, ?, ?, ?)`,
    [id, newest.measuredOn, measuredAt, newest.systolic, newest.diastolic, updatedAt, updatedAt, deviceId ?? null],
  )
  await queueRow(transaction, spec, id, 'insert', onRecordChanged)
  return true
}

/**
 * The server's tombstone has no mark where this phone's has one: another phone replaced the reading first, and this phone's
 * delete goes out of the queue when that tombstone is stored. The mark goes on in a new tombstone, or the other phones would
 * copy the reading again.
 */
const resendMarks = async (transaction: SqlDatabase, marked: readonly { id: string; measured_at: string; device_id: string | null }[], updatedAt: string) => {
  for (const { id, measured_at: measuredAt, device_id: deviceId } of marked) {
    if (await transaction.getFirst('SELECT 1 AS known FROM health_numbers WHERE deleted = 1 AND measured_at = ? AND id <> ?', [measuredAt, id])) continue
    const newId = (await transaction.getFirst<{ id: string }>(`SELECT ${randomUuidSql} AS id`))?.id
    if (newId === undefined) throw new Error('health numbers: no id')
    await transaction.run('INSERT INTO health_numbers (id, measured_at, deleted, updated_at, device_id) VALUES (?, ?, 1, ?, ?)', [newId, measuredAt, updatedAt, deviceId])
    await queueRow(transaction, spec, newId, 'insert')
  }
}

const followServerChange: AroundServerChange<HealthNumberRowSyncRecord> = (transaction, apply, change, records) =>
  withScoreChanges(
    transaction,
    async () => {
      const unmarked = new Set(records.filter((record) => record.deleted && record.measuredAt === null).map(({ id }) => id))
      const marked = (
        await transaction.getAll<{ id: string; measured_at: string; device_id: string | null }>(
          'SELECT id, measured_at, device_id FROM health_numbers WHERE deleted = 1 AND measured_at IS NOT NULL',
        )
      ).filter(({ id }) => unmarked.has(id))
      const withNumbers = (await importedRows(transaction)).filter((row) => row.imported_value !== null)
      await apply()
      if (change === 'removed') return
      await takeNumbersOfGone(transaction, withNumbers)
      // A provisional time in the form of `toISOString`, as every phone write has; the server stamps the row.
      const updatedAt = (await transaction.getFirst<{ now: string }>("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AS now"))?.now
      if (updatedAt === undefined) throw new Error('health numbers: no time')
      await resendMarks(transaction, marked, updatedAt)
      await settleSaved({ transaction, stamp: { updatedAt } })
    },
    () => isFirstFullPullDone(transaction),
  )

// Typed reads and writes for `health_numbers` (the entry screen, the lab confirm cards, the history). Each change is
// queued in sync_outbox in the same transaction.
export const createHealthNumbersRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): HealthNumbersRepository => ({
  ...createSyncedTable(db, spec, followServerChange),

  listReadings: async (numberType) => {
    const filter = numberType === undefined ? { sql: '', values: [] } : { sql: ' AND number_type = ?', values: [numberType] }
    const rows = await db.getAll<LiveHealthNumberRow>(
      `SELECT ${selectColumns} FROM health_numbers WHERE deleted = 0 AND source <> 'health'${filter.sql}
       ORDER BY measured_on DESC, saved_at DESC, id DESC`,
      filter.values,
    )
    return rows.map(toRecord)
  },

  listImportedReadings: async () => (await importedRows(db)).map(toImportedRecord),

  settleImported: async (read, { newId, openReadingId, unlessHealthErasedSince, ...stamp }) => {
    let isChanged = false
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
      if ((await checkHealthAgreement(transaction)) !== null) return
      const write = { transaction, stamp, onRecordChanged }
      await withScoreChanges(transaction, async () => {
        const before = (await importedRows(transaction)).map(({ id }) => id)
        const isFilled = await fillInNumbers(transaction, read.readings)
        for (const row of await importedRows(transaction)) if (isGoneFromHealthApp(row, read)) await dropImported(write, row.id)
        if (openReadingId === undefined) await saveNewest(write, read, newId)
        await settleSaved(write, openReadingId)
        const after = (await importedRows(transaction)).map(({ id }) => id)
        isChanged = isFilled || after.length !== before.length || after.some((id) => !before.includes(id))
      })
    })
    return { isChanged }
  },

  answerImported: async (id, answer, stamp) => {
    let answered: ImportedReadingRecord | null = null
    await saveHealthInformation(db, { checkHealthAgreement }, async (transaction) => {
      await withScoreChanges(transaction, async () => {
        const device = deviceSql(stamp)
        const isHere = await transaction.getFirst("SELECT 1 AS isHere FROM health_numbers WHERE id = ? AND deleted = 0 AND source = 'health' AND imported_value IS NOT NULL", [id])
        if (!isHere) return
        // The right side of `saved_at` is the row from before: only the first answer moves it.
        await transaction.run(
          `UPDATE health_numbers SET saved_at = CASE WHEN in_target_range IS NULL THEN ? ELSE saved_at END, in_target_range = ?, updated_at = ?${device.sql} WHERE id = ?`,
          [stamp.updatedAt, answer, stamp.updatedAt, ...device.values, id],
        )
        await queueRow(transaction, spec, id, 'update', onRecordChanged)
        await settleSaved({ transaction, stamp, onRecordChanged })
        const row = (await importedRows(transaction)).find((other) => other.id === id)
        answered = row ? toImportedRecord(row) : null
      })
    })
    return answered
  },

  whatBecameOf: async ({ id, measuredAt, measuredOn }) => {
    let outcome: 'replaced' | 'deleted' | null = null
    await db.transaction(async (transaction) => {
      const row = await transaction.getFirst<{ deleted: 0 | 1; measured_at: string | null }>('SELECT deleted, measured_at FROM health_numbers WHERE id = ?', [id])
      if (row && !row.deleted) return
      const gone = { id, measuredAt, measuredOn, savedAt: measuredAt }
      const isReplaced =
        row !== null &&
        row.measured_at === null &&
        (await bloodPressures(transaction)).some((other) => isLaterBloodPressure(other, gone) || (other.measuredAt !== null && isSameReading(other.measuredAt, measuredAt)))
      outcome = isReplaced ? 'replaced' : 'deleted'
    })
    return outcome
  },

  insertReading: async (input, { updatedAt, newId, deviceId }) => {
    const id = newId()
    const dateSetOn = checkInDayFor(new Date(updatedAt))
    await saveHealthInformation(db, { checkHealthAgreement }, async (transaction) => {
      await withScoreChanges(transaction, async () => {
        await transaction.run(
          `INSERT INTO health_numbers (id, ${contentColumns.join(', ')}, saved_at, date_set_on, updated_at, device_id)
           VALUES (?, ${contentColumns.map(() => '?').join(', ')}, ?, ?, ?, ?)`,
          [id, ...contentValues(input), updatedAt, dateSetOn, updatedAt, deviceId ?? null],
        )
        await queueRow(transaction, spec, id, 'insert', onRecordChanged)
        await settleSaved({ transaction, stamp: { updatedAt, deviceId }, onRecordChanged })
      })
    })
    return { ...input, id, savedAt: updatedAt, dateSetOn, updatedAt }
  },

  updateReading: async (id, input, { updatedAt, deviceId }) => {
    let changed = false
    await saveHealthInformation(db, { checkHealthAgreement }, async (transaction) => {
      const stored = await liveReading(transaction, id)
      if (!stored) return
      const dateSetOn = stored.measuredOn === input.measuredOn ? stored.dateSetOn : checkInDayFor(new Date(updatedAt))
      const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
      await transaction.run(
        `UPDATE health_numbers SET ${contentColumns.map((column) => `${column} = ?`).join(', ')}, date_set_on = ?, updated_at = ?${device.sql}
         WHERE id = ?`,
        [...contentValues(input), dateSetOn, updatedAt, ...device.values, id],
      )
      await queueRow(transaction, spec, id, 'update', onRecordChanged)
      await settleSaved({ transaction, stamp: { updatedAt, deviceId }, onRecordChanged })
      changed = true
    })
    return changed ? liveReading(db, id) : null
  },

  deleteReading: async (id, options) => {
    let isDeleted = false
    await db.transaction((transaction) =>
      withScoreChanges(transaction, async () => {
        // `measured_at` stays on the tombstone: the mark.
        isDeleted = await tombstoneRow(transaction, spec, id, options, onRecordChanged)
        await settleSaved({ transaction, stamp: options, onRecordChanged })
      }),
    )
    return isDeleted
  },
})
