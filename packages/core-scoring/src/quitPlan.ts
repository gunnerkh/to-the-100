import { smokingDaysFromCheckIns, type CheckInDay } from './checkInInputs'
import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import { slipsEndQuitMode } from './pillars'
import type { ScoringInput, TobaccoStatus } from './types'

// Quit mode (scoring spec 6.3, decisions 54 and 59, wording approved by Dr. Fatima): the quit date is day 1 and still
// scores as the status before the plan; Smoke-free points go up from the next check-in day. Dates are check-in days
// ("YYYY-MM-DD", the day runs from 04:00 to 03:59), never calendar dates, so the app passes the same day its check-in
// uses. Every value comes from `config.smokeFree`; nothing here is a number of its own.

/** The status before the plan, from the onboarding or Me answer (`tobaccoStatusFor`). */
export type QuitPlanBaseline = Extract<TobaccoStatus, 'current' | 'vapeOnly'>

export type QuitPlanInput = {
  /** The quit date the user picked, "YYYY-MM-DD". */
  quitDate: string
  /** The check-in day being scored, "YYYY-MM-DD" (`checkInDayFor`, 04:00 boundary). */
  checkInDay: string
  smokingAtHome: boolean
  /** Check-in days, oldest first, ending with `checkInDay` (the same list `smokingDaysFromCheckIns` takes). */
  checkInDays: readonly CheckInDay[]
  /**
   * `vapeOnly` for a user whose only product is a vape (decision 59, vape quit-plan ruling); anyone who also uses
   * tobacco is `current`. Defaults to `current`, the smoker rules of decision 54.
   */
  baseline?: QuitPlanBaseline
}

/** The baseline for a tobacco status, or null when the status can't start a quit plan (never used, former user). */
export const quitPlanBaselineFor = (status: TobaccoStatus): QuitPlanBaseline | null =>
  status === 'current' || status === 'vapeOnly' ? status : null

/** A plan the user finished ("Yes, keep my quit date") or that reached its first anniversary (decision 61). */
export type FinishedQuitPlanInput = Pick<QuitPlanInput, 'quitDate' | 'checkInDay' | 'smokingAtHome'>

/**
 * For `quitPlanEndingFor`. `checkInDays` ends with `checkInDay` and must reach back to 7 days before the anniversary;
 * days missing from the list count as no slip.
 */
export type QuitPlanEndingInput = Pick<QuitPlanInput, 'quitDate' | 'checkInDay' | 'checkInDays'>

