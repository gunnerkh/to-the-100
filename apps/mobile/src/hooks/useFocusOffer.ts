import { useMemo } from 'react'
import { bodyMassIndex, isLowBmiForIdeas, onboardingTobaccoStatus } from '../firstScore'
import { canOfferAlcoholFreeDayFor, focusSlotFor, hasRecentStepsFor, needsAlcoholCautionFor } from '../focusDays'
import { heldBackOneOffsFor, type IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useOnboarding } from './useOnboarding'
import { useOptionalWeeklyReview } from './useWeeklyReview'

// `alcoholCaution`: the safety note on the Alcohol area page. It decides no offer by itself (RF-146).
export type FocusOffer = IdeaOffer & { alcoholCaution: boolean }

/**
 * Which focus ideas this person is offered (focus-detail 10.3 and 10.4, Dr. Fatima 5.4, compliance 6.3 and F3, weekly
 * review 8.1 and 8.2): wheelchair, the smoking-at-home answer, a recent Health step total, the setup answer on alcohol
 * and 7 days of drinks answers (RF-146), a low BMI, the tobacco status and the one-off ideas held back for 4 focus
 * weeks. BMI, age and the tobacco status are the ones the score uses (the latest weekly weight and a quit plan
 * included), as on area detail; before the score is ready, the onboarding answers.
 *
 * `forWeekStart`: the focus week being chosen for (the review's next week, or "Change focus" for tomorrow). Left out,
 * the week a focus chosen today is saved in (`focusSlotFor`).
 */
export const useFocusOffer = (forWeekStart?: string): FocusOffer => {
  const { answers, services } = useOnboarding()
  const { health, answersFor, checkInDay, score } = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const focusDays = useOptionalFocusDays()
  const wheelchair = answers.profile.wheelchair === true
  const smokeAtHome = answers.tobacco.smokeAtHome
  const hasRecentSteps = hasRecentStepsFor(health, checkInDay)
  const drinksAlcohol = answers.alcohol === 'yes'
  const alcoholCaution = needsAlcoholCautionFor(answersFor, checkInDay)
  const canOfferAlcoholFreeDay = canOfferAlcoholFreeDayFor(drinksAlcohol, answersFor, checkInDay)
  const scored = score.status === 'ready' ? score.input : undefined
  const { birthYear, heightCm, weightKg } = answers.profile
  const bmi = scored?.body?.bmi ?? bodyMassIndex(heightCm, weightKg)
  const ageYears = scored ? (scored.ageYears ?? null) : birthYear ? services.now().getFullYear() - birthYear : null
  const lowBmi = isLowBmiForIdeas(bmi, ageYears)
  const tobaccoStatus = scored ? (scored.tobacco?.status ?? null) : onboardingTobaccoStatus(answers.tobacco)
  const rows = weekly?.status === 'ready' ? weekly.data.focus : null
  const recentDays = focusDays?.recentDays
  const targetWeekStart = forWeekStart ?? (rows ? focusSlotFor(rows, checkInDay).weekStart : checkInDay)
  const heldBackIdeas = useMemo(
    () => (rows && recentDays ? heldBackOneOffsFor(rows, recentDays, targetWeekStart) : []),
    [rows, recentDays, targetWeekStart],
  )
  return useMemo(
    () => ({ wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, lowBmi, tobaccoStatus, heldBackIdeas }),
    [wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, lowBmi, tobaccoStatus, heldBackIdeas],
  )
}
