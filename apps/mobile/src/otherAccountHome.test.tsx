// First: expo-router's testing library replaces expo-linking with a stub without events, unless it is loaded already.
import 'expo-linking'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { router } from 'expo-router'
import { AppState, type AppStateStatus } from 'react-native'
import type { Database as MockSqlFile } from 'sql.js'
import type * as MockTimers from 'timers'
import {
  bindAccount,
  createOnboardingRepository,
  deleteEncryptedDatabase,
  openEncryptedDatabase,
} from '@tothe100/platform-storage'
import RootLayout from './app/_layout'
import TabLayout from './app/(tabs)/_layout'
import HomeRoute from './app/(tabs)/index'
import MeRoute from './app/(tabs)/me'
import AccountMismatchRoute from './app/account-mismatch'
import CheckInRoute from './app/check-in'
import OnboardingLayout from './app/onboarding/_layout'
import SaveRoute from './app/onboarding/save'
import SignInRoute from './app/sign-in'
import { healthConsentPurpose } from './consts'
import { forgetAccountGate, openAppSync, resetAppServices } from './onboardingServices'

// F10 follow-up from the RF-113 note (#462), RF-125: a phone whose database belongs to another account than the one
// signed in never syncs, so its first pull never finishes and Home would wait for it for ever. The person must be on
// "This phone has information from another account", never left on Home.
//
// The real root layout, providers, tabs, routes, services, sync and account binding run here. Only the native edges are
// stand-ins: SQLite (sql.js), secure storage, the Supabase client and the notification taps.

type MockSession = { access_token: string; user: { id: string; app_metadata: { provider: string } } } | null
type MockAuthListener = (event: string, session: MockSession) => void

const mockSecureItems = new Map<string, string>()
const mockAuth = { session: null as MockSession, nextUser: 'user-b', keepsSession: false, listeners: new Set<MockAuthListener>() }
const mockStoreSession = (session: MockSession) => {
  mockAuth.session = session
  mockSecureItems.delete('tothe100.auth.count')
  if (!session) return
  mockSecureItems.set('tothe100.auth.0', JSON.stringify(session))
  mockSecureItems.set('tothe100.auth.count', '1')
}
const mockLinks = new Set<(event: { url: string }) => void>()
const mockTaps = new Set<(response: unknown) => void>()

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
  getItemAsync: async (key: string) => mockSecureItems.get(key) ?? null,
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
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: async () => ({ isConnected: true, isInternetReachable: true }),
}))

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
      const select = async (sql: string, params: readonly unknown[] = []) => {
        await later()
        if (sql.includes('cipher_version')) return [{ cipher_version: 'test' }]
        const statement = database.prepare(sql, params as never)
        const rows: unknown[] = []
        while (statement.step()) rows.push(statement.getAsObject())
        statement.free()
        return rows
      }
      return {
        execAsync: async (sql: string) => {
          await later()
          database.exec(sql)
        },
        runAsync: async (sql: string, params: readonly unknown[] = []) => {
          await later()
          database.run(sql, params as never)
        },
        getAllAsync: select,
        getFirstAsync: async (sql: string, params?: readonly unknown[]) => (await select(sql, params))[0] ?? null,
        closeAsync: async () => undefined,
      }
    },
    deleteDatabaseAsync: async (name: string) => void files.delete(name),
  }
})

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'tap',
  scheduleNotificationAsync: async () => 'id',
  cancelScheduledNotificationAsync: async () => undefined,
  cancelAllScheduledNotificationsAsync: async () => undefined,
  setNotificationChannelAsync: async () => null,
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => undefined,
  addNotificationResponseReceivedListener: (listener: (response: unknown) => void) => {
    mockTaps.add(listener)
    return { remove: () => mockTaps.delete(listener) }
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
          if (!mockAuth.keepsSession) signIn(null, 'SIGNED_OUT')
          return { error: null }
        },
        startAutoRefresh: async () => undefined,
        stopAutoRefresh: async () => undefined,
      },
      rpc: (_name: string, args: { p_cursor?: unknown }) => ({
        setHeader: async () => ({
          data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false },
          error: null,
          status: 200,
        }),
      }),
    }),
  }
})

