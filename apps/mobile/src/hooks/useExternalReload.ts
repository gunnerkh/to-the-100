import { useEffect, useRef, type MutableRefObject } from 'react'

// A store whose data sync can change from another phone. `onExternalChange` returns an unsubscribe function.
export type ExternallyChangedStore = {
  onExternalChange?: (listener: () => void) => () => void
}

export type ExternalReloadOptions<Store extends ExternallyChangedStore, Loaded> = {
  // True once the screen's first load finished and `storeRef` holds the open store.
  isReady: boolean
  storeRef: MutableRefObject<Store | null>
  // The chain of this screen's own writes. A reload waits for it, and a reload that a newer local write overtook
  // is thrown away and run again, so a pull never puts back what the user just changed.
  localWrites: MutableRefObject<Promise<unknown>>
  // True when a change was heard before this hook listened, during the screen's first load: reload at once.
  hasMissedChange?: MutableRefObject<boolean>
  // Before each load; a write it puts in `localWrites` is waited for, not taken for one of the person's.
  prepare?: (store: Store) => void
  load: (store: Store) => Promise<Loaded>
  apply: (loaded: Loaded) => void
}

// Reloads quietly when sync pulled changes from another phone, so the screen is current without a restart. One
// sync pass can write several tables: changes that arrive while a reload runs fold into one more reload after it.
// A failed reload keeps what is on screen.
export const useExternalReload = <Store extends ExternallyChangedStore, Loaded>({
  isReady,
  storeRef,
  localWrites,
  hasMissedChange,
  prepare,
  load,
  apply,
}: ExternalReloadOptions<Store, Loaded>): void => {
  const latest = useRef({ prepare, load, apply })

  useEffect(() => {
    latest.current = { prepare, load, apply }
  }, [prepare, load, apply])

  useEffect(() => {
    const store = storeRef.current
    if (!isReady || !store?.onExternalChange) return undefined
    let isActive = true
    let isRunning = false
    let runAgain = false

    const reload = async (): Promise<void> => {
      if (isRunning) {
        runAgain = true
        return
      }
      isRunning = true
      try {
        do {
          runAgain = false
          latest.current.prepare?.(store)
          const writes = localWrites.current
          await writes.catch(() => undefined)
          const loaded = await latest.current.load(store)
          if (!isActive) return
          if (localWrites.current === writes) latest.current.apply(loaded)
          else runAgain = true
        } while (runAgain && isActive)
      } catch {
        // Keep what is on screen; the next pull, or opening the screen again, loads it.
      } finally {
        isRunning = false
      }
    }

    const unsubscribe = store.onExternalChange(() => void reload())
    if (hasMissedChange?.current) {
      hasMissedChange.current = false
      void reload()
    }
    return () => {
      isActive = false
      unsubscribe()
    }
  }, [isReady, storeRef, localWrites, hasMissedChange])
}
