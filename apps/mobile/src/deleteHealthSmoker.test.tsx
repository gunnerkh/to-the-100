import { createI18n } from '@tothe100/core-i18n'
import {
  createExpoSqlDatabase,
  createOnboardingRepository,
  createWeeklyReviewStateRepository,
  migrations,
  runMigrations,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { Stack, router } from 'expo-router'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import initSqlJs from 'sql.js'
import type * as Timers from 'timers'
import HomeRoute from './app/(tabs)/index'
import AreaRoute from './app/area/[pillar]/index'
import OnboardingLayout from './app/onboarding/_layout'
import AlcoholRoute from './app/onboarding/alcohol'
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
import { createCheckInStore } from './checkInStore'
import {
  CheckInProvider,
  DeleteHealthScreenLoader,
  FocusDaysProvider,
  MealLogProvider,
  OnboardingProvider,
  QuitPlanProvider,
  WeeklyReviewProvider,
} from './components'
import { healthConsentPurpose } from './consts'
import { createFocusDaysStore } from './focusDaysStore'
import { createMealLogStore } from './mealLogStore'
import { parseAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createFakeHealthAdapter, createFakeServices } from './onboardingTestHarness'
import { createAppDeleteHealthData, createAppHasHealthServerCopy } from './privacyDeletionServices'
import { createQuitPlanStore } from './quitPlanStore'
import {
  createAppSync,
  mealLogSyncTables,
  onAnyTableChanged,
  profileSyncTables,
  quitPlanSyncTables,
  weeklyReviewSyncTables,
  type AppSync,
} from './sync'
import { createWeeklyReviewStore } from './weeklyReviewStore'

// MF-23 (emulator run, 12 Dec): a smoker from the real onboarding ("Yes", cigarettes) deletes their health
// information. Home must drop every onboarding area at once, and after a restart nothing may count Smoke-free again.
// The providers below are a hand-made copy of onboardingServices.ts and app/_layout.tsx, so this test does not
// catch a change to that wiring (for example dropping onHealthErased in onboardingServices.ts). Real: the onboarding screens, Home,
// area detail and the delete screen, over the app's sync (no backend, as in the phone-only APK) and the expo-sqlite
// adapter, so database calls queue the way they do on the phone. Only the database file (sql.js) and Health are stand-ins.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const now = new Date(2026, 11, 12, 10, 0, 0)
const safeAreaMetrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }
let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

// expo-sqlite's connection over in-memory SQLite. Each call answers on a later turn of the event loop, as the native
// module does, so React renders between the database calls the way it does on the phone.
type SqlConnection = Parameters<typeof createExpoSqlDatabase>[0]

const openPhoneDatabase = async (): Promise<SqlDatabase> => {
  const sqlJs = await initSqlJs()
  const database = new sqlJs.Database()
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
    closeAsync: async () => database.close(),
  } as unknown as SqlConnection
  const db = createExpoSqlDatabase(connection)
  await runMigrations(db, migrations)
  return db
}

