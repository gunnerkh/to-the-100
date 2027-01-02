import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
// First: expo-router's testing library replaces expo-linking with a stub without events, unless it is loaded already.
import 'expo-linking'
import { router } from 'expo-router'
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library'
import { appNames } from '@tothe100/core-i18n'
import { checkInDayFor } from '@tothe100/core-scoring'
import { Linking, AppState, BackHandler, Text, type AppStateStatus, Platform } from 'react-native'
import type { Database as MockSqlFile } from 'sql.js'
import type * as MockTimers from 'timers'
import {
  bindAccount,
  createCheckInRepository,
  createHealthNumbersRepository,
  createOnboardingRepository,
  deleteEncryptedDatabase,
  migrations,
  openEncryptedDatabase,
} from '@tothe100/platform-storage'
import { storeHealthDecision } from './healthConsentTestHarness'
import * as nativeIntent from './app/+native-intent'
import * as accessibilityFocus from './accessibilityFocus'
import RootLayout from './app/_layout'
import TabLayout from './app/(tabs)/_layout'
import HomeRoute from './app/(tabs)/index'
import MeRoute from './app/(tabs)/me'
import ProgressRoute from './app/(tabs)/progress'
import AccountMismatchRoute from './app/account-mismatch'
import CheckInRoute from './app/check-in'
import ConnectedDataRoute from './app/connected-data/index'
import CountryRoute from './app/country'
import DeleteAccountRoute from './app/delete-account'
import ReadingRoute from './app/health-numbers/[id]'
import PastReadingsRoute from './app/health-numbers/index'
import { closeScreensMs } from './consts'
import { cacheUri, phoneFiles } from './fileSystemTestHarness'
import NeedHelpRoute from './app/need-help'
import OnboardingLayout from './app/onboarding/_layout'
import SaveRoute from './app/onboarding/save'
import WelcomeRoute from './app/onboarding/welcome'
import SignInRoute from './app/sign-in'
import SignOutRoute from './app/sign-out'
import SnapRoute from './app/snap'
import { addDays } from './checkInAnswers'
import { useCheckIn } from './hooks'
import type { DeleteAccountOnServerResult } from './deleteAccountFlow'
import { appExtrasEveryDay } from './extras'
import { createExtrasEveryDaySetting, type ExtrasEveryDaySetting } from './extrasEveryDay'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, parseAnswers, serializeAnswers } from './onboardingAnswers'
import { appAccountGate, forgetAccountGate, onAppServicesReset, openAppSync, requestAppRestart, resetAppServices } from './onboardingServices'
import { appPendingDeleteReminder } from './pendingDeleteReminder'
import { needHelpFromCoverPath, personalRoutes } from './routeGate'
import { appScreenLinks } from './screenLinks'
import { appWipeState } from './wipeState'

// F10 follow-up from the RF-113 note (#462), RF-125: a phone whose database belongs to another account than the one
// signed in never syncs, so its first pull never finishes and Home would wait for it for ever. The person must be on
// "This phone has information from another account", never left on Home.
//
// The real root layout, providers, tabs, routes, services, sync and account binding run here. Only the native edges are
// stand-ins: SQLite (sql.js), secure storage, the Supabase client and the notification taps.

type MockSession = { access_token: string; user: { id: string; app_metadata: { provider: string } } } | null
type MockAuthListener = (event: string, session: MockSession) => void

const mockSecureItems = new Map<string, string>()
const mockAuth = { session: null as MockSession, nextUser: 'user-b', keepsSession: false, failsToSignOut: false, listeners: new Set<MockAuthListener>() }
const mockStoreSession = (session: MockSession) => {
  mockAuth.session = session
  mockSecureItems.delete('tothe100.auth.count')
  if (!session) return
  mockSecureItems.set('tothe100.auth.0', JSON.stringify(session))
  mockSecureItems.set('tothe100.auth.count', '1')
}
// The read that says whose database this is: answers, fails, or waits until `mockLetOwnerReadsGo`.
const mockOwnerRead = { mode: 'answers' as 'answers' | 'fails' | 'waits', waiting: [] as (() => void)[] }
// Deleting the database file: works, fails, or waits until `letDeleteGo`. `asked` counts the calls.
const mockFileDelete = { mode: 'works' as 'works' | 'fails' | 'waits', asked: 0, waiting: [] as (() => void)[] }
// A new database is getting its tables: from the first read of its version until the last migration is stored.
const mockMigrations = { areRunning: false, latest: migrations.length }
const mockServerDelete = { result: 'deleted' as DeleteAccountOnServerResult | 'throws', waits: false, waiting: [] as (() => void)[] }
const mockDeviceLock = { unlock: (): void => undefined }
const mockStoredSession = { neverAnswers: false }
const mockWipeMarker = { isUnreadable: false }
const mockPushes: { table: string; records: { record: Record<string, unknown> }[] }[] = []
// What the server says is the lowest version it accepts per country; null: no usable answer.
const mockFloors = { rows: null as { market: string; required_major: number }[] | null }
const mockLinks = new Set<(event: { url: string }) => void>()
const mockTaps = new Set<(response: unknown) => void>()
// The reminders that wait on the phone.
const mockReminders = new Set<string>()
const mockLastTap = { response: null as unknown }

jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  createURL: (path: string) => `tothe100://${path}`,
  resolveScheme: () => 'tothe100',
  addEventListener: (_type: string, listener: (event: { url: string }) => void) => {
    mockLinks.add(listener)
    return { remove: () => mockLinks.delete(listener) }
  },
}))

jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockSecureItems.get(key) ?? null,
  getItemAsync: async (key: string) => {
    if (mockStoredSession.neverAnswers && key.startsWith('tothe100.auth')) await new Promise<never>(() => undefined)
    if (mockWipeMarker.isUnreadable && key === 'tothe100.wipe-pending.v1') throw new Error('keychain')
    return mockSecureItems.get(key) ?? null
  },
  setItemAsync: async (key: string, value: string) => void mockSecureItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockSecureItems.delete(key),
}))

jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual('node:crypto')
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    randomUUID: () => crypto.randomUUID(),
    getRandomBytes: (count: number) => new Uint8Array(crypto.randomBytes(count)),
    getRandomBytesAsync: async (count: number) => new Uint8Array(crypto.randomBytes(count)),
  }
})

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: async () => ({ isConnected: true, isInternetReachable: true }),
}))

// The app's own "Show Extras every day", except where a test starts the app with one it can't read.
const mockExtras = { instead: null as ExtrasEveryDaySetting | null }
jest.mock('./extras', () => {
  const actual = jest.requireActual('./extras')
  return {
    get appExtrasEveryDay() {
      return mockExtras.instead ?? actual.appExtrasEveryDay
    },
  }
})

jest.mock('expo-sqlite/kv-store', () => ({ SQLiteStorage: class {} }))

// One in-memory file per name. Each call answers on a later turn of the event loop, as the native module does.
jest.mock('expo-sqlite', () => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  const later = () => new Promise<void>((resolve) => nextTurn(resolve))
  const files = new Map<string, MockSqlFile>()
  return {
    openDatabaseAsync: async (name: string) => {
      const sqlJs = await jest.requireActual('sql.js')()
      const database: MockSqlFile = files.get(name) ?? new sqlJs.Database()
      files.set(name, database)
      let isClosed = false
      const answerLater = async () => {
        await later()
        if (isClosed) throw new Error('Access to closed resource')
      }
      const select = async (sql: string, params: readonly unknown[] = []) => {
        await answerLater()
        if (sql.includes('sync_state') && params.includes('syncedUserId')) {
          if (mockOwnerRead.mode === 'fails') throw new Error('The database can not be read')
          if (mockOwnerRead.mode === 'waits') await new Promise<void>((resolve) => mockOwnerRead.waiting.push(resolve))
        }
        if (sql.includes('cipher_version')) return [{ cipher_version: 'test' }]
        const statement = database.prepare(sql, params as never)
        const rows: unknown[] = []
        while (statement.step()) rows.push(statement.getAsObject())
        statement.free()
        if (sql === 'PRAGMA user_version') mockMigrations.areRunning = Number(Object.values(rows[0] as object)[0]) < mockMigrations.latest
        return rows
      }
      return {
        execAsync: async (sql: string) => {
          await answerLater()
          database.exec(sql)
          if (sql === `PRAGMA user_version = ${mockMigrations.latest}`) mockMigrations.areRunning = false
        },
        runAsync: async (sql: string, params: readonly unknown[] = []) => {
          await answerLater()
          database.run(sql, params as never)
        },
        getAllAsync: select,
        getFirstAsync: async (sql: string, params?: readonly unknown[]) => (await select(sql, params))[0] ?? null,
        // As on a phone: a closed connection refuses every call, a second close included (RF-139).
        closeAsync: async () => {
          if (isClosed) throw new Error("Calling the 'closeAsync' function has failed")
          isClosed = true
        },
      }
    },
    deleteDatabaseAsync: async (name: string) => {
      mockFileDelete.asked += 1
      if (mockFileDelete.mode === 'fails') throw new Error('The file can not be deleted')
      if (mockFileDelete.mode === 'waits') await new Promise<void>((resolve) => mockFileDelete.waiting.push(resolve))
      files.delete(name)
    },
  }
})

// The phone's own prompt waits until the test unlocks it.
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: async () => 3,
  authenticateAsync: () => new Promise((resolve) => (mockDeviceLock.unlock = () => resolve({ success: true }))),
}))

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'tap',
  scheduleNotificationAsync: async () => 'id',
  cancelScheduledNotificationAsync: async () => undefined,
  cancelAllScheduledNotificationsAsync: async () => mockReminders.clear(),
  setNotificationChannelAsync: async () => null,
  getLastNotificationResponse: () => mockLastTap.response,
  clearLastNotificationResponse: () => void (mockLastTap.response = null),
  addNotificationResponseReceivedListener: (listener: (response: unknown) => void) => {
    mockTaps.add(listener)
    return { remove: () => mockTaps.delete(listener) }
  },
}))

// The phone's Health, as on this computer (none), except in the tests of Connected data.
const mockHealth = { isOn: false, reads: 0, waits: false, waiting: [] as (() => void)[] }
jest.mock('@tothe100/platform-health', () => {
  const actual = jest.requireActual('@tothe100/platform-health')
  return {
    ...actual,
    createHealthAdapter: () => {
      const real = actual.createHealthAdapter()
      return {
        ...real,
        getPermissionStatus: async () => (mockHealth.isOn ? { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] } : real.getPermissionStatus()),
        readDailySteps: async (range: { dateKeys: string[] }) => {
          if (!mockHealth.isOn) return real.readDailySteps(range)
          mockHealth.reads += 1
          if (mockHealth.waits) await new Promise<void>((resolve) => mockHealth.waiting.push(resolve))
          return range.dateKeys.map((date) => ({ date, steps: 9000 }))
        },
        readSleepSegments: async (range: unknown) => {
          if (!mockHealth.isOn) return real.readSleepSegments(range)
          mockHealth.reads += 1
          return []
        },
      }
    },
  }
})

// The server's part of "Delete my account"; the wipe of the phone is the real one.
jest.mock('./privacyDeletionServices', () => ({
  ...jest.requireActual('./privacyDeletionServices'),
  createAppDeleteAccountOnServer: () => async () => {
    if (mockServerDelete.waits) await new Promise<void>((resolve) => mockServerDelete.waiting.push(resolve))
    if (mockServerDelete.result === 'throws') throw new Error('No answer')
    return mockServerDelete.result
  },
}))

// supabase-js as the app sees it: a sign-in keeps the session, tells the listeners, then answers the caller.
jest.mock('@tothe100/platform-auth', () => {
  const signIn = (session: MockSession, event: string) => {
    mockStoreSession(session)
    mockAuth.listeners.forEach((listener) => listener(event, session))
  }
  return {
    ...jest.requireActual('@tothe100/platform-auth'),
    readBackendConfig: () => ({ url: 'https://backend.invalid', publishableKey: 'key' }),
    createBackendClient: () => ({
      // The app reads the stored session itself (RF-126), so the stand-in keeps it where supabase-js does.
      auth: {
        getSession: async () => ({ data: { session: mockAuth.session }, error: null }),
        onAuthStateChange: (listener: MockAuthListener) => {
          mockAuth.listeners.add(listener)
          return { data: { subscription: { unsubscribe: () => mockAuth.listeners.delete(listener) } } }
        },
        signInWithOtp: async () => ({ error: null }),
        verifyOtp: async () => {
          signIn({ access_token: `token-${mockAuth.nextUser}`, user: { id: mockAuth.nextUser, app_metadata: { provider: 'email' } } }, 'SIGNED_IN')
          return { data: { session: mockAuth.session }, error: null }
        },
        signOut: async () => {
          if (mockAuth.failsToSignOut) throw new Error('The session can not be removed')
          if (!mockAuth.keepsSession) signIn(null, 'SIGNED_OUT')
          return { error: null }
        },
        startAutoRefresh: async () => undefined,
        stopAutoRefresh: async () => undefined,
      },
      rpc: (name: string, args: { p_cursor?: unknown; p_table?: string; p_records?: { record: Record<string, unknown> }[] }) => ({
        setHeader: async () => {
          if (name === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null, status: 200 }
          if (name === 'health_consent_floors' && mockFloors.rows) return { data: mockFloors.rows, error: null, status: 200 }
          if (name === 'sync_push') {
            const records = args.p_records ?? []
            mockPushes.push({ table: String(args.p_table), records })
            const updatedAt = new Date().toISOString()
            return { data: { accepted: records.map(({ record }) => ({ ...record, updated_at: updatedAt })) }, error: null, status: 200 }
          }
          return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null, status: 200 }
        },
      }),
    }),
  }
})

