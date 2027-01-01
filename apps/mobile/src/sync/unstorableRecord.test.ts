/**
 * @jest-environment node
 */
// One record this phone can never store doesn't stop sync (RF-230, architecture 5.3.2). The app's sync on a real database;
// the server here answers with what the test gives it.
import type { AuthService } from '@tothe100/platform-auth'
import { createCheckInRepository, createSyncOutboxRepository, createSyncStateRepository, StorageError, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller, SyncRecord, SyncTable } from '@tothe100/platform-sync'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { createAppSync } from './appSync'
import { createSyncStoreAdapter, type LocalSyncTable } from './syncAdapters'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-30T10:00:00.000Z')
// No column takes this mood: the table's own check refuses it.
const impossibleMood = 9

type Row = Record<string, unknown> & { id: string; updated_at: string; deleted: boolean }
const idOf = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const checkInRow = (n: number, changes: Record<string, unknown> = {}): Row => ({
  id: idOf(n),
  day: `2026-12-${String(n).padStart(2, '0')}`,
  mood: 4,
  mood_tags: null,
  rested: null,
  drinks: null,
  smoke_free: null,
  good_groups: null,
  limit_answer: null,
  limit_groups: null,
  extras: null,
  updated_at: `2026-12-29T10:00:${String(n).padStart(2, '0')}.000Z`,
  deleted: false,
  device_id: 'phone-a',
  ...changes,
})
const mealRow: Row = { id: idOf(50), day: '2026-12-05', good_groups: ['vegetables'], limit_groups: [], source: 'photo', updated_at: '2026-12-29T11:00:00.000Z', deleted: false, device_id: 'phone-a' }

