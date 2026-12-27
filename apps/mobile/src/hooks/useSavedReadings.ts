import { createContext, useContext, useMemo } from 'react'
import { noSavedReadings, type SavedReadings, type SavedReadingsStore } from '../savedReadings'
import { useStoreRead } from './useStoreRead'

export type SavedReadingsContextValue = {
  // `error` after a failed read. A failed read again keeps the last good readings on screen, so `isRead` stays true, but no
  // score is stored from them: they may have changed since. The score writer waits for a good read, as for the quit plan.
  status: 'loading' | 'error' | 'ready'
  // False before the first good read, and when the last good one is from before a health erase.
  isRead: boolean
  readings: SavedReadings
  retry: () => void
}

export const SavedReadingsContext = createContext<SavedReadingsContextValue | null>(null)

// Null outside SavedReadingsProvider, so screens still work in tests that don't add it.
export const useSavedReadings = (): SavedReadingsContextValue | null => useContext(SavedReadingsContext)

export const useSavedReadingsState = (openStore: () => Promise<SavedReadingsStore>): SavedReadingsContextValue => {
  const { status, data, retry } = useStoreRead(openStore, 'savedReadings')
  return useMemo(() => ({ status, isRead: data !== null, readings: data ?? noSavedReadings, retry }), [status, data, retry])
}
