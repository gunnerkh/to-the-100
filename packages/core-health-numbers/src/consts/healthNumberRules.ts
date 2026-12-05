// Health number rules (F7; architecture 5.3.7). The ONE place for the units, the conversions, the decimals, the entry
// checks and the default units, so a change to Dr. Fatima's ruling swaps in here and nowhere else.
//
// Source: docs/compliance/health-numbers-ruling-2026-12-05.md (Dr. Fatima, 5 Dec 2026), sections 1 and 2. Every band
// below still needs the clinical advisor's sign-off before an external beta (ruling 10, item 1); the AZ and UK default
// units need the native reviewer's check (item 4). Values Hirao chose himself are tagged ASSUMED.
//
// The entry checks (`healthNumbers.entryChecks` in the ruling) are data-quality and safety bands, not clinical ranges.
// They are never shown or named, never scored, and used only to block a save, to ask for a confirm and to pick the
// safety lines (ruling 2 and 4). They are not scoring values, so they are not in core-scoring's config.

// The types and units as stored on the phone and the server (public.health_numbers). Changing a value here needs a
// migration on both sides.
export const healthNumberTypes = [
  'blood_pressure',
  'hba1c',
  'fasting_glucose',
  'ldl_cholesterol',
  'non_hdl_cholesterol',
] as const

export const healthNumberUnits = ['mmHg', 'percent', 'mmol/mol', 'mmol/L', 'mg/dL'] as const

type HealthNumberTypeId = (typeof healthNumberTypes)[number]
type HealthNumberUnitId = (typeof healthNumberUnits)[number]

/** Units a person may enter for each type (ruling 1). The first one is the conversion reference. */
export const unitsByType: Readonly<
  Record<HealthNumberTypeId, readonly [HealthNumberUnitId, ...HealthNumberUnitId[]]>
> = {
  blood_pressure: ['mmHg'],
  hba1c: ['mmol/mol', 'percent'],
  fasting_glucose: ['mmol/L', 'mg/dL'],
  ldl_cholesterol: ['mmol/L', 'mg/dL'],
  non_hdl_cholesterol: ['mmol/L', 'mg/dL'],
}

/**
 * From an entered unit to the type's reference unit: reference = (value - offset) * scale. The way back is
 * value = reference / scale + offset. The reference unit maps to itself.
 */
export type UnitConversion = { readonly offset: number; readonly scale: number }

const same: UnitConversion = { offset: 0, scale: 1 }

// Ruling 1: glucose mg/dL = mmol/L x 18.0; cholesterol mg/dL = mmol/L x 38.67; HbA1c mmol/mol = (% - 2.15) x 10.929.
const glucoseMgPerDl: UnitConversion = { offset: 0, scale: 1 / 18 }
const cholesterolMgPerDl: UnitConversion = { offset: 0, scale: 1 / 38.67 }
const hba1cPercent: UnitConversion = { offset: 2.15, scale: 10.929 }

export const conversionsByType: Readonly<
  Record<HealthNumberTypeId, Readonly<Partial<Record<HealthNumberUnitId, UnitConversion>>>>
> = {
  blood_pressure: { mmHg: same },
  hba1c: { 'mmol/mol': same, percent: hba1cPercent },
  fasting_glucose: { 'mmol/L': same, 'mg/dL': glucoseMgPerDl },
  ldl_cholesterol: { 'mmol/L': same, 'mg/dL': cholesterolMgPerDl },
  non_hdl_cholesterol: { 'mmol/L': same, 'mg/dL': cholesterolMgPerDl },
}

/** Decimals kept per unit (ruling 1). A longer entry is rounded half away from zero; the screen shows the result. */
export const decimalsByUnit: Readonly<Record<HealthNumberUnitId, number>> = {
  mmHg: 0,
  percent: 1,
  'mmol/mol': 0,
  'mmol/L': 1,
  'mg/dL': 0,
}

/**
 * One row of the ruling's table (section 2), in one unit. "Below" is strictly less than; "above" is strictly more
 * than; the confirm ceiling is "at or above".
 */
