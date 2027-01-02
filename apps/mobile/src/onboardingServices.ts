import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  createEdgeFunctionCaller,
  createKeyOnlyEdgeFunctionCaller,
  createRequestDoor,
  readBackendConfig,
  readStoredUserId,
  withRequestTimeout,
  type AuthService,
  type EdgeFunctionCaller,
  type SessionStorage,
} from '@tothe100/platform-auth'
import { backendConfigWarning } from './backendConfigWarning'
import { appCrashReports } from './crashReportServices'
import { createHealthAdapter } from '@tothe100/platform-health'
import { cancelAllReminders } from '@tothe100/platform-notifications'
import {
  clearScoreChanges,
  createSyncStateRepository,
  createWeeklyReviewStateRepository,
  deleteEncryptedDatabase,
  expoSecureKeyStore,
  healthEraseStateKeys,
  isDatabaseUnopenable,
  noteProfileDetailNotSaved,
  noteScoringAnswers,
  openEncryptedDatabase,
  readAnsweredProfileDetails,
  readHealthDecisions,
  readHealthAnswersDiffer,
  readHealthEraseCount,
  readLastAppOpenDay,
  readScoreChanges,
  setupAnswersCopiedKey,
  isScoreNumberGone,
  keepStoredScoreChanges,
  storeHealthAnswersDifferSeen,
  storeLastAppOpenDay,
  type HealthRepositoryOptions,
  type NoteScoringAnswersOptions,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import {
  createSupabaseAccountServer,
  type EdgeFunctionCaller as AccountEdgeFunctionCaller,
  type HealthImportFloor,
  type RefreshSession,
} from '@tothe100/platform-sync'
import Constants from 'expo-constants'
import { CryptoDigestAlgorithm, digest, getRandomBytesAsync, randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { getNetworkStateAsync } from 'expo-network'
import { Linking } from 'react-native'
import { createAccountGate, gateDatabase, gateHealthAdapter, type AccountGate } from './accountGate'
import { createCheckInStore, type CheckInStore } from './checkInStore'
import { createScoreSnapshotStore, type ScoreSnapshotStoreDependencies } from './scoreSnapshots'
import { isAiReadingAvailable } from './supabaseAiExtractClient'
import {
  checkDeletionReceiptOnStart,
  createAppDeletionReceiptCrypto,
  createAppDeletionReceiptStore,
  createRefreshSession,
} from './deletionReceipts'
import { databaseExists, keepDatabaseOutOfBackups } from './databaseFile'
import { clearExportFolder, endExport } from './exportServices'
import { canStartOver, startFaultOf } from './failedStart'
import { createFocusDaysStore, type FocusDaysStore } from './focusDaysStore'
import { areRecordedWorkoutsOn, isProfileFromHealthOn, productEventsConsentPurpose } from './consts'
import { healthAgreementCheck, openOnboardingRepository } from './healthConsent'
import { createChangeSignal } from './changeSignal'
import { createHealthConsentChanges } from './healthConsentChanges'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createHealthWeightService, type HealthWeightService } from './healthWeight'
import { agreementDaysOf, createWorkoutsReader, type HealthAgreementSource } from './healthWorkouts'
import type { EmailSignIn, OnboardingServices } from './hooks'
import { createProfileFromHealth, type ProfileFromHealth } from './profileFromHealth'
import { appLanguage, i18n } from './i18n'
import { appUnits } from './units'
import { appExtrasEveryDay } from './extras'
import { createPastReadingsStore, type PastReadingsStore } from './pastReadings'
import { createSavedReadingsStore, type SavedReadingsStore } from './savedReadings'
import { createMealLogStore, type MealLogStore } from './mealLogStore'
import { createNeedHelpServices, forgetNeedHelpCountry } from './needHelpServices'
import { appNotifier, requestReminderPermission } from './notificationServices'
import { createOnboardingStore, type OnboardingStore, type OnboardingStoreDependencies } from './onboardingStore'
import { appPendingDeleteReminder } from './pendingDeleteReminder'
import { clearPhotoFiles } from './photoFiles'
import { createQuitPlanStore, type QuitPlanStore } from './quitPlanStore'
import type { ReviewDaysStore } from './reviewDays'
import { createReviewDaysStore } from './reviewDaysStore'
import { appScreenLinks } from './screenLinks'
import { mayCarryHealthErase } from './sync/carriedHealthErase'
import { appWipeState } from './wipeState'
import {
  boundRpc,
  createAppSync,
  deletedNoticeKey,
  finishPendingWipe,
  mealLogSyncTables,
  onAnyTableChanged,
  profileSyncTables,
  quitPlanSyncTables,
  reviewDaysSyncTables,
  setupAnswersSyncTables,
  readPendingWipe,
  readSyncedProvider,
  removeDeviceSettingsFrom,
  runLocalDataWipe,
  takeDeletedNotice,
  takeWelcomeNotice,
  weeklyReviewSyncTables,
  welcomeNoticeKey,
  wipePendingKey,
  type AppSync,
  type AppSyncDependencies,
  type PendingWipeSteps,
  type SessionEdgeFunctionCaller,
  type SessionRpcCaller,
  type WelcomeNotice,
  type WipeMode,
} from './sync'
import { createWeeklyReviewStore, type WeeklyReviewStore } from './weeklyReviewStore'

// Everything the app gives its sync, past scores and setup. These are optional in their own types, because many tests need
// only a few. The app must give them all, so it says `satisfies` with these types: one left out fails the type check. A new
// optional one does too, until the app gives it or it is named here as a real option.
type AppSyncGiven = Required<Omit<AppSyncDependencies, 'scheduler' | 'signOutSyncLimitMs' | 'deletionStatusTimeoutMs' | 'deletionReceipts' | 'localData'>> & {
  localData: Required<NonNullable<AppSyncDependencies['localData']>>
  // `undefined` only in a build without a backend.
  deletionReceipts: AppSyncDependencies['deletionReceipts']
}
type ScoreSnapshotsGiven = Required<ScoreSnapshotStoreDependencies>
type OnboardingGiven = Required<Omit<OnboardingStoreDependencies, 'healthConsentText'>>

const deviceRegion = (): string | null => getLocales()[0]?.regionCode ?? null

// Online unless the phone says there is no connection (the same rule as `useIsOffline`).
const isPhoneOnline = async (): Promise<boolean> => {
  const { isConnected, isInternetReachable } = await getNetworkStateAsync().catch(() => ({ isConnected: null, isInternetReachable: null }))
  return isConnected !== false && isInternetReachable !== false
}

// platform-sync's account calls take a caller that answers `{ status, data }` and throws when no answer arrived.
const toAccountEdgeFunctionCaller =
  (callFunction: EdgeFunctionCaller): AccountEdgeFunctionCaller =>
  async (name, body) => {
    const reply = await callFunction(name, body)
    if (reply.status === 'answered') return { status: reply.httpStatus, data: reply.body }
    if (reply.status === 'signedOut') return { status: 401, data: null }
    throw new Error('No answer from the server')
  }

type AppBackend = {
  auth: AuthService
  rpc: SessionRpcCaller
  // AI reading (`quota`, `ai-extract`), only as the owner of this phone's data (RF-128).
  callFunction: EdgeFunctionCaller
  // The account calls (`delete-account`, `export-data`), with the token their caller checked (RF-128).
  accountFunction: SessionEdgeFunctionCaller
  // Edge functions with the publishable key and no session: only `account-deletion-status` (architecture 5.4.2 section 3).
  anonCallFunction: EdgeFunctionCaller
  // supabase-js `refreshSession`, once, before a wipe on `not_found` (Dr. Fatima C2).
  refreshSession: RefreshSession
  startAutoRefresh: () => void
  stopAutoRefresh: () => void
}

// The backend comes from build configuration (apps/mobile/.env.example). Without it the app works on the
// phone only: sign-in answers "unavailable" and nothing syncs.
// TODO(Gunduz): pick the regional project from the user's region once there is more than one (architecture 8).
const backendConfig = readBackendConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
const backendWarning = backendConfigWarning(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
if (backendWarning) console.warn(backendWarning)

let backend: AppBackend | null | undefined

const storedSession = createChunkedSessionStorage(expoSecureKeyStore)

let userAtStart: Promise<string | null> | null = null

// Read once per app start, before the backend client touches the session (RF-126): its refresh removes a revoked one.
const readUserAtStart = (): Promise<string | null> => {
  userAtStart ??= readStoredUserId(storedSession).catch((error: unknown) => {
    userAtStart = null
    throw error
  })
  return userAtStart
}

// The client's own storage. Whoever creates the client first, nothing it does comes before the read above. The waits in
// `getItem` and `removeItem` cover for each other: Supabase reads the session before it removes one. So no test
// fails when only one of the two is gone; with both gone, `accountGateServices.test.ts` does.
const clientSessionStorage: SessionStorage = {
  getItem: async (key) => {
    await readUserAtStart()
    return storedSession.getItem(key)
  },
  setItem: async (key, value) => {
    await readUserAtStart()
    await storedSession.setItem(key, value)
  },
  removeItem: async (key) => {
    await readUserAtStart()
    await storedSession.removeItem(key)
  },
}

// One door for every server call (RF-126). The account gate closes and opens it.
const requestDoor = createRequestDoor()
const guardedFetch = requestDoor.guard((input, init) => fetch(input, init))
// The export and the account deletion have no Cancel, so a request that stalls would keep their screen waiting for good.
const accountFetch = withRequestTimeout(guardedFetch, { timeoutMs: 60_000 })

export const appBackend = (): AppBackend | null => {
  if (backend !== undefined) return backend
  if (!backendConfig) {
    backend = null
    return backend
  }
  const functions = { ...backendConfig, fetch: guardedFetch }
  const client = createBackendClient({ ...backendConfig, storage: clientSessionStorage, fetch: guardedFetch })
  backend = {
    auth: createAuthService(client.auth, { sessionStorage: storedSession }),
    // supabase-js keeps an Authorization header that is already set; without it, it reads the session's token again.
    rpc: (fn, args, accessToken) => client.rpc(fn, args).setHeader('Authorization', `Bearer ${accessToken}`),
    callFunction: createEdgeFunctionCaller({ ...functions, accessToken: async () => (await openAppSync()).ownerAccessToken() }),
    accountFunction: (name, body, accessToken) =>
      toAccountEdgeFunctionCaller(createEdgeFunctionCaller({ ...functions, fetch: accountFetch, accessToken: async () => accessToken }))(name, body),
    anonCallFunction: createKeyOnlyEdgeFunctionCaller(functions),
    refreshSession: createRefreshSession(client.auth),
    startAutoRefresh: () => void client.auth.startAutoRefresh(),
    stopAutoRefresh: () => void client.auth.stopAutoRefresh(),
  }
  return backend
}

let accountGate: AccountGate | null = null
let stopFollowingAuth: () => void = () => undefined

/** The app's account gate (RF-126): one for the whole app. */
export const appAccountGate = (): AccountGate => {
  if (accountGate) return accountGate
  const gate = createAccountGate({
    hasBackend: backendConfig !== null,
    readUserAtStart,
    readStoredUser: () => readStoredUserId(storedSession),
    openSync: openAppSync,
    door: requestDoor,
  })
  accountGate = gate
  stopFollowingAuth = followAuthUser(gate)
  return gate
}

// Auth reports who is signed in: another user is checked with work waiting, "no user" isn't. The listener answers
// nothing and waits for nothing, because supabase-js waits for its listeners before a sign-in returns.
const followAuthUser = (gate: AccountGate): (() => void) => {
  let isFollowing = true
  let unsubscribe: () => void = () => undefined
  // Supabase reads the session for every new listener, and nothing would catch that failing.
  const followOnceReadable = () => {
    const stopWaiting = gate.onChange(() => {
      if (gate.state() === 'checking' || gate.state() === 'unreadable') return
      stopWaiting()
      void follow()
    })
    unsubscribe = stopWaiting
  }
  const follow = async () => {
    let lastUserId: string | null
    try {
      lastUserId = await readUserAtStart()
    } catch {
      if (isFollowing) followOnceReadable()
      return
    }
    if (!isFollowing) return
    unsubscribe =
      appBackend()?.auth.onChange(({ userId }) => {
        if (userId === lastUserId) return
        lastUserId = userId
        void (userId === null ? gate.refresh() : gate.recheck(userId))
      }) ?? unsubscribe
  }
  void follow()
  return () => {
    isFollowing = false
    unsubscribe()
  }
}

/** Tests only: what a cold start begins with. The next call builds a new gate and reads the stored session again. */
export const forgetAccountGate = (): void => {
  stopFollowingAuth()
  accountGate = null
  userAtStart = null
  requestDoor.open()
}

/** Sign-in with an emailed code, in the gate's order (RF-126). Null in a build without a backend. */
export const createAppEmailSignIn = (): EmailSignIn | null => {
  const auth = appBackend()?.auth ?? null
  if (!auth) return null
  return {
    sendCode: auth.sendEmailCode,
    verifyCode: async (email, code) => {
      const outcome = await appAccountGate().switchAccount(() => auth.verifyEmailCode(email, code))
      return outcome === 'cancelled' || outcome === 'unavailable' ? 'failed' : outcome
    },
  }
}

const healthImportFloor = async (): Promise<HealthImportFloor> => {
  // No Health read while a wipe runs or after it failed, also when the database is still open (RF-145).
  if (appWipeState.isActive()) return { canReadHealth: false, reason: 'offline' }
  return (await openAppSync()).healthImportFloor()
}

// From the database itself, as the floor: this runs inside the account gate's own work (RF-241).
const hasHealthConsentForRead = async (): Promise<boolean> => openOnboardingRepository(await openAppDatabase()).hasHealthConsent()

// For a screen that must not take what was held back for "no data": it rejects then. The agreement is asked for last.
const healthReader = (isWanted: () => boolean) =>
  gateHealthAdapter(createFlooredHealthAdapter(createHealthAdapter(), healthImportFloor, hasHealthConsentForRead, isWanted), (work) => appAccountGate().run(work))

const openAppProfileFromHealth = async (): Promise<ProfileFromHealth> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  return createProfileFromHealth({
    readerFor: healthReader,
    hasFinishedFirstPull: sync.hasFinishedFirstPull,
    readHealthEraseCount: () => readHealthEraseCount(db),
    readAnswered: () => readAnsweredProfileDetails(db),
    noteNotSaved: (detail, unlessHealthErasedSince) =>
      noteProfileDetailNotSaved(db, detail, { checkHealthAgreement: healthAgreementCheck(deviceRegion()), unlessHealthErasedSince }),
  })
}

const appProfileFromHealth: ProfileFromHealth = {
  find: async (wanted, isWanted) => (await openAppProfileFromHealth()).find(wanted, isWanted),
  noteNotSaved: async (detail, healthEraseCount) => (await openAppProfileFromHealth()).noteNotSaved(detail, healthEraseCount),
}

// The real services for the app. Onboarding answers stay on the phone; only signing in talks to the backend.
export const createAppOnboardingServices = (): OnboardingServices => {
  const auth = appBackend()?.auth ?? null
  const emailSignIn = createAppEmailSignIn()
  // Every Health read goes through the import floor (decision 53): past days deleted with "Delete my health
  // information" never come back, and signed in, nothing is read until the server's erase time is known. The floor also asks
  // for the health agreement, right before each read (RF-241).
  // The account gate is outside the floor, which answers "no data" when it can't be read (RF-126).
  const healthAdapter = gateHealthAdapter(
    createFlooredHealthAdapter(createHealthAdapter(), healthImportFloor, hasHealthConsentForRead),
    (work) => appAccountGate().run(work),
  )
  return {
    healthAdapter,
    readWorkouts: areRecordedWorkoutsOn
      ? createWorkoutsReader({
          adapter: createHealthAdapter(),
          gate: (adapter) => gateHealthAdapter(adapter, (work) => appAccountGate().run(work)),
          readFloor: healthImportFloor,
          hasHealthConsent: hasHealthConsentForRead,
          readHealthDecisions: readAppHealthDecisions,
        })
      : undefined,
    healthAgreementDays: areRecordedWorkoutsOn ? appHealthAgreementDays : undefined,
    readLatestWeight: async (options) => (await openAppHealthWeightService()).readLatest(options),
    deleteHealthWeight: async (day) => (await openAppHealthWeightService()).deleteWeight(day),
    healthReader,
    profileFromHealth: isProfileFromHealthOn ? appProfileFromHealth : undefined,
    healthImportFloor: () => appAccountGate().run(healthImportFloor),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    region: deviceRegion(),
    now: () => new Date(),
    openUrl: (url) => Linking.openURL(url),
    // Screen 9's "Continue" (NT6): the system prompt once, local reminders only.
    requestNotificationPermission: () => requestReminderPermission(),
    recordProductEvent: (name) => {
      openAppSync().then(
        (sync) => sync.recordEvent(name),
        () => undefined,
      )
    },
    // Apple and Google need the developer accounts (platform-auth README); until then they are unavailable.
    // A failed provider sign-in is treated like an unavailable one: the screen says so and stays.
    signIn: async (provider) => {
      if (!auth || provider === 'email' || !auth.hasProvider(provider)) return 'unavailable'
      const outcome = await appAccountGate().switchAccount(() => auth.signInWithProvider(provider))
      return outcome === 'failed' || outcome === 'invalidCode' ? 'unavailable' : outcome
    },
    emailSignIn,
    canSignInWith: (provider) => (provider === 'email' ? emailSignIn !== null : (auth?.hasProvider(provider) ?? false)),
    canReadMeals: isAiReadingAvailable({ backend: auth, isDevelopment: __DEV__ }),
    hasBackend: auth !== null,
    // The account gate's own answer, so the save step and the routes never disagree (RF-126).
    isSignedIn: async () => appAccountGate().isSignedIn(),
    healthAnswersDiffer: {
      read: async () => {
        // Both before the wait: a wipe during it must not make this read open the next database.
        const sync = await openPersonalSync()
        const db = await openPersonalDatabase()
        // Before the pass has ended a "no" may still be on its way: a "yes" given then would lose to it again.
        await sync.scheduler.settled()
        // After a wipe the open screens close first, so Home is in front for a moment with the closed database (RF-311).
        if (appWipeState.isActive()) return []
        return readHealthAnswersDiffer(db)
      },
      markSeen: async (ids) => storeHealthAnswersDifferSeen(await openPersonalDatabase(), ids),
      onChange: onAppHealthConsentChanged,
    },
    onHealthTextShown: () => {
      openAppSync().then(
        (sync) => sync.request('recordSaved'),
        () => undefined,
      )
    },
    onAccountChange: (listener) => appAccountGate().onChange(listener),
    takeDeletedNotice: () => takeDeletedNotice(expoSecureKeyStore),
    needHelp: createNeedHelpServices(),
    language: appLanguage,
    units: appUnits,
    takeWelcomeNotice: () => takeWelcomeNotice(expoSecureKeyStore),
    clearPhotoFiles,
    clearExportFolder,
    mayEraseWait: mayHealthEraseWait,
    // RF-53: in `sync_state` on this phone only (platform-storage appOpenMark.ts).
    lastAppOpenDay: {
      isStopped: appWipeState.isActive,
      read: async () => readLastAppOpenDay(await openPersonalDatabase()),
      record: async (checkInDay) => storeLastAppOpenDay(await openPersonalDatabase(), checkInDay),
    },
  }
}

let openingDatabase: Promise<SqlDatabase> | null = null

// The deletion receipt in secure storage (architecture 5.4.2 section 1): this device only, outside the database.
const deletionReceiptStore = createAppDeletionReceiptStore(expoSecureKeyStore)
const deletionReceiptCrypto = createAppDeletionReceiptCrypto({
  getRandomBytesAsync,
  // A copy, so the bytes sit in a plain ArrayBuffer (expo-crypto takes no SharedArrayBuffer view).
  digest: (_algorithm, data) => digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(data)),
})

