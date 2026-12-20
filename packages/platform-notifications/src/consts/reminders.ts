import { currentScoringConfig } from '@tothe100/core-scoring'

export const reminderKinds = ['checkIn', 'weeklyReview'] as const

// Neutral text only (notifications.md, "Neutral lock-screen text by default"). The English text in notifications.md
// ("Your 20-second check-in is ready", "Your week is ready to look back on") goes into core-i18n through the usual
// copy, sign-off and translation steps.
export const reminderBodyKeys = {
  checkIn: 'notifications.checkIn.body',
  weeklyReview: 'notifications.weeklyReview.body',
} as const

// Weekly review "Review day": Saturday, Sunday or Monday. Same values as the app's `ReviewDay`.
export const reviewWeekdays = ['sat', 'sun', 'mon'] as const

// JavaScript day numbers (Sunday 0).
export const reviewWeekdayNumbers = { sat: 6, sun: 0, mon: 1 } as const

// notifications.md: "Review day, 18:00 or user's time".
export const defaultWeeklyReviewTime = '18:00'

// notifications.md: nothing between 21:30 and 08:00 local time, except a check-in reminder the user set there.
export const quietHours = { start: '21:30', end: '08:00' } as const

// When a check-in day starts, read from the scoring config `checkIn.dayStartsAt` (04:00; the day runs to 03:59 the
// next morning). Never a copy of its own (scoring spec 5, RF-26).
const { hour, minute } = currentScoringConfig.checkIn.dayStartsAt
export const defaultDayStartsAt = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

// Weekly review: the first review is on onboarding day 3 or later (no reminder on day 1 or 2).
export const firstReviewOnboardingDay = 3

// Days planned ahead, today included. Two weeks keeps the reminders going if the app is not opened for a while and
// stays far below the iOS limit of 64 waiting notifications (14 check-ins plus at most 2 reviews).
export const reminderHorizonDays = 14
