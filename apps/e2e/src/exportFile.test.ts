import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { exportFileProblems, optionsFromClasses, readLocalTableClasses } from './exportFile'

// The export file checker (export test plan section 5) against F15 plan 4. The table list comes from platform-storage's
// own classification, so a new local table makes the checker expect it in every export.
const healthErase = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'packages', 'platform-storage', 'src', 'healthErase.ts'), 'utf8')
const classes = readLocalTableClasses(healthErase)
const options = optionsFromClasses(classes)
const name = 'tothe100-export-2026-12-02.json'

const goodFile = (): Record<string, unknown> => ({
  format: 'tothe100-export',
  formatVersion: 1,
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
    settings: { appLock: false, needHelpCountry: 'AZ', checkInTime: '20:00' },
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
    const file = goodFile()
    ;(file.phone as { settings: Record<string, unknown> }).settings = { ...(file.phone as { settings: Record<string, unknown> }).settings, ...extra }
    expect(check(file).length).toBeGreaterThan(0)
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
    expect(check({ ...goodFile(), formatVersion: 2 }).some((problem) => problem.startsWith('formatVersion'))).toBe(true)
    expect(exportFileProblems(name, '{', options)).toEqual(['not valid JSON'])
  })
})
