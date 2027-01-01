import { checkInDayFor } from '@tothe100/core-scoring'
import type { AuthService } from '@tothe100/platform-auth'
import {
  bindAccount,
  clearFirstScoreMark,
  correctFutureStamps,
  createCheckInRepository,
  createConsentSyncRepository,
  createFocusDaysRepository,
  createFocusRepository,
  createFoodDayRepository,
  createHealthNumberSettingsRepository,
  createHealthNumbersRepository,
  createPeriodicAnswersRepository,
  createProfileRepository,
  createHealthWeightRepository,
  createReviewDaysRepository,
  createScoreSnapshotRepository,
  createSetupAnswersRepository,
  countHeldReviewDay,
  countHeldSetupAnswers,
  countSleepTimesToCompare,
  countWaitingReviewDays,
  profileCopyPendingKey,
  queueFirstScoreEvent,
  tobaccoCopyPendingKey,
  createSyncOutboxRepository,
  createSyncStateRepository,
  createTobaccoRepository,
  createUserSettingsRepository,
  createWeeklyAnswersRepository,
  createHealthEraseGuard,
  expireScoreChanges,
  createHealthEraseStore,
  firstFullPullKey,
  followServerRestore,
  healthRevealingEventNames,
  localHealthTables,
  markOtherAccountSeen,
  readFirstScoreMark,
  readHealthEraseCount,
  readHealthConsentFacts,
  storeConsentFloors,
  storeConsentsReadUpTo,
  readOtherAccountSeen,
  readSyncedProvider,
  setupAnswersCopiedKey,
  isOutdatedPassError,
  runPendingVacuum,
  storeFirstScoreMark,
  syncedProviderKey,
  syncedUserIdKey,
  type AccountBindingResult,
  type CheckInRepository,
  type FocusDaysRepository,
  type FocusRepository,
  type FoodDayRepository,
  type HealthNumberSettingsRepository,
  type HealthNumbersRepository,
  type PeriodicAnswersRepository,
  type ProfileRepository,
  type CheckHealthAgreement,
  type RecordChangeHook,
  type ScoreSnapshotRepository,
  type HealthWeightRepository,
  type ReviewDaysRepository,
  type SetupAnswersRepository,
  type SqlDatabase,
  type SyncStateRepository,
  type TobaccoRepository,
  type WeeklyAnswersRepository,
} from '@tothe100/platform-storage'
import {
  completePendingHealthErase,
  countUnsyncedChanges,
  createHealthEraseAwareSync,
  createSupabaseAccountServer,
  createSupabaseTransport,
  createMemoryOutbox,
  createSyncClient,
  deleteHealthData,
  fetchHealthConsentFloors,
  finishAccountDeletionOnStart,
  hasPendingAccountDeletion,
  pendingAccountDeletion,
  isRetryableSyncError,
  keepAccount,
  readHealthImportFloor,
  syncTables,
  SyncTransportError,
  onlyForMemoryStore,
  type AccountDeletionReceiptDeps,
  type AccountDeletionServer,
  type AccountDeletionStartCheck,
  type DeleteHealthDataResult,
  type DeletionReceiptCrypto,
  type DeletionReceiptStore,
  type EdgeFunctionCaller,
  type HealthEraseDeps,
  type HealthEraseLocal,
  type PendingHealthErase,
  type HealthEraseServer,
  type HealthImportFloor,
  type KeepAccountResult,
  type PendingAccountDeletion,
  type Outbox,
  type PushRejection,
  type RefreshSession,
  type RpcCaller,
  type SyncClient,
  type SyncStore,
  type SyncClientOptions,
  type SyncRunResult,
  type SyncTable,
  type UnsyncedChanges,
} from '@tothe100/platform-sync'
import { healthAgreementCheck, isHealthConsentOnIn } from '../healthConsent'
import { carriedHealthEraseState, carryHealthErase, dropCarriedHealthErase, mayCarryHealthErase, readCarriedHealthErase } from './carriedHealthErase'
import { createDrinkDays, type DrinkDays } from './drinkDays'
import { runLocalDataWipe, type PendingWipeSteps, type WipeMode } from './localDataWipe'
import { createOutboxAdapter, createSyncStoreAdapter, cursorKey, fullPullKey, localSyncTables, pullTablesFor } from './syncAdapters'
import { createSyncScheduler, type SyncScheduler, type SyncSchedulerOptions, type SyncTrigger } from './syncScheduler'

/**
 * Tables with a local copy, pulled in every build, in the order a pass pulls them. `weekly_review_state` is local only.
 * `user_settings` (the consent market) and then `consents` come first (platform-sync's `firstTables`, architecture
 * 13.4 "Sync order as built"), so a second phone knows the market and the user's decisions before anything else.
 * `score_snapshots` comes before `health_daily`: a replaced weight is emptied only once the scores that used it are saved.
 * `food_days` comes before `checkins`, so a pull that stops never leaves a drinks answer without the day's meals (RF-157).
 * `health_number_settings` comes before `health_numbers`, so a blood sugar number never arrives without "Leave blood sugar
 * out of my score" (RF-264). The sync client keeps these three pairs in order in the push too.
 */
export const appPullTables: readonly SyncTable[] = [
  'user_settings',
  'consents',
  'profile',
  'food_days',
  'checkins',
  'health_number_settings',
  'health_numbers',
  'weekly_answers',
  'periodic_answers',
  'tobacco',
  'focus',
  'focus_days',
  'score_snapshots',
  'health_daily',
  'setup_answers',
  'review_days',
]

/**
 * The complement of `appPullTables`: local tables whose live rows (`deleted = 0`) never reach the server, so a sign-out
 * loses them and the warning counts them (architecture 5.3.3). Add a table here when it stores user records before its
 * sync exists; remove it when it joins `appPullTables`. Empty since the tobacco row syncs (architecture 6.3). A held
 * onboarding copy is counted separately (`countHeldOnboardingCopies`).
 */
export const localOnlyRecordTables: readonly string[] = []

/** The onboarding copies held until the first complete pull (architecture 6.3): their mark and their table. */
const heldOnboardingCopies = [
  { key: tobaccoCopyPendingKey, table: 'tobacco' },
  { key: profileCopyPendingKey, table: 'profile' },
] as const

/**
 * Held onboarding copies whose row is still live (Malik, #273). A held copy is in neither the outbox nor
 * `localOnlyRecordTables`, so the sign-out counts it here, before the wipe removes it (Dr. Fatima's condition 2):
 * - health-data consent **off**: no pass pulls, so it stays held for good. `SignOutCheck.heldOnPhone` is set and the
 *   warning shows `account.unsynced.heldLine`, which names the consent as the cause; it is not counted in `stuck`.
 * - consent **on**: the first complete pass has not run yet (offline, say). That pass settles it and the next pushes
 *   it, so Try again helps: it is counted in `pending`.
 * A stale mark (its row gone or a tombstone) counts nothing.
 * The setup answers and a setup review day that wait for their one-time copy (RF-210) count the same way, each on its own.
 */
export const countHeldOnboardingCopies = async (db: SqlDatabase): Promise<number> => {
  let held = 0
  for (const { key, table } of heldOnboardingCopies) {
    const row = await db.getFirst<{ n: number }>(
      `SELECT count(*) AS n FROM ${table} WHERE deleted = 0 AND id = (SELECT value FROM sync_state WHERE key = ?)`,
      [key],
    )
    held += row?.n ?? 0
  }
  return held + (await countHeldSetupAnswers(db)) + (await countHeldReviewDay(db))
}

export const parkedEventName = 'sync_change_parked'

/**
 * The product events the app sends (RF-22, Hirao's names; server allow-list `private.event_names`, RF-18). Each is a
 * name and a time only: no table, value, score or answer. All five show the person stored health data, so "Delete my
 * health information" drops them from the outbox (platform-storage `healthRevealingEventNames`) and the server refuses
 * them from a push with an old health epoch. Every push carries the epoch (`createSupabaseTransport`'s `healthEpoch`).
 * `reading_saved` is sent by the health number entry (healthNumberServices.ts), with no fields.
 */
export const productEventNames = ['first_score_seen', 'checkin_completed', 'weekly_review_completed', 'focus_day_counted', 'reading_saved'] as const

export type ProductEventName = (typeof productEventNames)[number]

const healthRevealingEvents: ReadonlySet<string> = new Set(healthRevealingEventNames)

/** Sent at most once per install (a sync_state mark), however often the screen is shown. */
const onceEvents: ReadonlySet<ProductEventName> = new Set(['first_score_seen'])

const eventSentKey = (name: ProductEventName) => `event.sent.${name}`

/**
 * RF-100 (first-score-seen.md FS1): the "first score seen" mark kept before an account exists is dropped, never sent,
 * once its check-in day is more than this many days before today's (Dr. Fatima's ruling, 14 Dec 2026).
 */
export const firstScoreMarkLimitDays = 7

const dayMs = 86_400_000

// Whole days from one "YYYY-MM-DD" to another; NaN when either is not a day.
const daysBetween = (from: string, to: string): number => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs

const eventRecord = (
  name: string,
  { newId, now, appVersion, deviceId }: Pick<AppSyncDependencies, 'newId' | 'now' | 'appVersion'> & { deviceId: string },
) => {
  const at = now().toISOString()
  return { id: newId(), updatedAt: at, deleted: false, deviceId, name, occurredAt: at, appVersion: appVersion.slice(0, 16) }
}

/** What the weekly review and Home's focus card show: a pull of any of these reloads them. */
export const weeklyReviewSyncTables: readonly SyncTable[] = ['weekly_answers', 'periodic_answers', 'focus', 'focus_days', 'health_daily']

const syncTableNames: ReadonlySet<string> = new Set(syncTables)

/**
 * The synced tables "Delete my health information" empties: platform-storage's `localTableClasses` of class `health`
 * that sync (`weekly_review_state` is local only). Derived, so a new health table can't be missed (RF-20). After an
 * erase, on this phone or followed from another one, their listeners fire so every screen reloads.
 */
