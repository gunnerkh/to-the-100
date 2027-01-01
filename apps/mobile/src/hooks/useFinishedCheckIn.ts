import { currentReviewWeekFor, hasAnyAnswer } from '../weeklyReview'
import { canCalculateScore } from '../onboardingFlow'
import { useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useFocusRows } from './useFocusRows'
import { focusViewFor, type FocusView } from './useHomeView'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type FinishedCheckIn = {
  // Days with an answer in the review week so far, counted as the weekly review counts them.
  checkInDays: number
  focus: FocusView
}

// What the finished check-in screen says about the week. Both come from what is stored; the score isn't mentioned.
export const useFinishedCheckIn = (): FinishedCheckIn => {
  const { answers, healthConsent } = useOnboarding()
  const { checkInDay, answersFor } = useCheckIn()
  const { history } = useReviewDays()
  const weekly = useOptionalWeeklyReview()
  const focusDays = useOptionalFocusDays()
  const focusRows = useFocusRows(checkInDay)
  const { days } = currentReviewWeekFor(checkInDay, history)
  // Home hides the focus without the health-data consent (H1), so this screen does too.
  const hasFocus = canCalculateScore(healthConsent) && weekly?.status === 'ready'
  return {
    checkInDays: days.filter((day) => hasAnyAnswer(answersFor(day))).length,
    focus: hasFocus ? focusViewFor(focusRows, checkInDay, answers.profile.wheelchair, history, focusDays?.view?.done ?? 0) : { kind: 'none' },
  }
}
