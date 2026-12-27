import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { noSavedReadings, type SavedReadings, type SavedReadingsStore } from '../savedReadings'
import { logStorageFailure } from '../storageFailureLog'

type SavedReadingsState = {
  // `loading` while they are read again too, `error` after a failed read. Both keep the last good readings on screen, so
  // `isRead` stays true, but no score is stored from them: they may have changed since.
  status: 'loading' | 'error' | 'ready'
  // False before the first good read, and when the last good one is from before a health erase.
  isRead: boolean
  readings: SavedReadings
}

// `retry` ("Try again") reads them again after a failed read; otherwise it does nothing.
export type SavedReadingsContextValue = SavedReadingsState & { retry: () => void }

export const SavedReadingsContext = createContext<SavedReadingsContextValue | null>(null)

// Null outside SavedReadingsProvider, so screens still work in tests that don't add it.
export const useSavedReadings = (): SavedReadingsContextValue | null => useContext(SavedReadingsContext)

const unread = (status: 'loading' | 'error'): SavedReadingsState => ({ status, isRead: false, readings: noSavedReadings })

// Whether the health information was deleted after `readings` were read, or may have been: true when that can't be read.
const isErasedSince = async ({ healthEraseCount }: SavedReadings, store: SavedReadingsStore | null): Promise<boolean> => {
  if (healthEraseCount === undefined) return false
  if (!store) return true
  if (!store.readHealthEraseCount) return false
  return store.readHealthEraseCount().then(
    (count) => count !== healthEraseCount,
    () => true,
  )
}

export const useSavedReadingsState = (openStore: () => Promise<SavedReadingsStore>): SavedReadingsContextValue => {
  const [value, setValue] = useState<SavedReadingsState>(() => unread('loading'))
  const [attempt, setAttempt] = useState(0)
  const lastRead = useRef<SavedReadings | null>(null)
  const readAgain = useCallback(() => {
    // After a failed first read the error stays until this read ends; "Try again" shows loading (`retry`).
    setValue((current) => (current.isRead ? { ...current, status: 'loading' } : current))
    setAttempt((count) => count + 1)
  }, [])

  useEffect(() => {
    let isActive = true
    let unsubscribe: (() => void) | undefined
    const read = async () => {
      let store: SavedReadingsStore | null = null
      try {
        store = await openStore()
        if (!isActive) return
        // Heard before the read, and also after a failed one: a change during it (an erase, a pull) reads again, and this
        // read is thrown away.
        unsubscribe = store.onExternalChange?.(readAgain)
        const readings = await store.load()
        if (!isActive) return
        lastRead.current = readings
        setValue({ status: 'ready', isRead: true, readings })
      } catch (error) {
        logStorageFailure('savedReadings', error)
        if (lastRead.current && (await isErasedSince(lastRead.current, store)) && isActive) lastRead.current = null
        if (!isActive) return
        setValue(lastRead.current ? { status: 'error', isRead: true, readings: lastRead.current } : unread('error'))
      }
    }
    void read()
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [attempt, openStore, readAgain])

  const hasFailed = value.status === 'error'
  // After a failed read every return to the app reads again: the score writer waits for a good one, as for the quit plan.
  useEffect(() => {
    if (!hasFailed) return undefined
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') readAgain()
    })
    return () => subscription.remove()
  }, [hasFailed, readAgain])

  const retry = useCallback(() => {
    if (!hasFailed) return
    setValue((current) => (current.isRead ? current : unread('loading')))
    readAgain()
  }, [hasFailed, readAgain])

  return useMemo(() => ({ ...value, retry }), [value, retry])
}