export const healthEraseSyncTables: readonly SyncTable[] = localHealthTables.filter((table): table is SyncTable => syncTableNames.has(table))

/** The tobacco row (the quit plan, architecture 6.3): a pull of it reloads the plan, Home and the check-in. */
export const quitPlanSyncTables: readonly SyncTable[] = ['tobacco']

/**
 * The profile (RF-89): a pull of it reloads what the screens read through the onboarding answers (birth year, sex,
 * height, wheelchair, hide weight) and the weekly review's typical day.
 */
export const profileSyncTables: readonly SyncTable[] = ['profile']

/** The alcohol answer and the main focus (RF-210): a pull or the one-time copy reloads the onboarding answers. */
export const setupAnswersSyncTables: readonly SyncTable[] = ['setup_answers']

/** The weekly review day (RF-210): a pull, its one-time copy or a refused change reloads it. */
export const reviewDaysSyncTables: readonly SyncTable[] = ['review_days']

/** The confirmed meal logs behind the check-in's Food and Drinks cards. */
export const mealLogSyncTables: readonly SyncTable[] = ['food_days']

/** One listener for several synced tables. The returned function unsubscribes it from all of them. */
export const onAnyTableChanged =
  (sync: Pick<AppSync, 'onTableChanged'>, tables: readonly SyncTable[]) =>
  (listener: () => void): (() => void) => {
    const unsubscribes = tables.map((table) => sync.onTableChanged(table, listener))
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }

export type AppSyncBackend = {
  auth: AuthService
  rpc: SessionRpcCaller
  /** Edge functions as the signed-in user (`delete-account`). Throws when offline. Without it account deletion fails. */
  invoke?: SessionEdgeFunctionCaller
  /**
   * Edge functions with the publishable key, no session (architecture 5.4.2 section 3): `account-deletion-status` goes here,
   * so it works after the session died and the gateway logs never link the receipt to a user. Default: `invoke`.
   */
  anonInvoke?: EdgeFunctionCaller
}

/** The deletion receipt's app ports (architecture 5.4.2 section 1). Hosted builds only; the phone-only build has none. */
export type AppDeletionReceipts = {
  store: DeletionReceiptStore
  crypto: DeletionReceiptCrypto
  refreshSession: RefreshSession
}

export type AppSyncDependencies = {
  db: SqlDatabase
  /**
   * The same database behind the account gate (`accountGate.ts`, RF-126), for the repositories screens use. Whatever a
   * pass touches, the binding, the erase, the export and the wipe keep `db`. Default: `db`.
   */
  personalDb?: SqlDatabase
  /** The account gate's `run`, for `recordEvent` and the person's own health erase, each as one piece of work. Default: runs at once. */
  runPersonal?: <T>(work: () => Promise<T>) => Promise<T>
  /** `null` when this build has no backend configured: nothing syncs, and nothing is sent anywhere. */
  backend: AppSyncBackend | null
  /**
   * The health-data consent is on: the latest local decision is a grant that still counts (compliance 3.3; RF-127,
   * `healthConsent.ts`). Without it nothing syncs, except consent decisions and the consent market, both ways
   * (consentsOnlyOutbox): a withdrawal must reach the server so `ai-extract` stops too.
   */
  hasHealthConsent: () => Promise<boolean>
  /** The phone's region: decides which agreement text a refused save is about when no country is saved (RF-250). Left out: not known (tests). */
  region?: string | null
  /** The latest product-improvement consent is a grant; product events are only queued then. */
  allowsProductEvents: () => Promise<boolean>
  /** False when the phone reports no connection ("Delete my account" asks first, E9). Default: online. */
  isOnline?: () => Promise<boolean>
  appVersion: string
  /** The commit this build was made from. A new one is an app update too: test builds keep their version. None in a local build. */
  buildCommit?: string
  newId: () => string
  now: () => Date
  scheduler?: Partial<Omit<SyncSchedulerOptions, 'run' | 'canSync' | 'onResult'>>
  /**
   * The wipe steps that act outside this database (architecture 5.3.3): the wipe marker in secure storage, deleting the
   * database file and key, cancelling notifications. Without them `wipe` refuses. Sign-out comes from `backend.auth`.
   */
  localData?: Omit<PendingWipeSteps, 'signOut'> & {
    /** Called before the first step of every wipe, whatever started it (RF-140), and at its end (RF-145). */
    onStart?: (mode: WipeMode) => void
    onFinish?: () => void
    onFail?: () => void
    /**
     * After `onStart`, and before a wipe can fail or finish: whether a health erase, of any account, may still have to be
     * sent from this phone. True also when that can't be told (RF-183).
     */
    onEraseChecked?: (mayWait: boolean) => void
  }
  /**
   * Ends a running export: its file, and then its open sheet. Called after every health erase that changed this phone, its
   * own or one learned from the server (RF-178), because the file holds what was just deleted. A failure is ignored.
   * `serverErased`: the server confirmed this phone's own erase, so a file with the server's copy from before is old (RF-181).
   */
  endExport?: (cause?: 'serverErased') => Promise<void>
  /**
   * Deletes the meal photo files left on this phone. Called when it follows an erase from another phone (RF-182): there is
   * no screen for that. This phone's own erase does it on its screen, which says when a photo stays. Never throws.
   */
  clearPhotoFiles?: () => void
  /** How long the last pass before a sign-out may take. Default 15 seconds. */
  signOutSyncLimitMs?: number
  /** Given whenever a backend is configured; without it "Delete my account" keeps the phone-only path. */
  deletionReceipts?: AppDeletionReceipts
  /** The limit of the status call and the refresh in the pending checks. Default 5 seconds (platform-sync). */
  deletionStatusTimeoutMs?: number
}

/**
 * Who the phone's database belongs to, for the signed-in account (architecture 5.3.3). `adopted`: it had no owner and
 * now belongs to this account (the first sign-in pushes everything queued before it). `bound`: it already belonged to
 * this account. `otherAccount`: it belongs to someone else; nothing syncs.
 */
export type AccountBinding = AccountBindingResult

/**
 * What the sign-out screen needs after the last pass: the warnings' two counts (architecture 5.3.3, decided 4 Dec,
 * item 2; platform-sync), and whether a "Delete my health information" still has to reach the server (F15 E2). The
 * wipe carries that erase to the next sign-in on this phone (`carriedHealthErase.ts`).
 */
export type SignOutCheck = UnsyncedChanges & {
  healthErasePending: boolean
  /**
   * Onboarding copies are held on this phone because the health-data consent is off (`countHeldOnboardingCopies`): they
   * never reach the account, and the wipe deletes them. A flag, not a count (Halimat, #273).
   */
  heldOnPhone: boolean
}

/**
 * What "Export my data" reads. `invoke` calls `export-data` as the signed-in owner of this database, else null.
 * Another account's export is refused (`OtherAccountError`), not written without the server's copy (RF-126).
 */
export type ExportSources = {
  db: SqlDatabase
  invoke: EdgeFunctionCaller | null
  /** Sends a health erase that still waits for the server, also one carried over a sign-out (RF-181). Can take long offline. */
  sendWaitingErase: () => Promise<unknown>
}

/**
 * The server side of "Delete my account" for platform-sync's `deleteAccountOnServerResult`. `server` is built for the
 * database's bound owner, signed in or not (architecture 5.4.2 section 4); `receipts` only in hosted builds.
 */
export type AccountDeletionDeps = {
  server: AccountDeletionServer | null
  isOnline: () => Promise<boolean>
  receipts?: AccountDeletionReceiptDeps
}

/** Another account is, or was last, signed in on this phone: the data may not be read for them (RF-126). */
export class OtherAccountError extends Error {
  constructor() {
    super('The information on this phone belongs to another account')
    this.name = 'OtherAccountError'
  }
}

/**
 * A sync pass did not run because this phone's health erase has not reached the server yet (F15 5.3, E2). Waiting consent
 * answers and the country were still sent (RF-136).
 */
export class HealthErasePendingError extends Error {
  constructor() {
    super('The server health erase is still pending')
    this.name = 'HealthErasePendingError'
  }
}

/**
 * RF-126 (architecture 5.3.3, "the account gate"): whether this phone's data may be shown and changed now, and whether a
 * session is stored on the phone (the mismatch screen's words).
 */
export type AccountAnswer = { state: 'open' | 'otherAccount'; isSignedIn: boolean }