const session = (id: string): MockSession => ({ access_token: `token-${id}`, user: { id, app_metadata: { provider: 'email' } } })

let appStateListeners: ((state: AppStateStatus) => void)[] = []

// A phone whose information belongs to user-a, with onboarding finished or waiting on its last step.
const seededAnswers = { value: '{}' }
const seedPhoneOfUserA = async ({ completed = true, currentStep = 'save' }: { completed?: boolean; currentStep?: 'save' | 'welcome' } = {}) => {
  const { db } = await openEncryptedDatabase({ databaseExists: () => false })
  await bindAccount(db, 'user-a', 'email')
  const onboarding = createOnboardingRepository(db)
  const at = new Date().toISOString()
  await storeHealthDecision(db, { recordedAt: at })
  await onboarding.saveState({ currentStep, answers: seededAnswers.value, completedAt: completed ? at : null, updatedAt: at })
}

// Stand-ins for the other personal screens: `personal` on screen means that one of them was drawn.
const PersonalScreen = () => <Text>personal</Text>
const builtHere = ['(tabs)', 'onboarding', 'check-in']
// Snap or say is a stand-in too, except where a test asks for the real one.
const realSnap = { isOn: false }
// A log whose save has failed after Snap or say was closed.
const FailedLog = () => {
  const { watchLogSave } = useCheckIn()
  return <Text testID="probe.failLog" onPress={() => watchLogSave()('home', null)}>Progress</Text>
}
// Progress is the failed log above, except in the tests of its past weeks.
const realProgress = { isOn: false }
const ProgressOrFailedLog = () => (realProgress.isOn ? <ProgressRoute /> : <FailedLog />)
const SnapOrStandIn = () => (realSnap.isOn ? <SnapRoute /> : <PersonalScreen />)
// The two screens that start a wipe are stand-ins too, except in the tests of RF-140.
const realWipeScreens = { isOn: false }
const SignOutOrStandIn = () => (realWipeScreens.isOn ? <SignOutRoute /> : <PersonalScreen />)
const DeleteAccountOrStandIn = () => (realWipeScreens.isOn ? <DeleteAccountRoute /> : <PersonalScreen />)
// The list of readings and the change page, except in their own tests.
const realReadings = { isOn: false }
const PastReadingsOrStandIn = () => (realReadings.isOn ? <PastReadingsRoute /> : <PersonalScreen />)
const ReadingOrStandIn = () => (realReadings.isOn ? <ReadingRoute /> : <PersonalScreen />)
const ConnectedDataOrStandIn = () => (mockHealth.isOn ? <ConnectedDataRoute /> : <PersonalScreen />)
const standInRoutes = personalRoutes.map(({ name }) => name).filter((name) => !builtHere.includes(name))

const routes = {
  ...Object.fromEntries(standInRoutes.map((route) => [route, PersonalScreen])),
  '+native-intent': nativeIntent as never,
  _layout: RootLayout,
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': HomeRoute,
  '(tabs)/progress': ProgressOrFailedLog,
  '(tabs)/family': () => null,
  '(tabs)/me': MeRoute,
  'account-mismatch': AccountMismatchRoute,
  'check-in': CheckInRoute,
  'connected-data/index': ConnectedDataOrStandIn,
  country: CountryRoute,
  'health-numbers/index': PastReadingsOrStandIn,
  'health-numbers/[id]': ReadingOrStandIn,
  snap: SnapOrStandIn,
  'sign-out': SignOutOrStandIn,
  'delete-account': DeleteAccountOrStandIn,
  'need-help': NeedHelpRoute,
  'sign-in': SignInRoute,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/save': SaveRoute,
  'onboarding/welcome': WelcomeRoute,
}

// `renderRouter` turns on fake timers, so time moves only here: 60 real turns of the event loop for the database calls,
// with 10 ms on the clock at each. That is 0.6 s, less than the 2 s a saved record waits for its pass, so a later pass
// can't hide a screen the person was left on. While a new database is getting its tables no turn counts and the clock
// stands still, so a new migration never uses up the turns the screens need.
const settle = async (isDone = () => false) => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  const takeTurn = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms)
      await new Promise<void>((resolve) => nextTurn(resolve))
    })
  // The last 40 turns are for more calls to the database at start. They don't move the clock: the tests count on 600 ms.
  const turnsWithTime = 60
  for (let turn = 0; turn < turnsWithTime + 40 && !isDone(); turn += 1) {
    await takeTurn(turn < turnsWithTime ? 10 : 0)
    for (let setupTurn = 0; mockMigrations.areRunning && !isDone(); setupTurn += 1) {
      if (setupTurn > 1000) throw new Error('The migrations of a new database do not end')
      await takeTurn(0)
    }
  }
}

let readScreens: () => string[] = () => []
let readPathname: () => string = () => ''

const startApp = async (initialUrl = '/') => {
  // A read the test before left running may have built the gate already, before this test stored its session.
  forgetAccountGate()
  const view = await renderRouter(routes, { initialUrl })
  readPathname = () => view.getPathname()
  // The root stack, bottom first.
  readScreens = () => view.getRouterState()?.routes[0]?.state?.routes.map((route: { name: string }) => route.name) ?? []
  await settle()
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))

const openLink = (url: string) => {
  expect(mockLinks.size).toBeGreaterThan(0)
  return act(async () => mockLinks.forEach((listener) => listener({ url })))
}

// How often the root layout asks who the database belongs to while the person goes through the tabs.
const countChecksAcrossTabs = async () => {
  const accountBinding = jest.spyOn(await openAppSync(), 'accountBinding')
  for (const [tab, pathname] of [['me', '/me'], ['progress', '/progress'], ['home', '/']] as const) {
    await press(`tabs.bar.${tab}`)
    await settle()
    expect(screen).toHavePathname(pathname)
  }
  return accountBinding.mock.calls.length
}

// Auth reports who is signed in, as after a session change outside the app's own sign-in.
const reportUser = (id: string) =>
  act(async () => {
    mockStoreSession(session(id))
    mockAuth.listeners.forEach((listener) => listener('SIGNED_IN', mockAuth.session))
  })

const letOwnerReadsGo = async () => {
  mockOwnerRead.mode = 'answers'
  const waiting = mockOwnerRead.waiting
  mockOwnerRead.waiting = []
  await act(async () => waiting.forEach((go) => go()))
  await settle()
}

const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

const tapReminder = () =>
  act(async () =>
    mockTaps.forEach((listener) => listener({ actionIdentifier: 'tap', notification: { request: { content: { data: { kind: 'checkIn' } } } } })),
  )

const startAsOwner = async (initialUrl = '/') => {
  await seedPhoneOfUserA()
  mockStoreSession(session('user-a'))
  await startApp(initialUrl)
  expect(screen).toHavePathname(initialUrl)
}

const signInByEmail = async (form: string) => {
  await fireEvent.changeText(await screen.findByTestId(`${form}.address`), 'someone@example.com')
  await press(`${form}.sendCode`)
  await fireEvent.changeText(await screen.findByTestId(`${form}.code`), '123456')
  await press(`${form}.verify`)
}

const expectOneMismatchScreen = async () => {
  await settle()
  // Open screens close under the cover first, and then the app remounts and reads again.
  await pass(closeScreensMs)
  await settle()
  expect(screen.queryByTestId('me.accountChecking')).toBeNull()
  expect(screen).toHavePathname('/account-mismatch')
  // One mismatch screen, on top: none stays under it to come back after the earlier account signs in.
  expect(readScreens()).toEqual(['account-mismatch'])
}

const expectMismatchScreen = async () => {
  await expectOneMismatchScreen()
  expect(appAccountGate().state()).toBe('otherAccount')
  expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeOnTheScreen()
}

// Every screen that was on top since, one entry per change of the navigation.
const watchPathnames = () => {
  const seen: string[] = []
  const original = readScreens
  const stop = appAccountGate().onChange(() => void seen.push(`/${original().at(-1)}`))
  return () => {
    stop()
    return seen
  }
}

// Every test starts at 14:00 local time, whatever the hour is: the check-in's cards depend on it (daily-check-in.md 4.3),
// and a day can't end during a test. `renderRouter` keeps this clock for its own fake timers, so the seed, the app and
// `today()` share it, and a test that moves the clock doesn't move it for the next one.
const testStart = new Date(2026, 11, 22, 14, 0)

beforeEach(async () => {
  jest.useFakeTimers({ now: testStart })
  mockSecureItems.clear()
  mockTaps.clear()
  mockLastTap.response = null
  mockReminders.clear()
  mockAuth.failsToSignOut = false
  seededAnswers.value = '{}'
  mockExtras.instead = null
  appExtrasEveryDay.forget()
  realSnap.isOn = false
  realProgress.isOn = false
  realReadings.isOn = false
  Object.assign(mockHealth, { isOn: false, reads: 0, waits: false, waiting: [] })
  realWipeScreens.isOn = false
  mockMigrations.areRunning = false
  mockFileDelete.mode = 'works'
  mockFileDelete.waiting = []
  mockServerDelete.result = 'deleted'
  mockServerDelete.waits = false
  mockServerDelete.waiting = []
  mockLinks.clear()
  mockFloors.rows = null
  mockPushes.length = 0
  mockAuth.session = null
  mockAuth.nextUser = 'user-b'
  mockAuth.keepsSession = false
  mockOwnerRead.mode = 'answers'
  mockOwnerRead.waiting = []
  mockStoredSession.neverAnswers = false
  mockWipeMarker.isUnreadable = false
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.push(changed)
    return { remove: () => void (appStateListeners = appStateListeners.filter((other) => other !== changed)) }
  })
  await deleteEncryptedDatabase()
  mockFileDelete.asked = 0
  forgetAccountGate()
  resetAppServices()
  mockAuth.listeners.clear()
})

afterEach(() => jest.restoreAllMocks())

describe('left-over meal photo files (RF-158)', () => {
  const leftOver = `${cacheUri}ImagePicker/left-over.jpg`

  it('go at the app start', async () => {
    phoneFiles.contents.set(leftOver, 'x')
    await startAsOwner()
    expect(phoneFiles.contents.has(leftOver)).toBe(false)
  })

  it('go when Android closed the screen under the open camera and opens it again in the same run', async () => {
    await startAsOwner()
    await screen.unmount()
    phoneFiles.contents.set(leftOver, 'x')
    await startApp()
    expect(phoneFiles.contents.has(leftOver)).toBe(false)
  })
})

describe("another account on this phone's database is never left on Home (RF-125)", () => {
  it('cold start with the other account signed in', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await expectMismatchScreen()
  })

  it('a lost session, then sign-in from Me with another account', async () => {
    await seedPhoneOfUserA()
    await startApp('/me')
    await press('tabs.me.signIn')
    await press('account.signIn.email')
    await signInByEmail('account.signIn.emailForm')
    await expectMismatchScreen()
  })

  it('"Sign in with the earlier account", then the wrong account again', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await press('me.accountMismatch.signInEarlier')
    await settle()
    expect(screen).toHavePathname('/sign-in')
    await press('account.signIn.email')
    await signInByEmail('account.signIn.emailForm')
    await expectMismatchScreen()
  })

  it('"Sign in with the earlier account" could not end the session, then Back', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    mockAuth.keepsSession = true
    await startApp()
    await press('me.accountMismatch.signInEarlier')
    await settle()
    expect(screen).toHavePathname('/sign-in')
    await press('onboarding.back')
    await expectMismatchScreen()
  })

  it('back to the front after the session changed while the app was away', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    await startApp()
    expect(screen).toHavePathname('/')
    mockStoreSession(session('user-b'))
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await expectMismatchScreen()
  })

  it('a link to the check-in over the mismatch screen opens nothing (RF-126)', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await openLink('tothe100:///check-in')
    await expectMismatchScreen()
  })

  it('a reminder tap over the mismatch screen opens nothing (RF-126)', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await act(async () =>
      mockTaps.forEach((listener) => listener({ actionIdentifier: 'tap', notification: { request: { content: { data: { kind: 'checkIn' } } } } })),
    )
    await expectMismatchScreen()
  })

  it('onboarding, last step: sign-in with another account finishes onboarding', async () => {
    await seedPhoneOfUserA({ completed: false })
    await startApp()
    expect(screen).toHavePathname('/onboarding/save')
    await press('onboarding.save.signIn.email')
    await signInByEmail('onboarding.save.email')
    await expectMismatchScreen()
  })

  it('a link to Home opened over the mismatch screen', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await openLink('tothe100:///')
    await expectMismatchScreen()

    // Then the earlier account signs in: Home, with no mismatch screen left under it.
    mockAuth.nextUser = 'user-a'
    await press('me.accountMismatch.signInEarlier')
    await settle()
    await press('account.signIn.email')
    await signInByEmail('account.signIn.emailForm')
    await settle()
    expect(screen).toHavePathname('/')
    expect(await (await openAppSync()).accountBinding()).toBe('bound')
    expect(readScreens()).toEqual(['(tabs)'])
    // The mismatch is over, so the tabs stop asking.
    expect(await countChecksAcrossTabs()).toBe(0)
  })

  it('a link to another tab opened over the mismatch screen', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await openLink('tothe100:///me')
    await expectMismatchScreen()
  })

  it('two passes refused at the same moment open one mismatch screen', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    await startApp()
    mockStoreSession(session('user-b'))
    const sync = await openAppSync()
    await act(async () => void (await Promise.all([sync.syncNow(), sync.syncNow()])))
    await expectMismatchScreen()
  })

  it("the database's own account: going through the tabs never asks", async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    await startApp()
    expect(await countChecksAcrossTabs()).toBe(0)
  })
})

