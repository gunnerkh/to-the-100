import { createContext, useContext, useMemo } from 'react'
import { historyFromSetup, type ReviewDays } from '../reviewDays'
import { useOnboarding } from './useOnboarding'

// TODO(Sulaman): give the app this provider from `review_days` once RF-210 R3 is there. The screens that count weeks then
// read the same history (RF-201); until that is done the day can't be changed.
/** For RF-210 R3: a provider with the stored history and a way to change it. Without one, the day from setup. */
export const ReviewDaysContext = createContext<ReviewDays | null>(null)

export const useReviewDays = (): ReviewDays => {
  const stored = useContext(ReviewDaysContext)
  const { answers } = useOnboarding()
  const { reviewDay } = answers.rhythm
  const fromSetup = useMemo<ReviewDays>(() => ({ history: historyFromSetup(reviewDay), change: null }), [reviewDay])
  return stored ?? fromSetup
}
