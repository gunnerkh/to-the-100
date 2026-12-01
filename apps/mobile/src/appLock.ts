import { appLockClockToleranceMs, appLockGraceSeconds, appLockOnValue } from './consts'
import { appLockSettingKey, type WipeMarkerStore } from './sync'

/**
 * F15 app lock (decision 52; Hirao's F15 plan 3; other-screens "App lock" under Me; story PD5). The rules without
 * React or native modules, so the timing and the setting can be tested on their own.
 */

// ---- The setting ---------------------------------------------------------------------------------------------------

/** Secure storage (platform-storage's `expoSecureKeyStore` in the app). Local only, never synced (plan 3, Storage). */
export type AppLockSettingStore = WipeMarkerStore

/** On only when the stored value says so. The sign-out and account wipes remove the key (F12), which reads as off. */
export const readAppLockSetting = async (store: Pick<AppLockSettingStore, 'getItem'>): Promise<boolean> =>
  (await store.getItem(appLockSettingKey)) === appLockOnValue

export const writeAppLockSetting = async (store: Pick<AppLockSettingStore, 'setItem' | 'removeItem'>, isOn: boolean): Promise<void> => {
  if (isOn) await store.setItem(appLockSettingKey, appLockOnValue)
  else await store.removeItem(appLockSettingKey)
}

// ---- Device authentication -----------------------------------------------------------------------------------------

/**
 * One system prompt (Face ID, Touch ID, fingerprint or face unlock, with the phone's passcode as the fallback).
 * `noScreenLock`: the phone has no screen lock now, so there is nothing to ask for. No count of attempts: the system
 * handles repeated failures (other-screens "App lock").
 */
export type AuthOutcome = 'success' | 'cancelled' | 'failed' | 'noScreenLock'

export type DeviceAuth = {
  /** True when the phone has a screen lock (a passcode, PIN, pattern or password; biometrics optional). */
  hasScreenLock: () => Promise<boolean>
  /**
   * Shows the system prompt with `reason` as its message. Never throws: a failure is `failed`. `isAutomatic`: the prompt
   * the lock screen opens by itself (only the development fake, appLockFake.ts, tells them apart).
   */
  authenticate: (reason: string, options?: { isAutomatic: boolean }) => Promise<AuthOutcome>
}

/** The error codes of expo-local-authentication, as the outcomes the screens act on. */
export const authOutcomeForError = (error: string): AuthOutcome => {
  if (error === 'not_enrolled' || error === 'passcode_not_set' || error === 'not_available') return 'noScreenLock'
  if (error === 'user_cancel' || error === 'system_cancel' || error === 'app_cancel' || error === 'user_fallback') return 'cancelled'
  return 'failed'
}

// ---- When it locks -------------------------------------------------------------------------------------------------

/** Both clocks at one moment: the wall clock (`Date.now()`) and a monotonic one (`performance.now()`), in ms. */
export type ClockReading = { wallMs: number; monotonicMs: number }

export const appLockGraceMs = appLockGraceSeconds * 1000

/**
 * Whether the time between leaving and coming back locks the app: 60 seconds or more locks, less doesn't. When the
 * time can't be measured reliably it locks (other-screens "App lock"): the wall clock went backwards, or it shows
 * clearly less time than the monotonic clock (the phone's clock was moved back). A clock moved forward shows more time
 * away, which locks anyway.
 */
export const isAwayLongEnough = (left: ClockReading, back: ClockReading, graceMs: number = appLockGraceMs): boolean => {
  const wallMs = back.wallMs - left.wallMs
  const monotonicMs = back.monotonicMs - left.monotonicMs
  if (!Number.isFinite(wallMs) || !Number.isFinite(monotonicMs)) return true
  if (wallMs < 0) return true
  if (monotonicMs - wallMs > appLockClockToleranceMs) return true
  return wallMs >= graceMs || monotonicMs >= graceMs
}

/** React Native's app states. Only `background` starts the time away. */
export type LockAppState = 'active' | 'inactive' | 'background' | 'unknown' | 'extension'

export type AwayTracker = {
  /** Call on every app state change. True when coming back to `active` should lock. */
  change: (state: LockAppState) => boolean
  /** Forgets the time away: after a successful unlock the person is here, whatever the app state said meanwhile. */
  reset: () => void
}

/**
 * Counts the time away from the moment the app went to the background. `inactive` (the Control Centre, the
 * notification shade, a call banner, the system Face ID prompt itself) never starts it, so short interruptions that
 * leave the app visible don't lock.
 */
