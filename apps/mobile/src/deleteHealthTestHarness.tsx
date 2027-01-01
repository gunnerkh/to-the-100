import { createI18n } from '@tothe100/core-i18n'
import type { HealthAdapter } from '@tothe100/platform-health'
import {
  createExpoSqlDatabase,
  createSyncStateRepository,
  createWeeklyReviewStateRepository,
  migrations,
  readHealthEraseCount,
  readScoreChanges,
  runMigrations,
  setupAnswersCopiedKey,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { Stack, router } from 'expo-router'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { useState, type ComponentType, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import initSqlJs from 'sql.js'
import type * as Timers from 'timers'
import HomeRoute from './app/(tabs)/index'
import AreaRoute from './app/area/[pillar]/index'
import CheckInSheetRoute from './app/check-in'
import FocusRoute from './app/focus'
import FocusPickerRoute from './app/focus-picker'
import OnboardingLayout from './app/onboarding/_layout'
import AlcoholRoute from './app/onboarding/alcohol'
import AlcoholDaysRoute from './app/onboarding/alcohol-days'
import AlcoholMostRoute from './app/onboarding/alcohol-most'
import AlcoholUsualRoute from './app/onboarding/alcohol-usual'
import BaselineRoute from './app/onboarding/baseline'
import CheckInRoute from './app/onboarding/check-in'
import ConsentRoute from './app/onboarding/consent'
import MainFocusRoute from './app/onboarding/focus'
import OnboardingIndexRoute from './app/onboarding/index'
import ProfileRoute from './app/onboarding/profile'
import RhythmRoute from './app/onboarding/rhythm'
import SaveRoute from './app/onboarding/save'
import FirstScoreRoute from './app/onboarding/score'
import SignInRoute from './app/onboarding/sign-in'
import TobaccoRoute from './app/onboarding/tobacco'
import WelcomeRoute from './app/onboarding/welcome'
import WeeklyReviewRoute from './app/weekly-review'
import { createCheckInStore, type CheckInStore } from './checkInStore'
import {
  CheckInProvider,
  DeleteHealthScreenLoader,
  FocusDaysProvider,
  MealLogProvider,
  OnboardingProvider,
  QuitPlanProvider,
  ReviewDaysProvider,
  WeeklyReviewProvider,
} from './components'
import { openOnboardingRepository } from './healthConsent'
import { createFocusDaysStore } from './focusDaysStore'
import { createFlooredHealthAdapter } from './healthImportFloor'
import type { CheckInSettings } from './hooks'
import { createMealLogStore } from './mealLogStore'
import { createOnboardingStore, type OnboardingStore } from './onboardingStore'
import { createFakeHealthAdapter, createFakeServices } from './onboardingTestHarness'
import { createAppDeleteHealthData, createAppHasHealthServerCopy } from './privacyDeletionServices'
import { createQuitPlanStore } from './quitPlanStore'
import { createReviewDaysStore } from './reviewDaysStore'
import { createScoreSnapshotStore } from './scoreSnapshots'
import {
  createAppSync,
  mealLogSyncTables,
  onAnyTableChanged,
  profileSyncTables,
  setupAnswersSyncTables,
  quitPlanSyncTables,
  reviewDaysSyncTables,
  weeklyReviewSyncTables,
  type AppSync,
  type AppSyncDependencies,
} from './sync'
import { createWeeklyReviewStore, type WeeklyReviewStore } from './weeklyReviewStore'

// The app as the "Delete my health information" tests run it: the real onboarding screens, Home, area detail, focus
// detail and the delete screen, over the app's sync (no backend, as in the phone-only APK) and the expo-sqlite adapter,
// so database calls queue the way they do on the phone. Only the database file (sql.js) and Health are stand-ins.
// The providers are a hand-made copy of onboardingServices.ts and app/_layout.tsx, kept here once: a change to that
// wiring must be copied here too, or these tests will not see it. A safeguard lost there fails the type check.
//
// Each test file still mocks `expo-secure-store` and `useWindowDimensions` itself (jest.mock is hoisted per file).

// Saturday 12 December 2026, until a test moves the clock. Restart the app after that, as on a phone opened on another day.
export let now = new Date(2026, 11, 12, 10, 0, 0)
export const setNow = (date: Date) => {
  now = date
}
const safeAreaMetrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }
let ids = 0
export const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

// expo-sqlite's connection over in-memory SQLite. Each call answers on a later turn of the event loop, as the native
// module does, so React renders between the database calls the way it does on the phone.
type SqlConnection = Parameters<typeof createExpoSqlDatabase>[0]

const openPhoneDatabase = async (): Promise<SqlDatabase> => {
  const sqlJs = await initSqlJs()
  const database = new sqlJs.Database()
  let isClosed = false
  const { setImmediate: nextTurn } = jest.requireActual<typeof Timers>('timers')
  const later = () => new Promise<void>((resolve) => nextTurn(resolve))
  const select = (sql: string, params: readonly unknown[] = []) => {
    const statement = database.prepare(sql, params as never)
    const rows: unknown[] = []
    while (statement.step()) rows.push(statement.getAsObject())
    statement.free()
    return rows
  }
  const connection = {
    execAsync: async (sql: string) => {
      await later()
      database.exec(sql)
    },
    runAsync: async (sql: string, params: readonly unknown[] = []) => {
      await later()
      database.run(sql, params as never)
      return { lastInsertRowId: 0, changes: database.getRowsModified() }
    },
    getAllAsync: async (sql: string, params: readonly unknown[] = []) => {
      await later()
      return select(sql, params)
    },
    getFirstAsync: async (sql: string, params: readonly unknown[] = []) => {
      await later()
      return select(sql, params)[0] ?? null
    },
    // As on a phone: a second close throws (RF-139).
    closeAsync: async () => {
      if (isClosed) throw new Error("Calling the 'closeAsync' function has failed")
      database.close()
      isClosed = true
    },
  } as unknown as SqlConnection
  const db = createExpoSqlDatabase(connection)
  await runMigrations(db, migrations)
  return db
}

const openPhoneSync = (db: SqlDatabase, backend: AppSyncDependencies['backend']) =>
  createAppSync({
    db,
    backend,
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => now,
    localData: {
      marker: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
      deleteDatabase: async () => undefined,
      cancelNotifications: async () => undefined,
      removeDeviceSettings: async () => undefined,
    },
  })

export type Phone = { db: SqlDatabase; sync: AppSync; healthAdapter: HealthAdapter }

const allAllowed = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] } as const

