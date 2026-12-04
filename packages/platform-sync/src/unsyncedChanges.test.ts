import { describe, expect, it } from 'vitest'

import { createMemoryOutbox } from './memoryOutbox'
import type { SyncRecord } from './types'
import { countUnsyncedChanges, type LiveRowCounter } from './unsyncedChanges'

const record = (id: string): SyncRecord<{ value: number }> => ({
  id,
  updatedAt: '2026-12-04T10:00:00Z',
  deleted: false,
  deviceId: 'phone-a',
  value: 1,
})

const fakeDb = (liveRows: Readonly<Record<string, number>>): LiveRowCounter & { queries: string[] } => {
  const queries: string[] = []
  return {
    queries,
    getFirst: async <Row>(sql: string) => {
      queries.push(sql)
      const table = /FROM "([a-z_0-9]+)"/.exec(sql)?.[1] ?? ''
      return (table in liveRows ? { live: liveRows[table] } : null) as Row | null
    },
  }
}

describe('countUnsyncedChanges', () => {
  it('is zero for an empty outbox', async () => {
    expect(await countUnsyncedChanges(createMemoryOutbox())).toEqual({ pending: 0, stuck: 0 })
  })

  it('counts waiting changes as pending, meals included', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('food_days', record('f1'), 'insert')
    await outbox.enqueue('weekly_answers', record('w1'), 'update')

    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 3, stuck: 0 })
  })

  it('counts parked changes as stuck, not pending', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('food_days', record('f1'), 'insert')
    await outbox.park([{ table: 'food_days', id: 'f1' }])

    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 1, stuck: 1 })
  })

  it('leaves product events out of both counts', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('events', record('e1'), 'insert')
    await outbox.enqueue('events', record('e2'), 'insert')
    await outbox.park([{ table: 'events', id: 'e2' }])

    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 0, stuck: 0 })
  })

  it('moves a parked change back to pending after unparkAll or a new edit', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'insert')
    await outbox.park([
      { table: 'checkins', id: 'c1' },
      { table: 'checkins', id: 'c2' },
    ])
    await outbox.enqueue('checkins', record('c1'), 'update')
    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 1, stuck: 1 })

    await outbox.unparkAll()
    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 2, stuck: 0 })
  })

  it('drops acknowledged changes', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    const [entry] = await outbox.peek(1)
    await outbox.acknowledge([entry!])

    expect(await countUnsyncedChanges(outbox)).toEqual({ pending: 0, stuck: 0 })
  })

  it('adds live rows of local-only tables to stuck', async () => {
    const outbox = createMemoryOutbox()
    await outbox.enqueue('checkins', record('c1'), 'insert')
    await outbox.enqueue('checkins', record('c2'), 'insert')
    await outbox.park([{ table: 'checkins', id: 'c2' }])
    const db = fakeDb({ draft_notes: 2, old_meals: 3 })

    expect(await countUnsyncedChanges(outbox, { db, tables: ['draft_notes', 'old_meals'] })).toEqual({ pending: 1, stuck: 6 })
    expect(db.queries).toEqual([
      'SELECT count(*) AS live FROM "draft_notes" WHERE deleted = 0',
      'SELECT count(*) AS live FROM "old_meals" WHERE deleted = 0',
    ])
  })

  it('reads a missing count row as zero and asks nothing for no tables', async () => {
    const db = fakeDb({})
    expect(await countUnsyncedChanges(createMemoryOutbox(), { db, tables: ['draft_notes'] })).toEqual({ pending: 0, stuck: 0 })

    const unused = fakeDb({})
    await countUnsyncedChanges(createMemoryOutbox(), { db: unused, tables: [] })
    expect(unused.queries).toEqual([])
  })

  it('refuses a table name that is not a plain identifier', async () => {
    const db = fakeDb({})
    await expect(countUnsyncedChanges(createMemoryOutbox(), { db, tables: ['x" OR 1=1 --'] })).rejects.toThrow(RangeError)
    expect(db.queries).toEqual([])
  })
})
