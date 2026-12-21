import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository, type CheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import type { CheckInSyncRecord, SqlDatabase } from './types'

let db: SqlDatabase
let repository: CheckInRepository
let outbox: SyncOutboxRepository
let ids = 0
const options = (updatedAt = '2026-11-29T20:00:00.000Z') => ({ updatedAt, newId: () => `id-${(ids += 1)}`, deviceId: 'phone-a' })
const day = '2026-11-29'

const remote = (overrides: Partial<CheckInSyncRecord> = {}): CheckInSyncRecord => ({
  id: 'server-1',
  updatedAt: '2026-11-29T21:00:00.000000+00:00',
  deleted: false,
  deviceId: 'phone-b',
  day,
  mood: 2,
  moodTags: ['work'],
  rested: null,
  drinks: 0,
  smokeFree: null,
  goodGroups: [],
  limitAnswer: false,
  limitGroups: null,
  extras: null,
  doneAt: null,
  ...overrides,
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  repository = createCheckInRepository(db)
  outbox = createSyncOutboxRepository(db)
})

describe('check-in repository: queueing for sync', () => {
  it('queues a new day as an insert with the wire fields only', async () => {
    await repository.saveAnswers(day, { mood: 4, sleepStart: '2026-11-28T23:00:00+01:00' }, options())

    const [entry] = await outbox.peek(10)
    expect(entry).toMatchObject({ table: 'checkins', id: 'id-1', operation: 'insert' })
    expect(entry?.record).toEqual({
      id: 'id-1',
      updatedAt: '2026-11-29T20:00:00.000Z',
      deleted: false,
      deviceId: 'phone-a',
      day,
      mood: 4,
      moodTags: null,
      rested: null,
      drinks: null,
      smokeFree: null,
      goodGroups: null,
      limitAnswer: null,
      limitGroups: null,
      extras: null,
      doneAt: null,
    })
  })

  it('keeps the waiting insert an insert when the day is edited again', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.saveAnswers(day, { drinks: 2 }, options('2026-11-29T20:05:00.000Z'))

    expect(await outbox.peek(10)).toMatchObject([{ operation: 'insert', record: { mood: 4, drinks: 2 } }])
  })

  it('queues an update for a record the server already has', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, { mood: 5 }, options())

    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: { mood: 5, deviceId: 'phone-a' } }])
  })

  it('does not queue or restamp a change of local-only fields (sleep times)', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, { sleepStart: '2026-11-28T23:00:00+01:00' }, options())

    expect(await outbox.size()).toBe(0)
    expect(await repository.loadDay(day)).toMatchObject({ updatedAt: remote().updatedAt })
  })

  it('decision 9: queues Done and undo as updates with doneAt; a call that changes nothing queues nothing', async () => {
    await repository.putSyncRecords([remote()])
    await repository.setDoneAt(day, '2026-11-29T20:10:00.000Z', options('2026-11-29T20:10:00.000Z'))

    expect(await outbox.peek(10)).toMatchObject([
      { id: 'server-1', operation: 'update', record: { doneAt: '2026-11-29T20:10:00.000Z', updatedAt: '2026-11-29T20:10:00.000Z', deviceId: 'phone-a' } },
    ])
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])
    await repository.setDoneAt(day, '2026-11-29T20:10:00.000Z', options())
    expect(await outbox.size()).toBe(0)

    await repository.setDoneAt(day, null, options('2026-11-29T20:20:00.000Z'))
    expect(await outbox.peek(10)).toMatchObject([{ operation: 'update', record: { doneAt: null } }])
  })

  it('decision 9: Done on a new day queues an insert with doneAt', async () => {
    await repository.setDoneAt(day, '2026-11-29T20:10:00.000Z', options())

    expect(await outbox.peek(10)).toMatchObject([{ id: 'id-1', operation: 'insert', record: { doneAt: '2026-11-29T20:10:00.000Z' } }])
  })

  it('clearing the last answer clears doneAt and queues it, even when that answer is a sleep time', async () => {
    await repository.putSyncRecords([remote({ mood: null, moodTags: null, drinks: null, goodGroups: null, limitAnswer: null })])
    await repository.saveAnswers(day, { sleepEnd: '2026-11-29T07:00:00+01:00' }, options())
    await repository.setDoneAt(day, '2026-11-29T20:10:00.000Z', options())
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])

    await repository.saveAnswers(day, { sleepEnd: null }, options('2026-11-29T20:30:00.000Z'))

    expect(await repository.loadDay(day)).toMatchObject({ doneAt: null })
    expect(await outbox.peek(10)).toMatchObject([{ operation: 'update', record: { doneAt: null } }])
  })

  it('queues a delete as a tombstone update', async () => {
    await repository.putSyncRecords([remote()])
    await repository.deleteDay(day, { updatedAt: '2026-11-29T22:00:00.000Z', deviceId: 'phone-a' })

    expect(await repository.loadDay(day)).toBeNull()
    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: { deleted: true, day, mood: null } }])
  })
})

