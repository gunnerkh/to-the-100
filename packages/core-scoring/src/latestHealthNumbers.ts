import type { HealthNumberInput, ScoringInput, TargetRangeAnswer } from './types'

// Which stored health reading the score uses (scoring spec 6.5; Dr. Fatima's RF-27 ruling, 6 Dec 2026, section 3).
// Only dates and the person's own target answer decide it: the value is never read (spec principle 4).

/** The marker a reading was taken with, as stored (`health_numbers.number_type`). */
export type HealthNumberMarker = 'blood_pressure' | 'hba1c' | 'fasting_glucose' | 'ldl_cholesterol' | 'non_hdl_cholesterol'

/** One stored reading, as the repository hands it over. The value is left out on purpose. */
export type StoredHealthReading = {
  id: string
  marker: HealthNumberMarker
  /** YYYY-MM-DD, the date on the cuff or the report. */
  measuredOn: string
  /** ISO 8601 timestamp of the save on the phone. */
  savedAt: string
  /** The answer saved with this reading. */
  inTargetRange: TargetRangeAnswer
  /** Tombstoned rows never count. */
  deleted?: boolean
}

export type LatestHealthNumbersOptions = {
  /** "Leave blood sugar out of my score" (HN8): blood sugar unmeasured whatever readings exist. */
  bloodSugarLeftOut?: boolean
}

type HealthNumberComponent = 'bloodPressure' | 'bloodSugar' | 'cholesterol'

// HbA1c and fasting glucose share one component, and so do LDL and non-HDL; neither marker outranks the other.
const componentByMarker: Readonly<Record<HealthNumberMarker, HealthNumberComponent>> = {
  blood_pressure: 'bloodPressure',
  hba1c: 'bloodSugar',
  fasting_glucose: 'bloodSugar',
  ldl_cholesterol: 'cholesterol',
  non_hdl_cholesterol: 'cholesterol',
}

const millisecondsPerDay = 24 * 60 * 60 * 1000

const dayNumber = (day: string): number => Date.parse(`${day}T00:00:00Z`) / millisecondsPerDay

const savedAtTime = (reading: StoredHealthReading): number => {
  const time = Date.parse(reading.savedAt)
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
}

/** Positive when `a` is later: `measuredOn`, then `savedAt`, then record ID (a fixed order, so the result is stable). */
const compareLatest = (a: StoredHealthReading, b: StoredHealthReading): number =>
  dayNumber(a.measuredOn) - dayNumber(b.measuredOn) ||
  savedAtTime(a) - savedAtTime(b) ||
  (a.id === b.id ? 0 : a.id > b.id ? 1 : -1)

const counts = (reading: StoredHealthReading, today: string): boolean =>
  !reading.deleted && !Number.isNaN(dayNumber(reading.measuredOn)) && dayNumber(reading.measuredOn) <= dayNumber(today)

const latestFor = (component: HealthNumberComponent, readings: readonly StoredHealthReading[], today: string) =>
  readings
    .filter((reading) => componentByMarker[reading.marker] === component && counts(reading, today))
    .reduce<StoredHealthReading | null>((latest, reading) => (latest && compareLatest(latest, reading) >= 0 ? latest : reading), null)

// No averaging and no "best of": only the chosen reading's own target answer is used. The 365-day window is applied by
// the engine (`healthNumbers.validDays`), so a latest reading that is too old leaves the component unmeasured.
const toInput = (reading: StoredHealthReading | null, today: string): HealthNumberInput | null =>
  reading ? { measuredDaysAgo: dayNumber(today) - dayNumber(reading.measuredOn), inTargetRange: reading.inTargetRange } : null

/**
 * The health numbers input for `calculateScore`: per component, the single latest live reading across its markers,
 * measured on or before `today` (the check-in day, `checkInDayFor`). Deleted readings and readings dated after
 * `today` are ignored.
 */
export const latestHealthNumbers = (
  readings: readonly StoredHealthReading[],
  today: string,
  options: LatestHealthNumbersOptions = {},
): NonNullable<ScoringInput['healthNumbers']> => ({
  bloodPressure: toInput(latestFor('bloodPressure', readings, today), today),
  bloodSugar: options.bloodSugarLeftOut ? null : toInput(latestFor('bloodSugar', readings, today), today),
  cholesterol: toInput(latestFor('cholesterol', readings, today), today),
  bloodSugarLeftOut: options.bloodSugarLeftOut ?? false,
})