/** Onboarding screen 1 then says once that the account is deleted (`deletedNotice`). */
export const markDeletedNotice = async (): Promise<void> => {
  await expoSecureKeyStore.setItem(deletedNoticeKey, '1')
}

// The receipt check after the database opens and before anything uses it (5.4.2 section 2). Hosted builds only: the
// phone-only build has no backend and no receipt, so its start is unchanged. `deleted`: a fresh database instead.
const checkPendingDeletionOnStart = async (db: SqlDatabase): Promise<SqlDatabase> => {
  const server = appBackend()
  if (!server) return db
  const check = await checkDeletionReceiptOnStart({
    db,
    store: deletionReceiptStore,
    // Through boundRpc like every account call (only the status is used here; it needs no session).
    server: createSupabaseAccountServer({
      rpc: boundRpc(server.rpc, server.auth, createSyncStateRepository(db)),
      invoke: toAccountEdgeFunctionCaller(server.anonCallFunction),
    }),
    refreshSession: server.refreshSession,
    isOnline: isPhoneOnline,
    // Nothing runs yet, so there is no sync to stop.
    wipe: () => runLocalDataWipe({ ...wipeSteps(db), signOut: async () => void (await server.auth.signOut()), stopSync: async () => undefined }, 'deleteAccount'),
    markDeletedNotice,
    now: () => new Date(),
  })
  if (check === 'stillPending') appPendingDeleteReminder.markStillPending()
  return check === 'deleted' ? (await openEncryptedDatabase({ databaseExists })).db : db
}

