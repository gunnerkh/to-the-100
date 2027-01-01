import {
  currentScoringConfig,
  quitPlanBaselineFor,
  quitPlanEndingFor,
  tobaccoStatusFor,
  yearsSinceQuitFor,
  type CheckInDay,
  type QuitAgoAnswer,
  type QuitPlanBaseline,
  type ScoringConfig,
  type ScoringInput,
  type TobaccoProduct,
  type TobaccoUse,
} from '@tothe100/core-scoring'
import type { CheckInRecord, TobaccoInput, TobaccoRowStatus } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { quitPlanMaxDaysAhead } from './consts'
import { dateFormat } from './locale'
import type { TobaccoAnswers, TobaccoStatus } from './onboardingAnswers'

// The quit plan (docs/design/quit-plan.md; architecture 6.3). Display and storage rules only: every score comes from
// core-scoring, and every date is a check-in day ("YYYY-MM-DD", the day starts at 04:00), never a calendar date.

/** `vape` when vaping is the only product (decision 59), `smoke` for any tobacco, heated tobacco included (2.1). */
export type QuitProduct = 'vape' | 'smoke'

/** Section 4. `day` is the plan's day number: 1 on the quit date, 0 or less while it is still ahead. */
export type QuitPhase = { kind: 'ahead'; day: number } | { kind: 'dayOne'; day: 1 } | { kind: 'dayN'; day: number }

/** What scoring needs to know (architecture 6.3 section 2): an active plan, a finished one, or none. */
export type ScoringQuitPlan = { status: 'active' | 'finished'; quitDate: string }

/** The tobacco row's own fields, without the storage id and time. */
export type TobaccoRowValues = TobaccoInput

const onboardingStatus: Record<TobaccoStatus, TobaccoRowStatus> = { never: 'never', usedTo: 'former', yes: 'current' }

/**
 * The one-time copy of the onboarding answer into the tobacco row (architecture 6.3 section 1), with `answered_on` the
 * check-in day onboarding finished. Null when the question was skipped (no answer, nothing to copy).
 */
export const tobaccoRowFromOnboarding = (tobacco: TobaccoAnswers, answeredOn: string): TobaccoRowValues | null => {
  if (!tobacco.status) return null
  return {
    status: onboardingStatus[tobacco.status],
    quitDate: null,
    products: tobacco.status === 'yes' ? [...tobacco.products] : [],
    smokingAtHome: tobacco.smokeAtHome,
    answeredOn,
    stoppedAgo: tobacco.status === 'usedTo' ? tobacco.stoppedAgo : null,
  }
}

const productsOf = (row: Pick<TobaccoRowValues, 'products'>): TobaccoProduct[] => row.products as TobaccoProduct[]

/** The status before the plan (`current` or `vapeOnly`), from the products: heated tobacco is tobacco (ruling 1). */
export const quitBaselineFor = (row: Pick<TobaccoRowValues, 'products'>): QuitPlanBaseline =>
  quitPlanBaselineFor(tobaccoStatusFor('current', productsOf(row))) ?? 'current'

export const quitProductFor = (row: Pick<TobaccoRowValues, 'products'>): QuitProduct => (quitBaselineFor(row) === 'vapeOnly' ? 'vape' : 'smoke')

/** A running plan is `current`: the status before it. */
export const rowTobaccoUse: Record<TobaccoRowStatus, TobaccoUse> = { never: 'never', former: 'former', current: 'current', quitting: 'current' }

const quitAgoAnswers: readonly QuitAgoAnswer[] = ['under1', '1to5', '5to15', 'over15']

const isQuitAgoAnswer = (value: string | null): value is QuitAgoAnswer => value !== null && (quitAgoAnswers as readonly string[]).includes(value)

/**
 * The tobacco scoring base from the live row (architecture 6.3; Hirao, #167 review): the row is the one tobacco
 * answer, and a synced row may come from another phone whose onboarding answer differed. A plan (`quitting`) scores
 * from the status before it, `current`; the plan itself is applied on top (checkInScore.ts). Years since quitting come
 * from `stopped_ago`.
 */
export const tobaccoScoringBaseFor = (row: TobaccoRowValues, config: ScoringConfig = currentScoringConfig): NonNullable<ScoringInput['tobacco']> => ({
  status: tobaccoStatusFor(rowTobaccoUse[row.status], productsOf(row)),
  yearsSinceQuit: isQuitAgoAnswer(row.stoppedAgo) ? yearsSinceQuitFor(row.stoppedAgo, config) : null,
  smokingAtHome: row.smokingAtHome === true,
})

/** The quit date while a plan is active; null otherwise (finished plans don't ask card E any more). */
export const activeQuitDateFor = (row: TobaccoRowValues | null): string | null => (row?.status === 'quitting' ? row.quitDate : null)

export const scoringQuitPlanFor = (row: TobaccoRowValues | null): ScoringQuitPlan | null => {
  if (!row?.quitDate) return null
  if (row.status === 'quitting') return { status: 'active', quitDate: row.quitDate }
  if (row.status === 'former') return { status: 'finished', quitDate: row.quitDate }
  return null
}

