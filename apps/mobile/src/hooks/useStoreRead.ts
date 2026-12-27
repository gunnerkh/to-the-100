import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { logStorageFailure, type StorageFailureContext } from '../storageFailureLog'

// What is read: with the health erase count from before the read (RF-131). Undefined when the store has none.
type ErasableData = { healthEraseCount?: number }

export type ReadableStore<Data extends ErasableData> = {
  load: () => Promise<Data>
  readHealthEraseCount?: () => Promise<number>
  // Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type StoreReadState<Data> = {
  // `error` after a failed read. A failed read again keeps the last good data, but it may have changed since.
  status: 'loading' | 'error' | 'ready'
  // Null before the first good read, and when the last good one is from before a health erase.
  data: Data | null
}

// `retry` ("Try again") reads again after a failed read; otherwise it does nothing.
export type StoreRead<Data> = StoreReadState<Data> & { retry: () => void }

// Whether the health information was deleted after `data` was read. False when that can't be read either.
const isErasedSince = async <Data extends ErasableData>({ healthEraseCount }: Data, store: ReadableStore<Data> | null): Promise<boolean> => {
  if (healthEraseCount === undefined || !store?.readHealthEraseCount) return false
  return store.readHealthEraseCount().then(
    (count) => count !== healthEraseCount,
    () => false,
  )
}

/** Reads a store, and again after each change it reports and, after a failed read, on every return to the app. */
export const useStoreRead = <Data extends ErasableData>(openStore: () => Promise<ReadableStore<Data>>, context: StorageFailureContext): StoreRead<Data> => {
  const [state, setState] = useState<StoreReadState<Data>>({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)
  const lastRead = useRef<Data | null>(null)
  const readAgain = useCallback(() => setAttempt((count) => count + 1), [])

  useEffect(() => {
    let isActive = true
    let unsubscribe: (() => void) | undefined
    const read = async () => {
      let store: ReadableStore<Data> | null = null
      try {
        store = await openStore()
        if (!isActive) return
        // Heard before the read, and also after a failed one: a change during it (an erase, a pull) reads again, and this
        // read is thrown away.
        unsubscribe = store.onExternalChange?.(readAgain)
        const data = await store.load()
        if (!isActive) return
        lastRead.current = data
        setState({ status: 'ready', data })
      } catch (error) {
        logStorageFailure(context, error)
        if (lastRead.current && (await isErasedSince(lastRead.current, store)) && isActive) lastRead.current = null
        if (!isActive) return
        setState({ status: 'error', data: lastRead.current })
      }
    }
    void read()
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [attempt, context, openStore, readAgain])

  const hasFailed = state.status === 'error'
  useEffect(() => {
    if (!hasFailed) return undefined
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') readAgain()
    })
    return () => subscription.remove()
  }, [hasFailed, readAgain])

  const retry = useCallback(() => {
    if (!hasFailed) return
    setState((current) => (current.data ? current : { status: 'loading', data: null }))
    readAgain()
  }, [hasFailed, readAgain])

  return useMemo(() => ({ ...state, retry }), [state, retry])
}
