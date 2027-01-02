import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository, type CheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, readScoreChanges } from './scoreChanges'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import type { CheckInSyncRecord, SqlDatabase, SyncPayload } from './types'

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

const isTextList = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === 'string')
const fieldChecks: Record<Exclude<keyof CheckInSyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>, (value: unknown) => boolean> = {
  day: (value) => typeof value === 'string',
  mood: (value) => value === null || typeof value === 'number',
  moodTags: (value) => value === null || isTextList(value),
  rested: (value) => value === null || typeof value === 'number',
  drinks: (value) => value === null || typeof value === 'number',
  smokeFree: (value) => value === null || typeof value === 'boolean',
  goodGroups: (value) => value === null || isTextList(value),
  limitAnswer: (value) => value === null || typeof value === 'boolean',
  limitGroups: (value) => value === null || isTextList(value),
  extras: (value) => value === null || isTextList(value),
  doneAt: (value) => value === null || typeof value === 'string',
  sleepStart: (value) => value === undefined || value === null || typeof value === 'string',
  sleepEnd: (value) => value === undefined || value === null || typeof value === 'string',
  sleepCleared: (value) => value === undefined || typeof value === 'boolean',
  drinksFromLog: (value) => value === undefined || value === null || value === true,
  drinksSeen: (value) => value === undefined || value === null || typeof value === 'number',
  logGoodGroups: (value) => value === undefined || isTextList(value),
  logLimitGroups: (value) => value === undefined || isTextList(value),
}
const isCheckIn = (record: SyncPayload): record is SyncPayload & CheckInSyncRecord => Object.entries(fieldChecks).every(([field, isValid]) => isValid(record[field]))
const notAnswered = { mood: null, moodTags: null, rested: null, drinks: null, smokeFree: null, goodGroups: null, limitAnswer: null, limitGroups: null, extras: null, doneAt: null }
/** As the app reads it (syncAdapters.ts): what a waiting change doesn't name is empty. */
const readCheckIn = (queued: SyncPayload): CheckInSyncRecord => {
  const record: SyncPayload = { ...notAnswered, ...queued }
  if (!isCheckIn(record)) throw new Error('Not a check-in')
  return { ...record }
}

it('the reader of a queued check-in refuses anything else', () => {
  const queued: SyncPayload = { ...remote() }
  expect(readCheckIn(queued)).toEqual(remote())
  expect(() => readCheckIn({ ...queued, mood: '4' })).toThrow('Not a check-in')
  expect(() => readCheckIn({ id: 'a', updatedAt: 't', deleted: false, deviceId: null })).toThrow('Not a check-in')
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  repository = createCheckInRepository(db)
  outbox = createSyncOutboxRepository(db)
})

describe('check-in repository: queueing for sync', () => {
  it('queues a new day as an insert, with only what was answered', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())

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
    })
  })

  it('keeps the waiting insert an insert when the day is edited again', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.saveAnswers(day, { drinks: 2 }, options('2026-11-29T20:05:00.000Z'))

    expect(await outbox.peek(10)).toMatchObject([{ operation: 'insert', record: { mood: 4, drinks: 2 } }])
  })

  it('queues only the answers that changed, with those that already wait; sync reads the same (RF-312)', async () => {
    const stored = async () => (await repository.getSyncRecords(['server-1'])).get('server-1')
    await repository.putSyncRecords([remote()])
    expect(await stored()).toEqual(remote({ drinksFromLog: null }))

    await repository.saveAnswers(day, { drinks: 2 }, options())
    await repository.saveAnswers(day, { limitGroups: ['sugaryDrinks'], limitAnswer: true }, options())
    const waiting = { id: 'server-1', updatedAt: options().updatedAt, deleted: false, deviceId: 'phone-a', day, drinks: 2, drinksFromLog: null, drinksSeen: 0, limitAnswer: true, limitGroups: ['sugaryDrinks'] }
    expect((await outbox.peek(10)).map(({ record }) => record)).toEqual([waiting])
    expect(await stored()).toEqual(waiting)
  })

  it('a change from before the update waits as the whole record, and stays whole', async () => {
    await repository.putSyncRecords([remote()])
    await outbox.enqueue('checkins', remote(), 'update')
    await repository.saveAnswers(day, { drinks: 2 }, options())
    expect((await outbox.peek(10))[0]?.record).toEqual(remote({ drinks: 2, drinksFromLog: null, drinksSeen: 0, updatedAt: options().updatedAt, deviceId: 'phone-a' }))
  })

  it('queues an update for a record the server already has', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, { mood: 5 }, options())

    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: { mood: 5, deviceId: 'phone-a' } }])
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
    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: { deleted: true, day } }])
    expect((await outbox.peek(10))[0]?.record).not.toHaveProperty('mood')
  })
})

