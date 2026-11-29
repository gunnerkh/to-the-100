import type { ReactNode } from 'react'
import { MealLogContext, useMealLogState } from '../../hooks'
import type { MealLogStore } from '../../mealLogStore'

export type MealLogProviderProps = {
  openStore: () => Promise<MealLogStore>
  children: ReactNode
}

// Must sit inside CheckInProvider: a confirmed Snap or say log writes the day's check-in answers too.
export const MealLogProvider = ({ openStore, children }: MealLogProviderProps) => {
  const value = useMealLogState(openStore)
  return <MealLogContext.Provider value={value}>{children}</MealLogContext.Provider>
}
