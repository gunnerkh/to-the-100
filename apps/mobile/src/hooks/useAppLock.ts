import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createAppLockMachine, initialAppLockSnapshot, type AppLockServices, type AppLockSnapshot, type SetAppLockResult } from '../appLock'

/** What the rest of the app uses: the toggle, and the identity check before a delete or the export. */
export type AppLockContextValue = {
  snapshot: AppLockSnapshot
  setEnabled: (isOn: boolean, reason: string) => Promise<SetAppLockResult>
  confirmIdentity: (reason: string) => Promise<boolean>
  checkScreenLock: () => Promise<void>
}

/** The provider's own controls on top: the lock screen's Unlock button and the one-time notice. */
export type AppLockController = AppLockContextValue & {
  unlock: () => void
  dismissTurnedOffNotice: () => void
}

export const AppLockContext = createContext<AppLockContextValue | null>(null)

export const useAppLock = (): AppLockContextValue => {
  const value = useContext(AppLockContext)
  if (!value) throw new Error('useAppLock needs an AppLockProvider')
  return value
}

/** Null outside the provider (component tests); the app always has one at the root. */
export const useOptionalAppLock = (): AppLockContextValue | null => useContext(AppLockContext)

/**
 * Runs app lock (appLock.ts) for the provider. A new `generation` starts it again from the stored setting, as on a
 * cold start: after `resetAppServices()` (sign-out or account wipe) the setting is gone, so a wiped phone never asks
 * for Face ID to show an empty app (Hirao, architecture 5.4.2).
 */
export const useAppLockController = (services: AppLockServices, unlockReason: string, generation: number): AppLockController => {
  const [snapshot, setSnapshot] = useState<AppLockSnapshot>(initialAppLockSnapshot)
  // Read when the prompt opens, so a language change since is used.
  const reasonRef = useRef(unlockReason)
  reasonRef.current = unlockReason
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `generation` is only a restart signal
  const machine = useMemo(() => createAppLockMachine(services, () => reasonRef.current, setSnapshot), [services, generation])

  useEffect(() => {
    setSnapshot(initialAppLockSnapshot)
    void machine.start()
    const unsubscribe = services.subscribeAppState(machine.appStateChanged)
    return () => {
      unsubscribe()
      machine.dispose()
    }
  }, [machine, services])

  const isOn = snapshot.setting === 'on'
  const isKnown = snapshot.setting !== 'loading'
  useEffect(() => {
    if (isKnown) void services.setSystemProtection(isOn)
  }, [isKnown, isOn, services])

  return useMemo(
    () => ({
      snapshot,
      setEnabled: machine.setEnabled,
      confirmIdentity: machine.confirmIdentity,
      checkScreenLock: machine.checkScreenLock,
      unlock: () => void machine.unlock(),
      dismissTurnedOffNotice: machine.dismissTurnedOffNotice,
    }),
    [machine, snapshot],
  )
}
