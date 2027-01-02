import type { Database as MockSqlFile } from 'sql.js'
import type * as Services from './onboardingServices'

// The safeguards of the stores (health erase, past scores, account gate) are required, so leaving one out of
// onboardingServices.ts fails the type check. "None" (`undefined`) is allowed there for tests: here the app's own wiring,
// in a build with a backend, is checked to have none. Stand-ins only for the phone: secure storage and SQLite.

const mockGiven: Record<string, object> = {}

// `index`: where the factory takes its options. Most take a repository first.
const mockNoting = (path: string, name: string, index = 1) => {
  const actual = jest.requireActual(path)
  return {
    ...actual,
    [name]: (...given: object[]) => {
      mockGiven[name] = given[index]!
      return actual[name](...given)
    },
  }
}

jest.mock('./checkInStore', () => mockNoting('./checkInStore', 'createCheckInStore'))
jest.mock('./weeklyReviewStore', () => mockNoting('./weeklyReviewStore', 'createWeeklyReviewStore'))
jest.mock('./savedReadings', () => mockNoting('./savedReadings', 'createSavedReadingsStore'))
jest.mock('./pastReadings', () => mockNoting('./pastReadings', 'createPastReadingsStore'))
jest.mock('./mealLogStore', () => mockNoting('./mealLogStore', 'createMealLogStore'))
jest.mock('./quitPlanStore', () => mockNoting('./quitPlanStore', 'createQuitPlanStore', 2))
jest.mock('./focusDaysStore', () => mockNoting('./focusDaysStore', 'createFocusDaysStore'))
jest.mock('./healthWeight', () => mockNoting('./healthWeight', 'createHealthWeightService', 0))

jest.mock('@tothe100/platform-auth', () => ({
  ...jest.requireActual('@tothe100/platform-auth'),
  readBackendConfig: () => ({ url: 'https://backend.invalid', publishableKey: 'sb_publishable_test' }),
}))

const mockSecureItems = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => mockSecureItems.get(key) ?? null,
  getItemAsync: async (key: string) => mockSecureItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockSecureItems.set(key, value),
  deleteItemAsync: async (key: string) => void mockSecureItems.delete(key),
}))

jest.mock('./databaseFile', () => ({ keepDatabaseOutOfBackups: async () => undefined, databaseExists: () => false }))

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

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    const sqlJs = await jest.requireActual('sql.js')()
    const database: MockSqlFile = new sqlJs.Database()
    const select = async (sql: string, params: readonly unknown[] = []) => {
      if (sql.includes('cipher_version')) return [{ cipher_version: 'test' }]
      const statement = database.prepare(sql, params as never)
      const rows: unknown[] = []
      while (statement.step()) rows.push(statement.getAsObject())
      statement.free()
      return rows
    }
    return {
      execAsync: async (sql: string) => void database.exec(sql),
      runAsync: async (sql: string, params: readonly unknown[] = []) => void database.run(sql, params as never),
      getAllAsync: select,
      getFirstAsync: async (sql: string, params?: readonly unknown[]) => (await select(sql, params))[0] ?? null,
      closeAsync: async () => undefined,
    }
  },
}))

// Loaded here, after the stand-ins above are ready.
const app = jest.requireActual<typeof Services>('./onboardingServices')

const emptyIn = (given: object, mayBeEmpty: readonly string[] = []) =>
  Object.entries(given).flatMap(([name, value]) => ((value === undefined || value === null) && !mayBeEmpty.includes(name) ? [name] : []))

// Real options, not safeguards: the app may leave these empty.
const realOptions: Record<string, readonly string[]> = {
  createCheckInStore: ['deviceId', 'onSaved', 'onEvent'],
  createWeeklyReviewStore: ['deviceId', 'onSaved', 'onEvent'],
  createMealLogStore: ['deviceId', 'onSaved'],
  createQuitPlanStore: ['deviceId', 'onSaved'],
  createFocusDaysStore: ['deviceId', 'onSaved', 'onEvent'],
  createHealthWeightService: ['deviceId'],
}

const realServiceOptions = [
  'readLatestWeight', 'readWorkouts', 'healthAgreementDays', 'region', 'emailSignIn', 'canSignInWith', 'canReadMeals', 'hasBackend', 'takeDeletedNotice', 'language', 'units',
  'takeWelcomeNotice', 'recordProductEvent', 'lastAppOpenDay', 'scoringConfigHistory',
  // Off for everybody (isProfileFromHealthOn).
  'profileFromHealth',
]

// The second value is one of the store's safeguards: without it, the test is looking at the wrong argument.
it.each([
  ['createCheckInStore', 'onHealthErased', app.openAppCheckInStore],
  ['createWeeklyReviewStore', 'onHealthErased', app.openAppWeeklyReviewStore],
  ['createSavedReadingsStore', 'readScoreChanges', app.openAppSavedReadingsStore],
  ['createPastReadingsStore', 'onExternalChange', app.openAppPastReadingsStore],
  ['createMealLogStore', 'onExternalChange', app.openAppMealLogStore],
  ['createQuitPlanStore', 'onExternalChange', app.openAppQuitPlanStore],
  ['createFocusDaysStore', 'onExternalChange', app.openAppFocusDaysStore],
  ['createHealthWeightService', 'onChanged', app.openAppHealthWeightService],
])('the app gives %s no "none"', async (name, safeguard, open) => {
  await open()
  expect(mockGiven[name]).toHaveProperty(safeguard)
  expect(emptyIn(mockGiven[name]!, realOptions[name])).toEqual([])
})

it('the app’s own services have no "none"', () => {
  expect(emptyIn(app.createAppOnboardingServices(), realServiceOptions)).toEqual([])
})
