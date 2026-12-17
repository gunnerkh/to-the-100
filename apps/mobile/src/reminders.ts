import type { ReminderSettings, ReminderState } from '@tothe100/platform-notifications'
import { addDays, dateKey } from './checkInAnswers'
import type { RhythmAnswers } from './onboardingAnswers'
import { onboardingCheckInDay } from './onboardingCheckIn'

/** What the app knows that decides which reminders wait on the phone (stories NT1, NT2; weekly review 14). */
export type ReminderInputs = {
  now: Date
  /** Onboarding finished at; null before. Nothing is scheduled before onboarding is done (NT1). */
  onboardingCompletedAt: string | null
  rhythm: Pick<RhythmAnswers, 'checkInTime' | 'reviewDay'>
  /** The score consent (H1). Off: no weekly review, so no review reminder. */
  hasScoreConsent: boolean
  /** The current check-in day (04:00 to 03:59) and whether its check-in is done, as on Home's Today card. */
  checkInDay: string
  isCheckInDone: boolean
  /** `week_start` of every review week with a saved review ("Save my week"). */
  savedReviewWeekStarts: readonly string[]
}

const pad = (value: number) => String(value).padStart(2, '0')

const localTimeOf = (date: Date): string => `${pad(date.getHours())}:${pad(date.getMinutes())}`

// A review week runs review day - 6 to review day (weekly review 2), so its review day is week_start + 6.
const reviewDayOfWeek = (weekStart: string): string => addDays(weekStart, 6)

/**
 * The review day in effect. Today that is the one saved on onboarding screen 9, the same value Home's review card and
 * the review itself use (useReviewToday). When Me → Notifications can change it, the 4-day rule (weekly review 2,
 * `reviewDayChangeMinDays`) decides here when a new day takes over, so the reminder never runs ahead of the review.
 */
export const reviewDayInEffect = (rhythm: Pick<RhythmAnswers, 'reviewDay'>): RhythmAnswers['reviewDay'] => rhythm.reviewDay

export const reminderSettingsFor = ({ onboardingCompletedAt, rhythm, hasScoreConsent }: ReminderInputs): ReminderSettings => {
  if (onboardingCompletedAt === null) return { checkIn: null, weeklyReview: null }
  return {
    checkIn: { time: rhythm.checkInTime },
    weeklyReview: hasScoreConsent ? { weekday: reviewDayInEffect(rhythm) } : null,
  }
}

export const reminderStateFor = ({ now, onboardingCompletedAt, checkInDay, isCheckInDone, savedReviewWeekStarts }: ReminderInputs): ReminderState => ({
  today: dateKey(now),
  now: localTimeOf(now),
  checkInDoneDays: isCheckInDone ? [checkInDay] : [],
  reviewDoneDays: savedReviewWeekStarts.map(reviewDayOfWeek),
  // The check-in day onboarding finished (04:00 boundary), as Home's review card counts it (RF-53 follow-up).
  onboardingDay: onboardingCompletedAt === null ? null : onboardingCheckInDay({ completedAt: onboardingCompletedAt, now }),
})

/**
 * What decides the waiting reminders, without the clock's minutes: the effect that syncs reruns when this changes
 * (a check-in done, a review saved, a setting or consent changed, a new day, the app language or the time zone), not
 * every minute. A new language reschedules every reminder in it (NT4).
 */
export const reminderSyncKey = (inputs: ReminderInputs, context: { language: string; timeZone: string }): string => {
  const { today, checkInDoneDays, reviewDoneDays, onboardingDay } = reminderStateFor(inputs)
  return JSON.stringify([reminderSettingsFor(inputs), today, checkInDoneDays, reviewDoneDays, onboardingDay, context.language, context.timeZone])
}
