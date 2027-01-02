import type { FocusDay } from '@tothe100/core-scoring'
import type { FocusRecord } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { isReviewDay, type ReviewDayHistory } from './reviewDays'
import { canCarryFocusForward, heldBackOneOffsFor, isOneOffIdea, lastFocusDayFor, runningFocusRows, type IdeaOffer } from './weeklyReview'

// After one skipped weekly review the focus starts again by itself, once (weekly review 12, architecture 5.3.6, RF-295).
// The new week is worked out from the saved focus and never stored, so a saved focus always wins and two phones agree.
// Its counted days are stored with its start as `week_start`, as for any focus.

type FocusAndReviews = Parameters<typeof runningFocusRows>[0]

/** What decides whether a focus may start again: the rules of "Keep" that don't depend on the last days. */
export type CarryOffer = Pick<IdeaOffer, 'wheelchair' | 'smokeAtHome' | 'drinksAlcohol' | 'lowBmi' | 'tobaccoStatus'> & {
  hasActiveQuitPlan: boolean
  /** The counted days of the latest focus weeks. Null when they can't be read: a one-off may be done already. */
  days: readonly Pick<FocusDay, 'weekStart' | 'action'>[] | null
}

/** The week after the last day of a saved focus. */
const weekStartAfter = (row: FocusRecord, rows: readonly FocusRecord[], history: ReviewDayHistory): string => addDays(lastFocusDayFor(row, rows, history), 1)

const latestStartedOn = (rows: readonly FocusRecord[], day: string): FocusRecord | null =>
  rows.filter((row) => row.weekStart <= day).sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ?? null

/**
 * The focus that would start again and count on `day`, whether it may or not. Null unless the latest saved focus ran up to
 * the review day before, no saved review ended it, and the next review day isn't over.
 */
export const carryCandidateOn = (data: FocusAndReviews, day: string, history: ReviewDayHistory): FocusRecord | null => {
  const running = runningFocusRows(data, day)
  const latest = latestStartedOn(running, day)
  if (!latest) return null
  const weekStart = weekStartAfter(latest, running, history)
  if (day < weekStart || !isReviewDay(history, addDays(weekStart, -1))) return null
  const carried = { ...latest, id: '', weekStart, countsFrom: null, progressDays: 0, dismissedPillars: [] }
  return day <= lastFocusDayFor(carried, running, history) ? carried : null
}

/**
 * Whether it may start again without the person: as "Keep" would be offered, with two differences (Dr. Fatima and Kataoka,
 * 1 Jan 2027). "An alcohol-free day" never does, and the steps idea doesn't wait for recent steps. A one-off done inside the
 * new week stays, as done.
 */
const mayStartAgain = (row: FocusRecord, saved: readonly FocusRecord[], { days, hasActiveQuitPlan, ...person }: CarryOffer): boolean => {
  if (days === null && isOneOffIdea(row.action)) return false
  const daysBefore = (days ?? []).filter(({ weekStart }) => weekStart !== row.weekStart)
  const heldBackIdeas = heldBackOneOffsFor(saved, daysBefore, row.weekStart)
  return canCarryFocusForward(row, hasActiveQuitPlan, { ...person, hasRecentSteps: true, canOfferAlcoholFreeDay: false, heldBackIdeas })
}

/**
 * The focus rows every screen uses on `day`: the one that counts that day, saved or started again, and those saved for
 * later. One that is over isn't in it. `offer` null: nothing starts again (no valid health agreement, or not known yet).
 */
export const focusRowsOn = (data: FocusAndReviews, day: string, history: ReviewDayHistory, offer: CarryOffer | null): FocusRecord[] => {
  const running = runningFocusRows(data, day)
  const later = running.filter((row) => row.weekStart > day)
  const latest = latestStartedOn(running, day)
  if (latest && day < weekStartAfter(latest, running, history)) return [latest, ...later]
  const carried = carryCandidateOn(data, day, history)
  return carried && offer && mayStartAgain(carried, data.focus, offer) ? [carried, ...later] : later
}

/** The weeks to read counted days for: the latest `count` saved ones, and the week each of them can start again in. */
export const recentFocusWeekStarts = (rows: readonly FocusRecord[], history: ReviewDayHistory, count: number): string[] => {
  const latest = [...rows].sort((a, b) => b.weekStart.localeCompare(a.weekStart)).slice(0, count)
  return [...new Set(latest.flatMap((row) => [weekStartAfter(row, rows, history), row.weekStart]))].sort((a, b) => b.localeCompare(a))
}
