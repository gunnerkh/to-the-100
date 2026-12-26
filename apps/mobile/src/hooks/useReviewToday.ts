import { checkInDayFor } from '@tothe100/core-scoring'
import { onboardingCheckInDay } from '../onboardingCheckIn'
import { canCalculateScore } from '../onboardingFlow'
import { isReviewDay, lastReviewDay } from '../reviewDays'
import {
  isFirstReview,
  isReviewEligible,
  reviewWeekFor,
  skippedWeekFor,
  type ReviewWeek,
} from '../weeklyReview'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type ThisWeeksReview = {
  week: ReviewWeek
  isFirst: boolean
  // "Save my week" was tapped (weekly_answers.completed_at).
  completed: boolean
  // Opened but not saved (K1: Home reads "Finish your weekly review").
  started: boolean
}

export type ReviewToday = {
  // Today's check-in day (the day starts at 04:00).
  today: string
  // The check-in day onboarding finished (04:00 boundary).
  onboardingDay: string | null
  // Section 14: with score consent off there is no review anywhere.
  hasConsent: boolean
  // Today is an eligible review day (from onboarding day 3): this week's review.
  review: ThisWeeksReview | null
  // The latest saved week, open for "Change answers" until the next review window starts (section 11).
  editable: ReviewWeek | null
  // The latest review week whose review wasn't saved, for the 6 days after it (section 12).
  skipped: ReviewWeek | null
}

// When the weekly review runs, and what Home, Progress and the check-in offer for it (sections 2, 11, 12, 14).
export const useReviewToday = (): ReviewToday => {
  const { completedAt, healthConsent, services } = useOnboarding()
  const { history } = useReviewDays()
  // Not ready before the review days are.
  const weekly = useOptionalWeeklyReview()
  const now = services.now()
  const today = checkInDayFor(now)
  // A check-in day like `today`, the same day Home's review card counts from (RF-53 follow-up).
  const onboardingDay = completedAt ? onboardingCheckInDay({ completedAt, now }) : null
  const hasConsent = canCalculateScore(healthConsent)
  const base = { today, onboardingDay, hasConsent }
  if (!hasConsent || !onboardingDay || !weekly || weekly.status !== 'ready') return { ...base, review: null, editable: null, skipped: null }

  const { weeks, state } = weekly.data
  const isCompleted = (week: ReviewWeek) => !!weeks.find((record) => record.weekStart === week.weekStart)?.completedAt
  const isToday = isReviewDay(history, today) && isReviewEligible(today, onboardingDay)
  const thisWeek = reviewWeekFor(today)
  const review = isToday
    ? {
        week: thisWeek,
        isFirst: isFirstReview(today, onboardingDay, history),
        completed: isCompleted(thisWeek),
        started: state.reached?.weekStart === thisWeek.weekStart,
      }
    : null
  const lastWeek = reviewWeekFor(lastReviewDay(history, today))
  const editable = isCompleted(lastWeek) ? lastWeek : null
  const skipped = isToday ? null : skippedWeekFor({ today, history, onboardingDay, weeks })
  return { ...base, review, editable, skipped }
}
