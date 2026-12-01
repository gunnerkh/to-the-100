// Test IDs and the development-only fake for the app lock flows (F15, decision 52: the app locks on a cold start and
// after 60 seconds or more away; story PD5). Written before the screens: Sulaman builds app lock this round.
// appLockFlows.test.ts checks these against Halimat's design, the flows and apps/mobile/src. Plan:
// docs/qa/app-lock-test-plan.md.
//
// Source: Halimat's "App lock" section in docs/design/other-screens.md ("Test IDs", new first segment `lock`).

/** Every ID in the design's App lock "Test IDs" line (other-screens, Me tab, "App lock"). */
export const appLockTestIds: readonly string[] = [
  // The lock overlay. No personal data on it, nothing from the screen under it.
  'lock.screen',
  'lock.title',
  'lock.unlock',
  'lock.stillLocked',
  'lock.needHelp',
  // The one-time notice after the phone's screen lock was removed.
  'lock.turnedOff',
  'lock.turnedOff.ok',
  // The row in Me → Privacy and data, with its state word and the "set up a screen lock first" line.
  'me.privacy.appLock',
  'me.privacy.appLock.on',
  'me.privacy.appLock.off',
  'me.privacy.appLock.needsScreenLock',
]

/** IDs that belong to app lock: a lock flow may select one only if it is on the list above. */
export const isAppLockId = (testId: string): boolean => /^lock(\.|$)/.test(testId) || /^me\.privacy\.appLock(\.|$)/.test(testId)

/**
 * App lock IDs the flows select that the app does not set yet. appLockFlows.test.ts fails when one of them appears in
 * apps/mobile/src, so each entry goes in the same change that adds the ID to the app (Sulaman's app lock PR).
 */
export const appLockIdsAwaitingApp: Readonly<Record<string, string>> = Object.fromEntries(
  appLockTestIds.map((testId) => [testId, 'App lock (PD5, Sulaman)']),
)

/**
 * Development-only links the lock flows open that the app doesn't have yet (route file under apps/mobile/src/app).
 * Ask for Sulaman (app lock test plan, finding L1):
 *   tothe100://debug/app-lock-fake?auth=succeed|cancel|cancelAutomatic[&screenLock=set|none]
 * It replaces the phone's own authentication (expo-local-authentication) with a fake, so Maestro can drive the lock
 * without a face or a finger:
 *   - succeed: every prompt succeeds at once (turning the lock on or off, Unlock, the two deletes);
 *   - cancel: every prompt is cancelled, as if the person closed it;
 *   - cancelAutomatic: the prompt the lock screen opens by itself is cancelled (so the lock screen and "Still locked"
 *     stay on screen); every prompt the person starts with a tap succeeds;
 *   - screenLock=none: the phone reports no screen lock (getEnrolledLevelAsync NONE); `set` (the default) has one.
 * Gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), then goes to Home. Unlike account-delete-fake it
 * must **survive an app restart** (the cold-start cases need it), for example in a small development-only file as the
 * dev clock does, and go with clearState. A release build never reads it. Background time is never faked: the
 * 59/60-second boundary is a unit test with a fake clock in platform-app-lock.
 */
export const appLockDebugLinksAwaitingApp: Readonly<Record<string, string>> = {
  'app-lock-fake': 'App lock fake authentication (finding L1, Sulaman)',
}

/** Values the flows may give the app-lock-fake link (see above). */
export const appLockFakeAuth = ['succeed', 'cancel', 'cancelAutomatic'] as const
export const appLockFakeScreenLock = ['set', 'none'] as const

/** Background waits in subflows/lock-away.yaml, in milliseconds. Decision 52: `appLockGraceSeconds` is 60. */
export const appLockGraceMs = 60_000

/**
 * The English the flows assert, keyed by core-i18n key. appLockFlows.test.ts checks each against `en.ts` and the
 * design (other-screens "App lock").
 */
export const appLockCopyKeys = [
  'appLock.title',
  'appLock.unlock',
  'appLock.stillLocked',
  'appLock.needsScreenLock',
  'appLock.turnedOffNotice',
  'me.privacy.appLock.helper',
] as const