describe('check-in repository: sync store', () => {
  it('writes pulled records with their doneAt and keeps the local-only fields', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, { sleepEnd: '2026-11-29T07:00:00+01:00' }, options())
    const pulled = remote({ mood: 3, doneAt: '2026-11-29T21:30:00.000+00:00', updatedAt: '2026-11-29T22:00:00.000000+00:00' })
    await repository.putSyncRecords([pulled])

    expect(await repository.loadDay(day)).toMatchObject({
      id: 'server-1',
      mood: 3,
      moodTags: ['work'],
      sleepEnd: '2026-11-29T07:00:00+01:00',
      doneAt: '2026-11-29T21:30:00.000+00:00',
    })
    expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toEqual(pulled)
  })

  it('keeps tombstones, which the day list leaves out', async () => {
    await repository.putSyncRecords([remote({ deleted: true })])

    expect(await repository.loadDay(day)).toBeNull()
    expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toMatchObject({ deleted: true })
    expect(await repository.listIds()).toEqual(['server-1'])
  })

  it('applies a tombstone and a new record for the same day in one page', async () => {
    await repository.putSyncRecords([remote()])
    await repository.putSyncRecords([remote({ id: 'server-2', mood: 5 }), remote({ deleted: true })])

    expect(await repository.loadDay(day)).toMatchObject({ id: 'server-2', mood: 5 })
  })

  it('skips a pulled record for a day with an unpushed local record', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.putSyncRecords([remote()])

    expect(await repository.loadDay(day)).toMatchObject({ id: 'id-1', mood: 4 })
  })

  it('replaces a local live record that has no unpushed change', async () => {
    await repository.putSyncRecords([remote({ id: 'old' })])
    await repository.putSyncRecords([remote({ id: 'new', mood: 1 })])

    expect(await repository.loadDay(day)).toMatchObject({ id: 'new', mood: 1 })
    expect((await repository.getSyncRecords(['old'])).get('old')).toMatchObject({ deleted: true })
  })

  it('marks records deleted without queueing', async () => {
    await repository.putSyncRecords([remote()])
    await repository.markDeleted(['server-1', 'missing'])

    expect(await repository.loadDay(day)).toBeNull()
    expect(await outbox.size()).toBe(0)
  })

  it('mergeInto a tombstone: the sleep times are held and fill it when the server record revives it (RF-114)', async () => {
    // The server's record for the day is on the phone as a tombstone (one live record per day, so a removed record
    // with sleep times can only meet a tombstone target, whose sleep times the tombstone trigger keeps empty).
    await repository.putSyncRecords([remote({ deleted: true })])
    await repository.saveAnswers(day, { mood: 4, sleepStart: '2026-11-28T23:00:00+01:00', sleepEnd: '2026-11-29T07:00:00+01:00' }, options())
    await outbox.discard([{ table: 'checkins', id: 'id-1' }])

    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })
    await repository.putSyncRecords([remote()])

    expect(await repository.loadDay(day)).toMatchObject({
      id: 'server-1',
      mood: 2,
      sleepStart: '2026-11-28T23:00:00+01:00',
      sleepEnd: '2026-11-29T07:00:00+01:00',
    })
    expect(await repository.listIds()).toEqual(['server-1'])
    // Local-only columns never sync: nothing is queued for the fill.
    expect(await outbox.size()).toBe(0)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('mergeInto a live record fills only its empty sleep times, from an older carry for the day (RF-114)', async () => {
    // The removed record is a tombstone (deleted here before its insert was pushed); the server's record is live.
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.deleteDay(day, options())
    await repository.putSyncRecords([remote()])
    await db.run("UPDATE checkins SET sleep_end = 'target-end' WHERE id = 'server-1'")
    await db.run(
      "INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-29', '{\"sleep_start\":\"carried-start\",\"sleep_end\":\"carried-end\"}')",
    )
    const queued = await outbox.size()

    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })

    expect(await db.getFirst("SELECT sleep_start, sleep_end FROM checkins WHERE id = 'server-1'")).toEqual({
      sleep_start: 'carried-start',
      sleep_end: 'target-end',
    })
    expect(await repository.listIds()).toEqual(['server-1'])
    expect(await outbox.size()).toBe(queued)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('mergeInto a record that is not on the phone holds the sleep times as usual', async () => {
    await repository.saveAnswers(day, { mood: 4, sleepEnd: '2026-11-29T07:00:00+01:00' }, options())

    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })
    await repository.putSyncRecords([remote()])

    expect(await repository.loadDay(day)).toMatchObject({ id: 'server-1', sleepEnd: '2026-11-29T07:00:00+01:00' })
  })

  it('a pulled record that revives a tombstone with no carry for the day has no sleep times', async () => {
    await repository.putSyncRecords([remote({ deleted: true })])
    await repository.putSyncRecords([remote()])

    expect(await repository.loadDay(day)).toMatchObject({ id: 'server-1', sleepStart: null, sleepEnd: null })
  })

  it('carries the local-only fields of a removed (rekeyed) record to the server record for the day', async () => {
    await repository.saveAnswers(day, { mood: 4, sleepEnd: '2026-11-29T07:00:00+01:00' }, options())
    await repository.setDoneAt(day, '2026-11-29T20:10:00.000Z', options())

    await repository.removeRecords(['id-1'])
    // The server copy carries the pushed doneAt.
    await repository.putSyncRecords([remote({ mood: 4, doneAt: '2026-11-29T20:10:00.000Z' })])

    expect(await repository.loadDay(day)).toMatchObject({
      id: 'server-1',
      mood: 4,
      sleepEnd: '2026-11-29T07:00:00+01:00',
      doneAt: '2026-11-29T20:10:00.000Z',
    })
    expect(await repository.listIds()).toEqual(['server-1'])
  })
})

