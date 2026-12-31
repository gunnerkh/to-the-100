// First: expo-router's testing library replaces expo-linking with a stub without events, unless it is loaded already.
import 'expo-linking'
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library'
import { router } from 'expo-router'
import { AccessibilityInfo, Text } from 'react-native'
import type { Database as MockSqlFile } from 'sql.js'
import type * as MockTimers from 'timers'
import { appNames } from '@tothe100/core-i18n'
import { createOnboardingRepository, openEncryptedDatabase } from '@tothe100/platform-storage'
import RootLayout from './app/_layout'
import TabLayout from './app/(tabs)/_layout'
import NeedHelpRoute from './app/need-help'
import NotificationsRoute from './app/notifications'
import OnboardingLayout from './app/onboarding/_layout'
import WelcomeRoute from './app/onboarding/welcome'
import { closeScreensMs, startOverTapDelayMs } from './consts'
import { storeHealthDecision } from './healthConsentTestHarness'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { resetAppServices } from './onboardingServices'
import { personalRoutes } from './routeGate'

// The build without a backend (RF-145): its app is mounted before the database opens, so a wipe that fails at the app
// start is covered, and the providers under the cover have failed to open. Everything but the native edges is real.

const mockSecureItems = new Map<string, string>()
const mockPhone: { isDeleteBroken: boolean; isMarkerUnreadable: boolean; schemaError: string | null } = { isDeleteBroken: false, isMarkerUnreadable: false, schemaError: null }
const databaseKey = 'tothe100.database-key.v1'

jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockSecureItems.get(key) ?? null,
  getItemAsync: async (key: string) => {
    if (mockPhone.isMarkerUnreadable && key === 'tothe100.wipe-pending.v1') throw new Error('keychain')
    return mockSecureItems.get(key) ?? null
  },
  setItemAsync: async (key: string, value: string) => void mockSecureItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockSecureItems.delete(key),
}))

// The app's File class has no files here. A database is there once it was opened, so also after its key is gone.
jest.mock('./databaseFile', () => ({ keepDatabaseOutOfBackups: async () => undefined, databaseExists: () => mockHasDatabase() }))

jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual('node:crypto')
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    randomUUID: () => crypto.randomUUID(),
    getRandomBytes: (count: number) => new Uint8Array(crypto.randomBytes(count)),
    getRandomBytesAsync: async (count: number) => new Uint8Array(crypto.randomBytes(count)),
  }
})

jest.mock('expo-sqlite/kv-store', () => ({ SQLiteStorage: class {} }))

const mockFiles = new Map<string, MockSqlFile>()
const mockHasDatabase = () => mockFiles.has('tothe100.db')

jest.mock('expo-sqlite', () => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  const later = () => new Promise<void>((resolve) => nextTurn(resolve))
  return {
    openDatabaseAsync: async (name: string) => {
      const sqlJs = await jest.requireActual('sql.js')()
      const database: MockSqlFile = mockFiles.get(name) ?? new sqlJs.Database()
      mockFiles.set(name, database)
      const select = async (sql: string, params: readonly unknown[] = []) => {
        await later()
        if (sql.includes('cipher_version')) return [{ cipher_version: 'test' }]
        if (sql.includes('AS tables FROM sqlite_master') && mockPhone.schemaError) throw new Error(mockPhone.schemaError)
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
        closeAsync: later,
      }
    },
    deleteDatabaseAsync: async (name: string) => {
      if (mockPhone.isDeleteBroken) throw new Error('The file can not be deleted')
      mockFiles.delete(name)
      mockPhone.schemaError = null
    },
  }
})

const mockTaps = new Set<(response: unknown) => void>()
const mockSchedule = jest.fn(async () => 'id')
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  DEFAULT_ACTION_IDENTIFIER: 'tap',
  scheduleNotificationAsync: () => mockSchedule(),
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

jest.mock('@tothe100/platform-auth', () => ({ ...jest.requireActual('@tothe100/platform-auth'), readBackendConfig: () => null }))

