import type { ReactNode } from 'react'
import type { CheckInStore } from '../../checkInStore'
import { CheckInContext, defaultCheckInSettings, useCheckInState, type CheckInSettings } from '../../hooks'

export type CheckInProviderProps = {
  openStore: () => Promise<CheckInStore>
  settings?: CheckInSettings
  children: ReactNode
}

// Must sit inside OnboardingProvider: the check-in needs the onboarding answers and the consent decision.
export const CheckInProvider = ({ openStore, settings = defaultCheckInSettings, children }: CheckInProviderProps) => {
  const value = useCheckInState(openStore, settings)
  return <CheckInContext.Provider value={value}>{children}</CheckInContext.Provider>
}
