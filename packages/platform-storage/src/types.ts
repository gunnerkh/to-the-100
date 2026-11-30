export type SqlValue = string | number | null | Uint8Array

export type SqlParams = readonly SqlValue[]

// The only database surface the rest of the app sees. Implemented by expo-sqlite on the phone and by sql.js in tests.
export type SqlDatabase = {
  // Runs one or more statements without parameters (DDL, PRAGMA).
  execute: (sql: string) => Promise<void>
  run: (sql: string, params?: SqlParams) => Promise<void>
  getAll: <Row>(sql: string, params?: SqlParams) => Promise<Row[]>
  getFirst: <Row>(sql: string, params?: SqlParams) => Promise<Row | null>
  // Runs the task in one exclusive transaction; any thrown error rolls everything back.
  transaction: (task: (db: SqlDatabase) => Promise<void>) => Promise<void>
  close: () => Promise<void>
}

export type Migration = {
  // Consecutive, starting at 1. Never edit or reorder a migration that has shipped; add a new one.
  version: number
  name: string
  statements: readonly string[]
}

export type MigrationResult = {
  fromVersion: number
  toVersion: number
  applied: readonly string[]
}

export type SecureKeyStore = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
}

export type RandomBytes = (byteCount: number) => Uint8Array

export type StorageErrorCode =
  | 'invalidMigrations'
  | 'databaseNewerThanApp'
  | 'migrationFailed'
  | 'invalidStoredKey'
  | 'encryptionUnavailable'

// Local profile row (architecture doc, section 5.1). Booleans are stored as 0 or 1.
export type ProfileRow = {
  id: string
  birth_year: number | null
  sex: 'female' | 'male' | 'unspecified' | null
  height_cm: number | null
  wheelchair: 0 | 1 | null
  typical_day: string | null
  region: string | null
  language: string | null
  hide_weight: 0 | 1
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

// A consent decision as stored (architecture doc 5.1). `purpose` names what the user agreed to and
// `version` the exact consent text shown, so a later change of text can ask again.
export type ConsentRecord = {
  id: string
  purpose: string
  version: string
  granted: boolean
  recordedAt: string
}

// Onboarding progress, kept on the phone only. `answers` is the app's own JSON; this package does not read it.
export type OnboardingState = {
  currentStep: string
  answers: string
  completedAt: string | null
  updatedAt: string
}

// Daily check-in answers for one local day, in the backend wire format (apps/backend README, "Check-in wire
// format") in camelCase. **null means "not answered", never "no".** [], 0 and false are real answers:
// goodGroups [] = "None of these", limitAnswer false = "No", drinks 0 = "None", smokeFree false = "I slipped".
export type CheckInAnswers = {
  mood: number | null
  moodTags: readonly string[] | null
  rested: number | null
  drinks: number | null
  smokeFree: boolean | null
  goodGroups: readonly string[] | null
  limitAnswer: boolean | null
  // Only with limitAnswer true; [] = "Yes" with no chip yet (not a count).
  limitGroups: readonly string[] | null
  extras: readonly string[] | null
  // Local only: the confirmed night ending on this day (ISO 8601), card A.
  sleepStart: string | null
  sleepEnd: string | null
}

export type CheckInRecord = CheckInAnswers & {
  id: string
  // Local calendar day, "YYYY-MM-DD".
  day: string
  // Local only: when Done was tapped with at least one answer. Cleared when every answer is cleared.
  doneAt: string | null
  updatedAt: string
}

// Sync (platform-sync contracts, kept structurally the same here: platform packages do not import each other).
export type SyncOperation = 'insert' | 'update'

// A record as queued for the server: the sync fields plus the table's own wire fields, camelCase.
export type SyncPayload = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  [field: string]: unknown
}

export type SyncOutboxKey = { table: string; id: string }

export type SyncOutboxEntry = SyncOutboxKey & {
  record: SyncPayload
  operation: SyncOperation
  sequence: number
  rejections: number
  parked: boolean
}

// A check-in as it syncs (apps/backend README, "Check-in wire format"), camelCase. The local-only columns
// (sleep times, done time) are not in it and are kept when a pulled record is written.
export type CheckInSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  day: string
  mood: number | null
  moodTags: readonly string[] | null
  rested: number | null
  drinks: number | null
  smokeFree: boolean | null
  goodGroups: readonly string[] | null
  limitAnswer: boolean | null
  limitGroups: readonly string[] | null
  extras: readonly string[] | null
}

export type ProfileInput = {
  id: string
  birthYear: number | null
  sex: ProfileRow['sex']
  heightCm: number | null
  wheelchair: boolean | null
  region: string | null
  language: string | null
  hideWeight: boolean
}

// Confirmed AI meal results for one local day (architecture 5.1 `food_days`; snap-confirm 14). Chip IDs as in
// `CheckInAnswers`. `alcoholGrams` is unrounded grams of pure alcohol from confirmed drinks (snap-confirm 5.1).
export type FoodDayRecord = {
  id: string
  day: string
  goodGroups: readonly string[]
  limitGroups: readonly string[]
  // Where the latest confirmed log came from.
  source: 'tap' | 'photo' | 'voice'
  alcoholGrams: number
  // How many logs were confirmed that day.
  logCount: number
  updatedAt: string
}

// One log the user confirmed with "Looks right".
// A food day in the sync wire format: the backend `food_days` columns only. `alcoholGrams` and `logCount` stay on
// the phone (the Drinks card's "From your logs" line; apps/backend README, "Food days over sync").
export type FoodDaySyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  day: string
  goodGroups: readonly string[]
  limitGroups: readonly string[]
  source: 'tap' | 'photo' | 'voice'
}

export type FoodDayLog = {
  goodGroups: readonly string[]
  limitGroups: readonly string[]
  alcoholGrams: number
  source: 'photo' | 'voice'
}
