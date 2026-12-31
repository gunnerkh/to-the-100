import { checkInDayFor, type ScoreResult } from '@tothe100/core-scoring'
import { addDays, dateOf } from './checkInAnswers'
import { baselineDays, firstReviewOnboardingDay, greetingHours, largeTextFontScale, welcomeBackAfterDays } from './consts'
import { promisedAreasFor } from './firstScore'
import type { CheckInScoreState, StoredScore } from './hooks'
import type { ReviewDay } from './onboardingAnswers'
import { isReviewDay, nextReviewWeekday, type ReviewDayHistory } from './reviewDays'

// Which state each Home slot shows (docs/design/score-display-rules.md, decision table and H1-H17).
// Display rules only: the score itself, the areas measured and the levels all come from core-scoring.

export type Greeting = 'morning' | 'afternoon' | 'evening' | 'welcomeBack'

export type ScoreStatus =
  // Rows 3 and 4 (H4): baseline days 1-7.
  | { kind: 'baseline'; day: number; total: number }
  // While the baseline start, or after day 7 the last weekly score, is still being read (a moment after load): the
  // number shows, the status line waits, so the waiting line or a baseline day never flashes before the real line (rule
  // 8, nothing changes under the user's eyes). `afterBaseline`: the baseline week is over (or, while the start is read,
  // over by the onboarding day; RF-117), so a trend line (and maybe "See why") comes next; the card keeps room for them
  // (RF-113 follow-up).
  // `scoringUpdated`: row 6 is already known (it needs no weekly score), so "Scoring updated" and "See what changed"
  // come next instead, if a weekly score is found (Halimat, #472).
  | { kind: 'pending'; afterBaseline: boolean; scoringUpdated: boolean }
  // Row 4b (H5): day 8 or later, no earlier weekly score with a number.
  | { kind: 'waiting'; reviewDay: ReviewDay }
  // Row 6 (H6): a scoring config update changed this user's score, within 7 days.
  | { kind: 'updated' }
  // Rows 7 and 8 (H7). "See why" shows when the score went down, or in both directions when an area changed.
  // `areasChanged` (row 8) sends "See why" to What changed this week instead of Why your score moved (#424).
  | TrendStatus

// Rows 7 and 8 (H7): the change against the last weekly score. Home's score card and weekly review step 1 show it.
export type TrendStatus = { kind: 'trend'; change: number; seeWhy: boolean; areasChanged: boolean }

export type ScoreCardView =
  // Build spec 3.4: only the very first time, before any score is stored. Never a 0. Laid out like the waiting card after
  // the baseline week (`pending` with "See why" room), so it only ever shrinks, never grows (rule 8; Halimat, RF-119).
  | { kind: 'loading' }
  // H1: score consent off.
  | { kind: 'off' }
  // H1 while a "yes" waits for a new answer or an app update (RF-156): laid out as `off`.
  | { kind: 'paused' }
  // H3 (rows 2 and 2b): fewer than 6 areas measured. No number anywhere. `missing` null: no "add {missing} more"
  // (`promisedAreasFor`).
  | { kind: 'building'; measured: number; total: number; missing: number | null }
  | { kind: 'number'; score: number; measured: number; total: number; status: ScoreStatus }

export type HomeLayout = 'default' | 'large'

// Home's large-text layout (build spec 3) from the system text size: 150% and up. Weekly review step 1 uses the same rule.
export const homeLayoutFor = (fontScale: number): HomeLayout => (fontScale >= largeTextFontScale ? 'large' : 'default')

export type HomeView = {
  layout: HomeLayout
  greeting: Greeting
  // H14: the date is hidden at 150% and up.
  showDate: boolean
  // H13: one note line under the header, at every size.
  showOffline: boolean
  scoreCard: ScoreCardView
  // H8. Default text: under the score card. Large text: after the Today card.
  showReviewCard: boolean
  // H1 hides the focus card and Your areas.
  showFocusCard: boolean
  showAreas: boolean
}

export type LastWeeklyScore = {
  score: number
  // Row 8: an area was added or dropped since that week.
  areasChanged: boolean
}

// The last completed weekly score with a number, under the current scoring version (scoreTrend.ts): `pending` while it
// is read; `weekly` null when there is none (row 4b).
export type LastWeeklyScoreState = { status: 'pending' } | { status: 'ready'; weekly: LastWeeklyScore | null }

