import { deletionReceiptStorageKey } from '@tothe100/platform-sync'

/**
 * The sign-out wipe (architecture 5.3.3): the database, its key, the session, the outbox and cursors (both inside the
 * database), the scheduled notifications, the app lock setting and the Need help country. Account deletion (5.4) uses
 * the same wipe after the server deletion.
 *
 * A marker in secure storage is written first and cleared last. If the app stops half way, the next start finds the
 * marker and finishes the wipe before it opens the database, so a crash never leaves a bound database without a
 * session, or a key without its file.
 */
export const wipePendingKey = 'tothe100.wipe-pending.v1'

/**
 * The app lock setting in secure storage (F15 plan 3, "Storage"; local only, never synced). The wipe removes it (plan
 * E15). The onboarding answer "Lock the app" lives in the database and goes with it.
 */
export const appLockSettingKey = 'tothe100.app-lock.v1'

/**
 * The check-in day the still-pending delete reminder last showed (architecture 5.4.2 section 6, DR-F6): the unknown
 * state of "Delete my account" opens by itself at most once per check-in day. Phone only; the wipe removes it.
 */
export const deletePendingShownKey = 'tothe100.delete-pending-shown.v1'

/**
 * The Need help? country picked with "Change country" (need-help.md 11.1, test T14; architecture 5.4.2 section 8a,
 * EF4): the two-letter country code, in the same secure store as the app lock setting. No key means "Use my phone's
 * region". Phone only, never synced. The wipe removes it; "Delete my health information" keeps it (not health data).
 */
export const needHelpCountryKey = 'tothe100.need-help-country.v1'

/**
 * The app language the person chose (architecture 5.4.2 section 8b): `en`, `az` or `ja`. No key means no choice:
 * the app follows the phone. Phone only, never synced. The wipe removes it; "Delete my health information" keeps it (not health data).
 */
export const languageChoiceKey = 'tothe100.language.v1'

/** The units chosen in the app (language-and-units.md 3), one key each. Like the language: no key means the phone's region. */
export const weightUnitKey = 'tothe100.weight-unit.v1'
export const lengthUnitKey = 'tothe100.length-unit.v1'

/** "Show Extras every day" (home-and-pillars.md, "The setting"): only `on` turns it on. Phone only, like the units. */
export const extrasEveryDayKey = 'tothe100.extras-every-day.v1'

/**
 * `signOut`: sign-out. `deleteAccount`: "Delete my account", the same steps as a sign-out; when the next start has to
 * finish it, onboarding screen 1 says once that the account is deleted (`deletedNoticeKey`). `keepSession`: the account
 * mismatch screen's "Delete the data on this phone": the earlier account's data goes, the account that just signed in
 * stays signed in and adopts the new database. Stored as the marker's value, so an interrupted wipe finishes the same
 * way (an older build reads `deleteAccount` as a sign-out, which is the safe way to finish). `startOver`: "Start again"
 * when the database's key is gone (RF-191), only from the app start: the steps of a sign-out, without a notice.
 */
export type WipeMode = 'signOut' | 'deleteAccount' | 'keepSession' | 'startOver'

/**
 * Set in secure storage when the start-up wipe finished an account deletion: onboarding screen 1 shows `deletedNotice`
 * once and removes it (other-screens 3; Dr. Fatima 9.5 item 6). It holds nothing but "show once": no user id, no data.
 */
export const deletedNoticeKey = 'tothe100.deleted-notice.v1'

/**
 * Which notice onboarding screen 1 shows once after a sign-out (`account.signOut.doneNotice`) or the mismatch delete
 * (`account.mismatch.doneNotice`) (other-screens, "Sign out and the account mismatch screen"). Set after the wipe, in
 * the session or by the start-up finish, because the wipe removes an old one. Holds only the notice's name: no id, no data.
 */
export const welcomeNoticeKey = 'tothe100.welcome-notice.v1'

export type WelcomeNotice = 'signedOut' | 'mismatchDone'

const welcomeNotices: readonly WelcomeNotice[] = ['signedOut', 'mismatchDone']

/** The part of secure storage the marker needs (platform-storage's `expoSecureKeyStore` in the app). */
export type WipeMarkerStore = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

/** The steps that do not need the open app. Each one must be safe to run again after an interrupted wipe. */
export type PendingWipeSteps = {
  marker: WipeMarkerStore
  /** Signs out on this phone only. Must work offline. */
  signOut: () => Promise<void>
  /** Closes the connection if there is one, deletes the database file (and `-wal`, `-shm`), then the key. */
  deleteDatabase: () => Promise<void>
  cancelNotifications: () => Promise<void>
  /**
   * Removes the phone-only things kept outside the database: the notices of an earlier wipe, the app lock setting
   * (`appLockSettingKey`), the Need help country (`needHelpCountryKey`), the language (`languageChoiceKey`), the units (`weightUnitKey`, `lengthUnitKey`), "Show Extras every day" (`extrasEveryDayKey`) and the export folder (`cacheDirectory/export/`,
   * F15 plan 4 and E15). Removing one that isn't there is not an error.
   */
  removeDeviceSettings: () => Promise<void>
}

