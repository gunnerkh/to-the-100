/**
 * @jest-environment node
 */
// After an app update every table is downloaded once more in full (architecture 5.3.2, RF-242 and RF-261), and a download in
// pages ends. The server here pages and expires cursors as sync_pull does (pgTAP 55 checks the real one).
import type { AuthService } from '@tothe100/platform-auth'
import { createCheckInRepository, createHealthWeightRepository, createSyncOutboxRepository, createSyncStateRepository, migrations, runMigrations, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { appPullTables, createAppSync, type AppSyncDependencies } from './appSync'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const dayMs = 86_400_000
const start = Date.parse('2026-12-30T10:00:00.000Z')
let clock = start
beforeEach(() => {
  clock = start
})
const now = () => new Date(clock)

const auth = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
} as AuthService

type Row = Record<string, unknown> & { id: string; updated_at: string; deleted: boolean }
const idOf = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const checkInRow = (n: number, daysAgo: number): Row => ({
  id: idOf(n),
  day: `2026-10-${String(n).padStart(2, '0')}`,
  mood: 4,
  mood_tags: null,
  rested: null,
  drinks: null,
  smoke_free: null,
  good_groups: null,
  limit_answer: null,
  limit_groups: null,
  extras: null,
  updated_at: new Date(start - daysAgo * dayMs).toISOString(),
  deleted: false,
  device_id: 'phone-a',
})

