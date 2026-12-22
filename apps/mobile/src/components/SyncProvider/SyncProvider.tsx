import { useEffect, type ReactNode } from 'react'
import { AppState } from 'react-native'
import type { AppSync, SyncTrigger } from '../../sync'

export type SyncProviderProps = {
  openSync: () => Promise<AppSync>
  onForeground?: () => void
  onBackground?: () => void
  children: ReactNode
}

// Starts sync on app start and every time the app comes to the front (architecture 5.3). Renders nothing of
// its own and never waits for sync: screens show what is on the phone. If opening sync fails (the keychain or the
// database not ready yet), the next return to the front tries again, once at a time (RF-32).
export const SyncProvider = ({ openSync, onForeground, onBackground, children }: SyncProviderProps) => {
  useEffect(() => {
    let isActive = true
    let sync: AppSync | null = null
    let opening: Promise<void> | null = null

    const open = (trigger: SyncTrigger) => {
      if (sync || opening) return
      opening = openSync().then(
        (opened) => {
          opening = null
          if (!isActive) return
          sync = opened
          opened.request(trigger)
        },
        // The check-in and onboarding screens show their own storage error; sync tries again on the next foreground.
        () => {
          opening = null
        },
      )
    }

    onForeground?.()
    open('appStart')
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        onForeground?.()
        if (sync) sync.request('foreground')
        else open('foreground')
      } else {
        onBackground?.()
      }
    })
    return () => {
      isActive = false
      subscription.remove()
    }
  }, [openSync, onForeground, onBackground])

  return children
}