// Through the root layout, on a Tuesday (home-and-pillars.md, "The setting").
describe('"Show Extras every day" reaches the check-in', () => {
  const row = () => screen.queryByTestId('checkIn.extras')
  // An open check-in keeps the cards it opened with, so each look opens it again.
  const hasRow = async () => {
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen.getByTestId('checkIn.footer.done')).toBeOnTheScreen()
    const isThere = row() !== null
    await act(async () => router.back())
    await settle()
    expect(screen).toHavePathname('/')
    return isThere
  }

  it('off: no row; turned on and off again, the next check-in follows', async () => {
    await startAsOwner()
    expect(await hasRow()).toBe(false)
    await act(async () => appExtrasEveryDay.turn(true))
    expect(await hasRow()).toBe(true)
    await act(async () => appExtrasEveryDay.turn(false))
    expect(await hasRow()).toBe(false)
  })

  it('on before the app starts: the row is there', async () => {
    await appExtrasEveryDay.turn(true)
    await startAsOwner('/check-in')
    expect(row()).toBeOnTheScreen()
  })

  it('that cannot be read counts as off, and is read when the person comes back to the app', async () => {
    const phone = { isReadable: false }
    const read = () => {
      if (!phone.isReadable) throw new Error('keychain')
      return 'on'
    }
    mockExtras.instead = createExtrasEveryDaySetting({ store: { getItem: async () => read(), setItem: async () => undefined }, readNow: read })
    await startAsOwner()
    expect(await hasRow()).toBe(false)
    phone.isReadable = true
    await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
    await settle()
    expect(await hasRow()).toBe(true)
  })

  // A newer version on another phone can have an Extra this one doesn't know (Hirao).
  it('an Extra this app does not know stays in the day, saved and sent, when another one is ticked and taken back', async () => {
    const day = checkInDayFor(new Date())
    await appExtrasEveryDay.turn(true)
    await seedPhoneOfUserA()
    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    await createCheckInRepository(db).saveAnswers(day, { extras: ['moonWalk'] }, { updatedAt: new Date().toISOString(), newId: () => '00000000-0000-4000-8000-000000000777', deviceId: 'phone-a' })
    mockStoreSession(session('user-a'))
    await startApp('/check-in')
    const saved = async () => JSON.parse((await db.getFirst<{ extras: string }>('SELECT extras FROM checkins WHERE day = ?', [day]))?.extras ?? 'null')
    const tapSauna = async () => {
      mockPushes.length = 0
      await press('checkIn.extras.option.sauna')
      // Longer than a saved record waits for its pass.
      for (let turn = 0; turn < 6; turn += 1) await settle()
    }
    const sent = () => mockPushes.filter(({ table }) => table === 'checkins').flatMap(({ records }) => records.map(({ record }) => record)).filter((record) => record.day === day).map(({ extras }) => extras)

    await tapSauna()
    expect(await saved()).toEqual(['moonWalk', 'sauna'])
    expect(sent().at(-1)).toEqual(['moonWalk', 'sauna'])
    await tapSauna()
    expect(await saved()).toEqual(['moonWalk'])
    expect(sent().at(-1)).toEqual(['moonWalk'])
  })
})

// RF-126: what is left of a check-in that was open when another account signed in.
describe("another account's tap in the check-in (RF-126)", () => {
  const today = () => checkInDayFor(new Date())
  const settleTimes = async (times: number) => {
    for (let turn = 0; turn < times; turn += 1) await settle()
  }

  // User A: onboarding finished 45 days ago, 40 answered days, today's mood 5.
  const seedScoredPhone = async () => {
    await seedPhoneOfUserA()
    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    const finishedAt = new Date(Date.now() - 45 * 86_400_000).toISOString()
    const answers = {
      ...emptyAnswers,
      alcohol: 'yes' as const,
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 74 },
      tobacco: { ...emptyTobacco, status: 'never' as const },
      baseline: { ...emptyBaseline, closePeople: '3-5' as const, strengthDays: '2+' as const },
    }
    await createOnboardingRepository(db).saveState({ currentStep: 'save', answers: serializeAnswers(answers), completedAt: finishedAt, updatedAt: finishedAt })
    const checkIns = createCheckInRepository(db)
    for (let back = 0; back < 40; back += 1) {
      await checkIns.saveAnswers(
        addDays(today(), -back),
        { mood: back === 0 ? 5 : 2 + (back % 4), drinks: back % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false },
        { updatedAt: new Date().toISOString(), newId: () => `00000000-0000-4000-8000-0000000001${String(back).padStart(2, '0')}`, deviceId: 'phone-a' },
      )
    }
    return db
  }
  // The screens under the check-in stay mounted; the last match is on top.
  const pressTop = async (testID: string) => {
    const top = screen.getAllByTestId(testID).at(-1)
    if (!top) throw new Error(`${testID} is not on screen`)
    await fireEvent.press(top)
  }
  const savedMood = async (db: Awaited<ReturnType<typeof seedScoredPhone>>) =>
    (await db.getFirst<{ mood: number }>('SELECT mood FROM checkins WHERE day = ?', [today()]))?.mood
  const savedScore = (db: Awaited<ReturnType<typeof seedScoredPhone>>) =>
    db.getFirst<{ score: number; pillar_fractions: string }>('SELECT score, pillar_fractions FROM score_snapshots WHERE day = ?', [today()])

  // User B signs in while user A's check-in is open, and taps before the phone has read whose information it holds.
  const tapMoodAsUserB = async () => {
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    const underTheCover = screen.getAllByTestId('checkIn.mood.answer.1', { includeHiddenElements: true }).at(-1)
    if (!underTheCover) throw new Error('The check-in is not mounted')
    await fireEvent.press(underTheCover)
    mockPushes.length = 0
    await letOwnerReadsGo()
    await settleTimes(6)
  }
  const signOwnerBackIn = async () => {
    mockAuth.nextUser = 'user-a'
    await press('me.accountMismatch.signInEarlier')
    await settle()
    await press('account.signIn.email')
    await signInByEmail('account.signIn.emailForm')
    await settleTimes(15)
  }

  it("a cold start with the other account: the check-in shows none of the owner's answers", async () => {
    await seedScoredPhone()
    mockStoreSession(session('user-b'))
    await startApp('/check-in')
    await settleTimes(6)
    await expectMismatchScreen()
    expect(screen.queryAllByTestId(/^checkIn/, { includeHiddenElements: true })).toHaveLength(0)
  })

  // Tuesday 22 December: the last review day is Sunday the 20th.
  const pastWeekRows = () => screen.queryAllByTestId(/^progress\.past\.week\./, { includeHiddenElements: true })

  it("a cold start with the other account: Progress shows none of the owner's past weeks", async () => {
    realProgress.isOn = true
    await seedScoredPhone()
    mockStoreSession(session('user-b'))
    await startApp('/progress')
    await settleTimes(12)
    await expectMismatchScreen()
    expect(screen.queryAllByTestId(/^progress/, { includeHiddenElements: true })).toHaveLength(0)
  })

  it("Progress already open: the owner's past weeks are gone when another account signs in", async () => {
    realProgress.isOn = true
    await seedScoredPhone()
    mockStoreSession(session('user-a'))
    await startApp('/progress')
    await settleTimes(20)
    expect(pastWeekRows().length).toBeGreaterThan(0)

    await reportUser('user-b')
    await settleTimes(6)
    await expectMismatchScreen()
    expect(pastWeekRows()).toHaveLength(0)
  }, 30_000)

  it("the app already open: the check-in closes, the tap is not saved, not scored and not sent, and the owner's answer stays", async () => {
    const db = await seedScoredPhone()
    mockStoreSession(session('user-a'))
    await startApp()
    await settleTimes(12)
    const scoreBefore = await savedScore(db)
    expect(scoreBefore?.score).toEqual(expect.any(Number))
    await tapMoodAsUserB()
    await expectMismatchScreen()
    expect(screen.queryAllByTestId(/^checkIn/, { includeHiddenElements: true })).toHaveLength(0)
    expect(await savedMood(db)).toBe(5)
    expect(await savedScore(db)).toEqual(scoreBefore)
    expect(mockPushes).toEqual([])
    await signOwnerBackIn()
    expect(await savedMood(db)).toBe(5)
  }, 30_000)

  it('the refused tap is not in the score sent after the owner is back', async () => {
    const db = await seedScoredPhone()
    mockStoreSession(session('user-a'))
    await startApp()
    await settleTimes(12)
    const moodBefore = JSON.parse((await savedScore(db))?.pillar_fractions ?? '{}').mood
    expect(moodBefore).toEqual(expect.any(Number))
    await tapMoodAsUserB()
    await signOwnerBackIn()
    await openLink('tothe100:///check-in')
    await settle()
    await pressTop('checkIn.drinks.answer.3plus')
    await settleTimes(15)
    const sentMoods = mockPushes
      .filter(({ table }) => table === 'score_snapshots')
      .flatMap(({ records }) => records.map(({ record }) => record))
      .filter(({ day }) => day === today())
      .map(({ pillar_fractions: fractions }) => (fractions as { mood: number }).mood)
    expect(sentMoods.length).toBeGreaterThan(0)
    expect(new Set(sentMoods)).toEqual(new Set([moodBefore]))
  }, 30_000)
})

