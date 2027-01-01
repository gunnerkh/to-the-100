import type { SyncRecord } from './types'

// Health numbers in the sync wire format (architecture 5.3.7, F7; backend `health_numbers` and
// `health_number_settings`, migrations 20261128100300, 20261217100000, 20270115100000 and 20270118100000). Both are `edit` mode, last write wins, and
// health tables: they sync only under the health-data consent and go with "Delete my health information".
// - `health_numbers`: one row per reading, no natural key (several readings a day are fine). Stored as entered, in the
//   person's unit; nothing is converted here or anywhere in sync (ruling 1). Blood pressure from the health app (source
//   `health`) has no numbers here: they stay on the phone that read them, and the server refuses them (5.3.7, the storage rule).
// - `health_number_settings`: one live row per user (natural key `{}`), the "Leave blood sugar out of my score" flag
//   with its date (no reason, ruling 9) and the remembered unit per number.
// The lists below mirror the server's CHECK constraints, which are the wire contract. The entry checks (bands, confirm
// lines) live in @tothe100/core-health-numbers and are never applied to a pulled row. The shape must not change
// without the backend.

export const healthNumbersSyncTable = 'health_numbers'
export const healthNumberSettingsSyncTable = 'health_number_settings'

export const healthNumberWireTypes = ['blood_pressure', 'hba1c', 'fasting_glucose', 'ldl_cholesterol', 'non_hdl_cholesterol'] as const
export type HealthNumberWireType = (typeof healthNumberWireTypes)[number]

export const healthNumberWireUnits = ['mmHg', 'percent', 'mmol/mol', 'mmol/L', 'mg/dL'] as const
export type HealthNumberWireUnit = (typeof healthNumberWireUnits)[number]

export const healthNumberWireSources = ['manual', 'lab_photo', 'health'] as const
export type HealthNumberWireSource = (typeof healthNumberWireSources)[number]

export const targetRangeWireAnswers = ['yes', 'no', 'not_sure'] as const
export type TargetRangeWireAnswer = (typeof targetRangeWireAnswers)[number]

/** The server's `health_numbers_unit_for_type_check`. Exported for the drift guard against core-health-numbers. */
export const unitsForType: Readonly<Record<HealthNumberWireType, readonly HealthNumberWireUnit[]>> = {
  blood_pressure: ['mmHg'],
  hba1c: ['percent', 'mmol/mol'],
  fasting_glucose: ['mmol/L', 'mg/dL'],
  ldl_cholesterol: ['mmol/L', 'mg/dL'],
  non_hdl_cholesterol: ['mmol/L', 'mg/dL'],
}

const glucoseUnits = ['mmol/L', 'mg/dL'] as const
const hba1cUnits = ['percent', 'mmol/mol'] as const
const cholesterolUnits = ['mmol/L', 'mg/dL'] as const

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/**
 * One reading, camelCase (`toWireRecord` turns it into the server's snake_case). A tombstone keeps no content
 * (architecture 5.3.5): every content field is null there, except `measuredAt`. On a live reading only `valueSecondary` (blood
 * pressure only) may be null; `savedAt` is required there, as on the server and the phone (RF-72). One from the health app
 * has `measuredAt`, never a value, and no answer until the person gives one.
 */
export type HealthNumberSyncRecord = SyncMetadataFields & {
  numberType: HealthNumberWireType | null
  /** Systolic for blood pressure. As entered, in `unit`. */
  value: number | null
  /** Diastolic, blood pressure only, below `value`. */
  valueSecondary: number | null
  unit: HealthNumberWireUnit | null
  /** "YYYY-MM-DD", the date on the cuff or the lab report. */
  measuredOn: string | null
  inTargetRange: TargetRangeWireAnswer | null
  source: HealthNumberWireSource | null
  /** ISO time the person saved the reading (export "date saved", ruling 6). Not moved by later edits. */
  savedAt: string | null
  /**
   * ISO time a reading from the health app was measured; null on every other live one. On a tombstone: the person deleted it in
   * the app, so no phone copies it again. Null there: replaced by a newer one, or not from the health app.
   */
  measuredAt: string | null
  /**
   * "YYYY-MM-DD", the check-in day in which the reading got its `measuredOn` (RF-238). The phone sets it and leaves it out
   * when it has none: the server then keeps its own, or clears it when the date changes. Null when the server has none.
   */
  dateSetOn?: string | null
}

