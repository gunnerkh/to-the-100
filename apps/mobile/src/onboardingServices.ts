import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  createEdgeFunctionCaller,
  expoSecureKeyValueStore,
  readBackendConfig,
  sessionAccessToken,
  type AuthService,
  type EdgeFunctionCaller,
} from '@tothe100/platform-auth'
import { createHealthAdapter } from '@tothe100/platform-health'
import {
  createOnboardingRepository,
  createWeeklyReviewStateRepository,
  openEncryptedDatabase,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import Constants from 'expo-constants'
import { randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { Linking } from 'react-native'
import { createCheckInStore, type CheckInStore } from './checkInStore'
import { healthConsentPurpose, productEventsConsentPurpose } from './consts'
import { createHealthConsentChanges } from './healthConsentChanges'
import type { OnboardingServices } from './hooks'
import { i18n } from './i18n'
import { createMealLogStore, type MealLogStore } from './mealLogStore'
import { createOnboardingStore, type OnboardingStore } from './onboardingStore'
import { createAppSync, mealLogSyncTables, onAnyTableChanged, weeklyReviewSyncTables, type AppSync } from './sync'
import { createWeeklyReviewStore, type WeeklyReviewStore } from './weeklyReviewStore'

const deviceRegion = (): string | null => getLocales()[0]?.regionCode ?? null

type AppBackend = {
  auth: AuthService
  rpc: RpcCaller
  // Edge functions (`quota`, `ai-extract`) as the signed-in user.
  callFunction: EdgeFunctionCaller
  startAutoRefresh: () => void
  stopAutoRefresh: () => void
}

// The backend comes from build configuration (apps/mobile/.env.example). Without it the app works on the
// phone only: sign-in answers "unavailable" and nothing syncs.
// TODO(Gunduz): pick the regional project from the user's region once there is more than one (architecture 8).
const backendConfig = readBackendConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY)

let backend: AppBackend | null | undefined

export const appBackend = (): AppBackend | null => {
  if (backend !== undefined) return backend
  if (!backendConfig) {
    backend = null
    return backend
  }
  const client = createBackendClient({ ...backendConfig, storage: createChunkedSessionStorage(expoSecureKeyValueStore) })
  backend = {
    auth: createAuthService(client.auth),
    rpc: (fn, args) => client.rpc(fn, args),
    callFunction: createEdgeFunctionCaller({ ...backendConfig, accessToken: sessionAccessToken(client.auth) }),
    startAutoRefresh: () => void client.auth.startAutoRefresh(),
    stopAutoRefresh: () => void client.auth.stopAutoRefresh(),
  }
  return backend
}

// The real services for the app. Onboarding answers stay on the phone; only signing in talks to the backend.
export const createAppOnboardingServices = (): OnboardingServices => {
  const auth = appBackend()?.auth ?? null
  return {
    healthAdapter: createHealthAdapter(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    region: deviceRegion(),
    now: () => new Date(),
    openUrl: (url) => Linking.openURL(url),
    // TODO(Sulaman): ask through platform-notifications (expo-notifications, local only) once it exists.
    requestNotificationPermission: async () => undefined,
    // Apple and Google need the developer accounts (platform-auth README); until then they are unavailable.
    // A failed provider sign-in is treated like an unavailable one: onboarding finishes on the phone.
    signIn: async (provider) => {
      if (!auth || provider === 'email') return 'unavailable'
      const result = await auth.signInWithProvider(provider)
      return result === 'failed' ? 'unavailable' : result
    },
    emailSignIn: auth ? { sendCode: auth.sendEmailCode, verifyCode: auth.verifyEmailCode } : null,
    isSignedIn: async () => (auth ? (await auth.current()).userId !== null : false),
  }
}

let openingDatabase: Promise<SqlDatabase> | null = null

// One encrypted connection for the whole app. A failed open is not kept, so "Try again" opens it again.
export const openAppDatabase = (): Promise<SqlDatabase> => {
  openingDatabase ??= openEncryptedDatabase().then(
    ({ db }) => db,
    (error: unknown) => {
      openingDatabase = null
      throw error
    },
  )
  return openingDatabase
}

let openingSync: Promise<AppSync> | null = null

// Sync for the whole app (architecture 5.3). Consent is read from the local consents table before every pass.
export const openAppSync = (): Promise<AppSync> => {
  openingSync ??= (async () => {
    const db = await openAppDatabase()
    const consents = createOnboardingRepository(db)
    const server = appBackend()
    return createAppSync({
      db,
      backend: server ? { auth: server.auth, rpc: server.rpc } : null,
      hasHealthConsent: () => consents.hasHealthConsent(),
      allowsProductEvents: async () => (await consents.latestConsent(productEventsConsentPurpose))?.granted === true,
      appVersion: Constants.expoConfig?.version ?? '0.0.0',
      newId: randomUUID,
      now: () => new Date(),
    })
  })().catch((error: unknown) => {
    openingSync = null
    throw error
  })
  return openingSync
}

export const openAppCheckInStore = async (): Promise<CheckInStore> => {
  const sync = await openAppSync()
  return createCheckInStore(sync.checkIns, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('checkInSaved'),
    onExternalChange: sync.onCheckInsChanged,
  })
}

// Snap or say's confirmed AI meal results (food_days), in the same encrypted database; synced like check-ins. A pull
// from another phone reloads them, so the Drinks card's "From your logs" line is current without a restart.
export const openAppMealLogStore = async (): Promise<MealLogStore> => {
  const sync = await openAppSync()
  return createMealLogStore(sync.foodDays, {
    now: () => new Date(),
    newId: randomUUID,
    deviceId: sync.deviceId,
    onSaved: () => sync.request('recordSaved'),
    onExternalChange: onAnyTableChanged(sync, mealLogSyncTables),
  })
}

// The weekly review's answers, periodic answers and focus (migration 6), in the same encrypted database. The three
// repositories queue every change for sync in the same transaction; the review's local state stays on the phone.
// A pull from another phone reloads the review and Home's focus card (both read the weekly review snapshot).
export const openAppWeeklyReviewStore = async (): Promise<WeeklyReviewStore> => {
  const sync = await openAppSync()
  const db = await openAppDatabase()
  return createWeeklyReviewStore(
    {
      weeklyAnswers: sync.weeklyAnswers,
      periodicAnswers: sync.periodicAnswers,
      focus: sync.focus,
      state: createWeeklyReviewStateRepository(db),
    },
    {
      now: () => new Date(),
      newId: randomUUID,
      deviceId: sync.deviceId,
      onSaved: () => sync.request('recordSaved'),
      onExternalChange: onAnyTableChanged(sync, weeklyReviewSyncTables),
    },
  )
}

// Health-data grants and withdrawals made outside onboarding. The app's consent gate (aiConsentServices.ts) notifies
// it; the onboarding provider listens, so Home, the check-in and meal logs follow the change at once (bug A4).
export const appHealthConsentChanges = createHealthConsentChanges()

// A local grant or withdrawal, or a decision pulled from another phone. Without sync only the local one is heard.
const onAppHealthConsentChanged = (listener: () => void): (() => void) => {
  const unsubscribeLocal = appHealthConsentChanges.subscribe(listener)
  let unsubscribePull: (() => void) | null = null
  let isActive = true
  openAppSync().then(
    (sync) => {
      if (isActive) unsubscribePull = sync.onTableChanged('consents', listener)
    },
    () => undefined,
  )
  return () => {
    isActive = false
    unsubscribeLocal()
    unsubscribePull?.()
  }
}

export const openAppOnboardingStore = async (): Promise<OnboardingStore> => {
  const db = await openAppDatabase()
  return createOnboardingStore(createOnboardingRepository(db), {
    consentPurpose: healthConsentPurpose,
    now: () => new Date(),
    newId: randomUUID,
    region: deviceRegion(),
    language: i18n.language,
    onHealthConsentChanged: onAppHealthConsentChanged,
  })
}

// App lifecycle hooks for the sync provider: the session refreshes only while the app is in front.
export const appLifecycle = {
  onForeground: () => appBackend()?.startAutoRefresh(),
  onBackground: () => appBackend()?.stopAutoRefresh(),
}