// Health-numbers 6 and 7: the readings are the most private thing on these two screens.
describe("the owner's health readings when another account signs in", () => {
  const readingId = '00000000-0000-4000-8000-000000000901'
  const seedReading = async () => {
    realReadings.isOn = true
    await seedPhoneOfUserA()
    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    const readings = createHealthNumbersRepository(db)
    await readings.insertReading(
      { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-20', inTargetRange: 'yes', source: 'manual' },
      { updatedAt: new Date().toISOString(), newId: () => readingId, deviceId: 'phone-a' },
    )
    return readings
  }
  const settleTimes = async (times: number) => {
    for (let turn = 0; turn < times; turn += 1) await settle()
  }
  const shown = () => screen.queryAllByTestId(/^healthNumbers/, { includeHiddenElements: true })
  const hidden = { includeHiddenElements: true }

  it.each(['/health-numbers', `/health-numbers/${readingId}`])('a cold start on %s shows none of them', async (path) => {
    await seedReading()
    mockStoreSession(session('user-b'))
    await startApp(path)
    await settleTimes(6)
    await expectMismatchScreen()
    expect(shown()).toHaveLength(0)
  })

  it('the list and the change page open: both go, and a "Save reading" tapped before the check ends changes and sends nothing', async () => {
    const readings = await seedReading()
    mockStoreSession(session('user-a'))
    await startApp('/health-numbers')
    await settleTimes(4)
    await press('healthNumbers.list.reading.bloodPressure.1')
    await settleTimes(4)
    expect(screen).toHavePathname(`/health-numbers/${readingId}`)
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.top'), '124')
    await press('healthNumbers.add.next')

    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    mockPushes.length = 0
    await fireEvent.press(screen.getByTestId('healthNumbers.add.save', hidden))
    await letOwnerReadsGo()
    await settleTimes(6)
    await expectMismatchScreen()
    expect(shown()).toHaveLength(0)
    expect(screen.queryByText(/128|124/, hidden)).toBeNull()
    expect((await readings.listReadings()).map(({ value }) => value)).toEqual([128])
    expect(mockPushes).toEqual([])
  }, 30_000)

  it('the owner alone: a change saved here shows in the list, on the services of the app itself', async () => {
    const readings = await seedReading()
    mockStoreSession(session('user-a'))
    await startApp('/health-numbers')
    await settleTimes(4)
    await press('healthNumbers.list.reading.bloodPressure.1')
    await settleTimes(4)
    await fireEvent.changeText(screen.getByTestId('healthNumbers.add.top'), '124')
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.save')
    await settleTimes(6)
    expect(screen).toHavePathname('/health-numbers')
    expect(screen.getByTestId('healthNumbers.list.reading.bloodPressure.1').props.accessibilityLabel).toContain('124 over 82')
    expect((await readings.listReadings()).map(({ value }) => value)).toEqual([124])
  }, 30_000)
})

// Connected data says on which days the owner has steps and sleep.
describe('Connected data when another account signs in', () => {
  const seedConnectedPhone = async () => {
    mockHealth.isOn = true
    seededAnswers.value = serializeAnswers({ ...emptyAnswers, healthConnection: 'requested' })
    await seedPhoneOfUserA()
  }
  const shown = () => screen.queryAllByTestId(/^connectedData/, { includeHiddenElements: true })
  const settleTimes = async (times: number) => {
    for (let turn = 0; turn < times; turn += 1) await settle()
  }

  it('a cold start on it with the other account: nothing of it shows, and Health is not read', async () => {
    await seedConnectedPhone()
    mockStoreSession(session('user-b'))
    await startApp('/connected-data')
    await settleTimes(4)
    await expectMismatchScreen()
    expect(shown()).toHaveLength(0)
    expect(mockHealth.reads).toBe(0)
  })

  it.each([false, true])('open, a reading under way: %s: it goes, nothing of the owner stays, and Health is not read again', async (isReading) => {
    await seedConnectedPhone()
    mockStoreSession(session('user-a'))
    await startApp('/connected-data')
    await settleTimes(4)
    expect(screen.getByTestId('connectedData.item.steps')).toHaveTextContent('StepsLatest data: today')
    if (isReading) {
      mockHealth.waits = true
      await act(async () => appStateListeners.forEach((listener) => listener('active')))
      await settle()
      expect(mockHealth.waiting.length).toBeGreaterThan(0)
    }

    await reportUser('user-b')
    const reads = mockHealth.reads
    await act(async () => mockHealth.waiting.splice(0).forEach((letGo) => letGo()))
    await settleTimes(4)
    await expectMismatchScreen()
    expect(shown()).toHaveLength(0)
    expect(screen.queryByText(/Latest data/, { includeHiddenElements: true })).toBeNull()
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await settleTimes(2)
    expect(mockHealth.reads).toBe(reads)
  }, 30_000)
})

describe('routes while the information belongs to another account (RF-126)', () => {
  const paths = ['/', '/me', '/progress', '/onboarding/save', '/check-in', ...standInRoutes.map((name) => `/${name.replace('[pillar]', 'mood').replace(/\/index$/, '')}`)]

  it.each(paths)('%s opens nothing personal, by a link that starts the app or a later one', async (path) => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp(path)
    await expectMismatchScreen()
    expect(screen.queryByText('personal', { includeHiddenElements: true })).toBeNull()
    await openLink(`tothe100://${path}`)
    await expectMismatchScreen()
    expect(screen.queryByText('personal', { includeHiddenElements: true })).toBeNull()
  })

  it('the same link opens for the owner, once the first answer is read', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    await startApp('/focus')
    expect(screen).toHavePathname('/focus')
    expect(screen.getByText('personal')).toBeOnTheScreen()
  })

  it('an address the app does not know leads to the mismatch screen too', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp('/')
    await openLink('tothe100:///nothing-here')
    await expectMismatchScreen()
  })

  it('a reminder tap is forgotten: it does not open the check-in once the owner is back', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await tapReminder()
    await settle()
    mockAuth.nextUser = 'user-a'
    await press('me.accountMismatch.signInEarlier')
    await settle()
    await press('account.signIn.email')
    await signInByEmail('account.signIn.emailForm')
    await settle()
    expect(screen).toHavePathname('/')
  })

  it('a reminder tap while the answer is read again waits, and opens the check-in for the owner', async () => {
    await startAsOwner()
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    await tapReminder()
    expect(screen).toHavePathname('/')
    mockStoreSession(session('user-a'))
    await act(async () => mockAuth.listeners.forEach((listener) => listener('SIGNED_IN', mockAuth.session)))
    await letOwnerReadsGo()
    await settle()
    expect(screen).toHavePathname('/check-in')
  })

  it('nobody signed in after another account was: its own words, no Home, and no endless wait', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    expect(screen.getByText('This phone has information from another account')).toBeOnTheScreen()
    await act(async () => {
      mockStoreSession(null)
      mockAuth.listeners.forEach((listener) => listener('SIGNED_OUT', null))
    })
    await expectMismatchScreen()
    expect(screen.getByText('Sign in to see the information on this phone')).toBeOnTheScreen()
    await press('me.accountMismatch.deleteData')
    expect(screen.getByTestId('me.accountMismatch.body')).toHaveTextContent(new RegExp(`^This deletes everything ${appNames.en} has saved on this phone\\.`))
  })

  it('"Sign in with the earlier account" keeps the words that are showing until sign-in opens; Back comes back signed out', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    const seen: boolean[] = []
    const stop = appAccountGate().onChange(() => void seen.push(screen.queryByText('Sign in to see the information on this phone') !== null))
    await press('me.accountMismatch.signInEarlier')
    await settle()
    stop()
    expect(screen).toHavePathname('/sign-in')
    expect(seen.length).toBeGreaterThan(0)
    expect(seen).not.toContain(true)
    await press('onboarding.back')
    await expectMismatchScreen()
    expect(screen.getByText('Sign in to see the information on this phone')).toBeOnTheScreen()
  })

  it('Need help? opens from the mismatch screen and closes back to the same step', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await press('me.accountMismatch.deleteData')
    await press('me.accountMismatch.needHelp')
    await settle()
    expect(screen).toHavePathname('/need-help')
    await press('needHelp.back')
    await expectOneMismatchScreen()
    expect(screen.getByTestId('me.accountMismatch.deleteConfirm')).toBeOnTheScreen()
  })

  it('deleting the information leaves the mismatch screen by itself, for onboarding', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await press('me.accountMismatch.deleteData')
    await press('me.accountMismatch.deleteConfirm')
    await press('me.accountMismatch.anyway')
    // The new, empty database runs every migration first, so this takes longer with each one added.
    const isWelcome = () => readPathname() === '/onboarding/welcome'
    for (let round = 0; round < 5 && !isWelcome(); round += 1) await settle(isWelcome)
    await settle()
    expect(screen).toHavePathname('/onboarding/welcome')
    expect(readScreens()).not.toContain('account-mismatch')
  })
})

describe('the cover (RF-126)', () => {
  const cover = () => screen.queryByTestId('me.accountChecking')

  it('at start: only the logo until the first answer, "Loading…" after 1 s', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    mockOwnerRead.mode = 'waits'
    await startApp()
    expect(within(cover()!).queryAllByText(/./)).toEqual([])
    expect(screen.getByTestId('me.accountChecking.logo')).toHaveProp('accessibilityLabel', appNames.en)
    expect(screen.queryByTestId('me.accountGate.content')).toBeNull()
    await pass(1_000)
    expect(screen.getByTestId('me.accountChecking.loading')).toHaveTextContent('Loading…')
    await letOwnerReadsGo()
    expect(cover()).toBeNull()
    expect(screen).toHavePathname('/')
  })

  it.each(['/', '/focus'])('another user reported over %s: covered in the next render, and the same screen comes back for the owner', async (path) => {
    await startAsOwner(path)
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    expect(cover()).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountChecking.loading')).toBeNull()
    expect(screen.queryByTestId('tabs.bar.me')).toBeNull()
    expect(screen.queryByText('personal')).toBeNull()
    expect(screen.getByTestId('me.accountGate.content', { includeHiddenElements: true })).toHaveProp('accessibilityElementsHidden', true)
    expect(screen.getByTestId('me.accountGate.content', { includeHiddenElements: true })).toHaveProp('importantForAccessibility', 'no-hide-descendants')
    expect(screen.getByTestId('me.accountGate.content', { includeHiddenElements: true })).toHaveStyle({ opacity: 0 })
    await pass(1_000)
    expect(screen.getByTestId('me.accountChecking.loading')).toBeOnTheScreen()
    mockStoreSession(session('user-a'))
    await act(async () => mockAuth.listeners.forEach((listener) => listener('SIGNED_IN', mockAuth.session)))
    await letOwnerReadsGo()
    expect(cover()).toBeNull()
    expect(screen).toHavePathname(path)
  })

  describe('Need help? while the check is slow (RF-135)', () => {
    const startSlowly = async (user = 'user-a', initialUrl = '/') => {
      await seedPhoneOfUserA()
      mockStoreSession(session(user))
      mockOwnerRead.mode = 'waits'
      await startApp(initialUrl)
    }

    it.each([['user-a', '/'], ['user-b', '/account-mismatch']])('comes with "Loading…"; the answer for %s does not close it, and closing it leads to %s', async (user, pathname) => {
      await startSlowly(user)
      expect(screen.queryByTestId('me.accountChecking.needHelp')).toBeNull()
      await pass(1_000)
      expect(screen.getByTestId('me.accountChecking.loading')).toBeOnTheScreen()
      await press('me.accountChecking.needHelp')
      expect(cover()).toBeNull()
      await letOwnerReadsGo()
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      expect(screen.queryByTestId('me.accountGate.content')).toBeNull()
      await press('needHelp.close')
      await settle()
      expect(screen.queryByTestId('needHelp.screen')).toBeNull()
      expect(screen).toHavePathname(pathname)
    })

    it('closed before the answer: the cover with the link at once, and "can\'t open right now" after 10 s all the same', async () => {
      await startSlowly()
      await pass(1_000)
      await press('me.accountChecking.needHelp')
      await press('needHelp.close')
      expect(screen.getByTestId('me.accountChecking.needHelp')).toBeOnTheScreen()
      await press('me.accountChecking.needHelp')
      await pass(9_000)
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      await press('needHelp.close')
      expect(screen.getByTestId('me.accountUnreadable.needHelp')).toBeOnTheScreen()
    })

    it('over an open screen: another account is found meanwhile; it stays, and closing it shows the mismatch screen', async () => {
      await startAsOwner()
      await openLink('tothe100:///check-in')
      await settle()
      mockOwnerRead.mode = 'waits'
      await reportUser('user-b')
      await pass(1_000)
      await press('me.accountChecking.needHelp')
      await letOwnerReadsGo()
      await pass(closeScreensMs)
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      await press('needHelp.close')
      await expectMismatchScreen()
    })

    it('a link that starts the app opens it without waiting for the answer, and only once', async () => {
      await startSlowly('user-a', '/need-help')
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      expect(appAccountGate().state()).toBe('checking')
      await letOwnerReadsGo()
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      await press('needHelp.close')
      await settle()
      expect(screen.queryByTestId('needHelp.screen')).toBeNull()
      expect(screen).toHavePathname('/')
      expect(readScreens()).toEqual(['(tabs)'])
    })

    it('a link during the check opens it at once; another link keeps waiting', async () => {
      await startSlowly()
      await openLink('tothe100:///check-in')
      expect(cover()).toBeOnTheScreen()
      await openLink('tothe100:///need-help')
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      await openLink('tothe100:///need-help')
      await press('needHelp.close')
      expect(cover()).toBeOnTheScreen()
    })

    it('a link while the app runs and Need help is open on the cover: no second one behind it', async () => {
      await startAsOwner()
      mockOwnerRead.mode = 'waits'
      await reportUser('user-b')
      await pass(1_000)
      await press('me.accountChecking.needHelp')
      await openLink('tothe100:///need-help')
      await press('needHelp.close')
      await settle()
      expect(screen.queryByTestId('needHelp.screen', { includeHiddenElements: true })).toBeNull()
      expect(cover()).toBeOnTheScreen()
      expect(readScreens()).toEqual(['(tabs)'])
    })

    it.each([['user-a', '/'], ['user-b', '/account-mismatch']])('a link that starts the app with app lock on, %s: the lock first, Need help after the unlock, then %s', async (user, pathname) => {
      mockSecureItems.set('tothe100.app-lock.v1', 'on')
      await startSlowly(user, '/need-help')
      expect(screen.getByTestId('lock.screen')).toBeOnTheScreen()
      expect(screen.queryByTestId('needHelp.screen')).toBeNull()
      await act(async () => mockDeviceLock.unlock())
      await settle()
      expect(screen.queryByTestId('lock.screen')).toBeNull()
      expect(screen.getAllByTestId('needHelp.screen')).toHaveLength(1)
      await letOwnerReadsGo()
      expect(screen.getAllByTestId('needHelp.screen')).toHaveLength(1)
      await press('needHelp.close')
      await settle()
      expect(screen.queryByTestId('needHelp.screen')).toBeNull()
      expect(screen).toHavePathname(pathname)
    })

    it('Android Back closes it to the cover', async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener')
      await startSlowly()
      await pass(1_000)
      await press('me.accountChecking.needHelp')
      await act(async () => void addListener.mock.calls.at(-1)?.[1]({} as never))
      expect(screen.getByTestId('me.accountChecking.needHelp')).toBeOnTheScreen()
    })
  })

  it('a normal return to the front shows no cover', async () => {
    await startAsOwner()
    mockOwnerRead.mode = 'waits'
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await settle()
    expect(cover()).toBeNull()
    expect(screen.getByTestId('tabs.bar.me')).toBeOnTheScreen()
  })

  it('while the mismatch screen waits for a new answer, no personal screen is mounted under the cover', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    mockOwnerRead.mode = 'waits'
    await reportUser('user-c')
    expect(cover()).toBeOnTheScreen()
    expect(readScreens()).toEqual(['account-mismatch'])
  })
})

