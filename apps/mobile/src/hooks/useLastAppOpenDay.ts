import { checkInDayFor } from '@tothe100/core-scoring'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { logStorageFailure } from '../storageFailureLog'
import type { OnboardingServices } from './useOnboarding'

// `off`: no store (tests), or it could not be read: the last check-in alone decides. `day`: the open before this one,
// null on the first open ever.
export type LastAppOpen = { status: 'off' } | { status: 'loading' } | { status: 'ready'; day: string | null }

// RF-53: the check-in day of the open BEFORE this one, then this open stored. Home's copy for this open is chosen from
// the held earlier day, so storing today never hides "Welcome back" from the open that earned it. Each return to the
// app counts as an open; a second open on the same check-in day keeps the day already held.
export const useLastAppOpenDay = ({ lastAppOpenDay: store, now }: OnboardingServices): LastAppOpen => {
  const [lastOpen, setLastOpen] = useState<LastAppOpen>(store ? { status: 'loading' } : { status: 'off' })

  useEffect(() => {
    if (!store) return undefined
    let isActive = true
    const keepHeld = () => setLastOpen((held) => (held.status === 'ready' ? held : { status: 'off' }))
    const noteOpen = async () => {
      // Home stays under the "deleted" page, and the person can leave the app there and come back (RF-311).
      if (store.isStopped?.()) {
        keepHeld()
        return
      }
      const openDay = checkInDayFor(now())
      try {
        const stored = await store.read()
        if (!isActive) return
        setLastOpen((held) => (stored === openDay && held.status === 'ready' ? held : { status: 'ready', day: stored }))
        if (stored !== openDay) await store.record(openDay)
      } catch (error) {
        logStorageFailure('appOpen', error)
        if (isActive) keepHeld()
      }
    }
    void noteOpen()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void noteOpen()
    })
    return () => {
      isActive = false
      subscription.remove()
    }
  }, [store, now])

  return lastOpen
}