const session = (id: string): MockSession => ({ access_token: `token-${id}`, user: { id, app_metadata: { provider: 'email' } } })

let appStateListeners: ((state: AppStateStatus) => void)[] = []

// A phone whose information belongs to user-a, with onboarding finished or waiting on its last step.
const seedPhoneOfUserA = async ({ completed = true } = {}) => {
  const { db } = await openEncryptedDatabase()
  await bindAccount(db, 'user-a', 'email')
  const onboarding = createOnboardingRepository(db)
  const at = new Date().toISOString()
  await onboarding.recordConsent({ id: '00000000-0000-4000-8000-000000000001', purpose: healthConsentPurpose, version: 'test', granted: true, recordedAt: at })
  await onboarding.saveState({ currentStep: 'save', answers: '{}', completedAt: completed ? at : null, updatedAt: at })
}

// The root layout names these screens; none is opened here.
const unopenedRoutes = [
  'snap', 'need-help', 'ai-consent', 'health-consent', 'sign-out', 'weekly-review', 'focus-picker', 'focus', 'area/[pillar]/index',
  'area/[pillar]/why', 'how-score-works', 'why-score-moved', 'delete-health', 'delete-account', 'quit-plan/index', 'quit-plan/date',
  'health-numbers/add',
]

const routes = {
  ...Object.fromEntries(unopenedRoutes.map((route) => [route, () => null])),
  _layout: RootLayout,
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': HomeRoute,
  '(tabs)/progress': () => null,
  '(tabs)/family': () => null,
  '(tabs)/me': MeRoute,
  'account-mismatch': AccountMismatchRoute,
  'check-in': CheckInRoute,
  'sign-in': SignInRoute,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/save': SaveRoute,
}

// `renderRouter` turns on fake timers, so time moves only here: 60 real turns of the event loop for the database calls,
// with 10 ms on the clock at each. That is 0.6 s, less than the 2 s a saved record waits for its pass, so a later pass
// can't hide a screen the person was left on.
const settle = async () => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  for (let turn = 0; turn < 60; turn += 1) {
    await act(async () => {
      jest.advanceTimersByTime(10)
      await new Promise<void>((resolve) => nextTurn(resolve))
    })
  }
}

let readScreens: () => string[] = () => []

const startApp = async (initialUrl = '/') => {
  const view = await renderRouter(routes, { initialUrl })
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

const signInByEmail = async (form: string) => {
  await fireEvent.changeText(await screen.findByTestId(`${form}.address`), 'someone@example.com')
  await press(`${form}.sendCode`)
  await fireEvent.changeText(await screen.findByTestId(`${form}.code`), '123456')
  await press(`${form}.verify`)
}

const expectMismatchScreen = async () => {
  await settle()
  expect(await (await openAppSync()).accountBinding()).toBe('otherAccount')
  expect(screen).toHavePathname('/account-mismatch')
  expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeOnTheScreen()
  // One mismatch screen, on top: none stays under it to come back after the earlier account signs in.
  expect(readScreens().filter((name) => name === 'account-mismatch')).toHaveLength(1)
}

beforeEach(async () => {
  mockSecureItems.clear()
  mockTaps.clear()
  mockLinks.clear()
  mockAuth.session = null
  mockAuth.nextUser = 'user-b'
  mockAuth.keepsSession = false
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.push(changed)
    return { remove: () => void (appStateListeners = appStateListeners.filter((other) => other !== changed)) }
  })
  await deleteEncryptedDatabase()
  forgetAccountGate()
  resetAppServices()
  mockAuth.listeners.clear()
})

afterEach(() => jest.restoreAllMocks())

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

  it('a link to the check-in over the mismatch screen: closing it returns to it', async () => {
    await seedPhoneOfUserA()
    mockStoreSession(session('user-b'))
    await startApp()
    await openLink('tothe100:///check-in')
    await settle()
    expect(screen).toHavePathname('/check-in')
    await act(async () => router.back())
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
