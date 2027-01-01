import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { alcoholCaution as alcoholRule } from '../consts'
import { allowsAlcoholFreeDay, needsCautionForDrinking } from '../drinking'
import { onboardingTobaccoStatus } from '../firstScore'
import {
  canOfferAlcoholFreeDayFor,
  drinkDayOf,
  focusSlotFor,
  hasRecentStepsFor,
  isPickForNextWeek,
  needsAlcoholCautionFor,
  newFreeDayOpening,
  nextFreeDayOpening,
  type DrinkDay,
} from '../focusDays'
import { canCalculateScore } from '../onboardingFlow'
import { hasLowWeight } from '../setupAnswers'
import { heldBackOneOffsFor, runningFocusRows, type IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useMealLogs } from './useMealLogs'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type FocusOffer = IdeaOffer & {
  // The safety note on the Alcohol area page. It decides no offer by itself (RF-146). Always true while health isn't on.
  alcoholCaution: boolean
  // The logged alcohol is still being read for the first time (RF-147). Screens that offer ideas or show the note wait
  // for it, so nothing changes under a finger. False again once it was read or the read failed.
  isLoadingAlcoholLogs: boolean
  // The note on the focus page of "An alcohol-free day": it would not be offered now, or that isn't known.
  showsAlcoholFreeDayNote: boolean
  // An idea can go while the screen is open, because of another phone on the account (RF-267).
  ideaCanGo: boolean
  // Asked before a tapped idea is saved, with what is stored at that moment. 'notYet': it can't be known now, so nothing is
  // saved and the screen says so. 'no': the days rule it out, and it goes from the screen by itself.
  checkIdea: (ideaId: string) => Promise<IdeaCheck>
}

export type IdeaCheck = 'yes' | 'no' | 'notYet'

export type FocusOfferOptions = {
  // false while the ideas aren't on the screen yet: the opening starts when they are.
  isOpen?: boolean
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
export const useFocusOffer = (forWeekStart?: string, { isOpen = true }: FocusOfferOptions = {}): FocusOffer => {
  const { answers, services, healthConsent } = useOnboarding()
  const { status: checkInStatus, health, answersFor, checkInDay, setupDay, score } = useCheckIn()
  const mealLogs = useMealLogs()
  const weekly = useOptionalWeeklyReview()
  const focusDays = useOptionalFocusDays()
  const { history: reviewDays } = useReviewDays()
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
  const isAllowedByDays = allowsAlcoholFreeDay(answers) && canOfferAlcoholFreeDayFor(drinksAlcohol, drinkDayFor, checkInDay)
  const [opening, setOpening] = useState(newFreeDayOpening)
  const drinkDays = checkInStatus === 'ready' ? (mealLogs?.drinkDays ?? null) : null
  // Nothing is decided while something is still being read.
  const nextOpening = !isOpen ? newFreeDayOpening : drinkDays === null ? opening : nextFreeDayOpening(opening, isAllowedByDays, drinkDays)
  if (nextOpening.isGated !== opening.isGated || nextOpening.isShown !== opening.isShown || nextOpening.isCertain !== opening.isCertain) setOpening(nextOpening)
  const canOfferAlcoholFreeDay = isAllowedByDays && nextOpening.isShown !== false
  const showsAlcoholFreeDayNote = !isAllowedByDays || nextOpening.isCertain === false
  const ideaCanGo = nextOpening.isGated

  const latest = useRef({ isAllowedByDays, checkInDay })
  useLayoutEffect(() => {
    latest.current = { isAllowedByDays, checkInDay }
  })
  const readDrinkDaysNow = mealLogs?.readDrinkDaysNow
  const checkIdea = useCallback(
    async (ideaId: string): Promise<IdeaCheck> => {
      if (ideaId !== alcoholRule.freeDayIdeaId) return 'yes'
      const stored = await readDrinkDaysNow?.().catch(() => null)
      if (!latest.current.isAllowedByDays) return 'no'
      if (stored === undefined || stored?.answer === 'onePhone') return 'yes'
      if (stored === null || stored.answer === 'notYet') return 'notYet'
      return canOfferAlcoholFreeDayFor(true, stored.drinkDayFor, latest.current.checkInDay) ? 'yes' : 'no'
    },
    [readDrinkDaysNow],
  )
  const scored = score.status === 'ready' ? score.input : undefined
  // Null while health isn't on, or the saved weights and setup's date are loading or can't be read: then no weight is
  // used, not even the one from setup, and the protection counts as on (Dr. Fatima, 26 Dec 2026).
  const saved = isHealthOn && checkInStatus === 'ready' && weekly?.status === 'ready' ? weekly.data : null
  const lowBmi = saved === null || hasLowWeight(answers, { periodic: saved.periodic, healthWeights: saved.healthWeights, setupDay, now: services.now() })
  const tobaccoStatus = scored ? (scored.tobacco?.status ?? null) : onboardingTobaccoStatus(answers.tobacco)
  const rows = weekly?.status === 'ready' ? weekly.data.focus : null
  const recentDays = focusDays?.recentDays
  const targetWeekStart =
    forWeekStart ??
    (weekly?.status === 'ready' ? focusSlotFor(runningFocusRows(weekly.data, checkInDay), checkInDay, reviewDays, isPickForNextWeek(weekly.data, checkInDay)).weekStart : checkInDay)
  const heldBackIdeas = useMemo(
    () => (rows && recentDays ? heldBackOneOffsFor(rows, recentDays, targetWeekStart) : []),
    [rows, recentDays, targetWeekStart],
  )
  return useMemo(
    () => ({ wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, isLoadingAlcoholLogs, showsAlcoholFreeDayNote, ideaCanGo, checkIdea, lowBmi, tobaccoStatus, heldBackIdeas }),
    [wheelchair, smokeAtHome, hasRecentSteps, drinksAlcohol, alcoholCaution, canOfferAlcoholFreeDay, isLoadingAlcoholLogs, showsAlcoholFreeDayNote, ideaCanGo, checkIdea, lowBmi, tobaccoStatus, heldBackIdeas],
  )
}
