import { describe, expect, it } from 'vitest'

import { syncTables } from './consts/syncTables'
import { createMemoryOutbox } from './memoryOutbox'
import { createMemorySyncClient } from './memorySyncClientTestHelper'
import { backoffDelay } from './retry'
import { SyncTransportError } from './supabaseTransport'
import type {
  FullPullState,
  Outbox,
  PullPage,
  PushChange,
  PushResult,
  ServerRestore,
  SyncClientOptions,
  SyncCursor,
  SyncRecord,
  SyncStore,
  SyncTable,
  SyncTransport,
} from './types'

type Row = SyncRecord<{ drinks?: number; day?: string }>

const record = (id: string, overrides: Partial<Row> = {}): Row => ({
  id,
  updatedAt: '2026-11-28T09:00:00Z',
  deleted: false,
  deviceId: 'phone-a',
  drinks: 1,
  ...overrides,
})

/**
 * Stands in for the backend RPCs with the same rules: inserts create, updates never create (a
 * missing record is dropped), an update of a tombstone returns the tombstone (delete wins), the
 * server stamps updatedAt, and pulls page by (updatedAt, id) after a cursor.
 */
const createFakeServer = () => {
  const tables = new Map<SyncTable, Map<string, Row>>()
  let tick = 0
  const stamp = () => {
    tick += 1
    return new Date(Date.UTC(2026, 10, 28, 10, 0, tick)).toISOString()
  }
  const rowsOf = (table: SyncTable) => {
    const rows = tables.get(table) ?? new Map<string, Row>()
    tables.set(table, rows)
    return rows
  }
  const calls = { push: [] as { table: SyncTable; changes: readonly PushChange[] }[], pull: [] as { table: SyncTable; cursor: SyncCursor | null }[] }
  const control = {
    failPushes: 0,
    failPulls: 0,
    pushError: new Error('offline') as unknown,
    rejectIds: new Set<string>(),
    beforePush: undefined as undefined | ((table: SyncTable) => Promise<void>),
    beforePull: undefined as undefined | ((table: SyncTable) => Promise<void>),
    stallCursor: false,
    /** Calls the server refuses for one table, as `push:checkins` or `pull:checkins`, with the error it gives. */
    refusals: new Map<string, unknown>(),
    /** Cursors before this one are answered with cursorExpired. */
    expireCursorsBefore: undefined as undefined | string,
    /** Tables whose pages say rows younger than the settle window were left out (RF-111). */
    heldBack: new Set<SyncTable>(),
    /** Rows younger than the settle window: left out of every pull, which then says heldBack (RF-111). */
    youngIds: new Set<string>(),
  }

  const seed = (table: SyncTable, row: Row) => rowsOf(table).set(row.id, { ...row, updatedAt: stamp() })

  const push: SyncTransport['push'] = async (table, changes) => {
    calls.push.push({ table, changes })
    await control.beforePush?.(table)
    if (control.refusals.has(`push:${table}`)) throw control.refusals.get(`push:${table}`)
    if (control.failPushes > 0) {
      control.failPushes -= 1
      throw control.pushError
    }
    const rows = rowsOf(table)
    const result: {
      accepted: Row[]
      rejected: PushResult['rejected'][number][]
      dropped: string[]
      rekeyed: { fromId: string; record: Row }[]
    } = { accepted: [], rejected: [], dropped: [], rekeyed: [] }
    // Like the server's live-only natural key: one live row per `day`.
    const liveSameDay = (change: Row) =>
      change.day === undefined
        ? undefined
        : [...rows.values()].find((row) => !row.deleted && row.day === change.day && row.id !== change.id)
    for (const { operation, record: change } of changes) {
      const existing = rows.get(change.id)
      if (control.rejectIds.has(change.id)) {
        result.rejected.push({ id: change.id, reason: 'invalid' })
      } else if (existing?.deleted) {
        result.accepted.push(existing)
      } else if (!existing && operation === 'insert' && liveSameDay(change as Row)) {
        const target = liveSameDay(change as Row) as Row
        const stored = { ...(change as Row), id: target.id, updatedAt: stamp() }
        rows.set(target.id, stored)
        result.rekeyed.push({ fromId: change.id, record: stored })
      } else if (existing || operation === 'insert') {
        const stored = { ...(change as Row), updatedAt: stamp() }
        rows.set(change.id, stored)
        result.accepted.push(stored)
      } else {
        result.dropped.push(change.id)
      }
    }
    return result
  }

  const pull: SyncTransport['pull'] = async (table, cursor, limit): Promise<PullPage> => {
    calls.pull.push({ table, cursor })
    await control.beforePull?.(table)
    if (control.refusals.has(`pull:${table}`)) throw control.refusals.get(`pull:${table}`)
    if (control.failPulls > 0) {
      control.failPulls -= 1
      throw new Error('offline')
    }
    const keyOf = (row: Row) => `${row.updatedAt},${row.id}`
    if (cursor !== null && control.expireCursorsBefore !== undefined && cursor < control.expireCursorsBefore) {
      return { records: [], nextCursor: null, hasMore: false, cursorExpired: true }
    }
    const young = [...rowsOf(table).keys()].some((id) => control.youngIds.has(id))
    const after = [...rowsOf(table).values()]
      .filter((row) => !control.youngIds.has(row.id))
      .filter((row) => cursor === null || keyOf(row) > cursor)
      .sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
    const records = after.slice(0, limit)
    const last = records.at(-1)
    return {
      records,
      nextCursor: control.stallCursor ? cursor : last ? keyOf(last) : cursor,
      hasMore: after.length > limit,
      heldBack: control.heldBack.has(table) || young,
      cursorExpired: false,
    }
  }

  return { transport: { push, pull }, rows: rowsOf, seed, calls, control }
}

const createFakeStore = () => {
  /** Records the phone can never store: left out, and named to the client (RF-230). */
  const unstorable = new Set<string>()
  const tables = new Map<SyncTable, Map<string, Row>>()
  const cursors = new Map<SyncTable, SyncCursor>()
  const fullPulls = new Map<SyncTable, FullPullState>()
  const removals: { table: SyncTable; ids: string[]; mergeInto?: string }[] = []
  const rowsOf = (table: SyncTable) => {
    const rows = tables.get(table) ?? new Map<string, Row>()
    tables.set(table, rows)
    return rows
  }
  const store: SyncStore = {
    getRecords: async (table, ids) => {
      const rows = rowsOf(table)
      return new Map(ids.flatMap((id) => (rows.has(id) ? [[id, rows.get(id) as Row] as const] : [])))
    },
    putRecords: async (table, records) => {
      const skipped = records.filter(({ id, deleted }) => !deleted && unstorable.has(id)).map(({ id }) => id)
      for (const row of records) if (!skipped.includes(row.id)) rowsOf(table).set(row.id, row as Row)
      return skipped
    },
    getCursor: async (table) => cursors.get(table) ?? null,
    setCursor: async (table, cursor) => {
      if (cursor === null) cursors.delete(table)
      else cursors.set(table, cursor)
    },
    listIds: async (table) => [...rowsOf(table).keys()],
    getFullPull: async (table) => fullPulls.get(table) ?? null,
    setFullPull: async (table, state) => {
      if (state === null) fullPulls.delete(table)
      else fullPulls.set(table, state)
    },
    removeRecords: async (table, ids, options) => {
      removals.push({ table, ids: [...ids], ...(options?.mergeInto === undefined ? {} : { mergeInto: options.mergeInto }) })
      for (const id of ids) rowsOf(table).delete(id)
    },
    markDeleted: async (table, ids) => {
      const rows = rowsOf(table)
      for (const id of ids) {
        const row = rows.get(id)
        if (row) rows.set(id, { ...row, deleted: true })
      }
    },
  }
  return { store, rows: rowsOf, cursors, fullPulls, removals, unstorable }
}

/** A local write: the app saves the record and queues it, as the repositories will. */
const saveLocally = async (
  local: ReturnType<typeof createFakeStore>,
  outbox: Outbox,
  row: Row,
  operation: 'insert' | 'update',
) => {
  local.rows('checkins').set(row.id, row)
  await outbox.enqueue('checkins', row, operation)
}

const setup = (options: Partial<SyncClientOptions> = {}) => {
  const server = createFakeServer()
  const local = createFakeStore()
  const outbox = createMemoryOutbox()
  const delays: number[] = []
  const client = createMemorySyncClient({
    transport: server.transport,
    outbox,
    store: local.store,
    pullTables: ['checkins'],
    ...options,
    retry: {
      sleep: async (ms) => void delays.push(ms),
      random: () => 0.5,
      baseDelayMs: 100,
      maxDelayMs: 1000,
      ...options.retry,
    },
  })
  return { server, local, outbox, client, delays }
}