const createServer = (tables: Partial<Record<SyncTable, Row[]>>) => {
  const server = { tables, answerPush: (rows: Row[]): Record<string, unknown> => ({ accepted: rows }), pushes: 0 }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const rows = (args.p_records as { record: Row }[]).map(({ record }) => ({ ...record, updated_at: '2026-12-30T10:00:01.000Z' }))
      if (args.p_table !== 'checkins') return { data: { accepted: rows }, error: null }
      server.pushes += 1
      return { data: server.answerPush(rows), error: null }
    }
    const cursor = (args.p_cursor ?? '') as string
    const place = (row: Row) => `${row.updated_at},${row.id}`
    const records = (server.tables[args.p_table as SyncTable] ?? []).filter((row) => place(row) > cursor)
    const last = records.at(-1)
    return { data: { records, next_cursor: last ? place(last) : args.p_cursor, has_more: false }, error: null }
  }
  return Object.assign(server, { rpc })
}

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

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (rpc: RpcCaller, { db, buildCommit = 'first' }: { db?: SqlDatabase; buildCommit?: string } = {}) => {
  const database = db ?? (await openTestDatabase())
  if (!db) await storeSyncedHealthYes(database)
  const sync = await createAppSync({
    db: database,
    backend: { auth, rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '0.1.0',
    buildCommit,
    newId,
    now,
  })
  opened.push(sync)
  return { db: database, sync }
}

const liveDays = async (db: SqlDatabase) =>
  (await db.getAll<{ day: string }>('SELECT day FROM checkins WHERE deleted = 0 ORDER BY day')).map(({ day }) => Number(day.slice(-2)))
const stateOf = (db: SqlDatabase, key: string) => createSyncStateRepository(db).get(key)
const enter = (db: SqlDatabase, day: string, mood = 3) =>
  createCheckInRepository(db).saveAnswers(day, { mood }, { updatedAt: now().toISOString(), newId, deviceId: 'phone-b' })

describe('in a page', () => {
  it('the others are stored, and the other tables; it is counted by its id only, and the position goes past it', async () => {
    const server = createServer({ checkins: [checkInRow(1), checkInRow(2, { mood: impossibleMood }), checkInRow(3)], food_days: [mealRow] })
    const { db, sync } = await openPhone(server.rpc)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', skipped: { checkins: 1 } })
    expect(await liveDays(db)).toEqual([1, 3])
    expect(await db.getAll('SELECT id FROM food_days')).toEqual([{ id: mealRow.id }])
    expect(await stateOf(db, 'skipped.checkins')).toBe(JSON.stringify([idOf(2)]))
    expect(await stateOf(db, 'cursor.checkins')).toContain(idOf(3))
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', skipped: {} })
  })

  it('a value of the wrong kind counts as one too', async () => {
    const { db, sync } = await openPhone(createServer({ checkins: [checkInRow(1, { mood: 2.5 }), checkInRow(2)] }).rpc)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', skipped: { checkins: 1 } })
    expect(await liveDays(db)).toEqual([2])
  })

  it('a later version the phone can store is stored, and no longer counted', async () => {
    const server = createServer({ checkins: [checkInRow(2, { mood: impossibleMood })] })
    const { db, sync } = await openPhone(server.rpc)
    await sync.syncNow()
    server.tables.checkins = [checkInRow(2, { updated_at: '2026-12-29T12:00:00.000Z' })]
    await sync.syncNow()
    expect(await liveDays(db)).toEqual([2])
    expect(await stateOf(db, 'skipped.checkins')).toBeNull()
  })

  it('an app update asks for it again', async () => {
    const server = createServer({ checkins: [checkInRow(1), checkInRow(2, { mood: impossibleMood })] })
    const { db, sync } = await openPhone(server.rpc)
    await sync.syncNow()
    sync.stop()
    // Stands in for a new version that can store it.
    server.tables.checkins = [checkInRow(1), checkInRow(2)]
    const updated = await openPhone(server.rpc, { db, buildCommit: 'second' })
    expect(await stateOf(db, 'skipped.checkins')).toBeNull()
    await updated.sync.syncNow()
    expect(await liveDays(db)).toEqual([1, 2])
  })
})

describe('not skipped: nothing of the page is stored, the position stays, and the next pass brings all of it', () => {
  it.each(['database or disk is full', 'database is locked', 'UNIQUE constraint failed: checkins.day'])('a failure that can pass: %s', async (message) => {
    const { db, sync } = await openPhone(createServer({ checkins: [checkInRow(1), checkInRow(2), checkInRow(3)] }).rpc)
    await db.execute(`CREATE TRIGGER fail_now BEFORE INSERT ON checkins WHEN NEW.id = '${idOf(2)}' BEGIN SELECT RAISE(ABORT, '${message}'); END`)
    await expect(sync.syncNow()).rejects.toThrow(message)
    expect(await liveDays(db)).toEqual([])
    expect(await stateOf(db, 'cursor.checkins')).toBeNull()
    await db.execute('DROP TRIGGER fail_now')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', skipped: {} })
    expect(await liveDays(db)).toEqual([1, 2, 3])
  })

  it('a failure that can pass, next to a record that is bad for good', async () => {
    const { db, sync } = await openPhone(createServer({ checkins: [checkInRow(1, { mood: impossibleMood }), checkInRow(2)] }).rpc)
    await db.execute(`CREATE TRIGGER fail_now BEFORE INSERT ON checkins WHEN NEW.id = '${idOf(2)}' BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END`)
    await expect(sync.syncNow()).rejects.toThrow('database or disk is full')
    expect(await stateOf(db, 'cursor.checkins')).toBeNull()
    expect(await stateOf(db, 'skipped.checkins')).toBeNull()
  })

  it('a delete', async () => {
    const { db, sync } = await openPhone(createServer({ checkins: [checkInRow(1), checkInRow(2, { deleted: true, mood: null, day: 'no day' })] }).rpc)
    await expect(sync.syncNow()).rejects.toThrow('CHECK constraint failed')
    expect(await stateOf(db, 'cursor.checkins')).toBeNull()
  })

  const bad = { id: 'bad', updatedAt: '2026-12-29T10:00:00.000Z', deleted: false, deviceId: null } satisfies SyncRecord
  const storeThatFails = async (table: SyncTable, error: Error) => {
    const db = await openTestDatabase()
    const local = { putWireRecords: () => Promise.reject(error) } as unknown as LocalSyncTable
    return (transaction: SqlDatabase) => createSyncStoreAdapter({ tables: { [table]: local }, state: createSyncStateRepository(transaction), transaction }).putRecords(table, [bad]).then(() => db)
  }
  const check = new Error('Error code 19: CHECK constraint failed: x')

  // `health_daily`: a weight left out could leave the low-weight protection off without anyone noticing.
  it.each<[SyncTable]>([['health_daily'], ['user_settings'], ['consents'], ['profile'], ['tobacco'], ['setup_answers'], ['review_days'], ['periodic_answers'], ['health_number_settings']])(
    'an answer that changes what the rest means: %s',
    async (table) => {
      const put = await storeThatFails(table, check)
      await expect((await openTestDatabase()).transaction(async (transaction) => void (await put(transaction)))).rejects.toBe(check)
    },
  )

  it.each(['healthConsentRequired', 'healthErased', 'restoreFollowed'] as const)('a refusal by the phone itself: %s', async (code) => {
    const refusal = new StorageError(code, 'CHECK constraint failed: only the code counts')
    const put = await storeThatFails('checkins', refusal)
    await expect((await openTestDatabase()).transaction(async (transaction) => void (await put(transaction)))).rejects.toBe(refusal)
  })
})

describe('in a push answer', () => {
  it("the others are stored, the phone keeps what it sent, and it isn't sent again", async () => {
    const server = createServer({})
    server.answerPush = (rows) => ({ accepted: rows.map((row) => (row.day === '2026-12-28' ? { ...row, mood: impossibleMood } : row)) })
    const { db, sync } = await openPhone(server.rpc)
    await enter(db, '2026-12-28')
    await enter(db, '2026-12-29')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', skipped: { checkins: 1 } })
    expect(await db.getAll('SELECT day, mood, updated_at FROM checkins ORDER BY day')).toEqual([
      { day: '2026-12-28', mood: 3, updated_at: now().toISOString() },
      { day: '2026-12-29', mood: 3, updated_at: '2026-12-30T10:00:01.000Z' },
    ])
    expect(await createSyncOutboxRepository(db).unsyncedCounts()).toEqual({ waiting: 0, parked: 0 })
  })

  it("as the account's record of the same day: this phone's own day stays and is parked, and the others go on", async () => {
    const server = createServer({})
    server.answerPush = (rows) => ({
      accepted: rows.filter((row) => row.day !== '2026-12-28'),
      rekeyed: rows.filter((row) => row.day === '2026-12-28').map((row) => ({ from_id: row.id, record: { ...row, id: idOf(28), mood: impossibleMood } })),
    })
    const { db, sync } = await openPhone(server.rpc)
    await enter(db, '2026-12-28')
    await enter(db, '2026-12-29')
    const result = await sync.syncNow()
    expect(result).toMatchObject({ status: 'complete', rekeyed: [], rejected: [], parked: [{ table: 'checkins', reason: 'unstorable' }], skipped: { checkins: 1 } })
    expect(await liveDays(db)).toEqual([28, 29])
    expect(await createSyncOutboxRepository(db).unsyncedCounts()).toEqual({ waiting: 0, parked: 1 })
    // Sent again and again, this older copy would replace what another phone saves meanwhile.
    await sync.syncNow()
    expect(server.pushes).toBe(1)
  })

  describe('as the same, and the person saves that day again during the push: it is not parked, and the next pass sends it', () => {
    const saveDuringPush = async (mood: number) => {
      const server = createServer({})
      const sent: unknown[] = []
      server.answerPush = (rows) => {
        sent.push(...rows.map((row) => row.mood))
        const isReplaced = (row: Row) => row.id !== idOf(28)
        const answer = (row: Row) => ({ ...row, id: idOf(28), mood: impossibleMood })
        return { accepted: rows.filter((row) => !isReplaced(row)), rekeyed: rows.filter(isReplaced).map((row) => ({ from_id: row.id, record: answer(row) })) }
      }
      let duringPush: (() => Promise<unknown>) | null = null
      const { db, sync } = await openPhone(async (fn, args) => {
        const answer = await server.rpc(fn, args)
        const save = fn === 'sync_push' ? duringPush : null
        if (save) duringPush = null
        await save?.()
        return answer
      })
      await enter(db, '2026-12-28')
      duringPush = () => enter(db, '2026-12-28', mood)
      const first = await sync.syncNow()
      const waiting = await createSyncOutboxRepository(db).unsyncedCounts()
      return { db, sync, sent, first, waiting }
    }

    it("other values: they move onto the account's record, which can then be stored", async () => {
      const { db, sync, sent, first, waiting } = await saveDuringPush(5)
      expect(first).toMatchObject({ status: 'complete', parked: [], skipped: {} })
      expect(waiting).toEqual({ waiting: 1, parked: 0 })
      expect(await sync.syncNow()).toMatchObject({ status: 'complete', parked: [] })
      expect(sent).toEqual([3, 5])
      expect(await db.getAll('SELECT id, mood FROM checkins')).toEqual([{ id: idOf(28), mood: 5 }])
      expect(await createSyncOutboxRepository(db).unsyncedCounts()).toEqual({ waiting: 0, parked: 0 })
    })

    it('a version the client can only tell apart by its place in the queue', async () => {
      const { db, sync, sent, first, waiting } = await saveDuringPush(3)
      expect(first).toMatchObject({ status: 'complete', parked: [], skipped: { checkins: 1 } })
      expect(waiting).toEqual({ waiting: 1, parked: 0 })
      expect(await sync.syncNow()).toMatchObject({ parked: [{ table: 'checkins', reason: 'unstorable' }] })
      expect(sent).toEqual([3, 3])
      expect(await liveDays(db)).toEqual([28])
    })
  })
})
