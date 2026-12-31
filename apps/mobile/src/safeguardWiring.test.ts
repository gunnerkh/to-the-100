import type { Database as MockSqlFile } from 'sql.js'
import type * as Services from './onboardingServices'

// The safeguards of the stores (health erase, past scores, account gate) are required, so leaving one out of
// onboardingServices.ts fails the type check. "None" (`undefined`) is allowed there for tests: here the app's own wiring,
// in a build with a backend, is checked to have none. Stand-ins only for the phone: secure storage and SQLite.

const mockGiven: Record<string, object> = {}

const mockNoting = (path: string, name: string) => {
  const actual = jest.requireActual(path)
  return {
    ...actual,
    [name]: (...given: object[]) => {
      mockGiven[name] = given.at(-1)!
      return actual[name](...given)
    },
  }
}

jest.mock('./checkInStore', () => mockNoting('./checkInStore', 'createCheckInStore'))
jest.mock('./weeklyReviewStore', () => mockNoting('./weeklyReviewStore', 'createWeeklyReviewStore'))
jest.mock('./savedReadings', () => mockNoting('./savedReadings', 'createSavedReadingsStore'))
jest.mock('./pastReadings', () => mockNoting('./pastReadings', 'createPastReadingsStore'))
jest.mock('./mealLogStore', () => mockNoting('./mealLogStore', 'createMealLogStore'))
jest.mock('./quitPlanStore', () => mockNoting('./quitPlanStore', 'createQuitPlanStore'))
jest.mock('./focusDaysStore', () => mockNoting('./focusDaysStore', 'createFocusDaysStore'))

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

const emptyIn = (given: object) => Object.entries(given).flatMap(([name, value]) => (value === undefined || value === null ? [name] : []))

it.each([
  ['createCheckInStore', app.openAppCheckInStore],
  ['createWeeklyReviewStore', app.openAppWeeklyReviewStore],
  ['createSavedReadingsStore', app.openAppSavedReadingsStore],
  ['createPastReadingsStore', app.openAppPastReadingsStore],
  ['createMealLogStore', app.openAppMealLogStore],
  ['createQuitPlanStore', app.openAppQuitPlanStore],
  ['createFocusDaysStore', app.openAppFocusDaysStore],
])('the app gives %s no "none"', async (name, open) => {
  await open()
  expect(emptyIn(mockGiven[name]!)).toEqual([])
})

it('the app’s own services have no "none"', () => {
  expect(emptyIn(app.createAppOnboardingServices())).toEqual([])
})