describe('createSyncClient: push', () => {
  it('pushes the outbox, stores the server copies with server time and empties the outbox', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('c1'), 'insert')
    await saveLocally(local, outbox, record('c2', { drinks: 2 }), 'insert')

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', pushed: 2, rejected: [], dropped: [], discarded: [] })
    expect(await outbox.size()).toBe(0)
    expect(local.rows('checkins').get('c1')?.updatedAt).toBe(server.rows('checkins').get('c1')?.updatedAt)
    expect(local.rows('checkins').get('c1')?.updatedAt).not.toBe('2026-11-28T09:00:00Z')
  })

  it('sends inserts for new records and updates for records the server has', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('old'))
    await saveLocally(local, outbox, record('new'), 'insert')
    await saveLocally(local, outbox, record('old', { drinks: 3 }), 'update')
    await client.sync()
    expect(server.calls.push[0]?.changes.map(({ operation, record: r }) => `${operation}:${r.id}`)).toEqual([
      'insert:new',
      'update:old',
    ])
  })

  it('pushes in batches, one table per call', async () => {
    const { server, local, outbox, client } = setup({ pushBatchSize: 2 })
    for (const id of ['c1', 'c2', 'c3']) await saveLocally(local, outbox, record(id), 'insert')
    await outbox.enqueue('food_days', record('f1'), 'insert')
    await client.sync()
    expect(server.calls.push.map(({ table, changes }) => `${table}:${changes.length}`)).toEqual([
      'food_days:1',
      'checkins:2',
      'checkins:1',
    ])
  })

  it('pushes consent decisions before every other table, whatever the outbox order', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('c1'), 'insert')
    await outbox.enqueue('consents', record('k1'), 'insert')
    await client.sync()
    expect(server.calls.push.map(({ table }) => table)).toEqual(['consents', 'checkins'])
  })

  it('pushes the market setting first, then consents: a grant counts only with a market row (C2, C3)', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('c1'), 'insert')
    await outbox.enqueue('consents', record('k1'), 'insert')
    await outbox.enqueue('user_settings', record('s1'), 'insert')
    await client.sync()
    expect(server.calls.push.map(({ table }) => table)).toEqual(['user_settings', 'consents', 'checkins'])
  })

  describe('against a server that gates consents on the market and health tables on a grant (C2, C3; Hirao, #118)', () => {
    // The real server's rules, reduced: a consent grant is refused while the user has no live user_settings row (no
    // market, so the grant cannot count), and a health table answers consent_required (PT403) while no grant counts.
    const gatedTransport = (server: ReturnType<typeof createFakeServer>): SyncTransport => ({
      pull: server.transport.pull,
      push: async (table, changes) => {
        const hasMarket = [...server.rows('user_settings').values()].some((row) => !row.deleted)
        const hasGrant = server.rows('consents').size > 0
        if (table === 'consents' && !hasMarket) {
          server.calls.push.push({ table, changes })
          return { accepted: [], rejected: changes.map(({ record: change }) => ({ id: change.id, reason: 'invalid' as const })), dropped: [], rekeyed: [] }
        }
        if (table === 'checkins' && !hasGrant) {
          server.calls.push.push({ table, changes })
          throw new SyncTransportError('consentRequired', 'PT403')
        }
        return server.transport.push(table, changes)
      },
    })

    it('the client order gets everything in, from the worst outbox order: check-in, grant, market', async () => {
      const server = createFakeServer()
      const local = createFakeStore()
      const outbox = createMemoryOutbox()
      const client = createMemorySyncClient({ transport: gatedTransport(server), outbox, store: local.store, pullTables: ['checkins'] })
      await saveLocally(local, outbox, record('c1'), 'insert')
      await outbox.enqueue('consents', record('k1'), 'insert')
      await outbox.enqueue('user_settings', record('s1'), 'insert')

      const result = await client.sync()

      expect(result).toMatchObject({ status: 'complete', pushed: 3, rejected: [] })
      expect(server.calls.push.map(({ table }) => table)).toEqual(['user_settings', 'consents', 'checkins'])
      expect([...server.rows('user_settings').keys(), ...server.rows('consents').keys(), ...server.rows('checkins').keys()]).toEqual([
        's1',
        'k1',
        'c1',
      ])
      expect(await outbox.size()).toBe(0)
    })

    it('the order matters: the same server refuses a grant pushed before the market, and health tables before a grant', async () => {
      const server = createFakeServer()
      const transport = gatedTransport(server)
      await expect(transport.push('checkins', [{ operation: 'insert', record: record('c1') }])).rejects.toMatchObject({ kind: 'consentRequired' })
      expect((await transport.push('consents', [{ operation: 'insert', record: record('k1') }])).rejected).toEqual([{ id: 'k1', reason: 'invalid' }])
      expect(server.rows('consents').size).toBe(0)

      await transport.push('user_settings', [{ operation: 'insert', record: record('s1') }])
      expect((await transport.push('consents', [{ operation: 'insert', record: record('k1') }])).accepted.map(({ id }) => id)).toEqual(['k1'])
      expect((await transport.push('checkins', [{ operation: 'insert', record: record('c1') }])).accepted.map(({ id }) => id)).toEqual(['c1'])
    })
  })

  it('keeps what reached the server when a later batch fails (partial failure)', async () => {
    const { server, local, outbox, client } = setup({ pushBatchSize: 2, retry: { maxAttempts: 1 } })
    for (const id of ['c1', 'c2', 'c3']) await saveLocally(local, outbox, record(id), 'insert')
    server.control.beforePush = async () => {
      if (server.calls.push.length === 2) server.control.failPushes = 1
    }

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', phase: 'push', table: 'checkins', pushed: 2 })
    const waiting = await outbox.peek(10)
    expect(waiting.map((entry) => [entry.id, entry.rejections])).toEqual([['c3', 0]])
    expect(server.calls.pull).toEqual([])
  })

  it('retries a failed call with back-off and then succeeds', async () => {
    const { server, local, outbox, client, delays } = setup()
    await saveLocally(local, outbox, record('c1'), 'insert')
    server.control.failPushes = 2

    const result = await client.sync()

    expect(result.status).toBe('complete')
    expect(server.calls.push).toHaveLength(3)
    expect(delays).toEqual([75, 150])
  })

  it('gives up after the last attempt and keeps the changes queued', async () => {
    const { server, local, outbox, client } = setup({ retry: { maxAttempts: 3 } })
    await saveLocally(local, outbox, record('c1'), 'insert')
    server.control.failPushes = 10

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', phase: 'push' })
    expect(server.calls.push).toHaveLength(3)
    expect(await outbox.peek(1)).toMatchObject([{ id: 'c1', rejections: 0, parked: false }])
  })

  it('does not retry an error the app marks as not retryable', async () => {
    const authError = new Error('signed out')
    const { server, local, outbox, client } = setup({ retry: { isRetryable: (error) => error !== authError } })
    await saveLocally(local, outbox, record('c1'), 'insert')
    server.control.failPushes = 1
    server.control.pushError = authError

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', error: authError })
    expect(server.calls.push).toHaveLength(1)
  })

  it('keeps an edit made during the push, and pushes it next time as an update', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('c1', { drinks: 1 }), 'insert')
    server.control.beforePush = async () => {
      server.control.beforePush = undefined
      await saveLocally(local, outbox, record('c1', { drinks: 2 }), 'update')
    }

    await client.sync()

    expect(local.rows('checkins').get('c1')?.drinks).toBe(2)
    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', operation: 'update', record: { drinks: 2 } }])

    await client.sync()
    expect(server.calls.push[1]?.changes).toMatchObject([{ operation: 'update', record: { drinks: 2 } }])
    expect(server.rows('checkins').get('c1')?.drinks).toBe(2)
    expect(await outbox.size()).toBe(0)
  })

  it('takes the tombstone back when an edit reaches a record deleted on another phone', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('c1', { deleted: true }))
    await saveLocally(local, outbox, record('c1', { drinks: 3 }), 'update')

    const result = await client.sync()

    expect(local.rows('checkins').get('c1')?.deleted).toBe(true)
    expect(server.rows('checkins').get('c1')?.deleted).toBe(true)
    expect(result.pushed).toBe(1)
    expect(await outbox.size()).toBe(0)
  })

  it('drops an update of a record the server no longer has and tombstones the local copy', async () => {
    const { local, outbox, client } = setup()
    await saveLocally(local, outbox, record('gone', { updatedAt: '2026-11-20T08:00:00Z', drinks: 2 }), 'update')

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', dropped: [{ table: 'checkins', id: 'gone' }] })
    expect(await outbox.size()).toBe(0)
    expect(await outbox.pendingIds('checkins')).toEqual(new Set())
    expect(local.rows('checkins').get('gone')).toEqual(
      record('gone', { updatedAt: '2026-11-20T08:00:00Z', drinks: 2, deleted: true }),
    )
  })

  it('parks a change after 3 rejections and stops pushing it', async () => {
    const { server, local, outbox, client } = setup()
    server.control.rejectIds.add('bad')
    await saveLocally(local, outbox, record('bad', { drinks: 7 }), 'insert')

    const runs = [await client.sync(), await client.sync(), await client.sync()]

    expect(runs.map((run) => run.parked.length)).toEqual([0, 0, 1])
    expect(runs[2]?.parked).toEqual([{ table: 'checkins', id: 'bad', reason: 'invalid' }])
    expect(await outbox.size()).toBe(0)
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['bad']))
    expect(local.rows('checkins').get('bad')?.drinks).toBe(7)

    await client.sync()
    expect(server.calls.push).toHaveLength(3)
  })

  it('pushes a parked change again after unparkAll (an app update)', async () => {
    const { server, local, outbox, client } = setup()
    server.control.rejectIds.add('bad')
    await saveLocally(local, outbox, record('bad'), 'insert')
    for (let run = 0; run < 3; run += 1) await client.sync()
    server.control.rejectIds.delete('bad')

    await outbox.unparkAll()
    const result = await client.sync()

    expect(result).toMatchObject({ pushed: 1, parked: [] })
    expect(server.rows('checkins').has('bad')).toBe(true)
    expect(await outbox.pendingIds('checkins')).toEqual(new Set())
  })

  it('does not count network failures towards parking', async () => {
    const { server, local, outbox, client } = setup({ retry: { maxAttempts: 1 } })
    await saveLocally(local, outbox, record('c1'), 'insert')
    server.control.failPushes = 5
    for (let run = 0; run < 5; run += 1) await client.sync()

    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', rejections: 0, parked: false }])
  })

  it('gives an unanswered change 10 tries before parking it', async () => {
    const { local, outbox } = setup()
    const silent: SyncTransport = {
      push: async () => ({ accepted: [], rejected: [], dropped: [], rekeyed: [] }),
      pull: async (_table, cursor) => ({ records: [], nextCursor: cursor, hasMore: false, cursorExpired: false }),
    }
    await saveLocally(local, outbox, record('c1'), 'insert')
    const client = createMemorySyncClient({ transport: silent, outbox, store: local.store, pullTables: [] })

    const parkedPerRun: number[] = []
    for (let run = 0; run < 10; run += 1) parkedPerRun.push((await client.sync()).parked.length)

    expect(parkedPerRun).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
    expect(await outbox.size()).toBe(0)
  })

  it('does not park a newer edit made while the rejected version was being pushed', async () => {
    const { server, local, outbox, client } = setup()
    server.control.rejectIds.add('c1')
    await saveLocally(local, outbox, record('c1'), 'insert')
    await client.sync()
    await client.sync()
    server.control.beforePush = async () => {
      server.control.beforePush = undefined
      await saveLocally(local, outbox, record('c1', { drinks: 4 }), 'insert')
    }

    const result = await client.sync()

    expect(result.parked).toEqual([])
    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', rejections: 0, parked: false, record: { drinks: 4 } }])
  })

  it('removes a rejected event at once instead of parking it', async () => {
    const { server, outbox, client } = setup()
    server.control.rejectIds.add('e1')
    await outbox.enqueue('events', record('e1'), 'insert')

    const result = await client.sync()

    expect(result).toMatchObject({ rejected: [{ table: 'events', id: 'e1', reason: 'invalid' }], parked: [] })
    expect(await outbox.pendingIds('events')).toEqual(new Set())
  })

  it('keeps rejected changes queued and reports them, while the rest of the batch goes through', async () => {
    const { server, local, outbox, client } = setup()
    server.control.rejectIds.add('bad')
    await saveLocally(local, outbox, record('bad'), 'insert')
    await saveLocally(local, outbox, record('good'), 'insert')

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', pushed: 1, rejected: [{ table: 'checkins', id: 'bad', reason: 'invalid' }] })
    expect(await outbox.peek(10)).toMatchObject([{ id: 'bad', rejections: 1, parked: false }])
  })

  it('treats a change the response does not mention as not pushed', async () => {
    const { local, outbox } = setup()
    const silent: SyncTransport = {
      push: async () => ({ accepted: [], rejected: [], dropped: [], rekeyed: [] }),
      pull: async (_table, cursor) => ({ records: [], nextCursor: cursor, hasMore: false, cursorExpired: false }),
    }
    await saveLocally(local, outbox, record('c1'), 'insert')
    const client = createMemorySyncClient({ transport: silent, outbox, store: local.store, pullTables: [] })

    const result = await client.sync()

    expect(result.rejected).toEqual([{ table: 'checkins', id: 'c1', reason: 'unanswered' }])
    expect(await outbox.size()).toBe(1)
  })
})