export const createAwayTracker = (read: () => ClockReading, graceMs: number = appLockGraceMs): AwayTracker => {
  let leftAt: ClockReading | null = null
  return {
    change: (state) => {
      if (state === 'background') {
        // The first background counts; a second one (inactive → background → background) doesn't restart the time.
        if (leftAt === null) leftAt = read()
        return false
      }
      if (state !== 'active') return false
      const from = leftAt
      leftAt = null
      return from !== null && isAwayLongEnough(from, read(), graceMs)
    },
    reset: () => {
      leftAt = null
    },
  }
}

// ---- The lock itself -----------------------------------------------------------------------------------------------

export type AppLockServices = {
  store: AppLockSettingStore
  deviceAuth: DeviceAuth
  readClock: () => ClockReading
  /** React Native's AppState `change` events. Returns the unsubscribe. */
  subscribeAppState: (listener: (state: LockAppState) => void) => () => void
  /**
   * The system's own protection while app lock is on: Android blocks screenshots and blanks the recent-apps thumbnail
   * (FLAG_SECURE); iOS blurs the app-switcher snapshot, behind the app's own cover (plan 3, privacy cover).
   */
  setSystemProtection: (isOn: boolean) => Promise<void>
}

export type AppLockSetting = 'loading' | 'on' | 'off'

/** What the screens draw. `isCovered`: the privacy cover, while app lock is on and the app isn't in front. */
export type AppLockSnapshot = {
  setting: AppLockSetting
  isLocked: boolean
  /** "Still locked. Tap Unlock to try again." after the prompt was cancelled or failed. */
  isStillLocked: boolean
  isCovered: boolean
  /** Null until checked. False: the toggle stays off and shows `needsScreenLock`. */
  hasScreenLock: boolean | null
  /** The one-time `turnedOffNotice` dialog, after app lock turned itself off. */
  showsTurnedOffNotice: boolean
}

export const initialAppLockSnapshot: AppLockSnapshot = {
  setting: 'loading',
  isLocked: false,
  isStillLocked: false,
  isCovered: false,
  hasScreenLock: null,
  showsTurnedOffNotice: false,
}

/** `needsScreenLock`: the phone has no screen lock, so the toggle stays off. `cancelled`: unchanged. */
export type SetAppLockResult = 'changed' | 'cancelled' | 'needsScreenLock' | 'saveError'

export type AppLockMachine = {
  /** Cold start: reads the setting, and when it is on, locks and opens the prompt once by itself. */
  start: () => Promise<void>
  appStateChanged: (state: LockAppState) => void
  /** The Unlock button: the prompt again. */
  unlock: () => Promise<void>
  /** The toggle (Me → Privacy and data, onboarding 9a): asks for the phone's authentication once, on and off. */
  setEnabled: (isOn: boolean, reason: string) => Promise<SetAppLockResult>
  /**
   * Before a delete or the export (B3, A12): true straight away while app lock is off, else after the prompt
   * succeeded. A phone without a screen lock turns app lock off (with the notice) and answers true: there is nothing
   * left to ask for.
   */
  confirmIdentity: (reason: string) => Promise<boolean>
  checkScreenLock: () => Promise<void>
  dismissTurnedOffNotice: () => void
  /** Stops telling `onChange` (the provider unmounted). */
  dispose: () => void
}

type MachineState = AppLockSnapshot & { appState: LockAppState; isAuthenticating: boolean }

const snapshotOf = ({ appState, isAuthenticating, ...state }: MachineState): AppLockSnapshot => ({
  ...state,
  // Not during the app's own prompt: the prompt makes the app inactive (iOS) or paused (Android's passcode screen),
  // and a cover over the screen that asked would only flicker.
  isCovered: state.setting === 'on' && appState !== 'active' && !isAuthenticating,
})

// Can't tell whether the phone has a screen lock: assume it has, so app lock stays on (fail closed). The prompt then
// answers `noScreenLock` if there really is none.
const hasScreenLockOrAssume = async (deviceAuth: DeviceAuth): Promise<boolean> => {
  try {
    return await deviceAuth.hasScreenLock()
  } catch {
    return true
  }
}

// Unreadable setting: treat as on (fail closed). Unlocking still works; a phone without a screen lock turns it off.
const readSettingOrAssumeOn = async (store: AppLockSettingStore): Promise<boolean> => {
  try {
    return await readAppLockSetting(store)
  } catch {
    return true
  }
}