/**
 * Section 2.1: health-data consent on, the tobacco question answered as a current smoker of any tobacco or vape only,
 * and no plan active. Never-users, people who quit and a finished plan (a former user) never see "Start a quit plan".
 */
export const canStartQuitPlan = (row: TobaccoRowValues | null, hasHealthConsent: boolean): boolean =>
  hasHealthConsent && row?.status === 'current'

/** Whole check-in days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: string, to: string): number => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000)

/** Section 4: from the plan's quit date and today's check-in day, never from the points. */
export const quitPhaseFor = (quitDate: string, today: string): QuitPhase => {
  const day = daysBetween(quitDate, today) + 1
  if (day < 1) return { kind: 'ahead', day }
  if (day === 1) return { kind: 'dayOne', day: 1 }
  return { kind: 'dayN', day }
}

// ---- Setup (section 3) ------------------------------------------------------------------------------------------

export type QuitDateOptions = { today: string; tomorrow: string; later: readonly string[] }

/** "Today", "Tomorrow" and the "Another day" list (today + 2 … today + 14), from today's check-in day (3.2). */
export const quitDateOptionsFor = (today: string, maxDaysAhead: number = quitPlanMaxDaysAhead): QuitDateOptions => ({
  today,
  tomorrow: addDays(today, 1),
  later: Array.from({ length: Math.max(0, maxDaysAhead - 1) }, (_, index) => addDays(today, index + 2)),
})

/** 3.2: the date the option showed, unless that is now in the past (03:58 → 04:01): then today's check-in day. */
export const quitDateToSave = (shown: string, todayNow: string): string => (shown < todayNow ? todayNow : shown)

/** Section 3.3 and 6.1: the new row for a plan set or moved to `quitDate`. `answered_on` doesn't move. */
export const withQuitDate = (row: TobaccoRowValues, quitDate: string): TobaccoRowValues => ({ ...row, status: 'quitting', quitDate })

/** Stop (ahead, day 1) and "No, not right now" (6.2): the quit date goes, `answered_on` stays (ruling 7.4 B). */
export const withoutPlan = (row: TobaccoRowValues): TobaccoRowValues => ({ ...row, status: 'current', quitDate: null })

/** "Yes, keep my quit date" (6.2): a former user from the quit date, a fresh answer dated `answeredOn` (Q3 a). */
export const withPlanKept = (row: TobaccoRowValues, answeredOn: string): TobaccoRowValues => ({
  ...row,
  status: 'former',
  stoppedAgo: null,
  answeredOn,
})

// ---- The anniversary end (6.3, decision 61) --------------------------------------------------------------------

/** Check-in days core-scoring reads for the end: from a few days before the guard window to today (inclusive). */
export const anniversaryDayKeys = (quitDate: string, today: string): string[] => {
  // The anniversary is at least 365 days after the quit date; its guard window starts 7 days before it.
  const first = addDays(quitDate, 365 - 8)
  if (today < first) return []
  return Array.from({ length: daysBetween(first, today) + 1 }, (_, index) => addDays(first, index))
}

const smokeFreeDay = (record: CheckInRecord | undefined): CheckInDay => ({
  mood: null,
  drinks: null,
  goodGroups: null,
  limitGroups: null,
  rested: null,
  smokeFree: record?.smokeFree ?? null,
})

/**
 * Worked out on read (6.3; architecture 6.3 section 3): the row the plan ends as, or null while it is still running.
 * Fewer than 3 slip days in the 7 check-in days before the anniversary: as "Yes, keep my quit date" (`former`, the
 * quit date kept, `answered_on` = the anniversary). 3 or more: as "No, not right now" (the quit date removed,
 * `answered_on` unchanged). Nothing else is stored: no flag, no reason, no slip count.
 */
export const endedQuitPlanRow = (row: TobaccoRowValues, today: string, records: readonly CheckInRecord[]): TobaccoRowValues | null => {
  if (row.status !== 'quitting' || !row.quitDate) return null
  const keys = anniversaryDayKeys(row.quitDate, today)
  if (keys.length === 0) return null
  const checkInDays = keys.map((day) => smokeFreeDay(records.find((record) => record.day === day)))
  const ending = quitPlanEndingFor({ quitDate: row.quitDate, checkInDay: today, checkInDays })
  if (!ending.ended) return null
  return ending.outcome === 'keepQuitDate' ? withPlanKept(row, ending.endedOn) : withoutPlan(row)
}

/** Section 5.1 D and build note 8: "Yes" answers on card E from the quit date on. Never slips, never "of n". */
export const freeDaysCount = (records: readonly CheckInRecord[], quitDate: string, today: string): number =>
  records.filter((record) => record.day >= quitDate && record.day <= today && record.smokeFree === true).length

/**
 * A full date for the quit plan's lines: weekday, day, long month, for the locale from localeFor (language plus the
 * phone's region): "Wednesday 2 December" on a GB phone, "Wednesday, December 2" on a US one.
 */
export const quitDateLabel = (day: string, locale: string): string =>
  dateFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(day))