describe('createSyncClient: same day on two phones', () => {
  it('replaces its own record with the server record for that day', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('from-a', { day: '2026-11-20', drinks: 1, deviceId: 'phone-a' }))
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3, deviceId: 'phone-b' }), 'insert')

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', pushed: 1, rejected: [], rekeyed: [{ table: 'checkins', id: 'from-b' }] })
    expect(local.rows('checkins').has('from-b')).toBe(false)
    expect(local.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deviceId: 'phone-b', deleted: false })
    expect(local.rows('checkins').get('from-a')?.updatedAt).toBe(server.rows('checkins').get('from-a')?.updatedAt)
    expect(await outbox.size()).toBe(0)
  })

  it('handles two inserts for the same day pushed in two passes', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('first', { day: '2026-11-20', drinks: 1 }), 'insert')
    await client.sync()
    local.rows('checkins').delete('first')
    await saveLocally(local, outbox, record('second', { day: '2026-11-20', drinks: 2 }), 'insert')

    const result = await client.sync()

    expect(result.rekeyed).toEqual([{ table: 'checkins', id: 'second' }])
    expect([...server.rows('checkins').keys()]).toEqual(['first'])
    expect(server.rows('checkins').get('first')?.drinks).toBe(2)
    expect([...local.rows('checkins').keys()]).toEqual(['first'])
  })

  it('moves an edit made during the push onto the server id as an update', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('from-a', { day: '2026-11-20', drinks: 1 }))
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3 }), 'insert')
    server.control.beforePush = async () => {
      server.control.beforePush = undefined
      await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 5 }), 'update')
    }

    await client.sync()

    expect(local.rows('checkins').has('from-b')).toBe(false)
    expect(local.rows('checkins').get('from-a')?.drinks).toBe(5)
    expect(await outbox.peek(10)).toMatchObject([{ id: 'from-a', operation: 'update', record: { id: 'from-a', drinks: 5 } }])
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['from-a']))

    await client.sync()
    expect(server.rows('checkins').get('from-a')?.drinks).toBe(5)
    expect(await outbox.size()).toBe(0)
  })

  it('holds the removed record\'s local-only columns for the server record it is about to write', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('from-a', { day: '2026-11-20', drinks: 1 }))
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3 }), 'insert')

    await client.sync()

    expect(local.removals).toEqual([{ table: 'checkins', ids: ['from-b'] }])
  })

  it('merges them into the server record when it is already on the phone and its write is skipped (RF-114)', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('from-a', { day: '2026-11-20', drinks: 1 }))
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3 }), 'insert')
    // The server's record reaches the phone with a change of its own while the insert is on its way.
    server.control.beforePush = async () => {
      server.control.beforePush = undefined
      await saveLocally(local, outbox, record('from-a', { day: '2026-11-20', drinks: 2 }), 'update')
    }

    await client.sync()

    expect(local.removals[0]).toEqual({ table: 'checkins', ids: ['from-b'], mergeInto: 'from-a' })
    expect(local.rows('checkins').has('from-b')).toBe(false)
  })

  describe('the server record has a delete on this phone that has not reached the server (RF-115)', () => {
    const day = '2026-11-20'

    // The server's record S for the day reached the phone, was deleted here, and the day was entered again as L.
    const deleteThenReenter = async (local: ReturnType<typeof createFakeStore>, outbox: Outbox) => {
      await saveLocally(local, outbox, record('from-a', { day, drinks: 1, deleted: true }), 'update')
      await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
    }

    const expectDayMovedOntoServerRecord = async (local: ReturnType<typeof createFakeStore>, outbox: Outbox) => {
      // The day survives on the phone, under the server's id, with the new values.
      expect(local.rows('checkins').has('from-b')).toBe(false)
      expect(local.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deleted: false })
      // L's local-only values go to S: the store holds them in a carry, which the revived S takes.
      expect(local.removals).toEqual([{ table: 'checkins', ids: ['from-b'], mergeInto: 'from-a' }])
      // The delete is gone; what waits is an update of S with the new values, and it is pushed (not parked).
      expect(await outbox.pendingIds('checkins')).toEqual(new Set(['from-a']))
      expect(await outbox.peek(10)).toMatchObject([
        { id: 'from-a', operation: 'update', parked: false, record: { id: 'from-a', drinks: 3, deleted: false } },
      ])
    }

    it('a parked delete gives way to the new insert, and the next push sends an update', async () => {
      const { server, local, outbox, client } = setup()
      server.seed('checkins', record('from-a', { day, drinks: 1 }))
      await deleteThenReenter(local, outbox)
      await outbox.park([{ table: 'checkins', id: 'from-a' }])

      const result = await client.sync()

      expect(result).toMatchObject({ status: 'complete', rekeyed: [{ table: 'checkins', id: 'from-b' }] })
      await expectDayMovedOntoServerRecord(local, outbox)

      await client.sync()
      expect(server.calls.push.at(-1)?.changes).toEqual([
        { operation: 'update', record: expect.objectContaining({ id: 'from-a', drinks: 3, deleted: false }) },
      ])
      expect(server.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deleted: false })
      expect(local.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deleted: false })
      expect(await outbox.size()).toBe(0)
    })

    it('a refused delete still waiting gives way to the new insert, and the next push sends an update', async () => {
      // One change per push, so the refused delete and the insert are answered in separate calls.
      const { server, local, outbox, client } = setup({ pushBatchSize: 1 })
      server.seed('checkins', record('from-a', { day, drinks: 1 }))
      server.control.rejectIds.add('from-a')
      await deleteThenReenter(local, outbox)

      const result = await client.sync()

      expect(result).toMatchObject({
        rejected: [{ table: 'checkins', id: 'from-a', reason: 'invalid' }],
        parked: [],
        rekeyed: [{ table: 'checkins', id: 'from-b' }],
      })
      await expectDayMovedOntoServerRecord(local, outbox)
      // The refusal counted the delete, not the update that replaced it.
      expect((await outbox.peek(10))[0]?.rejections).toBe(0)

      server.control.rejectIds.clear()
      await client.sync()
      expect(server.calls.push.at(-1)?.changes).toEqual([
        { operation: 'update', record: expect.objectContaining({ id: 'from-a', drinks: 3, deleted: false }) },
      ])
      expect(server.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deleted: false })
      expect(await outbox.size()).toBe(0)
    })

    it('a pending live edit of the server record is still kept over the insert (no RF-115 path)', async () => {
      const { server, local, outbox, client } = setup()
      server.seed('checkins', record('from-a', { day, drinks: 1 }))
      await saveLocally(local, outbox, record('from-a', { day, drinks: 2 }), 'update')
      await outbox.park([{ table: 'checkins', id: 'from-a' }])
      await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')

      await client.sync()

      expect(local.rows('checkins').get('from-a')).toMatchObject({ drinks: 2, deleted: false })
      expect(await outbox.peek(10)).toEqual([])
      expect(await outbox.pendingIds('checkins')).toEqual(new Set(['from-a']))
    })
  })

  describe('the app stops part-way through a rekey (RF-116)', () => {
    const day = '2026-11-20'
    const crashed = new Error('the app stopped')

    // Every write of a pass, counted; the write numbered `crashAt` throws, and so does every call after it, as when
    // the app is killed. The store and outbox keep what was written before, as the phone's database does.
    const crashingAt = (crashAt: number, store: SyncStore, outbox: Outbox) => {
      let writes = 0
      let dead = false
      const guard = <T extends object>(target: T, writeNames: readonly string[]): T =>
        Object.fromEntries(
          Object.entries(target).map(([name, method]) => [
            name,
            async (...args: unknown[]) => {
              if (dead) throw crashed
              if (writeNames.includes(name)) {
                writes += 1
                if (writes === crashAt) {
                  dead = true
                  throw crashed
                }
              }
              return (method as (...rest: unknown[]) => unknown)(...args)
            },
          ]),
        ) as T
      return {
        store: guard(store, ['putRecords', 'markDeleted', 'removeRecords', 'setCursor', 'setFullPull']),
        outbox: guard(outbox, ['enqueue', 'acknowledge', 'discard', 'recordRejection', 'park', 'unparkAll']),
        writes: () => writes,
      }
    }

    type Scenario = {
      name: string
      arrange: (env: ReturnType<typeof setup>) => Promise<void>
      drinks: number
    }

    const scenarios: Scenario[] = [
      {
        name: 'a plain rekey',
        drinks: 3,
        arrange: async ({ server, local, outbox }) => {
          server.seed('checkins', record('from-a', { day, drinks: 1 }))
          await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
        },
      },
      {
        name: 'a rekey with an edit made during the push',
        drinks: 5,
        arrange: async ({ server, local, outbox }) => {
          server.seed('checkins', record('from-a', { day, drinks: 1 }))
          await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
          server.control.beforePush = async () => {
            server.control.beforePush = undefined
            await saveLocally(local, outbox, record('from-b', { day, drinks: 5 }), 'update')
          }
        },
      },
      {
        name: 'a rekey onto a parked local delete (RF-115)',
        drinks: 3,
        arrange: async ({ server, local, outbox }) => {
          server.seed('checkins', record('from-a', { day, drinks: 1 }))
          await saveLocally(local, outbox, record('from-a', { day, drinks: 1, deleted: true }), 'update')
          await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
          await outbox.park([{ table: 'checkins', id: 'from-a' }])
        },
      },
    ]

    it('a local copy that differs from the pushed record only in key order or unset fields is not an edit', async () => {
      const { server, local, outbox, client } = setup()
      server.seed('checkins', record('from-a', { day, drinks: 1 }))
      await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
      // The store rebuilds its copy from columns; the outbox keeps the record as JSON.
      const { id, ...rest } = local.rows('checkins').get('from-b') as Row
      local.rows('checkins').set('from-b', { ...(Object.fromEntries(Object.entries(rest).reverse()) as Omit<Row, 'id'>), id, note: undefined } as Row)

      await client.sync()

      expect(await outbox.size()).toBe(0)
      expect(server.calls.push).toHaveLength(1)
      expect(local.rows('checkins').get('from-a')).toMatchObject({ drinks: 3, deleted: false })
    })

    const restartClient = (env: ReturnType<typeof setup>) =>
      createMemorySyncClient({
        transport: env.server.transport,
        outbox: env.outbox,
        store: env.local.store,
        pullTables: ['checkins'],
        retry: { sleep: async () => undefined, random: () => 0.5, baseDelayMs: 100, maxDelayMs: 1000 },
      })

    const writesInOnePass = async (scenario: Scenario) => {
      const env = setup()
      await scenario.arrange(env)
      const counting = crashingAt(Number.POSITIVE_INFINITY, env.local.store, env.outbox)
      await createMemorySyncClient({ transport: env.server.transport, outbox: counting.outbox, store: counting.store, pullTables: ['checkins'] }).sync()
      return counting.writes()
    }

    for (const scenario of scenarios) {
      it(`${scenario.name}: the day is on the phone, live and with its newest values, after a stop at any write`, async () => {
        const total = await writesInOnePass(scenario)
        expect(total).toBeGreaterThan(3)
        for (let crashAt = 1; crashAt <= total; crashAt += 1) {
          const env = setup()
          await scenario.arrange(env)
          const crashing = crashingAt(crashAt, env.local.store, env.outbox)
          const first = createMemorySyncClient({ transport: env.server.transport, outbox: crashing.outbox, store: crashing.store, pullTables: ['checkins'] })
          await first.sync().catch(() => undefined)

          // The app starts again; sync runs until it has nothing left to do.
          const again = restartClient(env)
          for (let pass = 0; pass < 3; pass += 1) await again.sync()

          const liveForDay = [...env.local.rows('checkins').values()].filter((row) => row.day === day && !row.deleted)
          expect({ crashAt, live: liveForDay }).toMatchObject({ crashAt, live: [{ id: 'from-a', drinks: scenario.drinks }] })
          expect({ crashAt, server: env.server.rows('checkins').get('from-a') }).toMatchObject({
            crashAt,
            server: { drinks: scenario.drinks, deleted: false },
          })
          expect({ crashAt, pending: [...(await env.outbox.pendingIds('checkins'))] }).toEqual({ crashAt, pending: [] })
        }
      })
    }
  })

  it('inserts a new record for a day whose only server record is a tombstone', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('old', { day: '2026-11-20', deleted: true }))
    await saveLocally(local, outbox, record('new', { day: '2026-11-20' }), 'insert')

    const result = await client.sync()

    expect(result).toMatchObject({ pushed: 1, rekeyed: [] })
    expect(server.rows('checkins').get('new')?.deleted).toBe(false)
    expect(local.rows('checkins').get('new')?.deleted).toBe(false)
  })
})

