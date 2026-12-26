import { checkInDayFor, currentScoringConfig, type ScoringConfig } from '@tothe100/core-scoring'

import {
  defaultDayStartsAt,
  defaultWeeklyReviewTime,
  firstReviewOnboardingDay,
  quietHours,
  reminderBodyKeys,
  reminderHorizonDays,
  reminderKinds,
  reviewWeekdayNumbers,
} from './consts/reminders'
import { addDays, assertLocalDay, assertLocalTime, dayNumber, isBefore, reminderDate, weekdayOf } from './localTime'
import type { LocalDay, LocalTime, ReminderKind, ReminderPlanOptions, ReminderRequest, ReminderSettings, ReminderState } from './types'

/** The stable id of a reminder: one per kind and local day. */
export const reminderId = (kind: ReminderKind, day: LocalDay): string => `${kind}:${day}`

/** Whether a time is inside quiet hours (21:30 to 08:00, notifications.md). */
export const isInQuietHours = (time: LocalTime): boolean => !isBefore(time, quietHours.start) || isBefore(time, quietHours.end)

/**
 * A reminder that would fall in quiet hours moves to 08:00 **on the same day**. For the weekly review that keeps it on
 * the review day and inside its window (04:00 on the review day to 03:59 the next day); 08:00 the next day would be
 * outside it. Not used for the check-in reminder: a check-in time the user set in quiet hours stays (notifications.md).
 */
export const outsideQuietHours = (time: LocalTime): LocalTime => (isInQuietHours(time) ? quietHours.end : time)

// The scoring config with the plan's `dayStartsAt` (04:00 unless the caller passes another), so the 04:00 rule itself
// stays in core-scoring's `checkInDayFor` (RF-95).
const configStartingAt = (dayStartsAt: LocalTime): ScoringConfig => {
  const [hour, minute] = dayStartsAt.split(':').map(Number) as [number, number]
  return { ...currentScoringConfig, checkIn: { ...currentScoringConfig.checkIn, dayStartsAt: { hour, minute } } }
}

const request = (kind: ReminderKind, day: LocalDay, time: LocalTime): ReminderRequest => ({
  id: reminderId(kind, day),
  kind,
  day,
  time,
  bodyKey: reminderBodyKeys[kind],
})

const horizonOf = (today: LocalDay, options: ReminderPlanOptions): LocalDay[] => {
  const horizonDays = options.horizonDays ?? reminderHorizonDays
  if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 28) {
    throw new RangeError(`Reminder horizon must be 1 to 28 days, got ${horizonDays}.`)
  }
  return Array.from({ length: horizonDays }, (_, index) => addDays(today, index))
}

const isFuture = (day: LocalDay, time: LocalTime, state: ReminderState): boolean => day !== state.today || isBefore(state.now, time)

// NT1: nothing is sent before onboarding is finished. The check-in time is set on onboarding screen 9, before then, so
// the package holds it back itself (Malik, 4 Dec 2026) and the app can't get it wrong.
const checkInReminders = (settings: ReminderSettings, state: ReminderState, days: readonly LocalDay[], dayStartsAt: LocalTime) => {
  if (settings.checkIn === null || state.onboardingDay === null) return []
  const time = assertLocalTime(settings.checkIn.time)
  const done = new Set(state.checkInDoneDays)
  const config = configStartingAt(dayStartsAt)
  // The check-in day of the moment the reminder fires (`reminderDate`, the adapter's trigger date).
  return days
    .filter((day) => isFuture(day, time, state) && !done.has(checkInDayFor(reminderDate({ day, time }), config)))
    .map((day) => request('checkIn', day, time))
}

const isReviewEligible = (day: LocalDay, onboardingDay: LocalDay | null): boolean =>
  onboardingDay !== null && dayNumber(onboardingDay, day) >= firstReviewOnboardingDay

const weeklyReviewReminders = (settings: ReminderSettings, state: ReminderState, days: readonly LocalDay[]) => {
  if (settings.weeklyReview === null) return []
  const { weekday, time = defaultWeeklyReviewTime, changed } = settings.weeklyReview
  if (changed) assertLocalDay(changed.from)
  const weekdayFor = (day: LocalDay) => (changed && day < changed.from ? changed.before : weekday)
  const at = outsideQuietHours(assertLocalTime(time))
  const done = new Set(state.reviewDoneDays)
  return days
    .filter((day) => weekdayOf(day) === reviewWeekdayNumbers[weekdayFor(day)])
    .filter((day) => isFuture(day, at, state) && !done.has(day) && isReviewEligible(day, state.onboardingDay))
    .map((day) => request('weeklyReview', day, at))
}

/**
 * The user-set reminders to have waiting from today on, oldest first. Pure: the app passes the settings, today, now
 * and what is done, and gets the list back. Leaves out everything before onboarding is done (`onboardingDay` null), a
 * check-in day already done, a saved review, a review on onboarding day 1 or 2, and anything at or before now today.
 */
export const planReminders = (
  settings: ReminderSettings,
  state: ReminderState,
  options: ReminderPlanOptions = {},
): ReminderRequest[] => {
  assertLocalDay(state.today)
  assertLocalTime(state.now)
  if (state.onboardingDay !== null) assertLocalDay(state.onboardingDay)
  const dayStartsAt = assertLocalTime(options.dayStartsAt ?? defaultDayStartsAt)
  const days = horizonOf(state.today, options)
  return [...checkInReminders(settings, state, days, dayStartsAt), ...weeklyReviewReminders(settings, state, days)].sort(
    (a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time),
  )
}

/** Every id the plan could use over the horizon: the ones to cancel when they are not in the plan. */
export const reminderIdsInHorizon = (today: LocalDay, options: ReminderPlanOptions = {}): string[] =>
  horizonOf(assertLocalDay(today), options).flatMap((day) => reminderKinds.map((kind) => reminderId(kind, day)))

/** Local days a time-zone change can move the calendar day by: UTC-12 to UTC+14 is 26 hours. */
const maxTimeZoneDayShift = 2

/**
 * The ids `syncReminders` cancels when they are not planned. An earlier sync planned from its own "today", so the
 * window covers any plan made before the local day moved:
 * - forward to one more horizon after this one: after the day goes back (flying west, the clock set back) by up to the
 *   horizon, the old plan's last days lie past the new horizon's end (Malik, 4 Dec 2026: `checkIn:2026-12-18` left
 *   waiting after Tokyo to New York);
 * - back two days: after flying east, yesterday's reminder can still be waiting at a time that is later than now.
 * Cancelling an id that is not waiting is not an error.
 */
export const reminderIdsToCancel = (today: LocalDay, options: ReminderPlanOptions = {}): string[] => {
  const horizonDays = horizonOf(assertLocalDay(today), options).length
  const days = Array.from({ length: maxTimeZoneDayShift + 2 * horizonDays }, (_, index) => addDays(today, index - maxTimeZoneDayShift))
  return days.flatMap((day) => reminderKinds.map((kind) => reminderId(kind, day)))
}