const PersonalScreen = () => <Text>personal</Text>
const routes = {
  ...Object.fromEntries(personalRoutes.map(({ name }) => [name, PersonalScreen]).filter(([name]) => name !== '(tabs)' && name !== 'onboarding')),
  _layout: RootLayout,
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': PersonalScreen,
  '(tabs)/progress': PersonalScreen,
  '(tabs)/family': PersonalScreen,
  '(tabs)/me': PersonalScreen,
  'account-mismatch': () => null,
  'need-help': NeedHelpRoute,
  'sign-in': () => null,
  'onboarding/_layout': OnboardingLayout,
  'onboarding/welcome': WelcomeRoute,
}

const settle = async () => {
  const { setImmediate: nextTurn } = jest.requireActual<typeof MockTimers>('timers')
  for (let turn = 0; turn < 120; turn += 1) {
    await act(async () => {
      jest.advanceTimersByTime(10)
      await new Promise<void>((resolve) => nextTurn(resolve))
    })
  }
}
const settleAfterRestart = async () => {
  await settle()
  await act(async () => void (await jest.advanceTimersByTimeAsync(closeScreensMs)))
  await settle()
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))

const expectCovered = () => {
  expect(screen.getByTestId('me.accountGate.content', { includeHiddenElements: true })).toHaveStyle({ opacity: 0 })
  expect(screen.queryByText('personal')).toBeNull()
}

const seedFinishedOnboarding = async () => {
  const { db } = await openEncryptedDatabase({ databaseExists: () => false })
  const at = new Date().toISOString()
  await storeHealthDecision(db, { recordedAt: at })
  await createOnboardingRepository(db).saveState({ currentStep: 'save', answers: serializeAnswers(emptyAnswers), completedAt: at, updatedAt: at })
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 22, 14, 0) })
  mockPhone.isDeleteBroken = false
  mockPhone.isMarkerUnreadable = false
  mockPhone.schemaError = null
  mockSchedule.mockClear()
  // As a start: nothing is open yet.
  resetAppServices()
  await seedFinishedOnboarding()
})

it('a deletion that fails at the start: its failed screen over everything, and Try again finishes it on Welcome', async () => {
  mockSecureItems.set('tothe100.wipe-pending.v1', 'deleteAccount')
  mockPhone.isDeleteBroken = true

  await renderRouter(routes, { initialUrl: '/' })
  await settle()
  expect(screen.getByTestId('me.wipeFailed.title')).toHaveTextContent('Your account is deleted')
  expectCovered()
  await press('me.wipeFailed.needHelp')
  expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
  await press('needHelp.close')
  await act(async () => mockTaps.forEach((tap) => tap({ actionIdentifier: 'tap', notification: { request: { content: { data: { kind: 'checkIn' } } } } })))
  await press('me.wipeFailed.tryAgain')
  await settle()
  expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
  expectCovered()
  expect(mockSchedule).not.toHaveBeenCalled()

  mockPhone.isDeleteBroken = false
  await press('me.wipeFailed.tryAgain')
  await settleAfterRestart()
  expect(screen).toHavePathname('/onboarding/welcome')
  expect(screen.getByText('Your account is deleted.')).toBeOnTheScreen()
  expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
})

it('the marker can not be read: "can’t open right now" with Need help, not the storage error, and Try again opens Home', async () => {
  mockPhone.isMarkerUnreadable = true
  await renderRouter(routes, { initialUrl: '/' })
  await settle()
  expect(screen.getByTestId('me.accountUnreadable.title')).toHaveTextContent(`${appNames.en} can't open right now`)
  expect(screen.getByTestId('me.accountUnreadable.logo')).toHaveProp('accessibilityLabel', appNames.en)
  expect(screen.getByTestId('me.accountUnreadable.needHelp')).toBeOnTheScreen()
  expectCovered()

  mockPhone.isMarkerUnreadable = false
  await press('me.accountUnreadable.tryAgain')
  await settleAfterRestart()
  expect(screen).toHavePathname('/')
  expect(screen.getByText('personal')).toBeOnTheScreen()
  expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
})

