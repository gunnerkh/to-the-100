/**
 * @jest-environment node
 */
import { clearFirstScoreMark, storeFirstScoreMark, storeLastAppOpenDay, type SqlDatabase } from '@tothe100/platform-storage'
import { buildExportDocument, checkInTimeFrom, reminderSettingsFrom, type ExportSettings } from './exportFlow'
import { createBuildExportDocument } from './exportServices'
import { i18n } from './i18n'
import { appLockSettingKey, extrasEveryDayKey, languageChoiceKey, lengthUnitKey, needHelpCountryKey, weightUnitKey } from './sync'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }))
jest.mock('expo-file-system', () => ({ Directory: jest.fn(), File: jest.fn(), Paths: { cache: 'cache' } }))
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0', ios: { buildNumber: '42' } } } }))

// EF4 (export test plan; architecture 5.4.2 section 8a): `phone.settings` has the app lock setting, the Need help
// country, the check-in time and the language, each null when there is nothing to report.

// The other reminder settings (NT7), as the app has them until the person changes one.
const reminderDefaults = { checkInReminderOn: true, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00', notificationDetails: false }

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

describe('reminderSettingsFrom (the onboarding answers, reminders)', () => {
  const changed = { checkInReminderOn: false, weeklyReviewReminderOn: false, weeklyReviewTime: '09:30', notificationDetails: true }

  it('reads what is stored', () => {
    expect(reminderSettingsFrom(onboardingRow(JSON.stringify({ version: 1, reminders: changed })))).toEqual(changed)
  })

  it.each([
    ['no onboarding row', {}],
    ['answers saved before these settings existed', onboardingRow(JSON.stringify({ version: 1, rhythm: { checkInTime: '20:00' } }))],
    ['damaged values', onboardingRow(JSON.stringify({ version: 1, reminders: { checkInReminderOn: 'no', weeklyReviewTime: '6pm' } }))],
  ])('is what the app uses for %s', (_case, tables) => {
    expect(reminderSettingsFrom(tables)).toEqual(reminderDefaults)
  })
})

describe('buildExportDocument settings', () => {
  const build = (settings: ExportSettings) =>
    buildExportDocument({
      tables: {},
      translate: (key) => key,
      serverSection: { serverIncluded: false, server: null, reason: 'noAccount' },
      settings,
      appVersion: '1.0.0',
      now: new Date(2026, 11, 3, 9, 0),
    }).phone.settings

  it('writes every setting', () => {
    expect(build({ appLock: true, needHelpCountry: 'AZ', checkInTime: '20:00', language: 'az', weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults })).toEqual({ appLock: true, needHelpCountry: 'AZ', checkInTime: '20:00', language: 'az', weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults })
  })

  it('writes the nulls as null, not as missing keys', () => {
    const settings = build({ appLock: false, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults })
    expect(settings).toEqual({ appLock: false, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults })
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
    createBuildExportDocument(async () => ({ db, invoke: null, sendWaitingErase: async () => undefined }), fakeSecureStore(entries))()

  it('reads the saved country and app lock from secure storage, and the reminder settings from the onboarding answers', async () => {
    await db.run('INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, ?, ?, ?, ?)', [
      'done',
      JSON.stringify({ version: 1, rhythm: { checkInTime: '21:15', reviewDay: 'sun', appLock: true }, reminders: { weeklyReviewReminderOn: false, weeklyReviewTime: '10:00' } }),
      null,
      '2026-12-01T08:00:00.000Z',
    ])
    const document = await buildWith([
      [appLockSettingKey, 'on'],
      [needHelpCountryKey, 'JP'],
      [languageChoiceKey, 'az'],
      [weightUnitKey, 'lb'],
      [lengthUnitKey, 'ftIn'],
      [extrasEveryDayKey, 'on'],
    ])
    expect(document.phone.settings).toEqual({ appLock: true, needHelpCountry: 'JP', checkInTime: '21:15', language: 'az', weightUnit: 'lb', lengthUnit: 'ftIn', extrasEveryDay: true, ...reminderDefaults, weeklyReviewReminderOn: false, weeklyReviewTime: '10:00' })
    expect(document.serverIncluded).toBe(false)
  })

  it('a fresh phone: no saved country, no onboarding answers, app lock off', async () => {
    const document = await buildWith([])
    expect(document.phone.settings).toEqual({ appLock: false, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults })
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

// RF-100 (first-score-seen.md; Dr. Fatima's sign-off, 17 Dec): the export shows the first-score mark while it exists,
// as `phone.firstScoreSeen` with its check-in day and a plain description; no key at all without a mark.
describe('the first score seen mark in the export (RF-100)', () => {
  let db: SqlDatabase

  beforeEach(async () => {
    db = await openTestDatabase()
  })

  const build = () => createBuildExportDocument(async () => ({ db, invoke: null, sendWaitingErase: async () => undefined }), { getItem: async () => null })()

  it('is in the file while the mark exists: the check-in day and what it is', async () => {
    await storeFirstScoreMark(db, '2026-12-15')
    const document = await build()
    expect(document.phone.firstScoreSeen).toEqual({
      checkInDay: '2026-12-15',
      description: 'First score seen on 2026-12-15, waiting to be counted; deleted after 7 days or if you say no.',
    })
    // A sync internal: the mark's row is never in phone.tables.
    expect(document.phone.tables).not.toHaveProperty('sync_state')
  })

  it('is absent without a mark, and once the mark is gone', async () => {
    expect(await build()).not.toHaveProperty('phone.firstScoreSeen')
    await storeFirstScoreMark(db, '2026-12-15')
    await clearFirstScoreMark(db)
    const document = await build()
    expect(document.phone).not.toHaveProperty('firstScoreSeen')
    expect(JSON.stringify(document)).not.toContain('First score seen')
  })

  it('buildExportDocument writes it only for a day', () => {
    const parts = {
      tables: {},
      translate: (key: string) => key,
      serverSection: { serverIncluded: false as const, server: null, reason: 'noAccount' as const },
      settings: { appLock: false, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, ...reminderDefaults },
      appVersion: '1.0.0',
      now: new Date(2026, 11, 17, 9, 0),
    }
    expect(buildExportDocument({ ...parts, firstScoreSeenDay: '2026-12-17' }).phone.firstScoreSeen?.checkInDay).toBe('2026-12-17')
    expect(buildExportDocument({ ...parts, firstScoreSeenDay: null }).phone).not.toHaveProperty('firstScoreSeen')
    expect(buildExportDocument(parts).phone).not.toHaveProperty('firstScoreSeen')
  })
})

// RF-53 (Dr. Fatima's review of #373): the last app-open day is in the export while it is stored, as
// `phone.lastOpenDay` with its check-in day and a plain description; no key at all without one.
describe('the last app-open day in the export (RF-53)', () => {
  let db: SqlDatabase

  beforeEach(async () => {
    db = await openTestDatabase()
  })

  const build = () => createBuildExportDocument(async () => ({ db, invoke: null, sendWaitingErase: async () => undefined }), { getItem: async () => null })()

  it('is in the file while it is stored: the check-in day and what it is', async () => {
    await storeLastAppOpenDay(db, '2026-12-16')
    const document = await build()
    expect(document.phone.lastOpenDay).toEqual({
      checkInDay: '2026-12-16',
      description: 'The app was last opened on 2026-12-16; Home uses it to say "Welcome back". Kept on this phone only.',
    })
    expect(document.phone.tables).not.toHaveProperty('sync_state')
  })

  it('is absent before the first open', async () => {
    const document = await build()
    expect(document.phone).not.toHaveProperty('lastOpenDay')
    expect(JSON.stringify(document)).not.toContain('last opened')
  })
})

// RF-224 (Dr. Fatima, 1 Jan 2027): the file itself explains `sleep_sync`, in the app's language, only when it has it.
describe('the notes at the top of the file (RF-224)', () => {
  const build = (db: SqlDatabase) => createBuildExportDocument(async () => ({ db, invoke: null, sendWaitingErase: async () => undefined }), { getItem: async () => null })()
  const addCheckIn = (db: SqlDatabase, { deleted = 0 } = {}) =>
    db.run("INSERT INTO checkins (id, day, mood, updated_at, deleted) VALUES ('c1', '2026-12-01', ?, '2026-12-01T20:00:00.000Z', ?)", [deleted === 1 ? null : 4, deleted])

  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it.each([
    ['en', "sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet."],
    [
      'az',
      'sleep_sync: bu gecənin yuxu vaxtlarının hesabınızda olub-olmadığını göstərir. 0 = göndəriləcək heç nə yoxdur, 1 = göndərilməyi gözləyən dəyişiklik var, 2 = bu vaxtlar hələ hesabınızda olmaya bilər.',
    ],
    [
      'ja',
      'sleep_sync：この夜の寝た時間と起きた時間が、アカウントにあるかどうかを示します。0 = 送るものはありません。1 = 送信を待っている変更があります。2 = これらの時間は、まだアカウントにない可能性があります。',
    ],
  ])('explain sleep_sync in %s, before the rows', async (language, note) => {
    const db = await openTestDatabase()
    await addCheckIn(db)
    await i18n.changeLanguage(language)
    const document = await build(db)
    expect(document.phone.tables.checkins?.[0]).toHaveProperty('sleep_sync', 0)
    expect(document.notes).toEqual([note])
    expect(Object.keys(document)).toEqual(['format', 'formatVersion', 'exportedAt', 'appVersion', 'notes', 'phone', 'serverIncluded', 'serverNotIncludedReason', 'server'])
  })

  it.each([
    ['there is no check-in', false],
    ['the only check-in is deleted', true],
  ])('are not there when %s: the file has no sleep_sync', async (_name, hasDeleted) => {
    const db = await openTestDatabase()
    if (hasDeleted) await addCheckIn(db, { deleted: 1 })
    const document = await build(db)
    expect(JSON.stringify(document)).not.toContain('sleep_sync')
    expect(document).not.toHaveProperty('notes')
  })
})