type PhoneOptions = { backend?: AppSyncDependencies['backend']; healthAdapter?: HealthAdapter }

/** A new phone: an empty, migrated database and the app's sync on it, without a backend unless a test gives one. */
export const openPhone = async ({ backend = null, healthAdapter = createFakeHealthAdapter('android', allAllowed) }: PhoneOptions = {}): Promise<Phone> => {
  const db = await openPhoneDatabase()
  return { db, sync: await openPhoneSync(db, backend), healthAdapter }
}

/** The app closed and opened again on this phone: what sync held in memory is gone, the database stays. */
export const reopenPhone = async (phone: Phone, backend: AppSyncDependencies['backend']): Promise<Phone> => {
  phone.sync.stop()
  return { ...phone, sync: await openPhoneSync(phone.db, backend) }
}

// A test may put a stand-in around the weekly review store (for example to hold its first load).
export type AppOptions = {
  wrapWeeklyReviewStore?: (store: WeeklyReviewStore) => WeeklyReviewStore
  // The same for the check-in store (for example to make its reads take longer, so a frame between them shows).
  wrapCheckInStore?: (store: CheckInStore) => CheckInStore
  // The same for the onboarding store (for example to hold the read after an erase).
  wrapOnboardingStore?: (store: OnboardingStore) => OnboardingStore
  checkInSettings?: CheckInSettings
  // Drawn beside the screens, inside the providers: a test reads or calls the app's hooks from it.
  Probe?: ComponentType
}

const asOpened = <Store,>(store: Store) => store

// The root layout's providers, each store opened the way onboardingServices.ts opens it.
// Health Connect: connected, 9,000 steps a day, read only from the Health import floor on (decision 53), as in the app.
const servicesFor = ({ db, sync, healthAdapter }: Phone) =>
  createFakeServices({ now: () => now, healthAdapter: createFlooredHealthAdapter(healthAdapter, () => sync.healthImportFloor(), () => openOnboardingRepository(db).hasHealthConsent()) })

const reviewDaysStoreOf = (sync: AppSync) =>
  createReviewDaysStore(sync.reviewDays, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, reviewDaysSyncTables) })

