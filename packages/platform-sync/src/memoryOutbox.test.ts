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
    await outbox.enqueue('checkins', record('c1'))
    await outbox.enqueue('food_days', record('f1'))
    await outbox.enqueue('checkins', record('c2'))

    const firstTwo = await outbox.peek(2)
    expect(firstTwo.map((entry) => `${entry.table}/${entry.id}`)).toEqual(['checkins/c1', 'food_days/f1'])
    expect(await outbox.size()).toBe(3)
  })

  it('keeps one entry per record: a new edit replaces the waiting one and moves it to the back', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1))
    await outbox.enqueue('checkins', record('c2'))
    await outbox.enqueue('checkins', record('c1', 5))

    const entries = await outbox.peek(10)
    expect(entries.map((entry) => entry.id)).toEqual(['c2', 'c1'])
    expect(entries[1]?.record).toMatchObject({ drinks: 5 })
  })

  it('treats the same id in different tables as different records', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('x'))
    await outbox.enqueue('food_days', record('x'))
    expect(await outbox.size()).toBe(2)
  })

  it('removes acknowledged entries', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'))
    await outbox.enqueue('checkins', record('c2'))
    const [first] = await outbox.peek(1)
    await outbox.acknowledge(first ? [first] : [])
    expect((await outbox.peek(10)).map((entry) => entry.id)).toEqual(['c2'])
  })

  it('keeps an edit made while its earlier version was being pushed', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1', 1))
    const inFlight = await outbox.peek(10)
    await outbox.enqueue('checkins', record('c1', 2))
    await outbox.acknowledge(inFlight)

    const remaining = await outbox.peek(10)
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.record).toMatchObject({ drinks: 2 })
  })

  it('counts failed attempts and keeps the entries', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'))
    await outbox.recordFailure([{ table: 'checkins', id: 'c1' }])
    await outbox.recordFailure([{ table: 'checkins', id: 'c1' }, { table: 'checkins', id: 'missing' }])
    expect((await outbox.peek(1))[0]?.attempts).toBe(2)
    expect(await outbox.size()).toBe(1)
  })

  it('resets the attempt count when the record is edited again', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'))
    await outbox.recordFailure([{ table: 'checkins', id: 'c1' }])
    await outbox.enqueue('checkins', record('c1', 2))
    expect((await outbox.peek(1))[0]?.attempts).toBe(0)
  })

  it('lists pending ids per table', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'))
    await outbox.enqueue('food_days', record('f1'))
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['c1']))
    expect(await outbox.pendingIds('focus')).toEqual(new Set())
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects a peek limit of %s', async (limit) => {
    await expect(createMemoryOutbox().peek(limit)).rejects.toMatchObject({ code: 'invalidLimit' })
  })
})