// Every wipe (sign-out, the account-mismatch delete, account deletion, and an interrupted one finished at start) cancels
// the waiting reminders (NT5), so a wiped phone never reminds the next person. "Delete my health information" is not a
// wipe and keeps them: they hold no health content and the account stays.
export const cancelScheduledNotifications = (): Promise<void> => cancelAllReminders(appNotifier())

// The sign-out wipe's steps outside the database (architecture 5.3.3). `db` is the open connection, if any.
const wipeSteps = (db: SqlDatabase | null): Omit<PendingWipeSteps, 'signOut'> => ({
  marker: expoSecureKeyStore,
  deleteDatabase: () => deleteEncryptedDatabase({ keyStore: expoSecureKeyStore, db }),
  cancelNotifications: cancelScheduledNotifications,
  removeDeviceSettings: async () => {
    // Stops crash reports and forgets the yes (RF-196).
    await appCrashReports().turnOff()
    await removeDeviceSettingsFrom(expoSecureKeyStore, endExport)()
    forgetNeedHelpCountry()
    appLanguage.forgetSaved()
    appUnits.forget()
    appExtrasEveryDay.forget()
    // A photo that can't be deleted doesn't stop the wipe: the screen says so (`wipeWithFiles`), or Welcome (RF-158).
    clearPhotoFiles()
  },
})

