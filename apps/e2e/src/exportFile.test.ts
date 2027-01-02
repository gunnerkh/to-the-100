import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { exportFileProblems, exportFirstScoreSeenKeys, exportSettingsKeys, optionsFromClasses, readLocalTableClasses } from './exportFile'

// The export file checker (export test plan section 5) against F15 plan 4. The table list comes from platform-storage's
// own classification, so a new local table makes the checker expect it in every export.
const healthErase = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'packages', 'platform-storage', 'src', 'healthErase.ts'), 'utf8')
const classes = readLocalTableClasses(healthErase)
const options = optionsFromClasses(classes)
const name = 'tothe100-export-2026-12-02.json'

const units = { weightUnit: null, lengthUnit: null }
const otherSettings = { ...units, extrasEveryDay: false, checkInReminderOn: true, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00', notificationDetails: false }

const goodFile = (): Record<string, unknown> => ({
  format: 'tothe100-export',
  formatVersion: 2,
  exportedAt: '2026-12-02T09:00:00.000Z',
  appVersion: '1.0.0 (42)',
  phone: {
    tables: Object.fromEntries(
      options.userTables.map((table) => [
        table,
        table === 'profile'
          ? [{ id: 'p1', birth_year: 1965, height_cm: 175, updated_at: '2026-12-01T08:00:00.000Z', deleted: 0, device_id: 'd1' }]
          : table === 'checkins'
            ? [{ id: 'c1', day: '2026-12-01', updated_at: '2026-12-01T20:00:00.000Z', deleted: 0 }]
            : [],
      ]),
    ),
    settings: { appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings },
  },
  server: null,
  serverIncluded: false,
})
const check = (file: unknown, fileName = name): string[] => exportFileProblems(fileName, JSON.stringify(file), options)

describe('the table classes come from platform-storage', () => {
  it('reads every class, with the user tables and the two sync internals', () => {
    expect(classes.checkins).toBe('health')
    expect(classes.consents).toBe('consent')
    expect([...options.internalTables].sort()).toEqual(['sync_outbox', 'sync_state'])
    expect(options.userTables).toContain('user_settings')
    expect(options.userTables).not.toContain('sync_outbox')
  })
})

describe('exportFileProblems (F15 plan 4; PD4)', () => {
  it('passes a well-formed phone-only file', () => {
    expect(check(goodFile())).toEqual([])
  })

  it('passes a file with the server section', () => {
    expect(check({ ...goodFile(), server: { format: 'tothe100-server-export', formatVersion: 1, tables: {} }, serverIncluded: true })).toEqual([])
  })

  it.each([
    ['tothe100-export.json'],
    ['export-2026-12-02.json'],
    ['tothe100-export-2026-12-02.json.zip'],
  ])('rejects the file name %s', (fileName) => {
    expect(check(goodFile(), fileName).some((problem) => problem.startsWith('file name'))).toBe(true)
  })

  it('rejects a file whose name is days away from exportedAt', () => {
    expect(check(goodFile(), 'tothe100-export-2026-11-20.json').some((problem) => problem.includes('more than a day'))).toBe(true)
  })

  it('needs every classified user table, even when empty', () => {
    const file = goodFile()
    delete (file.phone as { tables: Record<string, unknown> }).tables.consents
    expect(check(file)).toContain('phone.tables has no "consents"')
  })

  it.each([['sync_outbox'], ['sync_state']])('never includes the sync internal %s', (table) => {
    const file = goodFile()
    ;(file.phone as { tables: Record<string, unknown> }).tables[table] = []
    expect(check(file)).toContain(`phone.tables has the sync internal "${table}"`)
  })

  it('flags a table nobody classified', () => {
    const file = goodFile()
    ;(file.phone as { tables: Record<string, unknown> }).tables.mystery = []
    expect(check(file).some((problem) => problem.includes('"mystery"'))).toBe(true)
  })

  it.each([
    [{ database_key: 'abc' }],
    [{ accessToken: 'abc' }],
    [{ refresh_token: 'abc' }],
    [{ sample_id: 'hk-1' }],
    [{ heart_rate: 61 }],
    [{ photo: 'x' }],
    [{ note: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig' }],
    [{ note: 'data:image/jpeg;base64,AAAA' }],
  ])('rejects secrets, tokens and raw data: %j', (extra) => {
    // In a table row, not phone.settings: there any extra key already fails EF4, which would hide a broken secret check.
    const file = goodFile()
    const tables = (file.phone as { tables: Record<string, Array<Record<string, unknown>>> }).tables
    tables.checkins = [{ ...tables.checkins?.[0], ...extra }]
    const [key] = Object.keys(extra)
    expect(check(file).some((problem) => problem.startsWith(`$.phone.tables.checkins[0].${key}:`))).toBe(true)
  })

  it('keeps dates and units as stored: ISO times, YYYY-MM-DD days, numbers for kg and cm', () => {
    const file = goodFile()
    const tables = (file.phone as { tables: Record<string, Array<Record<string, unknown>>> }).tables
    tables.checkins = [{ id: 'c1', day: '01/12/2026', updated_at: 'yesterday' }]
    tables.profile = [{ id: 'p1', height_cm: '175 cm', updated_at: '2026-12-01T08:00:00.000Z' }]
    const problems = check(file)
    expect(problems.some((problem) => problem.includes('checkins[0].day'))).toBe(true)
    expect(problems.some((problem) => problem.includes('checkins[0].updated_at'))).toBe(true)
    expect(problems.some((problem) => problem.includes('height_cm'))).toBe(true)
  })

  it('needs server null with serverIncluded false, or the export-data document', () => {
    expect(check({ ...goodFile(), serverIncluded: undefined })).toContain('server is null but serverIncluded is not false')
    const { server: _server, ...withoutServer } = goodFile()
    expect(check(withoutServer).some((problem) => problem.startsWith('server is missing'))).toBe(true)
    expect(check({ ...goodFile(), server: { tables: {} }, serverIncluded: true })).toContain('server is neither null nor the export-data document')
  })

  it('rejects wrong format, version and broken JSON', () => {
    expect(check({ ...goodFile(), format: 'other' }).some((problem) => problem.startsWith('format'))).toBe(true)
    expect(check({ ...goodFile(), formatVersion: 1 }).some((problem) => problem.startsWith('formatVersion'))).toBe(true)
    expect(exportFileProblems(name, '{', options)).toEqual(['not valid JSON'])
  })

  it('needs appLock as true or false', () => {
    const file = goodFile()
    ;(file.phone as { settings: Record<string, unknown> }).settings = { needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings }
    expect(check(file)).toContain('phone.settings.appLock is not true or false')
  })
})

// Two-phone tombstone plan TS9-TS10 (docs/qa/tombstone-two-phone-test-plan.md): Dr. Fatima's receipt check 5 item 3,
// architecture 5.3.5. The phone export (#153) and the server export (migration 20261213100000) leave deleted rows out;
// the checker fails a device or local-stack file that still has one.
describe('no deleted rows in either export (#151, #153)', () => {
  const withRows = (section: 'phone' | 'server', rows: Array<Record<string, unknown>>) => {
    const file = goodFile()
    if (section === 'phone') (file.phone as { tables: Record<string, unknown> }).tables.food_days = rows
    else Object.assign(file, { server: { format: 'tothe100-server-export', formatVersion: 1, tables: { food_days: rows } }, serverIncluded: true })
    return file
  }
  const live = { id: 'f1', day: '2026-12-01', good_groups: ['fruit'], updated_at: '2026-12-01T20:00:00.000Z', deleted: 0 }

  it.each([
    ['phone', 1],
    ['phone', true],
    ['server', true],
  ] as const)('flags a %s tombstone with deleted = %s', (section, deleted) => {
    const tombstone = { id: 'f2', day: '2026-12-02', updated_at: '2026-12-02T20:00:00.000Z', deleted }
    expect(check(withRows(section, [live, tombstone]))).toContain(`${section}.tables.food_days[1] is a deleted row; exports leave deleted items out`)
  })

  it.each([['phone'], ['server']] as const)('passes live %s rows (deleted 0 or false)', (section) => {
    expect(check(withRows(section, [live, { ...live, id: 'f3', deleted: false }]))).toEqual([])
  })
})

// EF4 (export test plan; architecture 5.4.2 section 8a; decision 63): phone.settings is exactly appLock,
// needHelpCountry, checkInTime, language and the four other reminder settings (NT7). Since #168 and #171 these checks are part of exportFileProblems, so every file above
// runs them too; this block names each rule.
describe('EF4: phone.settings in every export', () => {
  const withSettings = (settings: Record<string, unknown>) => ({ ...goodFile(), phone: { ...(goodFile().phone as object), settings } })
  const settingsProblems = (settings: Record<string, unknown>) => check(withSettings(settings)).filter((problem) => problem.startsWith('phone.settings'))

  it.each([
    [{ appLock: true, needHelpCountry: 'AZ', checkInTime: '07:30', language: 'az', ...otherSettings }],
    [{ appLock: false, needHelpCountry: 'JP', checkInTime: '00:00', language: 'ja', ...otherSettings }],
    [{ appLock: true, needHelpCountry: 'ZZ', checkInTime: '23:59', language: 'en', ...otherSettings }],
    [{ appLock: true, needHelpCountry: null, checkInTime: '20:00', language: null, ...otherSettings }],
    [{ appLock: false, needHelpCountry: null, checkInTime: null, language: null, ...otherSettings }],
  ])('passes %j', (settings) => {
    expect(check(withSettings(settings))).toEqual([])
  })

  it.each([
    ['a country name', 'Azerbaijan'],
    ['lower case', 'az'],
    ['mixed case', 'Az'],
    ['three letters', 'AZE'],
    ['one letter', 'A'],
    ['an empty string', ''],
    ['a number', 31],
    ['a locale', 'az-AZ'],
  ])('rejects needHelpCountry as %s', (_label, needHelpCountry) => {
    expect(settingsProblems({ appLock: false, needHelpCountry, checkInTime: '20:00', language: null, ...otherSettings })).toEqual([
      `phone.settings.needHelpCountry ${JSON.stringify(needHelpCountry)} is neither a two-letter capital country code (or ZZ) nor null`,
    ])
  })

  it.each([['8pm'], ['7:30'], ['24:00'], ['12:60'], ['20:00:00'], [''], [1200]])('rejects checkInTime %j', (checkInTime) => {
    expect(settingsProblems({ appLock: false, needHelpCountry: 'AZ', checkInTime, language: null, ...otherSettings })).toEqual([
      `phone.settings.checkInTime ${JSON.stringify(checkInTime)} is neither HH:MM nor null`,
    ])
  })

  it.each([['ru'], ['AZ'], ['phone'], [''], [1]])('rejects language %j', (language) => {
    expect(settingsProblems({ appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language, ...otherSettings })).toEqual([
      `phone.settings.language ${JSON.stringify(language)} is none of en, az, ja and null`,
    ])
  })

  it('takes each unit, and nothing else', () => {
    const base = { appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings }
    expect(settingsProblems({ ...base, weightUnit: 'kg', lengthUnit: 'cm' })).toEqual([])
    expect(settingsProblems({ ...base, weightUnit: 'lb', lengthUnit: 'ftIn' })).toEqual([])
    expect(settingsProblems({ ...base, weightUnit: 'st', lengthUnit: 'in' })).toEqual([
      'phone.settings.weightUnit "st" is none of kg, lb and null',
      'phone.settings.lengthUnit "in" is none of cm, ftIn and null',
    ])
    const { weightUnit: _weight, lengthUnit: _length, ...without } = base
    expect(settingsProblems(without)).toEqual(['phone.settings has no weightUnit (EF4)', 'phone.settings has no lengthUnit (EF4)'])
  })

  it.each([['true'], [1], [null]])('rejects appLock %j', (appLock) => {
    expect(settingsProblems({ appLock, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings })).toEqual(['phone.settings.appLock is not true or false'])
  })

  it('names each missing key (the #147 file had appLock only)', () => {
    expect(settingsProblems({ appLock: false, ...otherSettings })).toEqual(['phone.settings has no needHelpCountry (EF4)', 'phone.settings has no checkInTime (EF4)', 'phone.settings has no language (EF4)'])
    expect(settingsProblems({ ...otherSettings })).toEqual([
      'phone.settings.appLock is not true or false',
      'phone.settings has no needHelpCountry (EF4)',
      'phone.settings has no checkInTime (EF4)',
      'phone.settings has no language (EF4)',
    ])
  })

  it.each([['reviewDay'], ['needHelpRegion'], ['locale']])('rejects the extra key %s', (key) => {
    expect(settingsProblems({ appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings, [key]: 'x' })).toEqual([
      `phone.settings has "${key}", which is not one of ${exportSettingsKeys.join(', ')} (EF4)`,
    ])
  })

  it.each([['checkInReminderOn'], ['weeklyReviewReminderOn'], ['notificationDetails']])('%s is true or false', (key) => {
    const settings = { appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings }
    expect(settingsProblems({ ...settings, [key]: true })).toEqual([])
    expect(settingsProblems({ ...settings, [key]: false })).toEqual([])
    expect(settingsProblems({ ...settings, [key]: null })).toEqual([`phone.settings.${key} is not true or false (NT7)`])
  })

  it('extrasEveryDay is true or false', () => {
    const settings = { appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings }
    expect(settingsProblems({ ...settings, extrasEveryDay: true })).toEqual([])
    for (const extrasEveryDay of ['on', null]) expect(settingsProblems({ ...settings, extrasEveryDay })).toEqual(['phone.settings.extrasEveryDay is not true or false'])
  })

  it('weeklyReviewTime is a time outside quiet hours', () => {
    const problemsFor = (weeklyReviewTime: unknown) => settingsProblems({ appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00', language: null, ...otherSettings, weeklyReviewTime })
    for (const time of ['08:00', '21:29']) expect(problemsFor(time)).toEqual([])
    for (const time of ['07:59', '21:30', '6pm', null]) expect(problemsFor(time)).toEqual(['phone.settings.weeklyReviewTime is not HH:MM from 08:00 to 21:29 (NT7)'])
  })

  it('needs phone.settings to be an object', () => {
    expect(check({ ...goodFile(), phone: { ...(goodFile().phone as object), settings: null } })).toContain('phone.settings is missing')
  })

  // The app's ExportDocument type (Sulaman, #171) has exactly the keys the checker allows, so the two can't drift.
  const exportFlowSource = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'mobile', 'src', 'exportFlow.ts'), 'utf8')
  const settingsType = /settings:\s*\{([^}]*)\}/.exec(exportFlowSource)?.[1] ?? ''

  it('the app export document type has exactly the checked settings keys', () => {
    const typeKeys = [...settingsType.matchAll(/(\w+)\s*:/g)].map((match) => match[1])
    expect(typeKeys).toEqual([...exportSettingsKeys])
  })
})

// RF-100 (first-score-seen.md; Dr. Fatima's sign-off, 17 Dec): phone.firstScoreSeen while the first-score mark exists.
describe('RF-100: phone.firstScoreSeen', () => {
  const entry = { checkInDay: '2026-12-15', description: 'First score seen on 2026-12-15, waiting to be counted; deleted after 7 days or if you say no.' }
  const withEntry = (firstScoreSeen: unknown) => ({ ...goodFile(), phone: { ...(goodFile().phone as object), firstScoreSeen } })
  const entryProblems = (firstScoreSeen: unknown) => check(withEntry(firstScoreSeen)).filter((problem) => problem.startsWith('phone.firstScoreSeen'))

  it('passes a file with the entry, and one without it', () => {
    expect(check(withEntry(entry))).toEqual([])
    expect(check(goodFile())).toEqual([])
  })

  it.each([['2026-12-1'], ['15 Dec'], ['2026-12-15T08:00:00Z'], [null]])('rejects checkInDay %j', (checkInDay) => {
    expect(entryProblems({ ...entry, checkInDay })).toEqual(['phone.firstScoreSeen.checkInDay is not a YYYY-MM-DD day'])
  })

  it('needs a description, an object and no other key (no score, level or time)', () => {
    expect(entryProblems({ checkInDay: '2026-12-15' })).toEqual(['phone.firstScoreSeen.description is missing'])
    expect(entryProblems(null)).toEqual(['phone.firstScoreSeen is not an object (leave it out when there is no mark)'])
    expect(entryProblems({ ...entry, score: 72 })).toEqual(['phone.firstScoreSeen has "score", which is not one of checkInDay, description'])
  })

  // The app's FirstScoreSeenEntry type has exactly the keys the checker allows, so the two can't drift.
  it('the app export entry type has exactly the checked keys', () => {
    const exportFlowSource = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'mobile', 'src', 'exportFlow.ts'), 'utf8')
    const entryType = /type FirstScoreSeenEntry = \{([^}]*)\}/.exec(exportFlowSource)?.[1] ?? ''
    expect([...entryType.matchAll(/(\w+)\s*:/g)].map((match) => match[1])).toEqual([...exportFirstScoreSeenKeys])
  })
})

describe('the notes at the top (RF-224, EX23d)', () => {
  const withSleepSync = (notes?: unknown) => {
    const file = goodFile()
    ;(file.phone as { tables: Record<string, unknown> }).tables.checkins = [{ id: 'c1', day: '2026-12-01', sleep_sync: 2, deleted: 0 }]
    return notes === undefined ? file : { ...file, notes }
  }

  it.each([['sleep_sync: whether your account has it.'], ['sleep_sync：アカウントにあるかどうか。']])('passes a file that explains sleep_sync: %s', (note) => {
    expect(check(withSleepSync([note]))).toEqual([])
  })

  it.each([[undefined], [[]], [['another note']], ['sleep_sync: not a list'], [[1]]])('needs the note when a check-in has sleep_sync: %j', (notes) => {
    expect(check(withSleepSync(notes)).some((problem) => problem.startsWith('notes'))).toBe(true)
  })

  it('has none without the column', () => {
    expect(check({ ...goodFile(), notes: ['sleep_sync: whether your account has it.'] })).toEqual(['notes is there, but no check-in has sleep_sync'])
  })
})
