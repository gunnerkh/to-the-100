import { describe, expect, it } from 'vitest'

import { createMemoryOutbox } from './memoryOutbox'
import type { SyncRecord } from './types'

const record = (id: string, drinks = 1): SyncRecord<{ drinks: number }> => ({
  id,
  updatedAt: '2026-11-28T10:00:00Z',
  deleted: false,
  deviceId: 'phone-a',
  drinks,
})

describe('createMemoryOutbox', () => {
  it('returns entries oldest first, up to the limit, without removing them', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('food_days', record('f1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'update')

    const firstTwo = await outbox.peek(2)
    expect(firstTwo.map((entry) => `${entry.table}/${entry.id}`)).toEqual(['checkins/c1', 'food_days/f1'])
    expect(await outbox.size()).toBe(3)
  })

  it('keeps one entry per record: a new edit replaces the waiting one and moves it to the back', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1), 'update')
    await outbox.enqueue('checkins', record('c2'), 'update')
    await outbox.enqueue('checkins', record('c1', 5), 'update')

    const entries = await outbox.peek(10)
    expect(entries.map((entry) => entry.id)).toEqual(['c2', 'c1'])
    expect(entries[1]?.record).toMatchObject({ drinks: 5 })
  })

  it('keeps a waiting insert an insert when the record is edited again before the push', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1), 'insert')
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    expect((await outbox.peek(1))[0]).toMatchObject({ operation: 'insert', record: { drinks: 2 } })
  })

  it('treats the same id in different tables as different records', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('x'), 'insert')
    await outbox.enqueue('food_days', record('x'), 'insert')
    expect(await outbox.size()).toBe(2)
  })

  it('removes acknowledged entries', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'insert')
    const [first] = await outbox.peek(1)
    await outbox.acknowledge(first ? [first] : [])
    expect((await outbox.peek(10)).map((entry) => entry.id)).toEqual(['c2'])
  })

  it('keeps an edit made while its earlier version was being pushed', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1), 'update')
    const inFlight = await outbox.peek(10)
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    await outbox.acknowledge(inFlight)

    const remaining = await outbox.peek(10)
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.record).toMatchObject({ drinks: 2 })
  })

  it('turns an edit made during the insert push into an update, because the server now has the record', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1), 'insert')
    const inFlight = await outbox.peek(10)
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    expect((await outbox.peek(1))[0]?.operation).toBe('insert')
    await outbox.acknowledge(inFlight)
    expect((await outbox.peek(1))[0]).toMatchObject({ operation: 'update', record: { drinks: 2 } })
  })

  it('discards entries whatever their sequence', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'update')
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    await outbox.enqueue('checkins', record('c2'), 'update')
    await outbox.discard([{ table: 'checkins', id: 'c1' }, { table: 'checkins', id: 'missing' }])
    expect((await outbox.peek(10)).map((entry) => entry.id)).toEqual(['c2'])
  })

  it('counts rejections of the pushed version and keeps the entries', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    const [entry] = await outbox.peek(1)
    const version = { table: 'checkins' as const, id: 'c1', sequence: entry?.sequence ?? 0 }
    await outbox.recordRejection([version])
    const counted = await outbox.recordRejection([version, { table: 'checkins', id: 'missing', sequence: 1 }])
    expect(counted.map((e) => [e.id, e.rejections])).toEqual([['c1', 2]])
    expect((await outbox.peek(1))[0]?.rejections).toBe(2)
    expect(await outbox.size()).toBe(1)
  })

  it('does not count a rejection against a newer edit', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    const [pushed] = await outbox.peek(1)
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    expect(await outbox.recordRejection([{ table: 'checkins', id: 'c1', sequence: pushed?.sequence ?? 0 }])).toEqual([])
    expect((await outbox.peek(1))[0]?.rejections).toBe(0)
  })

  it('resets the rejection count when the record is edited again', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.recordRejection(await outbox.peek(1))
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    expect((await outbox.peek(1))[0]?.rejections).toBe(0)
  })

  it('skips parked entries in peek and size but keeps them pending', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'insert')
    await outbox.park([{ table: 'checkins', id: 'c1' }, { table: 'checkins', id: 'missing' }])
    expect((await outbox.peek(10)).map((entry) => entry.id)).toEqual(['c2'])
    expect(await outbox.size()).toBe(1)
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['c1', 'c2']))
  })

  it('unparks every entry with a fresh count', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.recordRejection(await outbox.peek(1))
    await outbox.park([{ table: 'checkins', id: 'c1' }])
    await outbox.unparkAll()
    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', parked: false, rejections: 0, operation: 'insert' }])
  })

  it('unparks a parked record when it is edited again', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.park([{ table: 'checkins', id: 'c1' }])
    await outbox.enqueue('checkins', record('c1', 2), 'update')
    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', parked: false, operation: 'insert' }])
  })

  it('lists pending ids per table', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('food_days', record('f1'), 'insert')
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['c1']))
    expect(await outbox.pendingIds('focus')).toEqual(new Set())
  })

  it('lists pending ids of one operation', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'update')
    expect(await outbox.pendingIds('checkins', 'insert')).toEqual(new Set(['c1']))
    expect(await outbox.pendingIds('checkins', 'update')).toEqual(new Set(['c2']))
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects a peek limit of %s', async (limit) => {
    await expect(createMemoryOutbox().peek(limit)).rejects.toMatchObject({ code: 'invalidLimit' })
  })
})