// RF-191: a phone restored from a backup has the database, but not its key.
it('the database’s key is gone: nothing is deleted until the second step, and then the app starts again on Welcome', async () => {
  mockSecureItems.delete(databaseKey)
  await renderRouter(routes, { initialUrl: '/' })
  await settle()
  expect(screen.getByTestId('me.keyMissing.title')).toHaveTextContent("What is saved on this phone can't be opened")
  expectCovered()
  const saved = mockFiles.get('tothe100.db')
  await press('me.keyMissing.tryAgain')
  await settle()
  await press('me.keyMissing.startOver')
  await settle()
  expect(screen.getByTestId('me.keyMissing.confirm.body')).not.toHaveTextContent(/account/)
  expect(mockFiles.get('tothe100.db')).toBe(saved)
  expect(mockSecureItems.has(databaseKey)).toBe(false)

  await act(async () => void (await jest.advanceTimersByTimeAsync(startOverTapDelayMs)))
  await press('me.keyMissing.confirm.delete')
  await settleAfterRestart()
  expect(screen).toHavePathname('/onboarding/welcome')
  expect(screen.queryByTestId('me.keyMissing.confirm')).toBeNull()
  expect(mockFiles.get('tothe100.db')).not.toBe(saved)
  expect(mockSecureItems.has(databaseKey)).toBe(true)
})

// MOB-006
describe('the database is damaged', () => {
  const damaged = 'Error code 26: file is not a database'
  const confirm = async () => {
    await press('me.keyMissing.startOver')
    await act(async () => void (await jest.advanceTimersByTimeAsync(startOverTapDelayMs)))
    await press('me.keyMissing.confirm.delete')
    await settleAfterRestart()
  }

  it('nothing is deleted until the second step, then the app starts again on Welcome; the screen under it says nothing', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    announce.mockClear()
    mockPhone.schemaError = damaged
    await renderRouter(routes, { initialUrl: '/' })
    await settle()
    expect(screen.getByTestId('me.keyMissing.body')).toHaveTextContent(/^The app can't read it\./)
    expectCovered()
    expect(announce.mock.calls).toEqual([["What is saved on this phone can't be opened"]])
    const saved = mockFiles.get('tothe100.db')
    await press('me.keyMissing.tryAgain')
    await settle()
    expect(mockFiles.get('tothe100.db')).toBe(saved)
    await confirm()
    expect(screen).toHavePathname('/onboarding/welcome')
    expect(mockFiles.get('tothe100.db')).not.toBe(saved)
  })

  it('it can be read when the person confirms: nothing is deleted and Home opens', async () => {
    mockPhone.schemaError = damaged
    await renderRouter(routes, { initialUrl: '/' })
    await settle()
    const saved = mockFiles.get('tothe100.db')
    mockPhone.schemaError = null
    await confirm()
    expect(screen.getByText('personal')).toBeOnTheScreen()
    expect(mockFiles.get('tothe100.db')).toBe(saved)
  })

  it('any other error keeps the general screen: it scrolls, its title is a header and is said first', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    announce.mockClear()
    mockPhone.schemaError = 'Error code 10: disk I/O error'
    await renderRouter(routes, { initialUrl: '/' })
    await settle()
    const title = "What is saved on this phone can't be opened right now"
    const scroll = within(screen.getByTestId('onboarding.storageError.scroll'))
    expect(scroll.getByRole('header')).toHaveTextContent(title)
    expect(scroll.getByText(/^Try again, or close the app and open it again\. .* isn't saved anywhere else\.$/)).toBeOnTheScreen()
    expect(scroll.getByTestId('onboarding.storageError.tryAgain')).toBeOnTheScreen()
    expect(announce.mock.calls).toEqual([[title]])
    expect(screen.queryByText(/start again/i)).toBeNull()

    mockPhone.schemaError = null
    await press('onboarding.storageError.tryAgain')
    await settle()
    expect(screen.getByText('personal')).toBeOnTheScreen()
  })

  it('the general screen under another one that shows it too: said once after Try again', async () => {
    const title = "What is saved on this phone can't be opened right now"
    mockPhone.schemaError = 'Error code 10: disk I/O error'
    await renderRouter({ ...routes, notifications: NotificationsRoute }, { initialUrl: '/' })
    await settle()
    await act(async () => router.push('/notifications'))
    await settle()
    expect(screen.getAllByTestId('onboarding.storageError', { includeHiddenElements: true })).toHaveLength(2)
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    announce.mockClear()
    await fireEvent.press(screen.getAllByTestId('onboarding.storageError.tryAgain').at(-1) as never)
    await settle()
    expect(announce.mock.calls).toEqual([[title]])
  })
})
