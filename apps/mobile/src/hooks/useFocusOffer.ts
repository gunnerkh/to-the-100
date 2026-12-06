import { useMemo } from 'react'
import { isLowBmiForIdeas } from '../areaDetail'
import { bodyMassIndex } from '../firstScore'
import { hasRecentStepsFor, needsAlcoholCautionFor } from '../focusDays'
import type { IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'

/**
 * Which focus ideas this person is offered (focus-detail 10.3 and 10.4, Dr. Fatima 5.4, compliance 6.3 and F3):
 * wheelchair, the smoking-at-home answer, a recent Health step total, the alcohol caution from the last 7 check-in days,
 * and a low BMI. BMI and age are the ones the score uses (the latest weekly weight included), as on area detail; before
 * the score is ready, the onboarding height and weight.
 */
export const useFocusOffer = (): IdeaOffer => {
  const { answers, services } = useOnboarding()
  const { health, answersFor, checkInDay, score } = useCheckIn()
  const wheelchair = answers.profile.wheelchair === true
  const smokeAtHome = answers.tobacco.smokeAtHome
  const hasRecentSteps = hasRecentStepsFor(health, checkInDay)
  const alcoholCaution = needsAlcoholCautionFor(answersFor, checkInDay)
  const scored = score.status === 'ready' ? score.input : undefined
  const { birthYear, heightCm, weightKg } = answers.profile
  const bmi = scored?.body?.bmi ?? bodyMassIndex(heightCm, weightKg)
  const ageYears = scored ? (scored.ageYears ?? null) : birthYear ? services.now().getFullYear() - birthYear : null
  const lowBmi = isLowBmiForIdeas(bmi, ageYears)
  return useMemo(
    () => ({ wheelchair, smokeAtHome, hasRecentSteps, alcoholCaution, lowBmi }),
    [wheelchair, smokeAtHome, hasRecentSteps, alcoholCaution, lowBmi],
  )
}