describe('check-in repository: sync store', () => {
  it('writes pulled records with their doneAt and keeps sleep times the record does not name', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, { sleepEnd: '2026-11-29T07:00:00+01:00' }, options())
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])
    const pulled = remote({ mood: 3, doneAt: '2026-11-29T21:30:00.000+00:00', updatedAt: '2026-11-29T22:00:00.000000+00:00' })
    await repository.putSyncRecords([pulled])

    expect(await repository.loadDay(day)).toMatchObject({
      id: 'server-1',
      mood: 3,
      moodTags: ['work'],
      sleepEnd: '2026-11-29T07:00:00+01:00',
      doneAt: '2026-11-29T21:30:00.000+00:00',
    })
    expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toMatchObject(pulled)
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
    expect(await outbox.size()).toBe(0)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it.each([
    ['fills it when it has no sleep times', null, { sleep_start: 'carried-start', sleep_end: 'carried-end', sleep_sync: 2 }],
    ['never mixes them with times it has', 'target', { sleep_start: 'target', sleep_end: 'target', sleep_sync: 0 }],
  ])('mergeInto a live record, with an older carry for the day: %s (RF-114)', async (_name, own, expected) => {
    // The removed record is a tombstone (deleted here before its insert was pushed); the server's record is live.
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.deleteDay(day, options())
    await repository.putSyncRecords([remote()])
    await db.run("UPDATE checkins SET sleep_start = ?, sleep_end = ? WHERE id = 'server-1'", [own, own])
    await db.run(
      "INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-29', '{\"sleep_start\":\"carried-start\",\"sleep_end\":\"carried-end\"}')",
    )
    const queued = await outbox.size()

    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })

    expect(await db.getFirst("SELECT sleep_start, sleep_end, sleep_sync FROM checkins WHERE id = 'server-1'")).toEqual(expected)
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

