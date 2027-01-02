import type * as NodeFs from 'node:fs'
import type * as NodePath from 'node:path'
import type { ReactElement } from 'react'
import type * as ReactNative from 'react-native'
import type * as Storage from '@tothe100/platform-storage'
import type { Database as MockSqlFile } from 'sql.js'
import type * as MockTimers from 'timers'
import type * as AiConsentServices from './aiConsentServices'
import type * as Extras from './extras'
import type { EmailSignIn } from './hooks'
import type * as AppI18n from './i18n'
import type * as Services from './onboardingServices'
import type * as DeleteAccountFlow from './deleteAccountFlow'
import type * as ExportServices from './exportServices'
import type * as PrivacyServices from './privacyDeletionServices'
import type * as ScreenLinks from './screenLinks'
import { carriedHealthEraseKey } from './sync/carriedHealthErase'
import type * as SignOutFlow from './signOutFlow'
import type * as Sync from './sync'
import type * as WipeState from './wipeState'

// RF-126 and RF-128 with the app's real services, sync, storage, export and Supabase client. Stand-ins only at the
// edges: SQLite (sql.js), secure storage, files, the share sheet, Apple Health and the network (`fetch`).
//
// `coldStart` loads the modules again, so nothing in memory survives, as when the phone closed the app.

// The library is loaded inside a test, where it can't add its own clean-up hooks.
process.env.RNTL_SKIP_AUTO_CLEANUP = 'true'

type MockHold = { matches: (what: string) => boolean; released: Promise<void>; wasReached: boolean }

const mockSecureItems = new Map<string, string>()
const mockSqlFiles = new Map<string, MockSqlFile>()
const mockFiles = new Map<string, string>()
// Files that can't be deleted.
const mockStuckFiles = new Set<string>()
const mockShare = jest.fn<Promise<void>, [string]>(async () => undefined)
const mockCloseShare = jest.fn()
const mockReadSteps = jest.fn<Promise<{ date: string; steps: number | null }[]>, []>()
const mockEvents: string[] = []
const mockKeychain = { fails: false, hidesWipeMarker: false, hidesDatabaseKey: false, isKeystoreFaulty: false }
// What expo-secure-store was asked for in a Keystore fault, except the test value.
const mockTouchedInFault: string[] = []
// Each cold start loads expo-secure-store again. An app the test has closed may still finish a read; only the newest
// app is in the fault, so that read neither counts nor deletes anything.
let mockNewestApp = 0
const mockTouch = (what: string, key: string) => {
  if (!key.includes('keystore-test')) mockTouchedInFault.push(`${what} ${key}`)
}
const mockBuild = { hasBackend: true }
// `schemaError`: SQLite's text when the schema is read, until the file is deleted (MOB-006).
const mockDatabaseOpen: { fails: boolean; schemaError: string | null } = { fails: false, schemaError: null }
const mockPhone = { isOnline: true }
type MockNetworkListener = (state: { isConnected: boolean; isInternetReachable: boolean }) => void
const mockNetworkListeners = new Set<MockNetworkListener>()
let mockSqlHold: MockHold | null = null
// Holds a read of secure storage before it looks.
let mockKeychainHold: MockHold | null = null
// The step of a wipe that fails, once (RF-139). Every step a wipe runs is noted in `mockSteps`.
let mockFailingStep: string | null = null
const mockSteps: string[] = []
const mockStep = (step: string) => {
  mockSteps.push(step)
  if (step !== mockFailingStep) return
  mockFailingStep = null
  throw new Error(`Failed: ${step}`)
}
type MockDeletionScreen = { signIn: { emailSignIn: EmailSignIn } | null; wipePhone: () => Promise<void> }
let mockAccountDeletionScreen: MockDeletionScreen | null = null
let mockSignOutScreen: { openSync: () => Promise<SignOutFlow.SignOutSync> } | null = null

const mockWaitFor = async (hold: MockHold | null, what: string) => {
  if (!hold?.matches(what)) return
  hold.wasReached = true
  await hold.released
}

jest.mock('expo-secure-store', () => {
  mockNewestApp += 1
  const thisApp = mockNewestApp
  const isInFault = () => mockKeychain.isKeystoreFaulty && thisApp === mockNewestApp
  return {
    getItem: (key: string) => mockSecureItems.get(key) ?? null,
    getItemAsync: async (key: string) => {
      if (mockKeychainHold) await mockWaitFor(mockKeychainHold, key)
      if (isInFault()) mockTouch('read', key)
      // As on Android: the item is deleted, and the answer is that there is none.
      if (isInFault()) mockSecureItems.delete(key)
      if (key.startsWith('tothe100.auth')) {
        mockEvents.push('session read')
        if (mockKeychain.fails) throw new Error('keychain')
      }
      if (mockKeychain.hidesWipeMarker && key === 'tothe100.wipe-pending.v1') throw new Error('keychain')
      if (mockKeychain.hidesDatabaseKey && key === 'tothe100.database-key.v1') throw new Error('keychain')
      return mockSecureItems.get(key) ?? null
    },
    setItemAsync: async (key: string, value: string) => {
      if (isInFault()) mockTouch('write', key)
      if (key.startsWith('tothe100.auth')) mockEvents.push('session changed')
      if (key === 'tothe100.wipe-pending.v1') mockStep('write the marker')
      if (key === 'tothe100.carried-health-erase.v1') mockStep('write the note')
      mockSecureItems.set(key, value)
    },
    deleteItemAsync: async (key: string) => {
      if (isInFault()) mockTouch('delete', key)
      if (key.startsWith('tothe100.auth')) mockEvents.push('session changed')
      mockStep(`remove ${key}`)
      mockSecureItems.delete(key)
    },
  }
})

jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual('node:crypto')
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digest: async (_algorithm: string, data: Uint8Array) => new Uint8Array(crypto.createHash('sha256').update(data).digest()).buffer,
    randomUUID: () => crypto.randomUUID(),
    getRandomBytes: (count: number) => new Uint8Array(crypto.randomBytes(count)),
    getRandomBytesAsync: async (count: number) => new Uint8Array(crypto.randomBytes(count)),
  }
})

jest.mock('expo-network', () => ({
  addNetworkStateListener: (listener: MockNetworkListener) => {
    mockNetworkListeners.add(listener)
    return { remove: () => mockNetworkListeners.delete(listener) }
  },
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: async () => ({ isConnected: mockPhone.isOnline, isInternetReachable: mockPhone.isOnline }),
}))

jest.mock('expo-sqlite/kv-store', () => ({ SQLiteStorage: class {} }))

jest.mock('expo-sqlite', () => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  const before = async (sql: string) => {
    await new Promise<void>((resolve) => nextTurn(resolve))
    await mockWaitFor(mockSqlHold, sql)
  }
  // As on a phone: a closed connection refuses every call, a second close included, and an open file can't be deleted.
  const openConnections = new Map<string, number>()
  const countOpen = (name: string, change: number) => openConnections.set(name, (openConnections.get(name) ?? 0) + change)
  return {
    defaultDatabaseDirectory: '/documents/SQLite',
    openDatabaseAsync: async (name: string) => {
      mockEvents.push('database opened')
      const sqlJs = await jest.requireActual('sql.js')()
      const database: MockSqlFile = mockSqlFiles.get(name) ?? new sqlJs.Database()
      mockSqlFiles.set(name, database)
      countOpen(name, 1)
      let isClosed = false
      let isTheApps = false
      const use = async (sql: string) => {
        await before(sql)
        if (isClosed) throw new Error('Access to closed resource')
        isTheApps = true
      }
      const select = async (sql: string, params: readonly unknown[] = []) => {
        await use(sql)
        if (sql.includes('cipher_version') && mockDatabaseOpen.fails) throw new Error('The database can not be opened')
        if (sql.includes('cipher_version')) return [{ cipher_version: 'test' }]
        if (sql.includes('AS tables FROM sqlite_master') && mockDatabaseOpen.schemaError) {
          throw new Error(`Calling the 'prepareAsync' function has failed\n→ Caused by: ${mockDatabaseOpen.schemaError}`)
        }
        const statement = database.prepare(sql, params as never)
        const rows: unknown[] = []
        while (statement.step()) rows.push(statement.getAsObject())
        statement.free()
        return rows
      }
      return {
        execAsync: async (sql: string) => {
          await use(sql)
          database.exec(sql)
        },
        runAsync: async (sql: string, params: readonly unknown[] = []) => {
          await use(sql)
          database.run(sql, params as never)
        },
        getAllAsync: select,
        getFirstAsync: async (sql: string, params?: readonly unknown[]) => (await select(sql, params))[0] ?? null,
        closeAsync: async () => {
          if (isClosed) throw new Error("Calling the 'closeAsync' function has failed")
          mockStep(isTheApps ? 'close the app’s connection' : 'close the handle')
          isClosed = true
          countOpen(name, -1)
        },
      }
    },
    deleteDatabaseAsync: async (name: string) => {
      if ((openConnections.get(name) ?? 0) > 0) throw new Error(`Unable to delete database '${name}' that is currently open`)
      await mockWaitFor(mockSqlHold, 'delete the file')
      mockStep('delete the file')
      mockSqlFiles.delete(name)
      mockDatabaseOpen.schemaError = null
    },
  }
})

