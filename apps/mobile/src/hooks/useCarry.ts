import type { FocusDay } from '@tothe100/core-scoring'
import { useMemo, useState } from 'react'
import { carryCandidateOn, type CarryOffer } from '../carriedFocus'
import { canCalculateScore } from '../onboardingFlow'
import { useCheckIn } from './useCheckIn'
import { useIdeaPerson } from './useIdeaPerson'
import { useOnboarding } from './useOnboarding'
import { useOptionalQuitPlan } from './useQuitPlan'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type Carry = {
  // Null: nothing starts again. Without a valid health agreement, or before the first read is done. During a later read (a
  // synced focus) it keeps what was known, so an open picker doesn't lose its tick.
  offer: CarryOffer | null
  // A focus could start again today, but what decides it is still being read. Home and focus detail wait, so nothing
  // flashes up, and no new save can start.
  isPending: boolean
}

export type RecentDaysRead = {
  isLoaded: boolean
  // Null: the read failed.
  days: readonly FocusDay[] | null
}

/** For FocusDaysProvider only: screens use `useFocusRows`. */
export const useCarry = (today: string, { isLoaded, days }: RecentDaysRead): Carry => {
  const { healthConsent } = useOnboarding()
  const { status: checkInStatus } = useCheckIn()
  const quitPlan = useOptionalQuitPlan()
  const weekly = useOptionalWeeklyReview()
  const { history } = useReviewDays()
  const { wheelchair, smokeAtHome, drinksAlcohol, lowBmi, tobaccoStatus } = useIdeaPerson()
  const isHealthOn = canCalculateScore(healthConsent)
  // A plan that can't be read may be active.
  const hasActiveQuitPlan = quitPlan !== null && (!quitPlan.isRead || quitPlan.activeQuitDate !== null)
  const isKnown = isLoaded && checkInStatus !== 'loading' && (quitPlan === null || quitPlan.isRead || quitPlan.status !== 'loading')
  const [wasKnown, setWasKnown] = useState(false)
  const isOffered = isHealthOn && (isKnown || wasKnown)
  if (isOffered !== wasKnown) setWasKnown(isOffered)
  const offer = useMemo(
    () => (isOffered ? { wheelchair, smokeAtHome, drinksAlcohol, lowBmi, tobaccoStatus, hasActiveQuitPlan, days } : null),
    [isOffered, wheelchair, smokeAtHome, drinksAlcohol, lowBmi, tobaccoStatus, hasActiveQuitPlan, days],
  )
  const isPending = isHealthOn && !isKnown && weekly?.status === 'ready' && carryCandidateOn(weekly.data, today, history) !== null
  return { offer, isPending }
}
