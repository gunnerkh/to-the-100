import type { ReactNode } from 'react'
import { useWeeklyReviewState, WeeklyReviewContext } from '../../hooks'
import type { WeeklyReviewStore } from '../../weeklyReviewStore'

export type WeeklyReviewProviderProps = {
  openStore: () => Promise<WeeklyReviewStore>
  children: ReactNode
}

// Must sit inside OnboardingProvider and outside CheckInProvider: the check-in score reads the weekly answers.
export const WeeklyReviewProvider = ({ openStore, children }: WeeklyReviewProviderProps) => {
  const value = useWeeklyReviewState(openStore)
  return <WeeklyReviewContext.Provider value={value}>{children}</WeeklyReviewContext.Provider>
}