// RF-210 part S (docs/architecture/rf210-answers-sync.md section 5).
describe('sleep times and the account', () => {
  const night = { sleepStart: '2026-11-28T22:00:00.000Z', sleepEnd: '2026-11-29T06:00:00.000Z' }
  const otherNight = { sleepStart: '2026-11-28T23:30:00.000Z', sleepEnd: '2026-11-29T05:00:00.000Z' }
  const none = { sleepStart: null, sleepEnd: null }
  const later = (seconds: number) => `2026-11-29T22:00:0${seconds}.000000+00:00`
  const queued = async () => (await outbox.peek(10))[0]?.record
  const sent = () => outbox.discard([{ table: 'checkins', id: 'server-1' }])
  /** The day as it was on a phone before the update: the account has the check-in, not the times. */
  const confirmedBefore = async (times = night) => {
    await repository.putSyncRecords([remote()])
    await db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2', [times.sleepStart, times.sleepEnd])
  }

  it('confirmed times are queued as an update, and arrive on the other phone', async () => {
    await repository.putSyncRecords([remote()])
    await repository.saveAnswers(day, night, options())
    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: { ...night, updatedAt: options().updatedAt } }])

    await sent()
    await repository.putSyncRecords([remote({ ...night, updatedAt: later(1) })])
    expect(await repository.loadDay(day)).toMatchObject(night)
    expect(await repository.hasSleepTimesToSend()).toBe(false)
  })

  it('cleared times go as null and stay cleared; another phone clears its own', async () => {
    await repository.putSyncRecords([remote(night)])
    await repository.saveAnswers(day, none, options())
    expect(await queued()).toMatchObject(none)

    await sent()
    await repository.putSyncRecords([remote({ ...none, updatedAt: later(1) })])
    expect(await repository.loadDay(day)).toMatchObject(none)
    expect(await outbox.size()).toBe(0)

    // The other phone, which had the times from the account.
    await repository.putSyncRecords([remote({ ...night, updatedAt: later(2) })])
    await repository.putSyncRecords([remote({ ...none, updatedAt: later(3) })])
    expect(await repository.loadDay(day)).toMatchObject(none)
  })

  it('another answer leaves the times out, so it never overwrites the ones another phone just saved', async () => {
    await repository.putSyncRecords([remote(night)])
    await repository.saveAnswers(day, { mood: 5 }, options())
    expect(await queued()).not.toHaveProperty('sleepStart')
    expect(await queued()).not.toHaveProperty('sleepEnd')
  })

  it('a second answer before the push keeps the waiting change, also a cleared one', async () => {
    await repository.putSyncRecords([remote(night)])
    await repository.saveAnswers(day, none, options())
    await repository.saveAnswers(day, { mood: 5 }, options())
    expect(await queued()).toMatchObject({ mood: 5, ...none })
  })

  it('times from before the update are sent once the account turns out to have none', async () => {
    await confirmedBefore()
    // An answer in the meantime says nothing about them.
    await repository.saveAnswers(day, { mood: 5 }, options())
    expect(await queued()).not.toHaveProperty('sleepStart')
    await sent()

    expect(await repository.hasSleepTimesToSend()).toBe(false)
    await repository.putSyncRecords([remote({ mood: 5, ...none, updatedAt: later(1) })])
    // Only the times, and only if the account still has none (RF-227).
    expect(await outbox.peek(10)).toMatchObject([{ operation: 'update' }])
    expect(await queued()).toEqual({ id: 'server-1', ...night, sleepOnlyIfEmpty: true })
    expect(await repository.hasSleepTimesToSend()).toBe(true)
    expect(await repository.loadDay(day)).toMatchObject(night)
    expect(await db.getFirst('SELECT sleep_sync FROM checkins')).toEqual({ sleep_sync: 2 })

    // The server's answer: another phone saved the night in between.
    await sent()
    await repository.putSyncRecords([remote({ mood: 1, ...otherNight, updatedAt: later(2) })])
    expect(await repository.loadDay(day)).toMatchObject({ mood: 1, ...otherNight })
    expect(await db.getFirst('SELECT sleep_sync FROM checkins')).toEqual({ sleep_sync: 0 })
    expect(await repository.hasSleepTimesToSend()).toBe(false)
  })

  it('a night the person cleared in the account stays cleared: times from before the update go here too', async () => {
    await confirmedBefore()
    await repository.putSyncRecords([remote({ ...none, sleepCleared: true, updatedAt: later(1) })])
    expect(await repository.loadDay(day)).toMatchObject(none)
    expect(await repository.hasSleepTimesToSend()).toBe(false)
    expect(await db.getFirst('SELECT sleep_sync FROM checkins')).toEqual({ sleep_sync: 0 })
  })

  it('a night changed while its import waits goes as an ordinary change', async () => {
    await confirmedBefore()
    await repository.putSyncRecords([remote({ ...none, updatedAt: later(1) })])
    await repository.saveAnswers(day, otherNight, options())
    expect(await queued()).toMatchObject({ day, ...otherNight })
    expect(await queued()).not.toHaveProperty('sleepOnlyIfEmpty')
  })

  it('another answer while the import waits goes first; the import follows', async () => {
    await confirmedBefore()
    await repository.putSyncRecords([remote({ ...none, updatedAt: later(1) })])
    await repository.saveAnswers(day, { mood: 5 }, options())
    expect(await queued()).toMatchObject({ day, mood: 5 })
    expect(await queued()).not.toHaveProperty('sleepStart')
    await sent()
    await repository.putSyncRecords([remote({ mood: 5, ...none, updatedAt: later(2) })])
    expect(await queued()).toEqual({ id: 'server-1', ...night, sleepOnlyIfEmpty: true })
  })

  it('times from before the update give way to the account\'s', async () => {
    await confirmedBefore()
    await repository.putSyncRecords([remote({ ...otherNight, updatedAt: later(1) })])
    expect(await repository.loadDay(day)).toMatchObject(otherNight)
    expect(await outbox.size()).toBe(0)
  })

  it('times from before the update, changed before the first download: the change goes', async () => {
    await confirmedBefore()
    await repository.saveAnswers(day, otherNight, options())
    expect(await queued()).toMatchObject(otherNight)
  })

  it('a check-in deleted on another phone takes them along: nothing is sent', async () => {
    await confirmedBefore()
    await repository.putSyncRecords([remote({ ...none, deleted: true, updatedAt: later(1) })])
    expect(await outbox.size()).toBe(0)
    expect(await db.getFirst('SELECT sleep_start, sleep_end, sleep_sync FROM checkins')).toEqual({ sleep_start: null, sleep_end: null, sleep_sync: 0 })
  })

  it('a server without the columns takes nothing away, and the times are compared again later', async () => {
    await repository.putSyncRecords([remote(night)])
    await repository.putSyncRecords([remote({ mood: 1, updatedAt: later(1) })])
    expect(await repository.loadDay(day)).toMatchObject({ mood: 1, ...night })
    await repository.putSyncRecords([remote({ mood: 1, ...none, updatedAt: later(2) })])
    expect(await queued()).toMatchObject(night)
  })

  describe('a server that lost its columns (a rollback), with two nights synced', () => {
    const second = { id: 'server-2', day: '2026-11-28' }
    const secondNight = { sleepStart: '2026-11-27T22:00:00.000Z', sleepEnd: '2026-11-28T06:00:00.000Z' }
    const states = () => db.getAll('SELECT id, sleep_sync FROM checkins ORDER BY id')
    beforeEach(() => repository.putSyncRecords([remote(night), remote({ ...second, ...secondNight })]))

    it('one check-in without the fields marks both, so empty columns that come back erase neither', async () => {
      await repository.putSyncRecords([remote({ mood: 1, updatedAt: later(1) })])
      expect(await states()).toEqual([
        { id: 'server-1', sleep_sync: 2 },
        { id: 'server-2', sleep_sync: 2 },
      ])

      await repository.putSyncRecords([remote({ ...none, updatedAt: later(2) }), remote({ ...second, ...none, updatedAt: later(2) })])
      expect(await repository.loadDay(day)).toMatchObject(night)
      expect(await repository.loadDay(second.day)).toMatchObject(secondNight)
      const waiting = await outbox.peek(10)
      expect(waiting).toHaveLength(2)
      expect(waiting).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'server-1', record: expect.objectContaining(night) }),
          expect.objectContaining({ id: 'server-2', record: expect.objectContaining(secondNight) }),
        ]),
      )
    })

    it.each([
      ['an edit moved onto the server\'s row (a rekey)', async () => {
        const moved = remote({ mood: 2, updatedAt: options().updatedAt })
        await outbox.enqueue('checkins', moved, 'update')
        return moved
      }],
      ['a deleted check-in', async () => remote({ id: 'server-3', day: '2026-11-20', deleted: true, updatedAt: later(1) })],
    ])('%s without the fields marks nothing', async (_name, arrives) => {
      await repository.putSyncRecords([await arrives()])
      expect((await states()).filter((row) => (row as { sleep_sync: number }).sleep_sync !== 0)).toEqual([])
    })
  })

  it('a day saved on both phones before the update: the times carried from the removed row are sent', async () => {
    await repository.saveAnswers(day, { mood: 4 }, options())
    await db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2', [night.sleepStart, night.sleepEnd])
    await repository.removeRecords(['id-1'])
    await outbox.discard([{ table: 'checkins', id: 'id-1' }])
    await repository.putSyncRecords([remote(none)])
    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', operation: 'update', record: night }])
  })

  it('an edit moved onto the server\'s row stays to be sent (a rekey)', async () => {
    const moved = remote({ ...none, updatedAt: options().updatedAt })
    await outbox.enqueue('checkins', moved, 'update')
    await repository.putSyncRecords([moved])
    await repository.saveAnswers(day, { mood: 5 }, options())
    expect(await queued()).toMatchObject({ mood: 5, ...none })
  })

  it.each([
    ['an end before the start (the clocks went forward)', { sleepStart: '2026-11-29T06:30:00.000Z', sleepEnd: '2026-11-29T06:00:00.000Z' }],
    ['only one time', { sleepStart: night.sleepStart, sleepEnd: null }],
    ['another night', { sleepStart: '2026-11-25T22:00:00.000Z', sleepEnd: '2026-11-26T06:00:00.000Z' }],
    ['no time at all', { sleepStart: '23:00', sleepEnd: '07:00' }],
  ])('what the server would refuse goes as no times, so the other answers still arrive: %s', async (_name, times) => {
    await repository.saveAnswers(day, { mood: 4, ...times }, options())
    expect(await queued()).toMatchObject({ mood: 4, ...none })
  })

  it.each([
    ['the same time twice', '2026-11-29T06:00:00.000Z', '2026-11-29T06:00:00.000Z'],
    ['25 hours, the day the clocks go back', '2026-11-28T06:00:00.000Z', '2026-11-29T07:00:00.000Z'],
    ['a wake-up in Tokyo, the day before in UTC', '2026-11-28T14:00:00.000Z', '2026-11-28T21:00:00.000Z'],
    ['a late wake-up in Honolulu, the day after in UTC', '2026-11-29T18:00:00.000Z', '2026-11-30T09:45:00.000Z'],
  ])('sent as it is: %s', async (_name, sleepStart, sleepEnd) => {
    await repository.saveAnswers(day, { sleepStart, sleepEnd }, options())
    expect(await queued()).toMatchObject({ sleepStart, sleepEnd })
  })
})