describe('the information cannot be read (RF-126)', () => {
  const view = () => screen.queryByTestId('me.accountUnreadable')

  it('at start: Try again says it is busy, ignores more taps, and opens the first link', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    mockOwnerRead.mode = 'fails'
    await startApp('/focus')
    expect(view()).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountGate.content')).toBeNull()
    mockOwnerRead.mode = 'waits'
    await press('me.accountUnreadable.tryAgain')
    await press('me.accountUnreadable.tryAgain')
    await pass(299)
    expect(screen.queryByTestId('me.accountUnreadable.loading')).toBeNull()
    await pass(1)
    expect(screen.getByTestId('me.accountUnreadable.loading')).toHaveTextContent('Loading…')
    expect(view()).toBeOnTheScreen()
    await letOwnerReadsGo()
    expect(view()).toBeNull()
    expect(screen).toHavePathname('/focus')
  })

  it('Need help? opens inside it, and an answer that comes meanwhile does not close it', async () => {
    await seedPhoneOfUserA()
    mockOwnerRead.mode = 'fails'
    await startApp()
    await press('me.accountUnreadable.needHelp')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await press('needHelp.trust.message')
    expect(openUrl).toHaveBeenCalledWith(expect.stringMatching(/^sms:&body=/))
    openUrl.mockRestore()
    mockOwnerRead.mode = 'answers'
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await settle()
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    // The app starts behind it only once it is closed, so it isn't drawn again from the top meanwhile.
    expect(screen.queryByTestId('me.accountGate.content', { includeHiddenElements: true })).toBeNull()
    await press('needHelp.close')
    await settle()
    expect(screen).toHavePathname('/')
    expect(screen.getByTestId('tabs.bar.me')).toBeOnTheScreen()
  })

  it.each(['fails', 'waits'] as const)("over the owner's Home after a report of another user (the read %s): a return to the front doesn't bring Home back", async (mode) => {
    await startAsOwner()
    mockOwnerRead.mode = mode
    await reportUser('user-b')
    await pass(10_000)
    expect(view()).toBeOnTheScreen()
    expect(screen.queryByTestId('tabs.bar.me')).toBeNull()
    await act(async () => appStateListeners.forEach((listener) => listener('active')))
    await settle()
    expect(view()).toBeOnTheScreen()
    expect(screen.queryByTestId('tabs.bar.me')).toBeNull()
  })

  it('Android Back leaves the app, and from Need help comes back to it', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined)
    await startAsOwner()
    mockOwnerRead.mode = 'fails'
    await reportUser('user-b')
    await settle()
    const goBack = () => act(async () => screen.getByTestId('me.accountGate.cover').props.onRequestClose())
    await press('me.accountUnreadable.needHelp')
    await goBack()
    expect(exitApp).not.toHaveBeenCalled()
    expect(view()).toBeOnTheScreen()
    await goBack()
    expect(exitApp).toHaveBeenCalledTimes(1)
  })

  // Signs the owner in by email; `onSession` runs once auth has the new session, before the phone reads it.
  const signInAndLose = async (onSession: () => void) => {
    await seedPhoneOfUserA()
    mockAuth.nextUser = 'user-a'
    await startApp('/sign-in')
    await press('account.signIn.email')
    mockAuth.listeners.add(onSession)
    await signInByEmail('account.signIn.emailForm')
    mockAuth.listeners.delete(onSession)
  }

  it('a sign-in whose read of the stored session never comes back goes on after Try again', async () => {
    await signInAndLose(() => {
      mockStoredSession.neverAnswers = true
    })
    await pass(20_000)
    expect(view()).toBeOnTheScreen()
    // Those reads are lost for good; a new one answers.
    mockStoredSession.neverAnswers = false
    await press('me.accountUnreadable.tryAgain')
    await settle()
    expect(view()).toBeNull()
    expect(screen).toHavePathname('/')
  })

  it('a sign-in whose database read never comes back ends on this screen, and each Try again too', async () => {
    await signInAndLose(() => {
      mockOwnerRead.mode = 'waits'
    })
    await pass(10_000)
    expect(view()).toBeOnTheScreen()
    await press('me.accountUnreadable.tryAgain')
    await pass(400)
    expect(screen.getByTestId('me.accountUnreadable.loading')).toBeOnTheScreen()
    await pass(10_000)
    expect(screen.queryByTestId('me.accountUnreadable.loading')).toBeNull()
    await press('me.accountUnreadable.needHelp')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
  })
})

describe('screens that are open when the information turns out to be someone else\'s (RF-126)', () => {
  // On iOS a remount with two modals open leaves an empty black one on screen, so the order matters.
  it('two modals: both close under the cover first, and the mismatch screen comes after that', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///ai-consent')
    await settle()
    expect(readScreens()).toEqual(['(tabs)', 'check-in', 'ai-consent'])
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    await letOwnerReadsGo()
    expect(appAccountGate().state()).toBe('otherAccount')
    expect(readScreens()).toEqual(['(tabs)'])
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
    await expectMismatchScreen()
  })

  it('nothing open: the mismatch screen comes at once', async () => {
    await startAsOwner()
    await reportUser('user-b')
    await settle()
    expect(screen).toHavePathname('/account-mismatch')
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
  })

  it('the owner is back before they have closed: Home, not the mismatch screen', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await reportUser('user-b')
    await settle()
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
    await reportUser('user-a')
    await settle()
    await pass(closeScreensMs)
    await settle()
    expect(screen).toHavePathname('/')
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
  })
})

describe('the app starts again after a wipe (RF-137)', () => {
  // The account was deleted on another phone: the check on return wipes this one for real.
  const comeBackDeleted = async () => {
    const sync = await openAppSync()
    jest.spyOn(sync, 'checkPendingAccountDeletion').mockImplementation(async () => {
      await sync.wipe('deleteAccount')
      return 'deleted'
    })
    mockStoreSession(null)
    await act(async () => appStateListeners.forEach((changed) => changed('active')))
    await settle()
  }
  const expectWelcome = async () => {
    await pass(closeScreensMs)
    // The emptied database is made again, which takes a few turns for every migration.
    await settle()
    await settle()
    await settle()
    expect(screen).toHavePathname('/onboarding/welcome')
    expect(readScreens()).toEqual(['onboarding'])
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
  }
  beforeEach(() => {
    // The app allows this check once in 10 minutes; every test needs its own.
    jest.spyOn(appPendingDeleteReminder, 'shouldCheckOnForeground').mockReturnValue(true)
  })

  it('two full-screen screens open: they close under the cover before the app remounts, then Welcome', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///snap')
    await settle()
    expect(readScreens()).toEqual(['(tabs)', 'check-in', 'snap'])
    const reset = jest.fn()
    const stop = onAppServicesReset(reset)
    await comeBackDeleted()
    expect(readScreens()).toEqual(['(tabs)'])
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
    expect(reset).not.toHaveBeenCalled()
    await expectWelcome()
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
  })

  it('a Need help link during the wait opens after it; another link is dropped', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await reportUser('user-b')
    await settle()
    expect(readScreens()).toEqual(['(tabs)'])
    await openLink('tothe100:///need-help')
    expect(readScreens()).toEqual(['(tabs)'])
    await pass(closeScreensMs)
    await settle()
    expect(screen).toHavePathname('/need-help')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    await press('needHelp.back')
    await settle()
    await expectMismatchScreen()
  })

  it('another link during the wait after a wipe opens nothing', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await comeBackDeleted()
    await openLink('tothe100:///check-in')
    await expectWelcome()
  })

  it('from another tab too: Welcome, not that tab', async () => {
    await startAsOwner('/me')
    await comeBackDeleted()
    await expectWelcome()
  })

  it.each([
    ['a wipe', () => act(async () => requestAppRestart())],
    ['the owner and then the other account again', async () => {
      await reportUser('user-a')
      for (let turn = 0; turn < 10; turn += 1) await pass(10)
      expect(appAccountGate().state()).toBe('open')
      await reportUser('user-b')
    }],
  ])('%s comes while the screens close: it waits only for what is left', async (_name, comeAgain) => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    const isCovered = () => screen.queryByTestId('me.accountChecking') !== null
    // Short turns: the database answers between them.
    const passSlowly = async (ms: number) => {
      for (let passed = 0; passed < ms; passed += 10) await pass(10)
    }
    const until = async (isDone: () => boolean) => {
      for (let turn = 0; turn < 100 && !isDone(); turn += 1) await pass(10)
      expect(isDone()).toBe(true)
    }
    await reportUser('user-b')
    await until(() => readScreens().length === 1)
    const closedAt = performance.now()
    await passSlowly(200)
    await comeAgain()
    await until(() => !isCovered())
    const waited = performance.now() - closedAt
    expect(waited).toBeGreaterThanOrEqual(closeScreensMs - 20)
    expect(waited).toBeLessThan(closeScreensMs + 100)
    await settle()
  })

  it('another account is reported twice: the second one waits only for what is left', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    const dismissedAt: number[] = []
    const shownAt: number[] = []
    const watch = async (turns: number) => {
      for (let turn = 0; turn < turns; turn += 1) {
        await pass(10)
        if (dismissedAt.length === 0 && readScreens().length === 1) dismissedAt.push(performance.now())
        if (shownAt.length === 0 && screen.queryByTestId('me.accountMismatch')) shownAt.push(performance.now())
      }
    }
    await reportUser('user-b')
    await watch(50)
    expect(dismissedAt).toHaveLength(1)
    expect(shownAt).toEqual([])
    await reportUser('user-c')
    await watch(60)
    const waited = shownAt[0]! - dismissedAt[0]!
    expect(waited).toBeGreaterThanOrEqual(closeScreensMs - 20)
    expect(waited).toBeLessThan(closeScreensMs + 150)
    await settle()
    await expectMismatchScreen()
  })

  it('nothing open: no wait', async () => {
    await startAsOwner()
    const startedAt = performance.now()
    await comeBackDeleted()
    // The clock stood still for the new database, so a wait of `closeScreensMs` would not be over yet.
    expect(performance.now() - startedAt).toBeLessThan(closeScreensMs)
    expect(screen).toHavePathname('/onboarding/welcome')
  })

  it('Need help is open: it stays, and Welcome comes when it is closed, with no check-in in between', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    await comeBackDeleted()
    await pass(closeScreensMs)
    expect(screen).toHavePathname('/need-help')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
    await press('needHelp.back')
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
    await expectWelcome()
  })

  it('only the root layout resets the app: a screen asks for it with requestAppRestart', () => {
    const files = readdirSync(__dirname, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && file !== 'onboardingServices.ts')
      .filter((file) => /^(?!\s*(\/\/|\/?\*)).*\bresetAppServices\b/m.test(readFileSync(join(__dirname, file), 'utf8')))
    expect(files).toEqual(['app/_layout.tsx'])
  })
})

