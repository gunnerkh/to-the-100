import { smokingDaysFromCheckIns, type CheckInDay } from './checkInInputs'
import { scoringConfigV1, type ScoringConfig } from './consts/scoringConfig'
import type { ScoringInput } from './types'

// Quit mode (scoring spec 6.3, decision 54, wording approved by Dr. Fatima): the quit date is day 1 and still scores
// as smoking; Smoke-free points start on the next check-in day. Dates are check-in days ("YYYY-MM-DD", the day runs
// from 04:00 to 03:59), never calendar dates, so the app passes the same day its check-in uses.

export type QuitPlanInput = {
  /** The quit date the user picked, "YYYY-MM-DD". */
  quitDate: string
  /** The check-in day being scored, "YYYY-MM-DD" (the app's `checkInDayFor`, 04:00 boundary). */
  checkInDay: string
  smokingAtHome: boolean
  /** Check-in days, oldest first, ending with `checkInDay` (the same list `smokingDaysFromCheckIns` takes). */
  checkInDays: readonly CheckInDay[]
}

type QuitPlanTobacco = NonNullable<ScoringInput['tobacco']>

type DayParts = { year: number; month: number; day: number }

const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/

const partsOf = (value: string, name: string): DayParts => {
  const match = isoDay.exec(value)
  const parts = match ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) } : null
  if (!parts || !isRealDay(parts)) throw new Error(`${name} must be a real day as YYYY-MM-DD, got "${value}"`)
  return parts
}

const isRealDay = ({ year, month, day }: DayParts): boolean => {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

const sortKey = ({ year, month, day }: DayParts): number => year * 10_000 + month * 100 + day

const isBefore = (a: DayParts, b: DayParts): boolean => sortKey(a) < sortKey(b)

const dayNumber = ({ year, month, day }: DayParts): number => Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000)

/** Whole years from `start` to `end`. A 29 February quit date reaches its anniversary on 1 March in other years. */
const fullYearsBetween = (start: DayParts, end: DayParts): number => {
  const anniversaryThisYear = { ...start, year: end.year }
  return end.year - start.year - (isBefore(end, anniversaryThisYear) ? 1 : 0)
}

/**
 * Slips on days after the quit date, in the usual 7-day window. A slip on the quit date itself doesn't count toward
 * the 3-of-7 rule (Dr. Fatima's recommendation, 1 Dec 2026): that day already scores as smoking.
 */
const slipsAfterQuitDate = (
  checkInDays: readonly CheckInDay[],
  daysSinceQuit: number,
  config: ScoringConfig,
): number => smokingDaysFromCheckIns(checkInDays.slice(-Math.min(daysSinceQuit, config.windows.smokingDays)), config)

/**
 * Tobacco input for someone in quit mode. Up to and including the quit date they count as smoking (`current`,
 * 0 points and level `quitPlan` in config v1). From the next check-in day they are a former smoker, with whole years
 * counted from the quit date, so the 1, 5 and 15-year steps come on its anniversaries. Slips are passed to the
 * engine, which counts a former smoker with enough smoking days in the last 7 as current (spec 6.3).
 */
export const tobaccoInputForQuitPlan = (
  { quitDate, checkInDay, smokingAtHome, checkInDays }: QuitPlanInput,
  config: ScoringConfig = scoringConfigV1,
): QuitPlanTobacco => {
  const quit = partsOf(quitDate, 'quitDate')
  const scored = partsOf(checkInDay, 'checkInDay')
  const daysSinceQuit = dayNumber(scored) - dayNumber(quit)
  if (daysSinceQuit <= 0) {
    return { status: 'current', smokingAtHome, smokingDaysLast7: smokingDaysFromCheckIns(checkInDays, config) }
  }

  return {
    status: 'formerSmoker',
    yearsSinceQuit: fullYearsBetween(quit, scored),
    smokingAtHome,
    smokingDaysLast7: slipsAfterQuitDate(checkInDays, daysSinceQuit, config),
  }
}
