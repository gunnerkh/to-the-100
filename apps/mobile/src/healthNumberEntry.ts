import {
  decimalsByUnit,
  defaultUnitsByMarket,
  unitsByType,
  validateHealthReading,
  type HealthNumberType,
  type HealthNumberUnit,
  type HealthReading,
  type HealthReadingProblem,
  type SafetyLine,
} from '@tothe100/core-health-numbers'
import type { HealthNumberSettings, HealthNumberSettingsChange } from '@tothe100/platform-storage'
import type { HealthNumberId } from './areaDetail'
import { consentMarketFor, crisisLines, fallbackEmergencyNumber } from './consts'
import { countryFromRegion, isCrisisCountry } from './needHelp'

// The number pad entry's rules that are not in core-health-numbers (docs/design/health-numbers.md 4, 5): which test
// types and units each number offers, the default unit, the "Next" reason line, what the number box accepts, and how
// validateHealthReading's problems turn into the step 1 message. Pure, so the screen only renders.

export const healthNumberIds: readonly HealthNumberId[] = ['bloodPressure', 'bloodSugar', 'cholesterol']

export const isHealthNumberId = (value: unknown): value is HealthNumberId =>
  typeof value === 'string' && (healthNumberIds as readonly string[]).includes(value)

/** Test types per number, in chip order (ruling 1). Blood pressure has one, so it shows no chips. */
export const typesByNumber: Readonly<Record<HealthNumberId, readonly HealthNumberType[]>> = {
  bloodPressure: ['blood_pressure'],
  bloodSugar: ['hba1c', 'fasting_glucose'],
  cholesterol: ['ldl_cholesterol', 'non_hdl_cholesterol'],
}

export const numberForType = (type: HealthNumberType): HealthNumberId =>
  healthNumberIds.find((number) => typesByNumber[number].includes(type)) ?? 'bloodPressure'

/** Test ID segments (design 12): camelCase, never the stored value with its underscore or slash. */
export const typeTestIds: Readonly<Record<HealthNumberType, string>> = {
  blood_pressure: 'bloodPressure',
  hba1c: 'hba1c',
  fasting_glucose: 'fastingGlucose',
  ldl_cholesterol: 'ldlCholesterol',
  non_hdl_cholesterol: 'nonHdlCholesterol',
}

export const unitIds: Readonly<Record<HealthNumberUnit, 'mmHg' | 'percent' | 'mmolPerMol' | 'mmolPerL' | 'mgPerDl'>> = {
  mmHg: 'mmHg',
  percent: 'percent',
  'mmol/mol': 'mmolPerMol',
  'mmol/L': 'mmolPerL',
  'mg/dL': 'mgPerDl',
}

/** As printed on cuffs and lab reports in every market; read out as words (`healthNumbers.unitA11y.*`). */
export const unitSymbols: Readonly<Record<HealthNumberUnit, string>> = {
  mmHg: 'mmHg',
  percent: '%',
  'mmol/mol': 'mmol/mol',
  'mmol/L': 'mmol/L',
  'mg/dL': 'mg/dL',
}

export type UnitMarket = keyof typeof defaultUnitsByMarket

/**
 * The market for the default units (ruling 1: by market, not by language), from the phone's region: Azerbaijan, Japan,
 * the US, the UK, the EU and EEA, and the rest. Matches the rows of `defaultUnitsByMarket`.
 */
export const unitMarketFor = (region: string | null): UnitMarket => {
  const code = region?.toUpperCase() ?? ''
  if (code === 'AZ') return 'az'
  if (code === 'JP') return 'jp'
  if (code === 'US') return 'us'
  if (code === 'GB') return 'uk'
  return consentMarketFor(code) === 'eu' ? 'eu' : 'ww'
}

/** The remembered unit for the type wins over the market default (design 4.5); a remembered unit is never converted. */
export const unitFor = (type: HealthNumberType, market: UnitMarket, settings: HealthNumberSettings): HealthNumberUnit => {
  const defaults = defaultUnitsByMarket[market]
  const remembered = (() => {
    switch (type) {
      case 'blood_pressure':
        return 'mmHg' as const
      case 'hba1c':
        return settings.hba1cUnit ?? defaults.hba1c
      case 'fasting_glucose':
        return settings.glucoseUnit ?? defaults.fastingGlucose
      case 'ldl_cholesterol':
      case 'non_hdl_cholesterol':
        return settings.cholesterolUnit ?? defaults.cholesterol
    }
  })()
  return unitsByType[type].includes(remembered) ? remembered : unitsByType[type][0]
}

/** The settings change that remembers this unit, or null when it is already the stored choice or the type has one unit. */
export const unitSettingsChange = (
  type: HealthNumberType,
  unit: HealthNumberUnit,
  settings: HealthNumberSettings,
): HealthNumberSettingsChange | null => {
  if (type === 'hba1c' && (unit === 'percent' || unit === 'mmol/mol') && settings.hba1cUnit !== unit) return { hba1cUnit: unit }
  if (type === 'fasting_glucose' && (unit === 'mmol/L' || unit === 'mg/dL') && settings.glucoseUnit !== unit) return { glucoseUnit: unit }
  if ((type === 'ldl_cholesterol' || type === 'non_hdl_cholesterol') && (unit === 'mmol/L' || unit === 'mg/dL') && settings.cholesterolUnit !== unit) {
    return { cholesterolUnit: unit }
  }
  return null
}

