import { useMemo } from 'react'
import { allowsAlcoholFreeDay, needsCautionForDrinking } from '../drinking'
import { onboardingTobaccoStatus } from '../firstScore'
import { canOfferAlcoholFreeDayFor, drinkDayOf, focusSlotFor, hasRecentStepsFor, isFocusWeekSaved, needsAlcoholCautionFor, type DrinkDay } from '../focusDays'
import { canCalculateScore } from '../onboardingFlow'
import { hasLowWeight } from '../setupAnswers'
import { heldBackOneOffsFor, type IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useMealLogs } from './useMealLogs'
import { useOnboarding } from './useOnboarding'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type FocusOffer = IdeaOffer & {
  // The safety note on the Alcohol area page. It decides no offer by itself (RF-146). Always true while health isn't on.
  alcoholCaution: boolean
  // The logged alcohol is still being read for the first time (RF-147). Screens that offer ideas or show the note wait
  // for it, so nothing changes under a finger. False again once it was read or the read failed.
  isLoadingAlcoholLogs: boolean
}

/**
 * Which focus ideas this person is offered (focus-detail 10.3 and 10.4, Dr. Fatima 5.4, compliance 6.3 and F3, weekly
 * review 8.1 and 8.2): wheelchair, the smoking-at-home answer, a recent Health step total, the setup answer on alcohol
 * with our three questions under it, 7 days of drinks answers and logged alcohol (RF-146, RF-147), a low BMI, the tobacco status and the one-off ideas held back for 4 focus
 * weeks. The low BMI comes from the last known weight, however old, and counts as low while no weight may be read or the
 * saved weights aren't read yet (compliance 6.3). The tobacco status is the one the score uses (a quit plan included);
 * before the score is ready, the onboarding answer.
 *
 * `forWeekStart`: the focus week being chosen for (the review's next week, or "Change focus" for tomorrow). Left out,
 * the week a focus chosen today is saved in (`focusSlotFor`).
 */
export const useFocusOffer = (forWeekStart?: string): FocusOffer => {
  const { answers, services, healthConsent } = useOnboarding()
  const { status: checkInStatus, health, answersFor, checkInDay, setupDay, score } = useCheckIn()
  const mealLogs = useMealLogs()
  const weekly = useOptionalWeeklyReview()
  const focusDays = useOptionalFocusDays()
  const { wheelchair } = answers.profile
  const smokeAtHome = answers.tobacco.smokeAtHome
  const hasRecentSteps = hasRecentStepsFor(health, checkInDay)
  const drinksAlcohol = answers.alcohol === 'yes'
  // Off, paused or never answered: no drinks answer or log is read for this, so everyone sees the note and nothing is
  // offered (Dr. Fatima, 23 Dec 2026).
  const isHealthOn = canCalculateScore(healthConsent)
  const isLoadingAlcoholLogs = isHealthOn && mealLogs?.status === 'loading'
  const drinkDayFor = (day: string): DrinkDay =>
    isHealthOn ? drinkDayOf(answersFor(day)?.drinks ?? null, mealLogs?.hasLoggedAlcohol(day) ?? null) : 'unknown'
  const alcoholCaution = !isHealthOn || needsAlcoholCautionFor(drinkDayFor, checkInDay) || needsCautionForDrinking(answers)
  const canOfferAlcoholFreeDay = canOfferAlcoholFreeDayFor(drinksAlcohol, drinkDayFor, checkInDay) && allowsAlcoholFreeDay(answers)
  const scored = score.status === 'ready' ? score.input : undefined
  // Null while health isn't on, or the saved weights and setup's date are loading or can't be read: then no weight is
  // used, not even the one from setup, and the protection counts as on (Dr. Fatima, 26 Dec 2026).
  const saved = isHealthOn && checkInStatus === 'ready' && weekly?.status === 'ready' ? weekly.data : null
  const lowBmi = saved === null || hasLowWeight(answers, { periodic: saved.periodic, healthWeights: saved.healthWeights, setupDay, now: services.now() })
  const tobaccoStatus = scored ? (scored.tobacco?.status ?? null) : onboardingTobaccoStatus(answers.tobacco)
  const rows = weekly?.status === 'ready' ? weekly.data.focus : null
  const recentDays = focusDays?.recentDays
  const targetWeekStart = forWeekStart ?? (rows ? focusSlotFor(rows, checkInDay, isFocusWeekSaved(rows, checkInDay)).weekStart : checkInDay)
  const heldBackIdeas = useMemo(
    () => (rows && recentDays ? heldBackOneOffsFor(rows, recentDays, targetWeekStart) : []),
    [rows, recentDays, targetWeekStart],
  )
  return useMemo(
    () => ({ wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, isLoadingAlcoholLogs, lowBmi, tobaccoStatus, heldBackIdeas }),
    [wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, isLoadingAlcoholLogs, lowBmi, tobaccoStatus, heldBackIdeas],
  )
}
