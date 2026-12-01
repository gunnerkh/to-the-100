import type { AuthOutcome, DeviceAuth } from './appLock'
import { isDebugSeedEnabled, type SeedFlags } from './debugSeed'

// Development-only link for the Maestro app lock flows (Malik's app lock test plan, L1; Maestro can't answer Face ID):
//   tothe100://debug/app-lock-fake?auth=succeed|cancel|cancelAutomatic&screenLock=set|none
//   - auth=succeed: every system prompt succeeds; cancel: every prompt is cancelled; cancelAutomatic: the prompt that
//     opens by itself when the lock screen appears is cancelled, a prompt after a tap (Unlock, the toggle, a delete)
//     succeeds, so a flow can see "Still locked" and then unlock;
//   - screenLock=set: the phone has a screen lock; none: it has none (needsScreenLock, turnedOffNotice).
// Only the prompt and the screen-lock check are fake. Time away is never faked: a flow that needs 60 s away waits.
// The route (app/debug/app-lock-fake.tsx) is gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), and the
// app reads the fake only behind the same gate (`deviceAuthFor`), so a release build never reads it. It is kept in the
// app's own storage (not the Keychain), so it survives an app restart and Maestro's clearState removes it.

export const appLockFakeStorageKey = 'tothe100.debug.app-lock-fake.v1'

export const appLockFakeAuthModes = ['succeed', 'cancel', 'cancelAutomatic'] as const
export type AppLockFakeAuth = (typeof appLockFakeAuthModes)[number]

export type AppLockFakeLink = { auth: AppLockFakeAuth; hasScreenLock: boolean }

const isAuthMode = (value: string): value is AppLockFakeAuth => (appLockFakeAuthModes as readonly string[]).includes(value)

/** The link's query values (Expo Router's search params), or null when anything is missing, unknown or repeated. */
export const parseAppLockFakeLink = (params: Record<string, string | string[] | undefined>): AppLockFakeLink | null => {
  const { auth, screenLock, ...rest } = params
  if (Object.values(rest).some((value) => value !== undefined)) return null
  if (typeof auth !== 'string' || !isAuthMode(auth)) return null
  if (screenLock !== 'set' && screenLock !== 'none') return null
  return { auth, hasScreenLock: screenLock === 'set' }
}

export const serializeAppLockFake = (link: AppLockFakeLink): string => JSON.stringify(link)

/** The stored fake, or null when there is none or it can't be read (then the real prompt is used). */
export const deserializeAppLockFake = (stored: string | null): AppLockFakeLink | null => {
  if (stored === null) return null
  try {
    const value: unknown = JSON.parse(stored)
    if (typeof value !== 'object' || value === null) return null
    const { auth, hasScreenLock } = value as Record<string, unknown>
    if (typeof auth !== 'string' || !isAuthMode(auth) || typeof hasScreenLock !== 'boolean') return null
    return { auth, hasScreenLock }
  } catch {
    return null
  }
}

const fakeOutcome = (auth: AppLockFakeAuth, isAutomatic: boolean): AuthOutcome => {
  if (auth === 'succeed') return 'success'
  if (auth === 'cancel') return 'cancelled'
  return isAutomatic ? 'cancelled' : 'success'
}

/** Device authentication that answers from the stored fake when there is one, else the real one. */
export const createFakeableDeviceAuth = (real: DeviceAuth, readFake: () => Promise<AppLockFakeLink | null>): DeviceAuth => ({
  hasScreenLock: async () => {
    const fake = await readFake()
    return fake ? fake.hasScreenLock : real.hasScreenLock()
  },
  authenticate: async (reason, options) => {
    const fake = await readFake()
    if (!fake) return real.authenticate(reason, options)
    if (!fake.hasScreenLock) return 'noScreenLock'
    return fakeOutcome(fake.auth, options?.isAutomatic ?? false)
  },
})

/** The real device authentication in every build that isn't a seeded development build: the fake is never read. */
export const deviceAuthFor = (flags: SeedFlags, real: DeviceAuth, readFake: () => Promise<AppLockFakeLink | null>): DeviceAuth =>
  isDebugSeedEnabled(flags) ? createFakeableDeviceAuth(real, readFake) : real
