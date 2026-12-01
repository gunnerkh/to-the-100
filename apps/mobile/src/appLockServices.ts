import { expoSecureKeyStore } from '@tothe100/platform-storage'
import { authenticateAsync, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication'
import { allowScreenCaptureAsync, disableAppSwitcherProtectionAsync, enableAppSwitcherProtectionAsync, preventScreenCaptureAsync } from 'expo-screen-capture'
import { AppState, Platform } from 'react-native'
import { authOutcomeForError, type AppLockServices, type DeviceAuth } from './appLock'
import { deviceAuthFor } from './appLockFake'
import { readStoredAppLockFake } from './appLockFakeStore'
import { appSeedFlags } from './debugSeed'

// The app's wiring for app lock (F15 plan 3) over Expo's native modules. The rules are in appLock.ts.

const screenCaptureKey = 'appLock'

export const expoDeviceAuth: DeviceAuth = {
  hasScreenLock: async () => (await getEnrolledLevelAsync()) !== SecurityLevel.NONE,
  authenticate: async (reason) => {
    try {
      // The phone's passcode is always the fallback; no app PIN (plan 3).
      const result = await authenticateAsync({ promptMessage: reason, disableDeviceFallback: false })
      return result.success ? 'success' : authOutcomeForError(result.error)
    } catch {
      return 'failed'
    }
  },
}

const setSystemProtection = async (isOn: boolean): Promise<void> => {
  try {
    if (Platform.OS === 'android') {
      // FLAG_SECURE: the only reliable way to blank the recent-apps thumbnail. Screenshots are blocked too (plan 3).
      await (isOn ? preventScreenCaptureAsync(screenCaptureKey) : allowScreenCaptureAsync(screenCaptureKey))
      return
    }
    // iOS: the system blur under the app's own cover, in case the snapshot is taken before the cover is drawn.
    await (isOn ? enableAppSwitcherProtectionAsync(1) : disableAppSwitcherProtectionAsync())
  } catch {
    // The app's own cover still shows; nothing to tell the person.
  }
}

export const createAppLockServices = (): AppLockServices => ({
  store: expoSecureKeyStore,
  // A seeded development build answers from the Maestro fake when one was set (appLockFake.ts); every other build
  // never reads it.
  deviceAuth: deviceAuthFor(appSeedFlags(), expoDeviceAuth, readStoredAppLockFake),
  readClock: () => ({ wallMs: Date.now(), monotonicMs: performance.now() }),
  subscribeAppState: (listener) => {
    const subscription = AppState.addEventListener('change', listener)
    return () => subscription.remove()
  },
  setSystemProtection,
})