describe('migration 4 backfill', () => {
  it('queues check-ins saved before sync as inserts, in the same shape as the repository', async () => {
    const older = await openMemoryDatabase()
    await runMigrations(older, migrations.slice(0, 3))
    const before = createCheckInRepository(older)
    // Version 3 has no outbox, so write the rows directly.
    await older.run(
      `INSERT INTO checkins (id, day, mood, mood_tags, smoke_free, good_groups, limit_answer, limit_groups, updated_at, device_id)
       VALUES ('old-1', '2026-11-28', 3, '["work"]', 0, '[]', 1, '["sweetsPastries"]', '2026-11-28T20:00:00.000Z', NULL)`,
    )
    await older.run(`INSERT INTO checkins (id, day, updated_at, deleted) VALUES ('gone', '2026-11-27', '2026-11-27T20:00:00.000Z', 1)`)

    await runMigrations(older, migrations)

    const entries = await createSyncOutboxRepository(older).peek(10)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ id: 'old-1', operation: 'insert', sequence: 1 })
    expect(entries[0]?.record).toEqual((await before.getSyncRecords(['old-1'])).get('old-1'))

    // The sequence carries on after the backfill.
    await createCheckInRepository(older).saveAnswers('2026-11-29', { mood: 1 }, options())
    expect((await createSyncOutboxRepository(older).peek(10)).map((entry) => entry.sequence)).toEqual([1, 2])
  })
})