export type LocalDataWipeSteps = PendingWipeSteps & {
  /** Stops sync and waits for a running pass, so nothing writes to the database while it is deleted. */
  stopSync: () => Promise<void>
}

/**
 * The app's `removeDeviceSettings` over secure storage (platform-storage's `expoSecureKeyStore` in the app) and the
 * export (`endExport` from exportServices.ts in the app: its file, then its open sheet), with the Need help country. It also removes
 * the deletion receipt and the reminder's day (architecture 5.4.2 section 5), and a notice of an earlier wipe that Welcome
 * never showed, or a sign-out would say "Your account is deleted." (RF-143): one line covers every wipe path, the
 * start-up finish included. The wipe's own notice is set after this.
 */
export const removeDeviceSettingsFrom =
  (secureStore: Pick<WipeMarkerStore, 'removeItem'>, endExport: () => Promise<void> = async () => undefined) =>
  async (): Promise<void> => {
    await secureStore.removeItem(deletedNoticeKey)
    await secureStore.removeItem(welcomeNoticeKey)
    await secureStore.removeItem(appLockSettingKey)
    await secureStore.removeItem(needHelpCountryKey)
    await secureStore.removeItem(languageChoiceKey)
    await secureStore.removeItem(weightUnitKey)
    await secureStore.removeItem(lengthUnitKey)
    await secureStore.removeItem(extrasEveryDayKey)
    await secureStore.removeItem(deletionReceiptStorageKey)
    await secureStore.removeItem(deletePendingShownKey)
    await endExport()
  }

const finishBeforeMarker = async ({ signOut, deleteDatabase, cancelNotifications, removeDeviceSettings }: PendingWipeSteps, mode: WipeMode) => {
  if (mode !== 'keepSession') await signOut()
  await deleteDatabase()
  await cancelNotifications()
  await removeDeviceSettings()
}

const finish = async (steps: PendingWipeSteps, mode: WipeMode) => {
  await finishBeforeMarker(steps, mode)
  await steps.marker.removeItem(wipePendingKey)
}

/** Runs the whole wipe in the order of architecture 5.3.3. A failure leaves the marker, so the next start retries. */
export const runLocalDataWipe = async (steps: LocalDataWipeSteps, mode: WipeMode = 'signOut'): Promise<void> => {
  await steps.marker.setItem(wipePendingKey, mode)
  await steps.stopSync()
  await finish(steps, mode)
}

/** The wipe that is not finished, or null. */
export const readPendingWipe = async (marker: Pick<WipeMarkerStore, 'getItem'>): Promise<WipeMode | null> => {
  const pending = await marker.getItem(wipePendingKey)
  if (pending === null) return null
  // Anything but `keepSession` (including a marker from a future version) signs out: the safer way to finish.
  return pending === 'keepSession' || pending === 'deleteAccount' || pending === 'startOver' ? pending : 'signOut'
}

/**
 * On app start, before the database opens. Answers whether there was an interrupted wipe to finish. An account
 * deletion finished here (the person closed the app on wipe-failed) also sets `deletedNoticeKey`, before the marker is
 * cleared, so a crash in between only sets it again.
 */
export const finishPendingWipe = async (steps: PendingWipeSteps): Promise<boolean> => {
  const mode = await readPendingWipe(steps.marker)
  if (mode === null) return false
  if (mode === 'deleteAccount') {
    await finishBeforeMarker(steps, mode)
    await steps.marker.setItem(deletedNoticeKey, '1')
    await steps.marker.removeItem(wipePendingKey)
    return true
  }
  await finishBeforeMarker(steps, mode)
  if (mode !== 'startOver') await steps.marker.setItem(welcomeNoticeKey, mode === 'keepSession' ? 'mismatchDone' : 'signedOut')
  await steps.marker.removeItem(wipePendingKey)
  return true
}

/** Reads and clears the "account deleted" notice flag: true once after a start-up wipe finished an account deletion. */
export const takeDeletedNotice = async (store: Pick<WipeMarkerStore, 'getItem' | 'removeItem'>): Promise<boolean> => {
  if ((await store.getItem(deletedNoticeKey)) === null) return false
  await store.removeItem(deletedNoticeKey)
  return true
}

/** Reads and clears the sign-out or mismatch notice: the notice once after that wipe, otherwise null. */
export const takeWelcomeNotice = async (store: Pick<WipeMarkerStore, 'getItem' | 'removeItem'>): Promise<WelcomeNotice | null> => {
  const stored = await store.getItem(welcomeNoticeKey)
  if (stored === null) return null
  await store.removeItem(welcomeNoticeKey)
  return welcomeNotices.find((notice) => notice === stored) ?? null
}
