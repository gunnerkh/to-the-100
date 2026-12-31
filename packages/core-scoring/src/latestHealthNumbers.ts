import { checkInDayFor, localDateKey } from './checkInDay'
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
  /**
   * ISO 8601 time of the save, with its zone ("Z" or "+04:00"). For a reading from the health app the time of its first
   * answer, so that answer never counts on an earlier day.
   */
  savedAt: string
  /** ISO 8601 time at which the health app says it was measured. Only a reading from there has one. */
  measuredAt?: string | null
  /** ISO 8601 time of the last write, for a reading given a new date. Only `readingDayFor` uses it. */
  changedAt?: string
  /** YYYY-MM-DD, the check-in day in which it got its `measuredOn` (RF-238). Empty for a reading from before that was stored. */
  dateSetOn?: string | null
  /** The answer saved with this reading. Null: one from the health app that the person hasn't answered for. */
  inTargetRange: TargetRangeAnswer | null
  /** Tombstoned rows never count. */
  deleted?: boolean
}

/** A reading that can count: only one the person answered for. */
export type AnsweredHealthReading = StoredHealthReading & { inTargetRange: TargetRangeAnswer }

export type LatestHealthNumbersOptions = {
  /** "Leave blood sugar out of my score" (HN8): blood sugar unmeasured whatever readings exist. */
  bloodSugarLeftOut?: boolean
  /**
   * For a past day: only readings saved by this moment, the end of that day. A reading saved later never changes the
   * score of the day, whatever date it was measured on. One whose save time can't be read then doesn't count.
   */
  savedBy?: Date
}

export type HealthNumberComponent = 'bloodPressure' | 'bloodSugar' | 'cholesterol'

// HbA1c and fasting glucose share one component, and so do LDL and non-HDL; neither marker outranks the other.
const componentByMarker: Readonly<Record<HealthNumberMarker, HealthNumberComponent>> = {
  blood_pressure: 'bloodPressure',
  hba1c: 'bloodSugar',
  fasting_glucose: 'bloodSugar',
  ldl_cholesterol: 'cholesterol',
  non_hdl_cholesterol: 'cholesterol',
}

const millisecondsPerDay = 24 * 60 * 60 * 1000

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

/**
 * Days since 1970-01-01 for a real "YYYY-MM-DD" date, or null. The round trip refuses impossible dates such as
 * 2026-02-30, which `Date.parse` would otherwise roll over to 2 March.
 */
const dayNumberOf = (day: string): number | null => {
  if (!dayPattern.test(day)) return null
  const time = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) return null
  return time / millisecondsPerDay
}

// An ISO 8601 time with its zone ("Z" or "+04:00"). Without a zone the instant depends on the phone's clock settings,
// so such a value is not trusted.
const zonedTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

/** A stored time as an instant; a missing zone or unreadable value ranks below every valid one. */
const instantOf = (text: string): number => {
  const time = zonedTimePattern.test(text) ? Date.parse(text) : Number.NaN
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
}

/**
 * The day a reading belongs to for the score: `measuredOn`, except for one saved between midnight and 04:00 with the new
 * calendar date. That one belongs to the check-in day it was saved in (Dr. Fatima, 27 Dec 2026, step 1 rulings 5.7). So
 * does an older one given that date then. `dateSetOn` says which day that was. Without it the times do, read in the
 * phone's time zone of now; the save time goes first, because an upload can move `changedAt`. A reading from the health app
 * goes by `measuredAt` alone: when it was imported or answered says nothing about its day.
 */
export const readingDayFor = ({
  measuredOn,
  savedAt,
  measuredAt,
  changedAt,
  dateSetOn,
}: Pick<StoredHealthReading, 'measuredOn' | 'savedAt' | 'measuredAt' | 'changedAt' | 'dateSetOn'>): string => {
  // A date after the check-in day it was set on is the new calendar date, set before 04:00.
  if (!measuredAt && dateSetOn && dayNumberOf(dateSetOn) !== null) return measuredOn > dateSetOn ? dateSetOn : measuredOn
  const datedAt = (measuredAt ? [measuredAt] : [savedAt, changedAt ?? ''])
    .map(instantOf)
    .filter(Number.isFinite)
    .map((time) => new Date(time))
    .find((time) => localDateKey(time) === measuredOn)
  return datedAt ? checkInDayFor(datedAt) : measuredOn
}

// `day` and then `time` decide which reading counts; `measuredDay` is the date the person sees.
type OrderedReading = { reading: Pick<StoredHealthReading, 'id'>; day: number; time: number }
type DatedReading = OrderedReading & { reading: AnsweredHealthReading; measuredDay: number }

const compareIds = (a: string, b: string): number => {
  if (a === b) return 0
  return a > b ? 1 : -1
}

/**
 * Positive when `a` is later: its day (`readingDayFor`), then the time it was measured in the health app or else saved, then
 * record ID (a fixed order, so the result is stable).
 */
