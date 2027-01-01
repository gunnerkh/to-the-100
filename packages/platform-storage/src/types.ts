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
  // Closing a closed database is not an error. A close that fails leaves it open, so it can be tried again.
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
  /** Removing a key that is not there is not an error. */
  removeItem: (key: string) => Promise<void>
}

export type RandomBytes = (byteCount: number) => Uint8Array

export type StorageErrorCode =
  | 'invalidMigrations'
  | 'databaseNewerThanApp'
  | 'migrationFailed'
  | 'invalidStoredKey'
  // The phone gave too few random bytes for a new key. Nothing is stored; trying again can help.
  | 'randomSourceFailed'
  // MOB-006: SQLite's error 11 or 26 when the schema is read: page 1 is damaged, or the key is another one.
  | 'databaseDamaged'
  // RF-191: a database is on the phone, but its key is gone for good. Never used for a key that can't be read right now.
  | 'keyMissing'
  // RF-191: Android's Keystore doesn't work right now, so secure storage was not touched. Trying again can help.
  | 'secureStoreUnavailable'
  | 'encryptionUnavailable'
  // Decision 44: an AI-logging grant needs a granted health-data consent first. RF-248, RF-250: so does every health answer.
  | 'healthConsentRequired'
  // Dr. Fatima's ruling (30 Nov 2026): withdrawing the health-data consent must also withdraw AI logging; use
  // withdrawHealthConsent, which records both rows together.
  | 'aiWithdrawalRequired'
  | 'openFailed'
  // RF-131: the health data was erased while a sync pass ran, so its write was refused (healthEraseGuard.ts).
  | 'healthErased'
  // Another sync pass followed a restore of the server since this one began (architecture 5.3.12).
  | 'restoreFollowed'

/**
 * Why a save of health information was refused, for the one message the person gets (docs/design/README.md 7.1). A page gets it
 * with `healthSaveRefusalOf(error)` (healthSave.ts).
 * - `healthOff`: the answer is "no" (`common.notSaved.healthOff`)
 * - `agreementNeeded`: it must be asked again, or was never answered (`common.notSaved.agreementNeeded`)
 * - `updateFirst`: this app's text is too old to ask with (`common.notSaved.updateFirst`)
 */
export type HealthSaveRefusal = 'healthOff' | 'agreementNeeded' | 'updateFirst'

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
  // The phone that recorded the decision (sync_state device id); null for rows written before sync knew it.
  deviceId?: string | null
  // The language of the screen a health-data decision was made on (architecture 13.4, C4). Null for the other purposes
  // and for rows from before it was stored.
  language?: ConsentLanguage | null
}

// A stored decision, with what the server needs to place it between those of another phone (RF-226, architecture 5.3.13).
// All three are null for rows from before they were stored.
export type StoredConsent = ConsentRecord & {
  // This phone's clock at the answer, moved if needed to stay after this phone's earlier answers.
  phoneDecidedAt: string | null
  // The phone had received every decision the server stored up to this time. Text with six decimals: a Date would cut them.
  madeAfter: string | null
  // The other decision, when the server couldn't tell which of the two came first: the "no" of the two counts.
  orderUnknownWith: string | null
}

export type ConsentLanguage = 'en' | 'az' | 'ja'

// A consent decision as pushed to the server's append-only `consents` table (apps/backend migration
// 20261128100100), camelCase. `purpose` is the server's snake_case name ("aiLogging" -> "ai_logging"); the server
// stamps `updated_at` itself, so `updatedAt` is only the provisional device time.
export type ConsentSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  purpose: string
  // Only buddy_sharing rows carry an item. The phone does not record those yet and does not store pulled ones.
  item: string | null
  consentVersion: string
  granted: boolean
  decidedAt: string
  language: ConsentLanguage | null
  phoneDecidedAt: string | null
  madeAfter: string | null
  // Only in records from the server, which alone sets it. Left out: a server from before it.
  orderUnknownWith?: string | null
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
  // The night ending on this day (ISO 8601), card A. Only times the person confirmed.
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
  // Local only: the person removed the times this night had, here or on another phone. Only there when true.
  sleepCleared?: true
  // A confirmed log filled in the number of drinks, here or on another phone, and the person hasn't answered since (RF-212). It
  // syncs with its number (RF-312). Only there when true.
  drinksFromLog?: true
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
  // The server's `updated_at` from before a restore, for a row sent again after it, or the oldest time for a one-time setup
  // copy (architecture 5.3.12). Else null.
  originalStamp: string | null
}