const openPhoneSync = (db: SqlDatabase) =>
  createAppSync({
    db,
    backend: null,
    hasHealthConsent: () => createOnboardingRepository(db).hasHealthConsent(),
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

type Phone = { db: SqlDatabase; sync: AppSync }

// The root layout's providers, each store opened the way onboardingServices.ts opens it.
// Health Connect: connected, 9,000 steps a day, read only from the Health import floor on (decision 53), as in the app.
const servicesFor = (sync: AppSync) =>
  createFakeServices({ now: () => now, healthAdapter: createFlooredHealthAdapter(createFakeHealthAdapter(), () => sync.healthImportFloor()) })

const AppProviders = ({ phone: { db, sync }, children }: { phone: Phone; children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={createI18n({ language: 'en' })}>
      <OnboardingProvider
        openStore={async () =>
          createOnboardingStore(createOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged }), {
            consentPurpose: healthConsentPurpose,
            now: () => now,
            newId,
            region: 'GB',
            language: 'en',
            onHealthConsentChanged: (listener) => {
              const unsubscribes = [sync.onTableChanged('consents', listener), sync.onHealthErased(listener)]
              return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
            },
            profile: sync.profile,
            onProfileChanged: onAnyTableChanged(sync, profileSyncTables),
          })
        }
        services={servicesFor(sync)}
      >
        <WeeklyReviewProvider
          openStore={async () =>
            createWeeklyReviewStore(
              {
                weeklyAnswers: sync.weeklyAnswers,
                periodicAnswers: sync.periodicAnswers,
                focus: sync.focus,
                state: createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged }),
              },
              { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, [...weeklyReviewSyncTables, ...profileSyncTables]) },
            )
          }
        >
          <QuitPlanProvider
            openStore={async () =>
              createQuitPlanStore(sync.tobacco, sync.checkIns, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, quitPlanSyncTables) })
            }
          >
            <CheckInProvider
              openStore={async () =>
                createCheckInStore(sync.checkIns, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: sync.onCheckInsChanged, onHealthErased: sync.onHealthErased })
              }
            >
              <FocusDaysProvider
                openStore={async () => createFocusDaysStore(sync.focusDays, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, ['focus_days']) })}
              >
                <MealLogProvider
                  openStore={async () => createMealLogStore(sync.foodDays, { now: () => now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, mealLogSyncTables) })}
                >
                  {children}
                </MealLogProvider>
              </FocusDaysProvider>
            </CheckInProvider>
          </QuitPlanProvider>
        </WeeklyReviewProvider>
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
let restartApp: () => void = () => undefined

const startApp = (phone: Phone, initialUrl: string) => {
  const RootLayout = () => {
    const [launch, setLaunch] = useState(0)
    restartApp = () => setLaunch((value) => value + 1)
    return (
      <AppProviders key={launch} phone={phone}>
        <Stack screenOptions={{ headerShown: false }} />
      </AppProviders>
    )
  }
  return renderRouter(
    {
      _layout: RootLayout,
      index: HomeRoute,
      'area/[pillar]/index': AreaRoute,
      'delete-health': deleteHealthRouteFor(phone.sync),
      'onboarding/_layout': OnboardingLayout,
      'onboarding/index': OnboardingIndexRoute,
      'onboarding/welcome': WelcomeRoute,
      'onboarding/focus': MainFocusRoute,
      'onboarding/consent': ConsentRoute,
      'onboarding/profile': ProfileRoute,
      'onboarding/tobacco': TobaccoRoute,
      'onboarding/alcohol': AlcoholRoute,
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
const eventually = async <T,>(attempt: () => T | Promise<T>): Promise<T> => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await attempt()
    } catch (error) {
      if (tries >= 500) throw error
      await act(async () => {
        jest.advanceTimersByTime(10)
        await new Promise((resolve) => realTimeout(resolve, 10))
      })
    }
  }
}

// Lets every load and write that is still running finish (about 200 ms), so a check cannot pass on a screen that
// has not loaded yet.
const settle = async () => {
  for (let step = 0; step < 20; step += 1) {
    await act(async () => {
      jest.advanceTimersByTime(10)
      await new Promise((resolve) => realTimeout(resolve, 10))
    })
  }
}

const press = async (testId: string) => {
  await fireEvent.press(await eventually(() => screen.getByTestId(testId)))
}

// The steps from the MF-23 report: goal "Quit smoking", consent on, Health connected, tobacco "Yes" with cigarettes, no one smokes at
// home, alcohol "No or rarely", the four quick questions, mood Happy, "Make it my focus", "Continue with email".
const onboardAsSmoker = async () => {
  await press('onboarding.welcome.continue')
  await press('onboarding.focus.option.quitSmoking')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
  await press('onboarding.profile.continue')
  await press('onboarding.tobacco.answer.yes')
  await press('onboarding.tobacco.type.cigarettes')
  await press('onboarding.tobacco.smokeAtHome.no')
  await press('onboarding.tobacco.continue')
  await press('onboarding.alcohol.answer.noOrRarely')
  await press('onboarding.alcohol.continue')
  await press('onboarding.baseline.vegetables.3to5')
  await press('onboarding.baseline.crisisContacts.1to2')
  await press('onboarding.baseline.strength.1')
  await press('onboarding.baseline.bloodPressure.no')
  await press('onboarding.baseline.continue')
  await press('onboarding.checkIn.mood.4')
  await press('onboarding.checkIn.continue')
  await press('onboarding.firstScore.makeFocus')
  await press('onboarding.rhythm.continue')
  await press('onboarding.save.signIn.email')
  await eventually(() => screen.getByTestId('home.today'))
}