export type EntryForm = {
  number: HealthNumberId
  type: HealthNumberType | null
  /** The top number for blood pressure; the one box for the rest. Text as typed. */
  value: string
  /** The bottom number, blood pressure only. */
  valueSecondary: string
  unit: HealthNumberUnit | null
  /** "YYYY-MM-DD", the calendar date of the reading (Q-H2), not the check-in day. */
  measuredOn: string | null
}

export type NeedField = 'top' | 'bottom' | 'value' | 'type' | 'unit' | 'date'

/**
 * The first required field without a value, in screen order (design 4.3), or null when "Next" can be enabled. The
 * unit and the date always start with a value in typed entry (market default or remembered unit; today), so `unit` and
 * `date` show only if a future change empties them (F7Q4).
 */
export const firstMissingField = (form: EntryForm): NeedField | null => {
  const isBlank = (text: string) => text.trim() === ''
  if (form.number === 'bloodPressure') {
    if (isBlank(form.value)) return 'top'
    if (isBlank(form.valueSecondary)) return 'bottom'
  } else {
    if (form.type === null) return 'type'
    if (isBlank(form.value)) return 'value'
    if (form.unit === null) return 'unit'
  }
  return form.measuredOn === null ? 'date' : null
}

/**
 * What the number box keeps of the typed text (design 4.4): digits and, where the unit has decimals, one separator and
 * at most that many digits after it. "," and "." are both accepted and shown as the language's separator. Anything
 * else is dropped, so a second decimal digit or a separator where none is allowed simply doesn't appear.
 */
export const cleanNumberText = (text: string, unit: HealthNumberUnit | null, separator: '.' | ','): string => {
  const decimals = unit === null ? 1 : decimalsByUnit[unit]
  const [whole = '', ...rest] = text.replace(/[^0-9.,]/g, '').split(/[.,]/)
  if (decimals === 0 || rest.length === 0) return whole.replace(/[.,]/g, '')
  return `${whole}${separator}${rest.join('').slice(0, decimals)}`
}

/** The decimal separator for a language: Azerbaijani writes "5,6"; English and Japanese "5.6" (design 4.4). */
export const decimalSeparatorFor = (language: string): '.' | ',' => (language.startsWith('az') ? ',' : '.')

/**
 * The value as typed, in the language's form: "128/82" for blood pressure, "5,6" in Azerbaijani, "6" for a typed "6"
 * (no added ",0"). At most the unit's decimals; trailing zeros dropped.
 */
export const formatReadingValue = (reading: Pick<HealthReading, 'value' | 'valueSecondary' | 'unit'>, language: string): string => {
  const format = (value: number) => {
    const decimals = decimalsByUnit[reading.unit]
    const text = String(Number(value.toFixed(decimals)))
    return decimalSeparatorFor(language) === ',' ? text.replace('.', ',') : text
  }
  return reading.valueSecondary === null ? format(reading.value) : `${format(reading.value)}/${format(reading.valueSecondary)}`
}

export type BlockedMessage =
  | { kind: 'blocked'; suggestedUnit: HealthNumberUnit | null }
  | { kind: 'bpOrder' }
  | { kind: 'futureDate' }

/** The boxes a step 1 check outlines (design 4.7): the value boxes it names. */
export type CheckedField = 'top' | 'bottom' | 'value'

export type StepOneCheck =
  | { ok: true; reading: HealthReading; confirmLines: readonly SafetyLine[] | null }
  | { ok: false; message: BlockedMessage; fields: readonly CheckedField[] }

const fieldOf = (problem: HealthReadingProblem, number: HealthNumberId): CheckedField | null => {
  if (problem.field === 'valueSecondary') return 'bottom'
  if (problem.field === 'value') return number === 'bloodPressure' ? 'top' : 'value'
  return null
}

const messageFor = (problem: HealthReadingProblem): BlockedMessage => {
  if (problem.code === 'notBelowSystolic') return { kind: 'bpOrder' }
  if (problem.code === 'inFuture' || problem.code === 'invalidDate') return { kind: 'futureDate' }
  return { kind: 'blocked', suggestedUnit: problem.suggestedUnit ?? null }
}

/**
 * Runs Dr. Fatima's checks (ruling 2) when "Next" is tapped. Blocked: one message, for the first problem in screen order
 * (top, bottom, then the date), and every box with a problem outlined; "top below bottom" outlines both. Otherwise the
 * reading to store, with the confirm sheet's lines when the value is in the confirm band (asked on "Save reading").
 */
export const checkStepOne = (form: EntryForm, today: string): StepOneCheck | null => {
  if (form.type === null || form.unit === null || form.measuredOn === null) return null
  const result = validateHealthReading({
    type: form.type,
    value: form.value,
    valueSecondary: form.number === 'bloodPressure' ? form.valueSecondary : null,
    unit: form.unit,
    measuredOn: form.measuredOn,
    today,
  })
  if (result.ok) return { ok: true, reading: result.reading, confirmLines: result.confirm?.lines ?? null }
  const [first] = result.problems
  if (!first) return null
  const order = result.problems.some((problem) => problem.code === 'notBelowSystolic')
  const fields = order
    ? (['top', 'bottom'] as const)
    : result.problems.map((problem) => fieldOf(problem, form.number)).filter((field): field is CheckedField => field !== null)
  return { ok: false, message: messageFor(first), fields }
}

/**
 * `{emergencyNumber}` in the confirm sheet (design 4.7): the same per-country list as Need help, by the phone's region
 * (the saved Need help country is not used here). Countries the list doesn't have, or no region: 112.
 */
export const emergencyNumberFor = (region: string | null): string => {
  const country = countryFromRegion(region)
  return isCrisisCountry(country) ? crisisLines[country].emergency : fallbackEmergencyNumber
}
