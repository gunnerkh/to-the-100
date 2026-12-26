import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { noSavedReadings, type SavedReadings, type SavedReadingsStore } from '../savedReadings'
import { logStorageFailure } from '../storageFailureLog'
import { useExternalReload } from './useExternalReload'

export type SavedReadingsContextValue = { status: 'loading' | 'error' | 'ready'; readings: SavedReadings }

export const SavedReadingsContext = createContext<SavedReadingsContextValue | null>(null)

// Null outside SavedReadingsProvider, so screens still work in tests that don't add it.
export const useSavedReadings = (): SavedReadingsContextValue | null => useContext(SavedReadingsContext)

export const useSavedReadingsState = (openStore: () => Promise<SavedReadingsStore>): SavedReadingsContextValue => {
  const [value, setValue] = useState<SavedReadingsContextValue>({ status: 'loading', readings: noSavedReadings })
  const storeRef = useRef<SavedReadingsStore | null>(null)
  const localWrites = useRef<Promise<unknown>>(Promise.resolve())

  const apply = useCallback((readings: SavedReadings) => setValue({ status: 'ready', readings }), [])

  useEffect(() => {
    let isActive = true
    const open = async () => {
      try {
        const store = await openStore()
        storeRef.current = store
        const readings = await store.load()
        if (isActive) apply(readings)
      } catch (error) {
        logStorageFailure('savedReadings', error)
        if (isActive) setValue({ status: 'error', readings: noSavedReadings })
      }
    }
    void open()
    return () => {
      isActive = false
    }
  }, [apply, openStore])

  const load = useCallback((store: SavedReadingsStore) => store.load(), [])
  useExternalReload({ isReady: value.status === 'ready', storeRef, localWrites, load, apply })

  return value
}
