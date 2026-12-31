import { createSyncedTable, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import { enqueueSyncChange } from './syncOutboxRepository'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

// The health number choices (architecture 5.3.7; phone migration `create_health_numbers`, server
// `health_number_settings`): "Leave blood sugar out of my score" with its date (HN8, ruling 9: no reason, by design)
// and the remembered unit per number (ruling 1). One live row per user (natural key `{}` on the server). Health data,
// not a setting: "Delete my health information" removes it (ruling 6).
//
// RF-251: a change sends only the fields the person changed, with those that still wait. A phone that was offline would
// otherwise send its old "Leave blood sugar out" along with a new unit, and undo a newer choice made on another phone. So the
// last write wins per field here. The server keeps, or for a new row fills in, what a record doesn't name.

export type GlucoseUnitSetting = 'mmol/L' | 'mg/dL'
export type Hba1cUnitSetting = 'percent' | 'mmol/mol'
export type CholesterolUnitSetting = 'mmol/L' | 'mg/dL'

export type HealthNumberSettings = {
  bloodSugarLeftOut: boolean
  /** "YYYY-MM-DD", set exactly when `bloodSugarLeftOut` is true. */
  bloodSugarLeftOutOn: string | null
  /** Null = the market default (core-health-numbers `defaultUnitsByMarket`). */
  glucoseUnit: GlucoseUnitSetting | null
  hba1cUnit: Hba1cUnitSetting | null
  cholesterolUnit: CholesterolUnitSetting | null
}

/** The settings before the person changed anything: blood sugar counts, every unit is the market default. */
export const defaultHealthNumberSettings: HealthNumberSettings = {
  bloodSugarLeftOut: false,
  bloodSugarLeftOutOn: null,
  glucoseUnit: null,
  hba1cUnit: null,
  cholesterolUnit: null,
}

/** One change. The flag and its date change together: leaving out needs the date; counting again clears it. */
export type HealthNumberSettingsChange =
  | { bloodSugarLeftOut: true; bloodSugarLeftOutOn: string }
  | { bloodSugarLeftOut: false }
  | { glucoseUnit: GlucoseUnitSetting | null }
  | { hba1cUnit: Hba1cUnitSetting | null }
  | { cholesterolUnit: CholesterolUnitSetting | null }

/**
 * The wire record (backend `health_number_settings`, camelCase; platform-sync's `HealthNumberSettingsSyncRecord`).
 * While a change waits in the outbox, only the fields that change are there (`HealthNumberSettingsSentRecord`).
 */
export type HealthNumberSettingsSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  bloodSugarLeftOut: boolean | null
  bloodSugarLeftOutOn: string | null
  glucoseUnit: GlucoseUnitSetting | null
  hba1cUnit: Hba1cUnitSetting | null
  cholesterolUnit: CholesterolUnitSetting | null
}

type SyncMetadata = 'id' | 'updatedAt' | 'deleted' | 'deviceId'
type SettingsField = Exclude<keyof HealthNumberSettingsSyncRecord, SyncMetadata>

/** What goes to the server: the sync fields, and of the settings only those to change. */
export type HealthNumberSettingsSentRecord = Pick<HealthNumberSettingsSyncRecord, SyncMetadata> &
  Partial<Pick<HealthNumberSettingsSyncRecord, SettingsField>>

type HealthNumberSettingsRow = {
  id: string
  blood_sugar_left_out: 0 | 1 | null
  blood_sugar_left_out_on: string | null
  glucose_unit: GlucoseUnitSetting | null
  hba1c_unit: Hba1cUnitSetting | null
  cholesterol_unit: CholesterolUnitSetting | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export const healthNumberSettingsSyncTable = 'health_number_settings'

const selectColumns =
  'id, blood_sugar_left_out, blood_sugar_left_out_on, glucose_unit, hba1c_unit, cholesterol_unit, updated_at, deleted, device_id'

const contentColumns = ['blood_sugar_left_out', 'blood_sugar_left_out_on', 'glucose_unit', 'hba1c_unit', 'cholesterol_unit'] as const

const flagValue = (flag: boolean | null) => (flag === null ? null : flag ? 1 : 0)

export const toHealthNumberSettingsRowSyncRecord = (row: HealthNumberSettingsRow): HealthNumberSettingsSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  bloodSugarLeftOut: row.blood_sugar_left_out === null ? null : row.blood_sugar_left_out === 1,
  bloodSugarLeftOutOn: row.blood_sugar_left_out_on,
  glucoseUnit: row.glucose_unit,
  hba1cUnit: row.hba1c_unit,
  cholesterolUnit: row.cholesterol_unit,
})

