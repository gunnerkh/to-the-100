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
  // `loading` while it is read again too, `error` after a failed read. Both keep the last good data, but it may have
  // changed since.
  status: 'loading' | 'error' | 'ready'
  // Null before the first good read, and when the last good one is from before a health erase.
  data: Data | null
}

// `retry` ("Try again") reads again after a failed read; otherwise it does nothing.
export type StoreRead<Data> = StoreReadState<Data> & { retry: () => void }

export type StoreReadOptions = {
  // Keeps the last good data when it can't be read whether the health information was deleted: for a page someone is
  // typing in. Otherwise it is cleared then.
  keepsWhenUnsure?: boolean
}

// Whether the health information was deleted after `data` was read. `whenUnsure` when that can't be read.
const isErasedSince = async <Data extends ErasableData>({ healthEraseCount }: Data, store: ReadableStore<Data> | null, whenUnsure: boolean): Promise<boolean> => {
  if (healthEraseCount === undefined) return false
  if (!store) return whenUnsure
  if (!store.readHealthEraseCount) return false
  return store.readHealthEraseCount().then(
    (count) => count !== healthEraseCount,
    () => whenUnsure,
  )
}

/** Reads a store, and again after each change it reports and, after a failed read, on every return to the app. */
export const useStoreRead = <Data extends ErasableData>(
  openStore: () => Promise<ReadableStore<Data>>,
  context: StorageFailureContext,
  { keepsWhenUnsure = false }: StoreReadOptions = {},
): StoreRead<Data> => {
  const [state, setState] = useState<StoreReadState<Data>>({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)
  const lastRead = useRef<Data | null>(null)
  // Counts up at once, before React runs the effect again: a read that ends in between is from before the change.
  const generation = useRef(0)
  const readAgain = useCallback(() => {
    generation.current += 1
    // After a failed first read the error stays until this read ends; "Try again" shows loading (`retry`).
    setState((current) => (current.data ? { ...current, status: 'loading' } : current))
    setAttempt((count) => count + 1)
  }, [])

  useEffect(() => {
    let isActive = true
    const startedAs = generation.current
    const isCurrent = () => isActive && generation.current === startedAs
    let unsubscribe: (() => void) | undefined
    const read = async () => {
      let store: ReadableStore<Data> | null = null
      try {
        store = await openStore()
        if (!isCurrent()) return
        // Heard before the read, and also after a failed one: a change during it (an erase, a pull) reads again, and this
        // read is thrown away.
        unsubscribe = store.onExternalChange?.(readAgain)
        const data = await store.load()
        if (!isCurrent()) return
        lastRead.current = data
        setState({ status: 'ready', data })
      } catch (error) {
        logStorageFailure(context, error)
        if (lastRead.current && (await isErasedSince(lastRead.current, store, !keepsWhenUnsure)) && isCurrent()) lastRead.current = null
        if (!isCurrent()) return
        setState({ status: 'error', data: lastRead.current })
      }
    }
    void read()
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [attempt, context, keepsWhenUnsure, openStore, readAgain])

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