// Baseline day 1 (definitions, `baselineStartDayFor`); `pending` while the rows are read. `day` null: the score has never
// shown a number, so today is day 1.
export type BaselineStartState = { status: 'pending' } | { status: 'ready'; day: string | null }

export type BaselineStartSources = {
  // The earliest day with a daily score row, or null.
  earliestRowDay: string | null
  // The local day of the stored Health import floor ("Delete my health information"), or null before any erase.
  eraseFloorDay: string | null
  // The check-in day onboarding finished, or null.
  onboardingDay: string | null
}

const earlierOf = (first: string | null, second: string | null): string | null =>
  first === null ? second : second === null || first <= second ? first : second

const laterOf = (first: string | null, second: string | null): string | null =>
  first === null ? second : second === null || first >= second ? first : second

/**
 * Baseline day 1 (RF-113 14, Hirao's #460 review). The day the baseline restarts: the onboarding day, or after "Delete my
 * health information" the first day the writer may store again (the day after the floor's day), whichever is later. A
 * stored row from before it wins (a pulled row from before onboarding, or today's row on the erase day). Rows that are
 * missing (a reinstall or a second phone before its first pull, a day the app wasn't opened) never move the start later, so this
 * needs no network and no read again after the pull. The cost: a score that first shows a number days after onboarding
 * counts from the onboarding day, not from that day.
 */
export const baselineStartDayFor = ({ earliestRowDay, eraseFloorDay, onboardingDay }: BaselineStartSources): string | null =>
  earlierOf(earliestRowDay, laterOf(onboardingDay, eraseFloorDay === null ? null : addDays(eraseFloorDay, 1)))

export type HomeInput = {
  now: Date
  score: CheckInScoreState
  // Build spec 3.4: the last stored daily score, shown while `score` loads (RF-119). Null: none stored (the very first
  // time), or not read yet.
  storedScore?: StoredScore | null
  // Check-in day (04:00 boundary, "YYYY-MM-DD"): baseline day 1 (`baselineStartDayFor`).
  baselineStart: BaselineStartState
  // Check-in day (04:00 boundary) onboarding finished: onboarding day 1.
  onboardingDay: string | null
  lastWeeklyScore: LastWeeklyScoreState
  // Row 6: the scoring config changed this user's score by 1 or more in the last 7 days.
  scoringUpdated: boolean
  // Null: not known (loading, or it can't be read), so there is no review card and no line that names a day.
  reviewDays: ReviewDayHistory | null
  reviewSavedToday: boolean
  // The last check-in day (04:00 boundary) the user was active before this one (opened the app or checked in).
  lastActiveDay: string | null
  isOffline: boolean
  // False in a build with no backend (the take-home APK): nothing ever syncs, so "Offline · will sync" is not shown
  // (MF-01 and MF-07, Hirao).
  hasBackend: boolean
  fontScale: number
}

const millisecondsPerDay = 86_400_000

// Whole local days from `from` to `to` (both "YYYY-MM-DD"). Rounded, so a daylight saving change doesn't matter.
export const daysBetween = (from: string, to: string): number =>
  Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / millisecondsPerDay)

// Day 1 is the start day itself.
export const dayNumber = (start: string, today: string): number => daysBetween(start, today) + 1

// "Welcome back" counts check-in days (RF-53 follow-up): opens and check-ins are stored as 04:00 check-in days, so a
// 02:00 open still belongs to the day before and is measured from that day, not from midnight.
export const greetingFor = (now: Date, lastActiveDay: string | null): Greeting => {
  if (lastActiveDay !== null && daysBetween(lastActiveDay, checkInDayFor(now)) >= welcomeBackAfterDays) return 'welcomeBack'
  const hour = now.getHours()
  if (hour >= greetingHours.morningFrom && hour < greetingHours.afternoonFrom) return 'morning'
  if (hour >= greetingHours.afternoonFrom && hour < greetingHours.eveningFrom) return 'afternoon'
  return 'evening'
}

// While the baseline start is read (on a cold start it is read with the last weekly score, so this is the wait the user
// sees), the onboarding day says whether the baseline week is over: then the card keeps room for what comes after it
// (RF-117). An erase in the last 7 days moves the start later, and then the card shrinks (Halimat: shrinking beats
// growing). Known gap: someone who onboarded again (a reinstall) with older score rows counts from those rows, so on a
// fall their card can still grow for a moment. Accepted in the #476 review: Halimat chose it over keeping room on every
// launch in week 1.
const isLikelyAfterBaseline = (input: HomeInput): boolean =>
  input.onboardingDay !== null && dayNumber(input.onboardingDay, checkInDayFor(input.now)) > baselineDays