// The last wipe of this run left an erase waiting, or couldn't tell. The note alone doesn't show the second (RF-183).
let mayEraseWaitAfterWipe = false

/**
 * Whether a "Delete my health information", of any account, may still have to be sent from this phone: noted in secure
 * storage by a wipe, or pending in the app's own open database. Then no text says that deleting the app helps, because it
 * could stop that erase (RF-183). True also when it can't be told. Never throws.
 */
export const mayHealthEraseWait = async (): Promise<boolean> => {
  // The note first: after a sign-in it moves to the database, so this order can't miss it.
  if (mayEraseWaitAfterWipe || (await mayCarryHealthErase(expoSecureKeyStore))) return true
  try {
    return (await createSyncStateRepository(await openPersonalDatabase()).get(healthEraseStateKeys.serverErasePending)) !== null
  } catch {
    return true
  }
}

// The connection of a start whose receipt check has not ended. A wipe that failed there can leave it open, and then the
// file can't be deleted by the next try.
let databaseAtStart: SqlDatabase | null = null

// The database has opened in this run, and no wipe has removed it since. Then "Delete and start again" writes no marker:
// the next cold start would delete a database that works. When its file is damaged only after that, the button does nothing
// until the app is closed and opened again.
let hasDatabaseOpened = false

// The start failed: an unfinished wipe has its own screen (RF-145; the marker is still there exactly when one is), and so
// has a database that doesn't open for a reason the app knows (RF-191, MOB-006).
const reportFailedStart = async (error: unknown): Promise<void> => {
  const failed = await readPendingWipe(expoSecureKeyStore).catch(() => 'unknown' as const)
  if (failed !== null) {
    appScreenLinks.startWipe()
    appWipeState.failAtStart(failed, await mayCarryHealthErase(expoSecureKeyStore))
    return
  }
  const fault = startFaultOf(error)
  if (fault !== null) {
    appScreenLinks.startWipe()
    appWipeState.failAtStart(fault, await mayCarryHealthErase(expoSecureKeyStore))
    return
  }
  if (!appWipeState.isFromStart()) return
  // The wipe is finished now, and something else is wrong: the existing error screens say so.
  appScreenLinks.finishWipe()
  appWipeState.reset()
}