describe('migration 21', () => {
  it('marks only live check-ins with times, and clears only the download position of the check-ins', async () => {
    const older = await openMemoryDatabase()
    await runMigrations(older, migrations.slice(0, 20))
    const insert = 'INSERT INTO checkins (id, day, mood, sleep_start, sleep_end, updated_at, deleted) VALUES (?, ?, 3, ?, ?, ?, ?)'
    await older.run(insert, ['with', '2026-11-28', '2026-11-27T22:00:00.000Z', '2026-11-28T06:00:00.000Z', 't', 0])
    await older.run(insert, ['without', '2026-11-27', null, null, 't', 0])
    await older.run(insert, ['deleted', '2026-11-26', null, null, 't', 1])
    await older.run("INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', 'c'), ('cursor.food_days', 'f')")

    await runMigrations(older, migrations)

    expect(await older.getAll('SELECT id, sleep_sync, updated_at FROM checkins ORDER BY id')).toEqual([
      { id: 'deleted', sleep_sync: 0, updated_at: 't' },
      { id: 'with', sleep_sync: 2, updated_at: 't' },
      { id: 'without', sleep_sync: 0, updated_at: 't' },
    ])
    expect(await older.getAll("SELECT key FROM sync_state WHERE key LIKE 'cursor.%'")).toEqual([{ key: 'cursor.food_days' }])
    expect(await createSyncOutboxRepository(older).size()).toBe(0)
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

// Architecture 5.3.12: the server fills an empty night from an older row after a restore, unless the phone says it was cleared.
describe('a cleared night says so', () => {
  const night = { sleepStart: '2026-11-28T22:00:00.000Z', sleepEnd: '2026-11-29T06:00:00.000Z' }
  const none = { sleepStart: null, sleepEnd: null }
  const cleared = { ...none, sleepCleared: true }
  const later = (seconds: number) => `2026-11-29T22:00:0${seconds}.000000+00:00`
  const queued = async () => (await outbox.peek(10))[0]?.record
  const marks = async () => (await db.getAll<{ sleep_cleared: number | null }>('SELECT sleep_cleared FROM checkins ORDER BY id')).map((row) => row.sleep_cleared)
  const save = (answers: Parameters<CheckInRepository['saveAnswers']>[1]) => repository.saveAnswers(day, answers, options())
  const send = async (edit?: () => Promise<void>) => {
    const pushed = await outbox.peek(10)
    // As it was pushed, so read before the edit.
    const sent = pushed.map(({ record, sequence }) => ({ record: readCheckIn(record), sequence, tookSleepTimes: true }))
    await edit?.()
    await repository.markSent(sent)
    await outbox.acknowledge(pushed)
  }

  it('when its times are removed, until there are new ones', async () => {
    await repository.putSyncRecords([remote(night)])
    await save(none)
    expect(await queued()).toMatchObject(cleared)
    expect(await marks()).toEqual([1])

    // Removed again: nothing new, still cleared.
    await save(none)
    expect(await queued()).toMatchObject(cleared)

    await save(night)
    expect(await queued()).toMatchObject(night)
    expect(await queued()).not.toHaveProperty('sleepCleared')
    expect(await marks()).toEqual([null])
  })

  it('the app sees it on the record, also when another phone removed them; not on a night without times', async () => {
    const isCleared = async () => (await repository.loadDay(day))?.sleepCleared
    await repository.putSyncRecords([remote()])
    await save(none)
    expect(await repository.loadDay(day)).not.toHaveProperty('sleepCleared')
    await repository.putSyncRecords([remote({ ...cleared, updatedAt: later(1) })])
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])
    expect(await isCleared()).toBe(true)
    await save(night)
    expect(await isCleared()).toBeUndefined()
    await save(none)
    expect((await repository.listDays(day, day))[0]?.sleepCleared).toBe(true)
  })

  describe('and is on the list past scores follow (RF-223)', () => {
    const entry = [`sleepCleared ${day}`]
    const list = async () => (await readScoreChanges(db)).filter(({ kind }) => kind !== 'checkInAnswered').map((change) => `${change.kind} ${change.day}`)
    const pull = (fields: Partial<CheckInSyncRecord>, seconds = 1) => repository.putSyncRecords([remote({ ...fields, updatedAt: later(seconds) })])

    it('cleared here, in the transaction of the change', async () => {
      await save(night)
      await save({ sleepStart: night.sleepStart, sleepEnd: '2026-11-29T05:00:00.000Z' })
      await save({ mood: 5 })
      expect(await list()).toEqual([])
      await db.transaction(async (transaction) => {
        await createCheckInRepository({ ...transaction, transaction: (run) => run(transaction) }).saveAnswers(day, none, options())
        throw new Error('stopped')
      }).catch(() => undefined)
      expect(await list()).toEqual([])
      await save(none)
      expect(await list()).toEqual(entry)
    })

    it('cleared here again, or a night that never had times: nothing', async () => {
      await save({ mood: 4 })
      await save(none)
      expect(await list()).toEqual([])
      await save(night)
      await save(none)
      await clearScoreChanges(db, await readScoreChanges(db))
      await save(none)
      expect(await list()).toEqual([])
    })

    it('cleared on the other phone: once, and only when this phone had the times', async () => {
      await pull(cleared, 1)
      expect(await list()).toEqual([])
      await pull(night, 2)
      await pull({ ...night, sleepEnd: '2026-11-29T05:00:00.000Z' }, 3)
      // The account only lost the times (a restore), or doesn't say: nobody cleared them.
      await pull({ mood: 1 }, 4)
      expect(await list()).toEqual([])
      await pull(cleared, 5)
      expect(await list()).toEqual(entry)
      await clearScoreChanges(db, await readScoreChanges(db))
      await pull(cleared, 6)
      expect(await list()).toEqual([])
    })

    it('empty on the account without the mark: nobody cleared it', async () => {
      await pull(night, 1)
      await pull(none, 2)
      expect(await list()).toEqual([])
    })

    it.each<[string, () => Promise<void>]>([
      ['here', () => repository.deleteDay(day, options())],
      ['on the other phone', () => pull({ deleted: true, ...none })],
      ['on the other phone, and made again without times', () => repository.putSyncRecords([remote({ id: 'server-2', ...none }), remote({ deleted: true, ...none })])],
      ['by the server, which no longer has it', () => repository.markDeleted(['server-1'])],
    ])('the whole check-in deleted %s: only when it had times', async (_name, remove) => {
      await pull({ ...none })
      await remove()
      expect(await list()).toEqual([])
      await repository.putSyncRecords([remote({ id: 'server-2', deleted: true, ...none }), remote({ ...night, updatedAt: later(2) })])
      await outbox.discard([{ table: 'checkins', id: 'server-1' }])
      await remove()
      expect(await list()).toEqual(entry)
    })

    it('a record moved onto the server\'s row: its times are carried, so only a clear there counts', async () => {
      await save(night)
      const id = (await repository.loadDay(day))!.id
      await repository.removeRecords([id])
      expect(await list()).toEqual([])
      await pull(cleared)
      expect(await list()).toEqual(entry)
    })
  })

  it('not when it never had times, or when its times can\'t be sent', async () => {
    await repository.putSyncRecords([remote()])
    await save(none)
    expect(await queued()).toMatchObject(none)
    expect(await queued()).not.toHaveProperty('sleepCleared')
    expect(await marks()).toEqual([null])

    await save({ sleepStart: night.sleepEnd, sleepEnd: night.sleepStart })
    expect(await queued()).toMatchObject(none)
    expect(await queued()).not.toHaveProperty('sleepCleared')
  })

  it('cleared offline and sent later, also with another answer; once sent, the next change leaves it out', async () => {
    await save({ mood: 4, ...night })
    await save(none)
    await save({ mood: 5 })
    expect(await outbox.peek(10)).toMatchObject([{ operation: 'insert', record: { mood: 5, ...cleared } }])

    await send(() => save({ mood: 1 }))
    expect(await queued()).toMatchObject({ mood: 1 })
    for (const field of ['sleepStart', 'sleepEnd', 'sleepCleared']) expect(await queued()).not.toHaveProperty(field)
    expect(await marks()).toEqual([1])
  })

  it('still has to say so when times came and went while "no times" was being sent', async () => {
    await repository.putSyncRecords([remote()])
    await save(none)
    await send(async () => {
      await save(night)
      await save(none)
    })
    expect(await queued()).toMatchObject(cleared)
    await send()
    expect(await outbox.size()).toBe(0)
  })

  it('the mark arrives from the server, and goes with new times or a delete', async () => {
    const fromServer = (fields: Partial<CheckInSyncRecord>, seconds: number) => repository.putSyncRecords([remote({ ...none, ...fields, updatedAt: later(seconds) })])
    await fromServer({ sleepCleared: true }, 1)
    expect(await marks()).toEqual([1])
    // Another answer says nothing about the night.
    await save({ mood: 5 })
    expect(await queued()).not.toHaveProperty('sleepEnd')
    expect(await queued()).not.toHaveProperty('sleepCleared')
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])

    await fromServer(night, 2)
    expect(await marks()).toEqual([null])
    await fromServer({ sleepCleared: true }, 3)
    await fromServer({}, 4)
    expect(await marks()).toEqual([null])

    await fromServer({ sleepCleared: true }, 5)
    await repository.deleteDay(day, options())
    expect(await marks()).toEqual([null])
    expect(await queued()).not.toHaveProperty('sleepCleared')
  })

  it('a night cleared on the account\'s row stays cleared when older times come with the row that goes', async () => {
    await repository.putSyncRecords([remote({ ...cleared, updatedAt: later(1) })])
    await db.run("INSERT INTO checkins (id, day, updated_at, deleted) VALUES ('id-1', '2026-11-28', ?, 1)", [later(0)])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-28', ?)", [JSON.stringify({ sleep_start: night.sleepStart, sleep_end: night.sleepEnd })])
    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })
    expect(await repository.loadDay(day)).toMatchObject(none)
    expect(await marks()).toEqual([1])
    expect(await repository.listIds()).toEqual(['server-1'])
  })

  it.each([
    ['a check-in that isn\'t here yet', false],
    ['one that is here', true],
  ])('goes along when the row moves onto the account\'s: %s', async (_name, isHere) => {
    await save({ mood: 4, ...night })
    await save(none)
    await send()
    if (isHere) {
      // The day's row was deleted here, so the account's own can be here too.
      await db.run("UPDATE checkins SET day = '2026-11-28'")
      await repository.putSyncRecords([remote()])
    }
    // Older times that wait for this day don't fill the night again.
    await db.run("INSERT INTO sync_state (key, value) VALUES (?, ?)", [`carry.checkins.${isHere ? '2026-11-28' : '2026-11-27'}`, '{"sleep_start":"a","sleep_end":"b"}'])
    await repository.removeRecords(['id-1'], isHere ? { mergeInto: 'server-1' } : undefined)
    await outbox.enqueue('checkins', remote({ mood: 1 }), 'update')
    await repository.putSyncRecords([remote({ mood: 1 })])
    expect(await repository.loadDay(day)).toMatchObject({ mood: 1, ...none })
    expect(await marks()).toEqual([1])
  })

  // The steps of `applyRekey` when a row sent again lands on a row whose delete still waits (architecture 5.3.12).
  it('a night that never reached the account survives when the account\'s row replaces a waiting delete', async () => {
    await repository.putSyncRecords([remote()])
    await repository.deleteDay(day, options())
    await save({ mood: 4, ...night })
    await db.run('UPDATE checkins SET sleep_sync = 2 WHERE deleted = 0')
    await outbox.discard([{ table: 'checkins', id: 'server-1' }])
    await repository.removeRecords(['id-1'], { mergeInto: 'server-1' })
    await repository.putSyncRecords([remote({ ...none, updatedAt: later(1) })])
    await outbox.discard([{ table: 'checkins', id: 'id-1' }])
    expect(await repository.loadDay(day)).toMatchObject({ id: 'server-1', mood: 2, ...night })
    // Only the store's own sending of the night waits.
    expect(await outbox.peek(10)).toMatchObject([{ id: 'server-1', record: { ...night, sleepOnlyIfEmpty: true } }])
  })

  it('phone migration 22 leaves the check-ins and a full queue as they are, with no night marked', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.filter(({ version }) => version < 22))
    await old.run(
      `INSERT INTO checkins (id, day, mood, sleep_start, sleep_end, sleep_sync, updated_at, deleted) VALUES
         ('times', '2026-11-27', 3, ?, ?, 1, 't1', 0), ('empty', '2026-11-28', 4, NULL, NULL, 1, 't2', 0), ('gone', '2026-11-29', 5, NULL, NULL, 0, 't3', 1)`,
      [night.sleepStart, night.sleepEnd],
    )
    for (const [index, id] of ['times', 'empty', 'gone'].entries()) {
      await old.run('INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence, rejections, parked) VALUES (?, ?, ?, ?, ?, ?, ?)', ['checkins', id, 'update', JSON.stringify({ id, ...none }), index, index, index % 2])
    }
    const rows = await old.getAll<object>('SELECT * FROM checkins ORDER BY id')
    const queue = await old.getAll<object>('SELECT * FROM sync_outbox ORDER BY sequence')

    await runMigrations(old, migrations)

    expect(await old.getAll('SELECT * FROM checkins ORDER BY id')).toEqual(rows.map((row) => ({ ...row, sleep_cleared: null, drinks_from_log: null })))
    expect(await old.getAll('SELECT * FROM sync_outbox ORDER BY sequence')).toEqual(queue.map((row) => ({ ...row, original_stamp: null, server_stamp: null, changes_after: null })))
    // The column holds yes or nothing, and a row that becomes a tombstone loses it.
    await expect(old.run("UPDATE checkins SET sleep_cleared = 0 WHERE id = 'empty'")).rejects.toThrow()
    await old.run("UPDATE checkins SET sleep_cleared = 1 WHERE id = 'empty'")
    await old.run("UPDATE checkins SET deleted = 1 WHERE id = 'empty'")
    expect(await old.getFirst("SELECT sleep_cleared FROM checkins WHERE id = 'empty'")).toEqual({ sleep_cleared: null })
  })
})

