import { addDays } from './checkInAnswers'
import type { ReviewDay } from './onboardingAnswers'
import { isReviewDayKey } from './weeklyReview'

/** From `fromDay` (check-in day, `YYYY-MM-DD`) on, the weekly review is on `day`. */
export type ReviewDayEntry = { fromDay: string; day: ReviewDay }

/** Every review day the person has had, oldest first, never empty. Days before the first entry use that one. */
export type ReviewDayHistory = readonly ReviewDayEntry[]

/**
 * The one place the reminders and Me → Notifications get the review day from. RF-210 R3 stores the history
 * (`review_days`) and gives `change`; until then there is only the day chosen in setup, and `change` is null.
 */
export type ReviewDays = {
  history: ReviewDayHistory
  /** Stores the entry (see `withReviewDay`). Resolves false when it could not be saved. */
  change: ((entry: ReviewDayEntry) => Promise<boolean>) | null
}

/** Weekly review 2: a new day applies from the first one at least this many days after the last review day. */
export const reviewDayChangeMinDays = 4

const firstDay = '2000-01-01'

export const historyFromSetup = (day: ReviewDay): ReviewDayHistory => [{ fromDay: firstDay, day }]

export const reviewDayOn = (history: ReviewDayHistory, date: string): ReviewDay => {
  const entry = history.filter(({ fromDay }) => fromDay <= date).at(-1) ?? history[0]
  if (!entry) throw new RangeError('A review day history is never empty')
  return entry.day
}

const isReviewDay = (history: ReviewDayHistory, date: string): boolean => isReviewDayKey(date, reviewDayOn(history, date))

// Between two review days there are at most 10 days (7, and up to 3 more after a change).
const searchDays = 14

const findReviewDay = (history: ReviewDayHistory, date: string, step: 1 | -1): string => {
  for (let away = 0; away <= searchDays; away += 1) {
    const day = addDays(date, away * step)
    if (isReviewDay(history, day)) return day
  }
  throw new RangeError(`No review day within ${searchDays} days of ${date}`)
}

export const nextReviewDay = (history: ReviewDayHistory, date: string): string => findReviewDay(history, date, 1)

export const lastReviewDay = (history: ReviewDayHistory, date: string): string => findReviewDay(history, date, -1)

/** The entry for a day chosen today. Weeks up to the last review day stay as they were (RF-201). */
export const reviewDayEntryFor = (history: ReviewDayHistory, today: string, day: ReviewDay): ReviewDayEntry => ({
  fromDay: addDays(lastReviewDay(history, today), reviewDayChangeMinDays),
  day,
})

/** The history with a new entry: it replaces the ones that start on the same day or later. */
export const withReviewDay = (history: ReviewDayHistory, entry: ReviewDayEntry): ReviewDayHistory => [
  ...history.filter(({ fromDay }) => fromDay < entry.fromDay),
  entry,
]

/** The day the person chose last: the ticked one, also before it takes effect. */
export const chosenReviewDay = (history: ReviewDayHistory): ReviewDay => reviewDayOn(history, '9999-12-31')

/**
 * The next review, when a change makes it later than a week after the last one: "Your next review is on {date}." until
 * that date. Null otherwise.
 */
export const delayedReviewDay = (history: ReviewDayHistory, today: string): string | null => {
  const latest = history.at(-1)
  if (!latest || history.length < 2) return null
  const next = nextReviewDay(history, latest.fromDay)
  const previous = lastReviewDay(history, addDays(latest.fromDay, -1))
  return today < next && next > addDays(previous, 7) ? next : null
}