// A later try worked. The account gate answers first, so "can't open right now" doesn't show in between.
const finishFailedStart = async (): Promise<void> => {
  if (!appWipeState.isFromStart()) return
  const gate = appAccountGate()
  void gate.retry()
  await new Promise<void>((resolve) => {
    const stop = gate.onChange(() => finishOnceAnswered())
    const finishOnceAnswered = () => {
      if (gate.state() === 'checking' || gate.state() === 'rechecking') return
      stop()
      resolve()
    }
    finishOnceAnswered()
  })
  appWipeState.finish()
}

// The check and the marker of a confirmed "Delete and start again". Only inside a start, so no other start fits in between.
const markStartOver = async (): Promise<void> => {
  if (hasDatabaseOpened) return
  try {
    if (!(await isDatabaseUnopenable())) return
    if ((await readPendingWipe(expoSecureKeyStore)) !== null) return
    await expoSecureKeyStore.setItem(wipePendingKey, 'startOver' satisfies WipeMode)
  } catch {
    // Nothing was deleted. The rest of the start finds out what is true now.
  }
}

// One encrypted connection for the whole app. A failed open is not kept, so "Try again" opens it again. A sign-out wipe
// that stopped half way (the app was killed) is finished first, so the app never opens a half-deleted database.
export const openAppDatabase = (): Promise<SqlDatabase> => startDatabase()

const startDatabase = (beforePendingWipe?: () => Promise<void>): Promise<SqlDatabase> => {
  openingDatabase ??= (async () => {
    await keepDatabaseOutOfBackups()
    await beforePendingWipe?.()
    const hasFinishedWipe = await finishPendingWipe({
      ...wipeSteps(databaseAtStart),
      signOut: async () => {
        await appBackend()?.auth.signOut()
      },
    })
    // A finished wipe closed it. It may be closed already, so it isn't used again.
    if (!hasFinishedWipe) await databaseAtStart?.close().catch(() => undefined)
    databaseAtStart = (await openEncryptedDatabase({ databaseExists })).db
    hasDatabaseOpened = true
    const db = await checkPendingDeletionOnStart(databaseAtStart)
    databaseAtStart = null
    return db
  })().catch(async (error: unknown) => {
    await reportFailedStart(error)
    openingDatabase = null
    throw error
  })
  void openingDatabase.then(finishFailedStart, () => undefined)
  return openingDatabase
}

/**
 * "Delete and start again" when the database's key is gone (RF-191) or its file can't be read (MOB-006), after the person
 * has confirmed it. A start of its own checks once more, on a new connection: only when the database really can't be opened
 * is the wipe's marker written, and the same start then finishes that wipe like any interrupted one. When it can be opened,
 * or that can't be told right now, nothing is deleted and the start says so.
 */
export const startOverWithoutKey = async (): Promise<void> => {
  const { failedMode, isRetrying } = appWipeState.snapshot()
  if (!canStartOver(failedMode) || isRetrying) return
  appWipeState.retry()
  // A start that runs already goes first. If it opens the database, there is nothing to start over.
  while (openingDatabase) if (await openingDatabase.then(() => true, () => false)) return
  // It may have reported the same again.
  appWipeState.retry()
  await startDatabase(markStartOver).catch(() => undefined)
}

/** The app's database behind the account gate (RF-126), for everything that reads or writes the person's information. */
export const openPersonalDatabase = async (): Promise<SqlDatabase> =>
  gateDatabase(await openAppDatabase(), (work) => appAccountGate().run(work))

let openingSync: Promise<AppSync> | null = null