// A check-in as it syncs (apps/backend README, "Check-in wire format"), camelCase. `doneAt` syncs since
// migration 7 (architecture 5.3.4 decision 9; backend 20261207100000), the sleep times since migration 21.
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
  // When Done was tapped (ISO 8601), null when not done.
  doneAt: string | null
  // The confirmed sleep times (RF-210 part S), always both or neither. Null: cleared, or never confirmed. Left out: the
  // sender doesn't say (this phone didn't change them, or an app or server from before they synced), so saved times stay.
  sleepStart?: string | null
  sleepEnd?: string | null
  // The person removed the times this night had, so older ones don't come back: from before they synced (RF-227), or from
  // another phone after a restore of the server (architecture 5.3.12). With empty times only, and never false.
  sleepCleared?: boolean
  // A confirmed log filled in `drinks` (RF-212, RF-267). Null: the person's own answer, or no number. Always with `drinks`.
  drinksFromLog?: true | null
  // Only in what this phone sends (RF-312). With `drinks`: the number it was showing before the first change that isn't sent
  // yet, -1 for none, -2 for a row sent again after a restore. Null: not known, a change from before this.
  drinksSeen?: number | null
  // Only in what this phone sends: the food groups of a new log. The server adds them to the day's answers.
  logGoodGroups?: readonly string[] | null
  logLimitGroups?: readonly string[] | null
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
  // Another phone logged food or drink that day too, or may have (RF-157). Its grams of alcohol are not known here.
  loggedOnOtherPhone: boolean
  updatedAt: string
}

// One log the user confirmed with "Looks right".
// A food day in the sync wire format: the backend `food_days` columns only. `alcoholGrams`, `logCount` and
// `loggedOnOtherPhone` stay on the phone (the Drinks card's "From your logs" line; apps/backend README, "Food days over sync").
export type FoodDaySyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  day: string
  goodGroups: readonly string[]
  limitGroups: readonly string[]
  // Null only on a tombstone, which keeps no content (architecture 5.3.5).
  source: FoodDayRecord['source'] | null
  // Only in what the server sends (RF-267): more than one phone logged this day. Missing = a server from before the column.
  severalPhones?: boolean
}

export type FoodDayLog = {
  goodGroups: readonly string[]
  limitGroups: readonly string[]
  alcoholGrams: number
  source: 'photo' | 'voice'
}

// ---- Weekly review (migration 6; docs/design/weekly-review.md Build notes; architecture 5.3.4) ----------------

// Called inside the write's transaction with the record as it should be on the server (wire fields, camelCase),
// after the repository queued it in sync_outbox. Optional; the outbox entry does not depend on it.
export type RecordChangeHook = (
  transaction: SqlDatabase,
  change: { table: string; record: SyncPayload; operation: SyncOperation },
) => Promise<void>

export type WriteOptions = {
  updatedAt: string
  // The ID for a new record. An existing live record keeps its ID.
  newId: () => string
  // This install's device id, written to device_id for sync. Left unchanged when not given.
  deviceId?: string | null
  // RF-101: the health erase count (`readHealthEraseCount`) read before the data this write is based on. When given and
  // an erase committed since, nothing is written, checked inside the write's own transaction. The answer tables and focus
  // then throw `healthErased` (`isHealthErasedError`), so the caller can save only the new answer (RF-165); the daily
  // score and the automatic focus days are skipped.
  unlessHealthErasedSince?: number
}

// One review week's answers (`weekly_answers`). **null = not answered or not shown, never "no".** 0 is an answer.
export type WeeklyAnswers = {
  socialDays: number | null
  // 0 in person, 0.5 about half and half, 1 by phone or video (H1). Null when not answered or socialDays is 0.
  callShare: number | null
  strengthDays: number | null
  sittingHours: number | null
  tvHours: number | null
  cigarettes: number | null
}