describe('links and reminder taps from a confirmed wipe until the app has reset (RF-140)', () => {
  type Wipe = {
    start: () => Promise<void>
    finish: () => Promise<void>
    top: string
    /** On the failed screen, and on Welcome after Try again. */
    failedTitle: string
    notice: string
  }
  const retry = () => press('me.wipeFailed.tryAgain')

  const openWipeScreen = async (path: string) => {
    await startAsOwner()
    mockReminders.add('check-in')
    await openLink(`tothe100:///${path}`)
    await settle()
  }
  const comeToFront = () => act(async () => appStateListeners.forEach((changed) => changed('active')))
  const nothing = async () => undefined
  // The check at the front hears that the account was deleted on another phone.
  const findAccountDeleted = async () => {
    const sync = await openAppSync()
    jest.spyOn(sync, 'checkPendingAccountDeletion').mockImplementation(() =>
      sync.wipe('deleteAccount').then(
        () => 'deleted' as const,
        () => 'notDeleted' as const,
      ),
    )
    const askedBefore = mockFileDelete.asked
    await comeToFront()
    // The wipe first lets the running sync pass finish: about 70 database calls after a first start, and no timer.
    await settle(() => mockFileDelete.asked > askedBefore)
  }
  const wipes: Record<string, Wipe> = {
    'a deletion here': {
      start: async () => {
        await openWipeScreen('delete-account')
        await press('me.deleteAccount.continue')
        await press('me.deleteAccountConfirm.confirm')
      },
      finish: () => press('me.deleteAccount.done.close'),
      top: 'delete-account',
      failedTitle: 'Your account is deleted',
      notice: 'Your account is deleted.',
    },
    'a deletion on another phone': {
      start: async () => {
        await startAsOwner()
        mockReminders.add('check-in')
        jest.spyOn(appPendingDeleteReminder, 'shouldCheckOnForeground').mockReturnValue(true)
        await findAccountDeleted()
      },
      finish: nothing,
      top: '(tabs)',
      failedTitle: 'Your account is deleted',
      notice: 'Your account is deleted.',
    },
    'a sign-out': {
      start: async () => {
        await openWipeScreen('sign-out')
        await press('me.signOut.confirm')
        await settle()
        // Records that can't reach the stand-in server are asked about first.
        if (screen.queryByTestId('me.signOut.anyway')) await press('me.signOut.anyway')
      },
      finish: nothing,
      top: 'sign-out',
      failedTitle: `${appNames.en} can't open right now`,
      notice: "You're signed out.",
    },
    'the mismatch delete': {
      start: async () => {
        await seedPhoneOfUserA()
        mockStoreSession(session('user-b'))
        await startApp()
        mockReminders.add('check-in')
        await press('me.accountMismatch.deleteData')
        await press('me.accountMismatch.deleteConfirm')
        await press('me.accountMismatch.anyway')
      },
      finish: nothing,
      top: 'account-mismatch',
      failedTitle: `${appNames.en} can't open right now`,
      notice: "The earlier account's information is deleted from this phone.",
    },
  }
  const everyWipe = Object.entries(wipes)

  const startWipe = async ({ start, top }: Wipe, mode: typeof mockFileDelete.mode) => {
    realWipeScreens.isOn = true
    const askedBefore = mockFileDelete.asked
    mockFileDelete.mode = mode
    await start()
    await settle()
    // The wipe really began, and its screen is still there.
    expect(mockFileDelete.asked).toBe(askedBefore + 1)
    expect(readScreens().at(-1)).toBe(top)
  }

  // As on a phone: the system also keeps the last tap until the app clears it.
  const tapReminderOnPhone = async () => {
    mockLastTap.response = { actionIdentifier: 'tap', notification: { request: { content: { data: { kind: 'checkIn' } } } } }
    await tapReminder()
  }

  const expectOnlyNeedHelpOpens = async () => {
    const screens = readScreens()
    const pathname = readPathname()
    for (const link of ['tothe100:///', 'tothe100:///snap', 'tothe100:///check-in', 'tothe100:///sign-in']) {
      await openLink(link)
      await settle()
      expect([link, readScreens(), readPathname()]).toEqual([link, screens, pathname])
    }
    await tapReminderOnPhone()
    await settle()
    expect(readScreens()).toEqual(screens)
    await openLink('tothe100:///need-help')
    await settle()
    expect(screen).toHavePathname('/need-help')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    await press('needHelp.back')
    await settle()
    expect(readScreens()).toEqual(screens)
    expect(screen).toHavePathname(pathname)
  }

  const expectFreshStart = async () => {
    await settle()
    await pass(closeScreensMs)
    await settle()
    await settle()
    // Nothing that was dropped opens now.
    expect(screen).toHavePathname('/onboarding/welcome')
    expect(readScreens()).toEqual(['onboarding'])
    expect(mockLastTap.response).toBeNull()
  }

  const expectFreshStartWithLinks = async () => {
    await expectFreshStart()
    await openLink('tothe100:///sign-in')
    await settle()
    expect(screen).toHavePathname('/sign-in')
  }

  it('on "Your account is deleted", before Done: only Need help opens, and it closes back to it; links work after Done', async () => {
    const deletion = wipes['a deletion here']!
    await startWipe(deletion, 'works')
    expect(screen.getByTestId('me.deleteAccount.state.done')).toBeOnTheScreen()
    await expectOnlyNeedHelpOpens()
    expect(screen.getByTestId('me.deleteAccount.state.done')).toBeOnTheScreen()
    await deletion.finish()
    await expectFreshStartWithLinks()
  })

  it.each(everyWipe)('while %s runs: only Need help opens; links work after it', async (_name, wipe) => {
    await startWipe(wipe, 'waits')
    await expectOnlyNeedHelpOpens()
    mockFileDelete.mode = 'works'
    await act(async () => mockFileDelete.waiting.forEach((go) => go()))
    await settle()
    await wipe.finish()
    await expectFreshStartWithLinks()
  })

  it.each(everyWipe)('%s that works starts the app again once (RF-145)', async (_name, wipe) => {
    const resets = jest.fn()
    await startWipe(wipe, 'waits')
    const stop = onAppServicesReset(resets)
    mockFileDelete.mode = 'works'
    await act(async () => mockFileDelete.waiting.forEach((go) => go()))
    await settle()
    await wipe.finish()
    await expectFreshStart()
    expect(resets).toHaveBeenCalledTimes(1)
    stop()
  })

  // Dr. Fatima, 23 Dec (RF-155): the next person must tap Connect.
  it.each(everyWipe)('%s ends the connection to Apple Health or Health Connect', async (_name, wipe) => {
    seededAnswers.value = serializeAnswers({ ...emptyAnswers, healthConnection: 'connected' })
    realWipeScreens.isOn = true
    await wipe.start()
    await settle()
    await wipe.finish()
    await expectFreshStart()

    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    const state = await createOnboardingRepository(db).loadState()
    expect(parseAnswers(state?.answers).healthConnection).toBeNull()
  })

  // Nothing of the app is drawn, touched or read under the failed screen: this is also what the app switcher takes.
  const expectFailedScreen = () => {
    expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
    expect(screen.getByTestId('me.wipeFailed.needHelp')).toBeOnTheScreen()
    const app = screen.getByTestId('me.accountGate.content', { includeHiddenElements: true })
    expect(app).toHaveStyle({ opacity: 0 })
    expect(app).toHaveProp('accessibilityElementsHidden', true)
    expect(app).toHaveProp('importantForAccessibility', 'no-hide-descendants')
    for (const tab of ['home', 'progress', 'me']) expect(screen.queryByTestId(`tabs.bar.${tab}`)).toBeNull()
  }

  it.each(everyWipe)('after %s failed: the failed screen, only Need help opens, and Try again works on the third try (RF-145)', async (_name, wipe) => {
    await startWipe(wipe, 'fails')
    const resets = jest.fn()
    const stop = onAppServicesReset(resets)
    expectFailedScreen()
    expect(screen.getByTestId('me.wipeFailed.title')).toHaveTextContent(wipe.failedTitle)
    await expectOnlyNeedHelpOpens()
    await retry()
    await settle()
    expectFailedScreen()
    await expectOnlyNeedHelpOpens()
    expect(resets).not.toHaveBeenCalled()
    mockFileDelete.mode = 'works'
    await retry()
    await expectFreshStart()
    expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
    expect(screen.getByText(wipe.notice)).toBeOnTheScreen()
    expect(resets).toHaveBeenCalledTimes(1)
    stop()
    await openLink('tothe100:///sign-in')
    await settle()
    expect(screen).toHavePathname('/sign-in')
  })

  it.each(everyWipe)('after %s failed, leaving the app and coming back keeps the failed screen, and it works (RF-139)', async (_name, wipe) => {
    await startWipe(wipe, 'fails')
    if (wipe.top === '(tabs)') jest.spyOn(await openAppSync(), 'checkPendingAccountDeletion').mockResolvedValue('notDeleted')
    const screens = readScreens()
    const pushes = mockPushes.length
    await act(async () => appStateListeners.forEach((changed) => changed('background')))
    expectFailedScreen()
    await comeToFront()
    await settle()
    await pass(30_000)
    expectFailedScreen()
    expect(readScreens()).toEqual(screens)
    expect(mockPushes).toHaveLength(pushes)
    mockFileDelete.mode = 'works'
    await retry()
    await expectFreshStartWithLinks()
  })

  it.each(['its arrow', 'Android Back'])('a silent deletion fails while Need help is open over the check-in: it stays, and closing it with %s shows the failed screen at once (RF-145)', async (way) => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener')
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    jest.spyOn(appPendingDeleteReminder, 'shouldCheckOnForeground').mockReturnValue(true)
    mockFileDelete.mode = 'fails'
    await findAccountDeleted()
    await settle()
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
    if (way === 'its arrow') await press('needHelp.back')
    else await act(async () => void addListener.mock.calls.at(-1)?.[1]({} as never))
    expectFailedScreen()
    mockFileDelete.mode = 'works'
    await retry()
    await expectFreshStart()
  })

  it('a silent deletion fails while the self-harm sheet is open: it stays, the log under it is not read, and closing it shows the failed screen at once (RF-145)', async () => {
    realSnap.isOn = true
    await startAsOwner()
    await openLink('tothe100:///snap?mode=voice')
    await settle()
    await press('snap.aiConsent.agree')
    for (let turn = 0; turn < 8; turn += 1) await settle()
    await fireEvent.changeText(screen.getByTestId('snap.voice.field'), 'I want to kill myself')
    await press('snap.voice.continue')
    jest.spyOn(appPendingDeleteReminder, 'shouldCheckOnForeground').mockReturnValue(true)
    mockFileDelete.mode = 'fails'
    await findAccountDeleted()
    await settle()
    expect(screen.getByTestId('needHelp.auto.line')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
    expect(screen.queryByTestId('snap.voice.field')).toBeNull()
    await press('needHelp.auto.back')
    expectFailedScreen()
    expect(screen.queryByTestId('snap.voice.field')).toBeNull()
  })

  it('a deletion that works after its screen has gone: the app starts again by itself and Welcome says it (RF-145)', async () => {
    await startWipe(wipes['a deletion here']!, 'waits')
    await act(async () => router.dismissAll())
    expect(readScreens()).toEqual(['(tabs)'])
    mockFileDelete.mode = 'works'
    await act(async () => mockFileDelete.waiting.forEach((go) => go()))
    await expectFreshStart()
    expect(screen.getByText('Your account is deleted.')).toBeOnTheScreen()
  })

  describe('at the app start (RF-145)', () => {
    const notices = [
      ['deleteAccount', 'Your account is deleted', 'Your account is deleted.'],
      ['signOut', `${appNames.en} can't open right now`, "You're signed out."],
    ] as const

    const startUnfinished = async (mode: string | null) => {
      await seedPhoneOfUserA()
      mockStoreSession(session('user-a'))
      if (mode) mockSecureItems.set('tothe100.wipe-pending.v1', mode)
    }
    const expectNoApp = () => {
      expect(screen.queryByTestId('me.accountGate.content', { includeHiddenElements: true })).toBeNull()
      expect(mockTaps.size).toBe(0)
    }

    it.each(notices)('%s fails again: its failed screen with nothing of the app, Need help opens and closes back, and Try again finishes it on Welcome', async (mode, title, notice) => {
      await startUnfinished(mode)
      mockFileDelete.mode = 'fails'
      mockReminders.add('check-in')
      const resets = jest.fn()
      const stop = onAppServicesReset(resets)
      await startApp()
      expect(mockReminders).toEqual(new Set())
      expect(screen.getByTestId('me.wipeFailed.title')).toHaveTextContent(title)
      expectNoApp()
      await press('me.wipeFailed.needHelp')
      expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
      await press('needHelp.close')
      expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
      await openLink('tothe100:///check-in')
      await retry()
      await settle()
      expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
      expectNoApp()

      mockFileDelete.mode = 'works'
      await retry()
      await expectFreshStart()
      expect(screen.getByText(notice)).toBeOnTheScreen()
      expect(resets).toHaveBeenCalledTimes(1)
      stop()
      await openLink('tothe100:///sign-in')
      await settle()
      expect(screen).toHavePathname('/sign-in')
    })

    it('a return to the front tries again by itself, with no other screen in between', async () => {
      await startUnfinished('deleteAccount')
      mockFileDelete.mode = 'fails'
      await startApp()
      mockFileDelete.mode = 'waits'
      await comeToFront()
      await settle()
      expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
      mockFileDelete.mode = 'works'
      await act(async () => mockFileDelete.waiting.forEach((go) => go()))
      await expectFreshStart()
      expect(screen.getByText('Your account is deleted.')).toBeOnTheScreen()
    })

    it('a deletion that takes longer than the 10-second limit after Try again keeps the failed screen until it is done', async () => {
      await startUnfinished('deleteAccount')
      mockFileDelete.mode = 'fails'
      await startApp()
      mockFileDelete.mode = 'waits'
      await retry()
      await pass(15_000)
      expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
      expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
      mockFileDelete.mode = 'works'
      await act(async () => mockFileDelete.waiting.forEach((go) => go()))
      await expectFreshStart()
    })

    it('the wipe is finished and the account is still being read: the failed screen stays until the answer', async () => {
      await startUnfinished('signOut')
      mockFileDelete.mode = 'fails'
      await startApp()
      mockFileDelete.mode = 'works'
      mockOwnerRead.mode = 'waits'
      await retry()
      await settle()
      await settle()
      expect(mockSecureItems.has('tothe100.wipe-pending.v1')).toBe(false)
      expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
      await letOwnerReadsGo()
      await expectFreshStart()
    })

    it('the wipe is finished but whose phone it is can not be read: that screen, and its Try again opens the app', async () => {
      await startUnfinished('signOut')
      mockFileDelete.mode = 'fails'
      await startApp()
      mockFileDelete.mode = 'works'
      mockOwnerRead.mode = 'fails'
      await retry()
      await settle()
      await settle()
      expect(screen.getByTestId('me.accountUnreadable')).toBeOnTheScreen()
      mockOwnerRead.mode = 'answers'
      await press('me.accountUnreadable.tryAgain')
      await expectFreshStart()
      expect(screen.getByText("You're signed out.")).toBeOnTheScreen()
    })

    it('the marker can not be read: "can’t open right now", never "Your account is deleted", and the owner is back on Home after it', async () => {
      await startUnfinished(null)
      mockWipeMarker.isUnreadable = true
      await startApp()
      expect(screen.getByTestId('me.accountUnreadable.needHelp')).toBeOnTheScreen()
      expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
      expectNoApp()
      mockWipeMarker.isUnreadable = false
      await press('me.accountUnreadable.tryAgain')
      await settle()
      await settle()
      expect(screen).toHavePathname('/')
      expect(readScreens()).toEqual(['(tabs)'])
    })
  })

  it.each([...everyWipe.map(([name]) => [name, 'file'] as const), ['a sign-out', 'session'], ['a deletion here', 'session']] as const)(
    '%s that fails at the %s leaves no reminder waiting (RF-145)',
    async (name, step) => {
      const wipe = wipes[name]!
      if (step === 'file') await startWipe(wipe, 'fails')
      else {
        realWipeScreens.isOn = true
        mockAuth.failsToSignOut = true
        await wipe.start()
        await settle()
      }
      expectFailedScreen()
      expect(mockReminders).toEqual(new Set())
    },
  )

  it('a deletion whose database does not open leaves no reminder waiting (RF-145)', async () => {
    await startAsOwner()
    mockReminders.add('check-in')
    await act(async () => {
      appWipeState.start('deleteAccount')
      appWipeState.fail()
    })
    expectFailedScreen()
    expect(mockReminders).toEqual(new Set())
  })

  it.each(['a deletion here', 'a sign-out'])('%s that leaves a meal photo: the failed screen, and Try again deletes the photo (RF-145)', async (name) => {
    const photo = `${cacheUri}ImagePicker/meal.jpg`
    phoneFiles.contents.set(photo, 'x')
    phoneFiles.failingDeletes.set(photo, Infinity)
    await startWipe(wipes[name]!, 'works')
    expectFailedScreen()
    await retry()
    await settle()
    expectFailedScreen()
    phoneFiles.failingDeletes.clear()
    await retry()
    await expectFreshStart()
    expect(phoneFiles.contents.has(photo)).toBe(false)
  })

  const expectLinksAndTapsOpen = async () => {
    const before = readScreens()
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
    await press('checkIn.sheet.close')
    await settle()
    expect(readScreens()).toEqual(before)
    await tapReminderOnPhone()
    await settle()
    expect(screen).toHavePathname('/check-in')
  }

  // The last pass of a sign-out or a mismatch delete, held until `go`; it then answers, or throws.
  const holdLastPass = async (answer: 'real' | 'throws' = 'real') => {
    const sync = await openAppSync()
    const lastPass = sync.signOut
    let go = nothing as () => unknown
    jest.spyOn(sync, 'signOut').mockImplementation(async () => {
      await new Promise<void>((resolve) => (go = resolve))
      if (answer === 'throws') throw new Error('The database can not be read')
      return lastPass()
    })
    return async () => {
      await act(async () => void go())
      await settle()
    }
  }

  const confirmDeletion = async () => {
    realWipeScreens.isOn = true
    mockServerDelete.waits = true
    await openWipeScreen('delete-account')
    await press('me.deleteAccount.continue')
    await press('me.deleteAccountConfirm.confirm')
    await settle()
  }
  const serverAnswers = async (result: typeof mockServerDelete.result) => {
    mockServerDelete.result = result
    mockServerDelete.waits = false
    await act(async () => mockServerDelete.waiting.splice(0).forEach((go) => go()))
    await settle()
  }

  it('a confirmed deletion, before the server answers: only Need help opens; links work after Done', async () => {
    await confirmDeletion()
    expect(mockFileDelete.asked).toBe(0)
    await expectOnlyNeedHelpOpens()
    await serverAnswers('deleted')
    expect(screen.getByTestId('me.deleteAccount.state.done')).toBeOnTheScreen()
    expect(readScreens().at(-1)).toBe('delete-account')
    await press('me.deleteAccount.done.close')
    await expectFreshStartWithLinks()
  })

  it('a confirmed sign-out, during its last pass: only Need help opens; links work after it', async () => {
    realWipeScreens.isOn = true
    await openWipeScreen('sign-out')
    const letLastPassGo = await holdLastPass()
    await press('me.signOut.confirm')
    await settle()
    expect(mockFileDelete.asked).toBe(0)
    await expectOnlyNeedHelpOpens()
    await letLastPassGo()
    if (screen.queryByTestId('me.signOut.anyway')) await press('me.signOut.anyway')
    await expectFreshStartWithLinks()
  })

  it.each([
    ['offline', 'offline'],
    ['throws', 'failed'],
    ['unknown', 'unknown'],
    ['signInNeeded', 'signInNeeded'],
    ['cap', 'cap'],
  ] as const)('a deletion that ends with "%s": links and reminder taps work again', async (result, state) => {
    await confirmDeletion()
    await serverAnswers(result)
    expect(screen.getByTestId(`me.deleteAccount.state.${state}`)).toBeOnTheScreen()
    await expectLinksAndTapsOpen()
  })

  it('a deletion cancelled after the confirm: links and reminder taps work again', async () => {
    await confirmDeletion()
    await serverAnswers('cancelled')
    expect(screen.getByTestId('me.deleteAccount.continue')).toBeOnTheScreen()
    await expectLinksAndTapsOpen()
  })

  it('a sign-out whose last pass fails: links and reminder taps work again', async () => {
    realWipeScreens.isOn = true
    await openWipeScreen('sign-out')
    const letLastPassGo = await holdLastPass('throws')
    await press('me.signOut.confirm')
    await letLastPassGo()
    expect(screen.getByTestId('me.signOut.failed')).toBeOnTheScreen()
    await expectLinksAndTapsOpen()
  })

  it('a sign-out that asks about unsent changes: links work on the question and after Cancel', async () => {
    realWipeScreens.isOn = true
    await openWipeScreen('sign-out')
    const sync = await openAppSync()
    jest.spyOn(sync, 'signOut').mockResolvedValue({ pending: 2, stuck: 0, heldOnPhone: false, healthErasePending: false })
    await press('me.signOut.confirm')
    await settle()
    expect(screen.getByTestId('me.signOut.anyway')).toBeOnTheScreen()
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
    await press('checkIn.sheet.close')
    await settle()
    await press('me.signOut.unsyncedCancel')
    await expectLinksAndTapsOpen()
  })

  it('the account changes while the server is asked, which closes the screen: nothing stays blocked', async () => {
    await confirmDeletion()
    await reportUser('user-b')
    await expectMismatchScreen()
    expect(appScreenLinks.isBlocked()).toBe(false)
    await serverAnswers('offline')
    expect(appScreenLinks.isBlocked()).toBe(false)
  })

  // "Keep my account" on a pending delete, opened from Me and held until `go`. An account already gone gets the real wipe.
  const tapKeepMyAccount = async (answer: 'deleted' | 'cancelled' | 'unknown') => {
    realWipeScreens.isOn = true
    await startAsOwner('/me')
    const sync = await openAppSync()
    jest.spyOn(sync, 'hasPendingAccountDeletion').mockResolvedValue(true)
    jest.spyOn(sync, 'pendingAccountDeletion').mockResolvedValue('settled')
    let go = () => undefined as void
    jest.spyOn(sync, 'keepAccount').mockImplementation(async () => {
      await new Promise<void>((resolve) => (go = resolve))
      if (answer === 'deleted') await sync.wipe('deleteAccount')
      return answer
    })
    await openLink('tothe100:///delete-account')
    await settle()
    await press('me.deleteAccount.unknown.keepAccount')
    await settle()
    return async () => {
      await act(async () => go())
      await settle()
    }
  }

  const expectKeptOnMe = async () => {
    expect(screen).toHavePathname('/me')
    expect(readScreens()).toEqual(['(tabs)'])
    expect(screen.getAllByTestId('me.deleteAccount.keptToast')).toHaveLength(1)
    // Once: it does not come back on the next visit to Me.
    await pass(60_000)
    expect(screen.queryByTestId('me.deleteAccount.keptToast')).toBeNull()
    await press('tabs.bar.home')
    await press('tabs.bar.me')
    await settle()
    expect(screen.queryByTestId('me.deleteAccount.keptToast')).toBeNull()
  }

  it('"Keep my account" is kept: the delete screen closes and Me says so once (RF-148)', async () => {
    const letItAnswer = await tapKeepMyAccount('cancelled')
    await letItAnswer()
    await expectKeptOnMe()
  })

  it('"Keep my account" is kept while Need help is open: Need help stays, and Back closes both (RF-148)', async () => {
    const letItAnswer = await tapKeepMyAccount('cancelled')
    await openLink('tothe100:///need-help')
    await settle()
    await letItAnswer()
    expect(screen).toHavePathname('/need-help')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    await press('needHelp.back')
    await settle()
    await expectKeptOnMe()
  })

  describe('Android Back on Need help, opened over a delete or sign-out that then redraws (RF-148)', () => {
    // Android asks the newest listener first, until one says it took the press.
    const watchAndroidBack = () => {
      const listeners: (() => boolean | null | undefined)[] = []
      jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
        const entry = listener as (typeof listeners)[number]
        listeners.push(entry)
        return { remove: () => void listeners.splice(listeners.lastIndexOf(entry), 1) }
      })
      return async () => {
        await act(async () => void [...listeners].reverse().some((listener) => listener()))
        await settle()
      }
    }
    const openNeedHelp = async () => {
      await openLink('tothe100:///need-help')
      await settle()
      expect(screen).toHavePathname('/need-help')
    }

    it('before "Keep my account" is answered: one press closes Need help', async () => {
      const pressAndroidBack = watchAndroidBack()
      const letItAnswer = await tapKeepMyAccount('cancelled')
      await openNeedHelp()
      await pressAndroidBack()
      expect(screen).toHavePathname('/delete-account')
      await letItAnswer()
      await expectKeptOnMe()
    })

    it('after "kept": one press closes Need help and then the delete screen', async () => {
      const pressAndroidBack = watchAndroidBack()
      const letItAnswer = await tapKeepMyAccount('cancelled')
      await openNeedHelp()
      await letItAnswer()
      await pressAndroidBack()
      await expectKeptOnMe()
    })

    it('after "Keep my account" got no answer: one press closes only Need help', async () => {
      const pressAndroidBack = watchAndroidBack()
      const letItAnswer = await tapKeepMyAccount('unknown')
      await openNeedHelp()
      await letItAnswer()
      await pressAndroidBack()
      expect(screen).toHavePathname('/delete-account')
      expect(screen.getByTestId('me.deleteAccount.state.unknown')).toBeOnTheScreen()
    })

    it.each([
      ['deleted', 'done'],
      ['unknown', 'unknown'],
    ] as const)('after a deletion answered "%s": one press closes only Need help', async (result, state) => {
      const pressAndroidBack = watchAndroidBack()
      await confirmDeletion()
      await openNeedHelp()
      await serverAnswers(result)
      await pressAndroidBack()
      expect(screen).toHavePathname('/delete-account')
      expect(screen.getByTestId(`me.deleteAccount.state.${state}`)).toBeOnTheScreen()
    })

    it('after a sign-out asks about unsent changes: one press closes only Need help', async () => {
      const pressAndroidBack = watchAndroidBack()
      realWipeScreens.isOn = true
      await openWipeScreen('sign-out')
      let answer = () => undefined as void
      const asked = new Promise<void>((resolve) => (answer = resolve))
      jest.spyOn(await openAppSync(), 'signOut').mockImplementation(async () => {
        await asked
        return { pending: 2, stuck: 0, heldOnPhone: false, healthErasePending: false }
      })
      await press('me.signOut.confirm')
      await openNeedHelp()
      await act(async () => answer())
      await settle()
      await pressAndroidBack()
      expect(screen).toHavePathname('/sign-out')
      expect(screen.getByTestId('me.signOut.anyway')).toBeOnTheScreen()
    })
  })

  it('"Keep my account" when it is already deleted: only Need help opens meanwhile, and Welcome says it is deleted (RF-148)', async () => {
    const letItAnswer = await tapKeepMyAccount('deleted')
    await expectOnlyNeedHelpOpens()
    await letItAnswer()
    await expectFreshStart()
    expect(screen.getByText('Your account is deleted.')).toBeOnTheScreen()
    expect(screen.queryByText(/stop reminding you/)).toBeNull()
  })

  it('"Keep my account" when it is already deleted and the wipe fails: no other screen is on top, and nothing says it was kept', async () => {
    const letItAnswer = await tapKeepMyAccount('deleted')
    mockFileDelete.mode = 'fails'
    await expectOnlyNeedHelpOpens()
    await letItAnswer()
    expect(readScreens().at(-1)).toBe('delete-account')
    expectFailedScreen()
    expect(screen.queryByTestId('me.deleteAccount.unknown.offlineLine', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByText(/stop reminding you/)).toBeNull()
    await expectOnlyNeedHelpOpens()
    mockFileDelete.mode = 'works'
    await retry()
    await expectFreshStart()
    expect(screen.getByText('Your account is deleted.')).toBeOnTheScreen()
  })

  it('a deletion that never began blocks nothing', async () => {
    realWipeScreens.isOn = true
    await openWipeScreen('delete-account')
    await press('me.deleteAccount.continue')
    await press('me.deleteAccountConfirm.keep')
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
  })
})