describe('createSyncClient: pull', () => {
  it('pulls every page, writes the records and saves the cursor', async () => {
    const { server, local, client } = setup({ pullPageSize: 2 })
    for (const id of ['a', 'b', 'c', 'd', 'e']) server.seed('checkins', record(id))

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'complete', written: 5 })
    expect(server.calls.pull).toHaveLength(3)
    expect([...local.rows('checkins').keys()].sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(local.cursors.get('checkins')).toBe(`${server.rows('checkins').get('e')?.updatedAt},e`)
  })

  it('pulls the market setting, then consent decisions, before every other table (architecture 13.4)', async () => {
    const { server, client } = setup({ pullTables: ['checkins', 'consents', 'user_settings'] })
    await client.sync()
    expect(server.calls.pull.map(({ table }) => table)).toEqual(['user_settings', 'consents', 'checkins'])
  })

  it('pulls consent decisions before every other table', async () => {
    const { server, client } = setup({ pullTables: ['checkins', 'food_days', 'consents'] })
    await client.sync()
    expect(server.calls.pull.map(({ table }) => table)).toEqual(['consents', 'food_days', 'checkins'])
  })

  it('stores the pulled copy of a consent decision even when the phone dated its own later (RF-225)', async () => {
    const { client, server, local } = setup({ pullTables: ['consents', 'checkins'] })
    // The app stopped after the push, before it stored the server's copy. The phone's clock was ahead.
    for (const table of ['consents', 'checkins'] as const) {
      server.rows(table).set('k1', record('k1', { updatedAt: '2026-11-28T10:00:00Z', drinks: 2 }))
      local.rows(table).set('k1', record('k1', { updatedAt: '2099-01-01T00:00:00Z' }))
    }
    await client.sync()
    expect(local.rows('consents').get('k1')).toMatchObject({ drinks: 2 })
    expect(local.rows('checkins').get('k1')).toMatchObject({ drinks: 1 })
  })

  it('starts the next run from the saved cursor', async () => {
    const { server, client } = setup({ pullPageSize: 2 })
    for (const id of ['a', 'b', 'c']) server.seed('checkins', record(id))
    await client.sync()
    server.seed('checkins', record('d'))

    const result = await client.sync()

    expect(result.written).toBe(1)
    expect(server.calls.pull.at(-1)?.cursor).toBe(`${server.rows('checkins').get('c')?.updatedAt},c`)
  })

  it('keeps the pages it already stored when a later page fails', async () => {
    const { server, local, client } = setup({ pullPageSize: 2, retry: { maxAttempts: 1 } })
    for (const id of ['a', 'b', 'c']) server.seed('checkins', record(id))
    server.control.beforePull = async () => {
      if (server.calls.pull.length === 2) server.control.failPulls = 1
    }

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', phase: 'pull', table: 'checkins', written: 2 })
    expect(local.cursors.get('checkins')).toBe(`${server.rows('checkins').get('b')?.updatedAt},b`)
  })

  it('lets a pulled tombstone beat a local edit that is still waiting, and drops that edit', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('c1', { deleted: true }))
    // The edit is made after the push phase, while the pull is on its way.
    server.control.beforePull = async () => {
      server.control.beforePull = undefined
      await saveLocally(local, outbox, record('c1', { drinks: 3 }), 'update')
    }

    const result = await client.sync()

    expect(result.discarded).toEqual([{ table: 'checkins', id: 'c1' }])
    expect(local.rows('checkins').get('c1')?.deleted).toBe(true)
    expect(await outbox.size()).toBe(0)
  })

  it('stops on a server that says more pages follow but does not move the cursor', async () => {
    const { server, client } = setup({ pullPageSize: 1 })
    server.seed('checkins', record('a'))
    server.seed('checkins', record('b'))
    server.control.stallCursor = true

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', phase: 'pull', error: { code: 'stalledCursor' } })
  })

  it('lists the tables whose last page held rows back (RF-111), and none once nothing is held back', async () => {
    const { server, client } = setup({ pullTables: ['checkins', 'tobacco'] })
    server.control.heldBack.add('tobacco')

    expect(await client.sync()).toMatchObject({ status: 'complete', heldBack: ['tobacco'] })

    server.control.heldBack.clear()
    expect(await client.sync()).toMatchObject({ status: 'complete', heldBack: [] })
  })

  it('reads held_back from the last page only: an earlier page of a paged pull does not count', async () => {
    const { server, client } = setup({ pullPageSize: 1 })
    server.seed('checkins', record('a'))
    server.seed('checkins', record('b'))
    // Only the first page says held back; the pull goes on to the last page, which does not.
    server.control.heldBack.add('checkins')
    server.control.beforePull = async () => {
      if (server.calls.pull.length === 2) server.control.heldBack.clear()
    }

    expect(await client.sync()).toMatchObject({ status: 'complete', heldBack: [] })
  })
})