const compareLatest = (a: OrderedReading, b: OrderedReading): number =>
  a.day - b.day || a.time - b.time || compareIds(a.reading.id, b.reading.id)

const timeOf = ({ measuredAt, savedAt }: Pick<StoredHealthReading, 'measuredAt' | 'savedAt'>): number => instantOf(measuredAt || savedAt)

/**
 * Whether `a` comes after `b` in the order `latestHealthNumbers` goes by, whatever was answered. The phone storage uses it to
 * tell which reading without an answer is still worth keeping.
 */
export const isLaterReading = (a: Omit<StoredHealthReading, 'marker' | 'inTargetRange'>, b: Omit<StoredHealthReading, 'marker' | 'inTargetRange'>): boolean => {
  const ordered = (reading: typeof a): OrderedReading => ({ reading, day: dayNumberOf(readingDayFor(reading)) ?? Number.NEGATIVE_INFINITY, time: timeOf(reading) })
  return compareLatest(ordered(a), ordered(b)) > 0
}

const isSavedBy = (savedAt: number, savedBy: Date | undefined): boolean =>
  savedBy === undefined || (Number.isFinite(savedAt) && savedAt <= savedBy.getTime())

// Without an answer nothing says that it is in the doctor's target. Skipped, not passed on: a newer one must not take the
// points of the last answer, or people would have to answer after every measurement (Dr. Fatima, 27 Dec 2026, ruling 6).
const isAnswered = (reading: StoredHealthReading): reading is AnsweredHealthReading => reading.inTargetRange !== null

/** Live, answered readings with a real measured date and a day on or before `today`, with their day and time worked out once. */
const countedReadings = (readings: readonly StoredHealthReading[], today: number, savedBy: Date | undefined): DatedReading[] =>
  readings.filter(isAnswered).flatMap((reading) => {
    const measuredDay = dayNumberOf(reading.measuredOn)
    const day = dayNumberOf(readingDayFor(reading))
    const savedAt = instantOf(reading.savedAt)
    if (reading.deleted || measuredDay === null || day === null || day > today || !isSavedBy(savedAt, savedBy)) return []
    return [{ reading, day, measuredDay, time: timeOf(reading) }]
  })

const latestFor = (component: HealthNumberComponent, readings: readonly DatedReading[]): DatedReading | null =>
  readings
    .filter(({ reading }) => componentByMarker[reading.marker] === component)
    .reduce<DatedReading | null>((latest, dated) => (latest && compareLatest(latest, dated) >= 0 ? latest : dated), null)

// No averaging and no "best of": only the chosen reading's own target answer is used. The 365-day window is applied by
// the engine (`healthNumbers.validDays`), so a latest reading that is too old leaves the component unmeasured. So does one
// answered "No" or "Not sure" (RF-193): it is passed on, not skipped, or an older "Yes" would count again.
const toInput = (latest: DatedReading | null, today: number): HealthNumberInput | null =>
  latest ? { measuredDaysAgo: today - latest.measuredDay, inTargetRange: latest.reading.inTargetRange } : null

/**
 * The health numbers input for `calculateScore`: per component, the single latest live reading with an answer across its
 * markers, measured on or before `today` (the check-in day, `checkInDayFor`). Deleted readings, readings dated after `today`
 * (but see `readingDayFor`) and readings with an impossible `measuredOn` are ignored, and with `savedBy` those saved after
 * it. `savedAt` must carry its time zone; one without ranks below every reading that has one. Throws a RangeError when `today` is not a real "YYYY-MM-DD" date, because a bad
 * day would otherwise leave every component silently unmeasured.
 */
export const latestHealthNumbers = (
  readings: readonly StoredHealthReading[],
  today: string,
  options: LatestHealthNumbersOptions = {},
): NonNullable<ScoringInput['healthNumbers']> => {
  const todayNumber = dayNumberOf(today)
  if (todayNumber === null) throw new RangeError(`latestHealthNumbers: today must be a real YYYY-MM-DD date, got "${today}"`)
  const counted = countedReadings(readings, todayNumber, options.savedBy)
  return {
    bloodPressure: toInput(latestFor('bloodPressure', counted), todayNumber),
    bloodSugar: options.bloodSugarLeftOut ? null : toInput(latestFor('bloodSugar', counted), todayNumber),
    cholesterol: toInput(latestFor('cholesterol', counted), todayNumber),
    bloodSugarLeftOut: options.bloodSugarLeftOut ?? false,
  }
}

/** The reading `latestHealthNumbers` takes for a component, so a screen can show that one, or null. */
export const latestReadingFor = (component: HealthNumberComponent, readings: readonly StoredHealthReading[], today: string): AnsweredHealthReading | null => {
  const todayNumber = dayNumberOf(today)
  return todayNumber === null ? null : (latestFor(component, countedReadings(readings, todayNumber, undefined))?.reading ?? null)
}