export type AppSync = {
  request: (trigger: SyncTrigger) => void
  /** Called after sync wrote check-ins, so the check-in screens can reload. Returns an unsubscribe. */
  onCheckInsChanged: (listener: () => void) => () => void
  /** Called after sync wrote records of `table`. Returns an unsubscribe. */
  onTableChanged: (table: SyncTable, listener: () => void) => () => void
  /** The health-data consent may count differently now: a pull wrote a decision or the market, or the server's floors changed. */
  onHealthConsentChanged: (listener: () => void) => () => void
  deviceId: string
  checkIns: CheckInRepository
  foodDays: FoodDayRepository
  /** The weekly review's tables. Every save and delete is queued for sync in the same transaction. */
  weeklyAnswers: WeeklyAnswersRepository
  periodicAnswers: PeriodicAnswersRepository
  focus: FocusRepository
  /** The counted focus days (architecture 5.3.6). Every insert and undo is queued for sync in the same transaction. */
  focusDays: FocusDaysRepository
  /** The tobacco answer and the quit plan (architecture 6.3). Every save is queued for sync in the same transaction. */
  tobacco: TobaccoRepository
  /**
   * The profile (RF-89, pull first like tobacco). Onboarding stores a held copy; real writes are queued in the same
   * transaction. Screens read it through the onboarding store (`createOnboardingStore`'s `profile`).
   */
  profile: ProfileRepository
  /**
   * For the repositories built outside this file that write the profile (onboarding, the weekly review's typical day):
   * runs inside the write's transaction after the change was queued, and asks for a pass (debounced, so it starts after
   * the commit). Never touches the database.
   */
  onRecordChanged: RecordChangeHook
  /** The health number readings (architecture 5.3.7). Every insert, edit and delete is queued in the same transaction. */
  healthNumbers: HealthNumbersRepository
  /** "Leave blood sugar out" and the remembered units (architecture 5.3.7). Every change is queued the same way. */
  healthNumberSettings: HealthNumberSettingsRepository
  /**
   * The daily score (RF-23), one live row per check-in day. Every save is queued in the same transaction. Nothing writes
   * it yet: the writer is RF-23 PR C.
   */
  scoreSnapshots: ScoreSnapshotRepository
  /** The latest weight from the health app (architecture 5.3.4, H4). Screens go through `createHealthWeightService`. */
  healthWeights: HealthWeightRepository
  /** The alcohol answer and the main focus (RF-210). Screens read and change them through the onboarding store. */
  setupAnswers: SetupAnswersRepository
  /** The weekly review day (RF-210). Screens read and change it through `createReviewDaysStore`. */
  reviewDays: ReviewDaysRepository
  /** The tables this phone pulls (those with a local copy). */
  pullTables: readonly SyncTable[]
  outbox: Outbox
  /**
   * One pass now, for tests and debug screens. Respects the same consent and sign-in rules. Throws
   * `HealthErasePendingError` while a health erase has not reached the server: until then only consent answers and the
   * country are sent.
   */
  syncNow: () => Promise<SyncRunResult | 'notAllowed'>
  stop: () => void
  scheduler: SyncScheduler
  /**
   * Called when a different account is signed in than the one this database belongs to (architecture 5.3.3), each
   * time sync is asked to run. The app shows "This phone has data from another account". Returns an unsubscribe.
   */
  onAccountMismatch: (listener: () => void) => () => void
  /** The database's owner compared with the signed-in account; binds an unowned database. `signedOut` without a session. */
  accountBinding: () => Promise<AccountBinding | 'signedOut'>
  /**
   * RF-126: whose data this is against the session stored on the phone, with no network call. `otherAccount` also while
   * nobody is signed in, once another account was (`otherAccountSeen`). Throws when the phone can't tell.
   * `knownUserId`: the user read or reported before, when the stored session may already be gone (app start, auth's
   * own change event).
   */
  accountState: (knownUserId?: string | null) => Promise<AccountAnswer>
  /** The owner's access token for a call outside sync (AI reading), or null for anyone else (RF-128). */
  ownerAccessToken: () => Promise<string | null>
  /** RF-126: no new pass from here; resolves when the running ones have finished. `resume` ends it. */
  pause: () => Promise<void>
  resume: () => void
  /** One last pass (at most `signOutSyncLimitMs`, no error offline), then the changes a wipe would lose: `pending` and `stuck`. */
  signOut: () => Promise<SignOutCheck>
  /**
   * Deletes everything of this account on the phone: stops sync, signs out on this phone, deletes the database and its
   * key, cancels notifications. The app must then drop every store it opened (`resetAppServices`) and start onboarding.
   * `keepSession` (the account mismatch screen) leaves the signed-in account signed in.
   */
  wipe: (mode?: WipeMode) => Promise<void>
  /**
   * "Delete my health information" (F15 5, platform-sync `deleteHealthData`): the phone in one transaction, then the
   * server when this database belongs to an account. Without an account (the phone-only beta) the phone is all there is.
   */
  deleteHealthData: () => Promise<DeleteHealthDataResult>
  /** What platform-sync's health-erase functions need: this phone's store, the server (or null without an account). */
  healthEraseDeps: () => Promise<HealthEraseDeps>
  /** What platform-sync's `deleteAccountOnServer` needs: the server for the bound owner, null without an account. */
  accountDeletionDeps: () => Promise<AccountDeletionDeps>
  /** A deletion receipt is stored for this database's owner (no network call). Opens "Delete my account" at unknown. */
  hasPendingAccountDeletion: () => Promise<boolean>
  /**
   * The pending delete and its age (no network call): `young` while the receipt is 1 hour old or less (its request may
   * still be running, so "Keep my account" is hidden), `settled` after. `none` in the phone-only build.
   */
  pendingAccountDeletion: () => Promise<PendingAccountDeletion>
  /**
   * The foreground check after Not now (architecture 5.4.2 section 6): `finishAccountDeletionOnStart` with this wipe.
   * `notDeleted` without a receipt, offline, or without receipts (the phone-only build). Never throws.
   */
  checkPendingAccountDeletion: () => Promise<AccountDeletionStartCheck>
  /** "Keep my account" (5.4.2 section 8a, DR-F5): platform-sync's `keepAccount` with this wipe. */
  keepAccount: () => Promise<KeepAccountResult>
  /**
   * "Export my data" (F15 plan 4): this phone's database, and the caller for `export-data` while signed in to the
   * account this database belongs to. Null otherwise (no account, no edge functions), so the file says why the server
   * wasn't included. Throws `OtherAccountError` for anyone but the owner (RF-126).
   */
  exportSources: () => Promise<ExportSources>
  /**
   * The Health import floor (decision 53) for the next Apple Health or Health Connect read. With an account, the
   * server is asked once per app start and account (a new phone or a reinstall learns an earlier erase);
   * `canReadHealth: false` until that succeeds. Afterwards the phone's stored floor, with no network call.
   */
  healthImportFloor: () => Promise<HealthImportFloor>
  /**
   * The Health import floor this phone has stored (ISO time), or null: no network call, so it can lag an erase made on
   * another phone until `healthImportFloor` or a pass learns it. Home's baseline day 1 reads it (RF-113 14).
   */
  storedHealthImportSince: () => Promise<string | null>
  /** Called after the phone's health data was erased (here, or following another phone). Returns an unsubscribe. */
  onHealthErased: (listener: () => void) => () => void
  /**
   * Whether this phone has pulled the account's synced tables to the end at least once: a complete pass with the
   * health-data consent whose pull held nothing back, for the account signed in (or, signed out, the bound one). True without a
   * backend or an account (nothing to pull). The score writer holds past days until then (RF-113 2). No network call.
   */
  hasFinishedFirstPull: () => Promise<boolean>
  /** Called when `hasFinishedFirstPull` turns true for the synced account. Returns an unsubscribe. */
  onFirstPullFinished: (listener: () => void) => () => void
  /** Whether this phone can know the last days' drinks (RF-267), for the idea "An alcohol-free day". */
  drinkDays: DrinkDays
  /**
   * Queues a product event (RF-22) and asks for a pass, only when (Dr. Fatima, RF-22 review): the database belongs to
   * an account (nothing is queued before sign-in; `first_score_seen` on onboarding screen 8 then leaves only a local
   * mark with the check-in day, sent by the first pass with an account, RF-100), the product-improvement consent is granted, and, for a health-revealing name (all five today),
   * the health-data consent is granted too. Never throws: a lost event must not fail the save that caused it.
   */
  recordEvent: (name: ProductEventName) => Promise<void>
}

const unparkedVersionKey = 'unparkedForVersion'
const syncedUserKey = syncedUserIdKey

/** The database's bound owner (`syncedUserId`, architecture 5.3.3), or null. The receipt's owner, never the session's. */
export const readBoundOwner = (db: SqlDatabase): Promise<string | null> => createSyncStateRepository(db).get(syncedUserKey)

// The bound owner's sign-in method for the mismatch screen's hint (other-screens 3, Dr. Fatima 4 Dec) lives in
// platform-storage with the binding, which writes both in one transaction (#198).
export { readSyncedProvider, syncedProviderKey }

// Not downloaded again after an app update: the position goes with every new decision, as how far this phone had received
// them (`made_after`, RF-226).
const keptAfterUpdate: ReadonlySet<SyncTable> = new Set(['consents'])

/**
 * After an app update (`build`: another version or another commit), once: parked changes get another chance, because the new
 * version may send right what the old one sent wrongly (architecture 5.3.2, decision 5). And every table this phone has
 * downloaded is downloaded once more in full: the old version left out what it didn't know, and an older one could keep a
 * record that was deleted long ago (RF-210, RF-242). The full-pull mark goes first, because without a position the server
 * can't say that the phone missed deletes.
 */
export const unparkAfterUpdate = async (db: SqlDatabase, outbox: Outbox, build: string) => {
  if ((await createSyncStateRepository(db).get(unparkedVersionKey)) === build) return
  await outbox.unparkAll()
  await db.transaction(async (transaction) => {
    const state = createSyncStateRepository(transaction)
    for (const table of appPullTables) {
      if (keptAfterUpdate.has(table) || (await state.get(cursorKey(table))) === null) continue
      await state.set(fullPullKey(table), '[]')
      await state.set(cursorKey(table), null)
    }
    await state.set(unparkedVersionKey, build)
  })
}

/**
 * The outbox as seen by a pass without health-data consent: only waiting `consents` and `user_settings` rows (decisions
 * and the consent market, not health data; the server takes both without the consent, architecture 13.4). The market goes
 * too, so a change of country made while health is off reaches the server (RF-127). Withdrawing the health-data consent
 * records two "no" rows (the AI cascade, Dr. Fatima's ruling of 30 Nov 2026); they are pushed even though the consent is
 * now off. The pass pulls the same two tables; nothing else is pushed or pulled.
 */
export const consentsOnlyOutbox = (outbox: Outbox): Outbox => {
  const isAllowed = (table: string) => table === 'consents' || table === 'user_settings'
  const waiting = async () => (await outbox.peek(Math.max(1, await outbox.size()))).filter((entry) => isAllowed(entry.table))
  return {
    ...outbox,
    peek: async (limit) => (await waiting()).slice(0, limit),
    size: async () => ((await outbox.size()) === 0 ? 0 : (await waiting()).length),
  }
}

/** An RPC sent with exactly this access token, not with whatever session is stored when it leaves (RF-128). */
export type SessionRpcCaller = (fn: Parameters<RpcCaller>[0], args: Parameters<RpcCaller>[1], accessToken: string) => ReturnType<RpcCaller>

/** An edge function call sent with exactly this access token (RF-128). */
export type SessionEdgeFunctionCaller = (name: Parameters<EdgeFunctionCaller>[0], body: Parameters<EdgeFunctionCaller>[1], accessToken: string) => ReturnType<EdgeFunctionCaller>