// Sync for the whole app (architecture 5.3). Consent is read from the local consents table before every pass.
export const openAppSync = (): Promise<AppSync> => {
  openingSync ??= (async () => {
    const db = await openAppDatabase()
    const consents = openOnboardingRepository(db)
    const server = appBackend()
    const sync = await createAppSync({
      db,
      runPersonal: (work) => appAccountGate().run(work),
      personalDb: gateDatabase(db, (work) => appAccountGate().run(work)),
      backend: server
        ? {
            auth: server.auth,
            rpc: server.rpc,
            invoke: server.accountFunction,
            anonInvoke: toAccountEdgeFunctionCaller(server.anonCallFunction),
          }
        : null,
      // Hosted only: the phone-only build keeps "Delete my account" as a phone wipe (no receipt, no server).
      deletionReceipts: server ? { store: deletionReceiptStore, crypto: deletionReceiptCrypto, refreshSession: server.refreshSession } : undefined,
      isOnline: isPhoneOnline,
      hasHealthConsent: () => consents.hasHealthConsent(),
      region: deviceRegion(),
      allowsProductEvents: async () => (await consents.latestConsent(productEventsConsentPurpose))?.granted === true,
      appVersion: Constants.expoConfig?.version ?? '0.0.0',
      buildCommit: Constants.expoConfig?.extra?.buildCommit,
      newId: randomUUID,
      now: () => new Date(),
      endExport,
      clearPhotoFiles,
      // Every wipe of the running app goes through this sync, so links and reminder taps are blocked here (RF-140), and
      // the root layout hears here how it ended (RF-145).
      localData: {
        ...wipeSteps(db),
        onStart: (mode) => {
          appScreenLinks.startWipe()
          appWipeState.start(mode)
        },
        onEraseChecked: (mayWait) => {
          mayEraseWaitAfterWipe = mayWait
          appWipeState.checkedErase(mayWait)
        },
        onFinish: appWipeState.finish,
        onFail: appWipeState.fail,
      },
    } satisfies AppSyncGiven)
    // A refused pass of an account that is known already is not news.
    sync.onAccountMismatch(() => {
      if (appAccountGate().state() !== 'otherAccount') void appAccountGate().recheck()
    })
    return sync
  })().catch((error: unknown) => {
    openingSync = null
    throw error
  })
  return openingSync
}

// For the stores: opened only once the data may be read (RF-126), so a provider stays `loading` for another account.
// Asked for again after the wait, since a wipe may have replaced the database meanwhile.
const openPersonalSync = async (): Promise<AppSync> => {
  await openAppSync()
  await appAccountGate().whenOpen()
  return openAppSync()
}

/**
 * After `AppSync.wipe` (sign-out, the account-mismatch delete, account deletion): forget the closed database and the
 * sync built on it, so the next screen opens a fresh database (new key, new device id, no owner). Every provider that
 * holds a store from the old database must open its store again (the root layout remounts them).
 */
export const resetAppServices = (): void => {
  // After a wipe finished by the app start, the database that just opened is the new one already.
  if (!appWipeState.isFromStart()) {
    openingDatabase = null
    hasDatabaseOpened = false
    openingSync = null
  }
  isRestartAsked = false
  appScreenLinks.finishWipe()
  appWipeState.reset()
  // After the mismatch delete the old answer would refuse the new, empty database: work waits for the new one instead.
  void (accountGate?.state() === 'otherAccount' ? accountGate.recheck() : accountGate?.refresh())
  resetListeners.forEach((listener) => listener())
}

const resetListeners = new Set<() => void>()

const restartListeners = new Set<() => void>()

// One restart per wipe: a screen and the root layout can both ask (RF-145).
let isRestartAsked = false
let isMarkingNotice = false

/**
 * After a wipe: start again at the first screen. The root layout closes the open screens under the cover, then goes to
 * `/` and calls `resetAppServices`. Don't call that from a screen: with two full-screen screens open its remount leaves
 * a black one on iOS (RF-137).
 */
export const requestAppRestart = (): void => {
  if (isRestartAsked) return
  restartListeners.forEach((listener) => listener())
  isRestartAsked = true
}

/** For the root layout. Returns an unsubscribe. */
export const onAppRestartRequested = (listener: () => void): (() => void) => {
  restartListeners.add(listener)
  return () => {
    restartListeners.delete(listener)
  }
}

/** The root layout remounts its providers when the app services were reset. Returns an unsubscribe. */
export const onAppServicesReset = (listener: () => void): (() => void) => {
  resetListeners.add(listener)
  return () => {
    resetListeners.delete(listener)
  }
}

/**
 * After a sign-out or the mismatch delete finished in this session: onboarding screen 1 says so once. Set after the wipe
 * (the wipe removes device settings); a failure only loses the notice.
 */
export const markWelcomeNotice = async (notice: WelcomeNotice): Promise<void> => {
  await expoSecureKeyStore.setItem(welcomeNoticeKey, notice)
}

/** After a wipe: Welcome says once what was finished, by the wipe's own kind, and the app starts again. Asked twice, it does it once. */
export const restartAfterWipe = async (): Promise<void> => {
  const mode = appWipeState.mode()
  // No mode: the app has reset by now, and a second restart would hit the new one.
  if (mode === null || isRestartAsked || isMarkingNotice) return
  // The start marks it itself, before it clears the wipe's marker.
  if (mode === 'unknown' || appWipeState.isFromStart()) {
    requestAppRestart()
    return
  }
  isMarkingNotice = true
  try {
    await (mode === 'deleteAccount' ? markDeletedNotice() : markWelcomeNotice(mode === 'keepSession' ? 'mismatchDone' : 'signedOut'))
  } catch {
    // Only the notice is lost.
  }
  isMarkingNotice = false
  requestAppRestart()
}

/** Mismatch screen's method hint: how the earlier account signed in, or null when unknown (other-screens 3). */
export const readEarlierSignInMethod = async (): Promise<'apple' | 'google' | 'email' | null> => readSyncedProvider(await openAppDatabase())

/** Mismatch screen, "Sign in with the earlier account": leaves the new account's session; the data stays, bound. */
export const signOutKeepingData = async (): Promise<void> => {
  await appBackend()?.auth.signOut()
}

export const isSignedIn = async (): Promise<boolean> => ((await appBackend()?.auth.current())?.userId ?? null) !== null

/** A build with a backend can sign in (RF-29); the phone-only build has nothing to sign in to. */
export const canSignIn = (): boolean => appBackend() !== null