describe('createSyncClient: expired cursor', () => {
  /** A phone that synced a, b, c and then was away longer than the tombstone purge. */
  const awayForAMonth = async (options: Partial<SyncClientOptions> = {}) => {
    const context = setup(options)
    const { server, client } = context
    for (const id of ['a', 'b', 'c']) server.seed('checkins', record(id))
    await client.sync()
    server.rows('checkins').delete('b')
    for (const id of ['d', 'e', 'f']) server.seed('checkins', record(id))
    server.control.expireCursorsBefore = '9999'
    return context
  }

  it('pulls the table again from the beginning', async () => {
    const { server, local, client } = await awayForAMonth()

    const result = await client.sync()

    expect(result.status).toBe('complete')
    expect(server.calls.pull.slice(-2).map((call) => call.cursor)).toEqual([expect.any(String), null])
    expect([...local.rows('checkins').keys()].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('tombstones the local records the full pull did not return', async () => {
    const { local, client } = await awayForAMonth()

    const result = await client.sync()

    expect(result.reconciled).toEqual([{ table: 'checkins', id: 'b' }])
    expect(local.rows('checkins').get('b')).toMatchObject({ deleted: true, updatedAt: expect.any(String) })
    expect(local.rows('checkins').get('a')?.deleted).toBe(false)
    expect(local.fullPulls.size).toBe(0)
  })

  it('keeps pending inserts and discards pending updates of purged records', async () => {
    const { server, local, outbox, client } = await awayForAMonth()
    // Made after the push phase, while the pull is on its way, so both are still pending.
    server.control.beforePull = async () => {
      server.control.beforePull = undefined
      await saveLocally(local, outbox, record('b', { drinks: 4 }), 'update')
      await saveLocally(local, outbox, record('new'), 'insert')
    }

    const result = await client.sync()

    expect(result.reconciled).toEqual([{ table: 'checkins', id: 'b' }])
    expect(result.discarded).toEqual([{ table: 'checkins', id: 'b' }])
    expect(local.rows('checkins').get('b')).toMatchObject({ deleted: true, drinks: 4 })
    expect(local.rows('checkins').get('new')?.deleted).toBe(false)
    expect(await outbox.pendingIds('checkins')).toEqual(new Set(['new']))
  })

  it('finishes a full pull that failed half way on the next pass, and only then reconciles', async () => {
    const { server, local, client } = await awayForAMonth({ pullPageSize: 2, retry: { maxAttempts: 1 } })
    const pullsBefore = server.calls.pull.length
    server.control.beforePull = async () => {
      // Call 1 is the expired answer, call 2 the first full page; the next one fails.
      if (server.calls.pull.length === pullsBefore + 3) server.control.failPulls = 1
    }

    const failed = await client.sync()

    expect(failed).toMatchObject({ status: 'failed', phase: 'pull', reconciled: [] })
    expect(local.rows('checkins').get('b')?.deleted).toBe(false)
    expect(local.fullPulls.get('checkins')?.seenIds).toEqual(['a', 'c'])

    server.control.beforePull = undefined
    server.control.expireCursorsBefore = undefined
    const resumed = await client.sync()

    expect(resumed).toMatchObject({ status: 'complete', reconciled: [{ table: 'checkins', id: 'b' }] })
    expect(local.rows('checkins').get('b')?.deleted).toBe(true)
    expect(local.fullPulls.size).toBe(0)
  })

  it('does not reconcile after a full pull that held rows back (RF-111): the young row stays live, a later pass finishes', async () => {
    const { server, local, client } = await awayForAMonth()
    // c changed on the server seconds ago (another phone, or this phone's own push): younger than the settle window.
    server.seed('checkins', record('c', { drinks: 2 }))
    server.control.youngIds.add('c')

    const held = await client.sync()

    expect(held).toMatchObject({ status: 'complete', heldBack: ['checkins'], reconciled: [] })
    expect(local.rows('checkins').get('c')?.deleted).toBe(false)
    // b is gone on the server but not tombstoned yet: the full pull is not finished, and its state is kept.
    expect(local.rows('checkins').get('b')?.deleted).toBe(false)
    expect(local.fullPulls.get('checkins')?.seenIds).toEqual(['a', 'd', 'e', 'f'])

    // Past the window: the pull goes on from the cursor, returns c, and only then reconciles.
    server.control.youngIds.clear()
    server.control.expireCursorsBefore = undefined
    const resumed = await client.sync()

    expect(resumed).toMatchObject({ status: 'complete', heldBack: [], reconciled: [{ table: 'checkins', id: 'b' }] })
    expect(local.rows('checkins').get('c')).toMatchObject({ deleted: false, drinks: 2 })
    expect(local.rows('checkins').get('b')?.deleted).toBe(true)
    expect(local.fullPulls.size).toBe(0)
  })

  it('stops if the server calls a pull from the beginning expired', async () => {
    const { local, outbox } = setup()
    const broken: SyncTransport = {
      push: async () => ({ accepted: [], rejected: [], dropped: [], rekeyed: [] }),
      pull: async () => ({ records: [], nextCursor: null, hasMore: false, cursorExpired: true }),
    }
    await local.store.setCursor('checkins', 'old')
    const client = createMemorySyncClient({ transport: broken, outbox, store: local.store, pullTables: ['checkins'] })

    const result = await client.sync()

    expect(result).toMatchObject({ status: 'failed', phase: 'pull', error: { code: 'unexpectedCursorExpiry' } })
  })
})

describe('a server that calls every cursor expired (RF-261)', () => {
  // Three rows in pages of two: the second page is asked for with the first one's cursor.
  const setupExpiring = (tables: readonly SyncTable[], expiring: SyncTable) => {
    const all = setup({ pullTables: tables, pullPageSize: 2 })
    for (const table of tables) for (const id of ['a', 'b', 'c']) all.server.seed(table, record(id))
    const client = createMemorySyncClient({
      transport: {
        push: all.server.transport.push,
        pull: async (table, cursor, limit) => {
          // An endless download must fail the test, not hang it.
          if (all.server.calls.pull.length > 20) throw new Error('The download never ends')
          const page = await all.server.transport.pull(table, cursor, limit)
          return table === expiring && cursor !== null ? { records: [], nextCursor: null, hasMore: false, cursorExpired: true } : page
        },
      },
      outbox: all.outbox,
      store: all.local.store,
      pullTables: tables,
      pullPageSize: 2,
      retry: { maxAttempts: 1 },
    })
    const pulls = (table: SyncTable) => all.server.calls.pull.filter((call) => call.table === table).map(({ cursor }) => (cursor === null ? 'start' : 'page 2'))
    return { ...all, client, pulls }
  }

  it('starts over once, then the table counts as failed and the others arrive', async () => {
    const { client, local, pulls } = setupExpiring(['focus', 'tobacco'], 'focus')
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: 'focus', error: { code: 'unexpectedCursorExpiry' }, reconciled: [] })
    expect(pulls('focus')).toEqual(['start', 'page 2', 'start', 'page 2'])
    expect([...local.rows('tobacco').keys()]).toEqual(['a', 'b', 'c'])
  })

  it('the next sync tries again, and once the server goes on the download is finished and cleaned up', async () => {
    const { server, client, local } = setupExpiring(['focus'], 'focus')
    local.rows('focus').set('purged', record('purged'))
    await client.sync()
    expect(local.rows('focus').get('purged')?.deleted).toBe(false)
    const healthy = createMemorySyncClient({ transport: server.transport, outbox: createMemoryOutbox(), store: local.store, pullTables: ['focus'], pullPageSize: 2 })
    expect(await healthy.sync()).toMatchObject({ status: 'complete', reconciled: [{ table: 'focus', id: 'purged' }] })
    expect([...local.rows('focus').keys()].sort()).toEqual(['a', 'b', 'c', 'purged'])
  })

  it('a table that waits for it is left alone', async () => {
    const { client, pulls } = setupExpiring(['food_days', 'checkins', 'tobacco'], 'food_days')
    expect(await client.sync()).toMatchObject({ status: 'failed', table: 'food_days' })
    expect(pulls('checkins')).toEqual([])
    expect(pulls('tobacco')).toEqual(['start', 'page 2'])
  })

  it.each(['user_settings', 'consents'] as const)('%s still stops the pass', async (table) => {
    const { client, pulls } = setupExpiring([table, 'checkins'], table)
    expect(await client.sync()).toMatchObject({ status: 'failed', table, error: { code: 'unexpectedCursorExpiry' } })
    expect(pulls('checkins')).toEqual([])
  })
})

describe('createSyncClient: runs', () => {
  it('returns the running sync to a second caller instead of starting another', async () => {
    const { server, local, outbox, client } = setup()
    await saveLocally(local, outbox, record('c1'), 'insert')

    const [first, second] = await Promise.all([client.sync(), client.sync()])

    expect(first).toBe(second)
    expect(server.calls.push).toHaveLength(1)
    await client.sync()
    expect(server.calls.pull).toHaveLength(2)
  })

  it.each([
    ['pushBatchSize', { pushBatchSize: 0 }],
    ['pushBatchSize', { pushBatchSize: 501 }],
    ['pullPageSize', { pullPageSize: 1001 }],
    ['pullPageSize', { pullPageSize: 1.5 }],
  ])('refuses an invalid %s', (_name, options) => {
    expect(() => setup(options)).toThrow(expect.objectContaining({ code: 'invalidOption' }))
  })
})

describe('backoffDelay', () => {
  it('doubles per retry, caps at the maximum and adds jitter between half and the full delay', () => {
    const options = { baseDelayMs: 100, maxDelayMs: 1000 }
    expect([0, 1, 2, 3, 4].map((retry) => backoffDelay(retry, { ...options, random: () => 0.999999 }))).toEqual([
      100, 200, 400, 800, 1000,
    ])
    expect(backoffDelay(2, { ...options, random: () => 0 })).toBe(200)
  })
})

describe('the start of a run and the consent (RF-131)', () => {
  it('awaits beforeRun before every run, and a throw there ends the run with nothing sent', async () => {
    let runs = 0
    const { server, local, outbox, client } = setup({
      beforeRun: async () => {
        runs += 1
        if (runs === 2) throw new Error('erased')
      },
    })
    await client.sync()
    const pulls = server.calls.pull.length
    await saveLocally(local, outbox, record('c1'), 'insert')
    await expect(client.sync()).rejects.toThrow('erased')
    expect([server.calls.push.length, server.calls.pull.length]).toEqual([0, pulls])
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 1 })
  })

  it('after a "no" sends no health batch, but still the market and the consents', async () => {
    const { server, local, outbox, client } = setup({ hasHealthConsent: async () => false, pullTables: ['checkins', 'consents'] })
    await saveLocally(local, outbox, record('c1'), 'insert')
    await outbox.enqueue('consents', record('k1'), 'insert')
    await outbox.enqueue('user_settings', record('s1'), 'insert')
    expect(await client.sync()).toMatchObject({ status: 'failed', table: 'checkins', pushed: 2, error: { kind: 'consentRequired', retryable: false } })
    expect(server.calls.push.map(({ table }) => table)).toEqual(['user_settings', 'consents'])
    expect(await outbox.size()).toBe(1)
  })

  it('asks before each batch of one table', async () => {
    let asked = 0
    const { server, local, outbox, client } = setup({ pushBatchSize: 1, hasHealthConsent: async () => (asked += 1) < 2 })
    await saveLocally(local, outbox, record('c1'), 'insert')
    await saveLocally(local, outbox, record('c2'), 'insert')
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', pushed: 1 })
    expect(server.calls.push).toHaveLength(1)
  })

  it('a "no" is not waited out: asked once, with no back-off', async () => {
    let asked = 0
    const { local, outbox, client, delays } = setup({
      hasHealthConsent: async () => {
        asked += 1
        return false
      },
    })
    await saveLocally(local, outbox, record('c1'), 'insert')
    expect(await client.sync()).toMatchObject({ status: 'failed', error: { kind: 'consentRequired' } })
    expect([asked, delays]).toEqual([1, []])
  })
})