const createServer = (rows: Row[]) => {
  const server = { checkIns: rows, pageSize: 500, pulls: [] as string[], beforePull: async (_cursor: string | null): Promise<void> => undefined }
  const isOld = (time: string | undefined) => time === undefined || Date.parse(time) < clock - 29 * dayMs
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const accepted = (args.p_records as { record: Row }[]).map(({ record }) => ({ ...record, updated_at: now().toISOString() }))
      if (args.p_table === 'checkins') server.checkIns = [...server.checkIns.filter(({ id }) => !accepted.some((row) => row.id === id)), ...accepted]
      return { data: { accepted }, error: null }
    }
    const cursor = (args.p_cursor ?? null) as string | null
    if (args.p_table !== 'checkins') return { data: { records: [], next_cursor: cursor, has_more: false }, error: null }
    server.pulls.push(cursor === null ? 'start' : 'on')
    // An endless download must fail the test, not hang it.
    if (server.pulls.length > 50) return { data: null, error: { code: '42501', message: 'The download never ends' } }
    await server.beforePull(cursor)
    const [at = '', id = '', known] = cursor?.split(',') ?? []
    if (cursor !== null && isOld(at) && isOld(known)) return { data: { records: [], next_cursor: null, has_more: false, cursor_expired: true }, error: null }
    const place = (row: Row) => `${row.updated_at},${row.id}`
    const found = server.checkIns.filter((row) => place(row) > `${at},${id}`).sort((a, b) => (place(a) < place(b) ? -1 : 1))
    const records = found.slice(0, server.pageSize)
    const last = records.at(-1)
    const hasMore = found.length > records.length
    const nextKnown = hasMore && cursor !== null ? known : now().toISOString()
    const position = last ? place(last) : cursor === null ? null : `${at},${id}`
    return { data: { records, next_cursor: position && [position, nextKnown].filter(Boolean).join(','), has_more: hasMore }, error: null }
  }
  return Object.assign(server, { rpc })
}

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (rpc: RpcCaller, options: Partial<AppSyncDependencies> = {}) => {
  const db = options.db ?? (await openTestDatabase())
  const sync = await createAppSync({
    db,
    backend: { auth, rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '0.1.0',
    buildCommit: 'first',
    newId,
    now,
    ...options,
  })
  opened.push(sync)
  return { db, sync }
}
const live = async (db: SqlDatabase) =>
  (await db.getAll<{ id: string }>('SELECT id FROM checkins WHERE deleted = 0 ORDER BY id')).map(({ id }) => Number(id.slice(-2)))
const stateOf = async (db: SqlDatabase, prefix: string) =>
  Object.fromEntries(
    (await db.getAll<{ key: string; value: string }>("SELECT key, value FROM sync_state WHERE key LIKE ? ORDER BY key", [`${prefix}.%`])).map(({ key, value }) => [
      key.slice(prefix.length + 1),
      value,
    ]),
  )

describe('an app update', () => {
  // Kept: how far the decisions were downloaded goes with every new decision (made_after, RF-226).
  const kept = ['consents']

  it('sends every downloaded table back to the start, marked as a full download', async () => {
    const { db } = await openPhone(createServer([]).rpc)
    const state = createSyncStateRepository(db)
    const neverDownloaded = 'tobacco'
    const downloaded = appPullTables.filter((table) => table !== neverDownloaded)
    for (const table of downloaded) await state.set(`cursor.${table}`, 'position')

    await openPhone(createServer([]).rpc, { db, buildCommit: 'second' })
    expect(await stateOf(db, 'cursor')).toEqual({ consents: 'position' })
    expect(await stateOf(db, 'fullPull')).toEqual(Object.fromEntries(downloaded.filter((table) => !kept.includes(table)).map((table) => [table, '[]'])))
  })

  it.each<[string, Partial<AppSyncDependencies>, boolean]>([
    ['the same build', {}, false],
    ['a new build with the same version (MOB-005)', { buildCommit: 'second' }, true],
    ['a new version', { appVersion: '0.2.0' }, true],
    ['a build that knows no commit', { buildCommit: undefined }, true],
  ])('%s', async (_name, build, isUpdate) => {
    const { db } = await openPhone(createServer([]).rpc)
    await createSyncStateRepository(db).set('cursor.focus', 'position')
    await openPhone(createServer([]).rpc, { db, ...build })
    expect(await stateOf(db, 'cursor')).toEqual(isUpdate ? {} : { focus: 'position' })
    // Once: the next start of the same build changes nothing.
    await createSyncStateRepository(db).set('cursor.focus', 'later')
    await openPhone(createServer([]).rpc, { db, ...build })
    expect(await stateOf(db, 'cursor')).toEqual({ focus: 'later' })
  })

  it('brings a row the old version left out, and removes one whose delete the server no longer has (RF-242)', async () => {
    const server = createServer([checkInRow(1, 60), checkInRow(2, 50), checkInRow(3, 1)])
    const { db, sync } = await openPhone(server.rpc)
    await sync.syncNow()
    expect(await live(db)).toEqual([1, 2, 3])
    sync.stop()

    // Older than this phone's position: an ordinary sync doesn't ask for it again.
    server.checkIns = [checkInRow(2, 50), checkInRow(3, 1), checkInRow(4, 40)]
    const same = await openPhone(server.rpc, { db })
    await same.sync.syncNow()
    expect(await live(db)).toEqual([1, 2, 3])
    same.sync.stop()

    const updated = await openPhone(server.rpc, { db, buildCommit: 'second' })
    await updated.sync.syncNow()
    expect(await live(db)).toEqual([2, 3, 4])
    expect(await stateOf(db, 'fullPull')).toEqual({})
  })

  // The migration clears the position itself, and `unparkAfterUpdate` skips a table without one (Hirao, RF-312).
  it.each<[string, Partial<AppSyncDependencies>]>([
    ['a new build', { buildCommit: 'second' }],
    ['a local build, not seen as an update', {}],
  ])('migration 31, then the start of %s: a check-in deleted long ago goes', async (_name, build) => {
    const server = createServer([checkInRow(2, 50)])
    const db = await openTestDatabase(migrations.filter(({ version }) => version < 31))
    await db.run("INSERT INTO checkins (id, day, mood, updated_at) VALUES (?, '2026-10-01', 4, ?), (?, '2026-10-02', 4, ?)", [
      idOf(1),
      checkInRow(1, 60).updated_at,
      idOf(2),
      checkInRow(2, 50).updated_at,
    ])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', 'position'), ('unparkedForVersion', '0.1.0+first')")
    await runMigrations(db, migrations)

    const { sync } = await openPhone(server.rpc, { db, ...build })
    await sync.syncNow()
    expect(await live(db)).toEqual([2])
    expect(await stateOf(db, 'fullPull')).toEqual({})
  })

  it.each<[string, Partial<AppSyncDependencies>]>([
    ['an app update', { buildCommit: 'second' }],
    ['no update', {}],
  ])('removes a row noted as seen by a full download that stopped before its first position, after %s', async (_name, build) => {
    const server = createServer([checkInRow(1, 60), checkInRow(2, 50)])
    const { db, sync } = await openPhone(server.rpc)
    await sync.syncNow()
    sync.stop()
    // The app stopped between the two writes: the rows are noted, the position isn't.
    const state = createSyncStateRepository(db)
    await state.set('fullPull.checkins', JSON.stringify([idOf(1), idOf(2)]))
    await state.set('cursor.checkins', null)

    // Row 1 was deleted on another phone, and the server no longer has the marker.
    clock += 40 * dayMs
    server.checkIns = [checkInRow(2, 50)]
    const later = await openPhone(server.rpc, { db, ...build })
    expect(await later.sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await live(db)).toEqual([2])
    expect(await stateOf(db, 'fullPull')).toEqual({})
  })

  it('keeps and sends what was not sent before it, parked or waiting, and what is entered while the download runs', async () => {
    const server = createServer([checkInRow(1, 60)])
    const { db, sync } = await openPhone(server.rpc)
    await sync.syncNow()
    sync.stop()
    const checkIns = createCheckInRepository(db)
    const enter = (day: string) => checkIns.saveAnswers(day, { mood: 3 }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })
    const outbox = createSyncOutboxRepository(db)
    await enter('2026-12-28')
    await outbox.park((await outbox.peek(10)).map(({ table, id }) => ({ table, id })))
    await enter('2026-12-29')
    expect(await outbox.unsyncedCounts()).toEqual({ waiting: 1, parked: 1 })

    const updated = await openPhone(server.rpc, { db, buildCommit: 'second' })
    server.beforePull = async () => {
      server.beforePull = async () => undefined
      await enter('2026-12-30')
    }
    await updated.sync.syncNow()
    await updated.sync.syncNow()
    const days = ['2026-10-01', '2026-12-28', '2026-12-29', '2026-12-30']
    expect((await checkIns.listDays('2026-01-01', '2026-12-31')).map(({ day }) => day)).toEqual(days)
    expect(server.checkIns.filter((row) => !row.deleted).map((row) => row.day).sort()).toEqual(days)
    expect(await outbox.unsyncedCounts()).toEqual({ waiting: 0, parked: 0 })
  })
})

