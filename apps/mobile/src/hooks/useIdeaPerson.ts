import { onboardingTobaccoStatus } from '../firstScore'
import { canCalculateScore } from '../onboardingFlow'
import { hasLowWeight } from '../setupAnswers'
import type { IdeaOffer } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type IdeaPerson = Pick<IdeaOffer, 'wheelchair' | 'smokeAtHome' | 'drinksAlcohol' | 'lowBmi' | 'tobaccoStatus'>

/** What the focus ideas need to know about the person, for the offer (`useFocusOffer`) and for a focus that starts again. */
export const useIdeaPerson = (): IdeaPerson => {
  const { answers, services, healthConsent } = useOnboarding()
  const { status: checkInStatus, setupDay, score } = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  // Null while health isn't on, or the saved weights and setup's date are loading or can't be read: then no weight is
  // used, not even the one from setup, and the protection counts as on (Dr. Fatima, 26 Dec 2026).
  const saved = canCalculateScore(healthConsent) && checkInStatus === 'ready' && weekly?.status === 'ready' ? weekly.data : null
  const scored = score.status === 'ready' ? score.input : undefined
  return {
    wheelchair: answers.profile.wheelchair,
    smokeAtHome: answers.tobacco.smokeAtHome,
    drinksAlcohol: answers.alcohol === 'yes',
    lowBmi: saved === null || hasLowWeight(answers, { periodic: saved.periodic, healthWeights: saved.healthWeights, setupDay, now: services.now() }),
    tobaccoStatus: scored ? (scored.tobacco?.status ?? null) : onboardingTobaccoStatus(answers.tobacco),
  }
}