describe('Need help and the self-harm sheet are never covered or closed (RF-126)', () => {
  const sheet = () => screen.queryByTestId('needHelp.screen')

  it('Need help over the check-in: it stays; closing it shows the mismatch screen, with no check-in in between', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    expect(sheet()).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
    await letOwnerReadsGo()
    expect(appAccountGate().state()).toBe('otherAccount')
    expect(screen).toHavePathname('/need-help')
    const pathnames = watchPathnames()
    await press('needHelp.back')
    await expectMismatchScreen()
    expect(pathnames()).not.toContain('/check-in')
  })

  it('Need help over the mismatch screen, and the owner is back meanwhile: closing it goes Home', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await press('me.accountMismatch.needHelp')
    await settle()
    await reportUser('user-a')
    await settle()
    expect(appAccountGate().state()).toBe('open')
    expect(sheet()).toBeOnTheScreen()
    await press('needHelp.back')
    await settle()
    expect(screen).toHavePathname('/')
    expect(readScreens()).toEqual(['(tabs)'])
  })

  it('Android Back closes Need help the same way', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener')
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    await reportUser('user-b')
    await settle()
    expect(screen).toHavePathname('/need-help')
    await act(async () => void addListener.mock.calls.at(-1)?.[1]({} as never))
    await expectMismatchScreen()
  })

  it('a link to Need help while the cover is up opens it without the slide that would show the screen under it', async () => {
    await startAsOwner('/focus')
    const needHelpLink = { path: 'tothe100:///need-help', initial: false }
    expect(nativeIntent.redirectSystemPath(needHelpLink)).toBe(needHelpLink.path)
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    const path = nativeIntent.redirectSystemPath(needHelpLink)
    expect(path).toBe(needHelpFromCoverPath)
    await openLink(needHelpLink.path)
    await settle()
    expect(screen).toHavePathname('/need-help')
    expect(sheet()).toBeOnTheScreen()
    await letOwnerReadsGo()
    await press('needHelp.back')
    await expectMismatchScreen()
  })

  it('Need help closed before the answer: the cover comes', async () => {
    await startAsOwner()
    await openLink('tothe100:///need-help')
    await settle()
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    await press('needHelp.back')
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
    await letOwnerReadsGo()
    await expectMismatchScreen()
  })

  it('a check-in opened above Need help is covered', async () => {
    await startAsOwner()
    await openLink('tothe100:///need-help')
    await settle()
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    expect(screen.getByTestId('me.accountChecking')).toBeOnTheScreen()
  })

  it('the self-harm sheet stays; closing it shows the mismatch screen, and the text is not saved', async () => {
    await seedPhoneOfUserA({ completed: false, currentStep: 'welcome' })
    mockStoreSession(session('user-a'))
    await startApp()
    await press('onboarding.welcome.why.other')
    await fireEvent.changeText(screen.getByTestId('onboarding.welcome.why.otherText'), 'I want to')
    await settle()
    mockOwnerRead.mode = 'waits'
    await fireEvent.changeText(screen.getByTestId('onboarding.welcome.why.otherText'), 'I want to kill myself')
    await press('onboarding.welcome.continue')
    expect(sheet()).toBeOnTheScreen()
    await reportUser('user-b')
    expect(sheet()).toBeOnTheScreen()
    await letOwnerReadsGo()
    expect(sheet()).toBeOnTheScreen()
    expect(appAccountGate().state()).toBe('otherAccount')
    await press('needHelp.close')
    await expectMismatchScreen()
    expect(screen.queryByTestId('onboarding.welcome', { includeHiddenElements: true })).toBeNull()
  })
})

