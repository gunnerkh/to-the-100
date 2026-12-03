/**
 * @jest-environment node
 */
import type { SqlDatabase } from '@tothe100/platform-storage'
import { buildExportDocument, checkInTimeFrom } from './exportFlow'
import { createBuildExportDocument } from './exportServices'
import { appLockSettingKey, needHelpCountryKey } from './sync'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }))
jest.mock('expo-file-system', () => ({ Directory: jest.fn(), File: jest.fn(), Paths: { cache: 'cache' } }))
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0', ios: { buildNumber: '42' } } } }))

// EF4 (export test plan; architecture 5.4.2 section 8a): `phone.settings` has the app lock setting, the Need help
// country and the check-in time, each null when there is nothing to report.

const onboardingRow = (answers: string) => ({ onboarding_state: [{ id: 1, current_step: 'done', answers, completed_at: null, updated_at: '2026-12-01T08:00:00.000Z' }] })

describe('checkInTimeFrom (the onboarding answers, rhythm.checkInTime)', () => {
  it('reads the stored HH:MM', () => {
    expect(checkInTimeFrom(onboardingRow(JSON.stringify({ version: 1, rhythm: { checkInTime: '07:30', reviewDay: 'sun' } })))).toBe('07:30')
  })

  it.each([
    ['no onboarding row', {}],
    ['an empty table', { onboarding_state: [] }],
    ['no rhythm answer yet', onboardingRow(JSON.stringify({ version: 1 }))],
    ['a value that is not HH:MM', onboardingRow(JSON.stringify({ version: 1, rhythm: { checkInTime: '8pm' } }))],
    ['an hour past 23', onboardingRow(JSON.stringify({ version: 1, rhythm: { checkInTime: '24:00' } }))],
    ['damaged JSON', onboardingRow('{not json')],
  ])('is null for %s', (_case, tables) => {
    expect(checkInTimeFrom(tables)).toBeNull()
  })
})

describe('buildExportDocument settings', () => {
  const build = (settings: { appLock: boolean; needHelpCountry: string | null; checkInTime: string | null }) =>
    buildExportDocument({
      tables: {},
      serverSection: { serverIncluded: false, server: null, reason: 'noAccount' },
      settings,
      appVersion: '1.0.0',
      now: new Date(2026, 11, 3, 9, 0),
    }).phone.settings

  it('writes all three settings', () => {
    expect(build({ appLock: true, needHelpCountry: 'AZ', checkInTime: '20:00' })).toEqual({ appLock: true, needHelpCountry: 'AZ', checkInTime: '20:00' })
  })

  it('writes the nulls as null, not as missing keys', () => {
    const settings = build({ appLock: false, needHelpCountry: null, checkInTime: null })
    expect(settings).toEqual({ appLock: false, needHelpCountry: null, checkInTime: null })
    expect(JSON.parse(JSON.stringify(settings))).toHaveProperty('needHelpCountry', null)
    expect(JSON.parse(JSON.stringify(settings))).toHaveProperty('checkInTime', null)
  })
})

describe('createBuildExportDocument (the app wiring)', () => {
  let db: SqlDatabase

  beforeEach(async () => {
    db = await openTestDatabase()
  })

  const fakeSecureStore = (entries: Array<[string, string]>) => {
    const secure = new Map(entries)
    return { getItem: async (key: string) => secure.get(key) ?? null }
  }

  const buildWith = (entries: Array<[string, string]>) =>
    createBuildExportDocument(async () => ({ db, invoke: null, serverSkipped: null }), fakeSecureStore(entries))()

  it('reads the saved country and app lock from secure storage, and the check-in time from the onboarding answers', async () => {
    await db.run('INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, ?, ?, ?, ?)', [
      'done',
      JSON.stringify({ version: 1, rhythm: { checkInTime: '21:15', reviewDay: 'sun', appLock: true } }),
      null,
      '2026-12-01T08:00:00.000Z',
    ])
    const document = await buildWith([
      [appLockSettingKey, 'on'],
      [needHelpCountryKey, 'JP'],
    ])
    expect(document.phone.settings).toEqual({ appLock: true, needHelpCountry: 'JP', checkInTime: '21:15' })
    expect(document.serverIncluded).toBe(false)
  })

  it('a fresh phone: no saved country, no onboarding answers, app lock off', async () => {
    const document = await buildWith([])
    expect(document.phone.settings).toEqual({ appLock: false, needHelpCountry: null, checkInTime: null })
  })

  it('"Another country" (ZZ) is written as "ZZ", still a two-letter code', async () => {
    const document = await buildWith([[needHelpCountryKey, 'ZZ']])
    expect(document.phone.settings.needHelpCountry).toBe('ZZ')
  })

  it('an invalid saved country is written as null', async () => {
    const document = await buildWith([[needHelpCountryKey, 'Azerbaijan']])
    expect(document.phone.settings.needHelpCountry).toBeNull()
  })
})