export type WeeklyAnswersRecord = WeeklyAnswers & {
  id: string
  // Review day − 6, "YYYY-MM-DD".
  weekStart: string
  // "Save my week" (ISO time). Set once, never cleared (H5).
  completedAt: string | null
  updatedAt: string
}

export type PeriodicAnswerType = 'who5' | 'purpose' | 'close_people' | 'groups' | 'waist' | 'weight'

export type PeriodicAnswer = {
  answerType: PeriodicAnswerType
  // Local day answered, "YYYY-MM-DD".
  answeredOn: string
  // WHO-5 raw 0-25; purpose average 1-4; close people 0, 1, 3 or 6; groups 1 or 0; waist cm; weight kg.
  value: number
  // WHO-5: five answers 0-5; purpose: the two answers 1-4. Null for single answers.
  itemAnswers: readonly number[] | null
}

export type PeriodicAnswerRecord = PeriodicAnswer & {
  id: string
  updatedAt: string
  /** Only on a weight whose date was certainly wrong (RF-286). */
  dateWasWrong?: true
}

export type FocusInput = {
  // Review day + 1, "YYYY-MM-DD".
  weekStart: string
  pillar: string
  // Focus library id (≤ 64 characters), never translated text.
  action: string
  progressDays: number
  dismissedPillars: readonly string[]
  /**
   * The first check-in day the action counts after a mid-week change (K2, architecture 5.3.6), "YYYY-MM-DD", from
   * `weekStart` to 9 days after it. null: the whole week counts. Left out in `saveFocus`: a new week's row gets null and
   * an existing row keeps its value. `listFocus` always returns it.
   */
  countsFrom?: string | null
}

export type FocusRecord = FocusInput & { id: string; updatedAt: string }

export type FocusDaySource = 'tap' | 'automatic'

/** One counted focus day to store (architecture 5.3.6). The same shape as core-scoring's `NewFocusDay`. */
export type FocusDayInput = {
  /** The focus row's `week_start`. */
  weekStart: string
  /** The counted check-in day, from `weekStart` to 9 days after it. */
  day: string
  /** The focus library id, as in `focus.action` (never translated text, at most 64 characters). */
  action: string
  source: FocusDaySource
  /** The check-in day the row was written: the day itself for `automatic`, the day or the day after for `tap`. */
  markedOn: string
}

/** A live `focus_days` row. The same shape as core-scoring's `FocusDay`, plus `updatedAt`. */
export type FocusDayRecord = FocusDayInput & { id: string; updatedAt: string }

// The weekly review tables in the sync wire format (backend `weekly_answers`, `periodic_answers`, `focus`,
// camelCase). Every column of the three local tables syncs: none is local only.
type SyncRecordFields = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
}

export type WeeklyAnswersSyncRecord = SyncRecordFields &
  WeeklyAnswers & {
    // Review day − 6.
    weekStart: string
    completedAt: string | null
  }

// Null in answerType, answeredOn and value only on a tombstone, which keeps no content (architecture 5.3.5).
export type PeriodicAnswerSyncRecord = SyncRecordFields & {
  answerType: PeriodicAnswerType | null
  answeredOn: string | null
  value: number | null
  itemAnswers: readonly number[] | null
  /** A weight whose date was certainly wrong (RF-286). Left out when not: that never takes a yes back. */
  dateWasWrong?: true
}

// Null in pillar and action only on a tombstone (architecture 5.3.5).
export type FocusSyncRecord = SyncRecordFields & {
  weekStart: string
  pillar: string | null
  action: string | null
  /**
   * Not sent since RF-23 (the server drops `focus.progress_days`; unused since #284). Optional so a pulled record with or
   * without it fits; stored as 0 when missing. The local column stays (default 0, Hirao Q4).
   */
  progressDays?: number
  dismissedPillars: readonly string[]
  /** Optional so a record from an older wire validator still fits; stored as null when it is missing. */
  countsFrom?: string | null
}

// Null in every content field only on a tombstone, which keeps no content (architecture 5.3.5): focus_days has no
// natural key, so the week and the day are content too.
export type FocusDayRowSyncRecord = SyncRecordFields & {
  weekStart: string | null
  day: string | null
  action: string | null
  source: FocusDaySource | null
  markedOn: string | null
}