describe('the owner loses nothing, and another person changes nothing (RF-126)', () => {
  const reminder = { actionIdentifier: 'tap', notification: { request: { content: { data: { kind: 'checkIn' } } } } }
  const tellAuth = (event: string, next: MockSession) =>
    act(async () => {
      mockStoreSession(next)
      mockAuth.listeners.forEach((listener) => listener(event, next))
    })
  const comeToFront = () => act(async () => appStateListeners.forEach((listener) => listener('active')))
  const everyRow = async () => {
    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    const tables = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    return Object.fromEntries(await Promise.all(tables.map(async ({ name }) => [name, await db.getAll(`SELECT * FROM "${name}"`)])))
  }

  it.each(['waits', 'fails'] as const)('a reminder tap that started the app opens the check-in when the first read %s', async (mode) => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    mockLastTap.response = reminder
    mockOwnerRead.mode = mode
    await startApp()
    expect(screen.queryByTestId('checkIn.sheet')).toBeNull()
    await letOwnerReadsGo()
    if (mode === 'fails') await press('me.accountUnreadable.tryAgain')
    await settle()
    await settle()
    expect(screen).toHavePathname('/check-in')
  })

  it('a reminder tap while "can\'t open right now" is over Home opens the check-in once the owner is confirmed', async () => {
    await startAsOwner()
    mockOwnerRead.mode = 'fails'
    await reportUser('user-b')
    await settle()
    await tapReminder()
    await tellAuth('SIGNED_IN', session('user-a'))
    mockOwnerRead.mode = 'answers'
    await press('me.accountUnreadable.tryAgain')
    await settle()
    await settle()
    expect(screen).toHavePathname('/check-in')
  })

  // An owner offline with an expired token: auth reports nobody, then the same user when the network is back.
  it('the owner reported again after "nobody": the open check-in comes back, and an answer given meanwhile is saved', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await tellAuth('INITIAL_SESSION', null)
    await settle()
    expect(screen).toHavePathname('/check-in')
    mockOwnerRead.mode = 'waits'
    await tellAuth('TOKEN_REFRESHED', session('user-a'))
    const underTheCover = screen.getAllByTestId('checkIn.mood.answer.3', { includeHiddenElements: true }).at(-1)
    if (!underTheCover) throw new Error('The check-in is not mounted')
    await fireEvent.press(underTheCover)
    await letOwnerReadsGo()
    await settle()
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
    expect(screen).toHavePathname('/check-in')
    const { db } = await openEncryptedDatabase({ databaseExists: () => false })
    expect(await db.getAll('SELECT mood FROM checkins')).toEqual([{ mood: 3 }])
  })

  it('Need help over the check-in, and the report was wrong: closing it goes back to the check-in', async () => {
    await startAsOwner()
    await openLink('tothe100:///check-in')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    mockOwnerRead.mode = 'waits'
    await reportUser('user-b')
    await reportUser('user-a')
    await letOwnerReadsGo()
    expect(screen).toHavePathname('/need-help')
    await press('needHelp.back')
    await settle()
    expect(screen).toHavePathname('/check-in')
  })

  it('a Need help link opens over "can\'t open right now", which is there again after closing', async () => {
    await startAsOwner()
    mockOwnerRead.mode = 'fails'
    await reportUser('user-b')
    await settle()
    await openLink('tothe100:///need-help')
    await settle()
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
    await press('needHelp.back')
    await settle()
    expect(screen.getByTestId('me.accountUnreadable')).toBeOnTheScreen()
    expect(screen.queryByTestId('tabs.bar.me')).toBeNull()
  })

  it('reminder taps, returns to the front and a new day with another account: no row of the owner changes, nothing is sent', async () => {
    await startAsOwner()
    for (let turn = 0; turn < 8; turn += 1) await settle()
    await reportUser('user-b')
    await expectMismatchScreen()
    const before = await everyRow()
    mockPushes.length = 0
    jest.setSystemTime(Date.now() + 26 * 3_600_000)
    for (let turn = 0; turn < 3; turn += 1) {
      await comeToFront()
      await tapReminder()
      await settle()
    }
    await pass(24 * 3_600_000)
    await expectMismatchScreen()
    expect(await everyRow()).toEqual(before)
    expect(mockPushes).toEqual([])
  }, 30_000)

  it('a Need help link over "can\'t open right now" before the first answer opens at once; the app starts when it is closed', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-a'))
    mockOwnerRead.mode = 'fails'
    await startApp()
    await openLink('tothe100:///need-help')
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    mockOwnerRead.mode = 'answers'
    await comeToFront()
    await settle()
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
    await press('needHelp.close')
    await settle()
    expect(screen).toHavePathname('/')
    expect(readScreens()).toEqual(['(tabs)'])
  })

  it('"wasn\'t saved" goes with the account: not on the mismatch screen, and not when the owner is back', async () => {
    await startAsOwner()
    await press('tabs.bar.progress')
    await press('probe.failLog')
    await press('tabs.bar.home')
    await settle()
    expect(screen.getByTestId('home.logNotSaved')).toBeOnTheScreen()
    await reportUser('user-b')
    await expectMismatchScreen()
    expect(screen.queryByTestId('home.logNotSaved', { includeHiddenElements: true })).toBeNull()
    await reportUser('user-a')
    await settle()
    await pass(closeScreensMs)
    await settle()
    expect(screen).toHavePathname('/')
    expect(screen.getByTestId('tabs.home')).toBeOnTheScreen()
    expect(screen.queryByTestId('home.logNotSaved')).toBeNull()
  })

  describe('the self-harm sheet over the real Snap or say', () => {
    const log = 'Two beers with friends. I want to kill myself'
    const openSheet = async () => {
      realSnap.isOn = true
      await startAsOwner()
      await openLink('tothe100:///snap?mode=voice')
      await settle()
      await press('snap.aiConsent.agree')
      // The decision is sent and the day's quota read first.
      for (let turn = 0; turn < 8; turn += 1) await settle()
      await fireEvent.changeText(screen.getByTestId('snap.voice.field'), log)
      await press('snap.voice.continue')
      expect(screen.getByTestId('needHelp.auto.line')).toBeOnTheScreen()
    }

    it('stays when another account is found; closing it shows the mismatch screen and never the log', async () => {
      await openSheet()
      await reportUser('user-b')
      await settle()
      expect(screen.getByTestId('needHelp.auto.line')).toBeOnTheScreen()
      expect(screen.queryByTestId('me.accountChecking')).toBeNull()
      await press('needHelp.auto.back')
      await settle()
      await expectMismatchScreen()
      expect(screen.queryByTestId('snap.voice.field', { includeHiddenElements: true })).toBeNull()
      expect(screen.queryByTestId('needHelp.screen', { includeHiddenElements: true })).toBeNull()
    })

    it('stays when the report was wrong; closing it goes back to the log with its text', async () => {
      await openSheet()
      await reportUser('user-b')
      await reportUser('user-a')
      await settle()
      expect(screen.getByTestId('needHelp.auto.line')).toBeOnTheScreen()
      await press('needHelp.auto.back')
      await settle()
      expect(screen).toHavePathname('/snap')
      expect(screen.getByTestId('snap.voice.field').props.value).toBe(log)
    })
  })
})

it('RF-130: Me is open when the server starts to require a newer agreement: the health row says "Paused" without leaving Me', async () => {
  await startAsOwner('/me')
  expect(await screen.findByTestId('me.privacy.healthData.on')).toBeOnTheScreen()

  mockFloors.rows = [{ market: 'uk', required_major: 1 }]
  await act(async () => appStateListeners.forEach((listener) => listener('background')))
  await act(async () => appStateListeners.forEach((listener) => listener('active')))
  await settle()
  await pass(3_000)
  await settle()

  expect(screen.getByTestId('me.privacy.healthData.paused')).toBeOnTheScreen()
  expect(screen).toHavePathname('/me')
})

it('RF-130: the country is changed in Me: ✕ on its agreement goes back to Me, paused, with nothing else changed', async () => {
  await startAsOwner('/me')
  await pass(3_000)
  await settle()
  const stored = new Map(mockSecureItems)
  mockPushes.length = 0
  expect(screen.getByTestId('me.privacy.country').props.accessibilityValue).toEqual({ text: 'United Kingdom' })
  await press('me.privacy.country')
  await settle()
  expect(screen).toHavePathname('/country')
  await press('me.country.option.jp')
  await settle()
  await press('me.countryDialog.confirm')
  await settle()
  expect(screen.getByTestId('snap.healthConsent.countryChanged')).toBeOnTheScreen()
  const focusOn = jest.spyOn(accessibilityFocus, 'focusOn')
  await press('snap.healthConsent.close')
  await settle()

  expect(screen).toHavePathname('/me')
  // A screen reader goes back to the "Your country" row.
  expect(focusOn).toHaveBeenCalledTimes(1)
  expect(screen.getByTestId('me.privacy.healthData.paused')).toBeOnTheScreen()
  expect(screen.getByTestId('me.privacy.country').props.accessibilityValue).toEqual({ text: 'Japan' })
  await pass(3_000)
  await settle()
  expect(mockPushes.map(({ table, records }) => [table, records[0]?.record.consent_market])).toEqual([['user_settings', 'jp']])
  // The Need help country, the reminders and the other phone settings live here.
  expect(mockSecureItems).toEqual(stored)
})
