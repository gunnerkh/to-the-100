import { checkInDayFor } from '@tothe100/core-scoring'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

// Health number readings (architecture 5.3.7, F7; phone migration `create_health_numbers`, server `health_numbers`).
// Stored as entered, in the person's unit: nothing here converts or rounds (ruling 1). The entry checks are
// @tothe100/core-health-numbers' `validateHealthReading`, run by the screen before it saves; the table's CHECKs refuse
// only structural mistakes, the same as the server's. No photo, file or extraction column (decision 67).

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

/** A live reading as stored. */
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
  source: HealthNumberRowSource | null
  savedAt: string | null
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
  source: HealthNumberRowSource | null
  saved_at: string | null
  date_set_on: string | null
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
  'id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, saved_at, date_set_on, updated_at, deleted, device_id'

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
  columns: [...contentColumns, 'saved_at', 'date_set_on'],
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
  ],
  naturalKey: null,
}

export type HealthNumbersRepository = SyncedTable<HealthNumberRowSyncRecord> & {
  /**
   * The live readings, of one number or all, for the history list: newest measurement first, then newest saved, then
   * id (so equal times still have one fixed order on every phone). Scoring uses `latestHealthNumbers`, never
   * `listReadings()[0]`: the first row here is a display order, not the scoring rule.
   */
  listReadings: (numberType?: HealthNumberRowType) => Promise<HealthNumberRecord[]>
  /**
   * Stores a new reading with a new id and queues the insert in the same transaction. `savedAt` is `updatedAt`, and
   * `dateSetOn` its check-in day in the phone's time zone. Returns it as stored. A structurally wrong reading (a unit of
   * another type, a diastolic not below the systolic) is refused by the table's checks and nothing is queued.
   */
  insertReading: (input: HealthNumberInput, options: WriteOptions) => Promise<HealthNumberRecord>
  /**
   * Changes a live reading and queues the update in one transaction. `savedAt` stays the first save time, and
   * `dateSetOn` changes only with `measuredOn`. Returns the reading as stored, or null for an unknown or deleted id
   * (nothing changes or is queued).
   */
  updateReading: (id: string, input: HealthNumberInput, options: Omit<WriteOptions, 'newId'>) => Promise<HealthNumberRecord | null>
  /** Tombstones the reading and queues the delete (delete wins; the row keeps no content). Unknown ids are skipped. */
  deleteReading: (id: string, options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

const liveReading = async (db: SqlDatabase, id: string) => {
  const row = await db.getFirst<LiveHealthNumberRow>(`SELECT ${selectColumns} FROM health_numbers WHERE id = ? AND deleted = 0`, [id])
  return row ? toRecord(row) : null
}

// Typed reads and writes for `health_numbers` (the entry screen, the lab confirm cards, the history). Each change is
// queued in sync_outbox in the same transaction.
export const createHealthNumbersRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): HealthNumbersRepository => ({
  ...createSyncedTable(db, spec),

  listReadings: async (numberType) => {
    const filter = numberType === undefined ? { sql: '', values: [] } : { sql: ' AND number_type = ?', values: [numberType] }
    const rows = await db.getAll<LiveHealthNumberRow>(
      `SELECT ${selectColumns} FROM health_numbers WHERE deleted = 0${filter.sql}
       ORDER BY measured_on DESC, saved_at DESC, id DESC`,
      filter.values,
    )
    return rows.map(toRecord)
  },

  insertReading: async (input, { updatedAt, newId, deviceId }) => {
    const id = newId()
    const dateSetOn = checkInDayFor(new Date(updatedAt))
    await db.transaction(async (transaction) => {
      await transaction.run(
        `INSERT INTO health_numbers (id, ${contentColumns.join(', ')}, saved_at, date_set_on, updated_at, device_id)
         VALUES (?, ${contentColumns.map(() => '?').join(', ')}, ?, ?, ?, ?)`,
        [id, ...contentValues(input), updatedAt, dateSetOn, updatedAt, deviceId ?? null],
      )
      await queueRow(transaction, spec, id, 'insert', onRecordChanged)
    })
    return { ...input, id, savedAt: updatedAt, dateSetOn, updatedAt }
  },

  updateReading: async (id, input, { updatedAt, deviceId }) => {
    let changed = false
    await db.transaction(async (transaction) => {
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
      changed = true
    })
    return changed ? liveReading(db, id) : null
  },

  deleteReading: async (id, options) => {
    await db.transaction(async (transaction) => {
      await tombstoneRow(transaction, spec, id, options, onRecordChanged)
    })
  },
})