// RF-212: who gave the number of drinks. The mark goes with it to the account (RF-267 part 3).
describe('the number of drinks a log filled in', () => {
  const log = (drinks: number | null, updatedAt?: string) => repository.saveAnswers(day, { drinks }, { ...options(updatedAt), isFromLog: true })
  const tap = (drinks: number | null, updatedAt?: string) => repository.saveAnswers(day, { drinks }, options(updatedAt))
  const isMarked = async () => (await repository.loadDay(day))?.drinksFromLog === true
  const storedMarks = () => db.getAll('SELECT id FROM checkins WHERE drinks_from_log IS NOT NULL')
  const carried = () => db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")
  const later = '2026-11-29T21:30:00.000Z'

  it('is sent with its mark and the number shown before, and exported with the mark only', async () => {
    await log(2)
    expect(await isMarked()).toBe(true)
    const sent = [(await outbox.peek(10))[0]?.record, (await repository.getSyncRecords(['id-1'])).get('id-1')]
    for (const record of sent) expect(record).toMatchObject({ drinks: 2, drinksFromLog: true, drinksSeen: -1 })
    const exported = await exportLocalData(db)
    expect(exported.checkins).toMatchObject([{ drinks: 2, drinks_from_log: 1 }])
    expect(JSON.stringify(exported)).not.toMatch(/seen/i)
  })

  it('another answer leaves the mark, and another number from the person takes it away', async () => {
    await log(2)
    await repository.saveAnswers(day, { mood: 4 }, options())
    await repository.setDoneAt(day, later, options())
    expect(await isMarked()).toBe(true)
    await tap(0)
    expect(await repository.loadDay(day)).toMatchObject({ drinks: 0 })
    expect(await isMarked()).toBe(false)
  })

  it('the same number from the person takes the mark away and is sent; no past score follows', async () => {
    await log(2)
    await outbox.discard([{ table: 'checkins', id: 'id-1' }])
    await clearScoreChanges(db, await readScoreChanges(db))
    const before = await repository.loadDay(day)
    await tap(2, later)
    const { drinksFromLog, ...rest } = before!
    expect(drinksFromLog).toBe(true)
    expect(await repository.loadDay(day)).toEqual({ ...rest, updatedAt: later })
    expect((await outbox.peek(10))[0]?.record).toMatchObject({ drinks: 2, drinksFromLog: null, drinksSeen: 2 })
    expect(await readScoreChanges(db)).toEqual([])
  })

  it('"Clear" takes the mark away, and the next log fills in again', async () => {
    await log(2)
    await tap(null)
    expect(await storedMarks()).toEqual([])
    await log(3)
    expect(await repository.loadDay(day)).toMatchObject({ drinks: 3, drinksFromLog: true })
  })

  it.each([
    ['another number without the mark takes it away', { drinks: 1 }, false],
    ['no number takes it away', { drinks: null }, false],
    ['the same number without the mark takes it away', { drinks: 2, mood: 5 }, false],
    ['a number with the mark has it', { drinks: 3, drinksFromLog: true as const }, true],
  ])('%s', async (_name, change, expected) => {
    await log(2)
    await outbox.discard([{ table: 'checkins', id: 'id-1' }])
    await repository.putSyncRecords([remote({ id: 'id-1', ...change })])
    expect(await repository.loadDay(day)).toMatchObject(change)
    expect(await isMarked()).toBe(expected)
  })

  it('the number of another phone has no mark', async () => {
    await repository.putSyncRecords([remote({ drinks: 2 })])
    expect(await isMarked()).toBe(false)
  })

  // As `applyRekey` does it: the row goes, and the account's row for that day comes with this phone's answers or its own.
  it.each([
    ["this phone's number, with its mark", 2, true],
    ["the other phone's number, without one", 3, false],
  ])('both phones made the day offline, and the account has %s', async (_name, drinks, expected) => {
    for (const isHere of [false, true]) {
      if (isHere) await repository.putSyncRecords([remote({ deleted: true })])
      await log(2)
      const { id } = (await repository.loadDay(day))!
      await repository.removeRecords([id], isHere ? { mergeInto: 'server-1' } : undefined)
      await outbox.discard([{ table: 'checkins', id }])
      await repository.putSyncRecords([remote({ drinks, drinksFromLog: expected ? true : null })])
      expect(await repository.loadDay(day)).toMatchObject({ id: 'server-1', drinks })
      expect(await isMarked()).toBe(expected)
      expect(await carried()).toEqual([])
    }
  })

  it("a day's carried sleep times from before the mark still fit", async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES (?, ?)", [`carry.checkins.${day}`, '{"sleep_start":"a","sleep_end":"b","sleep_sync":2,"sleep_cleared":null}'])
    await repository.putSyncRecords([remote({ drinks: 2 })])
    expect(await repository.loadDay(day)).toMatchObject({ sleepStart: 'a', sleepEnd: 'b', drinks: 2 })
    expect(await isMarked()).toBe(false)
  })

  it.each<[string, () => Promise<unknown>]>([
    ['the day is deleted here', () => repository.deleteDay(day, options())],
    ['the account no longer has it', () => repository.markDeleted(['id-1'])],
    ['it was deleted on another phone', () => repository.putSyncRecords([remote({ id: 'id-1', drinks: 2, deleted: true })])],
    ['the health information is deleted', () => eraseHealthData(db, { at: later, serverErasePending: false })],
  ])('the mark goes when %s', async (_name, remove) => {
    await log(2)
    expect(await storedMarks()).toHaveLength(1)
    await remove()
    expect(await storedMarks()).toEqual([])
    expect(await repository.loadDay(day)).toBeNull()
  })

  it('phone migration 30 leaves the check-ins and the queue as they are: every number counts as the person\'s own', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.filter(({ version }) => version < 30))
    await old.run("INSERT INTO checkins (id, day, drinks, updated_at, deleted) VALUES ('live', '2026-11-28', 2, 't1', 0), ('gone', '2026-11-29', NULL, 't2', 1)")
    await old.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('checkins', 'live', 'update', '{}', 1)")
    const rows = await old.getAll<object>('SELECT * FROM checkins ORDER BY id')
    const queue = await old.getAll<object>('SELECT * FROM sync_outbox')

    await runMigrations(old, migrations)

    expect(await old.getAll('SELECT * FROM checkins ORDER BY id')).toEqual(rows.map((row) => ({ ...row, drinks_from_log: null })))
    expect(await old.getAll('SELECT * FROM sync_outbox')).toEqual(queue.map((row) => ({ ...row, server_stamp: null, changes_after: null })))
    await expect(old.run("UPDATE checkins SET drinks_from_log = 0 WHERE id = 'live'")).rejects.toThrow()
  })
})