export const createAppLockMachine = (services: AppLockServices, unlockReason: () => string, onChange: (snapshot: AppLockSnapshot) => void): AppLockMachine => {
  const tracker = createAwayTracker(services.readClock)
  let state: MachineState = { ...initialAppLockSnapshot, appState: 'active', isAuthenticating: false }
  let isDisposed = false

  const update = (patch: Partial<MachineState>) => {
    state = { ...state, ...patch }
    if (!isDisposed) onChange(snapshotOf(state))
  }

  const authenticate = async (reason: string, isAutomatic = false): Promise<AuthOutcome> => {
    // One prompt at a time: a second tap while the system prompt is up does nothing.
    if (state.isAuthenticating) return 'cancelled'
    update({ isAuthenticating: true })
    let outcome: AuthOutcome
    try {
      outcome = await services.deviceAuth.authenticate(reason, { isAutomatic })
    } catch {
      outcome = 'failed'
    }
    update({ isAuthenticating: false })
    // The person just proved it's them: time "away" during the prompt (Android's passcode screen) doesn't count.
    if (outcome === 'success') tracker.reset()
    return outcome
  }

  const turnOffWithoutScreenLock = async () => {
    update({ setting: 'off', isLocked: false, isStillLocked: false, hasScreenLock: false, showsTurnedOffNotice: true })
    await writeAppLockSetting(services.store, false).catch(() => undefined)
  }

  const promptUnlock = async (isAutomatic: boolean) => {
    const outcome = await authenticate(unlockReason(), isAutomatic)
    if (!state.isLocked) return
    if (outcome === 'success') {
      update({ isLocked: false, isStillLocked: false })
      return
    }
    if (outcome === 'noScreenLock') {
      await turnOffWithoutScreenLock()
      return
    }
    // Cancelled or failed: the calm line, no count. The system handles repeated failures.
    update({ isStillLocked: true })
  }

  // Called with the lock screen already showing, so nothing under it is visible while the checks run.
  const checkThenPrompt = async () => {
    const hasScreenLock = await hasScreenLockOrAssume(services.deviceAuth)
    if (!hasScreenLock) {
      await turnOffWithoutScreenLock()
      return
    }
    update({ hasScreenLock })
    await promptUnlock(true)
  }

  const lock = async () => {
    // Already locked (the prompt was cancelled earlier): no second prompt by itself.
    if (state.isLocked) return
    update({ isLocked: true, isStillLocked: false })
    await checkThenPrompt()
  }

  const checkStillHasScreenLock = async () => {
    const hasScreenLock = await hasScreenLockOrAssume(services.deviceAuth)
    if (!hasScreenLock && state.setting === 'on') await turnOffWithoutScreenLock()
  }

  return {
    start: async () => {
      const isOn = await readSettingOrAssumeOn(services.store)
      if (!isOn) {
        update({ setting: 'off' })
        return
      }
      // A cold start always locks.
      update({ setting: 'on', isLocked: true, isStillLocked: false })
      await checkThenPrompt()
    },
    appStateChanged: (appState) => {
      const shouldLock = state.setting === 'on' && tracker.change(appState)
      update({ appState })
      if (appState !== 'active' || state.setting !== 'on') return
      if (shouldLock) {
        void lock()
        return
      }
      // Back within the minute: no lock, but the screen lock may have been removed meanwhile.
      if (!state.isAuthenticating) void checkStillHasScreenLock()
    },
    unlock: async () => {
      if (state.isLocked) await promptUnlock(false)
    },
    setEnabled: async (isOn, reason) => {
      const hasScreenLock = await hasScreenLockOrAssume(services.deviceAuth)
      update({ hasScreenLock })
      if (isOn && !hasScreenLock) return 'needsScreenLock'
      if (hasScreenLock) {
        const outcome = await authenticate(reason)
        if (outcome === 'noScreenLock') {
          update({ hasScreenLock: false })
          if (isOn) return 'needsScreenLock'
          // Turning off without a screen lock: nothing to ask for, so it just turns off.
        } else if (outcome !== 'success') {
          return 'cancelled'
        }
      }
      try {
        await writeAppLockSetting(services.store, isOn)
      } catch {
        return 'saveError'
      }
      update({ setting: isOn ? 'on' : 'off' })
      return 'changed'
    },
    confirmIdentity: async (reason) => {
      if (!(await readSettingOrAssumeOn(services.store))) return true
      const outcome = await authenticate(reason)
      if (outcome === 'noScreenLock') {
        await turnOffWithoutScreenLock()
        return true
      }
      return outcome === 'success'
    },
    checkScreenLock: async () => {
      update({ hasScreenLock: await hasScreenLockOrAssume(services.deviceAuth) })
    },
    dismissTurnedOffNotice: () => update({ showsTurnedOffNotice: false }),
    dispose: () => {
      isDisposed = true
    },
  }
}