// Me → Delete my health information → Continue → Delete → Done, back on Home.
const deleteHealthInformation = async () => {
  await act(async () => router.push('/delete-health'))
  await press('me.deleteHealth.continue')
  await press('me.deleteHealthConfirm.confirm')
  await press('me.deleteHealth.done.close')
  await eventually(() => screen.getByTestId('home.today'))
}

// Each Home area row reads its name and level ("Alcohol, Great") or "not added yet".
const areaLabel = (pillar: string) => String(screen.getByTestId(`home.area.${pillar}`).props.accessibilityLabel)
const isCounted = (pillar: string) => !areaLabel(pillar).includes('not added yet')
const onboardingAreas = ['smokeFree', 'alcohol', 'familyFriends'] as const

const storedTobacco = async ({ db, sync }: Phone) => ({
  answer: parseAnswers((await createOnboardingRepository(db).loadState())?.answers).tobacco.status,
  row: (await sync.tobacco.load())?.status ?? null,
})

// A smoker straight after onboarding, Home settled: the tobacco row is copied and the three onboarding areas count.
const startSmoker = async (): Promise<Phone> => {
  const db = await openPhoneDatabase()
  const phone = { db, sync: await openPhoneSync(db) }
  await startApp(phone, '/onboarding/welcome')
  await onboardAsSmoker()
  await eventually(async () => expect(await storedTobacco(phone)).toEqual({ answer: 'yes', row: 'current' }))
  await eventually(() => onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(true)))
  expect(areaLabel('alcohol')).toBe('Alcohol, Great')
  expect(areaLabel('familyFriends')).toBe('Family and friends, Good')
  return phone
}

describe('MF-23: "Delete my health information" after the real onboarding as a smoker', () => {
  it('Home drops the onboarding areas straight after the delete, with no restart', async () => {
    await startSmoker()

    await deleteHealthInformation()

    await settle()
    onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(false))
    // Nothing counts: Activity's steps are from before the delete too (the import floor).
    const counted = screen.queryAllByTestId(/^home\.area\.[a-zA-Z]+$/).map((row) => String(row.props.accessibilityLabel)).filter((label) => !label.includes('not added yet'))
    expect(counted).toEqual([])
  }, 30_000)

  it('after the delete and a restart: no tobacco answer or row, Smoke-free not counted, no "Currently smoking"', async () => {
    const phone = await startSmoker()
    // Before: the area page reads the tobacco status.
    await act(async () => router.push('/area/smokeFree'))
    await eventually(() => screen.getByText(/Currently smoking/))
    await act(async () => router.back())
    await eventually(() => expect(screen.queryByTestId('area.detail.pillar.smokeFree')).toBeNull())

    await deleteHealthInformation()
    await settle()
    expect(isCounted('smokeFree')).toBe(false)
    expect(await storedTobacco(phone)).toEqual({ answer: null, row: null })

    await act(async () => restartApp())
    await eventually(() => screen.getByTestId('home.today'))
    await settle()
    expect(areaLabel('smokeFree')).toBe('Smoke-free, not added yet')
    onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(false))
    expect(await storedTobacco(phone)).toEqual({ answer: null, row: null })

    await act(async () => router.push('/area/smokeFree'))
    await eventually(() => screen.getByTestId('area.detail.pillar.smokeFree'))
    expect(screen.queryByText(/Currently smoking/)).toBeNull()
  }, 30_000)
})