const spec: SyncedTableSpec<HealthNumberSettingsRow, HealthNumberSettingsSyncRecord> = {
  table: healthNumberSettingsSyncTable,
  selectColumns,
  toSyncRecord: toHealthNumberSettingsRowSyncRecord,
  columns: contentColumns,
  values: (record) => [
    flagValue(record.bloodSugarLeftOut),
    record.bloodSugarLeftOutOn,
    record.glucoseUnit,
    record.hba1cUnit,
    record.cholesterolUnit,
  ],
  naturalKey: 'singleRow',
}

const toSettings = (row: HealthNumberSettingsRow): HealthNumberSettings => ({
  bloodSugarLeftOut: row.blood_sugar_left_out === 1,
  bloodSugarLeftOutOn: row.blood_sugar_left_out_on,
  glucoseUnit: row.glucose_unit,
  hba1cUnit: row.hba1c_unit,
  cholesterolUnit: row.cholesterol_unit,
})

const settingsFields: readonly SettingsField[] = ['bloodSugarLeftOut', 'bloodSugarLeftOutOn', 'glucoseUnit', 'hba1cUnit', 'cholesterolUnit']

/** The fields of one change. The flag and its date always go together: the server refuses one without the other. */
const fieldsOf = (change: HealthNumberSettingsChange): readonly SettingsField[] =>
  'bloodSugarLeftOut' in change ? ['bloodSugarLeftOut', 'bloodSugarLeftOutOn'] : settingsFields.filter((field) => field in change)

const withFields = (record: HealthNumberSettingsSyncRecord, fields: readonly SettingsField[]): HealthNumberSettingsSentRecord => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
  ...Object.fromEntries(fields.map((field) => [field, record[field]])),
})

/** The settings fields that wait in the outbox for this row, or null when nothing waits. */
const waitingFields = async (db: SqlDatabase, id: string): Promise<readonly SettingsField[] | null> => {
  const entry = await db.getFirst<{ record: string }>('SELECT record FROM sync_outbox WHERE table_name = ? AND record_id = ?', [
    healthNumberSettingsSyncTable,
    id,
  ])
  if (!entry) return null
  const record = JSON.parse(entry.record) as Record<string, unknown>
  return settingsFields.filter((field) => field in record)
}

/**
 * After the server was restored from a backup (serverRestore.ts) it may have lost the row, and a waiting change alone would
 * then make a new one without the other choices. So the change goes with the whole row. A row the server never had needs
 * nothing: what it doesn't name is still the default.
 */
export const queueWholeSettingsAgain = async (db: SqlDatabase): Promise<void> => {
  const rows = await db.getAll<HealthNumberSettingsRow>(
    `SELECT ${selectColumns} FROM health_number_settings
     WHERE id IN (SELECT record_id FROM sync_outbox WHERE table_name = ? AND operation = 'update')`,
    [healthNumberSettingsSyncTable],
  )
  for (const row of rows) {
    await db.run('UPDATE sync_outbox SET record = ? WHERE table_name = ? AND record_id = ?', [
      JSON.stringify(toHealthNumberSettingsRowSyncRecord(row)),
      healthNumberSettingsSyncTable,
      row.id,
    ])
  }
}

const applyChange = (settings: HealthNumberSettings, change: HealthNumberSettingsChange): HealthNumberSettings => {
  if ('bloodSugarLeftOut' in change) {
    // Already so, perhaps since a sync a moment ago: the day it was first left out stays.
    if (change.bloodSugarLeftOut === settings.bloodSugarLeftOut) return settings
    return { ...settings, bloodSugarLeftOut: change.bloodSugarLeftOut, bloodSugarLeftOutOn: change.bloodSugarLeftOut ? change.bloodSugarLeftOutOn : null }
  }
  return { ...settings, ...change }
}

