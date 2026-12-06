import { checkInDayFor } from '@tothe100/core-scoring'
import { dateKey } from '../checkInAnswers'
import type { ReviewDay } from '../onboardingAnswers'
import { canCalculateScore } from '../onboardingFlow'
import {
  isFirstReview,
  isReviewDayKey,
  isReviewEligible,
  latestReviewDayOnOrBefore,
  reviewWeekFor,
  skippedWeekFor,
  type ReviewWeek,
} from '../weeklyReview'
import { useOnboarding } from './useOnboarding'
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
  onboardingDay: string | null
  reviewDay: ReviewDay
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
  const { answers, completedAt, healthConsent, services } = useOnboarding()
  const weekly = useOptionalWeeklyReview()
  const today = checkInDayFor(services.now())
  const onboardingDay = completedAt ? dateKey(new Date(completedAt)) : null
  const reviewDay = answers.rhythm.reviewDay
  const hasConsent = canCalculateScore(healthConsent)
  const base = { today, onboardingDay, reviewDay, hasConsent }
  if (!hasConsent || !onboardingDay || !weekly || weekly.status !== 'ready') return { ...base, review: null, editable: null, skipped: null }

  const { weeks, state } = weekly.data
  const isCompleted = (week: ReviewWeek) => !!weeks.find((record) => record.weekStart === week.weekStart)?.completedAt
  const isToday = isReviewDayKey(today, reviewDay) && isReviewEligible(today, onboardingDay)
  const thisWeek = reviewWeekFor(today)
  const review = isToday
    ? {
        week: thisWeek,
        isFirst: isFirstReview(today, onboardingDay, reviewDay),
        completed: isCompleted(thisWeek),
        started: state.reached?.weekStart === thisWeek.weekStart,
      }
    : null
  const lastWeek = reviewWeekFor(latestReviewDayOnOrBefore(today, reviewDay))
  const editable = isCompleted(lastWeek) ? lastWeek : null
  const skipped = isToday ? null : skippedWeekFor({ today, reviewDay, onboardingDay, weeks })
  return { ...base, review, editable, skipped }
}
