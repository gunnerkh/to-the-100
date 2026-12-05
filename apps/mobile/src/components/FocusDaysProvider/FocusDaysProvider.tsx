import type { ReactNode } from 'react'
import type { FocusDaysStore } from '../../focusDaysStore'
import { FocusDaysContext, useFocusDaysState } from '../../hooks'

export type FocusDaysProviderProps = {
  openStore: () => Promise<FocusDaysStore>
  children: ReactNode
}

// Must sit inside CheckInProvider (step totals) and WeeklyReviewProvider (the focus rows).
export const FocusDaysProvider = ({ openStore, children }: FocusDaysProviderProps) => {
  const value = useFocusDaysState(openStore)
  return <FocusDaysContext.Provider value={value}>{children}</FocusDaysContext.Provider>
}