jest.mock('expo-file-system', () => {
  class File {
    uri: string
    constructor(folder: { uri: string } | string, name?: string) {
      const uri = typeof folder === 'string' ? folder : folder.uri
      this.uri = name === undefined ? uri : `${uri}/${name}`
    }
    get exists() {
      const database = this.uri.replace('file:///documents/SQLite/', '')
      return mockFiles.has(this.uri) || mockSqlFiles.has(database)
    }
    create() {
      mockFiles.set(this.uri, '')
    }
    writeSync(contents: string) {
      mockFiles.set(this.uri, contents)
    }
    delete() {
      if (mockStuckFiles.has(this.uri)) throw new Error('The file can’t be deleted')
      mockFiles.delete(this.uri)
    }
  }
  class Directory {
    uri: string
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}${name}`
    }
    get exists() {
      return true
    }
    create() {}
    delete() {
      this.list().forEach((file) => file.delete())
    }
    list() {
      return [...mockFiles.keys()].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => new File(uri))
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/' }, document: { uri: 'file:///documents' } } }
})

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'tap',
  cancelAllScheduledNotificationsAsync: async () => mockStep('cancel the reminders'),
}))

jest.mock('./exportShareSheet', () => ({ shareExportFile: (uri: string) => mockShare(uri), closeExportShareSheet: () => mockCloseShare() }))

jest.mock('@tothe100/platform-health', () => ({
  ...jest.requireActual('@tothe100/platform-health'),
  createHealthAdapter: () => ({
    platform: 'ios',
    readDailySteps: () => mockReadSteps(),
    readSleepSegments: async () => [],
    readDataSources: async () => ({ steps: [], sleep: [] }),
    readProfileDetails: async () => ({ birthYear: null, sex: null, heightCm: 168, wheelchair: null }),
  }),
}))

// The real package, with a backend configured and Apple's native sheet answering at once.
jest.mock('@tothe100/platform-auth', () => {
  const actual = jest.requireActual('@tothe100/platform-auth')
  return {
    ...actual,
    readBackendConfig: () => (mockBuild.hasBackend ? { url: 'https://backend.invalid', publishableKey: 'sb_publishable_test' } : null),
    createAuthService: (auth: unknown, options: object) =>
      actual.createAuthService(auth, { ...options, nativeProviders: { apple: { getIdToken: async () => ({ idToken: 'apple' }) } } }),
  }
})

jest.mock('expo-router', () => ({
  useRouter: () => ({}),
  useLocalSearchParams: () => ({}),
  // The screen under test is always in front here.
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('./hooks', () => ({ ...jest.requireActual('./hooks'), useAppLock: () => ({ confirmIdentity: async () => true }), useOnboarding: () => ({ status: 'loading', answers: null }) }))
jest.mock('./components', () => ({
  DeleteAccountScreen: (props: MockDeletionScreen) => {
    mockAccountDeletionScreen = props
    return null
  },
  SignOutScreen: (props: { openSync: () => Promise<SignOutFlow.SignOutSync> }) => {
    mockSignOutScreen = props
    return null
  },
}))

type SentRequest = { path: string; token: string | null; body: string }

const requests: SentRequest[] = []
let networkHold: MockHold | null = null
let nextUser = 'user-b'
let isCodeRight = true
let isOffline = false
let pulledCheckIns: object[] = []
// How often the owner's health data was erased on the server.
let serverHealthEpoch = 0
const eraseRequests = new Map<string, number>()

const sessionOf = (id: string, expiresInSeconds = 3600) => ({
  access_token: `token-${id}`,
  refresh_token: `refresh-${id}`,
  token_type: 'bearer',
  expires_in: expiresInSeconds,
  expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  user: { id, app_metadata: { provider: 'email' }, user_metadata: {}, aud: 'authenticated', created_at: '2026-01-01T00:00:00Z' },
})

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const network: typeof fetch = async (input, init) => {
  const path = new URL(String(input)).pathname
  const body = String(init?.body ?? '')
  requests.push({ path, token: new Headers(init?.headers).get('authorization')?.replace('Bearer ', '') ?? null, body })
  if (isOffline) throw new TypeError('Network request failed')
  if (path === '/auth/v1/logout') return answer({})
  if (path.startsWith('/auth/v1/')) {
    if (body.includes('refresh_token')) return answer({ error_code: 'refresh_token_not_found', msg: 'revoked' }, 400)
    return isCodeRight ? answer(sessionOf(nextUser)) : answer({ error_code: 'otp_expired', msg: 'wrong' }, 403)
  }
  await mockWaitFor(networkHold, `${path} ${body}`)
  if (path.endsWith('/sync_pull')) {
    if ((JSON.parse(body) as { p_health_epoch?: number }).p_health_epoch !== serverHealthEpoch) {
      return answer({ code: 'PT409', message: 'health_erased', details: String(serverHealthEpoch) }, 409)
    }
    const records = body.includes('"checkins"') ? pulledCheckIns.splice(0) : []
    return answer({ records, next_cursor: null, has_more: false })
  }
  if (path.endsWith('/sync_push')) {
    const { p_records: records } = JSON.parse(body) as { p_records: { record: object }[] }
    return answer({ accepted: records.map(({ record }) => ({ ...record, updated_at: '2026-12-22T10:00:01.000000+00:00' })) })
  }
  if (path.endsWith('/health_erase_status')) return answer([{ epoch: serverHealthEpoch, erased_at: serverHealthEpoch > 0 ? '2026-12-21T10:00:00Z' : null }])
  if (path.endsWith('/erase_my_health_data')) {
    const { p_request_id: requestId } = JSON.parse(body) as { p_request_id: string }
    const epoch = eraseRequests.get(requestId) ?? (serverHealthEpoch += 1)
    eraseRequests.set(requestId, epoch)
    return answer(epoch)
  }
  if (path.endsWith('/export-data')) return answer({ tables: {} })
  return answer([])
}

let serve: typeof fetch = network

const serveWith = (next: typeof fetch) => {
  serve = next
  globalThis.fetch = next
}

const storeSession = (session: object | null) => {
  mockSecureItems.delete('tothe100.auth.count')
  if (!session) return
  mockSecureItems.set('tothe100.auth.0', JSON.stringify(session))
  mockSecureItems.set('tothe100.auth.count', '1')
}

const hold = (matches: (what: string) => boolean) => {
  let release: () => void = () => undefined
  const held: MockHold = { matches, released: new Promise((resolve) => (release = resolve)), wasReached: false }
  return { held, release: () => release() }
}

type App = { services: typeof Services; storage: typeof Storage; exports: typeof ExportServices; sync: typeof Sync }

let app: App

const coldStart = (): App => {
  jest.resetModules()
  app = {
    services: jest.requireActual('./onboardingServices'),
    storage: jest.requireActual('@tothe100/platform-storage'),
    exports: jest.requireActual('./exportServices'),
    sync: jest.requireActual('./sync'),
  }
  // After the modules: Expo installs its own.
  globalThis.fetch = serve
  return app
}

const settle = async (turns = 80) => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  for (let turn = 0; turn < turns; turn += 1) {
    jest.advanceTimersByTime(0)
    await new Promise<void>((resolve) => nextTurn(resolve))
  }
}

const settleUntil = async (isReached: () => boolean) => {
  for (let turn = 0; turn < 60 && !isReached(); turn += 1) await settle(10)
  expect(isReached()).toBe(true)
}

const dayKey = '2026-12-22'
const range = { dateKeys: [dayKey], start: new Date('2026-12-22T00:00:00Z'), end: new Date('2026-12-23T00:00:00Z'), timeZone: 'UTC' } as never

const everyRow = (sql: string) => mockSqlFiles.values().next().value?.exec(sql)[0]?.values ?? []
const savedMoods = () => everyRow('SELECT mood FROM checkins').map(([mood]) => mood)
const owner = () => everyRow("SELECT value FROM sync_state WHERE key = 'syncedUserId'").flat()
const isMarked = () => everyRow("SELECT value FROM sync_state WHERE key = 'otherAccountSeen'").length > 0
const authCalls = () => requests.filter(({ path }) => path.startsWith('/auth/v1/'))
const dataCalls = () => requests.filter(({ path }) => !path.startsWith('/auth/v1/'))

const backend = () => {
  const server = app.services.appBackend()
  if (!server) throw new Error('No backend')
  return server
}

const recordConsent = async (id: string, purpose: string, version: string, granted: boolean) =>
  app.storage.createOnboardingRepository(await app.services.openAppDatabase()).recordConsent({ id, purpose, version, granted, recordedAt: '2026-12-01T10:00:00.000Z' })

// The phone of user-a, signed in, app open and synced once, with the health-data consent.
const openAsOwner = async () => {
  storeSession(sessionOf('user-a'))
  const { services, storage } = coldStart()
  const { storeHealthDecision } = jest.requireActual('./healthConsentTestHarness')
  await storage.bindAccount(await services.openAppDatabase(), 'user-a', 'email')
  await storeHealthDecision(await services.openAppDatabase(), { market: 'eu', recordedAt: '2026-12-01T10:00:00.000Z' })
  await services.appAccountGate().refresh()
  expect(services.appAccountGate().state()).toBe('open')
  // Long enough for the whole first pass, so none of its calls count as the test's own.
  await settle(200)
  requests.length = 0
}

const signInByEmail = async () => app.services.createAppEmailSignIn()?.verifyCode('someone@example.com', '123456')

const signInWays: [string, () => Promise<unknown>][] = [
  ['an emailed code', async () => app.services.createAppOnboardingServices().emailSignIn?.verifyCode('b@example.com', '123456')],
  ['Apple', async () => app.services.createAppOnboardingServices().signIn('apple')],
  [
    'the sign-in inside Delete my account',
    async () => {
      const React = jest.requireActual('react')
      const { render } = jest.requireActual('@testing-library/react-native')
      const Route: () => ReactElement = jest.requireActual('./app/delete-account').default
      await render(React.createElement(Route))
      return mockAccountDeletionScreen?.signIn?.emailSignIn.verifyCode('b@example.com', '123456')
    },
  ],
]

const realFetch = globalThis.fetch

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['Date', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] })
  serve = network
  mockSecureItems.clear()
  mockSqlFiles.clear()
  mockFiles.clear()
  mockStuckFiles.clear()
  mockShare.mockReset().mockResolvedValue(undefined)
  mockCloseShare.mockReset()
  mockReadSteps.mockReset().mockResolvedValue([{ date: dayKey, steps: 4000 }])
  mockEvents.length = 0
  requests.length = 0
  mockSqlHold = null
  mockKeychainHold = null
  mockFailingStep = null
  mockSteps.length = 0
  networkHold = null
  mockKeychain.fails = false
  mockKeychain.hidesWipeMarker = false
  mockKeychain.hidesDatabaseKey = false
  mockKeychain.isKeystoreFaulty = false
  mockTouchedInFault.length = 0
  mockBuild.hasBackend = true
  mockDatabaseOpen.fails = false
  mockDatabaseOpen.schemaError = null
  mockPhone.isOnline = true
  mockNetworkListeners.clear()
  mockAccountDeletionScreen = null
  mockSignOutScreen = null
  nextUser = 'user-b'
  isCodeRight = true
  isOffline = false
  pulledCheckIns = []
  serverHealthEpoch = 0
  eraseRequests.clear()
})

afterEach(async () => {
  // What the test left running ends in its own database, not the next one's.
  await settle()
  app.services.forgetAccountGate()
  app.services.appLifecycle.onBackground()
  jest.useRealTimers()
  globalThis.fetch = realFetch
})

// supabase-js's constructor listens to its own auth and lets a failed first read go unhandled. A development build
// shows a warning; nothing else follows. Jest fails a test for it, so only that listener is left out here: any other
// unhandled failure still fails the test.
const ignoreSupabaseOwnListener = () => {
  const platformAuth = jest.requireActual<typeof NodePath>('node:path').dirname(require.resolve('@tothe100/platform-auth'))
  const { SupabaseClient } = jest.requireActual(require.resolve('@supabase/supabase-js', { paths: [platformAuth] }))
  jest.spyOn(SupabaseClient.prototype, '_listenForAuthEvents').mockReturnValue(undefined)
}

const track = (work: Promise<unknown>) => {
  let isDone = false
  const finish = () => {
    isDone = true
  }
  void work.then(finish, finish)
  return () => isDone
}

// Each starts one piece of the owner's work and holds it half way.
const saveHeld = async () => {
  const { held, release } = hold((sql) => /INSERT INTO checkins/.test(sql))
  const store = await app.services.openAppCheckInStore()
  mockSqlHold = held
  const work = store.saveAnswers(dayKey, { mood: 3 })
  await settleUntil(() => held.wasReached)
  return { release, work, isDone: () => savedMoods().length === 1 }
}

const passHeld = async () => {
  const { held, release } = hold((request) => request.includes('/sync_pull'))
  networkHold = held
  const sync = await app.services.openAppSync()
  sync.request('foreground')
  await settleUntil(() => held.wasReached)
  const work = sync.scheduler.settled()
  return { release, work, isDone: track(work) }
}

const healthHeld = async () => {
  let release: () => void = () => undefined
  mockReadSteps.mockReturnValueOnce(new Promise((resolve) => (release = () => resolve([{ date: dayKey, steps: 1 }]))))
  const work = app.services.createAppOnboardingServices().healthAdapter.readDailySteps(range)
  const isDone = track(work)
  await settleUntil(() => mockReadSteps.mock.calls.length === 1)
  return { release, work, isDone }
}

const startExport = () =>
  app.exports.createAppExportMyData(async () => (await app.services.openAppSync()).exportSources(), async () => true, app.services.appAccountGate())(() => undefined)

const exportHeld = async () => {
  const { held, release } = hold((sql) => /FROM "?checkins/.test(sql))
  mockSqlHold = held
  const work = startExport()
  const isDone = track(work)
  await settleUntil(() => held.wasReached)
  return { release, work, isDone: () => isDone() || mockFiles.size > 0 }
}

const kinds = [['a save', saveHeld], ['a sync pass', passHeld], ['a Health read', healthHeld], ['an export', exportHeld]] as const

const everyKindAndWay = kinds.flatMap(([kind, start]) => signInWays.map(([way, signIn]) => [kind, way, start, signIn] as const))

describe('what a build offers', () => {
  const globals = globalThis as { __DEV__?: boolean }
  afterEach(() => {
    globals.__DEV__ = true
  })

  it.each([
    ['release', false, false, { server: false, ways: [], meals: false }],
    ['development', false, true, { server: false, ways: [], meals: true }],
    // Only Apple has a native sign-in in this file.
    ['release', true, false, { server: true, ways: ['apple', 'email'], meals: true }],
  ])('a %s build, server: %s: sign-in only where it works; Snap or say with a server or the development reader', (_build, hasBackend, isDevelopment, offered) => {
    mockBuild.hasBackend = hasBackend
    globals.__DEV__ = isDevelopment
    coldStart()
    const services = app.services.createAppOnboardingServices()
    const ways = (['apple', 'google', 'email'] as const).filter((provider) => services.canSignInWith?.(provider))
    expect({ server: services.hasBackend, ways, meals: services.canReadMeals }).toEqual(offered)
  })
})

describe('another account signs in while work is running (test 4)', () => {
  it.each(everyKindAndWay)('4a: %s that finishes within 5 s goes first, with %s', async (_kind, _way, start, signIn) => {
    await openAsOwner()
    const { release, work, isDone } = await start()
    const switching = signIn()
    await settle()
    jest.advanceTimersByTime(4_000)
    await settle()
    expect(authCalls()).toEqual([])
    let wasDoneFirst: boolean | null = null
    serveWith((input, init) => {
      if (String(input).includes('/auth/v1/')) wasDoneFirst ??= isDone()
      return network(input, init)
    })
    release()
    expect(await switching).toBe('otherAccount')
    await Promise.allSettled([work])
    expect(wasDoneFirst).toBe(true)
    const rowsAfter = savedMoods()
    await expect((await app.services.openPersonalDatabase()).run('DELETE FROM checkins')).rejects.toThrow('another account')
    expect(savedMoods()).toEqual(rowsAfter)
    expect(owner()).toEqual(['user-a'])
    expect(requests.filter(({ token }) => token === 'token-user-b')).toEqual([])
  })

  it.each(everyKindAndWay)('4b: %s still held after 5 s reaches only the owner’s database, with %s', async (_kind, _way, start, signIn) => {
    await openAsOwner()
    const { release, work } = await start()
    const switching = signIn()
    await settle()
    jest.advanceTimersByTime(5_000)
    await settle()
    expect(authCalls().length).toBeGreaterThan(0)
    release()
    expect(await switching).toBe('otherAccount')
    // Past every retry of a pass that was cut off.
    for (let retry = 0; retry < 6; retry += 1) {
      jest.advanceTimersByTime(10_000)
      await settle()
    }
    const [result] = await Promise.allSettled([work])

    expect(requests.slice(requests.indexOf(authCalls()[0] as SentRequest)).filter(({ path }) => !path.startsWith('/auth/v1/'))).toEqual([])
    expect([...mockFiles.keys()]).toEqual([])
    expect(mockShare).not.toHaveBeenCalled()
    expect(owner()).toEqual(['user-a'])
    if (start === saveHeld) expect(savedMoods()).toEqual([3])
    if (start === healthHeld) expect(result).toMatchObject({ status: 'rejected' })
    if (start === exportHeld) expect(result).toEqual({ status: 'fulfilled', value: 'failed' })
  })

  it('4b with a wrong code: the save and the Health read are made, never "no data", and sync runs again', async () => {
    await openAsOwner()
    isCodeRight = false
    const store = await app.services.openAppCheckInStore()
    const { release, work } = await healthHeld()
    const switching = signInByEmail()
    await settle()
    const waitingSave = store.saveAnswers(dayKey, { mood: 2 })
    await settle()
    expect(savedMoods()).toEqual([])
    jest.advanceTimersByTime(5_000)
    expect(await switching).toBe('invalidCode')
    release()
    await waitingSave
    expect(savedMoods()).toEqual([2])
    expect(await work).toEqual([{ date: dayKey, steps: 4000 }])
    expect(await (await app.services.openAppSync()).syncNow()).toMatchObject({ status: 'complete' })
  })

  it('a pass cut off by a wrong code runs again at once', async () => {
    await openAsOwner()
    isCodeRight = false
    const { release } = await passHeld()
    const switching = signInByEmail()
    await settle()
    networkHold = null
    jest.advanceTimersByTime(5_000)
    expect(await switching).toBe('invalidCode')
    requests.length = 0
    for (let retry = 0; retry < 3; retry += 1) {
      jest.advanceTimersByTime(3_000)
      await settle()
    }
    release()
    expect(dataCalls().some(({ path }) => path.endsWith('/sync_pull'))).toBe(true)
  })

  // What a pass touches is never behind the gate: it would wait for the sign-in, which waits for the pass.
  it('4a, sync: a pass writing pulled check-ins does not hold the sign-in', async () => {
    await openAsOwner()
    pulledCheckIns = [
      { id: '00000000-0000-4000-8000-000000000009', day: '2026-12-20', mood: 4, updated_at: '2026-12-20T10:00:01.000000+00:00', deleted: false, device_id: 'other' },
    ]
    const { held, release } = hold((sql) => /INSERT INTO checkins/.test(sql))
    mockSqlHold = held
    const sync = await app.services.openAppSync()
    sync.request('foreground')
    await settleUntil(() => held.wasReached)
    const isPassDone = track(sync.scheduler.settled())
    const switching = signInByEmail()
    await settle()
    expect(isPassDone()).toBe(false)
    release()
    // No time passes on the clock, so the 5 s limit can't end the wait.
    await settleUntil(() => authCalls().length > 0)
    expect(isPassDone()).toBe(true)
    expect(await switching).toBe('otherAccount')
    expect(savedMoods()).toEqual([4])
  })

  it('4a: a product event half way finishes first and does not wait for itself', async () => {
    await openAsOwner()
    const { productEventsConsentPurpose } = jest.requireActual('./consts')
    await recordConsent('00000000-0000-4000-8000-000000000004', productEventsConsentPurpose, '1.0-eu', true)
    const { held, release } = hold((sql) => /FROM consents/.test(sql))
    const sync = await app.services.openAppSync()
    mockSqlHold = held
    const isStored = track(sync.recordEvent('checkin_completed'))
    await settleUntil(() => held.wasReached)
    const switching = signInByEmail()
    await settle()
    release()
    // No time passes on the clock here either.
    await settleUntil(() => authCalls().length > 0)
    expect(isStored()).toBe(true)
    expect(await switching).toBe('otherAccount')
    expect(everyRow("SELECT 1 FROM sync_outbox WHERE table_name = 'events'")).toHaveLength(1)
  })
})

describe('"Delete my health information" (RF-126)', () => {
  const deleteHealth = () => jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices').createAppDeleteHealthData(app.services.openAppSync)()
  const isServerErasePending = async () =>
    (await (await app.services.openAppSync()).healthEraseDeps()).local.getState().then(({ serverErasePending }) => serverErasePending)
  const saveMood = async () => (await app.services.openAppCheckInStore()).saveAnswers(dayKey, { mood: 3 })
  const eraseCalls = () => requests.filter(({ path }) => path.endsWith('/erase_my_health_data'))

  it('another account can’t delete the owner’s data, on the phone or later on the server', async () => {
    await openAsOwner()
    await saveMood()
    expect(await signInByEmail()).toBe('otherAccount')
    await expect(deleteHealth()).rejects.toThrow('another account')
    await expect((await app.services.openAppSync()).deleteHealthData()).rejects.toThrow('another account')
    expect(savedMoods()).toEqual([3])
    expect(await isServerErasePending()).toBe(false)
    nextUser = 'user-a'
    expect(await signInByEmail()).toBe('signedIn')
    expect(await (await app.services.openAppSync()).syncNow()).toMatchObject({ status: 'complete' })
    expect(savedMoods()).toEqual([3])
    expect(eraseCalls()).toEqual([])
  })

  // Scores and automatic focus days are not stored when this count is behind (RF-131): without it that check is off.
  it('the check-in store the app opens carries the erase count, and one opened after an erase the new one', async () => {
    await openAsOwner()
    expect((await app.services.openAppCheckInStore()).healthEraseCount).toBe(0)
    expect(await deleteHealth()).toBe('erased')
    expect((await app.services.openAppCheckInStore()).healthEraseCount).toBe(1)
  })

  it('the owner still can, signed in or signed out', async () => {
    await openAsOwner()
    await saveMood()
    expect(await deleteHealth()).toBe('erased')
    expect(savedMoods()).toEqual([])
    expect(eraseCalls().map(({ token }) => token)).toEqual(['token-user-a'])

    await saveMood()
    await app.services.signOutKeepingData()
    await settle()
    expect(await deleteHealth()).toBe('pending')
    expect(savedMoods()).toEqual([])
    expect(await isServerErasePending()).toBe(true)
  })

  it('waits while the account is checked, and is refused when it is another', async () => {
    await openAsOwner()
    await saveMood()
    const gate = app.services.appAccountGate()
    const recheck = gate.recheck('user-b')
    expect(gate.state()).toBe('rechecking')
    const deleting = expect(deleteHealth()).rejects.toThrow('another account')
    await recheck
    await deleting
    expect(savedMoods()).toEqual([3])
  })

  // The gate holds only the phone's part, so a sign-in can come between it and the server's part.
  it.each(['before the server call is made', 'while the server call is on its way'])(
    'another account signs in after the owner’s phone erase, %s: the server erase is never theirs and waits for the owner',
    async (moment) => {
      await openAsOwner()
      await saveMood()
      // No pass left running: the next one to ask for the token is the erase.
      await settle()
      await (await app.services.openAppSync()).scheduler.settled()
      let switching: Promise<unknown> = Promise.resolve()
      const { held, release } = hold((request) => request.includes('/erase_my_health_data'))
      if (moment.startsWith('before')) {
        const { auth } = backend()
        const read = auth.currentSession
        jest.spyOn(auth, 'currentSession').mockImplementationOnce(async () => {
          switching = signInByEmail()
          await switching
          return read()
        })
        expect(await deleteHealth()).toBe('pending')
        expect(eraseCalls()).toEqual([])
      } else {
        networkHold = held
        const deleting = deleteHealth()
        await settleUntil(() => held.wasReached)
        switching = signInByEmail()
        expect(await deleting).toBe('pending')
        expect(eraseCalls().map(({ token }) => token)).toEqual(['token-user-a'])
      }
      expect(await switching).toBe('otherAccount')
      expect(savedMoods()).toEqual([])
      expect(await isServerErasePending()).toBe(true)
      await settle(200)
      expect(eraseCalls().filter(({ token }) => token !== 'token-user-a')).toEqual([])

      networkHold = null
      release()
      requests.length = 0
      nextUser = 'user-a'
      expect(await signInByEmail()).toBe('signedIn')
      expect(await (await app.services.openAppSync()).syncNow()).toMatchObject({ status: 'complete' })
      // However often it was sent, the server ran it once (RF-129).
      expect(serverHealthEpoch).toBe(1)
      expect(new Set(eraseCalls().map(({ token }) => token))).toEqual(new Set(['token-user-a']))
      expect(await isServerErasePending()).toBe(false)
    },
  )

  it('RF-131: a "no" on the onboarding consent screen asks for a sync by itself', async () => {
    await openAsOwner()
    const store = await app.services.openAppOnboardingStore()
    await store.recordHealthDecision({ granted: false, market: 'eu', language: 'en' })
    jest.advanceTimersByTime(2_000)
    await settle(200)
    const pushes = dataCalls().filter(({ path }) => path.endsWith('/sync_push'))
    expect(pushes.some(({ body }) => body.includes('"consents"') && body.includes('"granted":false'))).toBe(true)
  })

  it.each([
    ['a raised floor', '/health_consent_floors', () => [{ market: 'eu', required_major: 1 }], 'updateApp', 'eu', 'textChanged'],
    [
      'a new country',
      '/sync_pull',
      () => ({
        records: [{ id: '00000000-0000-4000-8000-0000000000bb', consent_market: 'uk', updated_at: '2026-12-21T10:00:01.000000+00:00', deleted: false, device_id: null }],
        next_cursor: 'c1',
        has_more: false,
      }),
      'askAgain',
      'uk',
      'countryChanged',
    ],
  ] as const)('RF-127: %s tells the screens, which then read health as off', async (_name, path, body, healthConsent, consentMarket, pauseReason) => {
    await openAsOwner()
    const store = await app.services.openAppOnboardingStore()
    const listener = jest.fn()
    store.onExternalChange?.(listener)
    await settle()
    listener.mockClear()
    serveWith((input, init) =>
      String(input).includes(path) && (path !== '/sync_pull' || String(init?.body).includes('"user_settings"')) ? Promise.resolve(answer(body())) : network(input, init),
    )
    ;(await app.services.openAppSync()).request('foreground')
    await settle(200)
    expect(listener).toHaveBeenCalled()
    expect(await store.loadHealthAgreement()).toEqual({ healthConsent, consentMarket, needsAppUpdate: healthConsent === 'updateApp', pauseReason })
  })

  // RF-131: the owner's pass, with a downloaded day on its way back to the phone until `release`.
  const holdDownload = async () => {
    await openAsOwner()
    await settle()
    pulledCheckIns = [{ id: '00000000-0000-4000-8000-0000000000aa', day: dayKey, mood: 4, updated_at: '2026-12-21T10:00:01.000000+00:00', deleted: false, device_id: null }]
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    let isHeld = false
    serveWith(async (input, init) => {
      const response = await network(input, init)
      if (!isHeld && String(input).includes('/sync_pull') && String(init?.body).includes('"checkins"')) {
        isHeld = true
        await released
      }
      return response
    })
    const sync = await app.services.openAppSync()
    sync.request('foreground')
    await settleUntil(() => isHeld)
    return { sync, release }
  }

  it('the owner’s erase during a download, which ends while another account signs in: the deleted day does not come back', async () => {
    const { sync, release } = await holdDownload()
    expect(await deleteHealth()).toBe('erased')
    const switching = signInByEmail()
    await settle()
    release()
    expect(await switching).toBe('otherAccount')
    await sync.scheduler.settled()
    expect(savedMoods()).toEqual([])
    expect(serverHealthEpoch).toBe(1)
  })

  it.each([
    ['another account', 'user-b', 'otherAccount'],
    ['the owner again', 'user-a', 'signedIn'],
  ])('a download still running when %s signs in, then the owner’s erase: the deleted day does not come back', async (_who, user, outcome) => {
    const { sync, release } = await holdDownload()
    // Each sign-in stops waiting for the pass after 5 s.
    const signInPastTheWait = async (id: string) => {
      nextUser = id
      const switching = signInByEmail()
      await settle()
      jest.advanceTimersByTime(5_000)
      await settle()
      return switching
    }
    expect(await signInPastTheWait(user)).toBe(outcome)
    if (user !== 'user-a') expect(await signInPastTheWait('user-a')).toBe('signedIn')
    expect(await deleteHealth()).toBe('erased')
    release()
    // The sign-in cut the held call off, so the pass tries it again after a short wait.
    for (let second = 0; second < 5; second += 1) {
      await settle()
      jest.advanceTimersByTime(1_000)
    }
    await sync.scheduler.settled()
    expect(savedMoods()).toEqual([])
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(savedMoods()).toEqual([])
    expect(dataCalls().filter(({ path, body }) => path.endsWith('/sync_push') && body.includes('"checkins"'))).toEqual([])
    expect(serverHealthEpoch).toBe(1)
  })

  it('a pass that follows an erase from another phone finishes during a sign-in', async () => {
    await openAsOwner()
    await saveMood()
    await settle()
    serverHealthEpoch = 1
    // Held before the server says so: the erase itself then starts while the sign-in is waiting.
    const { held, release } = hold((request) => request.includes('/sync_pull'))
    networkHold = held
    const sync = await app.services.openAppSync()
    sync.request('foreground')
    await settleUntil(() => held.wasReached)
    const isPassDone = track(sync.scheduler.settled())
    const switching = signInByEmail()
    await settle()
    expect(isPassDone()).toBe(false)
    release()
    // No time passes on the clock, so the 5 s limit can't end the wait.
    await settleUntil(() => authCalls().length > 0)
    expect(isPassDone()).toBe(true)
    expect(await switching).toBe('otherAccount')
    expect(savedMoods()).toEqual([])
  })
})

describe('an export and a health erase (RF-178)', () => {
  const leftFile = 'file:///cache/export/tothe100-export-2026-12-23.json'
  const deleteHere = async () => {
    expect(await jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices').createAppDeleteHealthData(app.services.openAppSync)()).toBe('erased')
  }
  const followOtherPhone = async () => {
    serverHealthEpoch += 1
    expect(await (await app.services.openAppSync()).syncNow()).toMatchObject({ status: 'complete' })
  }
  const ways = [['here', deleteHere], ['on another phone', followOtherPhone]] as const

  const openWithMood = async () => {
    await openAsOwner()
    await (await app.services.openAppCheckInStore()).saveAnswers(dayKey, { mood: 3 })
    await settle()
  }
  // As on an iPhone: the sheet stays until it is closed. Tells how many files there were at that moment.
  const openSheet = () => {
    const filesAtClose: number[] = []
    mockShare.mockImplementation(() => new Promise<void>((resolve) => mockCloseShare.mockImplementation(() => {
      filesAtClose.push(mockFiles.size)
      resolve()
    })))
    return filesAtClose
  }

  it.each(ways)('deleted %s: a file left behind goes', async (_where, erase) => {
    await openWithMood()
    mockFiles.set(leftFile, '{"mood":3}')
    await erase()
    expect(savedMoods()).toEqual([])
    expect([...mockFiles.keys()]).toEqual([])
  })

  it.each(ways)('deleted %s with the share sheet open: the file goes first, then the sheet, and the next export works', async (_where, erase) => {
    await openWithMood()
    const filesAtClose = openSheet()
    const work = startExport()
    await settleUntil(() => mockShare.mock.calls.length === 1)
    expect(mockFiles.size).toBe(1)
    await erase()
    expect(savedMoods()).toEqual([])
    await settle()
    expect(filesAtClose[0]).toBe(0)
    expect(await work).toBe('shared')
    mockShare.mockReset().mockResolvedValue(undefined)
    expect(await startExport()).toBe('shared')
    expect(mockShare).toHaveBeenCalledTimes(1)
    expect(mockFiles.size).toBe(0)
  })

  it.each(ways)('deleted %s while an export is prepared: it writes no file and opens no sheet', async (_where, erase) => {
    await openWithMood()
    const { held, release } = hold((request) => request.includes('/export-data'))
    networkHold = held
    const written = jest.spyOn(mockFiles, 'set')
    const work = startExport()
    await settleUntil(() => held.wasReached)
    await erase()
    expect(savedMoods()).toEqual([])
    release()
    const outcome = await work
    const writes = written.mock.calls.length
    written.mockRestore()
    expect([outcome, writes]).toEqual(['failed', 0])
    expect(mockShare).not.toHaveBeenCalled()
  })

  it.each(ways)('deleted %s with a file that can’t be removed: the delete succeeds all the same, and the sheet closes', async (_where, erase) => {
    await openWithMood()
    mockFiles.set(leftFile, '{"mood":3}')
    mockStuckFiles.add(leftFile)
    await erase()
    expect(savedMoods()).toEqual([])
    expect([...mockFiles.keys()]).toEqual([leftFile])
    expect(mockCloseShare).toHaveBeenCalled()
  })

  it('deleted on another phone: the meal photos left here go too (RF-182)', async () => {
    await openWithMood()
    mockFiles.set('file:///cache/ImagePicker/meal.jpg', 'x')
    mockFiles.set('file:///cache/ImageManipulator/meal.jpg', 'x')
    await followOtherPhone()
    expect([...mockFiles.keys()]).toEqual([])
  })

  describe('while the server still has to delete (RF-181)', () => {
    const eraseAt = () => requests.findIndex(({ path }) => path.endsWith('/erase_my_health_data'))
    const exportAt = () => requests.findIndex(({ path }) => path.endsWith('/export-data'))
    const deleteOffline = async (open = openWithMood) => {
      await open()
      isOffline = true
      const deleting = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices').createAppDeleteHealthData(app.services.openAppSync)()
      expect(await deleting).toBe('pending')
      await settle()
      isOffline = false
      requests.length = 0
    }

    const serveServerCopy = (ready = Promise.resolve()) => {
      const account = { email: null, createdAt: null, lastSignInAt: null, providers: [] }
      const serverCopy = { format: 'tothe100-server-export', formatVersion: 1, exportedAt: '', userId: '', account, healthErase: { erasedAt: null }, tables: {} }
      serveWith(async (input, init) => {
        const usual = await network(input, init)
        if (!String(input).endsWith('/export-data')) return usual
        await ready
        return answer(serverCopy)
      })
    }

    it.each([false, true])('an export sends the waiting delete first, and then has the server’s part; an export before it: %s', async (hasEarlierExport) => {
      await openWithMood()
      serveServerCopy()
      if (hasEarlierExport) expect(await startExport()).toBe('shared')
      await deleteOffline(async () => undefined)
      const written = jest.spyOn(mockFiles, 'set')
      expect(await startExport()).toBe('shared')
      const contents = written.mock.calls.map(([, text]) => text).join('')
      written.mockRestore()
      expect(serverHealthEpoch).toBe(1)
      expect(eraseAt()).toBeGreaterThanOrEqual(0)
      expect(exportAt()).toBeGreaterThan(eraseAt())
      expect(JSON.parse(contents)).toMatchObject({ serverIncluded: true })
    })

    it('nothing waits: the export asks the server for its part only', async () => {
      await openWithMood()
      requests.length = 0
      expect(await startExport()).toBe('shared')
      expect(requests.map(({ path }) => path)).toEqual([expect.stringContaining('/export-data')])
    })

    it('the server doesn’t answer: the export goes on after 5 seconds, and the answer that comes later ends it', async () => {
      await deleteOffline()
      serveServerCopy()
      const { held, release } = hold((request) => request.includes('/erase_my_health_data'))
      networkHold = held
      const filesAtClose = openSheet()
      const work = startExport()
      await settleUntil(() => held.wasReached)
      jest.advanceTimersByTime(4_900)
      await settle()
      expect(exportAt()).toBe(-1)
      jest.advanceTimersByTime(100)
      await settleUntil(() => mockShare.mock.calls.length === 1)
      expect(mockFiles.size).toBe(1)
      release()
      await settleUntil(() => filesAtClose.length === 1)
      expect(filesAtClose).toEqual([0])
      expect(await work).toBe('shared')
      expect(serverHealthEpoch).toBe(1)
    })

    it('the answer comes while the export still reads the server’s part: it makes no file', async () => {
      await deleteOffline()
      let sendCopy = () => undefined as void
      serveServerCopy(new Promise<void>((resolve) => (sendCopy = resolve)))
      const { held, release } = hold((request) => request.includes('/erase_my_health_data'))
      networkHold = held
      const work = startExport()
      await settleUntil(() => held.wasReached)
      jest.advanceTimersByTime(5_000)
      await settleUntil(() => exportAt() !== -1)
      release()
      await settleUntil(() => serverHealthEpoch === 1)
      await settle()
      sendCopy()
      expect(await work).toBe('failed')
      expect(mockFiles.size).toBe(0)
      expect(mockShare).not.toHaveBeenCalled()
    })

    it('a file made offline has no server part: the answer that comes later leaves it and its sheet alone', async () => {
      await deleteOffline()
      isOffline = true
      const filesAtClose = openSheet()
      const work = startExport()
      await settleUntil(() => mockShare.mock.calls.length === 1)
      isOffline = false
      await (await app.services.openAppSync()).syncNow()
      await settle()
      expect(serverHealthEpoch).toBe(1)
      expect(mockFiles.size).toBe(1)
      expect(filesAtClose).toEqual([])
      mockCloseShare()
      expect(await work).toBe('shared')
    })

    it('the server refuses: the export goes on with what it has', async () => {
      await deleteOffline()
      serveWith((input, init) => (String(input).includes('/erase_my_health_data') ? Promise.reject(new TypeError('Network request failed')) : network(input, init)))
      expect(await startExport()).toBe('shared')
      expect(serverHealthEpoch).toBe(0)
    })

    it('a sign-out while the delete is sent still ends the export', async () => {
      await deleteOffline()
      const { held, release } = hold((request) => request.includes('/erase_my_health_data'))
      networkHold = held
      const work = startExport()
      await settleUntil(() => held.wasReached)
      await app.exports.endExport()
      release()
      expect(await work).toBe('failed')
      expect(mockShare).not.toHaveBeenCalled()
    })
  })

  describe('clearing the export folder (RF-183)', () => {
    beforeEach(() => {
      coldStart()
      mockFiles.set(leftFile, 'x')
    })

    it('says that it is empty, also when the second try did it', async () => {
      const stuck = jest.spyOn(mockStuckFiles, 'has').mockReturnValueOnce(true)
      expect(await app.exports.clearExportFolder()).toBe(true)
      stuck.mockRestore()
      expect(mockFiles.size).toBe(0)
      expect(await app.exports.clearExportFolder()).toBe(true)
    })

    it('says when a file stays', async () => {
      mockStuckFiles.add(leftFile)
      expect(await app.exports.clearExportFolder()).toBe(false)
      expect(mockFiles.size).toBe(1)
    })
  })

  it('a sync that finds no erase leaves the export alone', async () => {
    await openWithMood()
    openSheet()
    const work = startExport()
    await settleUntil(() => mockShare.mock.calls.length === 1)
    expect(await (await app.services.openAppSync()).syncNow()).toMatchObject({ status: 'complete' })
    expect(mockFiles.size).toBe(1)
    expect(mockCloseShare).not.toHaveBeenCalled()
    mockCloseShare()
    await work
  })
})

describe('the result of a sign-in is not trusted (step 6)', () => {
  const answerInstead = (result: 'failed' | 'signedIn') => {
    const { auth } = backend()
    const verify = auth.verifyEmailCode
    jest.spyOn(auth, 'verifyEmailCode').mockImplementation(async (email, code) => {
      await verify(email, code)
      return result
    })
  }

  it('"failed", but B’s session was stored: A’s data does not come back', async () => {
    await openAsOwner()
    answerInstead('failed')
    expect(await signInByEmail()).toBe('otherAccount')
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
  })

  it('"failed", but A’s session was stored: signed in', async () => {
    await openAsOwner()
    await app.services.signOutKeepingData()
    nextUser = 'user-a'
    answerInstead('failed')
    expect(await signInByEmail()).toBe('signedIn')
    expect(app.services.appAccountGate().state()).toBe('open')
  })

  it.each([['invalidCode', 'invalidCode'], ['failed', 'failed'], ['signedIn', 'failed']] as const)(
    '%s while A’s revoked session is removed: %s, never signed in',
    async (reported, expected) => {
      await openAsOwner()
      jest.spyOn(backend().auth, 'verifyEmailCode').mockImplementation(async () => {
        storeSession(null)
        return reported
      })
      expect(await signInByEmail()).toBe(expected)
      expect(app.services.appAccountGate().isSignedIn()).toBe(false)
    },
  )
})

describe('a return to the front that finds another account', () => {
  it('an export that is running writes no file at all', async () => {
    await openAsOwner()
    // Waiting for the server's part; the closing door ends that call, and the export would go on without it.
    const { held, release } = hold((request) => request.includes('/export-data'))
    networkHold = held
    const written = jest.spyOn(mockFiles, 'set')
    const work = startExport()
    await settleUntil(() => held.wasReached)
    storeSession(sessionOf('user-b'))
    await app.services.appAccountGate().refresh()
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
    expect(await work).toBe('failed')
    expect(written).not.toHaveBeenCalled()
    expect(mockShare).not.toHaveBeenCalled()
    written.mockRestore()
    release()
  })

  it('with the share sheet open: the file goes first, then the sheet, and the export ends (RF-138)', async () => {
    await openAsOwner()
    let filesAtClose: number | null = null
    mockShare.mockImplementation(() => new Promise<void>((resolve) => mockCloseShare.mockImplementation(() => {
      filesAtClose ??= mockFiles.size
      resolve()
    })))
    const work = startExport()
    await settleUntil(() => mockShare.mock.calls.length === 1)
    expect(mockFiles.size).toBe(1)
    storeSession(sessionOf('user-b'))
    await app.services.appAccountGate().refresh()
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
    expect(await work).toBe('shared')
    expect(filesAtClose).toBe(0)
  })
})

describe('who gets in at app start', () => {
  const restart = async () => {
    const { services } = coldStart()
    await services.appAccountGate().refresh()
    return services.appAccountGate()
  }

  it('B offline with an expired token stays out', async () => {
    await openAsOwner()
    storeSession(sessionOf('user-b', -60))
    isOffline = true
    expect((await restart()).state()).toBe('otherAccount')
  })

  it('A offline with an expired token, and A signed out, get in without waiting for the server', async () => {
    await openAsOwner()
    serveWith(() => new Promise(() => undefined))
    storeSession(sessionOf('user-a', -60))
    expect((await restart()).state()).toBe('open')
    storeSession(null)
    expect((await restart()).state()).toBe('open')
  })

  it('4d: with B signed in the door is closed, though no sign-in ran', async () => {
    await openAsOwner()
    storeSession(sessionOf('user-b'))
    await restart()
    requests.length = 0
    expect(await backend().accountFunction('delete-account', {}, 'token-user-b')).toMatchObject({ status: 401 })
    expect(requests).toEqual([])
    await backend().anonCallFunction('account-deletion-status', {})
    expect(requests.map(({ path }) => path)).toEqual(['/functions/v1/account-deletion-status'])
  })

  it('"Sign in with the earlier account" signs B out; going back does not open A’s data', async () => {
    await openAsOwner()
    storeSession(sessionOf('user-b'))
    const gate = await restart()
    await app.services.signOutKeepingData()
    await settle()
    await gate.refresh()
    expect(gate.state()).toBe('otherAccount')
    expect(gate.isSignedIn()).toBe(false)
    nextUser = 'user-a'
    expect(await signInByEmail()).toBe('signedIn')
    expect(gate.state()).toBe('open')
    expect(isMarked()).toBe(false)
  })

  const firstUses: [string, () => unknown][] = [
    ['_layout.tsx', () => app.services.createAppOnboardingServices()],
    ['SyncProvider', () => app.services.appLifecycle.onForeground()],
    ['snapServices', () => jest.requireActual('./snapServices').isAppAiReadingAvailable()],
  ]

  it.each(firstUses)('B’s session was revoked and bindAccount never ran, client created first by %s: A’s data stays closed', async (_name, createClient) => {
    await openAsOwner()
    expect(isMarked()).toBe(false)
    storeSession(sessionOf('user-b', -60))
    const { services } = coldStart()
    createClient()
    // Long enough for Supabase to try the refresh before the gate asks who is signed in.
    await settle(300)
    void services.appAccountGate().refresh()
    // Opening the database (sql.js) takes real time, more on a busy machine, so a time limit and not a number of turns.
    const giveUpAt = performance.now() + 20_000
    while (performance.now() < giveUpAt && services.appAccountGate().state() === 'checking') await settle(10)
    await settle()
    // Supabase removed the session meanwhile.
    expect(mockSecureItems.has('tothe100.auth.count')).toBe(false)
    expect(services.appAccountGate().state()).toBe('otherAccount')
    expect(isMarked()).toBe(true)
    expect((await restart()).state()).toBe('otherAccount')
  })

  it.each(firstUses)('the stored user can’t be read, client created first by %s: Supabase changes nothing until a read succeeds', async (_name, createClient) => {
    await openAsOwner()
    storeSession(sessionOf('user-b', -60))
    mockKeychain.fails = true
    const { services } = coldStart()
    ignoreSupabaseOwnListener()
    mockEvents.length = 0
    createClient()
    const gate = services.appAccountGate()
    await gate.refresh()
    await settle(300)
    expect(gate.state()).toBe('unreadable')
    await expect(services.isSignedIn()).rejects.toThrow('keychain')
    expect(mockEvents).not.toContain('session changed')
    expect(mockSecureItems.has('tothe100.auth.count')).toBe(true)
    mockKeychain.fails = false
    await gate.retry()
    expect(gate.state()).toBe('otherAccount')
    await settleUntil(() => !gate.isSignedIn())
    await settle(300)
    // Auth is followed from here on: B's revoked session is gone, and the mark still keeps A's data closed.
    expect(gate.isSignedIn()).toBe(false)
    expect(gate.state()).toBe('otherAccount')
  })

  it('auth reports another user while A’s data is open: closed, without a sign-in of ours', async () => {
    await openAsOwner()
    // Straight to auth, past the gate.
    await backend().auth.verifyEmailCode('b@example.com', '123456')
    await settle(200)
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
  })

  it('a pass refused during a recheck: tried once, and one new pass sends the changes when the answer is open', async () => {
    await openAsOwner()
    const store = await app.services.openAppCheckInStore()
    await store.saveAnswers(dayKey, { mood: 5 })
    const gate = app.services.appAccountGate()
    const sync = await app.services.openAppSync()
    let finish: () => void = () => undefined
    const asked = new Promise<void>((resolve) => (finish = resolve))
    const read = sync.accountState
    jest.spyOn(sync, 'accountState').mockImplementationOnce(async (user) => {
      await asked
      return read(user)
    })
    const recheck = gate.recheck()
    await settle()
    expect(gate.state()).toBe('rechecking')
    requests.length = 0
    const guarded = jest.spyOn(backend(), 'rpc')
    expect(await sync.syncNow()).toMatchObject({ status: 'failed' })
    expect(guarded.mock.calls.length).toBeLessThanOrEqual(1)
    expect(dataCalls()).toEqual([])
    finish()
    await recheck
    await settle(400)
    expect(gate.state()).toBe('open')
    expect(dataCalls().filter(({ path, body }) => path.endsWith('/sync_push') && body.includes('"mood":5'))).toHaveLength(1)
  })
})

describe('each call carries the owner’s own token (RF-128, test 4c)', () => {
  // The session changes to B right after the owner's was read for the check.
  const switchSessionAfterCheck = () => {
    const { auth } = backend()
    const read = auth.currentSession
    jest.spyOn(auth, 'currentSession').mockImplementation(async () => {
      const session = await read()
      storeSession(sessionOf('user-b'))
      return session
    })
  }
  const stateOf = async () => app.storage.createSyncStateRepository(await app.services.openAppDatabase())
  const tokensOf = (name: string) => requests.filter(({ path }) => path.endsWith(`/${name}`)).map(({ token }) => token)

  it.each([
    ['a health-data "yes"', 'sync_push', { p_table: 'consents', p_records: [{ op: 'insert', record: { purpose: 'health_processing', granted: true } }] }],
    ['a health-data "no"', 'sync_push', { p_table: 'consents', p_records: [{ op: 'insert', record: { purpose: 'health_processing', granted: false } }] }],
    ['an AI reading "no"', 'sync_push', { p_table: 'consents', p_records: [{ op: 'insert', record: { purpose: 'ai_logging', granted: false } }] }],
    ['settings', 'sync_push', { p_table: 'user_settings', p_records: [] }],
    ['an event', 'sync_push', { p_table: 'events', p_records: [] }],
    ['a health row', 'sync_push', { p_table: 'health_numbers', p_records: [] }],
    ['a pull', 'sync_pull', { p_table: 'checkins', p_cursor: null }],
    ['the health erase', 'erase_my_health_data', { p_request_id: 'r' }],
    ['its status', 'health_erase_status', {}],
    ['the import start', 'health_import_since', {}],
    ['a deletion receipt', 'register_account_deletion', {}],
    ['keep my account', 'cancel_account_deletion', {}],
  ] as const)('%s (%s)', async (_name, fn, args) => {
    await openAsOwner()
    const { rpc, auth } = backend()
    const call = app.sync.boundRpc(rpc, auth, await stateOf())
    switchSessionAfterCheck()
    await call(fn, args)
    expect(await call(fn, args)).toMatchObject({ status: 401 })
    expect(tokensOf(fn)).toEqual(['token-user-a'])
  })

  it.each(['export-data', 'delete-account'] as const)('%s', async (name) => {
    await openAsOwner()
    const { accountFunction, auth } = backend()
    const call = app.sync.boundInvoke({ invoke: accountFunction }, auth, await stateOf())
    switchSessionAfterCheck()
    await call(name, {})
    expect(await call(name, {})).toMatchObject({ status: 401 })
    expect(tokensOf(name)).toEqual(['token-user-a'])
  })

  it.each([
    ['export-data', 'no answer'],
    ['delete-account', 'no answer'],
    ['export-data', 'headers, then a body that stalls'],
    ['delete-account', 'headers, then a body that stalls'],
  ] as const)('%s gives up after a minute: %s', async (name, stall) => {
    await openAsOwner()
    // Only this call: a stalled background pass would outlive the test.
    serveWith((input, init) => {
      if (!String(input).endsWith(`/${name}`)) return network(input, init)
      if (stall !== 'no answer') return Promise.resolve(new Response(new ReadableStream({ start: (body) => body.enqueue(new TextEncoder().encode('{')) })))
      return new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('stopped'))))
    })
    jest.useFakeTimers()
    try {
      const outcome = backend()
        .accountFunction(name, {}, 'token-user-a')
        .then(() => 'answered', () => 'no answer')
      await jest.advanceTimersByTimeAsync(59_000)
      expect(await Promise.race([outcome, Promise.resolve('waiting')])).toBe('waiting')
      await jest.advanceTimersByTimeAsync(1_000)
      expect(await outcome).toBe('no answer')
    } finally {
      jest.useRealTimers()
    }
  })

  it.each(['quota', 'ai-extract'])('AI reading (%s)', async (name) => {
    await openAsOwner()
    const { callFunction } = backend()
    switchSessionAfterCheck()
    expect(await callFunction(name, {})).toMatchObject({ status: 'answered' })
    expect(await callFunction(name, {})).toEqual({ status: 'signedOut' })
    expect(tokensOf(name)).toEqual(['token-user-a'])
  })

  it('AI reading keeps Cancel', async () => {
    await openAsOwner()
    serveWith((input, init) => {
      if (!String(input).includes('ai-extract')) return network(input, init)
      requests.push({ path: '/ai-extract', token: null, body: '' })
      return new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError'))))
    })
    const controller = new AbortController()
    const reading = backend().callFunction('ai-extract', {}, controller.signal)
    await settleUntil(() => tokensOf('ai-extract').length === 1)
    controller.abort()
    expect(await reading).toEqual({ status: 'aborted' })
  })

  it('AI reading binds a phone without an owner first, and after a wipe goes by the new database', async () => {
    storeSession(sessionOf('user-a'))
    coldStart()
    await app.services.appAccountGate().refresh()
    const { callFunction } = backend()
    expect(await callFunction('quota', {})).toMatchObject({ status: 'answered' })
    expect(owner()).toEqual(['user-a'])
    expect(isMarked()).toBe(false)

    await app.storage.deleteEncryptedDatabase({ db: await app.services.openAppDatabase() })
    storeSession(sessionOf('user-b'))
    app.services.resetAppServices()
    await app.services.appAccountGate().refresh()
    expect(await callFunction('quota', {})).toMatchObject({ status: 'answered' })
    expect(owner()).toEqual(['user-b'])
    expect(tokensOf('quota')).toEqual(['token-user-a', 'token-user-b'])
  })

  // Dr. Fatima, 1 Jan 2027 (RF-277): the number, or two, that this phone remembers go with a sign-out.
  it('a sign-out leaves neither of the weights this phone copied, nor what it remembers of them', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    const options = { arePastDaysSaved: true, updatedAt: '2026-12-01T10:00:00.000Z', newId: () => `weight-${Math.random()}` }
    const copy = (day: string, kg: number) =>
      sync.healthWeights.settleReading({ weights: [{ day, kg }], fromDay: day, toDay: day, isAllowed: null }, { ...options, today: day })
    await copy('2027-01-05', 80)
    await copy('2026-12-01', 71)
    const remembered = async () => (await app.services.openAppDatabase()).getAll("SELECT key FROM sync_state WHERE key LIKE 'healthWeight.%'")
    expect(await remembered()).toHaveLength(2)
    await sync.wipe('signOut')
    app.services.resetAppServices()
    expect(await remembered()).toEqual([])
    expect(await (await app.services.openAppDatabase()).getAll('SELECT day FROM health_daily')).toEqual([])
  })

  // Dr. Fatima's ruling of 2 Jan 2027, section 2.8. `keepSession`: another account signs in on this phone.
  it.each(['signOut', 'keepSession', 'deleteAccount'] as const)('a wipe (%s) leaves no recorded strength day', async (mode) => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    const days = async () => (await app.services.openAppDatabase()).getAll('SELECT day FROM recorded_strength_days')
    await (await app.services.openAppDatabase()).run("INSERT INTO recorded_strength_days (day, has_strength) VALUES ('2026-12-01', 1)")
    expect(await days()).toHaveLength(1)
    await sync.wipe(mode)
    app.services.resetAppServices()
    expect(await days()).toEqual([])
  })

  // Without a restart: the next person's check-in has the setting of a new phone. `keepSession`: another account signs in.
  it.each(['signOut', 'keepSession', 'deleteAccount'] as const)('a wipe (%s) turns "Show Extras every day" off in the running app too', async (mode) => {
    await openAsOwner()
    const { appExtrasEveryDay } = jest.requireActual<typeof Extras>('./extras')
    await appExtrasEveryDay.turn(true)
    expect([appExtrasEveryDay.isOn(), mockSecureItems.get('tothe100.extras-every-day.v1')]).toEqual([true, 'on'])
    await (await app.services.openAppSync()).wipe(mode)
    expect([appExtrasEveryDay.isOn(), mockSecureItems.has('tothe100.extras-every-day.v1')]).toEqual([false, false])
  })

  it('no app code calls the server past the check', () => {
    const { readdirSync, readFileSync } = jest.requireActual<typeof NodeFs>('node:fs')
    const { join } = jest.requireActual<typeof NodePath>('node:path')
    const files = readdirSync(__dirname, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$|TestHarness\.tsx?$/.test(file))
    const linesWith = (pattern: RegExp) =>
      files.flatMap((file) =>
        readFileSync(join(__dirname, file), 'utf8')
          .split('\n')
          .filter((line) => pattern.test(line) && !/^\s*(\/\/|\*)/.test(line))
          .map((line) => `${file}: ${line.trim()}`),
      )
    // Test helpers are left out above, so no app code may use one.
    expect(linesWith(/from '[^']*TestHarness'/)).toEqual([])
    // The client's own rpc: once, with the checked token. The bare callers: only handed to the bound ones.
    expect(linesWith(/client\.rpc\(|client\.functions/)).toEqual([
      "onboardingServices.ts: rpc: (fn, args, accessToken) => client.rpc(fn, args).setHeader('Authorization', `Bearer ${accessToken}`),",
    ])
    expect(linesWith(/createEdgeFunctionCaller\(/)).toEqual([
      'onboardingServices.ts: callFunction: createEdgeFunctionCaller({ ...functions, accessToken: async () => (await openAppSync()).ownerAccessToken() }),',
      'onboardingServices.ts: toAccountEdgeFunctionCaller(createEdgeFunctionCaller({ ...functions, fetch: accountFetch, accessToken: async () => accessToken }))(name, body),',
    ])
    expect(linesWith(/sessionAccessToken\(|server\.rpc|backend\.rpc|backend\.invoke/)).toEqual([
      'onboardingServices.ts: rpc: boundRpc(server.rpc, server.auth, createSyncStateRepository(db)),',
      'onboardingServices.ts: rpc: server.rpc,',
      'sync/appSync.ts: const rpc = backend ? boundRpc(unlessStopped(backend.rpc), backend.auth, state) : null',
      'sync/appSync.ts: rpc: boundRpc(backend.rpc, backend.auth, state),',
      'sync/appSync.ts: invoke: boundInvoke({ invoke: backend.invoke ?? noEdgeFunctions, anonInvoke: backend.anonInvoke }, backend.auth, state),',
      expect.stringContaining('boundInvoke({ invoke: backend.invoke }, backend.auth, state)'),
    ])
  })
})

describe('what the other account reaches through stores opened before it signed in (RF-126)', () => {
  // Everything stored, so a write to any table shows.
  const everything = () => {
    const file = mockSqlFiles.values().next().value
    const tables = (file?.exec("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")[0]?.values ?? []).flat().map(String)
    return Object.fromEntries(tables.map((table) => [table, everyRow(`SELECT * FROM "${table}"`)]))
  }

  it.each<[string, () => Promise<() => Promise<unknown>>]>([
    [
      'the AI consent',
      async () => {
        const { appAiConsentGate } = jest.requireActual('./aiConsentServices')
        return () => appAiConsentGate().decide(true, 'en', 'ww')
      },
    ],
    [
      'an onboarding decision',
      async () => {
        const store = await app.services.openAppOnboardingStore()
        return () => store.recordHealthDecision({ granted: true, market: 'eu', language: 'en' })
      },
    ],
    [
      'the day the app was opened',
      async () => {
        const { lastAppOpenDay } = app.services.createAppOnboardingServices()
        return async () => lastAppOpenDay?.record('2026-12-23')
      },
    ],
    [
      'the score of a day that has no number any more',
      async () => {
        const store = await app.services.openAppCheckInStore()
        return async () => store.scoreSnapshots?.remove(dayKey, [])
      },
    ],
  ])('%s is refused and nothing is stored', async (_name, open) => {
    await openAsOwner()
    const write = await open()
    expect(await signInByEmail()).toBe('otherAccount')
    await settle()
    const before = everything()
    await expect(write()).rejects.toMatchObject({ name: 'AccountGateClosedError' })
    await settle()
    expect(everything()).toEqual(before)
  })

  it('a product event is dropped, not queued as the owner’s', async () => {
    await openAsOwner()
    const { productEventsConsentPurpose } = jest.requireActual('./consts')
    await recordConsent('00000000-0000-4000-8000-000000000004', productEventsConsentPurpose, '1.0-eu', true)
    const sync = await app.services.openAppSync()
    expect(await signInByEmail()).toBe('otherAccount')
    await settle()
    await sync.recordEvent('checkin_completed')
    expect(everyRow("SELECT record_id FROM sync_outbox WHERE table_name = 'events'")).toEqual([])
  })
})

describe('how the gate hears of another account without a sign-in of ours (RF-126)', () => {
  it('a return to the front reads the stored session again', async () => {
    await openAsOwner()
    storeSession(sessionOf('user-b'))
    app.services.appLifecycle.onForeground()
    await settle(200)
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
  })

  it('a pass refused because of the account closes the gate', async () => {
    await openAsOwner()
    storeSession(sessionOf('user-b'))
    await (await app.services.openAppSync()).syncNow()
    await settle(200)
    expect(app.services.appAccountGate().state()).toBe('otherAccount')
  })

  it('auth reports another user: a save waits for the answer and is then refused', async () => {
    await openAsOwner()
    const store = await app.services.openAppCheckInStore()
    const sync = await app.services.openAppSync()
    let finish: () => void = () => undefined
    const asked = new Promise<void>((resolve) => (finish = resolve))
    const read = sync.accountState
    jest.spyOn(sync, 'accountState').mockImplementationOnce(async (user) => {
      await asked
      return read(user)
    })
    await backend().auth.verifyEmailCode('b@example.com', '123456')
    // At once: a moment later a refused pass reports the mismatch too.
    expect(app.services.appAccountGate().state()).toBe('rechecking')
    const save = store.saveAnswers(dayKey, { mood: 1 })
    const isDone = track(save)
    await settle()
    expect(isDone()).toBe(false)
    expect(savedMoods()).toEqual([])
    finish()
    await expect(save).rejects.toMatchObject({ name: 'AccountGateClosedError' })
    expect(savedMoods()).toEqual([])
  })

  it('after the mismatch delete, the first save on the empty phone waits for the new answer and is not refused', async () => {
    await openAsOwner()
    expect(await signInByEmail()).toBe('otherAccount')
    await settle()
    const db = await app.services.openAppDatabase()
    await db.run('DELETE FROM sync_state')
    app.services.resetAppServices()
    const personal = await app.services.openPersonalDatabase()
    await personal.run("INSERT INTO sync_state (key, value) VALUES ('written', '1')")
    expect(everyRow("SELECT value FROM sync_state WHERE key = 'written'")).toEqual([['1']])
    await settle(200)
    expect(app.services.appAccountGate().state()).toBe('open')
  })
})

it('the first sign-in on a new phone adopts what is there, loses no save made during it, and sets no mark (test 12)', async () => {
  const { services } = coldStart()
  const store = await services.openAppCheckInStore()
  await store.saveAnswers(dayKey, { mood: 4 })
  expect(isMarked()).toBe(false)
  nextUser = 'user-a'
  const switching = signInByEmail()
  const save = store.saveAnswers(dayKey, { mood: 3 })
  expect(await switching).toBe('signedIn')
  await save
  expect(owner()).toEqual(['user-a'])
  expect(isMarked()).toBe(false)
  expect(savedMoods()).toEqual([3])
  await settle(200)
  expect(services.appAccountGate().state()).toBe('open')
})

// The phone sends one erase at a time (RF-129), so one that never gets an answer would hold up every later one, and with
// it each sync pass and the Health reads. The limit is the backend client's (`defaultRequestTimeoutMs`).
it('"Delete my health information" gives up after 30 s without an answer; the next pass sends the erase again', async () => {
  await openAsOwner()
  const { createAppDeleteHealthData } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
  const sync = await app.services.openAppSync()
  await sync.scheduler.settled()
  let isStalled = true
  serveWith((input, init) => {
    if (!isStalled || !String(input).endsWith('/erase_my_health_data')) return network(input, init)
    return new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('stopped'))))
  })
  let outcome: string = 'still deleting'
  void createAppDeleteHealthData(app.services.openAppSync)().then((result) => (outcome = result))
  await settle(200)
  for (let second = 0; second < 31; second += 1) {
    jest.advanceTimersByTime(1_000)
    await settle(2)
  }
  isStalled = false
  await settle(200)
  expect(outcome).toBe('pending')
  await sync.syncNow()
  expect(serverHealthEpoch).toBe(1)
})

// RF-139: with the real delete function. A wipe that failed half way must finish on "Try again", in the same run.
describe('Try again after a wipe that failed', () => {
  const steps = {
    session: 'remove tothe100.auth.count',
    close: 'close the app’s connection',
    handle: 'close the handle',
    file: 'delete the file',
    key: 'remove tothe100.database-key.v1',
    reminders: 'cancel the reminders',
    settings: 'remove tothe100.app-lock.v1',
    marker: 'remove tothe100.wipe-pending.v1',
  }
  const stepsAfterSession = Object.values(steps).filter((step) => step !== steps.session)
  type Kind = { mode: Sync.WipeMode; openPhone: () => Promise<void>; startFlow: (setPhase: (kind: string) => void) => { start: () => Promise<void> } }
  const wipeState = () => jest.requireActual<typeof WipeState>('./wipeState').appWipeState
  // "Try again" on the root layout's failed screen, and what that layout does when the wipe works (RF-145).
  const retry = async () => {
    await jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices').createAppRetryWipe(app.services.openAppSync, app.services.openAppDatabase)()
    if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
  }
  const failedMode = () => {
    const { failedMode: mode, isRetrying } = wipeState().snapshot()
    return isRetrying ? 'retrying' : mode
  }

  const signOutFlow = (wipeMode: Sync.WipeMode, setPhase: (kind: string) => void) => {
    const { createSignOutFlow } = jest.requireActual<typeof SignOutFlow>('./signOutFlow')
    const { createAppOpenSignOutSync } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
    const flow = createSignOutFlow({ openSync: createAppOpenSignOutSync(app.services.openAppSync), onWiped: () => void app.services.restartAfterWipe(), wipeMode }, ({ kind }) => setPhase(kind))
    return { start: flow.wipe }
  }

  const kindsOfWipe: Record<string, Kind> = {
    'a sign-out': { mode: 'signOut', openPhone: openAsOwner, startFlow: (setPhase) => signOutFlow('signOut', setPhase) },
    'the mismatch delete': {
      mode: 'keepSession',
      openPhone: async () => {
        await openAsOwner()
        expect(await signInByEmail()).toBe('otherAccount')
        await settle()
      },
      startFlow: (setPhase) => signOutFlow('keepSession', setPhase),
    },
    'a deletion': {
      mode: 'deleteAccount',
      openPhone: openAsOwner,
      startFlow: (setPhase) => {
        const { createDeleteAccountFlow } = jest.requireActual<typeof DeleteAccountFlow>('./deleteAccountFlow')
        const { createAppWipePhone } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
        const flow = createDeleteAccountFlow(
          { deleteAccountOnServer: async () => 'deleted', wipePhone: createAppWipePhone(app.services.openAppSync) },
          ({ kind }) => {
            setPhase(kind)
            // The Done button.
            if (kind === 'done') app.services.requestAppRestart()
          },
        )
        return { start: flow.confirm }
      },
    },
  }

  const cases = Object.entries(kindsOfWipe).flatMap(([name, kind]) =>
    (kind.mode === 'keepSession' ? stepsAfterSession : Object.values(steps)).map((step) => [name, step, kind] as const),
  )

  const marker = () => mockSecureItems.get('tothe100.wipe-pending.v1')
  const links = () => jest.requireActual<typeof ScreenLinks>('./screenLinks').appScreenLinks
  const watchRestarts = () => {
    const restarted = jest.fn(() => app.services.resetAppServices())
    app.services.onAppRestartRequested(restarted)
    return restarted
  }
  const expectEmptyPhone = async (mode: Sync.WipeMode) => {
    expect(marker()).toBeUndefined()
    expect(mockSqlFiles.size).toBe(0)
    expect(mockSecureItems.has('tothe100.database-key.v1')).toBe(false)
    expect(mockSecureItems.has('tothe100.app-lock.v1')).toBe(false)
    expect(mockSecureItems.has('tothe100.crash-reports.v1')).toBe(false)
    expect(mockSecureItems.has('tothe100.language.v1')).toBe(false)
    expect(mockFiles.has('file:///documents/crash-reports-on')).toBe(false)
    expect(mockSecureItems.has('tothe100.auth.count')).toBe(mode === 'keepSession')
    expect(links().isBlocked()).toBe(false)
    expect(wipeState().snapshot()).toEqual({ failedMode: null, isRetrying: false, mayEraseWait: false, needsRestart: false })
  }

  it('a wipe closes the export share sheet after the file is gone, and does not wait for it (RF-138)', async () => {
    await openAsOwner()
    const restarted = watchRestarts()
    // The sheet never closes: the wipe finishes all the same.
    mockShare.mockImplementation(() => new Promise<void>(() => undefined))
    let filesAtClose: number | null = null
    mockCloseShare.mockImplementation(() => void (filesAtClose ??= mockFiles.size))
    void startExport()
    await settleUntil(() => mockShare.mock.calls.length === 1)
    expect(mockFiles.size).toBe(1)
    await signOutFlow('signOut', () => undefined).start()
    await settleUntil(() => restarted.mock.calls.length === 1)
    expect(restarted).toHaveBeenCalledTimes(1)
    expect(filesAtClose).toBe(0)
    expect(marker()).toBeUndefined()
  })

  it('an export still being prepared when a wipe runs writes no file and opens no sheet (RF-138)', async () => {
    await openAsOwner()
    const { held, release } = hold((request) => request.includes('/export-data'))
    networkHold = held
    const written = jest.spyOn(mockFiles, 'set')
    const work = startExport()
    await settleUntil(() => held.wasReached)
    await signOutFlow('signOut', () => undefined).start()
    release()
    expect(await work).toBe('failed')
    expect(written).not.toHaveBeenCalled()
    expect(mockShare).not.toHaveBeenCalled()
    written.mockRestore()
  })

  it('another language never changes or repeats an agreement: the row still says which text was agreed to', async () => {
    mockSecureItems.set('tothe100.language.v1', 'az')
    await openAsOwner()
    const languageNow = () => jest.requireActual<typeof AppI18n>('./i18n').i18n.language
    const gate = () => jest.requireActual<typeof AiConsentServices>('./aiConsentServices').appAiConsentGate()
    const { market } = await gate().healthText()
    await gate().answerHealth({ granted: true, market, language: languageNow() })
    await gate().decide(true, languageNow(), market)
    const rows = () => everyRow('SELECT purpose, version, granted, language FROM consents ORDER BY rowid')
    const agreed = rows()
    expect(agreed.slice(-2)).toEqual([
      ['healthProcessing', expect.stringMatching(/^\d+\.\d+-eu$/), 1, 'az'],
      ['aiLogging', expect.stringMatching(/^\d+\.\d+-eu$/), 1, 'az'],
    ])

    await jest.requireActual<typeof AppI18n>('./i18n').appLanguage.choose('ja')
    await settle()
    coldStart()
    expect(languageNow()).toBe('ja')
    await app.services.appAccountGate().refresh()
    expect(rows()).toEqual(agreed)
    expect(await gate().status()).toBe('granted')
    expect((await gate().healthSetting()).state).toBe('granted')
  })

  it.each([
    ['is saved again when a new setup begins', true, 'az'],
    ['is gone at the next start without one', false, 'en'],
  ])('the language stays on the screen after a wipe, and %s', async (_name, isSetupBegun, atNextStart) => {
    mockSecureItems.set('tothe100.language.v1', 'az')
    await openAsOwner()
    const languageNow = () => jest.requireActual<typeof AppI18n>('./i18n').i18n.language
    const restarted = watchRestarts()
    await signOutFlow('signOut', () => undefined).start()
    await settleUntil(() => restarted.mock.calls.length === 1)
    expect(mockSecureItems.has('tothe100.language.v1')).toBe(false)
    expect(languageNow()).toBe('az')

    const store = await app.services.openAppOnboardingStore()
    const { answers } = await store.load()
    if (isSetupBegun) await store.save({ answers, currentStep: 'consent', completed: false })
    await settle()
    coldStart()
    expect(languageNow()).toBe(atNextStart)
  })

  it.each(cases)('%s that failed at "%s" once finishes', async (_name, step, { mode, openPhone, startFlow }) => {
    await openPhone()
    const restarted = watchRestarts()
    mockSecureItems.set('tothe100.app-lock.v1', 'on')
    mockSecureItems.set('tothe100.language.v1', 'az')
    // A yes to crash reports (RF-196).
    mockSecureItems.set('tothe100.crash-reports.v1', 'yes')
    mockFiles.set('file:///documents/crash-reports-on', '')
    const phases: string[] = []
    const flow = startFlow((kind) => phases.push(kind))
    mockSteps.length = 0
    mockFailingStep = step

    await flow.start()
    expect(phases.at(-1)).toBe('working')
    expect(failedMode()).toBe(mode)
    expect(mockSteps.at(-1)).toBe(step)
    expect(marker()).toBe(mode)
    expect(links().isBlocked()).toBe(true)
    expect(restarted).not.toHaveBeenCalled()

    mockSteps.length = 0
    await retry()
    expect(phases).not.toContain('failed')
    expect(mockSteps).toEqual(expect.arrayContaining([steps.file, steps.key, steps.reminders, steps.settings]))
    expect(mockSteps.at(-1)).toBe(steps.marker)
    expect(restarted).toHaveBeenCalledTimes(1)
    await expectEmptyPhone(mode)
    // The app starts on a new, empty database.
    const db = await app.services.openAppDatabase()
    expect(await db.getAll('SELECT * FROM consents')).toEqual([])
    await settle()
  })

  // A deletion whose answer never came, and the account turns out to be gone.
  const openWithDeletedAccount = async () => {
    await openAsOwner()
    const receipt = { receipt: 'B'.repeat(43), userId: 'user-a', createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() }
    mockSecureItems.set(jest.requireActual('@tothe100/platform-sync').deletionReceiptStorageKey, JSON.stringify(receipt))
    serveWith(async (input, init) => (String(input).endsWith('/account-deletion-status') ? answer({ status: 'deleted' }) : network(input, init)))
    return app.services.openAppSync()
  }

  it.each(stepsAfterSession)('the check at the front finishes a deletion that failed at "%s", also offline', async (step) => {
    const sync = await openWithDeletedAccount()
    mockFailingStep = step
    expect(await sync.checkPendingAccountDeletion()).toBe('notDeleted')
    expect(marker()).toBe('deleteAccount')
    isOffline = true
    mockPhone.isOnline = false
    expect(await sync.checkPendingAccountDeletion()).toBe('deleted')
    app.services.resetAppServices()
    await expectEmptyPhone('deleteAccount')
  })

  it('"Keep my account" finishes a deletion that failed after the database was closed', async () => {
    const sync = await openWithDeletedAccount()
    mockFailingStep = steps.file
    await expect(sync.keepAccount()).rejects.toThrow('Failed: delete the file')
    expect(marker()).toBe('deleteAccount')
    expect(await sync.keepAccount()).toBe('deleted')
    app.services.resetAppServices()
    await expectEmptyPhone('deleteAccount')
  })

  it('the check at the front leaves a failed sign-out to its own screen', async () => {
    const sync = await openWithDeletedAccount()
    mockFailingStep = steps.file
    await expect(sync.wipe('signOut')).rejects.toThrow('Failed: delete the file')
    mockSteps.length = 0
    await expect(sync.checkPendingAccountDeletion()).rejects.toThrow('closed resource')
    expect(mockSteps).toEqual([])
    expect(marker()).toBe('signOut')
  })

  it('after a failed wipe nothing is read from Health and no pass runs, also with the database still open (RF-145)', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    const { healthAdapter, healthReader } = app.services.createAppOnboardingServices()
    const range = { dateKeys: ['2026-12-20'], start: new Date(2026, 11, 20), end: new Date(2026, 11, 21) }
    await healthAdapter.readDailySteps(range)
    expect(mockReadSteps).toHaveBeenCalled()
    mockFailingStep = steps.session
    await expect(sync.wipe('signOut')).rejects.toThrow()
    mockReadSteps.mockClear()
    requests.length = 0
    expect(await healthAdapter.readDailySteps(range)).toEqual([{ date: '2026-12-20', steps: null }])
    // Connected data hears that it was held back.
    await expect(healthReader(() => true).readDailySteps(range)).rejects.toThrow('Health is held back')
    sync.request('foreground')
    jest.advanceTimersByTime(60_000)
    await settle()
    expect(mockReadSteps).not.toHaveBeenCalled()
    expect(dataCalls()).toEqual([])
  })

  it('the app reads Health only with the health agreement, which the phone keeps itself (RF-241)', async () => {
    await openAsOwner()
    const { storeHealthDecision } = jest.requireActual('./healthConsentTestHarness')
    const { healthAdapter, healthReader } = app.services.createAppOnboardingServices()
    await healthAdapter.readDailySteps(range)
    await healthReader(() => true).readDailySteps(range)
    expect(mockReadSteps).toHaveBeenCalledTimes(2)
    await storeHealthDecision(await app.services.openAppDatabase(), { market: 'eu', granted: false, recordedAt: '2026-12-02T10:00:00.000Z' })
    expect(await healthAdapter.readDailySteps(range)).toEqual([{ date: dayKey, steps: null }])
    await expect(healthReader(() => true).readDailySteps(range)).rejects.toThrow('Health is held back')
    expect(mockReadSteps).toHaveBeenCalledTimes(2)
  })

  it('Profile’s card of details from the health app is off: the app has no way to read them; the one switch gives it', async () => {
    await openAsOwner()
    expect(app.services.createAppOnboardingServices().profileFromHealth).toBeUndefined()
    jest.doMock('./consts/profileFromHealth', () => ({ isProfileFromHealthOn: true, profileFromHealthWaitMs: 1000 }))
    try {
      await openAsOwner()
      const { profileFromHealth } = app.services.createAppOnboardingServices()
      const find = () => profileFromHealth!.find(['heightCm'], () => true)
      const db = await app.services.openAppDatabase()
      expect(await find()).toEqual({ details: { birthYear: null, sex: null, heightCm: 168, wheelchair: null }, healthEraseCount: 0 })
      await db.run("DELETE FROM sync_state WHERE key = 'firstFullPullFor'")
      expect(await find()).toBeNull()
      await db.run("INSERT INTO sync_state (key, value) VALUES ('firstFullPullFor', 'user-a')")
      await expect(profileFromHealth!.noteNotSaved('heightCm', 7)).rejects.toMatchObject({ code: 'healthErased' })
      await profileFromHealth!.noteNotSaved('heightCm', 0)
      expect(await find()).toBeNull()
    } finally {
      jest.dontMock('./consts/profileFromHealth')
      coldStart()
    }
  })

  it('recorded workouts are off: the app gives the score no way to read them; the one switch does', async () => {
    await openAsOwner()
    expect(app.services.createAppOnboardingServices().readWorkouts).toBeUndefined()
    expect(app.services.createAppOnboardingServices().healthAgreementDays).toBeUndefined()
    jest.doMock('./consts/recordedWorkouts', () => ({ areRecordedWorkoutsOn: true }))
    try {
      coldStart()
      expect(app.services.createAppOnboardingServices().readWorkouts).toBeInstanceOf(Function)
      // The days of the health agreement, and every change of them.
      await openAsOwner()
      const { healthAgreementDays } = app.services.createAppOnboardingServices()
      expect(await healthAgreementDays!.read()).toEqual({ firstYes: '2026-12-01', pauses: [] })
      const onChange = jest.fn()
      const stop = healthAgreementDays!.onChange(onChange)
      app.services.appHealthConsentChanges.notify()
      expect(onChange).toHaveBeenCalledTimes(1)
      stop()
    } finally {
      jest.dontMock('./consts/recordedWorkouts')
      coldStart()
    }
  })

  it('a wipe whose marker can’t be written: no pass runs any more, and Try again finishes it (RF-145)', async () => {
    await openAsOwner()
    const restarted = watchRestarts()
    const sync = await app.services.openAppSync()
    mockFailingStep = 'write the marker'
    await expect(sync.wipe('signOut')).rejects.toThrow('Failed: write the marker')
    expect(failedMode()).toBe('signOut')
    requests.length = 0
    sync.request('foreground')
    jest.advanceTimersByTime(60_000)
    await settle()
    expect(dataCalls()).toEqual([])
    await retry()
    expect(restarted).toHaveBeenCalledTimes(1)
    await expectEmptyPhone('signOut')
  })

  it('a second try while one runs joins it, so it can’t delete the new database', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    mockFailingStep = steps.file
    await expect(sync.wipe('deleteAccount')).rejects.toThrow('Failed: delete the file')
    mockSteps.length = 0
    await Promise.all([sync.wipe('deleteAccount'), sync.wipe('deleteAccount'), sync.checkPendingAccountDeletion().catch(() => undefined)])
    expect(mockSteps.filter((step) => step === steps.file)).toHaveLength(1)
  })

  // The check at the front, waiting for the server's "deleted" until `release`.
  const checkHeldAtTheServer = async () => {
    const sync = await openWithDeletedAccount()
    const { held, release } = hold(() => true)
    const answers = serve
    serveWith(async (input, init) => {
      if (String(input).endsWith('/account-deletion-status')) await mockWaitFor(held, '')
      return answers(input, init)
    })
    const check = sync.checkPendingAccountDeletion()
    await settleUntil(() => held.wasReached)
    return { sync, check, release }
  }

  it('a check that hears "deleted" after a sign-out has finished leaves the next person’s app alone', async () => {
    const { sync, check, release } = await checkHeldAtTheServer()
    await sync.wipe('signOut')
    app.services.resetAppServices()
    const db = await app.services.openAppDatabase()
    await db.run("INSERT INTO sync_state (key, value) VALUES ('written', '1')")
    storeSession(sessionOf('user-b'))
    mockSteps.length = 0
    release()
    expect(await check).toBe('notDeleted')
    expect(mockSteps).toEqual([])
    expect(marker()).toBeUndefined()
    expect(links().isBlocked()).toBe(false)
    expect(mockSecureItems.has('tothe100.auth.count')).toBe(true)
    expect(await db.getFirst("SELECT value FROM sync_state WHERE key = 'written'")).toEqual({ value: '1' })
  })

  it('a check that hears "deleted" while a sign-out runs leaves the restart to that screen', async () => {
    const { sync, check, release } = await checkHeldAtTheServer()
    const { held, release: letDelete } = hold((what) => what === 'delete the file')
    mockSqlHold = held
    mockSteps.length = 0
    const signingOut = sync.wipe('signOut')
    await settleUntil(() => held.wasReached)
    release()
    await settle()
    letDelete()
    await signingOut
    expect(await check).toBe('notDeleted')
    expect(mockSteps.filter((step) => step === steps.file)).toHaveLength(1)
  })

  it('a failed deletion stays a deletion when the person then signs out, and keeps no health erase', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    await sync.scheduler.settled()
    isOffline = true
    mockPhone.isOnline = false
    expect(await sync.deleteHealthData()).toMatchObject({ server: 'pending' })
    mockFailingStep = steps.session
    await expect(sync.wipe('deleteAccount')).rejects.toThrow()
    // Fails once more, so the marker can be read.
    mockFailingStep = steps.file
    await expect(sync.wipe('signOut')).rejects.toThrow('Failed: delete the file')
    expect(marker()).toBe('deleteAccount')
    await sync.wipe('signOut')
    expect(marker()).toBeUndefined()
    expect(JSON.parse(mockSecureItems.get(carriedHealthEraseKey) ?? '[]')).toEqual([])
  })

  it('a mismatch delete after a failed deletion keeps the new account signed in', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    mockFailingStep = steps.close
    await expect(sync.wipe('deleteAccount')).rejects.toThrow('Failed: close')
    storeSession(sessionOf('user-b'))
    await sync.wipe('keepSession')
    app.services.resetAppServices()
    await expectEmptyPhone('keepSession')
  })

  it.each(['signOut', 'keepSession', 'deleteAccount'] as const)('%s that worked, but whose restart failed once: asked again, the app starts again and nothing more is deleted (RF-139)', async (mode) => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    await sync.wipe(mode)
    const stopFailing = app.services.onAppRestartRequested(() => {
      throw new Error('The restart failed')
    })
    await expect(app.services.restartAfterWipe()).rejects.toThrow('The restart failed')
    expect(links().isBlocked()).toBe(true)
    stopFailing()
    const restarted = watchRestarts()
    mockSteps.length = 0
    await sync.wipe(mode)
    await app.services.restartAfterWipe()
    expect(restarted).toHaveBeenCalledTimes(1)
    expect(mockSteps).toEqual([])
    await expectEmptyPhone(mode)
  })

  it('a restart asked for by a screen and by the root layout is made once, with the notice of the wipe itself (RF-145)', async () => {
    await openAsOwner()
    const restarted = jest.fn()
    app.services.onAppRestartRequested(restarted)
    await (await app.services.openAppSync()).wipe('deleteAccount')
    await Promise.all([app.services.restartAfterWipe(), app.services.restartAfterWipe()])
    app.services.requestAppRestart()
    expect(restarted).toHaveBeenCalledTimes(1)
    expect(mockSecureItems.has('tothe100.deleted-notice.v1')).toBe(true)
    expect(mockSecureItems.has('tothe100.welcome-notice.v1')).toBe(false)

    app.services.resetAppServices()
    await app.services.restartAfterWipe()
    expect(restarted).toHaveBeenCalledTimes(1)
  })

  // The open screens close before the app starts again, so Home is in front for a moment with the closed database.
  it.each(['signOut', 'keepSession', 'deleteAccount'] as const)('%s: until the app has reset, Home reads nothing from the closed database (RF-311)', async (mode) => {
    await openAsOwner()
    const home = app.services.createAppOnboardingServices()
    expect(home.lastAppOpenDay?.isStopped?.()).toBe(false)
    await (await app.services.openAppSync()).wipe(mode)
    await expect(home.healthAnswersDiffer?.read()).resolves.toEqual([])
    expect(home.lastAppOpenDay?.isStopped?.()).toBe(true)

    app.services.resetAppServices()
    await app.services.appAccountGate().refresh()
    expect(home.lastAppOpenDay?.isStopped?.()).toBe(false)
    await expect(home.healthAnswersDiffer?.read()).resolves.toEqual([])
    await expect(home.lastAppOpenDay?.read()).resolves.toBeNull()
  })

  it('without a wipe, a read for Home that fails still fails (RF-311)', async () => {
    await openAsOwner()
    const home = app.services.createAppOnboardingServices()
    await (await app.services.openAppDatabase()).close()
    await expect(home.healthAnswersDiffer?.read()).rejects.toThrow('closed resource')
    await expect(home.lastAppOpenDay?.read()).rejects.toThrow('closed resource')
  })

  describe('a notice of an earlier wipe is still in the keychain (RF-143)', () => {
    const deletedKey = 'tothe100.deleted-notice.v1'
    const welcomeKey = 'tothe100.welcome-notice.v1'
    const storedNotices = () => [...mockSecureItems].filter(([key]) => key === deletedKey || key === welcomeKey)
    const leaveOldNotices = () => {
      mockSecureItems.set(deletedKey, '1')
      mockSecureItems.set(welcomeKey, 'signedOut')
    }
    const ownNotice = [
      ['signOut', [welcomeKey, 'signedOut']],
      ['keepSession', [welcomeKey, 'mismatchDone']],
      ['deleteAccount', [deletedKey, '1']],
    ] as const

    it.each(ownNotice)('%s: Welcome gets only the notice of this wipe', async (mode, notice) => {
      await openAsOwner()
      leaveOldNotices()
      watchRestarts()
      await (await app.services.openAppSync()).wipe(mode)
      expect(storedNotices()).toEqual([])
      await app.services.restartAfterWipe()
      expect(storedNotices()).toEqual([notice])
    })

    it.each(ownNotice)('%s finished by the next start: Welcome gets only the notice of this wipe', async (mode, notice) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockSecureItems.set('tothe100.wipe-pending.v1', mode)
      leaveOldNotices()
      coldStart()
      await app.services.openAppDatabase()
      expect(marker()).toBeUndefined()
      expect(storedNotices()).toEqual([notice])
    })

    it.each([deletedKey, welcomeKey])('a deletion that can not remove %s stays unfinished: the failed screen, and the next start finishes it (RF-145)', async (key) => {
      await openAsOwner()
      leaveOldNotices()
      mockFailingStep = `remove ${key}`
      await expect((await app.services.openAppSync()).wipe('deleteAccount')).rejects.toThrow('Failed: remove')
      expect(failedMode()).toBe('deleteAccount')
      expect(marker()).toBe('deleteAccount')
      app.services.appLifecycle.onBackground()
      coldStart()
      await app.services.openAppDatabase()
      expect(marker()).toBeUndefined()
      expect(storedNotices()).toEqual([[deletedKey, '1']])
    })
  })

  it('a deletion whose database does not open: the failed screen, and Try again finishes it (RF-145)', async () => {
    await openAsOwner()
    const restarted = watchRestarts()
    const { createAppWipePhone } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
    await expect(createAppWipePhone(async () => Promise.reject(new Error('locked')))()).rejects.toThrow('locked')
    expect(failedMode()).toBe('deleteAccount')
    expect(links().isBlocked()).toBe(true)
    await retry()
    expect(restarted).toHaveBeenCalledTimes(1)
    await expectEmptyPhone('deleteAccount')
  })

  // RF-183: while a "Delete my health information" may still have to be sent, no text says that deleting the app helps.
  describe('a health deletion that may still have to be sent', () => {
    const otherNote = JSON.stringify([{ owner: 'someone-else', at: '2026-12-01T10:00:00.000Z' }])
    const mayWait = () => wipeState().snapshot().mayEraseWait
    const welcomeSays = async () => app.services.createAppOnboardingServices().mayEraseWait?.()
    const deleteOffline = async () => {
      const sync = await app.services.openAppSync()
      await sync.scheduler.settled()
      isOffline = true
      expect(await sync.deleteHealthData()).toMatchObject({ server: 'pending' })
    }
    const kinds = Object.entries(kindsOfWipe)
    const failOnce = async ({ startFlow }: Kind) => {
      mockFailingStep = steps.file
      await startFlow(() => undefined).start()
    }

    it.each(kinds)('nothing waits: %s that fails says so, and Welcome too', async (_name, kind) => {
      await kind.openPhone()
      watchRestarts()
      await failOnce(kind)
      expect(failedMode()).toBe(kind.mode)
      expect(mayWait()).toBe(false)
      await retry()
      expect(failedMode()).toBeNull()
      expect(await welcomeSays()).toBe(false)
    })

    it.each(kinds)('deleted offline, then %s fails: it waits, except for a deleted account', async (_name, kind) => {
      await openAsOwner()
      await deleteOffline()
      isOffline = false
      if (kind.mode === 'keepSession') {
        serveWith((input, init) => (String(input).includes('/erase_my_health_data') ? Promise.reject(new TypeError('Network request failed')) : network(input, init)))
        expect(await signInByEmail()).toBe('otherAccount')
        await settle()
      } else isOffline = true
      watchRestarts()
      await failOnce(kind)
      expect(failedMode()).toBe(kind.mode)
      expect(mayWait()).toBe(kind.mode !== 'deleteAccount')
      await retry()
      expect(failedMode()).toBeNull()
      expect(await welcomeSays()).toBe(kind.mode !== 'deleteAccount')
    })

    const notes = kinds.flatMap(([name, kind]) => [[name, 'another account’s note', otherNote, kind], [name, 'a damaged note', 'damaged', kind], [name, 'one damaged entry', '[{"owner":"a"}]', kind]] as const)
    it.each(notes)('%s, %s: it may wait', async (_name, _what, note, kind) => {
      await kind.openPhone()
      mockSecureItems.set(carriedHealthEraseKey, note)
      watchRestarts()
      await failOnce(kind)
      expect(failedMode()).toBe(kind.mode)
      expect(mayWait()).toBe(true)
      await retry()
      expect(failedMode()).toBeNull()
      expect(await welcomeSays()).toBe(true)
    })

    it.each(['signOut', 'deleteAccount'] as const)('the database can’t say whether one waits: %s', async (mode) => {
      await openAsOwner()
      const sync = await app.services.openAppSync()
      await sync.scheduler.settled()
      const db = await app.services.openAppDatabase()
      jest.spyOn(db, 'getFirst').mockRejectedValue(new Error('disk'))
      watchRestarts()
      mockFailingStep = steps.file
      await expect(sync.wipe(mode)).rejects.toThrow()
      expect(mockSecureItems.has(carriedHealthEraseKey)).toBe(false)
      // A deleted account has nothing left to erase.
      expect(mayWait()).toBe(mode === 'signOut')
      await retry()
      expect(failedMode()).toBeNull()
      expect(await welcomeSays()).toBe(mode === 'signOut')
    })

    it('the note can’t be written: the sign-out fails, and it may wait', async () => {
      await openAsOwner()
      await deleteOffline()
      mockFailingStep = 'write the note'
      await signOutFlow('signOut', () => undefined).start()
      expect(failedMode()).toBe('signOut')
      expect(mayWait()).toBe(true)
    })

    it.each([
      [null, false],
      [otherNote, true],
    ])('at the app start, the note is %s', async (note, expected) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockSecureItems.set('tothe100.wipe-pending.v1', 'signOut')
      if (note) mockSecureItems.set(carriedHealthEraseKey, note)
      coldStart()
      mockFailingStep = steps.file
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      expect(failedMode()).toBe('signOut')
      expect(mayWait()).toBe(expected)
    })

    it.each([
      [null, false],
      [otherNote, true],
    ])('a deletion whose database does not open, the note is %s', async (note, expected) => {
      await openAsOwner()
      if (note) mockSecureItems.set(carriedHealthEraseKey, note)
      const { createAppWipePhone } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
      await expect(createAppWipePhone(async () => Promise.reject(new Error('locked')))()).rejects.toThrow('locked')
      expect(failedMode()).toBe('deleteAccount')
      expect(mayWait()).toBe(expected)
    })

    it('a note from an earlier run of the app, or a damaged one: Welcome’s lines are the shorter ones', async () => {
      await openAsOwner()
      expect(await welcomeSays()).toBe(false)
      for (const note of [otherNote, 'damaged']) {
        mockSecureItems.set(carriedHealthEraseKey, note)
        expect(await welcomeSays()).toBe(true)
      }
    })

    it('no note, but one waits in the open database, or it can’t be read', async () => {
      await openAsOwner()
      expect(await app.services.mayHealthEraseWait()).toBe(false)
      await deleteOffline()
      expect(mockSecureItems.has(carriedHealthEraseKey)).toBe(false)
      expect(await app.services.mayHealthEraseWait()).toBe(true)
      isOffline = false
      await (await app.services.openAppSync()).syncNow()
      expect(await app.services.mayHealthEraseWait()).toBe(false)
      jest.spyOn(await app.services.openAppDatabase(), 'getFirst').mockRejectedValue(new Error('disk'))
      expect(await app.services.mayHealthEraseWait()).toBe(true)
    })
  })

  // RF-158: every wipe takes the meal photo files with it. One that can't be deleted doesn't stop it, and is not kept quiet.
  describe('at the app start (RF-145)', () => {
    const idle = { failedMode: null, isRetrying: false, mayEraseWait: false, needsRestart: false }
    const builds = [['with a backend', true], ['phone-only', false]] as const
    const notices = {
      signOut: ['tothe100.welcome-notice.v1', 'signedOut'],
      keepSession: ['tothe100.welcome-notice.v1', 'mismatchDone'],
      deleteAccount: ['tothe100.deleted-notice.v1', '1'],
    } as const
    const isMarkedNotice = (mode: keyof typeof notices) => mockSecureItems.get(notices[mode][0]) === notices[mode][1]

    // A phone with someone's information, closed before its wipe had finished.
    const startUnfinished = async (hasBackend: boolean, mode: Sync.WipeMode | null) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      if (mode) mockSecureItems.set('tothe100.wipe-pending.v1', mode)
      mockSecureItems.set('tothe100.app-lock.v1', 'on')
      mockBuild.hasBackend = hasBackend
      coldStart()
      mockEvents.length = 0
      return watchRestarts()
    }
    const databaseOpens = () => mockEvents.filter((event) => event === 'database opened').length

    const startCases = builds.flatMap(([build, hasBackend]) =>
      (Object.keys(notices) as (keyof typeof notices)[]).flatMap((mode) =>
        [steps.file, steps.key, steps.reminders, steps.settings, steps.marker].map((step) => [build, mode, step, hasBackend] as const),
      ),
    )
    it.each(startCases)('%s, %s fails twice at "%s": its failed screen each time, then Try again finishes it', async (_build, mode, step, hasBackend) => {
      const restarted = await startUnfinished(hasBackend, mode)
      mockFailingStep = step
      await expect(app.services.openAppDatabase()).rejects.toThrow(`Failed: ${step}`)
      expect(failedMode()).toBe(mode)
      expect(links().isBlocked()).toBe(true)
      mockFailingStep = step
      await retry()
      expect(failedMode()).toBe(mode)
      expect(marker()).toBe(mode)
      expect(restarted).not.toHaveBeenCalled()

      await retry()
      await settle()
      if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(marker()).toBeUndefined()
      expect(isMarkedNotice(mode)).toBe(true)
      expect(wipeState().snapshot()).toEqual(idle)
      expect(links().isBlocked()).toBe(false)
      const opened = databaseOpens()
      const db = await app.services.openAppDatabase()
      expect(await db.getAll('SELECT * FROM consents')).toEqual([])
      // A second connection would stay open, and the next wipe could not delete the file.
      expect(databaseOpens()).toBe(opened)
      await (await app.services.openAppSync()).wipe('signOut')
      expect(mockSqlFiles.size).toBe(0)
    })

    it.each(builds)('%s: the marker can not be read: no wipe is named, and once it can, everything is still there', async (_build, hasBackend) => {
      const restarted = await startUnfinished(hasBackend, null)
      mockKeychain.hidesWipeMarker = true
      await expect(app.services.openAppDatabase()).rejects.toThrow('keychain')
      expect(failedMode()).toBe('unknown')
      expect(links().isBlocked()).toBe(true)
      await retry()
      expect(failedMode()).toBe('unknown')
      mockKeychain.hidesWipeMarker = false
      await retry()
      await settle()
      if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(wipeState().snapshot()).toEqual(idle)
      expect(links().isBlocked()).toBe(false)
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).not.toEqual([])
      for (const mode of ['signOut', 'deleteAccount'] as const) expect(mockSecureItems.has(notices[mode][0])).toBe(false)
    })

    it('the marker can be read again and names a deletion: its own screen', async () => {
      await startUnfinished(false, 'deleteAccount')
      mockKeychain.hidesWipeMarker = true
      await expect(app.services.openAppDatabase()).rejects.toThrow('keychain')
      mockKeychain.hidesWipeMarker = false
      mockFailingStep = steps.file
      await retry()
      expect(failedMode()).toBe('deleteAccount')
      mockKeychain.hidesWipeMarker = true
      await retry()
      expect(failedMode()).toBe('deleteAccount')
    })

    it.each(builds)('%s: no wipe is unfinished and the database does not open: no failed screen', async (_build, hasBackend) => {
      await startUnfinished(hasBackend, null)
      mockDatabaseOpen.fails = true
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      expect(wipeState().snapshot()).toEqual(idle)
      expect(links().isBlocked()).toBe(false)
    })

    it('Try again finishes the wipe but the new database does not open: the error screens that exist, not "still on this phone"', async () => {
      await startUnfinished(false, 'signOut')
      mockFailingStep = steps.file
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      mockDatabaseOpen.fails = true
      await retry()
      expect(marker()).toBeUndefined()
      expect(wipeState().snapshot()).toEqual(idle)
      expect(links().isBlocked()).toBe(false)
    })

    it.each(stepsAfterSession.concat(steps.session))('the start finds the account deleted and its wipe fails at "%s": Try again finishes it in the same run', async (step) => {
      await openWithDeletedAccount()
      app.services.appLifecycle.onBackground()
      coldStart()
      const restarted = watchRestarts()
      mockFailingStep = step
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      expect(failedMode()).toBe('deleteAccount')
      await retry()
      await settle()
      if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(marker()).toBeUndefined()
      expect(isMarkedNotice('deleteAccount')).toBe(true)
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).toEqual([])
    })

    it('the start finds the account deleted and the marker can’t be written: the next try still deletes the file', async () => {
      await openWithDeletedAccount()
      app.services.appLifecycle.onBackground()
      coldStart()
      mockFailingStep = 'write the marker'
      await expect(app.services.openAppDatabase()).rejects.toThrow('Failed: write the marker')
      expect(wipeState().snapshot()).toEqual(idle)
      const db = await app.services.openAppDatabase()
      expect(await db.getAll('SELECT * FROM consents')).toEqual([])
      expect(marker()).toBeUndefined()
      expect(isMarkedNotice('deleteAccount')).toBe(true)
    })

    it('after a failed start nothing is read from Health and nothing is sent', async () => {
      await startUnfinished(true, 'signOut')
      const { healthAdapter } = app.services.createAppOnboardingServices()
      mockFailingStep = steps.file
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      mockReadSteps.mockClear()
      requests.length = 0
      void healthAdapter.readDailySteps(range).catch(() => undefined)
      jest.advanceTimersByTime(60_000)
      await settle()
      expect(mockReadSteps).not.toHaveBeenCalled()
      expect(dataCalls()).toEqual([])
    })
  })

  // RF-191: a phone restored from a backup has the database, but not its key.
  describe('the database is there and its key is gone', () => {
    const databaseKey = 'tothe100.database-key.v1'
    const builds = [['with a backend', true], ['phone-only', false]] as const
    const startOver = () => app.services.startOverWithoutKey()
    const savedConsents = () => everyRow('SELECT * FROM consents').length
    const startWithoutKey = async (hasBackend = true) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockSecureItems.delete(databaseKey)
      mockBuild.hasBackend = hasBackend
      coldStart()
      const restarted = watchRestarts()
      await expect(app.services.openAppDatabase()).rejects.toMatchObject({ code: 'keyMissing' })
      return restarted
    }

    it.each(['works', 'fails'])('the database is left out of backups before anything opens it, also an unfinished wipe; it opens when that %s', async (how) => {
      const { modules } = (globalThis as unknown as { expo: { modules: Record<string, { excludeFolder: (uri: string) => Promise<void> }> } }).expo
      const before = modules.BackupExclusion
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      modules.BackupExclusion = {
        excludeFolder: async (uri) => {
          await settle(1)
          mockEvents.push(`left out ${uri}`)
          if (how === 'fails') throw new Error('not allowed')
        },
      }
      try {
        mockSecureItems.set('tothe100.wipe-pending.v1', 'signOut')
        coldStart()
        mockEvents.length = 0
        await app.services.openAppDatabase()
        const events = mockEvents.filter((event) => /^left out|^database/.test(event))
        expect(events).toEqual(['left out file:///documents/SQLite', 'database opened', 'database opened'])
      } finally {
        if (before) modules.BackupExclusion = before
        warn.mockRestore()
      }
    })

    it.each(builds)('%s: it says so, and nothing is deleted or replaced, however often Try again is tapped', async (_build, hasBackend) => {
      await startWithoutKey(hasBackend)
      for (let tap = 0; tap < 3; tap += 1) {
        expect(failedMode()).toBe('keyMissing')
        await retry()
      }
      expect(failedMode()).toBe('keyMissing')
      expect(links().isBlocked()).toBe(true)
      expect(savedConsents()).toBeGreaterThan(0)
      expect(mockSecureItems.has(databaseKey)).toBe(false)
      expect(marker()).toBeUndefined()
      expect(mockSteps).not.toContain(steps.file)
    })

    it.each(builds)('%s: once confirmed, the app starts again with an empty database and nobody signed in', async (_build, hasBackend) => {
      const restarted = await startWithoutKey(hasBackend)
      await startOver()
      await settle()
      if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(wipeState().snapshot().failedMode).toBeNull()
      expect(links().isBlocked()).toBe(false)
      expect(marker()).toBeUndefined()
      expect(mockSecureItems.has(databaseKey)).toBe(true)
      expect(mockSecureItems.has('tothe100.welcome-notice.v1')).toBe(false)
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).toEqual([])
      if (hasBackend) expect(await app.services.isSignedIn()).toBe(false)
    })

    it.each(builds)('%s: a key that can not be read right now never offers a deletion, also when it was missing before', async (_build, hasBackend) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockBuild.hasBackend = hasBackend
      coldStart()
      mockKeychain.hidesDatabaseKey = true
      await expect(app.services.openAppDatabase()).rejects.toThrow('keychain')
      expect(failedMode()).toBeNull()
      await startOver()
      expect(marker()).toBeUndefined()
      expect(savedConsents()).toBeGreaterThan(0)

      mockKeychain.hidesDatabaseKey = false
      const key = mockSecureItems.get(databaseKey) ?? ''
      mockSecureItems.delete(databaseKey)
      await expect(app.services.openAppDatabase()).rejects.toMatchObject({ code: 'keyMissing' })
      expect(failedMode()).toBe('keyMissing')
      mockSecureItems.set(databaseKey, key)
      mockKeychain.hidesDatabaseKey = true
      await startOver()
      expect(failedMode()).toBeNull()
      expect(marker()).toBeUndefined()
      expect(savedConsents()).toBeGreaterThan(0)
    })

    it('the whole keychain can not be read on Try again: the screen that offers a deletion goes', async () => {
      await startWithoutKey()
      mockKeychain.hidesWipeMarker = true
      await retry()
      expect(failedMode()).toBe('unknown')
    })

    describe('a short Keystore fault on Android', () => {
      const asAndroid = () => {
        const { Platform } = jest.requireActual<typeof ReactNative>('react-native')
        jest.replaceProperty(Platform, 'OS', 'android')
        ignoreSupabaseOwnListener()
        // supabase-js logs the session it can't read.
        logged = jest.spyOn(console, 'error').mockImplementation(() => undefined)
      }
      let logged: jest.SpyInstance | undefined
      afterEach(() => logged?.mockRestore())
      const items = () => [...mockSecureItems].filter(([key]) => !key.includes('keystore-test'))

      it.each([
        ['with the key there', undefined],
        ['with an unfinished wipe', 'signOut'],
      ])('%s: "can’t open right now", no offer to delete, and all is there when it is over', async (_name, wipe) => {
        await openAsOwner()
        app.services.appLifecycle.onBackground()
        if (wipe) mockSecureItems.set('tothe100.wipe-pending.v1', wipe)
        coldStart()
        asAndroid()
        const before = items()
        mockKeychain.isKeystoreFaulty = true
        await expect(app.services.openAppDatabase()).rejects.toMatchObject({ code: 'secureStoreUnavailable' })
        await settle()
        expect(failedMode()).toBe('unknown')
        expect(mockTouchedInFault).toEqual([])
        expect(items()).toEqual(before)
        expect(savedConsents()).toBeGreaterThan(0)

        mockKeychain.isKeystoreFaulty = false
        const db = await app.services.openAppDatabase()
        expect(await db.getAll('SELECT * FROM consents')).toHaveLength(wipe ? 0 : 1)
      })

      it('when the person confirms "Delete and start again": nothing is deleted, and the offer goes', async () => {
        await startWithoutKey()
        asAndroid()
        const before = items()
        mockKeychain.isKeystoreFaulty = true
        await startOver()
        await settle()
        expect(failedMode()).toBe('unknown')
        expect(mockTouchedInFault).toEqual([])
        expect(items()).toEqual(before)
        expect(mockSteps).not.toContain(steps.file)
        expect(savedConsents()).toBeGreaterThan(0)
      })
    })

    it('the key is back when the person confirms: nothing is deleted and the app opens', async () => {
      await openAsOwner()
      const key = mockSecureItems.get(databaseKey) ?? ''
      app.services.appLifecycle.onBackground()
      mockSecureItems.delete(databaseKey)
      coldStart()
      await expect(app.services.openAppDatabase()).rejects.toMatchObject({ code: 'keyMissing' })
      mockSecureItems.set(databaseKey, key)
      await startOver()
      expect(marker()).toBeUndefined()
      expect(mockSteps).not.toContain(steps.file)
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).not.toEqual([])
    })

    it('confirmed while a start still runs: the deletion happens once, in the start after it', async () => {
      await startWithoutKey()
      const running = app.services.openAppDatabase().catch(() => undefined)
      await startOver()
      await running
      await settle()
      expect(wipeState().snapshot().needsRestart).toBe(true)
      expect(mockSteps.filter((step) => step === steps.file)).toHaveLength(1)
    })

    it('the deletion fails: its own screen, and the next start of the app finishes it', async () => {
      await startWithoutKey()
      mockFailingStep = steps.file
      await startOver()
      expect(failedMode()).toBe('startOver')
      expect(marker()).toBe('startOver')
      coldStart()
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).toEqual([])
      expect(marker()).toBeUndefined()
      expect(mockSecureItems.has('tothe100.welcome-notice.v1')).toBe(false)
    })
  })

  // MOB-006. Nothing is deleted before the person has confirmed it and a second check on a new connection says the same.
  describe('the database is there and does not open', () => {
    const databaseKey = 'tothe100.database-key.v1'
    const damagedText = 'Error code 26: file is not a database'
    const startOver = () => app.services.startOverWithoutKey()
    const savedConsents = () => everyRow('SELECT * FROM consents').length
    type Fault = 'damaged' | 'a key in the wrong format' | 'needsUpdate' | 'phoneFull' | 'an I/O error'
    const breakIt: Record<Fault, () => unknown> = {
      damaged: () => void (mockDatabaseOpen.schemaError = damagedText),
      'a key in the wrong format': () => void mockSecureItems.set(databaseKey, 'not-a-key'),
      needsUpdate: () => mockSqlFiles.values().next().value?.exec('PRAGMA user_version = 999'),
      phoneFull: () => void (mockDatabaseOpen.schemaError = 'Error code 13: database or disk is full'),
      'an I/O error': () => void (mockDatabaseOpen.schemaError = 'Error code 10: disk I/O error'),
    }
    const startBroken = async (how: Fault, hasBackend = true) => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      breakIt[how]()
      mockBuild.hasBackend = hasBackend
      coldStart()
      const restarted = watchRestarts()
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      return restarted
    }
    const expectNothingDeleted = () => {
      expect(marker()).toBeUndefined()
      expect(mockSteps).not.toContain(steps.file)
      expect(savedConsents()).toBeGreaterThan(0)
      expect(mockSecureItems.has(databaseKey)).toBe(true)
    }

    it.each([
      ['damaged', 'damaged'],
      ['a key in the wrong format', 'damaged'],
      ['needsUpdate', 'needsUpdate'],
      ['phoneFull', 'phoneFull'],
      ['an I/O error', null],
    ] as const)('%s: its own screen, and nothing is deleted, however often Try again is tapped', async (how, mode) => {
      await startBroken(how)
      for (let tap = 0; tap < 3; tap += 1) {
        expect(failedMode()).toBe(mode)
        await retry()
        if (mode === null) await expect(app.services.openAppDatabase()).rejects.toThrow()
      }
      expect(failedMode()).toBe(mode)
      expectNothingDeleted()
    })

    it.each([
      ['damaged', true],
      ['damaged', false],
      ['a key in the wrong format', true],
    ] as const)('%s, confirmed (backend: %s): one deletion, then an empty app with nobody signed in', async (how, hasBackend) => {
      const restarted = await startBroken(how, hasBackend)
      await startOver()
      await settle()
      if (wipeState().snapshot().needsRestart) await app.services.restartAfterWipe()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(mockSteps.filter((step) => step === steps.file)).toHaveLength(1)
      expect(marker()).toBeUndefined()
      expect(wipeState().snapshot().failedMode).toBeNull()
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).toEqual([])
      if (hasBackend) expect(await app.services.isSignedIn()).toBe(false)
    })

    it('confirmed, but the second check can read it: nothing is deleted and the app opens', async () => {
      await startBroken('damaged')
      mockDatabaseOpen.schemaError = null
      await startOver()
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).not.toEqual([])
      expectNothingDeleted()
    })

    it.each<[string, () => void, 'phoneFull' | null]>([
      ['an I/O error', () => void (mockDatabaseOpen.schemaError = 'Error code 10: disk I/O error'), null],
      ['a full phone', () => void (mockDatabaseOpen.schemaError = 'Error code 13: database or disk is full'), 'phoneFull'],
      ['words without a number', () => void (mockDatabaseOpen.schemaError = 'file is not a database'), null],
      ['no SQLCipher', () => void (mockDatabaseOpen.fails = true), null],
      ['a key that can not be read', () => void (mockKeychain.hidesDatabaseKey = true), null],
    ])('confirmed, but the second check gives %s: no marker, nothing deleted, and the offer goes', async (_name, change, mode) => {
      await startBroken('damaged')
      change()
      await startOver()
      await settle()
      expect(failedMode()).toBe(mode)
      expectNothingDeleted()
    })

    it.each(['needsUpdate', 'phoneFull'] as const)('%s: "start over" does nothing, also when the file turns out damaged', async (how) => {
      await startBroken(how)
      mockDatabaseOpen.schemaError = damagedText
      mockEvents.length = 0
      await startOver()
      expect(mockEvents).not.toContain('database opened')
      expectNothingDeleted()
    })

    it('an unfinished wipe comes first: it is finished, and nobody is asked', async () => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockSecureItems.set('tothe100.wipe-pending.v1', 'signOut')
      mockDatabaseOpen.schemaError = damagedText
      coldStart()
      expect(await (await app.services.openAppDatabase()).getAll('SELECT * FROM consents')).toEqual([])
      expect(failedMode()).toBeNull()
      expect(marker()).toBeUndefined()
    })

    it('an unfinished wipe that fails keeps its own screen, not the damaged one', async () => {
      await openAsOwner()
      app.services.appLifecycle.onBackground()
      mockSecureItems.set('tothe100.wipe-pending.v1', 'deleteAccount')
      mockDatabaseOpen.schemaError = damagedText
      coldStart()
      mockFailingStep = steps.file
      await expect(app.services.openAppDatabase()).rejects.toThrow()
      expect(failedMode()).toBe('deleteAccount')
      await startOver()
      expect(marker()).toBe('deleteAccount')
    })

    it('a health erase that waits in secure storage survives', async () => {
      const note = JSON.stringify([{ owner: 'user-a', at: '2026-12-01T10:00:00.000Z' }])
      await startBroken('damaged')
      mockSecureItems.set(carriedHealthEraseKey, note)
      await startOver()
      await settle()
      expect(mockSteps).toContain(steps.file)
      expect(mockSecureItems.get(carriedHealthEraseKey)).toBe(note)
    })
  })

  // MOB-006, Hirao's review: a marker beside a working database would delete everything at the next cold start, unasked.
  describe.each(['keyMissing', 'damaged'] as const)('"Delete and start again" and other starts: %s', (fault) => {
    const databaseKey = 'tothe100.database-key.v1'
    let key = ''
    const breakIt = () => {
      if (fault === 'keyMissing') mockSecureItems.delete(databaseKey)
      else mockDatabaseOpen.schemaError = 'Error code 26: file is not a database'
    }
    const mendIt = () => {
      // Not after a deletion: the new database has its own key.
      if (fault === 'keyMissing' && !mockSecureItems.has(databaseKey)) mockSecureItems.set(databaseKey, key)
      mockDatabaseOpen.schemaError = null
    }
    const startOver = () => app.services.startOverWithoutKey()
    const consentsIn = async (db: Storage.SqlDatabase) => (await db.getAll('SELECT * FROM consents')).length
    const startBroken = async (openPhone: () => Promise<unknown> = openAsOwner) => {
      await openPhone()
      app.services.appLifecycle.onBackground()
      key = mockSecureItems.get(databaseKey) ?? ''
      breakIt()
      coldStart()
      await expect(app.services.openAppDatabase()).rejects.toMatchObject({ code: fault === 'keyMissing' ? 'keyMissing' : 'databaseDamaged' })
      expect(failedMode()).toBe(fault)
    }
    const consentsAfterColdStart = async () => {
      app.services.appLifecycle.onBackground()
      coldStart()
      return consentsIn(await app.services.openAppDatabase())
    }

    it.each(['still runs', 'has just ended'])('a start that %s opens it: no marker, though it would fail again, and all is there at the next cold start', async (when) => {
      await startBroken()
      mendIt()
      const running = app.services.openAppDatabase()
      if (when === 'has just ended') await running
      void running.then(breakIt)
      await startOver()
      await settle()
      expect(marker()).toBeUndefined()
      expect(mockSteps).not.toContain('write the marker')
      expect(await consentsIn(await running)).toBe(1)
      expect(wipeState().snapshot().needsRestart).toBe(true)
      mendIt()
      expect(await consentsAfterColdStart()).toBe(1)
      expect(mockSteps).not.toContain(steps.file)
    })

    it.each(['fails', 'works'])('a start asked for during the check, which then %s: it gets what the next cold start gets', async (how) => {
      await startBroken()
      const { held, release } = hold((what) => (fault === 'keyMissing' ? what === databaseKey : what.includes('AS tables FROM sqlite_master')))
      if (fault === 'keyMissing') mockKeychainHold = held
      else mockSqlHold = held
      const starting = startOver()
      await settleUntil(() => held.wasReached)
      mockKeychainHold = null
      mockSqlHold = null
      mendIt()
      const opening = app.services.openAppDatabase()
      await settle()
      if (how === 'fails') breakIt()
      release()
      await starting
      const seen = await consentsIn(await opening)
      await settle()
      expect(seen).toBe(how === 'fails' ? 0 : 1)
      expect(marker()).toBeUndefined()
      mendIt()
      expect(await consentsAfterColdStart()).toBe(seen)
    })

    it('a start opens it and then fails at something else: no marker, and nothing is deleted', async () => {
      await startBroken(openWithDeletedAccount)
      mendIt()
      mockFailingStep = 'write the marker'
      const running = app.services.openAppDatabase()
      const ended = running.catch(breakIt)
      await startOver()
      await ended
      await settle()
      expect(mockSteps.filter((step) => step === 'write the marker')).toHaveLength(1)
      expect(marker()).toBeUndefined()
      expect(mockSteps).not.toContain(steps.file)
      expect(everyRow('SELECT * FROM consents')).toHaveLength(1)
    })

    it.each(['deleteAccount', 'signOut'] as const)('a marker that is there already is never overwritten: %s', async (mode) => {
      await startBroken()
      mockSecureItems.set('tothe100.wipe-pending.v1', mode)
      mockFailingStep = steps.file
      await startOver()
      expect(marker()).toBe(mode)
      expect(failedMode()).toBe(mode)
      expect(mockSteps).not.toContain('write the marker')
    })
  })

  describe('and the meal photo files', () => {
    const photo = 'file:///cache/ImagePicker/meal.jpg'
    const smallPhoto = 'file:///cache/ImageManipulator/meal.jpg'
    const notAPhoto = 'file:///cache/other/keep.txt'
    const leavePhotos = () => [photo, smallPhoto, notAPhoto].forEach((uri) => mockFiles.set(uri, 'x'))
    const photosLeft = () => [...mockFiles.keys()]

    it.each(Object.entries(kindsOfWipe))('%s deletes them', async (_name, { openPhone, startFlow }) => {
      await openPhone()
      const restarted = watchRestarts()
      leavePhotos()
      await startFlow(() => undefined).start()
      await settleUntil(() => restarted.mock.calls.length === 1)
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(photosLeft()).toEqual([notAPhoto])
    })

    it.each(Object.entries(kindsOfWipe))('%s with a photo that stays: the wipe finishes, the screen says so, Try again deletes it', async (_name, { mode, openPhone, startFlow }) => {
      await openPhone()
      const restarted = watchRestarts()
      leavePhotos()
      mockStuckFiles.add(photo)
      await startFlow(() => undefined).start()
      expect(failedMode()).toBe(mode)
      expect(restarted).not.toHaveBeenCalled()
      expect(photosLeft()).toEqual([photo, notAPhoto])
      // Nothing else is left, and no marker that could delete new information at a later start.
      expect(marker()).toBeUndefined()
      expect(mockSqlFiles.size).toBe(0)

      await retry()
      expect(failedMode()).toBe(mode)
      expect(restarted).not.toHaveBeenCalled()
      mockStuckFiles.clear()
      mockSteps.length = 0
      await retry()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(mockSteps).toEqual([])
      expect(photosLeft()).toEqual([notAPhoto])
      await expectEmptyPhone(mode)
    })

    // RF-183: "Your information has been deleted from this phone" would not be true.
    it.each(Object.entries(kindsOfWipe))('%s with an export file that stays: the screen says so, Try again deletes it', async (_name, { mode, openPhone, startFlow }) => {
      const exportFile = 'file:///cache/export/tothe100-export-2026-12-23.json'
      await openPhone()
      const restarted = watchRestarts()
      mockFiles.set(exportFile, 'x')
      mockStuckFiles.add(exportFile)
      await startFlow(() => undefined).start()
      expect(failedMode()).toBe(mode)
      expect(restarted).not.toHaveBeenCalled()
      expect(marker()).toBeUndefined()
      expect(await app.services.createAppOnboardingServices().clearExportFolder?.()).toBe(false)
      await retry()
      expect(failedMode()).toBe(mode)
      mockStuckFiles.clear()
      await retry()
      expect(restarted).toHaveBeenCalledTimes(1)
      expect(photosLeft()).toEqual([])
      await expectEmptyPhone(mode)
    })

    it.each([false, true])('a wipe finished at the next start, a photo that stays: %s', async (isStuck) => {
      await openAsOwner()
      const sync = await app.services.openAppSync()
      mockFailingStep = steps.file
      await expect(sync.wipe('signOut')).rejects.toThrow('Failed: delete the file')
      app.services.appLifecycle.onBackground()
      leavePhotos()
      if (isStuck) mockStuckFiles.add(photo)
      coldStart()
      const db = await app.services.openAppDatabase()
      expect(await db.getAll('SELECT * FROM consents')).toEqual([])
      expect(marker()).toBeUndefined()
      expect(photosLeft()).toEqual(isStuck ? [photo, notAPhoto] : [notAPhoto])
      // What onboarding screen 1 asks.
      expect(app.services.createAppOnboardingServices().clearPhotoFiles?.()).toBe(!isStuck)
    })

    it.each(['the check at the front', '"Keep my account"'])('%s that finishes a deletion takes them, and finishes when one stays', async (way) => {
      const sync = await openWithDeletedAccount()
      leavePhotos()
      mockStuckFiles.add(photo)
      expect(await (way === 'the check at the front' ? sync.checkPendingAccountDeletion() : sync.keepAccount())).toBe('deleted')
      expect(photosLeft()).toEqual([photo, notAPhoto])
      app.services.resetAppServices()
      await expectEmptyPhone('deleteAccount')
    })

    it.each(['sign-out', 'account-mismatch', 'delete-account'] as const)('the %s screen gets the wipe that says so', async (route) => {
      await openAsOwner()
      leavePhotos()
      mockStuckFiles.add(photo)
      const React = jest.requireActual('react')
      const { render } = jest.requireActual('@testing-library/react-native')
      const routes = {
        'sign-out': () => jest.requireActual('./app/sign-out'),
        'account-mismatch': () => jest.requireActual('./app/account-mismatch'),
        'delete-account': () => jest.requireActual('./app/delete-account'),
      }
      await render(React.createElement(routes[route]().default))
      const wipe = route === 'delete-account' ? mockAccountDeletionScreen?.wipePhone : async () => (await mockSignOutScreen?.openSync())?.wipe()
      await expect(wipe?.()).rejects.toThrow('still on this phone')
    })
  })

  it('a connection that won’t close keeps its file and key, however often it fails', async () => {
    await openAsOwner()
    const sync = await app.services.openAppSync()
    for (let attempt = 0; attempt < 3; attempt += 1) {
      mockFailingStep = steps.close
      await expect(sync.wipe('deleteAccount')).rejects.toThrow('Failed: close')
      expect(mockSqlFiles.size).toBe(1)
      expect(mockSecureItems.has('tothe100.database-key.v1')).toBe(true)
      expect(marker()).toBe('deleteAccount')
    }
    await sync.wipe('deleteAccount')
    expect(mockSqlFiles.size).toBe(0)
  })
})

// MOB-008: sync is stopped only after the server has answered "Delete my account". With the real SyncProvider, so the app
// leaving the screen and the connection coming back start sync the way they do on a phone.
describe('sync starts while "Delete my account" waits for the server', () => {
  type Answer = 'deleted' | 'failed' | 'unknown'
  const serverAnswers: Record<Answer, () => Response> = {
    deleted: () => answer({ status: 'deleted', pending: [] }),
    failed: () => answer({ status: 'unavailable' }, 503),
    unknown: () => {
      throw new TypeError('Network request failed')
    },
  }
  const waitingChanges = () => everyRow('SELECT table_name FROM sync_outbox').flat()
  const pushed = () => dataCalls().filter(({ path, body }) => path.endsWith('/sync_push') && body.includes('"checkins"'))
  const pass = async (milliseconds: number) => {
    for (let gone = 0; gone < milliseconds; gone += 1_000) {
      jest.advanceTimersByTime(1_000)
      await settle(20)
    }
  }

  let sync: Sync.AppSync
  let changeAppState: (state: ReactNative.AppStateStatus) => void = () => undefined
  let closeApp: () => Promise<void> = async () => undefined
  afterEach(() => closeApp())

  // What the root layout does with sync, also when the app starts again after a wipe.
  const showApp = async () => {
    const React = jest.requireActual('react')
    const { render } = jest.requireActual('@testing-library/react-native')
    const { AppState } = jest.requireActual<typeof ReactNative>('react-native')
    const { SyncProvider } = jest.requireActual('./components/SyncProvider')
    const listeners = new Set<(state: ReactNative.AppStateStatus) => void>()
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.add(listener)
      return { remove: () => listeners.delete(listener) }
    })
    const { appLifecycle, openAppSync } = app.services
    sync = await openAppSync()
    const view = await render(React.createElement(SyncProvider, { openSync: openAppSync, ...appLifecycle }, null))
    changeAppState = (state) => listeners.forEach((listener) => listener(state))
    closeApp = async () => {
      closeApp = async () => undefined
      await view.unmount()
      // Or it goes on after the test, and jest never ends.
      sync.stop()
      spy.mockRestore()
    }
    await settle(200)
  }

  const setConnection = (isOnline: boolean) => {
    isOffline = !isOnline
    mockPhone.isOnline = isOnline
    mockNetworkListeners.forEach((listener) => listener({ isConnected: isOnline, isInternetReachable: isOnline }))
  }

  // Long enough for the sync after the save to give up, so only the return starts the next one.
  const loseAndRegainConnection = async () => {
    setConnection(false)
    await pass(2_000)
    const isOver = track(sync.scheduler.settled())
    for (let second = 0; second < 30 && !isOver(); second += 1) await pass(1_000)
    expect(isOver()).toBe(true)
    setConnection(true)
  }

  const moments: [string, () => Promise<void>][] = [
    ['the app goes to the background', async () => changeAppState('background')],
    [
      'the connection is lost and returns',
      async () => {
        await loseAndRegainConnection()
        // The wait after a return.
        await pass(2_000)
      },
    ],
    [
      'the connection is lost and returns, and the app goes to the background',
      async () => {
        await loseAndRegainConnection()
        changeAppState('background')
      },
    ],
  ]

  // The owner's phone with one change that waits, and a confirmed deletion the server has not answered yet.
  const deleteWithChangeWaiting = async () => {
    await openAsOwner()
    await showApp()
    await sync.scheduler.settled()
    const { held, release } = hold(() => true)
    let give: Answer = 'deleted'
    serveWith(async (input, init) => {
      if (String(input).endsWith('/register_account_deletion')) return answer(true)
      if (!String(input).endsWith('/delete-account')) {
        const response = await network(input, init)
        // The connection went while the answer was on its way.
        if (isOffline) throw new TypeError('Network request failed')
        return response
      }
      await mockWaitFor(held, '')
      return serverAnswers[give]()
    })
    const { createDeleteAccountFlow } = jest.requireActual<typeof DeleteAccountFlow>('./deleteAccountFlow')
    const { createAppDeleteAccountOnServer, createAppWipePhone } = jest.requireActual<typeof PrivacyServices>('./privacyDeletionServices')
    const { openAppSync } = app.services
    const phases: string[] = []
    const flow = createDeleteAccountFlow(
      { deleteAccountOnServer: createAppDeleteAccountOnServer(openAppSync), wipePhone: createAppWipePhone(openAppSync) },
      ({ kind }) => phases.push(kind),
    )
    await (await app.services.openAppCheckInStore()).saveAnswers(dayKey, { mood: 3 })
    const work = flow.confirm()
    await settleUntil(() => held.wasReached)
    requests.length = 0
    expect(waitingChanges()).toEqual(['checkins'])
    return {
      phase: () => phases.at(-1),
      work,
      answerWith: async (given: Answer) => {
        give = given
        release()
        await settle()
      },
    }
  }

  // Holds the sync pass at one of its requests.
  const holdPass = (matches: (request: string) => boolean) => {
    const { held, release } = hold(matches)
    networkHold = held
    return { reached: () => settleUntil(() => held.wasReached), release }
  }

  const expectNothingLeft = async () => {
    expect(mockSqlFiles.size).toBe(0)
    expect(mockSecureItems.has('tothe100.database-key.v1')).toBe(false)
    expect(mockSecureItems.has('tothe100.auth.count')).toBe(false)
    expect(mockSecureItems.has('tothe100.wipe-pending.v1')).toBe(false)
  }

  // The app after the wipe: first on "Your account is deleted", then started again.
  const expectNothingComesBack = async () => {
    requests.length = 0
    await expectNothingLeft()
    for (const [, happen] of moments) {
      changeAppState('active')
      await happen()
    }
    await pass(60_000)
    await expectNothingLeft()
    await closeApp()
    await app.services.restartAfterWipe()
    app.services.resetAppServices()
    await showApp()
    for (const [, happen] of moments) {
      changeAppState('active')
      await happen()
    }
    await pass(60_000)
    expect(dataCalls()).toEqual([])
    expect(savedMoods()).toEqual([])
    expect(owner()).toEqual([])
    expect(everyRow('SELECT * FROM consents')).toEqual([])
    expect(await app.services.isSignedIn()).toBe(false)
  }

  it.each(moments)('%s, and its sync is over when the server says yes: nothing more is sent, and nothing comes back', async (_name, happen) => {
    const { phase, work, answerWith } = await deleteWithChangeWaiting()
    await happen()
    await settle(200)
    // The change went out while the account was still there.
    expect(pushed().length).toBeGreaterThan(0)
    expect(waitingChanges()).toEqual([])
    requests.length = 0
    await answerWith('deleted')
    await work
    expect(phase()).toBe('done')
    expect(dataCalls()).toEqual([])
    await expectNothingComesBack()
  })

  it.each(moments)('%s, and its sync still runs when the server says yes: it writes nothing back', async (_name, happen) => {
    const { phase, work, answerWith } = await deleteWithChangeWaiting()
    pulledCheckIns = [{ id: '00000000-0000-4000-8000-00000000000a', day: '2026-12-21', mood: 5, updated_at: '2026-12-21T10:00:00.000000+00:00', deleted: false, device_id: 'phone-2' }]
    const held = holdPass((request) => request.includes('/sync_pull') && request.includes('"checkins"'))
    await happen()
    await held.reached()
    await answerWith('deleted')
    // The wipe waits for the pass, so nothing can be written after it.
    expect(phase()).toBe('working')
    expect(mockSteps).not.toContain('delete the file')
    held.release()
    await work
    expect(phase()).toBe('done')
    await expectNothingComesBack()
  })

  // RF-270: the request on its way is answered, and the sync asks for nothing after it.
  const startsOfASync: typeof moments = [...moments, ['a save is 2 seconds old', async () => pass(2_000)]]
  it.each(startsOfASync)('%s, and its sync still runs when the server says yes: it sends nothing after it', async (_name, happen) => {
    const { work, answerWith } = await deleteWithChangeWaiting()
    await app.storage
      .createPeriodicAnswersRepository(await app.services.openAppDatabase(), { onRecordChanged: sync.onRecordChanged })
      .saveAnswer({ answerType: 'purpose', answeredOn: dayKey, value: 4, itemAnswers: [4, 4] }, { updatedAt: '2026-12-22T09:00:00.000Z', newId: () => '00000000-0000-4000-8000-00000000000b' })
    const held = holdPass((request) => request.includes('/sync_push') && request.includes('"checkins"'))
    await happen()
    await held.reached()
    await answerWith('deleted')
    requests.length = 0
    held.release()
    await work
    expect(dataCalls().map(({ path, body }) => [path, (JSON.parse(body) as { p_table?: string }).p_table])).toEqual([])
  })

  it('a sync of `syncNow` still runs when the server says yes: it sends nothing after it', async () => {
    const { work, answerWith } = await deleteWithChangeWaiting()
    const held = holdPass((request) => request.includes('/sync_push') && request.includes('"checkins"'))
    const late = sync.syncNow()
    await held.reached()
    await answerWith('deleted')
    requests.length = 0
    held.release()
    await work
    expect(await late).toMatchObject({ status: 'failed', parked: [], rejected: [] })
    expect(dataCalls()).toEqual([])
  })

  it('a sync waits to try again when the server says yes: it does not try again', async () => {
    const { work, answerWith } = await deleteWithChangeWaiting()
    const held = holdPass((request) => request.includes('/sync_push') && request.includes('"checkins"'))
    changeAppState('background')
    await held.reached()
    // Its answer is lost.
    setConnection(false)
    held.release()
    await settle(50)
    setConnection(true)
    requests.length = 0
    await answerWith('deleted')
    await pass(5_000)
    await work
    expect(dataCalls()).toEqual([])
  })

  it('the connection returned a moment ago when the server says yes: the sync that waits never starts', async () => {
    const { phase, work, answerWith } = await deleteWithChangeWaiting()
    await loseAndRegainConnection()
    expect(waitingChanges()).toEqual(['checkins'])
    requests.length = 0
    await answerWith('deleted')
    await work
    expect(phase()).toBe('done')
    await pass(5_000)
    expect(dataCalls()).toEqual([])
    await expectNothingComesBack()
  })

  it('a sync that outlasts the wipe’s limit writes nothing into the new, empty app', async () => {
    const { phase, work, answerWith } = await deleteWithChangeWaiting()
    pulledCheckIns = [{ id: '00000000-0000-4000-8000-00000000000a', day: '2026-12-21', mood: 5, updated_at: '2026-12-21T10:00:00.000000+00:00', deleted: false, device_id: 'phone-2' }]
    const held = holdPass((request) => request.includes('/sync_pull') && request.includes('"checkins"'))
    // The last pass of a sign-out that was cancelled: not one of the scheduler's.
    const late = sync.syncNow()
    const isLateOver = track(late)
    await held.reached()
    await answerWith('deleted')
    await pass(16_000)
    await work
    expect(phase()).toBe('done')
    expect(isLateOver()).toBe(false)
    await closeApp()
    await app.services.restartAfterWipe()
    app.services.resetAppServices()
    await showApp()
    requests.length = 0
    held.release()
    await pass(60_000)
    expect(isLateOver()).toBe(true)
    expect(dataCalls()).toEqual([])
    expect(savedMoods()).toEqual([])
    expect(owner()).toEqual([])
  })

  const failures = moments.flatMap(([name, happen]) => [[name, 'failed', happen], [name, 'unknown', happen]] as const)
  it.each(failures)('%s, and the deletion ends as "%s": the change still waits, and syncs', async (_name, ending, happen) => {
    const { phase, work, answerWith } = await deleteWithChangeWaiting()
    const held = holdPass((request) => request.includes('/sync_push'))
    await happen()
    await held.reached()
    await answerWith(ending)
    await work
    expect(phase()).toBe(ending)
    // Its sync gets no answer either.
    isOffline = true
    held.release()
    await settle()
    expect(savedMoods()).toEqual([3])
    expect(waitingChanges()).toEqual(['checkins'])
    expect(mockSteps).not.toContain('delete the file')

    isOffline = false
    requests.length = 0
    changeAppState('active')
    await pass(5_000)
    expect(pushed().map(({ token }) => token)).toEqual(['token-user-a'])
    expect(waitingChanges()).toEqual([])
    expect(savedMoods()).toEqual([3])
  })
})