// One function per phone: the provider opens its store again when it changes.
const reviewDaysOpeners = new WeakMap<AppSync, () => Promise<ReturnType<typeof reviewDaysStoreOf>>>()
const reviewDaysOpenerOf = (sync: AppSync) => {
  const opener = reviewDaysOpeners.get(sync) ?? (async () => reviewDaysStoreOf(sync))
  reviewDaysOpeners.set(sync, opener)
  return opener
}

type AppProvidersProps = { phone: Phone; options: AppOptions; children: ReactNode }

const AppProviders = ({ phone, phone: { db, sync }, options: { wrapWeeklyReviewStore = asOpened, wrapCheckInStore = asOpened, wrapOnboardingStore = asOpened, checkInSettings }, children }: AppProvidersProps) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={createI18n({ language: 'en' })}>
      <OnboardingProvider
        openStore={async () =>
          wrapOnboardingStore(createOnboardingStore(openOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged }), {
            now: () => now,
            newId,
            region: 'GB',
            language: () => 'en',
            onHealthConsentChanged: (listener) => {
              const unsubscribes = [sync.onHealthConsentChanged(listener), sync.onHealthErased(listener)]
              return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
            },
            profile: sync.profile,
            onProfileChanged: onAnyTableChanged(sync, profileSyncTables),
            setupAnswers: sync.setupAnswers,
            onSetupAnswersChanged: onAnyTableChanged(sync, setupAnswersSyncTables),
            reviewDays: reviewDaysStoreOf(sync),
            hasUnknownReviewDay: () => sync.reviewDays.hasUnknownDay(),
            readHealthEraseCount: () => readHealthEraseCount(db),
          }))
        }
        services={servicesFor(phone)}
      >
        <ReviewDaysProvider openStore={reviewDaysOpenerOf(sync)}>
        <WeeklyReviewProvider
          openStore={async () => {
            const healthEraseCount = await readHealthEraseCount(db)
            return wrapWeeklyReviewStore(
              createWeeklyReviewStore(
                {
                  weeklyAnswers: sync.weeklyAnswers,
                  periodicAnswers: sync.periodicAnswers, healthWeights: sync.healthWeights,
                  focus: sync.focus,
                  state: createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged }),
                },
                {
                  now: () => now,
                  newId,
                  deviceId: sync.deviceId,
                  onExternalChange: onAnyTableChanged(sync, [...weeklyReviewSyncTables, ...profileSyncTables]),
                  onHealthErased: sync.onHealthErased,
                  healthEraseCount,
                  readHealthEraseCount: () => readHealthEraseCount(db),
                  readScoreChanges: () => readScoreChanges(db),
                  isSetupCopied: async () => (await createSyncStateRepository(db).get(setupAnswersCopiedKey)) !== null,
                },
              ),
            )
          }}
        >
          <QuitPlanProvider
            openStore={async () =>
              createQuitPlanStore(sync.tobacco, sync.checkIns, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, quitPlanSyncTables) })
            }
          >
            <CheckInProvider
              settings={checkInSettings}
              openStore={async () => {
                const healthEraseCount = await readHealthEraseCount(db)
                return wrapCheckInStore(createCheckInStore(sync.checkIns, {
                  healthEraseCount,
                  readHealthEraseCount: () => readHealthEraseCount(db),
                  now: () => now,
                  newId,
                  deviceId: sync.deviceId,
                  onExternalChange: sync.onCheckInsChanged,
                  onHealthErased: sync.onHealthErased,
                  // The daily score rows, as openAppCheckInStore opens them (RF-23 writer; RF-119 stored score on a cold start).
                  scoreSnapshots: createScoreSnapshotStore(sync.scoreSnapshots, {
                    now: () => now,
                    newId,
                    deviceId: sync.deviceId,
                    readHealthImportFloor: () => sync.healthImportFloor(),
                    hasFinishedFirstPull: () => sync.hasFinishedFirstPull(),
                    readStoredHealthImportSince: () => sync.storedHealthImportSince(),
                    onFirstPullFinished: sync.onFirstPullFinished,
                  }),
                }))
              }}
            >
              <FocusDaysProvider
                openStore={async () => createFocusDaysStore(sync.focusDays, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, ['focus_days']) })}
              >
                <MealLogProvider
                  openStore={async () => createMealLogStore(sync.foodDays, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, mealLogSyncTables), drinkDays: sync.drinkDays, loadCheckIns: (fromDay, toDay) => sync.checkIns.listDays(fromDay, toDay), readHealthEraseCount: () => readHealthEraseCount(db) })}
                >
                  {children}
                </MealLogProvider>
              </FocusDaysProvider>
            </CheckInProvider>
          </QuitPlanProvider>
        </WeeklyReviewProvider>
        </ReviewDaysProvider>
      </OnboardingProvider>
    </I18nextProvider>
  </SafeAreaProvider>
)