describe('stopped while a run goes on (RF-270)', () => {
  const stoppedError = { kind: 'stopped', retryable: false }

  // Two tables wait, and two are pulled.
  const setupStoppable = async (options: Partial<SyncClientOptions> = {}) => {
    const flag = { isStopped: false }
    const all = setup({ pullTables: ['focus', 'tobacco'], isStopped: () => flag.isStopped, ...options })
    for (const table of ['focus', 'tobacco'] as const) {
      all.local.rows(table).set(table, record(table))
      await all.outbox.enqueue(table, record(table), 'insert')
    }
    const calls = () => [...all.server.calls.push.map(({ table }) => `push ${table}`), ...all.server.calls.pull.map(({ table }) => `pull ${table}`)]
    const waiting = async () => (await all.outbox.peek(10)).map(({ table, rejections, parked }) => ({ table, rejections, parked }))
    return { ...all, flag, calls, waiting }
  }

  it('in the push: the answer on its way is kept, no other table is tried, and what waits is not counted or parked', async () => {
    const { client, server, flag, calls, waiting } = await setupStoppable()
    server.control.beforePush = async () => void (flag.isStopped = true)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: 'tobacco', pushed: 1, rejected: [], parked: [], error: stoppedError })
    expect(calls()).toEqual(['push focus'])
    expect(await waiting()).toEqual([{ table: 'tobacco', rejections: 0, parked: false }])
  })

  it('in the pull: the next table is not fetched', async () => {
    const { client, server, flag, calls } = await setupStoppable()
    server.control.beforePull = async () => void (flag.isStopped = true)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: 'tobacco', error: stoppedError })
    expect(calls()).toEqual(['push focus', 'push tobacco', 'pull focus'])
  })

  it('while a try waits for the next one: there is no next one', async () => {
    const flag = { isStopped: false }
    const { client, server, calls, waiting } = await setupStoppable({ isStopped: () => flag.isStopped, retry: { sleep: async () => void (flag.isStopped = true) } })
    server.control.failPushes = 3
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: 'focus', pushed: 0, error: stoppedError })
    expect(calls()).toEqual(['push focus'])
    expect(await waiting()).toEqual([
      { table: 'focus', rejections: 0, parked: false },
      { table: 'tobacco', rejections: 0, parked: false },
    ])
  })

  it('while the consent is read: nothing is sent', async () => {
    const flag = { isStopped: false }
    const { client, calls } = await setupStoppable({ isStopped: () => flag.isStopped, hasHealthConsent: async () => (flag.isStopped = true) })
    expect(await client.sync()).toMatchObject({ status: 'failed', error: stoppedError })
    expect(calls()).toEqual([])
  })
})