export type EntryBands = {
  readonly blockBelow: number
  readonly blockAbove: number
  readonly confirmBelow: number
  readonly confirmAtOrAbove: number
}

/** What a band applies to: blood pressure has two numbers, and LDL and non-HDL share one row. */
export type EntryMeasure = 'systolic' | 'diastolic' | 'fastingGlucose' | 'hba1c' | 'cholesterol'

export const entryChecks: Readonly<Record<EntryMeasure, Readonly<Partial<Record<HealthNumberUnitId, EntryBands>>>>> = {
  systolic: { mmHg: { blockBelow: 50, blockAbove: 300, confirmBelow: 80, confirmAtOrAbove: 180 } },
  diastolic: { mmHg: { blockBelow: 20, blockAbove: 200, confirmBelow: 45, confirmAtOrAbove: 120 } },
  fastingGlucose: {
    'mmol/L': { blockBelow: 1.0, blockAbove: 55.5, confirmBelow: 3.0, confirmAtOrAbove: 16.7 },
    'mg/dL': { blockBelow: 18, blockAbove: 1000, confirmBelow: 54, confirmAtOrAbove: 300 },
  },
  hba1c: {
    percent: { blockBelow: 3.0, blockAbove: 20.0, confirmBelow: 4.0, confirmAtOrAbove: 14.0 },
    'mmol/mol': { blockBelow: 9, blockAbove: 195, confirmBelow: 20, confirmAtOrAbove: 130 },
  },
  cholesterol: {
    'mmol/L': { blockBelow: 0.1, blockAbove: 25.0, confirmBelow: 0.5, confirmAtOrAbove: 10.0 },
    'mg/dL': { blockBelow: 4, blockAbove: 965, confirmBelow: 20, confirmAtOrAbove: 385 },
  },
}

/** The band row for the main value of each type. Blood pressure's second value uses `diastolic`. */
export const entryMeasureByType: Readonly<Record<HealthNumberTypeId, EntryMeasure>> = {
  blood_pressure: 'systolic',
  hba1c: 'hba1c',
  fasting_glucose: 'fastingGlucose',
  ldl_cholesterol: 'cholesterol',
  non_hdl_cholesterol: 'cholesterol',
}

/**
 * Types whose confirm-band reading measured today shows the urgent line (ruling 4). HbA1c and cholesterol are never
 * acute, so they only ever get the doctor line.
 */
export const urgentWhenToday: readonly HealthNumberTypeId[] = ['blood_pressure', 'fasting_glucose']

/** The unit the entry screen starts on; the person can switch, and their choice is remembered per number. */
export type DefaultUnits = {
  readonly fastingGlucose: HealthNumberUnitId
  readonly cholesterol: HealthNumberUnitId
  readonly hba1c: HealthNumberUnitId
}

/**
 * By the app's consent market (user_settings.consent_market), not by language (ruling 1). The ruling's "English,
 * phone region US / UK / any other" rows map to the markets us, uk and the rest (eu, ww): ASSUMED, as the market is
 * the region the app already stores. The az and uk rows need the native reviewer's check (ruling 10, item 4).
 */
export const defaultUnitsByMarket: Readonly<Record<'az' | 'jp' | 'us' | 'uk' | 'eu' | 'ww', DefaultUnits>> = {
  az: { fastingGlucose: 'mmol/L', cholesterol: 'mmol/L', hba1c: 'percent' },
  jp: { fastingGlucose: 'mg/dL', cholesterol: 'mg/dL', hba1c: 'percent' },
  us: { fastingGlucose: 'mg/dL', cholesterol: 'mg/dL', hba1c: 'percent' },
  uk: { fastingGlucose: 'mmol/L', cholesterol: 'mmol/L', hba1c: 'mmol/mol' },
  eu: { fastingGlucose: 'mmol/L', cholesterol: 'mmol/L', hba1c: 'percent' },
  ww: { fastingGlucose: 'mmol/L', cholesterol: 'mmol/L', hba1c: 'percent' },
}
