import { addDays, dateOf } from './checkInAnswers'
import { firstReviewOnboardingDay, reviewDayOptions } from './consts'
import type { ReviewDay } from './onboardingAnswers'

/** From `fromDay` (check-in day, `YYYY-MM-DD`) on, the weekly review is on `day`. */
export type ReviewDayEntry = { fromDay: string; day: ReviewDay }

/** Every review day the person has had, oldest first, never empty. Days before the first entry use that one. */
export type ReviewDayHistory = readonly ReviewDayEntry[]

/**
 * The one place everything gets the review day from (RF-201): the review, Home, Progress, the check-in, the focus week,
 * the reminders and Me → Notifications. Until `status` is `ready`, `history` is only the day from setup: nothing is
 * planned, stored or said from it, because the person may have changed the day.
 */
export type ReviewDays = {
  status: 'loading' | 'error' | 'ready'
  history: ReviewDayHistory
  /** Stores the entry (see `withReviewDay`). Resolves false when it could not be saved. Null: the day can't be changed. */
  change: ((entry: ReviewDayEntry) => Promise<boolean>) | null
  /** "Try again": reads the history again after a failed read; otherwise it does nothing. */
  retry: () => void
}

/** What RF-210 R3 gives the app for `review_days`. */
export type ReviewDaysStore = {
  /**
   * The live rows, oldest first. The first one is the day from setup, so a change never moves the weeks before it. Empty
   * while nothing is stored: then the day from setup counts.
   */
  load: () => Promise<ReviewDayHistory>
  /** In one transaction: saves the entry and deletes the ones that start later, as `withReviewDay` does. */
  change: (entry: ReviewDayEntry) => Promise<void>
  /** After setup stored a change itself, in its own transaction: asks sync for a pass, as `change` does. */
  onSaved?: () => void
  onExternalChange?: (listener: () => void) => () => void
}

/** Weekly review 2: a new day applies from the first one at least this many days after the last review day. */
export const reviewDayChangeMinDays = 4

/** A change starts at most 9 days ahead; a row further away comes from a phone with a wrong date and is left out. */
export const reviewDayMaxDaysAhead = 14

const firstDay = '2000-01-01'

/** 0 is Sunday, as `Date.getDay()`. */
export const reviewWeekdayNumber = (reviewDay: ReviewDay): number => reviewDayOptions.find((option) => option.value === reviewDay)?.weekday ?? 0

const isWeekday = (date: string, day: ReviewDay): boolean => dateOf(date).getDay() === reviewWeekdayNumber(day)

const firstWeekdayFrom = (date: string, day: ReviewDay): string => addDays(date, (reviewWeekdayNumber(day) - dateOf(date).getDay() + 7) % 7)

export const historyFromSetup = (day: ReviewDay): ReviewDayHistory => [{ fromDay: firstDay, day }]

/** The stored history without the entries too far ahead; the day from setup when nothing is left. */
export const usableHistory = (stored: ReviewDayHistory, today: string, setupDay: ReviewDay): ReviewDayHistory => {
  const lastFromDay = addDays(today, reviewDayMaxDaysAhead)
  const usable = stored.filter(({ fromDay }) => fromDay <= lastFromDay)
  return usable.length > 0 ? usable : historyFromSetup(setupDay)
}

export const reviewDayOn = (history: ReviewDayHistory, date: string): ReviewDay => {
  const entry = history.filter(({ fromDay }) => fromDay <= date).at(-1) ?? history[0]
  if (!entry) throw new RangeError('A review day history is never empty')
  return entry.day
}

export const isReviewDay = (history: ReviewDayHistory, date: string): boolean => isWeekday(date, reviewDayOn(history, date))

const findReviewDay = (history: ReviewDayHistory, date: string, step: 1 | -1): string => {
  // One entry never goes 7 days without a review day, so this many days hold one, also when two phones' changes met.
  const searchDays = 7 * (history.length + 1)
  for (let away = 0; away <= searchDays; away += 1) {
    const day = addDays(date, away * step)
    if (isReviewDay(history, day)) return day
  }
  throw new RangeError(`No review day within ${searchDays} days of ${date}`)
}

/** The first review day on or after `date`. */
export const nextReviewDay = (history: ReviewDayHistory, date: string): string => findReviewDay(history, date, 1)

/** The latest review day on or before `date`. */
export const lastReviewDay = (history: ReviewDayHistory, date: string): string => findReviewDay(history, date, -1)

/** The weekday of the first review on or after `date`, for "See you next Sunday." and the like. */
export const nextReviewWeekday = (history: ReviewDayHistory, date: string): ReviewDay => reviewDayOn(history, nextReviewDay(history, date))

/**
 * The entry for a day chosen today (weekly review 2). It counts from 4 days after the last review day, so the weeks up to
 * that one stay as they were (RF-201). When the first new review day from there has already passed, the coming review
 * stays on the old day and the new day counts from 4 days after it: a change never makes a review disappear.
 */
export const reviewDayEntryFor = (history: ReviewDayHistory, today: string, day: ReviewDay): ReviewDayEntry => {
  const fromDay = addDays(lastReviewDay(history, today), reviewDayChangeMinDays)
  if (firstWeekdayFrom(fromDay, day) >= today) return { fromDay, day }
  return { fromDay: addDays(nextReviewDay(history, today), reviewDayChangeMinDays), day }
}

/** The history with a new entry: it replaces the ones that start on the same day or later. */
export const withReviewDay = (history: ReviewDayHistory, entry: ReviewDayEntry): ReviewDayHistory => [
  ...history.filter(({ fromDay }) => fromDay < entry.fromDay),
  entry,
]

/** The day the person chose last: the ticked one, also before it takes effect. */
export const chosenReviewDay = (history: ReviewDayHistory): ReviewDay => reviewDayOn(history, '9999-12-31')

/**
 * The date in "Your next review is on {date}." until that date: the coming review, when a change leaves it on the old day
 * or makes it later than a week after the last one. Null otherwise, and when that day has no review because it is
 * onboarding day 1 or 2.
 */
export const delayedReviewDay = (history: ReviewDayHistory, today: string, onboardingDay: string | null = null): string | null => {
  const latest = history.at(-1)
  if (!latest || history.length < 2) return null
  const firstWithReview = onboardingDay === null ? firstDay : addDays(onboardingDay, firstReviewOnboardingDay - 1)
  const lastOnOldDay = lastReviewDay(history, addDays(latest.fromDay, -1))
  const next = nextReviewDay(history, latest.fromDay)
  const named = today < lastOnOldDay ? lastOnOldDay : today < next && next > addDays(lastOnOldDay, 7) ? next : null
  return named !== null && named >= firstWithReview ? named : null
}