describe('after the server was restored from a backup (architecture 5.3.12)', () => {
  const restored = (current: string | null = 'r1') =>
    new SyncTransportError('serverRestored', 'PT410', null, { current, restores: [{ id: 'r1', since: '2026-11-27T00:00:00+00:00' }] })
  /** Refuses the first `times` requests, as the server does until the phone knows its latest restore. */
  const refusing = (server: ReturnType<typeof createFakeServer>, times: number, error = restored()) => {
    let refusals = 0
    const refuse = async () => {
      if (refusals >= times) return
      refusals += 1
      throw error
    }
    server.control.beforePush = refuse
    server.control.beforePull = refuse
    return () => refusals
  }
  /** The outbox of an app that sends this row again. */
  const sendingAgain = (outbox: Outbox, id: string, originalStamp: string): Outbox => ({
    ...outbox,
    peek: async (limit) => (await outbox.peek(limit)).map((entry) => (entry.id === id ? { ...entry, originalStamp } : entry)),
  })

  it('follows it and starts the pass again, with a new beforeRun', async () => {
    const followed: ServerRestore[] = []
    let runs = 0
    const { server, local, outbox, client, delays } = setup({
      beforeRun: async () => void (runs += 1),
      followServerRestore: async (restore) => {
        followed.push(restore)
        return true
      },
    })
    refusing(server, 1)
    await saveLocally(local, outbox, record('c1'), 'insert')
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(followed).toEqual([restored().serverRestore])
    expect([runs, delays]).toEqual([2, []])
  })

  it('sends what waited behind a row sent again in the same pass, but not older sleep times the answer queued', async () => {
    const { server, local, outbox } = setup()
    const resent = sendingAgain(outbox, 'c1', '2026-11-30T19:04:12.123456+00:00')
    const client = createMemorySyncClient({ transport: server.transport, outbox: resent, store: local.store, pullTables: [] })
    await saveLocally(local, outbox, record('c1'), 'insert')
    server.control.beforePush = async () => {
      server.control.beforePush = undefined
      await saveLocally(local, outbox, record('c2'), 'insert')
      await outbox.enqueue('checkins', { ...record('c3'), sleepOnlyIfEmpty: true }, 'update')
    }
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 2 })
    expect((await outbox.peek(10)).map(({ id }) => id)).toEqual(['c3'])
  })

  it('follows a refusal of the pull too', async () => {
    const { server, client } = setup({ followServerRestore: async () => true })
    refusing(server, 1)
    expect(await client.sync()).toMatchObject({ status: 'complete' })
    expect(server.calls.pull).toHaveLength(2)
  })

  describe('a change parked before the restart', () => {
    const parked = [{ table: 'checkins', id: 'bad', reason: 'invalid' }]
    const refusedTwice = async (options: Partial<SyncClientOptions>) => {
      const env = setup(options)
      env.server.control.rejectIds.add('bad')
      await saveLocally(env.local, env.outbox, record('bad'), 'insert')
      for (let pass = 0; pass < 2; pass += 1) expect((await env.client.sync()).parked).toEqual([])
      return env
    }

    it('is in the result of the pass, and not in the next one', async () => {
      const { server, client } = await refusedTwice({ followServerRestore: async () => true })
      let isRefused = false
      server.control.beforePull = async () => {
        if (isRefused) return
        isRefused = true
        throw restored()
      }
      expect(await client.sync()).toMatchObject({ status: 'complete', parked })
      expect(isRefused).toBe(true)
      expect((await client.sync()).parked).toEqual([])
    })

    it('is in the result of the next pass when this one ends with an error', async () => {
      const stop = new Error('the storage stopped the pass')
      let stops = false
      const { server, client } = await refusedTwice({
        beforeRun: async () => {
          if (stops) throw stop
        },
        followServerRestore: async () => {
          stops = true
          return true
        },
      })
      server.control.beforePull = async () => {
        server.control.beforePull = undefined
        throw restored()
      }
      await expect(client.sync()).rejects.toBe(stop)
      stops = false
      expect((await client.sync()).parked).toEqual(parked)
      expect((await client.sync()).parked).toEqual([])
    })

    it('is not in any result when its transaction was undone', async () => {
      const stop = new Error('undone')
      let isUndone = false
      const env = setup()
      const client = createMemorySyncClient({
        transport: env.server.transport,
        outbox: env.outbox,
        store: env.local.store,
        pullTables: [],
        inTransaction: async (task) => {
          await task({ outbox: isUndone ? { ...env.outbox, park: async () => undefined } : env.outbox, store: env.local.store })
          if (isUndone) throw stop
        },
      })
      env.server.control.rejectIds.add('bad')
      await saveLocally(env.local, env.outbox, record('bad'), 'insert')
      for (let pass = 0; pass < 2; pass += 1) await client.sync()
      isUndone = true
      await expect(client.sync()).rejects.toBe(stop)
      isUndone = false
      await env.outbox.discard([{ table: 'checkins', id: 'bad' }])
      expect((await client.sync()).parked).toEqual([])
    })
  })

  it('a server that keeps refusing: two more tries, then an ordinary failure with nothing counted or parked', async () => {
    let follows = 0
    const { server, local, outbox, client } = setup({
      followServerRestore: async () => {
        follows += 1
        return true
      },
    })
    const refusals = refusing(server, Infinity)
    await saveLocally(local, outbox, record('c1'), 'insert')
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', rejected: [], parked: [], error: { kind: 'serverRestored' } })
    expect([follows, refusals()]).toEqual([2, 3])
    expect(await outbox.peek(10)).toMatchObject([{ id: 'c1', rejections: 0 }])
  })

  it.each<[string, Partial<SyncClientOptions>, SyncTransportError]>([
    ['when following it changed nothing', { followServerRestore: async () => false }, restored(null)],
    ['when the answer could not be read', { followServerRestore: async () => true }, new SyncTransportError('serverRestored', 'PT410')],
    ['when nobody follows restores', {}, restored()],
  ])('ends as an ordinary failure %s', async (_name, options, error) => {
    const { server, client } = setup(options)
    const refusals = refusing(server, Infinity, error)
    expect(await client.sync()).toMatchObject({ status: 'failed', error: { kind: 'serverRestored' } })
    expect(refusals()).toBe(1)
  })

  it('sends the original stamp of a row sent again, and none for a change', async () => {
    const stamp = '2026-11-28T08:00:00+00:00'
    const server = createFakeServer()
    const local = createFakeStore()
    const outbox = createMemoryOutbox()
    const client = createMemorySyncClient({ transport: server.transport, outbox: sendingAgain(outbox, 'again', stamp), store: local.store, pullTables: [] })
    await saveLocally(local, outbox, record('again'), 'insert')
    await saveLocally(local, outbox, record('new'), 'insert')
    await client.sync()
    expect(server.calls.push[0]?.changes).toEqual([
      { operation: 'insert', record: record('again'), originalStamp: stamp },
      { operation: 'insert', record: record('new') },
    ])
  })

  it('a row sent again for a day the server has under another id is no edit: the server’s row takes its place', async () => {
    const { server, local, outbox, client } = setup()
    server.seed('checkins', record('from-a', { day: '2026-11-20', drinks: 9 }))
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3 }), 'insert')
    server.transport.push = async (_table, changes) => ({
      accepted: [],
      rejected: [],
      dropped: [],
      rekeyed: changes.map(({ record: { id } }) => ({ fromId: id, record: server.rows('checkins').get('from-a') ?? record('missing') })),
    })
    expect(await client.sync()).toMatchObject({ status: 'complete', rekeyed: [{ id: 'from-b' }] })
    expect([...local.rows('checkins').values()]).toMatchObject([{ id: 'from-a', drinks: 9 }])
    expect(await outbox.size()).toBe(0)
  })

  it('and when this phone’s delete of that row still waits, the winner takes its place, the delete goes and nothing is sent', async () => {
    const server = createFakeServer()
    const local = createFakeStore()
    const outbox = createMemoryOutbox()
    const winner = record('from-a', { day: '2026-11-20', drinks: 9, updatedAt: '2026-11-28T12:00:00Z' })
    const pushes: string[][] = []
    server.transport.push = async (_table, changes) => {
      pushes.push(changes.map(({ record: { id } }) => id))
      return { accepted: [], rejected: [], dropped: [], rekeyed: [{ fromId: 'from-b', record: winner }] }
    }
    const client = createMemorySyncClient({
      transport: server.transport,
      outbox: sendingAgain(outbox, 'from-b', '2026-11-28T08:00:00+00:00'),
      store: local.store,
      pullTables: [],
    })
    await saveLocally(local, outbox, record('from-a', { deleted: true }), 'update')
    await outbox.park([{ table: 'checkins', id: 'from-a' }])
    await saveLocally(local, outbox, record('from-b', { day: '2026-11-20', drinks: 3 }), 'insert')
    await client.sync()
    expect([...local.rows('checkins').values()]).toEqual([winner])
    expect(await outbox.pendingIds('checkins')).toEqual(new Set())
    await client.sync()
    expect(pushes).toEqual([['from-b']])
  })

  describe('a row sent again that lands on a row whose delete still waits', () => {
    const day = '2026-11-20'
    const winner = record('from-a', { day, drinks: 9, updatedAt: '2026-11-28T12:00:00Z' })
    const arrange = async () => {
      const [local, outbox] = [createFakeStore(), createMemoryOutbox()]
      await saveLocally(local, outbox, record('from-a', { day, deleted: true }), 'update')
      await outbox.park([{ table: 'checkins', id: 'from-a' }])
      await saveLocally(local, outbox, record('from-b', { day, drinks: 3 }), 'insert')
      return { local, outbox }
    }
    const clientFor = (store: SyncStore, outbox: Outbox, duringPush?: () => Promise<void>) =>
      createMemorySyncClient({
        transport: {
          ...createFakeServer().transport,
          push: async (_table, changes) => {
            await duringPush?.()
            return { accepted: [], rejected: [], dropped: [], rekeyed: changes.map(({ record: { id } }) => ({ fromId: id, record: winner })) }
          },
        },
        outbox: sendingAgain(outbox, 'from-b', '2026-11-28T08:00:00+00:00'),
        store,
        pullTables: [],
      })

    // In the same run, before the download (RF-312): as for the changes that waited behind a row sent again.
    it('an edit made during the push still moves onto it as an update, and goes right after it', async () => {
      const { local, outbox } = await arrange()
      const pushes: unknown[] = []
      const client = createMemorySyncClient({
        transport: {
          ...createFakeServer().transport,
          push: async (_table, changes) => {
            pushes.push(changes)
            if (pushes.length > 1) return { accepted: changes.map((change) => change.record), rejected: [], dropped: [], rekeyed: [] }
            await saveLocally(local, outbox, record('from-b', { day, drinks: 5 }), 'update')
            return { accepted: [], rejected: [], dropped: [], rekeyed: [{ fromId: 'from-b', record: winner }] }
          },
        },
        outbox: sendingAgain(outbox, 'from-b', '2026-11-28T08:00:00+00:00'),
        store: local.store,
        pullTables: [],
      })
      await client.sync()
      expect([...local.rows('checkins').values()]).toMatchObject([{ id: 'from-a', drinks: 5, deleted: false }])
      expect(pushes).toHaveLength(2)
      expect(pushes[1]).toEqual([{ operation: 'update', record: expect.objectContaining({ id: 'from-a', drinks: 5 }) }])
      expect(await outbox.size()).toBe(0)
    })

    it('the app stops after any step: the next pass ends with the winner, and nothing waits', async () => {
      const stopped = new Error('the app stopped')
      const steps: string[] = []
      for (let stopAfter = 1; stopAfter <= 4; stopAfter += 1) {
        const { local, outbox } = await arrange()
        let done = 0
        const step = async (name: string, write: () => Promise<void>) => {
          if (done === stopAfter) throw stopped
          await write()
          done += 1
          if (stopAfter === 4) steps.push(name)
        }
        const store: SyncStore = {
          ...local.store,
          removeRecords: (...args) => step('remove', () => local.store.removeRecords(...args)),
          putRecords: (...args) => step('store', async () => void (await local.store.putRecords(...args))),
        }
        const discarding: Outbox = {
          ...outbox,
          discard: async (keys) => (keys.length === 0 ? undefined : step(`discard ${keys.map(({ id }) => id).join()}`, () => outbox.discard(keys))),
        }
        await clientFor(store, discarding).sync().catch((error: unknown) => expect(error).toBe(stopped))
        await clientFor(local.store, outbox).sync()
        expect({ stopAfter, rows: [...local.rows('checkins').values()] }).toEqual({ stopAfter, rows: [winner] })
        expect(await outbox.pendingIds('checkins')).toEqual(new Set())
      }
      expect(steps).toEqual(['discard from-a', 'remove', 'store', 'discard from-b'])
    })
  })
})

describe('whether more pages follow', () => {
  it('is stored before the position of an unfinished page, and cleared after the last page', async () => {
    const { server, local } = setup()
    for (const id of ['a', 'b', 'c']) server.seed('checkins', record(id))
    const steps: string[] = []
    const store: SyncStore = {
      ...local.store,
      setCursor: async (table, cursor) => {
        steps.push('position')
        await local.store.setCursor(table, cursor)
      },
      setHasMorePages: async (_table, hasMore) => void steps.push(hasMore ? 'more' : 'all'),
    }
    const client = createMemorySyncClient({ transport: server.transport, outbox: createMemoryOutbox(), store, pullTables: ['checkins'], pullPageSize: 2, retry: { maxAttempts: 1 } })
    let pulls = 0
    server.control.beforePull = async () => {
      pulls += 1
      if (pulls === 2) throw new Error('offline')
    }
    expect((await client.sync()).status).not.toBe('complete')
    expect(steps).toEqual(['more', 'position'])
    await client.sync()
    expect(steps).toEqual(['more', 'position', 'position', 'all'])
    // Also when nothing new is there: the position doesn't move then.
    await client.sync()
    expect(steps.at(-1)).toBe('all')
  })
})