const sameSettings = (first: HealthNumberSettings, second: HealthNumberSettings) =>
  first.bloodSugarLeftOut === second.bloodSugarLeftOut &&
  first.bloodSugarLeftOutOn === second.bloodSugarLeftOutOn &&
  first.glucoseUnit === second.glucoseUnit &&
  first.hba1cUnit === second.hba1cUnit &&
  first.cholesterolUnit === second.cholesterolUnit

export type HealthNumberSettingsRepository = Omit<SyncedTable<HealthNumberSettingsSyncRecord>, 'getSyncRecords'> & {
  /**
   * The rows in the wire shape. While a change waits, only what waits: sync compares this with what it sent, and moves it
   * onto the server's row when another phone made that one first.
   */
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, HealthNumberSettingsSentRecord>>
  /** The stored choices, or the defaults when nothing was chosen yet. Reading never creates a row. */
  getSettings: () => Promise<HealthNumberSettings>
  /**
   * Applies one change to the live row (or makes one from the defaults) and queues its fields in the same transaction. A change
   * that changes nothing writes and queues nothing. Returns the settings as stored.
   */
  saveSettings: (change: HealthNumberSettingsChange, options: WriteOptions) => Promise<HealthNumberSettings>
}

const liveRow = (db: SqlDatabase) =>
  db.getFirst<HealthNumberSettingsRow>(`SELECT ${selectColumns} FROM health_number_settings WHERE deleted = 0`)

export const createHealthNumberSettingsRepository = (
  db: SqlDatabase,
  { onRecordChanged }: RepositoryHooks = {},
): HealthNumberSettingsRepository => {
  const table = createSyncedTable(db, spec)
  return {
    ...table,

    getSyncRecords: async (ids) => {
      const records = new Map<string, HealthNumberSettingsSentRecord>()
      for (const [id, record] of await table.getSyncRecords(ids)) {
        const waiting = await waitingFields(db, id)
        records.set(id, waiting ? withFields(record, waiting) : record)
      }
      return records
    },

    getSettings: async () => {
      const row = await liveRow(db)
      return row ? toSettings(row) : defaultHealthNumberSettings
    },

    saveSettings: async (change, { updatedAt, newId, deviceId }) => {
      let stored = defaultHealthNumberSettings
      await db.transaction(async (transaction) => {
        const existing = await liveRow(transaction)
        const current = existing ? toSettings(existing) : defaultHealthNumberSettings
        const next = applyChange(current, change)
        stored = current
        // No row reads as the defaults, so a change back to them makes none either.
        if (sameSettings(current, next)) return
        const values = [flagValue(next.bloodSugarLeftOut), next.bloodSugarLeftOutOn, next.glucoseUnit, next.hba1cUnit, next.cholesterolUnit]
        const id = existing?.id ?? newId()
        if (existing) {
          const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
          await transaction.run(
            `UPDATE health_number_settings SET ${contentColumns.map((column) => `${column} = ?`).join(', ')}, updated_at = ?${device.sql}
             WHERE id = ?`,
            [...values, updatedAt, ...device.values, id],
          )
        } else {
          await transaction.run(
            `INSERT INTO health_number_settings (id, ${contentColumns.join(', ')}, updated_at, device_id)
             VALUES (?, ${contentColumns.map(() => '?').join(', ')}, ?, ?)`,
            [id, ...values, updatedAt, deviceId ?? null],
          )
        }
        const saved = await liveRow(transaction)
        if (!saved) return
        const waiting = (await waitingFields(transaction, id)) ?? []
        const changed = fieldsOf(change)
        const fields = settingsFields.filter((field) => changed.includes(field) || waiting.includes(field))
        const record = withFields(toHealthNumberSettingsRowSyncRecord(saved), fields)
        const operation = existing ? 'update' : 'insert'
        await enqueueSyncChange(transaction, healthNumberSettingsSyncTable, record, operation)
        await onRecordChanged?.(transaction, { table: healthNumberSettingsSyncTable, record, operation })
        stored = next
      })
      return stored
    },
  }
}