/**
 * The access token to send, only when the session is the bound owner's; null otherwise. The user and the token come from
 * one read, so the token that was checked is the token that is sent: a session that changes afterwards can't put one
 * account's records under another account (RF-128).
 */
const readOwnerAccessToken = async (
  auth: Pick<AuthService, 'currentSession'>,
  state: Pick<SyncStateRepository, 'get'>,
): Promise<string | null> => {
  const [session, owner] = await Promise.all([auth.currentSession(), state.get(syncedUserKey)])
  return session !== null && session.userId === owner ? session.accessToken : null
}

/**
 * The guard inside the RPC caller (architecture 5.3.3): every RPC checks that the signed-in account owns this database
 * and carries the token it checked. A refusal looks like an auth error (401), which the transport already treats as not
 * retryable.
 */
export const boundRpc =
  (rpc: SessionRpcCaller, auth: Pick<AuthService, 'currentSession'>, state: Pick<SyncStateRepository, 'get'>): RpcCaller =>
  async (fn, args) => {
    const accessToken = await readOwnerAccessToken(auth, state)
    if (accessToken === null) return { data: null, error: { code: 'account_mismatch' }, status: 401 }
    return rpc(fn, args, accessToken)
  }

/**
 * Edge functions act on the JWT's user, so each is sent only with the bound owner's own token (architecture 5.4.2
 * section 4): a phone bound to A but signed in as B never deletes B, nor puts B's server copy in A's export. Otherwise
 * 401 without a request. `account-deletion-status` goes to `anonInvoke` (no session).
 */
export const boundInvoke =
  (
    { invoke, anonInvoke }: { invoke: SessionEdgeFunctionCaller; anonInvoke?: EdgeFunctionCaller },
    auth: Pick<AuthService, 'currentSession'>,
    state: Pick<SyncStateRepository, 'get'>,
  ): EdgeFunctionCaller =>
  async (name, body) => {
    if (name === 'account-deletion-status' && anonInvoke) return anonInvoke(name, body)
    const accessToken = await readOwnerAccessToken(auth, state)
    if (accessToken === null) return { status: 401, data: null }
    return invoke(name, body, accessToken)
  }

const timedOut = Symbol('timedOut')

