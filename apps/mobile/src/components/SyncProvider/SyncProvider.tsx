import { useEffect, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { watchConnection } from '../../connection'
import type { AppSync, SyncTrigger } from '../../sync'

export type SyncProviderProps = {
  openSync: () => Promise<AppSync>
  onForeground?: () => void
  onBackground?: () => void
  children: ReactNode
}

// Starts sync on app start, every time the app comes to the front, when the connection returns while it is in front, and
// on the way to the background, where sync itself checks that something waits (architecture 5.3, MOB-008). Renders nothing of
// its own and never waits for sync: screens show what is on the phone. If opening sync fails (the keychain or the
// database not ready yet), the next return to the front tries again, once at a time (RF-32).
export const SyncProvider = ({ openSync, onForeground, onBackground, children }: SyncProviderProps) => {
  useEffect(() => {
    let isActive = true
    let isInFront = true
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

    const request = (trigger: SyncTrigger) => {
      if (sync) sync.request(trigger)
      else open(trigger)
    }

    onForeground?.()
    open('appStart')
    const connection = watchConnection(() => {
      if (isInFront) request('online')
    })
    const subscription = AppState.addEventListener('change', (state) => {
      isInFront = state === 'active'
      if (isInFront) {
        onForeground?.()
        request('foreground')
      } else {
        // `inactive` is only a cover, such as the notification panel. Without a connection a pass can only fail.
        if (state === 'background' && !connection.isOffline()) sync?.request('background')
        onBackground?.()
      }
    })
    return () => {
      isActive = false
      subscription.remove()
      connection.stop()
    }
  }, [openSync, onForeground, onBackground])

  return children
}