// The setup weight and close people are in `periodic_answers` now, not in the setup answers any more (RF-210).
const isSetupCopied = async (db: SqlDatabase): Promise<boolean> => (await createSyncStateRepository(db).get(setupAnswersCopiedKey)) !== null

// Copied in scoreHistoryTestHarness.tsx (`openApp`): a change here must be made there too.
export const openAppCheckInStore = async (): Promise<CheckInStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  // Read last, before the store is returned, so an erase while it opens is not missed (RF-131).
  const healthEraseCount = await readHealthEraseCount(db)
  return createCheckInStore(sync.checkIns, {
    healthEraseCount,
    readHealthEraseCount: () => readHealthEraseCount(db),
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('checkInSaved'),
    onEvent: (name) => void sync.recordEvent(name),
    onExternalChange: sync.onCheckInsChanged,
    onHealthErased: sync.onHealthErased,
    scoreSnapshots: createScoreSnapshotStore(sync.scoreSnapshots, {
      now: () => new Date(),
      newId: randomUUID,
      deviceId: sync.deviceId,
      onSaved: () => sync.request('recordSaved'),
      // An erased day is never rescored (decision 53): past rows start after the Health import floor's day.
      readHealthImportFloor: () => sync.healthImportFloor(),
      // Another phone's rows for past days are pulled before any is written here (RF-113 2).
      hasFinishedFirstPull: () => sync.hasFinishedFirstPull(),
      // Home's baseline day 1 restarts after an erase (RF-113 14): the phone's stored floor, offline too.
      readStoredHealthImportSince: () => sync.storedHealthImportSince(),
      // Home's baseline start waits for the first pull, then is read again (RF-113 14).
      onFirstPullFinished: sync.onFirstPullFinished,
      requestFirstPull: () => sync.request('foreground'),
      isScoreNumberGone: () => isScoreNumberGone(db),
      isSetupCopied: () => isSetupCopied(db),
      noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, { ...options, checkHealthAgreement: healthAgreementCheck(deviceRegion()) } satisfies NoteScoringAnswersOptions & Required<Pick<NoteScoringAnswersOptions, 'checkHealthAgreement'>>),
      scoreChanges: {
        read: () => readScoreChanges(db),
        keepStored: (seen) => keepStoredScoreChanges(db, seen),
        clear: (followed) => clearScoreChanges(db, followed),
      },
    } satisfies ScoreSnapshotsGiven),
  })
}

// Snap or say's confirmed AI meal results (food_days), in the same encrypted database; synced like check-ins. A pull
// from another phone reloads them, so the Drinks card's "From your logs" line is current without a restart.
export const openAppMealLogStore = async (): Promise<MealLogStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  return createMealLogStore(sync.foodDays, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('recordSaved'),
    onExternalChange: onAnyTableChanged(sync, mealLogSyncTables),
    drinkDays: sync.drinkDays,
    loadCheckIns: (fromDay, toDay) => sync.checkIns.listDays(fromDay, toDay),
    readHealthEraseCount: () => readHealthEraseCount(db),
  })
}

// A reading saved, changed or deleted on this phone: the Health numbers screens write it themselves.
export const appReadingChanges = createChangeSignal()

const onReadingsChanged = (sync: AppSync) => (listener: () => void) => {
  const unsubscribes = [appReadingChanges.subscribe(listener), onAnyTableChanged(sync, ['health_numbers', 'health_number_settings'])(listener)]
  return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
}

// The saved health readings, for the score, Home, Areas to add and the Health numbers page. Read again after a reading saved
// here, a pull from another phone and a health erase.
// Copied in scoreHistoryTestHarness.tsx (`openApp`): a change here must be made there too.
export const openAppSavedReadingsStore = async (): Promise<SavedReadingsStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  return createSavedReadingsStore(
    { readings: sync.healthNumbers, settings: sync.healthNumberSettings },
    { readScoreChanges: () => readScoreChanges(db), readHealthEraseCount: () => readHealthEraseCount(db), onExternalChange: onReadingsChanged(sync) },
  )
}

// The same readings with their values, for the past readings list and the change page.
export const openAppPastReadingsStore = async (): Promise<PastReadingsStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  return createPastReadingsStore(sync.healthNumbers, { readHealthEraseCount: () => readHealthEraseCount(db), onExternalChange: onReadingsChanged(sync) })
}

// The weekly review's answers, periodic answers and focus (migration 6), in the same encrypted database. The three
// repositories queue every change for sync in the same transaction; the review's local state stays on the phone.
// The typical day is written to the synced profile (RF-89): queued in the same transaction, and it asks for a pass.
// A pull from another phone reloads the review and Home's focus card (both read the weekly review snapshot), and a pull
// of the profile reloads the typical day.
// Copied in scoreHistoryTestHarness.tsx (`openApp`): a change here must be made there too.
export const openAppWeeklyReviewStore = async (): Promise<WeeklyReviewStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  // Read before the store is returned, so an erase while it opens is not missed (RF-101).
  const healthEraseCount = await readHealthEraseCount(db)
  return createWeeklyReviewStore(
    {
      weeklyAnswers: sync.weeklyAnswers,
      periodicAnswers: sync.periodicAnswers,
      healthWeights: sync.healthWeights,
      focus: sync.focus,
      state: createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged, checkHealthAgreement: healthAgreementCheck(deviceRegion()) } satisfies Required<HealthRepositoryOptions>),
    },
    {
      now: () => new Date(),
      newId: randomUUID,
      deviceId: sync.deviceId,
      onSaved: () => sync.request('recordSaved'),
      onEvent: (name) => void sync.recordEvent(name),
      onExternalChange: (listener) => {
        const unsubscribes = [
          onAnyTableChanged(sync, [...weeklyReviewSyncTables, ...profileSyncTables])(listener),
          appHealthWeightChanges.subscribe(listener),
        ]
        return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
      },
      onHealthErased: sync.onHealthErased,
      healthEraseCount,
      readHealthEraseCount: () => readHealthEraseCount(db),
      readScoreChanges: () => readScoreChanges(db),
      isSetupCopied: () => isSetupCopied(db),
    },
  )
}

