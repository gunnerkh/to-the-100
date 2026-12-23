import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { appWipeState, type WipeSnapshot } from '../wipeState'

export const useWipeState = (): WipeSnapshot => useSyncExternalStore(appWipeState.onChange, appWipeState.snapshot)

/** For the screen that starts the app again itself after its wipe. The claim ends with the screen, or the root does it. */
export const useRestartClaim = (): (() => void) => {
  const release = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      release.current?.()
      release.current = null
    },
    [],
  )
  return useCallback(() => {
    release.current ??= appWipeState.claimRestart()
  }, [])
}
