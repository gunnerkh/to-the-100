import { onlyWaitingFields, queueChangedFields, queueWholeRowsAgain, type ChangedFieldsRecord } from './changedFields'
import { checkLatestHealthAnswer, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { createSyncedTable, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'

// The health number choices (architecture 5.3.7; phone migration `create_health_numbers`, server
// `health_number_settings`): "Leave blood sugar out of my score" with its date (HN8, ruling 9: no reason, by design)
// and the remembered unit per number (ruling 1). One live row per user (natural key `{}` on the server). Health data,
// not a setting: "Delete my health information" removes it (ruling 6).
//
// RF-251: a change sends only the fields the person changed, with those that still wait (changedFields.ts). Otherwise a phone
// that was offline would send its old "Leave blood sugar out" along with a new unit.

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
export type HealthNumberSettingsSentRecord = ChangedFieldsRecord<HealthNumberSettingsSyncRecord>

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

/** After a restore of the server (serverRestore.ts). */
export const queueWholeSettingsAgain = (db: SqlDatabase): Promise<void> => queueWholeRowsAgain(db, spec)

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
   * that changes nothing writes and queues nothing. Refused without a valid health agreement, the unit too (RF-250). Returns the settings as stored.
   */
  saveSettings: (change: HealthNumberSettingsChange, options: WriteOptions) => Promise<HealthNumberSettings>
}

const liveRow = (db: SqlDatabase) =>
  db.getFirst<HealthNumberSettingsRow>(`SELECT ${selectColumns} FROM health_number_settings WHERE deleted = 0`)

export const createHealthNumberSettingsRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): HealthNumberSettingsRepository => {
  const table = createSyncedTable(db, spec)
  return {
    ...table,

    getSyncRecords: async (ids) => onlyWaitingFields(db, healthNumberSettingsSyncTable, await table.getSyncRecords(ids)),

    getSettings: async () => {
      const row = await liveRow(db)
      return row ? toSettings(row) : defaultHealthNumberSettings
    },

    saveSettings: async (change, { updatedAt, newId, deviceId }) => {
      let stored = defaultHealthNumberSettings
      await saveHealthInformation(db, { checkHealthAgreement }, async (transaction) => {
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
        await queueChangedFields(transaction, spec, id, fieldsOf(change), existing ? 'update' : 'insert', onRecordChanged)
        stored = next
      })
      return stored
    },
  }
}