// Resolves with the task's result, or `timedOut` after the limit; the task itself keeps running.
const withinLimit = async <T>(task: Promise<T>, limitMs: number): Promise<T | typeof timedOut> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<typeof timedOut>((resolve) => {
    timer = setTimeout(() => resolve(timedOut), limitMs)
  })
  try {
    return await Promise.race([task, limit])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The neutral `sync_change_parked` event (architecture 5.3.2, decision 5). The events table has no
 * properties column, so only the name, time and app version are sent: never the table, reason, ids or
 * values. Queued only with product-improvement consent; the server refuses events without it anyway.
 */
export const parkedEvents = (
  parked: readonly PushRejection[],
  deps: Pick<AppSyncDependencies, 'newId' | 'now' | 'appVersion'> & { deviceId: string },
) => parked.map(() => eventRecord(parkedEventName, deps))

const noEdgeFunctions: EdgeFunctionCaller = async () => {
  throw new Error('No edge function caller configured')
}

// `health`: the app's agreement check, for every repository that saves health information (RF-250). Exported for the test that
// lists each function (healthSaves.test.ts).
export const createRecordRepositories = (db: SqlDatabase, onRecordChanged: RecordChangeHook, health: { checkHealthAgreement: CheckHealthAgreement }) => ({
  checkIns: createCheckInRepository(db, health),
  foodDays: createFoodDayRepository(db),
  weeklyAnswers: createWeeklyAnswersRepository(db, health),
  periodicAnswers: createPeriodicAnswersRepository(db, health),
  focus: createFocusRepository(db, health),
  focusDays: createFocusDaysRepository(db, health),
  tobacco: createTobaccoRepository(db, health),
  // `device_id` on the profile is informational only. Onboarding and the typical day queue profile writes without this
  // phone's id (their repositories take none), and a `merged` settle keeps the server row's; `profile.save` stamps it
  // when a Me edit is built (pass `deviceId`).
  profile: createProfileRepository(db, { onRecordChanged, isHealthConsentOn: isHealthConsentOnIn }),
  healthNumbers: createHealthNumbersRepository(db, health),
  healthNumberSettings: createHealthNumberSettingsRepository(db, health),
  scoreSnapshots: createScoreSnapshotRepository(db, health),
  setupAnswers: createSetupAnswersRepository(db, health),
  reviewDays: createReviewDaysRepository(db),
  healthWeights: createHealthWeightRepository(db, health),
})

/**
 * RF-126: whether an owned phone stays closed while nobody is signed in: only after another account was signed in here
 * (approved by Dr. Fatima, 22 Dec 2026). The one place for this rule.
 */
const staysClosedSignedOut = (db: SqlDatabase): Promise<boolean> => readOtherAccountSeen(db)

/** For a pull that stores nothing: `position` is how far it has read. */
const createPositionStore = (): SyncStore & { position: () => string | null } => {
  let position: string | null = null
  return {
    position: () => position,
    getRecords: async () => new Map(),
    putRecords: async () => undefined,
    markDeleted: async () => undefined,
    removeRecords: async () => undefined,
    getCursor: async () => position,
    setCursor: async (_table, cursor) => {
      position = cursor
    },
    listIds: async () => [],
    getFullPull: async () => null,
    setFullPull: async () => undefined,
  }
}

export const createAppSync = async (dependencies: AppSyncDependencies): Promise<AppSync> => {
  const { db, backend, hasHealthConsent, allowsProductEvents, appVersion, buildCommit, newId, now, localData, endExport, clearPhotoFiles } = dependencies
  const isOnline = dependencies.isOnline ?? (async () => true)
  const signOutSyncLimitMs = dependencies.signOutSyncLimitMs ?? 15_000
  const state = createSyncStateRepository(db)
  // Asks for a pass after a queued write. `scheduler` is created below; the hook only runs after a write, by then it exists.
  const onRecordChanged: RecordChangeHook = async () => {
    scheduler.request('recordSaved')
  }
  // RF-126: the screens' repositories go through the account gate, the sync client's do not. A pass that waited for the
  // gate while a sign-in waits for the pass would never end, so nothing a pass runs may use `personal`.
  const personalDb = dependencies.personalDb ?? db
  const health = { checkHealthAgreement: healthAgreementCheck(dependencies.region ?? null) }
  const own = createRecordRepositories(db, onRecordChanged, health)
  const personal = personalDb === db ? own : createRecordRepositories(personalDb, onRecordChanged, health)
  const outboxRepository = createSyncOutboxRepository(db)
  const outbox = createOutboxAdapter(outboxRepository)
  const deviceId = await state.deviceId(newId)
  const listeners = new Map<SyncTable, Set<() => void>>()

  // The "first score seen" mark past its limit goes (RF-100): at every app start and before every pass, with or
  // without an account, so a person who never signs in does not keep it. Never throws.
  const expireFirstScoreMark = async (): Promise<void> => {
    try {
      const seenDay = await readFirstScoreMark(db)
      if (seenDay === null) return
      // An unreadable day is dropped too (NaN fails the check).
      if (!(daysBetween(seenDay, checkInDayFor(now())) <= firstScoreMarkLimitDays)) await clearFirstScoreMark(db)
    } catch {
      // Tried again on the next pass.
    }
  }

  await unparkAfterUpdate(db, outbox, buildCommit ? `${appVersion}+${buildCommit}` : appVersion)
  // Before the first pass, and also without an account (RF-279). When it fails, the app opens all the same and the next start
  // tries again.
  await correctFutureStamps(db, now()).catch(() => undefined)
  // An erase that committed but whose VACUUM didn't run or failed finishes it now (F15 5.2).
  // When it fails again (a full disk) the app opens all the same, and the next start tries again (RF-184).
  await runPendingVacuum(db).catch(() => undefined)
  await expireFirstScoreMark()
  // Also while the health agreement doesn't count (RF-272). When it fails, the next start tries again.
  await expireScoreChanges(db, now()).catch(() => undefined)

  // What a sync pass writes through (RF-131): after a health erase nothing it read before is written. Each client gets its
  // own, as the two can run at the same time. The erase, the account binding and the screens keep the plain handle.
  const createPassStorage = (options?: Parameters<typeof createHealthEraseGuard>[1]) => {
    const guard = createHealthEraseGuard(db, options)
    const storageOn = (passDb: SqlDatabase, onWritten: (table: SyncTable) => void) => {
      const records = createRecordRepositories(passDb, onRecordChanged, health)
      const passState = createSyncStateRepository(passDb)
      const tables = localSyncTables({
        userSettings: createUserSettingsRepository(passDb),
        consents: createConsentSyncRepository(passDb),
        checkIns: records.checkIns,
        foodDays: records.foodDays,
        weekly: { weeklyAnswers: records.weeklyAnswers, periodicAnswers: records.periodicAnswers, focus: records.focus },
        tobacco: records.tobacco,
        profile: records.profile,
        focusDays: records.focusDays,
        healthNumbers: records.healthNumbers,
        healthNumberSettings: records.healthNumberSettings,
        scoreSnapshots: records.scoreSnapshots,
        setupAnswers: records.setupAnswers,
        reviewDays: records.reviewDays,
        healthWeights: records.healthWeights,
      })
      return {
        records,
        state: passState,
        outbox: createOutboxAdapter(createSyncOutboxRepository(passDb)),
        pullTables: pullTablesFor(tables),
        store: createSyncStoreAdapter({ tables, state: passState, onWritten }),
      }
    }
    const reload = (table: SyncTable) => listeners.get(table)?.forEach((listener) => listener())
    const inTransaction: SyncClientOptions['inTransaction'] = async (task) => {
      const written = new Set<SyncTable>()
      await guard.db.transaction((transaction) => task(storageOn(transaction, (table) => written.add(table))))
      // Only what was really saved, and only now that a screen can read it.
      written.forEach(reload)
    }
    return { guard, inTransaction, ...storageOn(guard.db, reload) }
  }
  const drinkDays = createDrinkDays({
    db,
    deviceId,
    checkInDay: () => checkInDayFor(now()),
    // The signed-in account first, as in `hasFinishedFirstPull`, but without a network call.
    account: async () => (backend ? ((await backend.auth.storedUserId()) ?? (await state.get(syncedUserKey))) : null),
    firstFullPullOf: () => state.get(firstFullPullKey),
    waitingIds: (table) => outboxRepository.pendingIds(table),
  })
  const fullPass = createPassStorage()
  const consentsPass = createPassStorage()
  const sendOnlyPass = createPassStorage({ runsWhileErasePending: true })
  const positionPass = createPassStorage()
  const { pullTables } = fullPass

  const onTableChanged = (table: SyncTable, listener: () => void) => {
    const forTable = listeners.get(table) ?? new Set<() => void>()
    forTable.add(listener)
    listeners.set(table, forTable)
    return () => {
      forTable.delete(listener)
    }
  }

  // The server's lowest accepted health-data texts (architecture 13.4, C5), kept in `sync_state` for the next start.
  // Read once per app open and account: `foreground` and a refused pass ask again. Offline the last ones stay.
  const floorListeners = new Set<() => void>()
  let floorsReadFor: string | null = null
  const refreshConsentFloors = async (): Promise<void> => {
    const owner = await state.get(syncedUserKey)
    if (!rpc || owner === null || owner === floorsReadFor) return
    try {
      const hasChanged = await storeConsentFloors(db, await fetchHealthConsentFloors(rpc))
      floorsReadFor = owner
      if (hasChanged) floorListeners.forEach((listener) => listener())
    } catch {
      // Tried again on the next pass.
    }
  }

  const mismatchListeners = new Set<() => void>()
  const healthErasedListeners = new Set<() => void>()
  // Everything a pass asks the server. Checked when the request is handed to supabase-js: a stop can come while the session
  // is read (RF-270). supabase-js reads it once more before it sends; a stop in that moment comes too late, as for a request
  // already on its way, and the row goes with the login. `scheduler` is created below; a pass only runs after that.
  const isStopped = () => scheduler.isStopped()
  const unlessStopped =
    (call: SessionRpcCaller): SessionRpcCaller =>
    async (fn, args, accessToken) => {
      if (isStopped()) throw new SyncTransportError('stopped', undefined)
      return call(fn, args, accessToken)
    }
  const rpc = backend ? boundRpc(unlessStopped(backend.rpc), backend.auth, state) : null

  // The phone side of the health erase. Every erase, this phone's own or one followed from another phone, reloads the
  // screens that show health data: the synced tables' listeners, then the rest (onboarding answers, Home).
  const eraseStore = createHealthEraseStore(db, newId)
  // The account whose server import floor is confirmed: once per app start and new binding (F15 plan 5.2), and again
  // after every erase here, whose server time may not be stored yet (RF-131).
  let importFloorCheckedFor: string | null = null
  let erasesHere = 0
  const reloadAfterErase = () => {
    // First the import floor, which the reloads read.
    importFloorCheckedFor = null
    erasesHere += 1
    healthEraseSyncTables.forEach((table) => listeners.get(table)?.forEach((listener) => listener()))
    healthErasedListeners.forEach((listener) => listener())
  }
  // The count goes up in the erase's own transaction, so it tells whether data went, also when a later step failed.
  const eraseCount = () => readHealthEraseCount(db).catch(() => null)
  // RF-178: an export file made before the erase holds what the erase removed. When the count can't be read, the export
  // ends too: better one export too few. It never changes how the erase ended. `clearMore`: other files that go with it.
  const clearingFiles = async (erase: () => Promise<void>, clearMore?: () => void): Promise<void> => {
    const countBefore = await eraseCount()
    try {
      await erase()
    } finally {
      if (countBefore === null || (await eraseCount()) !== countBefore) {
        await endExport?.().catch(() => undefined)
        clearMore?.()
      }
    }
  }
  const eraseLocal: HealthEraseLocal = {
    ...eraseStore,
    erase: (options) =>
      clearingFiles(
        async () => {
          try {
            await eraseStore.erase(options)
          } finally {
            reloadAfterErase()
          }
        },
        options.followedEpoch === undefined ? undefined : clearPhotoFiles,
      ),
    // RF-134: scores and automatic focus days may be gone and the import floor moved, so Home reads Health again.
    // An export made before holds those scores and days, so it ends as well; with nothing to take over it goes on. The
    // photo files stay, like everything the person entered (RF-182).
    takeOverErase: (state) =>
      clearingFiles(async () => {
        let mayHaveChanged = true
        try {
          mayHaveChanged = await eraseStore.takeOverErase(state)
        } finally {
          if (mayHaveChanged) reloadAfterErase()
        }
      }),
    recordServerState: async (confirmed) => {
      try {
        await eraseStore.recordServerState(confirmed)
      } finally {
        if (confirmed.requestId !== undefined) await endExport?.('serverErased').catch(() => undefined)
      }
    },
  }

  // After a restore of the server from a backup (architecture 5.3.12). On the plain handle: it deletes nothing, and the run
  // that starts after it reads the new restore id in `begin`.
  const followRestore: NonNullable<SyncClientOptions['followServerRestore']> = (restore) => followServerRestore(db, restore)

  // `erase_my_health_data` and `health_erase_status` go through the bound caller: only the database's own account.
  const healthServer: HealthEraseServer | null = rpc ? createSupabaseAccountServer({ rpc, invoke: noEdgeFunctions }) : null

  const client = rpc
    ? createSyncClient({
        transport: drinkDays.watch(createSupabaseTransport(rpc, { healthEpoch: fullPass.guard.healthEpoch, restoreId: fullPass.guard.restoreId })),
        outbox: fullPass.outbox,
        store: fullPass.store,
        inTransaction: fullPass.inTransaction,
        pullTables,
        retry: { isRetryable: isRetryableSyncError },
        isStopped,
        beforeRun: () => {
          drinkDays.runStarted()
          return fullPass.guard.begin()
        },
        hasHealthConsent,
        followServerRestore: followRestore,
      })
    : null

  const createConsentsClient = (caller: RpcCaller, storage: ReturnType<typeof createPassStorage>, tables: readonly SyncTable[]) =>
    createSyncClient({
      transport: drinkDays.watch(createSupabaseTransport(caller, { healthEpoch: storage.guard.healthEpoch, restoreId: storage.guard.restoreId })),
      outbox: consentsOnlyOutbox(storage.outbox),
      store: storage.store,
      inTransaction: storage.inTransaction,
      pullTables: tables,
      retry: { isRetryable: isRetryableSyncError },
      isStopped,
      beforeRun: storage.guard.begin,
      followServerRestore: followRestore,
    })
  // Another phone's answer or country: without it the two could disagree for good (Hirao, RF-127).
  const consentsOnly = rpc ? createConsentsClient(rpc, consentsPass, ['user_settings', 'consents']) : null
  // While a delete made here waits for the server (RF-136), or the server doesn't say whether another phone deleted the
  // health data (RF-161): the answers and the country still go up, and nothing is fetched.
  const consentsSendOnly = rpc ? createConsentsClient(rpc, sendOnlyPass, []) : undefined

  // Before the first answer nothing is downloaded, so a "yes" in setup would look as if it had missed the account's last
  // "no", and health would go off again (architecture 5.3.13, section 4). This reads the account's own consent decisions,
  // keeps none of them and sends nothing; only after a complete read it keeps how far it read, apart from the download
  // position, so the first download still brings them all. If it fails, the answer is saved without it.
  const readConsentPosition = async (): Promise<void> => {
    if (!rpc || (await state.get(cursorKey('consents'))) !== null) return
    const store = createPositionStore()
    const outbox = createMemoryOutbox()
    const result = await createSyncClient({
      transport: createSupabaseTransport(rpc, { healthEpoch: positionPass.guard.healthEpoch, restoreId: positionPass.guard.restoreId }),
      outbox,
      store,
      // Nothing here is in the phone's database.
      inTransaction: onlyForMemoryStore({ outbox, store }),
      pullTables: ['consents'],
      retry: { isRetryable: isRetryableSyncError },
      isStopped,
      beforeRun: positionPass.guard.begin,
      followServerRestore: followRestore,
    }).sync()
    const position = store.position()
    if (result.status === 'complete' && position !== null) await storeConsentsReadUpTo(db, position)
  }

  // A health erase this account signed out with before it reached the server (`carriedHealthErase.ts`) goes back on
  // this database as pending, with the same request id, once per account and app start, before any pass can pull: the
  // erase-aware pass then deletes the server copy first, and the Health import floor keeps the erase time. Nothing is
  // deleted here: this database is newer than the request (RF-129).
  let carriedCheck: { userId: string; done: Promise<void> } | null = null
  const restoreCarriedErase = (userId: string): Promise<void> => {
    const marker = localData?.marker
    if (!marker) return Promise.resolve()
    if (carriedCheck?.userId !== userId) {
      const done = (async () => {
        const carried = await readCarriedHealthErase(marker, userId)
        if (!carried) return
        await eraseStore.restorePendingErase(carried)
        await dropCarriedHealthErase(marker, userId)
      })()
      // A failed read or erase is tried again by the next call.
      done.catch(() => {
        if (carriedCheck?.done === done) carriedCheck = null
      })
      carriedCheck = { userId, done }
    }
    return carriedCheck.done
  }

  const accountBinding = async (): Promise<AccountBinding | 'signedOut'> => {
    const snapshot = backend ? await backend.auth.current() : null
    if (!snapshot?.userId) return 'signedOut'
    // Binds an unowned database to the user and keeps how they signed in, in one transaction (platform-storage).
    const binding = await bindAccount(db, snapshot.userId, snapshot.signInMethod)
    if (binding !== 'otherAccount') await restoreCarriedErase(snapshot.userId)
    return binding
  }

  // Local reads only: `backend.auth.current()` would call the server for an expired token, hold the start offline, and
  // read its failure as "signed out" (RF-126).
  const accountState = async (knownUserId?: string | null): Promise<AccountAnswer> => {
    if (!backend) return { state: 'open', isSignedIn: false }
    const [owner, user] = await Promise.all([state.get(syncedUserKey), knownUserId === undefined ? backend.auth.storedUserId() : knownUserId])
    if (user === null) return { state: owner !== null && (await staysClosedSignedOut(db)) ? 'otherAccount' : 'open', isSignedIn: false }
    if (owner === null || owner === user) return { state: 'open', isSignedIn: true }
    // Here too, not only in `bindAccount`, which needs a working session: the app may close, and that session be revoked,
    // before it runs (Dr. Fatima's condition 1).
    await markOtherAccountSeen(db)
    return { state: 'otherAccount', isSignedIn: true }
  }

  // A database that belongs to an account has a server copy, signed in or not: its erase stays pending until the
  // owner's session reaches the server (boundRpc refuses any other). An unowned database is bound first when signed in.
  const healthEraseDeps = async (): Promise<HealthEraseDeps> => {
    await accountBinding()
    const owner = await state.get(syncedUserKey)
    return { local: eraseLocal, server: owner !== null ? healthServer : null, now }
  }

  // The account server for the bound owner (architecture 5.4.2 section 4): `register_account_deletion` and
  // `cancel_account_deletion` through boundRpc, `delete-account` through boundInvoke, the status without a session.
  // Not part of a pass, so `stop` doesn't end it.
  const accountServer: AccountDeletionServer | null =
    backend && rpc
      ? createSupabaseAccountServer({
          rpc: boundRpc(backend.rpc, backend.auth, state),
          invoke: boundInvoke({ invoke: backend.invoke ?? noEdgeFunctions, anonInvoke: backend.anonInvoke }, backend.auth, state),
        })
      : null
  const deletionReceipts = backend ? dependencies.deletionReceipts : undefined

  // A bound owner without a session still gets the server, never "no account" (E23). The phone-only build (no backend,
  // no receipts) keeps its path: server null, wipe only.
  const accountDeletionDeps = async (): Promise<AccountDeletionDeps> => {
    await accountBinding()
    const owner = await state.get(syncedUserKey)
    return {
      server: owner !== null ? accountServer : null,
      isOnline,
      ...(deletionReceipts ? { receipts: { ...deletionReceipts, owner, now } } : {}),
    }
  }

  // The receipt's owner is the bound owner; an unowned database is bound first when signed in, as for every call.
  const receiptsFor = async () => {
    if (!deletionReceipts) return null
    await accountBinding()
    return { ...deletionReceipts, owner: await state.get(syncedUserKey), now }
  }

  const hasPendingDeletion = async (): Promise<boolean> => {
    const receipts = await receiptsFor()
    return receipts ? hasPendingAccountDeletion(receipts) : false
  }

  const exportSources = async (): Promise<ExportSources> => {
    const binding = await accountBinding()
    // Never another person's data in a file (RF-126). The stored session decides, so offline with an expired token too.
    if ((await accountState()).state === 'otherAccount') throw new OtherAccountError()
    const isOwner = binding === 'adopted' || binding === 'bound'
    return {
      db,
      invoke: isOwner && backend?.invoke ? boundInvoke({ invoke: backend.invoke }, backend.auth, state) : null,
      sendWaitingErase: async () => completePendingHealthErase(await healthEraseDeps()),
    }
  }

  const healthImportFloor = async (): Promise<HealthImportFloor> => {
    const deps = await healthEraseDeps()
    const owner = await state.get(syncedUserKey)
    if (deps.server === null || owner === importFloorCheckedFor) {
      return { canReadHealth: true, healthImportSince: (await eraseLocal.getState()).healthImportSince }
    }
    const erasesBefore = erasesHere
    const floor = await readHealthImportFloor(deps)
    // An erase during the check: the next read asks again.
    if (floor.canReadHealth && erasesHere === erasesBefore) importFloorCheckedFor = owner
    return floor
  }

  // A pending server erase runs before every pass and blocks it until it succeeds, except for the waiting answers and
  // country (RF-136); `health_erased` follows the erase.
  const eraseAware = async (syncClient: SyncClient, { hasHealthTables = true } = {}): Promise<SyncRunResult> => {
    const options = { isOutdatedPass: isOutdatedPassError, sendOnly: consentsSendOnly, hasHealthTables }
    const result = await createHealthEraseAwareSync(syncClient, await healthEraseDeps(), options).sync()
    if (result.status === 'blocked') throw new HealthErasePendingError()
    return result
  }

  // Signed in as the database's owner (or adopting it), and the person answered the health-data consent once, or consent
  // decisions or the market are waiting. With the consent on everything syncs. Another account's session never syncs: no
  // push, no pull, no cursor reset.
  const passAllowed = async (): Promise<'yes' | 'no' | 'noAnswerYet'> => {
    await expireFirstScoreMark()
    if (!client) return 'no'
    const binding = await accountBinding()
    if (binding === 'signedOut') return 'no'
    if (binding === 'otherAccount') {
      mismatchListeners.forEach((listener) => listener())
      return 'no'
    }
    // A pending server erase must reach the server with the health consent on or off, before any other call.
    const isErasePending = (await eraseStore.getState()).serverErasePending
    // The floors before anything asks whether the consent is on.
    if (!isErasePending) await refreshConsentFloors()
    await sendFirstScoreMark()
    if (isErasePending) return 'yes'
    if ((await hasHealthConsent()) || (await consentsOnlyOutbox(outbox).size()) > 0) return 'yes'
    // Off, paused or an old app: another phone may have answered (RF-152) or deleted the health data (RF-161) since.
    return (await readHealthConsentFacts(db)).latest === null ? 'noAnswerYet' : 'yes'
  }

  const canSync = async (): Promise<boolean> => (await passAllowed()) === 'yes'

  // For the scheduler only, whose passes nothing on the screen waits for.
  const canSyncOrReadPosition = async (): Promise<boolean> => {
    const allowed = await passAllowed()
    if (allowed === 'noAnswerYet') await readConsentPosition()
    return allowed === 'yes'
  }

  // RF-100: the mark kept before sign-in becomes `first_score_seen` on the first pass with an account, only with the
  // product-improvement and health-data consents (the checks of `recordEvent`). Without them the mark stays until a
  // "no", an erase, a wipe or the limit. The event is timed when it is queued, not at the reveal. Never throws.
  const sendFirstScoreMark = async (): Promise<void> => {
    try {
      if ((await readFirstScoreMark(db)) === null) return
      if (!(await allowsProductEvents()) || !(await hasHealthConsent())) return
      const name = 'first_score_seen'
      await queueFirstScoreEvent(db, {
        event: eventRecord(name, { newId, now, appVersion, deviceId }),
        sentKey: eventSentKey(name),
        sentAt: now().toISOString(),
      })
    } catch {
      // Product events are best effort; the mark stays for the next pass.
    }
  }

  // Everything inside uses the plain handle: behind the gate it would wait for itself.
  const storeEvent = async (name: ProductEventName): Promise<void> => {
    if ((await state.get(syncedUserKey)) === null) {
      // Before an account only the first score leaves a mark: its check-in day, nothing queued (RF-100).
      if (name === 'first_score_seen' && (await state.get(eventSentKey(name))) === null) {
        await storeFirstScoreMark(db, checkInDayFor(now()))
      }
      return
    }
    if (!(await allowsProductEvents())) return
    if (healthRevealingEvents.has(name) && !(await hasHealthConsent())) return
    if (onceEvents.has(name)) {
      if ((await state.get(eventSentKey(name))) !== null) return
      await state.set(eventSentKey(name), now().toISOString())
    }
    await outbox.enqueue('events', eventRecord(name, { newId, now, appVersion, deviceId }), 'insert')
    scheduler.request('recordSaved')
  }

  const runPersonal = dependencies.runPersonal ?? ((work) => work())
  // Product events are best effort.
  const recordEvent = (name: ProductEventName): Promise<void> => runPersonal(() => storeEvent(name)).catch(() => undefined)

  // For the screens. Only the phone's erase waits for the gate, so another account can't delete the owner's data and
  // nothing is left to erase on the server. Sync and Health reads use `healthEraseDeps`: a sign-in waits for them.
  const personalHealthEraseDeps = async (): Promise<HealthEraseDeps> => ({
    ...(await healthEraseDeps()),
    local: {
      ...eraseLocal,
      erase: (options) =>
        runPersonal(async () => {
          // Read again: a sign-in this waited for may have given the database its owner, whose server copy goes too
          // (RF-129). The next pass sends that one.
          const gotOwner = !options.serverErasePending && healthServer !== null && (await state.get(syncedUserKey)) !== null
          await eraseLocal.erase({ ...options, serverErasePending: options.serverErasePending || gotOwner })
          if (gotOwner) scheduler.request('recordSaved')
        }),
    },
  })

  // A review day the server refused for good (RF-210) goes, and the account's rows are pulled from the start: the screens
  // then show the day the account has.
  const removeRefusedReviewDays = async ({ parked }: SyncRunResult) => {
    const ids = parked.filter(({ table, reason }) => table === 'review_days' && reason === 'invalid').map(({ id }) => id)
    if (ids.length === 0 || !(await own.reviewDays.removeRefused(ids))) return
    await state.set(cursorKey('review_days'), null)
    listeners.get('review_days')?.forEach((listener) => listener())
  }

  const recordParked = async (result: SyncRunResult) => {
    await removeRefusedReviewDays(result)
    if (result.parked.length === 0 || !(await allowsProductEvents())) return
    for (const event of parkedEvents(result.parked, { newId, now, appVersion, deviceId })) {
      await outbox.enqueue('events', event, 'insert')
    }
  }

  // After a complete pass with the health-data consent, which pulled `tobacco` and `profile`: the untouched onboarding
  // copies may now go up, or give way to the server's rows (tobacco: Hirao, #167 review; profile: RF-89, #272). What is
  // queued goes with the next pass: a copy sent as an insert (`queued`), or the edits made on the profile copy applied
  // to the account's row (`merged`). A merge changed the local row after the pull told the screens, so they read again.
  // The settles are independent: a throw in one still lets the others finish and ask for its push; the first error
  // is then rethrown, so the pass reports it.
  // RF-111: a table whose pull held back rows younger than the server's settle window is not settled on this pass. That
  // pull may have left out another phone's row (a quit plan saved seconds ago), and a copy settled as "no server row"
  // would be sent as an insert and land on that row. The copy stays held until a pass whose pull held nothing back.
  const settleOnboardingCopies = async (heldBack: readonly SyncTable[]) => {
    const isSetupHeldBack = heldBack.includes('setup_answers') || heldBack.includes('periodic_answers')
    const isReviewDayHeldBack = heldBack.includes('review_days')
    const written = { updatedAt: now().toISOString(), newId, deviceId }
    const [tobaccoSettle, profileSettle, setupSettle, reviewDaySettle] = await Promise.allSettled([
      heldBack.includes('tobacco') ? Promise.resolve('none' as const) : fullPass.records.tobacco.settleOnboardingCopy(),
      pullTables.includes('profile') && !heldBack.includes('profile') ? fullPass.records.profile.settleOnboardingCopy() : Promise.resolve('none' as const),
      isSetupHeldBack ? Promise.resolve('none' as const) : fullPass.records.setupAnswers.settleSetupAnswers(written),
      isReviewDayHeldBack ? Promise.resolve('none' as const) : fullPass.records.reviewDays.settleReviewDay(written),
    ])
    // Answers to the three alcohol questions that count for nothing (alcohol-questions.md 3): after the copy, which may have
    // brought this phone's "Yes", and only when the account was seen as a whole.
    const isDrinkingChecked = !isSetupHeldBack && setupSettle.status === 'fulfilled'
    const [drinkingCleanUp] = await Promise.allSettled([isDrinkingChecked ? fullPass.records.setupAnswers.deleteUncountedDrinking(written) : Promise.resolve(false)])
    const isDrinkingDeleted = drinkingCleanUp.status === 'fulfilled' && drinkingCleanUp.value
    const tobaccoOutcome = tobaccoSettle.status === 'fulfilled' ? tobaccoSettle.value : 'none'
    const profileOutcome = profileSettle.status === 'fulfilled' ? profileSettle.value : 'none'
    // The weight and close people have moved to `periodic_answers`: the review is told to read them there first, then the
    // setup answers are read without them.
    const isSetupCopied = setupSettle.status === 'fulfilled' && setupSettle.value === 'copied'
    if (isSetupCopied) for (const table of ['periodic_answers', 'setup_answers'] as const) listeners.get(table)?.forEach((listener) => listener())
    else if (isDrinkingDeleted) listeners.get('setup_answers')?.forEach((listener) => listener())
    const isReviewDayCopied = reviewDaySettle.status === 'fulfilled' && reviewDaySettle.value === 'copied'
    if (isReviewDayCopied) listeners.get('review_days')?.forEach((listener) => listener())
    if (profileOutcome === 'merged') listeners.get('profile')?.forEach((listener) => listener())
    if (tobaccoOutcome === 'queued' || profileOutcome === 'queued' || profileOutcome === 'merged' || isSetupCopied || isDrinkingDeleted || isReviewDayCopied) scheduler.request('recordSaved')
    // RF-111 (Hirao, #401): a skipped settle needs a pass after the settle window. Nothing else may come for the whole
    // session, and a real write on a held copy is queued as an insert (architecture 6.3 rule 6) that would land on the
    // row the pull held back. One pass is asked for while a skipped table still has its held copy.
    const stillHeld = await Promise.all(
      heldOnboardingCopies
        .filter(({ table }) => heldBack.includes(table) && (table !== 'profile' || pullTables.includes('profile')))
        .map(async ({ key }) => (await state.get(key)) !== null),
    )
    const isSetupWaiting = isSetupHeldBack && (await state.get(setupAnswersCopiedKey)) === null && (await countHeldSetupAnswers(db)) > 0
    const isDrinkingWaiting = isSetupHeldBack && (await own.setupAnswers.hasUncountedDrinking())
    const isReviewDayWaiting = isReviewDayHeldBack && (await own.reviewDays.isCopyWaiting())
    if (stillHeld.includes(true) || isSetupWaiting || isDrinkingWaiting || isReviewDayWaiting) scheduler.request('settleHeld')
    const failed = [tobaccoSettle, profileSettle, setupSettle, drinkingCleanUp, reviewDaySettle].find((settle) => settle.status === 'rejected')
    if (failed?.status === 'rejected') throw failed.reason
  }

  const finishFullPass = async (heldBack: readonly SyncTable[]): Promise<void> => {
    await drinkDays.runCompleted()
    // RF-113 2: a pull that held rows back has not seen the whole account yet (RF-111).
    const owner = await state.get(syncedUserKey)
    if (owner !== null && (await state.get(firstFullPullKey)) !== owner) {
      if (heldBack.length === 0) {
        await fullPass.state.set(firstFullPullKey, owner)
        drinkDays.changed()
        firstPullListeners.forEach((listener) => {
          try {
            listener()
          } catch {
            // A screen's re-read must not end the pass before the onboarding copies settle (Gunduz, #462).
          }
        })
      } else {
        // RF-113 13: `held_back` includes this phone's own recent pushes, so a fresh install can hold back on every
        // pass; one more pass after the settle window finishes the first pull, not the next foreground (Hirao, #462).
        scheduler.request('settleHeld')
      }
    }
    // Sleep times from before they synced, which the pull showed the account doesn't have (RF-210 part S): one more pass.
    if (await fullPass.records.checkIns.hasSleepTimesToSend()) scheduler.request('recordSaved')
    await settleOnboardingCopies(heldBack)
  }

  // Only the market and consent decisions, both ways, after asking for a delete on another phone (RF-161).
  const syncConsents = async (): Promise<SyncRunResult> => {
    if (!consentsOnly) throw new Error('No backend configured')
    const result = await eraseAware(consentsOnly, { hasHealthTables: false })
    // An answer another phone gave seconds ago is left out of this pull (RF-111): one more pass after the settle window.
    if (result.heldBack.length > 0) scheduler.request('settleHeld')
    return result
  }

  // Reported in place of the refusal, which is never tried again by itself (RF-161).
  const withConsents = async (refused: SyncRunResult): Promise<SyncRunResult> => {
    const consents = await syncConsents()
    return consents.status === 'failed' ? { ...refused, status: 'failed', phase: consents.phase, table: consents.table, error: consents.error } : refused
  }

  const run = async (): Promise<SyncRunResult> => {
    const result = await runPass()
    const refusedAs = result.status === 'failed' && result.error instanceof SyncTransportError ? result.error.kind : null
    // The server lost a health erase this phone knows of and refuses the health tables until support repairs it
    // (architecture 5.3.12, section 6). A refused push stopped the pass before it pulled the answers and the country.
    if (refusedAs === 'healthEpochAhead') return withConsents(result)
    // The server doesn't count this phone's "yes": its floors may have been raised since they were read, or another
    // phone said "no" or changed the country. A refused push stops the pass before it pulls that answer, so it is pulled
    // here. Only after a refusal: every other pass pulls these tables itself.
    if (refusedAs === 'consentRequired') {
      floorsReadFor = null
      await refreshConsentFloors()
      if (await hasHealthConsent()) return withConsents(result)
      // A "no" or a new country came and stopped this pass before a health table could tell of a delete on that phone. One
      // more pass, now without health tables, asks (RF-161), and pulls an answer that was seconds old.
      scheduler.request('recordSaved')
    }
    return result
  }

  const runPass = async (): Promise<SyncRunResult> => {
    if (!client) throw new Error('No backend configured')
    if (!(await hasHealthConsent())) {
      const result = await syncConsents()
      // The pull brought a "yes" that counts: everything else syncs with the next pass.
      if (result.status === 'complete' && (await hasHealthConsent())) scheduler.request('recordSaved')
      return result
    }
    // One pass with its settling, so an erase or a followed restore during either runs both again (RF-131). What a run
    // parked before its settling was stopped is saved, so it stays in the result.
    let parked: SyncRunResult['parked'] = []
    return eraseAware({
      sync: async () => {
        const result = await client.sync()
        parked = [...parked, ...result.parked]
        if (result.status === 'complete' && (await hasHealthConsent())) await finishFullPass(result.heldBack)
        return { ...result, parked }
      },
    })
  }

  const firstPullListeners = new Set<() => void>()
  const hasFinishedFirstPull = async (): Promise<boolean> => {
    if (!backend || !client) return true
    const [{ userId }, owner] = await Promise.all([backend.auth.current(), state.get(syncedUserKey)])
    // The signed-in account first: another account on this database has pulled nothing (and never syncs here).
    const account = userId ?? owner
    return account === null || (await state.get(firstFullPullKey)) === account
  }

  const scheduler = createSyncScheduler({ ...dependencies.scheduler, run, canSync: canSyncOrReadPosition, onResult: recordParked })
  const stopAuth = backend?.auth.onChange(({ userId }) => {
    // An account to download from: before, everything was on this phone.
    drinkDays.changed()
    if (userId) scheduler.request('signedIn')
  })

  // On the way to the background (MOB-008): only for something the server doesn't have yet. A waiting health deletion is
  // not in the outbox. A usage event alone is not worth a pass. Best effort: the phone may stop the pass at any time.
  const requestBeforeBackground = async (): Promise<void> => {
    const { waiting } = await outboxRepository.unsyncedCounts()
    if (waiting > 0 || (await eraseStore.getState()).serverErasePending) scheduler.request('background')
  }

  // Passes started by `syncNow` (outside the scheduler), so the wipe can wait for them too.
  const directPasses = new Set<Promise<unknown>>()

  const syncNow = async (): Promise<SyncRunResult | 'notAllowed'> => {
    // Paused for a sign-in (RF-126): answered at once, or the sign-out and the mismatch delete would wait for it.
    if (scheduler.isPaused() || isStopped()) return 'notAllowed'
    if (!(await canSync())) return 'notAllowed'
    const result = await run()
    await recordParked(result)
    return result
  }

  const trackedSyncNow = () => {
    const pass = syncNow()
    directPasses.add(pass)
    void pass.finally(() => directPasses.delete(pass)).catch(() => undefined)
    return pass
  }

  const stop = () => {
    scheduler.stop()
    stopAuth?.()
  }

  // Before the database goes: a sign-out (or the mismatch delete) keeps a pending health erase for the database's
  // owner; an account deletion has nothing left to erase, so it drops one. A retry after a half-done wipe may find
  // the database gone: the first attempt already did this. False: it can't be told whether an erase was pending.
  const keepPendingErase = async (marker: PendingWipeSteps['marker'], mode: WipeMode): Promise<boolean> => {
    let owner: string | null
    let request: PendingHealthErase | null
    let healthImportSince: string | null
    try {
      owner = await state.get(syncedUserKey)
      request = await eraseStore.pendingRequest()
      healthImportSince = (await eraseStore.getState()).healthImportSince
    } catch {
      // A deleted account has nothing left to erase.
      return mode === 'deleteAccount'
    }
    if (owner === null) return true
    if (mode === 'deleteAccount') await dropCarriedHealthErase(marker, owner)
    else if (request !== null) {
      const { requestId, requestedAt, knownEpoch } = request
      await carryHealthErase(marker, { owner, at: healthImportSince ?? now().toISOString(), requestId, requestedAt, knownEpoch })
    }
    return true
  }

  // A retry can't ask a closed database, so an answer it gave before stays.
  let isEraseKept = false
  let wasNoteUnreadable = false
  const keepAndCheckErase = async (steps: NonNullable<AppSyncDependencies['localData']>, mode: WipeMode) => {
    // Before keeping, which can replace or remove a damaged note.
    if ((await carriedHealthEraseState(steps.marker)) === 'unknown') wasNoteUnreadable = true
    try {
      isEraseKept = (await keepPendingErase(steps.marker, mode)) || isEraseKept
    } catch (error) {
      steps.onEraseChecked?.(true)
      throw error
    }
    steps.onEraseChecked?.(wasNoteUnreadable || !isEraseKept || (await mayCarryHealthErase(steps.marker)))
  }

  // The mode of a wipe that failed in this run. The database may be closed by then, so what finishes it must not
  // need an answer from it (RF-139).
  let unfinishedWipe: WipeMode | null = null
  let runningWipe: Promise<void> | null = null
  // This sync's database is gone. A later call must not touch the new one.
  let isWiped = false

  // One at a time: a second one could delete the new database the app opens after the first.
  const wipe = (mode: WipeMode = 'signOut'): Promise<void> => {
    if (isWiped) return Promise.resolve()
    runningWipe ??= runWipe(mode).finally(() => {
      runningWipe = null
    })
    return runningWipe
  }

  const runWipe = async (asked: WipeMode) => {
    // A failed deletion stays a deletion. The mismatch delete keeps its own mode: the new account stays signed in.
    const mode = asked === 'signOut' && unfinishedWipe === 'deleteAccount' ? 'deleteAccount' : asked
    unfinishedWipe = null
    try {
      await wipePhone(mode)
      isWiped = true
    } catch (error) {
      unfinishedWipe = mode
      localData?.onFail?.()
      throw error
    }
    localData?.onFinish?.()
  }

  const wipePhone = async (mode: WipeMode) => {
    if (!localData) throw new Error('No local data wipe configured')
    localData.onStart?.(mode)
    // Before the marker: if that can't be written, no pass starts either (RF-145).
    stop()
    await keepAndCheckErase(localData, mode)
    await runLocalDataWipe(
      {
        ...localData,
        stopSync: async () => {
          await scheduler.settled()
          // A sign-out pass that ran past its limit gets one more limit. After that the wipe goes on: the pass's next
          // request is refused once the session is gone (boundRpc) and its writes fail on the closed database.
          await withinLimit(Promise.allSettled([...directPasses]), signOutSyncLimitMs)
        },
        signOut: async () => {
          await backend?.auth.signOut()
        },
      },
      mode,
    )
  }

  const appSync: AppSync = {
    request: (trigger) => {
      if (trigger === 'foreground') {
        floorsReadFor = null
        drinkDays.opened()
      }
      // The database may be closed by a wipe: nothing to send then.
      if (trigger === 'background') void requestBeforeBackground().catch(() => undefined)
      else scheduler.request(trigger)
    },
    onCheckInsChanged: (listener) => onTableChanged('checkins', listener),
    onTableChanged,
    onHealthConsentChanged: (listener) => {
      const unsubscribes = [onTableChanged('consents', listener), onTableChanged('user_settings', listener)]
      floorListeners.add(listener)
      return () => {
        unsubscribes.forEach((unsubscribe) => unsubscribe())
        floorListeners.delete(listener)
      }
    },
    deviceId,
    ...personal,
    onRecordChanged,
    pullTables,
    outbox,
    syncNow: trackedSyncNow,
    stop,
    scheduler,
    onAccountMismatch: (listener) => {
      mismatchListeners.add(listener)
      return () => {
        mismatchListeners.delete(listener)
      }
    },
    accountBinding,
    accountState,
    ownerAccessToken: async () => {
      // Binds data without an owner first, as a pass does, so AI reading works right after the first sign-in.
      if (!backend) return null
      await accountBinding()
      return readOwnerAccessToken(backend.auth, state)
    },
    pause: async () => {
      scheduler.pause()
      await Promise.all([scheduler.settled(), Promise.allSettled([...directPasses])])
    },
    resume: scheduler.resume,
    signOut: async () => {
      // Offline, refused or slow: the count below says what did not make it.
      let isOver = false
      const lastPasses = async () => {
        const passed = await trackedSyncNow()
        // A complete pass may only just have found sleep times the account doesn't have (RF-210 part S). One more sends them,
        // within the same limit, and never after it: the phone may be wiped by then.
        if (typeof passed !== 'object' || passed.status !== 'complete') return
        if ((await own.checkIns.hasSleepTimesToSend()) && !isOver) await trackedSyncNow()
      }
      await withinLimit(
        lastPasses().catch(() => undefined),
        signOutSyncLimitMs,
      )
      isOver = true
      let changes = { pending: 0, stuck: 0 }
      let held = 0
      let waitingReviewDays = 0
      let sleepTimes = 0
      // One transaction: a pass that is still running can move a night into the outbox between two counts, and both miss it.
      await db.transaction(async (transaction) => {
        changes = await countUnsyncedChanges(createSyncOutboxRepository(transaction), { db: transaction, tables: localOnlyRecordTables })
        held = await countHeldOnboardingCopies(transaction)
        // A change of the review day can be made with health information off; it then waits here for good, so it is held too.
        waitingReviewDays = await countWaitingReviewDays(transaction)
        // With health information off they are named by the screen's line about sleep times, not by the held line.
        sleepTimes = await countSleepTimesToCompare(transaction)
      })
      const consentOn = held + waitingReviewDays + sleepTimes > 0 && (await hasHealthConsent())
      return {
        pending: changes.pending + (consentOn ? held + sleepTimes : -waitingReviewDays),
        stuck: changes.stuck,
        heldOnPhone: held + waitingReviewDays > 0 && !consentOn,
        healthErasePending: (await eraseStore.getState()).serverErasePending,
      }
    },
    wipe,
    deleteHealthData: async () => deleteHealthData(await personalHealthEraseDeps()),
    healthEraseDeps: personalHealthEraseDeps,
    accountDeletionDeps,
    hasPendingAccountDeletion: hasPendingDeletion,
    pendingAccountDeletion: async () => {
      const receipts = await receiptsFor()
      return receipts ? pendingAccountDeletion(receipts) : 'none'
    },
    checkPendingAccountDeletion: async () => {
      // The account is known to be gone: only the phone is left, also when offline.
      if (unfinishedWipe === 'deleteAccount') {
        return wipe('deleteAccount').then(
          () => 'deleted' as const,
          () => 'notDeleted' as const,
        )
      }
      const receipts = await receiptsFor()
      if (!receipts || !(await isOnline().catch(() => false))) return 'notDeleted'
      try {
        return await finishAccountDeletionOnStart({
          server: receipts.owner !== null ? accountServer : null,
          receipts,
          wipe: async () => {
            // Another screen's wipe is running or done: that screen restarts the app, not this check.
            if (runningWipe || isWiped) throw new Error('Another wipe has this phone')
            await appSync.wipe('deleteAccount')
          },
          now,
          timeoutMs: dependencies.deletionStatusTimeoutMs,
        })
      } catch {
        // Another screen has the wipe, or it failed: then its marker stays, and the next check or start finishes it.
        return 'notDeleted'
      }
    },
    keepAccount: async () => {
      if (unfinishedWipe === 'deleteAccount') {
        await wipe('deleteAccount')
        return 'deleted'
      }
      const receipts = await receiptsFor()
      if (!receipts) return 'noReceipt'
      return keepAccount({
        server: receipts.owner !== null ? accountServer : null,
        receipts,
        isOnline,
        wipe: () => appSync.wipe('deleteAccount'),
        timeoutMs: dependencies.deletionStatusTimeoutMs,
      })
    },
    exportSources,
    healthImportFloor,
    storedHealthImportSince: async () => (await eraseLocal.getState()).healthImportSince,
    hasFinishedFirstPull,
    onFirstPullFinished: (listener) => {
      firstPullListeners.add(listener)
      return () => {
        firstPullListeners.delete(listener)
      }
    },
    drinkDays: { read: drinkDays.read, onChanged: drinkDays.onChanged },
    recordEvent,
    onHealthErased: (listener) => {
      healthErasedListeners.add(listener)
      return () => {
        healthErasedListeners.delete(listener)
      }
    },
  }
  return appSync
}