/** The settings row, camelCase. A tombstone keeps no content: every content field is null there. */
export type HealthNumberSettingsSyncRecord = SyncMetadataFields & {
  /** HN8. Null only on a tombstone. */
  bloodSugarLeftOut: boolean | null
  /** "YYYY-MM-DD", set exactly when `bloodSugarLeftOut` is true. */
  bloodSugarLeftOutOn: string | null
  /** The unit the entry screen opens on, once the person switched. Null = the market default. */
  glucoseUnit: (typeof glucoseUnits)[number] | null
  hba1cUnit: (typeof hba1cUnits)[number] | null
  cholesterolUnit: (typeof cholesterolUnits)[number] | null
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const dayOrNull = (value: unknown): string | null => {
  if (typeof value !== 'string' || !dayPattern.test(value)) return null
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value ? value : null
}

/**
 * A save time as one canonical ISO string (`...Z`, milliseconds), or null if it can't be read. Postgres sends
 * `+00:00`; the phone writes `Z`. Normalising on pull keeps string comparisons and sorting on `saved_at` correct.
 */
const isoTimeOrNull = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

const positiveNumberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

const oneOfOrNull = <T extends string>(values: readonly T[], value: unknown): T | null => (isOneOf(values, value) ? value : null)

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

// Without numbers, whatever the row carries: they may not leave the phone that read them.
const toImportedRecord = (record: SyncRecord, numberType: HealthNumberWireType, measuredOn: string): HealthNumberSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const measuredAt = isoTimeOrNull(fields.measuredAt)
  const savedAt = isoTimeOrNull(fields.savedAt)
  const inTargetRange = fields.inTargetRange ?? null
  if (numberType !== 'blood_pressure' || measuredAt === null || savedAt === null) return null
  if (inTargetRange !== null && !isOneOf(targetRangeWireAnswers, inTargetRange)) return null
  return {
    ...metadata(record),
    numberType,
    value: null,
    valueSecondary: null,
    unit: 'mmHg',
    measuredOn,
    inTargetRange,
    source: 'health',
    savedAt,
    measuredAt,
    dateSetOn: null,
  }
}

/**
 * A pulled (or push-returned) `health_numbers` row to the wire record. Returns null, so the row is not stored, for a
 * live row the phone's table would refuse: an unknown type, unit, source or answer (a newer app's), a unit that doesn't
 * belong to the type, a missing or non-positive value, a diastolic on a non-blood-pressure type or one not below the
 * systolic, a malformed date, or a missing or unreadable save time (RF-72). `savedAt` comes back as `...Z` ISO time.
 * An unreadable `dateSetOn` is read as none, so no reading is lost over it. A blood pressure from the health app needs its time
 * instead of a value and may have no answer. A tombstone is returned with no content but `measuredAt`, whatever it carries. Unknown fields are ignored. The value is never converted or rounded.
 */
export const toHealthNumberSyncRecord = (record: SyncRecord): HealthNumberSyncRecord | null => {
  const fields: Record<string, unknown> = record
  if (record.deleted) {
    return {
      ...metadata(record),
      numberType: null,
      value: null,
      valueSecondary: null,
      unit: null,
      measuredOn: null,
      inTargetRange: null,
      source: null,
      savedAt: null,
      measuredAt: isoTimeOrNull(fields.measuredAt),
      dateSetOn: null,
    }
  }
  const { numberType, unit, inTargetRange, source, savedAt } = fields
  if (!isOneOf(healthNumberWireTypes, numberType)) return null
  if (!isOneOf(healthNumberWireUnits, unit) || !unitsForType[numberType].includes(unit)) return null
  if (!isOneOf(healthNumberWireSources, source)) return null
  const measuredOn = dayOrNull(fields.measuredOn)
  if (measuredOn === null) return null
  if (source === 'health') return toImportedRecord(record, numberType, measuredOn)
  if (!isOneOf(targetRangeWireAnswers, inTargetRange)) return null
  const value = positiveNumberOrNull(fields.value)
  if (value === null) return null
  const isBloodPressure = numberType === 'blood_pressure'
  const valueSecondary = positiveNumberOrNull(fields.valueSecondary)
  if (isBloodPressure !== (valueSecondary !== null)) return null
  if (!isBloodPressure && fields.valueSecondary !== null && fields.valueSecondary !== undefined) return null
  if (valueSecondary !== null && valueSecondary >= value) return null
  const savedAtTime = isoTimeOrNull(savedAt)
  if (savedAtTime === null) return null
  return {
    ...metadata(record),
    numberType,
    value,
    valueSecondary,
    unit,
    measuredOn,
    inTargetRange,
    source,
    savedAt: savedAtTime,
    measuredAt: null,
    dateSetOn: dayOrNull(fields.dateSetOn),
  }
}

/**
 * A pulled `health_number_settings` row to the wire record. Returns null for a live row without the flag, with a date
 * that doesn't match the flag, or with a malformed date. An unknown remembered unit (a newer app's) is read as null, the
 * market default, so the flag is never lost over a unit. A tombstone is returned with no content.
 */
export const toHealthNumberSettingsSyncRecord = (record: SyncRecord): HealthNumberSettingsSyncRecord | null => {
  if (record.deleted) {
    return {
      ...metadata(record),
      bloodSugarLeftOut: null,
      bloodSugarLeftOutOn: null,
      glucoseUnit: null,
      hba1cUnit: null,
      cholesterolUnit: null,
    }
  }
  const fields: Record<string, unknown> = record
  const { bloodSugarLeftOut } = fields
  if (typeof bloodSugarLeftOut !== 'boolean') return null
  const bloodSugarLeftOutOn = dayOrNull(fields.bloodSugarLeftOutOn)
  if (bloodSugarLeftOut !== (bloodSugarLeftOutOn !== null)) return null
  return {
    ...metadata(record),
    bloodSugarLeftOut,
    bloodSugarLeftOutOn,
    glucoseUnit: oneOfOrNull(glucoseUnits, fields.glucoseUnit),
    hba1cUnit: oneOfOrNull(hba1cUnits, fields.hba1cUnit),
    cholesterolUnit: oneOfOrNull(cholesterolUnits, fields.cholesterolUnit),
  }
}
