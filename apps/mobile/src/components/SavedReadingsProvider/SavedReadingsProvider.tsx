import type { ReactNode } from 'react'
import { SavedReadingsContext, useSavedReadingsState } from '../../hooks'
import type { SavedReadingsStore } from '../../savedReadings'

export type SavedReadingsProviderProps = {
  openStore: () => Promise<SavedReadingsStore>
  children: ReactNode
}

export const SavedReadingsProvider = ({ openStore, children }: SavedReadingsProviderProps) => {
  const value = useSavedReadingsState(openStore)
  return <SavedReadingsContext.Provider value={value}>{children}</SavedReadingsContext.Provider>
}
