/** The errors JavaScript itself has. Any other name is sent as `Error`: a name is free text. */
export const builtInErrorNames: readonly string[] = [
  'Error',
  'AggregateError',
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
]

/**
 * platform-storage's StorageError codes that may be sent. Reviewed one by one: none may name a health topic, so
 * `healthConsentRequired`, `aiWithdrawalRequired` and `healthErased` are left out. `restoreFollowed` only says that a pass runs again. A code that isn't here is dropped.
 */
export const reportedStorageCodes: readonly string[] = [
  'databaseDamaged',
  'databaseNewerThanApp',
  'encryptionUnavailable',
  'invalidMigrations',
  'invalidStoredKey',
  'keyMissing',
  'migrationFailed',
  'openFailed',
  'randomSourceFailed',
  'secureStoreUnavailable',
]

export const appVariants: readonly string[] = ['local', 'development', 'preview', 'production']

/** One fixed name per system: the real path holds a folder that is unique to the install. */
export const bundleNames = { iOS: 'app:///main.jsbundle', Android: 'app:///index.android.bundle' } as const

export const maxFrames = 50
export const maxWaitingReports = 10
export const pauseWhenTooManyMs = 60_000