export type QuitPlanEnding =
  | { ended: false }
  | {
      ended: true
      /**
       * The anniversary, "YYYY-MM-DD". For `keepQuitDate` it is the date of the fresh tobacco answer (it starts the
       * 13-month re-check); for `removeQuitDate` nothing was answered, so the answer date stays as it was.
       */
      endedOn: string
      /** `keepQuitDate`: as "Yes, keep my quit date". `removeQuitDate`: as "No, not right now". */
      outcome: 'keepQuitDate' | 'removeQuitDate'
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

const baselineTobacco = (
  baseline: QuitPlanBaseline,
  smokingAtHome: boolean,
  checkInDays: readonly CheckInDay[],
  config: ScoringConfig,
): QuitPlanTobacco =>
  baseline === 'vapeOnly'
    ? { status: 'vapeOnly', inQuitPlan: true, smokingAtHome }
    : { status: 'current', smokingAtHome, smokingDaysLast7: smokingDaysFromCheckIns(checkInDays, config) }

/**
 * A vaper after the quit date. The 3-of-7 rule is applied here, not in the engine, so a vaper's slips send them back
 * to vape-only and never through `isCurrentSmoker` to current (ruling 2.3).
 */
const vaperAfterQuitDate = (yearsSinceQuit: number, slipDays: number, smokingAtHome: boolean, config: ScoringConfig): QuitPlanTobacco =>
  slipsEndQuitMode(yearsSinceQuit, slipDays, config)
    ? { status: 'vapeOnly', inQuitPlan: true, smokingAtHome }
    : { status: 'formerSmoker', yearsSinceQuit, smokingAtHome, smokingDaysLast7: 0 }

/**
 * Tobacco input for someone in quit mode. Up to and including the quit date they keep their status before the plan
 * with level `quitPlan`: `current` (0 points in config v1) for a smoker, `vapeOnly` (3) for a vaper, so starting a
 * plan never lowers a score. From the next check-in day they are a former user, with whole years counted from the
 * quit date, so the 1, 5 and 15-year steps come on its anniversaries. Slips on 3 or more of the last 7 days (the
 * quit date not counted) return them to their status before the plan within the quit-mode year: a smoker's slips go
 * to the engine (`isCurrentSmoker`), a vaper's are applied here.
 */
export const tobaccoInputForQuitPlan = (
  { quitDate, checkInDay, smokingAtHome, checkInDays, baseline = 'current' }: QuitPlanInput,
  config: ScoringConfig = currentScoringConfig,
): QuitPlanTobacco => {
  const quit = partsOf(quitDate, 'quitDate')
  const scored = partsOf(checkInDay, 'checkInDay')
  const daysSinceQuit = dayNumber(scored) - dayNumber(quit)
  if (daysSinceQuit <= 0) return baselineTobacco(baseline, smokingAtHome, checkInDays, config)

  const yearsSinceQuit = fullYearsBetween(quit, scored)
  const slipDays = slipsAfterQuitDate(checkInDays, daysSinceQuit, config)
  if (baseline === 'vapeOnly') return vaperAfterQuitDate(yearsSinceQuit, slipDays, smokingAtHome, config)
  return { status: 'formerSmoker', yearsSinceQuit, smokingAtHome, smokingDaysLast7: slipDays }
}

/**
 * Tobacco input once the plan is finished (quit-plan screen 6.2 "Yes, keep my quit date", or the first anniversary):
 * a former user with whole years from the quit date and no slip rule, for smokers and vapers alike. A check-in day on
 * or before the quit date counts as 0 years; the app never finishes a plan before day 2.
 */
export const tobaccoInputForFinishedQuitPlan = ({ quitDate, checkInDay, smokingAtHome }: FinishedQuitPlanInput): QuitPlanTobacco => {
  const years = fullYearsBetween(partsOf(quitDate, 'quitDate'), partsOf(checkInDay, 'checkInDay'))
  return { status: 'formerSmoker', yearsSinceQuit: Math.max(0, years), smokingAtHome, smokingDaysLast7: 0 }
}

const pad = (value: number, length: number): string => String(value).padStart(length, '0')

const isoOf = ({ year, month, day }: DayParts): string => `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`

/** The anniversary `years` after `start`, by the same rule as `fullYearsBetween` (29 February → 1 March). */
const anniversaryOf = (start: DayParts, years: number): DayParts => {
  const anniversary = { ...start, year: start.year + years }
  return isRealDay(anniversary) ? anniversary : { year: anniversary.year, month: 3, day: 1 }
}

/** The check-in days strictly before `endDay`, from a list that ends with `lastDay` (on or after `endDay`). */
const daysBefore = (checkInDays: readonly CheckInDay[], endDay: DayParts, lastDay: DayParts): readonly CheckInDay[] => {
  const daysFromEnd = dayNumber(lastDay) - dayNumber(endDay) + 1
  return checkInDays.slice(0, Math.max(0, checkInDays.length - daysFromEnd))
}

/**
 * Whether an active plan has ended, worked out on read, with no timer (quit-plan 11.4, decision 61, Dr. Fatima's
 * ruling section 7). The plan ends on the check-in day `config.smokeFree.quitModeYears` (1 in v1) after the quit date,
 * the same anniversary on which the score steps up (a 29 February quit date ends on 1 March); the app finds this
 * whenever it is next opened. The outcome comes from the last 7 check-in days of the plan, the 7 days before the
 * anniversary (ruling 7.4 A). A slip on the anniversary itself doesn't count: the plan ended at 04:00 that day and no
 * slip question is asked any more, so the outcome can't change after a quiet finish. Missing days count as no slip.
 * - fewer than `quitModeSmokingDaysForCurrent` slip days: `keepQuitDate`, as "Yes, keep my quit date";
 * - that many or more: `removeQuitDate`, as "No, not right now" (back to the status before the plan).
 * It depends only on the quit date and those 7 days' records, so phones with the same synced records agree.
 * `endedOn` is the anniversary: the date of the fresh tobacco answer the app saves, only for `keepQuitDate`
 * (ruling 7.4 B). No message either way.
 */
export const quitPlanEndingFor = (
  { quitDate, checkInDay, checkInDays }: QuitPlanEndingInput,
  config: ScoringConfig = currentScoringConfig,
): QuitPlanEnding => {
  const scored = partsOf(checkInDay, 'checkInDay')
  const anniversary = anniversaryOf(partsOf(quitDate, 'quitDate'), config.smokeFree.quitModeYears)
  if (isBefore(scored, anniversary)) return { ended: false }

  const slipDays = smokingDaysFromCheckIns(daysBefore(checkInDays, anniversary, scored), config)
  const outcome = slipDays >= config.smokeFree.quitModeSmokingDaysForCurrent ? 'removeQuitDate' : 'keepQuitDate'
  return { ended: true, endedOn: isoOf(anniversary), outcome }
}
