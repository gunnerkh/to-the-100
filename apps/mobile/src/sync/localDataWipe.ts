/**
 * The sign-out wipe (architecture 5.3.3): the database, its key, the session, the outbox and cursors (both inside the
 * database), the scheduled notifications and the app lock setting. Account deletion (5.4) uses the same wipe after the
 * server deletion.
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
 * `signOut`: sign-out and account deletion. `keepSession`: the account mismatch screen's "Delete the data on this
 * phone": the earlier account's data goes, the account that just signed in stays signed in and adopts the new database.
 * Stored as the marker's value, so an interrupted wipe finishes the same way.
 */
export type WipeMode = 'signOut' | 'keepSession'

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
   * Removes the phone-only settings kept outside the database: the app lock setting (`appLockSettingKey`). Removing one
   * that isn't there is not an error.
   * TODO(Sulaman): also empty the export folder (`cacheDirectory/export/`, F15 plan 4) once Export my data writes it.
   */
  removeDeviceSettings: () => Promise<void>
}

export type LocalDataWipeSteps = PendingWipeSteps & {
  /** Stops sync and waits for a running pass, so nothing writes to the database while it is deleted. */
  stopSync: () => Promise<void>
}

/** The app's `removeDeviceSettings` over secure storage (platform-storage's `expoSecureKeyStore` in the app). */
export const removeDeviceSettingsFrom =
  (secureStore: Pick<WipeMarkerStore, 'removeItem'>) =>
  async (): Promise<void> => {
    await secureStore.removeItem(appLockSettingKey)
  }

const finish = async ({ marker, signOut, deleteDatabase, cancelNotifications, removeDeviceSettings }: PendingWipeSteps, mode: WipeMode) => {
  if (mode === 'signOut') await signOut()
  await deleteDatabase()
  await cancelNotifications()
  await removeDeviceSettings()
  await marker.removeItem(wipePendingKey)
}

/** Runs the whole wipe in the order of architecture 5.3.3. A failure leaves the marker, so the next start retries. */
export const runLocalDataWipe = async (steps: LocalDataWipeSteps, mode: WipeMode = 'signOut'): Promise<void> => {
  await steps.marker.setItem(wipePendingKey, mode)
  await steps.stopSync()
  await finish(steps, mode)
}

/** On app start, before the database opens. Answers whether there was an interrupted wipe to finish. */
export const finishPendingWipe = async (steps: PendingWipeSteps): Promise<boolean> => {
  const pending = await steps.marker.getItem(wipePendingKey)
  if (pending === null) return false
  // Anything but `keepSession` (including a marker from a future version) signs out: the safer way to finish.
  await finish(steps, pending === 'keepSession' ? 'keepSession' : 'signOut')
  return true
}
