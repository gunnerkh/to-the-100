import { useEffect, type ReactNode } from 'react'
import { AppState } from 'react-native'
import type { AppSync } from '../../sync'

export type SyncProviderProps = {
  openSync: () => Promise<AppSync>
  onForeground?: () => void
  onBackground?: () => void
  /** A different account is signed in than the one the phone's data belongs to (architecture 5.3.3). */
  onAccountMismatch?: () => void
  children: ReactNode
}

// Starts sync on app start and every time the app comes to the front (architecture 5.3). Renders nothing of
// its own and never waits for sync: screens show what is on the phone.
export const SyncProvider = ({ openSync, onForeground, onBackground, onAccountMismatch, children }: SyncProviderProps) => {
  useEffect(() => {
    let isActive = true
    let sync: AppSync | null = null
    let stopMismatch: (() => void) | undefined
    onForeground?.()
    openSync().then(
      (opened) => {
        if (!isActive) return
        sync = opened
        if (onAccountMismatch) stopMismatch = opened.onAccountMismatch(onAccountMismatch)
        opened.request('appStart')
      },
      // The check-in and onboarding screens show their own storage error; sync waits for the next start.
      () => undefined,
    )
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        onForeground?.()
        sync?.request('foreground')
      } else {
        onBackground?.()
      }
    })
    return () => {
      isActive = false
      stopMismatch?.()
      subscription.remove()
    }
  }, [openSync, onForeground, onBackground, onAccountMismatch])

  return children
}
