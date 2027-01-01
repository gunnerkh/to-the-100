/**
 * @jest-environment node
 */
import {
  createCheckInRepository,
  createFocusRepository,
  createFoodDayRepository,
  createPeriodicAnswersRepository,
  createSyncOutboxRepository,
  createSyncStateRepository,
  createWeeklyAnswersRepository,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { createSyncClient, onlyForMemoryStore, type PushChange, type PushResult, type SyncRecord, type SyncTransport } from '@tothe100/platform-sync'
import { createOutboxAdapter, createSyncStoreAdapter, localSyncTables, toCheckInSyncRecord } from './syncAdapters'
import { openTestDatabase } from './testDatabase'

let db: SqlDatabase

beforeEach(async () => {
  db = await openTestDatabase()
})

const carryKeys = async () =>
  (await db.getAll<{ key: string }>("SELECT key FROM sync_state WHERE key LIKE 'carry.%' ORDER BY key")).map(({ key }) => key)

describe('createSyncStoreAdapter: carried values (RF-114)', () => {
  it("a completed full re-pull deletes the table's carried values, and only that table's", async () => {
    const store = createSyncStoreAdapter({ tables: {}, state: createSyncStateRepository(db) })
    await db.run(
      `INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-29', '{}'), ('carry.checkins.2026-11-30', '{}'),
        ('carry.food_days.2026-11-30', '{}')`,
    )

    await store.setFullPull('checkins', { seenIds: ['a'] })
    expect(await carryKeys()).toHaveLength(3)

    await store.setFullPull('checkins', null)
    expect(await store.getFullPull('checkins')).toBeNull()
    expect(await carryKeys()).toEqual(['carry.food_days.2026-11-30'])
  })

  it('keeps the full-pull state when clearing the carried values fails, so the next pass clears again', async () => {
    const state = createSyncStateRepository(db)
    const store = createSyncStoreAdapter({
      tables: {},
      state: { ...state, clearCarried: async () => Promise.reject(new Error('disk full')) },
    })
    await store.setFullPull('checkins', { seenIds: ['a'] })

    await expect(store.setFullPull('checkins', null)).rejects.toThrow('disk full')
    expect(await store.getFullPull('checkins')).toEqual({ seenIds: ['a'] })
  })
})

const day = '2026-11-29'
const saveOptions = (id: string) => ({ updatedAt: '2026-11-29T20:00:00.000Z', newId: () => id, deviceId: 'phone-a' })

// The server's record for the day, as a pull brings it.
const serverRecord = (overrides: Partial<SyncRecord> = {}): SyncRecord =>
  ({
    id: 'server-1',
    updatedAt: '2026-11-29T21:00:00.000000+00:00',
    deleted: false,
    deviceId: 'phone-b',
    day,
    mood: 2,
    moodTags: [],
    rested: null,
    drinks: 0,
    smokeFree: null,
    goodGroups: [],
    limitAnswer: false,
    limitGroups: null,
    extras: null,
    doneAt: null,
    ...overrides,
  }) as SyncRecord

// The app's tables (localSyncTables) on one test database: check-ins, food days and the weekly review tables.
const appTables = () => {
  const checkIns = createCheckInRepository(db)
  const tables = localSyncTables({
    checkIns,
    foodDays: createFoodDayRepository(db),
    weekly: {
      weeklyAnswers: createWeeklyAnswersRepository(db),
      periodicAnswers: createPeriodicAnswersRepository(db),
      focus: createFocusRepository(db),
    },
  })
  return { checkIns, store: createSyncStoreAdapter({ tables, state: createSyncStateRepository(db) }) }
}

const sleepTimes = async (id: string) =>
  db.getFirst<{ sleep_start: string | null; sleep_end: string | null }>('SELECT sleep_start, sleep_end FROM checkins WHERE id = ?', [id])

describe('createSyncStoreAdapter: removeRecords through localSyncTables (RF-114)', () => {
  it('passes mergeInto to the check-ins table, so a carry for the day fills the live server record', async () => {
    const { checkIns, store } = appTables()
    await store.putRecords('checkins', [serverRecord()])
    // The removed record is a tombstone for the same day (deleted here before its insert was pushed); sleep times
    // from an earlier removal wait in a carry. Without mergeInto they would stay held, away from the record.
    await db.run("INSERT INTO checkins (id, day, updated_at, deleted) VALUES ('local-1', ?, '2026-11-29T20:00:00.000Z', 1)", [day])
    await db.run(
      "INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-29', '{\"sleep_start\":\"carried-start\",\"sleep_end\":\"carried-end\"}')",
    )

    await store.removeRecords('checkins', ['local-1'], { mergeInto: 'server-1' })

    expect(await sleepTimes('server-1')).toEqual({ sleep_start: 'carried-start', sleep_end: 'carried-end' })
    expect(await checkIns.listIds()).toEqual(['server-1'])
    expect(await carryKeys()).toEqual([])
  })
})

describe('sync: a rekey onto a server record whose delete is parked on this phone (RF-115)', () => {
  // The server keeps one live record per day: an insert for a day it has goes onto that record (rekeyed).
  const createServer = () => {
    const pushed: PushChange[][] = []
    const transport: SyncTransport = {
      push: async (_table, changes) => {
        pushed.push([...changes])
        const stored = (record: SyncRecord) => ({ ...record, updatedAt: '2026-11-29T22:00:00.000000+00:00' })
        return {
          accepted: changes.filter(({ operation }) => operation === 'update').map(({ record }) => stored(record)),
          rekeyed: changes
            .filter(({ operation }) => operation === 'insert')
            .map(({ record }) => ({ fromId: record.id, record: { ...stored(record), id: 'server-1' } })),
          rejected: [],
          dropped: [],
        } satisfies PushResult
      },
      pull: async () => ({ records: [], nextCursor: null, hasMore: false, cursorExpired: false }),
    }
    return { transport, pushed }
  }

  it('keeps the re-entered day under the server id with its sleep times, and pushes an update, not the delete', async () => {
    const { checkIns, store } = appTables()
    const outboxRepository = createSyncOutboxRepository(db)
    const outbox = createOutboxAdapter(outboxRepository)
    const server = createServer()
    const client = createSyncClient({ transport: server.transport, outbox, store, inTransaction: onlyForMemoryStore({ outbox, store }), pullTables: ['checkins'] })
    await store.putRecords('checkins', [serverRecord()])
    // Deleted here; the delete was refused until it was parked (it waits for an app update).
    await checkIns.deleteDay(day, saveOptions('unused'))
    await outbox.park([{ table: 'checkins', id: 'server-1' }])
    // The day entered again: a new record, with sleep times.
    await checkIns.saveAnswers(day, { mood: 4, sleepStart: '2026-11-28T23:00:00+01:00', sleepEnd: '2026-11-29T07:00:00+01:00' }, saveOptions('local-1'))

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', rekeyed: [{ table: 'checkins', id: 'local-1' }] })
    expect(await checkIns.loadDay(day)).toMatchObject({ id: 'server-1', mood: 4, sleepStart: '2026-11-28T23:00:00+01:00' })
    expect(await checkIns.listIds()).toEqual(['server-1'])
    // The revived record took the carry the removed record left.
    expect(await carryKeys()).toEqual([])
    const waiting = await outboxRepository.peek(10)
    expect(waiting).toHaveLength(1)
    expect(waiting[0]).toMatchObject({ table: 'checkins', id: 'server-1', operation: 'update', parked: false })
    expect(toCheckInSyncRecord(waiting[0]?.record as SyncRecord)).toMatchObject({ id: 'server-1', deleted: false, mood: 4 })

    await client.sync()

    expect(server.pushed.at(-1)).toEqual([{ operation: 'update', record: expect.objectContaining({ id: 'server-1', deleted: false, mood: 4 }) }])
    expect(await outboxRepository.size()).toBe(0)
    expect(await checkIns.loadDay(day)).toMatchObject({ id: 'server-1', mood: 4, sleepStart: '2026-11-28T23:00:00+01:00' })
  })
})
