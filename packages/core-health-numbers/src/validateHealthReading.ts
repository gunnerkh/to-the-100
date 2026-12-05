import {
  entryChecks,
  entryMeasureByType,
  unitsByType,
  urgentWhenToday,
  type EntryBands,
  type EntryMeasure,
} from './consts/healthNumberRules'
import { isUnitAllowed, roundToUnit } from './convert'
import type {
  HealthNumberType,
  HealthNumberUnit,
  HealthReading,
  HealthReadingField,
  HealthReadingInput,
  HealthReadingProblem,
  HealthReadingResult,
  SafetyLine,
} from './types'

type Checked = { value: number; problem: null } | { value: null; problem: HealthReadingProblem | null }

const numberPattern = /^\d+(?:[.,]\d+)?$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

const isEmpty = (raw: number | string | null | undefined): raw is null | undefined | '' =>
  raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')

/** A number from the number pad: digits with one optional "." or "," (AZ and much of the EU type a comma). */
export const parseReadingNumber = (raw: number | string): number | null => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const text = raw.trim()
  return numberPattern.test(text) ? Number(text.replace(',', '.')) : null
}

const bandsFor = (measure: EntryMeasure, unit: HealthNumberUnit): EntryBands | undefined => entryChecks[measure][unit]

const isBlocked = (value: number, bands: EntryBands | undefined) =>
  !bands || value < bands.blockBelow || value > bands.blockAbove

const isInConfirmBand = (value: number, bands: EntryBands | undefined) =>
  !!bands && (value < bands.confirmBelow || value >= bands.confirmAtOrAbove)

// Ruling 2: if the number is accepted in the other unit, offer the switch instead of the plain error.
const suggestUnit = (type: HealthNumberType, measure: EntryMeasure, value: number, unit: HealthNumberUnit) =>
  unitsByType[type].find((other) => other !== unit && !isBlocked(roundToUnit(value, other), bandsFor(measure, other)))

const checkNumber = (
  field: HealthReadingField,
  raw: number | string,
  type: HealthNumberType,
  measure: EntryMeasure,
  unit: HealthNumberUnit,
): Checked => {
  const parsed = parseReadingNumber(raw)
  if (parsed === null) return { value: null, problem: { field, code: 'notANumber' } }
  const value = roundToUnit(parsed, unit)
  if (!isBlocked(value, bandsFor(measure, unit))) return { value, problem: null }
  const suggestedUnit = suggestUnit(type, measure, parsed, unit)
  return { value: null, problem: { field, code: 'blocked', ...(suggestedUnit ? { suggestedUnit } : {}) } }
}

const checkSecondary = (input: HealthReadingInput, systolic: number | null): Checked => {
  const raw = input.valueSecondary
  if (input.type !== 'blood_pressure') {
    return { value: null, problem: isEmpty(raw) ? null : { field: 'valueSecondary', code: 'notExpected' } }
  }
  if (isEmpty(raw)) return { value: null, problem: { field: 'valueSecondary', code: 'missing' } }
  const checked = checkNumber('valueSecondary', raw, input.type, 'diastolic', input.unit)
  if (checked.value !== null && systolic !== null && checked.value >= systolic) {
    return { value: null, problem: { field: 'valueSecondary', code: 'notBelowSystolic' } }
  }
  return checked
}

const isCalendarDate = (text: string): boolean => {
  if (!datePattern.test(text)) return false
  const year = Number(text.slice(0, 4))
  const month = Number(text.slice(5, 7))
  const day = Number(text.slice(8, 10))
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

// A reading older than 12 months is saved but not counted (ruling 1), so there is no lower limit.
const checkDate = (measuredOn: string, today: string): HealthReadingProblem | null => {
  if (!isCalendarDate(measuredOn) || !isCalendarDate(today)) return { field: 'measuredOn', code: 'invalidDate' }
  return measuredOn > today ? { field: 'measuredOn', code: 'inFuture' } : null
}

const needsConfirm = (reading: HealthReading): boolean => {
  const main = isInConfirmBand(reading.value, bandsFor(entryMeasureByType[reading.type], reading.unit))
  const second =
    reading.valueSecondary !== null && isInConfirmBand(reading.valueSecondary, bandsFor('diastolic', reading.unit))
  return main || second
}

/** The confirm sheet's lines (ruling 4): the urgent line only for blood pressure or fasting sugar measured today. */
export const safetyLines = (type: HealthNumberType, measuredOn: string, today: string): readonly SafetyLine[] => {
  if (!urgentWhenToday.includes(type) || measuredOn !== today) return ['doctor']
  return type === 'blood_pressure' ? ['urgent', 'remeasure', 'doctor'] : ['urgent', 'doctor']
}

/**
 * Checks and normalises one health number before it is saved (F7; Dr. Fatima's ruling of 5 Dec 2026, sections 1, 2
 * and 4; architecture 5.3.7). Pure: the caller passes today. Every problem comes back at once, by field.
 *
 * - The unit must be one offered for the type. The value stays in that unit (never converted), rounded to its decimals.
 * - Blocked (impossible or almost surely a slip): not saveable. When the number is fine in the type's other unit, the
 *   problem carries `suggestedUnit` for the "Change to {unit}" button.
 * - Blood pressure needs a diastolic value below the systolic one; other types take no second value.
 * - The date is a real date and not after today. Old dates are fine (saved, not counted).
 * - Unusual but possible: `confirm` lists the safety lines for the confirm sheet. "Yes, save it" saves the same reading.
 *
 * The bands never label, score or colour a value; nothing here is shown to the person except through those strings.
 */
export const validateHealthReading = (input: HealthReadingInput): HealthReadingResult => {
  const dateProblem = checkDate(input.measuredOn, input.today)
  if (!isUnitAllowed(input.type, input.unit)) {
    const problems: HealthReadingProblem[] = [{ field: 'unit', code: 'unitNotAllowed' }]
    return { ok: false, problems: dateProblem ? [...problems, dateProblem] : problems }
  }

  const primary = checkNumber('value', input.value, input.type, entryMeasureByType[input.type], input.unit)
  const secondary = checkSecondary(input, primary.value)
  const problems = [primary.problem, secondary.problem, dateProblem].filter(
    (problem): problem is HealthReadingProblem => problem !== null,
  )
  if (problems.length > 0 || primary.value === null) return { ok: false, problems }

  const reading: HealthReading = {
    type: input.type,
    value: primary.value,
    valueSecondary: secondary.value,
    unit: input.unit,
    measuredOn: input.measuredOn,
  }
  const confirm = needsConfirm(reading) ? { lines: safetyLines(reading.type, reading.measuredOn, input.today) } : null
  return { ok: true, reading, confirm }
}