// The weight from the health app was saved, replaced or deleted on this phone: the weekly review's data is read again.
const appHealthWeightChanges = createChangeSignal()

/** Reads and deletes the weight from the health app (healthWeight.ts). */
export const openAppHealthWeightService = async (): Promise<HealthWeightService> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  return createHealthWeightService({
    adapter: createHealthAdapter(),
    gate: (adapter) => gateHealthAdapter(adapter, (work) => appAccountGate().run(work)),
    readFloor: healthImportFloor,
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    readHealthEraseCount: () => readHealthEraseCount(db),
    repository: sync.healthWeights,
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onChanged: () => {
      sync.request('recordSaved')
      appHealthWeightChanges.notify()
    },
  })
}

// Counted focus days (architecture 5.3.6, migration 13), in the same encrypted database. Each write is queued for sync
// and asks for a pass. A pull from another phone, or a health erase, reads them again (focus detail, Home's card).
export const openAppFocusDaysStore = async (): Promise<FocusDaysStore> => {
  const sync = await openPersonalSync()
  return createFocusDaysStore(sync.focusDays, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('recordSaved'),
    onEvent: (name) => void sync.recordEvent(name),
    onExternalChange: onAnyTableChanged(sync, ['focus_days']),
  })
}

// The tobacco answer and the quit plan (architecture 6.3, migration 11), in the same encrypted database, with the
// check-ins the plan counts. Every save is queued for sync (migration 12) and asks for a pass. A pull of the row from
// another phone, or a health erase here or followed from another phone, reads the row again.
export const openAppQuitPlanStore = async (): Promise<QuitPlanStore> => {
  const sync = await openPersonalSync()
  return createQuitPlanStore(sync.tobacco, sync.checkIns, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('recordSaved'),
    onExternalChange: onAnyTableChanged(sync, quitPlanSyncTables),
  })
}

// Health-data grants and withdrawals made outside onboarding. The app's consent gate (aiConsentServices.ts) notifies
// it; the onboarding provider listens, so Home, the check-in and meal logs follow the change at once (bug A4).
export const appHealthConsentChanges = createHealthConsentChanges()

const readAppHealthDecisions = async () => readHealthDecisions(await openAppDatabase())

// A local grant or withdrawal, a decision, market or floor from the server (RF-127), or a health erase (its onboarding answers are
// cleared: main focus, reasons, baseline). Without sync only the local consent change is heard.
const onAppHealthConsentChanged = (listener: () => void): (() => void) => {
  const unsubscribeLocal = appHealthConsentChanges.subscribe(listener)
  let unsubscribeSync: (() => void)[] = []
  let isActive = true
  openAppSync().then(
    (sync) => {
      if (isActive) unsubscribeSync = [sync.onHealthConsentChanged(listener), sync.onHealthErased(listener)]
    },
    () => undefined,
  )
  return () => {
    isActive = false
    unsubscribeLocal()
    unsubscribeSync.forEach((unsubscribe) => unsubscribe())
  }
}

const appHealthAgreementDays: HealthAgreementSource = {
  read: async () => agreementDaysOf(await readAppHealthDecisions()),
  onChange: onAppHealthConsentChanged,
}

// The weekly review day (RF-210, RF-201), in the same encrypted database: `ReviewDaysProvider`'s store. A change is queued
// for sync and asks for a pass; a pull, the copy of the setup day or a refused change reads the days again.
const createAppReviewDaysStore = (sync: AppSync): ReviewDaysStore =>
  createReviewDaysStore(sync.reviewDays, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('recordSaved'),
    onExternalChange: onAnyTableChanged(sync, reviewDaysSyncTables),
  })

export const openAppReviewDaysStore = async (): Promise<ReviewDaysStore> => createAppReviewDaysStore(await openPersonalSync())

// The onboarding answers and the profile (RF-89). Every screen reads the profile through the answers; the store lays the
// synced profile row over them, and a pull of the profile, a merge after the first pull or a health erase reads it
// again. A profile answer queued for sync asks for a pass. In the phone-only build nothing syncs, and the row is the
// one onboarding saved, so the answers read the same as before.
export const openAppOnboardingStore = async (): Promise<OnboardingStore> => {
  const sync = await openPersonalSync()
  const db = await openPersonalDatabase()
  const store = createOnboardingStore(openOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged, region: deviceRegion() }), {
    now: () => new Date(),
    newId: randomUUID,
    region: deviceRegion(),
    language: () => i18n.language,
    onHealthConsentChanged: onAppHealthConsentChanged,
    onConsentDeclined: () => sync.request('recordSaved'),
    profile: sync.profile,
    deviceId: sync.deviceId,
    onProfileSaved: () => sync.request('recordSaved'),
    // A health erase is already heard through `onAppHealthConsentChanged`; the reload reads the profile too.
    onProfileChanged: onAnyTableChanged(sync, profileSyncTables),
    setupAnswers: sync.setupAnswers,
    onSetupAnswersChanged: onAnyTableChanged(sync, setupAnswersSyncTables),
    reviewDays: createAppReviewDaysStore(sync),
    hasUnknownReviewDay: () => sync.reviewDays.hasUnknownDay(),
    onSetupFinished: () => sync.request('recordSaved'),
    readHealthEraseCount: () => readHealthEraseCount(db),
  } satisfies OnboardingGiven)
  return {
    ...store,
    save: async (...saved) => {
      await store.save(...saved)
      void appLanguage.keep().catch(() => undefined)
    },
  }
}

// App lifecycle hooks for the sync provider: the session refreshes only while the app is in front.
export const appLifecycle = {
  onForeground: () => {
    appBackend()?.startAutoRefresh()
    void appAccountGate().refresh()
  },
  onBackground: () => appBackend()?.stopAutoRefresh(),
}