// app/delete-health.tsx with this phone's sync in place of openAppSync. App lock is off.
const deleteHealthRouteFor = (sync: AppSync) => {
  const openSync = async () => sync
  const deleteHealthData = createAppDeleteHealthData(openSync)
  const hasServerCopy = createAppHasHealthServerCopy(openSync)
  const DeleteHealthRoute = () => (
    <DeleteHealthScreenLoader
      hasServerCopy={hasServerCopy}
      deleteHealthData={deleteHealthData}
      clearPhotoFiles={() => true} clearExportFolder={async () => true} mayEraseWait={async () => false}
      confirmIdentity={async () => true}
      isHealthOn
      onClose={() => router.back()}
      onOpenExport={() => router.back()}
    />
  )
  return DeleteHealthRoute
}

// A restart throws away every provider and screen. Each opens its store again from the same database, so nothing the
// app held in memory survives. (The router stays: a second renderRouter in one test draws nothing.)
let restartLaunch: () => void = () => undefined

/** Restarts the app started by `startApp`. Call inside `act`. */
export const restartApp = () => restartLaunch()

export const startApp = (phone: Phone, initialUrl: string, options: AppOptions = {}) => {
  const RootLayout = () => {
    const [launch, setLaunch] = useState(0)
    restartLaunch = () => setLaunch((value) => value + 1)
    return (
      <AppProviders key={launch} phone={phone} options={options}>
        <Stack screenOptions={{ headerShown: false }} />
        {options.Probe ? <options.Probe /> : null}
      </AppProviders>
    )
  }
  return renderRouter(
    {
      _layout: RootLayout,
      index: HomeRoute,
      'area/[pillar]/index': AreaRoute,
      'check-in': CheckInSheetRoute,
      'weekly-review': WeeklyReviewRoute,
      focus: FocusRoute,
      'focus-picker': FocusPickerRoute,
      'delete-health': deleteHealthRouteFor(phone.sync),
      'onboarding/_layout': OnboardingLayout,
      'onboarding/index': OnboardingIndexRoute,
      'onboarding/welcome': WelcomeRoute,
      'onboarding/focus': MainFocusRoute,
      'onboarding/consent': ConsentRoute,
      'onboarding/profile': ProfileRoute,
      'onboarding/tobacco': TobaccoRoute,
      'onboarding/alcohol': AlcoholRoute,
      'onboarding/alcohol-days': AlcoholDaysRoute,
      'onboarding/alcohol-usual': AlcoholUsualRoute,
      'onboarding/alcohol-most': AlcoholMostRoute,
      'onboarding/baseline': BaselineRoute,
      'onboarding/check-in': CheckInRoute,
      'onboarding/score': FirstScoreRoute,
      'onboarding/rhythm': RhythmRoute,
      'onboarding/save': SaveRoute,
      'onboarding/sign-in': SignInRoute,
    },
    { initialUrl },
  )
}

// The router runs on fake timers and the database on the real event loop, so each wait moves both on by 10 ms, lets
// React render, and tries again, for up to five seconds.
const { setTimeout: realTimeout } = jest.requireActual<typeof Timers>('timers')
const tick = () =>
  act(async () => {
    jest.advanceTimersByTime(10)
    await new Promise((resolve) => realTimeout(resolve, 10))
  })

export const eventually = async <T,>(attempt: () => T | Promise<T>): Promise<T> => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await attempt()
    } catch (error) {
      if (tries >= 500) throw error
      await tick()
    }
  }
}

// Lets every load and write that is still running finish (about 200 ms), so a check cannot pass on a screen that
// has not loaded yet.
export const settle = async () => {
  for (let step = 0; step < 20; step += 1) await tick()
}

export const press = async (testId: string) => {
  await fireEvent.press(await eventually(() => screen.getByTestId(testId)))
}

// Me → Delete my health information → Continue → Delete → Done, back on Home.
export const deleteHealthInformation = async () => {
  await act(async () => router.push('/delete-health'))
  await press('me.deleteHealth.continue')
  await press('me.deleteHealthConfirm.confirm')
  await press('me.deleteHealth.done.close')
  await eventually(() => screen.getByTestId('home.today'))
}
