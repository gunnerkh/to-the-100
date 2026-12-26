import type { ReactNode } from 'react'
import { ReviewDaysContext, useReviewDaysState } from '../../hooks'
import type { ReviewDaysStore } from '../../reviewDays'

export type ReviewDaysProviderProps = {
  openStore: () => Promise<ReviewDaysStore>
  children: ReactNode
}

// Must sit inside OnboardingProvider and outside WeeklyReviewProvider: the review's weeks end on these days.
export const ReviewDaysProvider = ({ openStore, children }: ReviewDaysProviderProps) => {
  const value = useReviewDaysState(openStore)
  return <ReviewDaysContext.Provider value={value}>{children}</ReviewDaysContext.Provider>
}
