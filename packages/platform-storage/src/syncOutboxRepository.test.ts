import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import { createSyncStateRepository } from './syncStateRepository'
import type { SqlDatabase, SyncPayload } from './types'

let db: SqlDatabase
let outbox: SyncOutboxRepository

const record = (id: string, drinks = 1): SyncPayload => ({ id, updatedAt: '2026-11-30T10:00:00Z', deleted: false, deviceId: 'phone-a', drinks })

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  outbox = createSyncOutboxRepository(db)
})

// Same contract as platform-sync's createMemoryOutbox (packages/platform-sync/src/memoryOutbox.test.ts).
describe('sync outbox repository', () => {
  it('keeps one entry per record, oldest edit first, with the latest state', async () => {
    await outbox.enqueue('checkins', record('a', 1), 'insert')
    await outbox.enqueue('checkins', record('b'), 'update')
    await outbox.enqueue('checkins', record('a', 2), 'update')

    const entries = await outbox.peek(10)
    expect(entries.map((entry) => entry.id)).toEqual(['b', 'a'])
    expect(entries[1]).toMatchObject({ record: { drinks: 2 }, operation: 'insert', rejections: 0, parked: false })
    expect(await outbox.size()).toBe(2)
  })

  it('acknowledges only the pushed version; an edit during the push stays as an update', async () => {
    await outbox.enqueue('checkins', record('a', 1), 'insert')
    const [pushed] = await outbox.peek(1)
    await outbox.enqueue('checkins', record('a', 2), 'update')

    await outbox.acknowledge([pushed!])

    expect(await outbox.peek(10)).toMatchObject([{ id: 'a', operation: 'update', record: { drinks: 2 } }])
    const [latest] = await outbox.peek(1)
    await outbox.acknowledge([latest!])
    expect(await outbox.size()).toBe(0)
  })

  it('counts rejections of the pushed version only, parks and unparks', async () => {
    await outbox.enqueue('checkins', record('a'), 'insert')
    const [pushed] = await outbox.peek(1)

    expect(await outbox.recordRejection([pushed!])).toMatchObject([{ id: 'a', rejections: 1 }])
    expect(await outbox.recordRejection([{ ...pushed!, sequence: 999 }])).toEqual([])

    await outbox.park([pushed!])
    expect(await outbox.size()).toBe(0)
    expect(await outbox.peek(10)).toEqual([])
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['a']))

    await outbox.unparkAll()
    expect(await outbox.peek(10)).toMatchObject([{ id: 'a', parked: false, rejections: 0 }])
  })

  it('unparks a parked record on a new edit', async () => {
    await outbox.enqueue('checkins', record('a'), 'update')
    await outbox.park([{ table: 'checkins', id: 'a' }])
    await outbox.enqueue('checkins', record('a', 3), 'update')

    expect(await outbox.peek(10)).toMatchObject([{ id: 'a', parked: false, record: { drinks: 3 } }])
  })

  it('discards whatever the sequence and filters pending ids by table and operation', async () => {
    await outbox.enqueue('checkins', record('a'), 'insert')
    await outbox.enqueue('checkins', record('b'), 'update')
    await outbox.enqueue('events', record('e'), 'insert')

    expect(await outbox.pendingIds('checkins', 'insert')).toEqual(new Set(['a']))
    await outbox.discard([{ table: 'checkins', id: 'a' }])
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['b']))
    expect(await outbox.pendingIds('events')).toEqual(new Set(['e']))
  })

  it('counts unsynced changes for the sign-out warning: parked ones too, product events not', async () => {
    await outbox.enqueue('checkins', record('a'), 'insert')
    await outbox.enqueue('food_days', record('b'), 'update')
    await outbox.enqueue('events', record('e'), 'insert')
    const [parked] = await outbox.peek(1)
    await outbox.park([parked!])

    expect(await outbox.size()).toBe(2)
    expect(await outbox.unsyncedCount()).toBe(2)
  })

  it('splits unsynced changes into waiting and parked, product events left out', async () => {
    expect(await outbox.unsyncedCounts()).toEqual({ waiting: 0, parked: 0 })

    await outbox.enqueue('checkins', record('a'), 'insert')
    await outbox.enqueue('food_days', record('b'), 'update')
    await outbox.enqueue('weekly_answers', record('c'), 'insert')
    await outbox.enqueue('events', record('e'), 'insert')
    await outbox.park([
      { table: 'checkins', id: 'a' },
      { table: 'events', id: 'e' },
    ])

    expect(await outbox.unsyncedCounts()).toEqual({ waiting: 2, parked: 1 })
  })

  it('refuses a peek limit below 1', async () => {
    await expect(outbox.peek(0)).rejects.toThrow(RangeError)
  })

  it('survives reopening: the queue is in the database', async () => {
    await outbox.enqueue('checkins', record('a'), 'insert')
    expect(await createSyncOutboxRepository(db).peek(10)).toMatchObject([{ id: 'a' }])
  })
})

describe('sync state repository', () => {
  it('stores, replaces and removes values', async () => {
    const state = createSyncStateRepository(db)
    await state.set('cursor.checkins', 'c1')
    await state.set('cursor.checkins', 'c2')
    expect(await state.get('cursor.checkins')).toBe('c2')
    await state.set('cursor.checkins', null)
    expect(await state.get('cursor.checkins')).toBeNull()
  })

  it('creates the device id once', async () => {
    const state = createSyncStateRepository(db)
    let calls = 0
    const newId = () => `device-${(calls += 1)}`
    expect(await state.deviceId(newId)).toBe('device-1')
    expect(await state.deviceId(newId)).toBe('device-1')
    expect(calls).toBe(1)
  })
})