// "Day N" counts check-in days (RF-53 follow-up): at 02:00 it is still the day before.
// While the baseline start is read the line waits too, so the day count never changes under the user's eyes.
const statusFor = (score: number, input: HomeInput): ScoreStatus => {
  const { baselineStart, lastWeeklyScore } = input
  if (baselineStart.status === 'pending') {
    const afterBaseline = isLikelyAfterBaseline(input)
    return { kind: 'pending', afterBaseline, scoringUpdated: afterBaseline && input.scoringUpdated }
  }
  const baselineDay = baselineStart.day === null ? 1 : dayNumber(baselineStart.day, checkInDayFor(input.now))
  if (baselineDay <= baselineDays) return { kind: 'baseline', day: Math.max(1, baselineDay), total: baselineDays }
  if (lastWeeklyScore.status === 'pending') return { kind: 'pending', afterBaseline: true, scoringUpdated: input.scoringUpdated }
  if (lastWeeklyScore.weekly === null) {
    if (input.reviewDays === null) return { kind: 'pending', afterBaseline: true, scoringUpdated: input.scoringUpdated }
    return { kind: 'waiting', reviewDay: nextReviewWeekday(input.reviewDays, checkInDayFor(input.now)) }
  }
  if (input.scoringUpdated) return { kind: 'updated' }
  return trendStatusFor(score, lastWeeklyScore.weekly)
}

// Rows 7 and 8: "See why" on a fall, or in both directions when an area was added or paused (row 8 wins).
export const trendStatusFor = (score: number, lastWeeklyScore: LastWeeklyScore): TrendStatus => {
  const change = score - lastWeeklyScore.score
  const { areasChanged } = lastWeeklyScore
  return { kind: 'trend', change, seeWhy: areasChanged || change < 0, areasChanged }
}

export const scoreCardFor = (result: ScoreResult, input: HomeInput): ScoreCardView => {
  const counts = { measured: result.measuredCount, total: result.totalPillars }
  if (result.score === null) return { kind: 'building', ...counts, missing: promisedAreasFor(result) }
  return { kind: 'number', score: result.score, ...counts, status: statusFor(result.score, input) }
}

// While today's score is calculated: the last stored score with its line waiting (build spec 3.4: "Home opens with the last
// stored score at once ... and replaces it in place"), else the loading card.
const loadingCardFor = (input: HomeInput): ScoreCardView => {
  const stored = input.storedScore ?? null
  if (stored === null) return { kind: 'loading' }
  return { kind: 'number', score: stored.score, measured: stored.measured, total: stored.total, status: statusFor(stored.score, input) }
}

// H8, open point 1 and K1 (30 Nov): from onboarding day 3, until the review is saved ("Save my week"). The review
// day is a check-in day (RF-53 follow-up), the same day the weekly review screen saves under: 02:00 on Monday is
// still Sunday.
export const isReviewDayFor = (now: Date, input: Pick<HomeInput, 'onboardingDay' | 'reviewDays' | 'reviewSavedToday'>): boolean => {
  if (input.onboardingDay === null || input.reviewSavedToday || input.reviewDays === null) return false
  const today = checkInDayFor(now)
  if (dayNumber(input.onboardingDay, today) < firstReviewOnboardingDay) return false
  return isReviewDay(input.reviewDays, today)
}

export const homeViewFor = (input: HomeInput): HomeView => {
  const layout = homeLayoutFor(input.fontScale)
  const base = {
    layout,
    greeting: greetingFor(input.now, input.lastActiveDay),
    showDate: layout === 'default',
    showOffline: input.isOffline && input.hasBackend,
  }

  // H1 beats every row of the decision table and owns the review, focus and area slots.
  if (input.score.status === 'noConsent') {
    return { ...base, scoreCard: { kind: input.score.isPaused ? 'paused' : 'off' }, showReviewCard: false, showFocusCard: false, showAreas: false }
  }

  return {
    ...base,
    scoreCard: input.score.status === 'ready' ? scoreCardFor(input.score.result, input) : loadingCardFor(input),
    showReviewCard: isReviewDayFor(input.now, input),
    showFocusCard: true,
    showAreas: true,
  }
}