describe('a table the server refuses (RF-264)', () => {
  const unknownTable = new SyncTransportError('request', '22023')
  const offline = new Error('offline')
  // The first is refused, the second waits with it.
  const pairs = [
    ['score_snapshots', 'health_daily'],
    ['food_days', 'checkins'],
    ['health_number_settings', 'health_numbers'],
  ] as const satisfies readonly (readonly [SyncTable, SyncTable])[]

  // One change waits per table, in the order given.
  const setupWaiting = async (tables: readonly SyncTable[], options: Partial<SyncClientOptions> = {}) => {
    const all = setup({ pullTables: tables.filter((table) => table !== 'events'), ...options })
    for (const table of tables) {
      all.local.rows(table).set(table, record(table))
      await all.outbox.enqueue(table, record(table), 'insert')
    }
    const pushed = () => all.server.calls.push.map(({ table }) => table)
    const pulled = () => all.server.calls.pull.map(({ table }) => table)
    const waiting = async () => (await all.outbox.peek(100)).map(({ table }) => table)
    return { ...all, pushed, pulled, waiting }
  }

  it('refused in the push: the others go up and come down, it is not asked for again, and the pass failed', async () => {
    const { client, server, pushed, pulled } = await setupWaiting(['focus', 'tobacco', 'extras'])
    server.control.refusals.set('push:focus', unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: 'focus', error: unknownTable, pushed: 2 })
    expect(pushed()).toEqual(['focus', 'tobacco', 'extras'])
    expect(pulled()).toEqual(['tobacco', 'extras'])
  })

  it('refused in the pull: the others come down, and the pass failed', async () => {
    const { client, server, local, pulled } = await setupWaiting([], { pullTables: ['focus', 'tobacco'] })
    server.seed('tobacco', record('from another phone'))
    server.control.refusals.set('pull:focus', unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: 'focus', error: unknownTable })
    expect(pulled()).toEqual(['focus', 'tobacco'])
    expect(local.rows('tobacco').has('from another phone')).toBe(true)
  })

  it('what waits for a refused table stays, however often: never parked or counted, and it goes once the server takes it', async () => {
    const { client, server, local, outbox, waiting } = await setupWaiting(['focus', 'tobacco'], { pushBatchSize: 1 })
    await outbox.enqueue('focus', record('second'), 'insert')
    local.rows('focus').set('second', record('second'))
    server.control.refusals.set('push:focus', unknownTable)
    for (let pass = 0; pass < 12; pass += 1) await client.sync()
    expect(await waiting()).toEqual(['focus', 'focus'])
    expect((await outbox.peek(10)).map(({ rejections, parked }) => ({ rejections, parked }))).toEqual([
      { rejections: 0, parked: false },
      { rejections: 0, parked: false },
    ])
    expect([...local.rows('focus').values()].every(({ deleted }) => !deleted)).toBe(true)
    // One try per pass, not one per batch.
    expect(server.calls.push.filter(({ table }) => table === 'focus')).toHaveLength(12)

    server.control.refusals.clear()
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(await waiting()).toEqual([])
  })

  it.each(pairs)('%s refused in the push: %s is neither sent nor fetched, and stays waiting', async (refused, held) => {
    // The held one was changed first.
    const { client, server, pushed, pulled, waiting } = await setupWaiting([held, refused, 'tobacco'])
    server.control.refusals.set(`push:${refused}`, unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: refused })
    expect(pushed()).toEqual([refused, 'tobacco'])
    expect(pulled()).toEqual(['tobacco'])
    expect((await waiting()).sort()).toEqual([held, refused].sort())
  })

  it.each(pairs)('%s refused in the pull: %s is not fetched', async (refused, held) => {
    const { client, server, local, pulled } = await setupWaiting([], { pullTables: [held, refused, 'tobacco'] })
    server.seed(held, record('from another phone'))
    server.control.refusals.set(`pull:${refused}`, unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: refused })
    expect(pulled()).toEqual([refused, 'tobacco'])
    expect(local.rows(held).size).toBe(0)
  })

  it.each(pairs)('%s goes on when %s is the refused one', async (free, refused) => {
    const { client, server, pushed, pulled } = await setupWaiting([refused, free])
    server.control.refusals.set(`push:${refused}`, unknownTable)
    await client.sync()
    expect(pushed()).toEqual([free, refused])
    expect(pulled()).toEqual([free])
  })

  it.each(pairs)('RF-245: sending %s fails: %s is not sent either, and the next pass sends both in that order', async (first, second) => {
    const { client, server, pushed, waiting } = await setupWaiting([second, first], { retry: { maxAttempts: 1 } })
    server.control.refusals.set(`push:${first}`, offline)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: first, error: offline })
    expect(pushed()).toEqual([first])
    expect(await waiting()).toHaveLength(2)

    server.control.refusals.clear()
    server.calls.push.length = 0
    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(pushed()).toEqual([first, second])
  })

  it.each([
    ['user_settings', 'push'],
    ['user_settings', 'pull'],
    ['consents', 'push'],
    ['consents', 'pull'],
  ] as const)('%s refused in the %s stops the pass', async (table, phase) => {
    const { client, server, pushed, pulled } = await setupWaiting(['checkins', table])
    server.control.refusals.set(`${phase}:${table}`, unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase, table })
    expect(phase === 'push' ? pushed() : pulled()).toEqual([table])
    if (phase === 'push') expect(pulled()).toEqual([])
  })

  it.each([
    ['the server does not know the function', new SyncTransportError('request', 'PGRST202')],
    ['signed out', new SyncTransportError('auth', '42501')],
    ['no consent', new SyncTransportError('consentRequired', 'PT403')],
    ['the health data was erased', new SyncTransportError('healthErased', 'PT409', 2)],
    ['the server lost an erase', new SyncTransportError('healthEpochAhead', 'PT412')],
    ['offline', offline],
  ])('%s: still stops the pass, both ways', async (_name, error) => {
    const push = await setupWaiting(['focus', 'tobacco'], { retry: { maxAttempts: 1 } })
    push.server.control.refusals.set('push:focus', error)
    expect(await push.client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: 'focus', error })
    expect(push.pushed()).toEqual(['focus'])
    expect(push.pulled()).toEqual([])

    const pull = await setupWaiting([], { pullTables: ['focus', 'tobacco'], retry: { maxAttempts: 1 } })
    pull.server.control.refusals.set('pull:focus', error)
    expect(await pull.client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: 'focus', error })
    expect(pull.pulled()).toEqual(['focus'])
  })

  it('the connection goes after a refusal: that is the reason given, so the pass is tried again', async () => {
    const { client, server } = await setupWaiting(['focus', 'tobacco'], { retry: { maxAttempts: 1 } })
    server.control.refusals.set('push:focus', unknownTable)
    server.control.refusals.set('pull:tobacco', offline)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'pull', table: 'tobacco', error: offline })
  })

  it('two refused tables: the first is named, and the rest goes on', async () => {
    const { client, server, pulled } = await setupWaiting(['focus', 'tobacco', 'extras'])
    server.control.refusals.set('push:focus', unknownTable)
    server.control.refusals.set('pull:tobacco', unknownTable)
    expect(await client.sync()).toMatchObject({ status: 'failed', phase: 'push', table: 'focus' })
    expect(pulled()).toEqual(['tobacco', 'extras'])
  })

  it('a table that waits for another comes after it in the list of synced tables', () => {
    for (const [first, second] of pairs) expect(syncTables.indexOf(first)).toBeLessThan(syncTables.indexOf(second))
  })
})

describe('a record the phone can never store (RF-230)', () => {
  it('in a page: the others are stored, it is counted, and the next pass goes on after it', async () => {
    const { server, local, client } = setup({ pullTables: ['checkins', 'food_days'] })
    for (const id of ['a', 'bad', 'c']) server.seed('checkins', record(id))
    server.seed('food_days', record('meal'))
    local.unstorable.add('bad')

    expect(await client.sync()).toMatchObject({ status: 'complete', written: 3, skipped: { checkins: 1 } })
    expect([...local.rows('checkins').keys()]).toEqual(['a', 'c'])
    expect([...local.rows('food_days').keys()]).toEqual(['meal'])
    expect(await client.sync()).toMatchObject({ status: 'complete', written: 0, skipped: {} })
  })

  it('in a full download: the older copy on the phone is not taken for one the server deleted', async () => {
    const { server, local, client } = setup()
    server.seed('checkins', record('bad', { drinks: 99 }))
    local.rows('checkins').set('bad', record('bad'))
    local.fullPulls.set('checkins', { seenIds: [] })
    local.unstorable.add('bad')

    expect(await client.sync()).toMatchObject({ status: 'complete', reconciled: [] })
    expect(local.rows('checkins').get('bad')).toMatchObject({ deleted: false, drinks: 1 })
  })

  it('in a push answer: the others are stored, the phone keeps what it sent, and it is not sent again', async () => {
    const { server, local, outbox, client } = setup({ pullTables: [] })
    await saveLocally(local, outbox, record('bad'), 'insert')
    await saveLocally(local, outbox, record('good'), 'insert')
    local.unstorable.add('bad')

    expect(await client.sync()).toMatchObject({ status: 'complete', pushed: 2, written: 1, skipped: { checkins: 1 } })
    expect(local.rows('checkins').get('bad')).toEqual(record('bad'))
    expect(local.rows('checkins').get('good')?.updatedAt).toBe(server.rows('checkins').get('good')?.updatedAt)
    expect(await outbox.size()).toBe(0)
  })
})