describe('a download in pages (RF-261)', () => {
  it('of old rows only: ends, and the next sync goes on from there', async () => {
    const server = createServer([1, 2, 3, 4, 5].map((n) => checkInRow(n, 90 - n)))
    server.pageSize = 2
    const { db, sync } = await openPhone(server.rpc)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await live(db)).toEqual([1, 2, 3, 4, 5])
    expect(server.pulls).toEqual(['start', 'on', 'on'])
    clock += 20 * dayMs
    await sync.syncNow()
    clock += 20 * dayMs
    await sync.syncNow()
    expect(server.pulls).toEqual(['start', 'on', 'on', 'on', 'on'])
  })

  it('a row deleted on the other phone between two pages is gone here too, and the others stay', async () => {
    const server = createServer([1, 2, 3, 4, 5].map((n) => checkInRow(n, 90 - n)))
    server.pageSize = 2
    server.beforePull = async (cursor) => {
      if (cursor === null) return
      server.beforePull = async () => undefined
      // Row 1 came with the first page.
      server.checkIns = server.checkIns.map((row) => (row.id === idOf(1) ? { ...row, mood: null, deleted: true, updated_at: now().toISOString() } : row))
    }
    const { db, sync } = await openPhone(server.rpc)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await live(db)).toEqual([2, 3, 4, 5])
  })
})

// RF-286: the phone says that a weight's date was wrong, and keeps it whatever the server answers (Hirao).
describe('a weight saved while the clock was ahead, and the clock right again', () => {
  const settle = (db: SqlDatabase, day: string, at: string, kg: number | null) =>
    createHealthWeightRepository(db).settleReading(
      kg === null ? null : { weights: [{ day, kg }], fromDay: '2026-12-07', toDay: day, isAllowed: true },
      { today: day, arePastDaysSaved: true, updatedAt: at, newId },
    )

  it.each([
    ['the same row', false, null],
    ['another row', true, null],
    ['another row, for one with an original stamp', true, '1970-01-01T00:00:00+00:00'],
  ])('a server that answers without the yes, with %s: the phone keeps its own and sends it once', async (_name, isRekeyed, originalStamp) => {
    const db = await openTestDatabase()
    await storeSyncedHealthYes(db)
    await settle(db, '2027-01-05', '2027-01-05T09:00:00.000Z', 80)
    await settle(db, '2026-12-30', now().toISOString(), null)
    await db.run('UPDATE sync_outbox SET original_stamp = ?', [originalStamp])
    const server = createServer([])
    const sent: unknown[] = []
    const rpc: RpcCaller = async (fn, args) => {
      if (fn !== 'sync_push' || args.p_table !== 'health_daily') return server.rpc(fn, args)
      const [{ record }] = args.p_records as [{ record: Row & { date_was_wrong?: boolean } }]
      const { date_was_wrong: isDateWrong, ...rest } = record
      sent.push(isDateWrong)
      const own = { ...rest, id: isRekeyed ? idOf(1) : record.id, updated_at: '2027-01-10T10:00:01.000000+00:00' }
      return { data: isRekeyed ? { accepted: [], rekeyed: [{ from_id: record.id, record: own }] } : { accepted: [own], rekeyed: [] }, error: null }
    }
    const { sync } = await openPhone(rpc, { db })
    await sync.syncNow()
    await sync.syncNow()
    expect(sent).toEqual([true])
    const rows = await db.getAll<{ id: string }>('SELECT id, weight_kg AS kg, date_was_wrong AS mark, updated_at AS at FROM health_daily WHERE deleted = 0')
    expect(rows).toEqual([{ id: isRekeyed ? idOf(1) : expect.any(String), kg: 80, mark: 1, at: '2027-01-10T10:00:01.000000+00:00' }])
    expect(await db.getAll("SELECT 1 FROM sync_outbox WHERE table_name = 'health_daily'")).toEqual([])
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })
})
