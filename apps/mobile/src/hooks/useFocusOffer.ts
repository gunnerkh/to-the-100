import { useMemo } from 'react'
import { hasRecentStepsFor, needsAlcoholCautionFor } from '../focusDays'
import type { IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'

/**
 * Which focus ideas this person is offered (focus-detail 10.3 and 10.4, Dr. Fatima 5.4): wheelchair, the smoking-at-home
 * answer, a recent Health step total, and the alcohol caution from the last 7 check-in days.
 */
export const useFocusOffer = (): IdeaOffer => {
  const { answers } = useOnboarding()
  const { health, answersFor, checkInDay } = useCheckIn()
  const wheelchair = answers.profile.wheelchair === true
  const smokeAtHome = answers.tobacco.smokeAtHome
  const hasRecentSteps = hasRecentStepsFor(health, checkInDay)
  const alcoholCaution = needsAlcoholCautionFor(answersFor, checkInDay)
  return useMemo(() => ({ wheelchair, smokeAtHome, hasRecentSteps, alcoholCaution }), [wheelchair, smokeAtHome, hasRecentSteps, alcoholCaution])
}
