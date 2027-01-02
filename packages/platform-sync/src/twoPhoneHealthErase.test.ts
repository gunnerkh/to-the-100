import { describe, expect, it } from 'vitest'
import {
  createHealthEraseAwareSync,
  createSupabaseAccountServer,
  deleteHealthData,
  type HealthEraseDeps,
  type HealthEraseLocal,
  readHealthImportFloor,
} from './accountData'
import { createMemoryOutbox } from './memoryOutbox'
import { createMemorySyncClient } from './memorySyncClientTestHelper'
import { createSupabaseTransport, isRetryableSyncError, type RpcCaller, type RpcFunction, SyncTransportError } from './supabaseTransport'
import type { FullPullState, SyncCursor, SyncRecord, SyncStore, SyncTable } from './types'

// F14 (Malik's F15 test plan): two phones on one account and "Delete my health information". Phone A erases; phone B's
// next push or pull is refused with health_erased (PT409), B erases its own copy, takes the server's epoch and import
// floor, and syncs cleanly; B's health changes queued before the erase never reach the server. Also B offline during
// the erase.
//
// Everything on the phone side is the real code: createSyncClient, createSupabaseTransport (PT409 code and detail
// parsing), createHealthEraseAwareSync, deleteHealthData, createSupabaseAccountServer. The server is a fake of the
// four RPCs with the rules of 20261209100000_health_erase_and_account_deletion.sql (the pgTAP proof of those rules on
// Postgres is supabase/tests/14 and 16). The phone's erase follows platform-storage's createHealthEraseStore contract
// in memory (the SQL version is proven in platform-storage healthErase.test.ts). platform packages cannot import each
// other, so the full app stack with SQLite and the local Supabase is apps/mobile's twoDevices.integration.test.ts.

type Row = SyncRecord<{ day?: string; mood?: number | null; purpose?: string; granted?: boolean }>
type WireRow = Record<string, unknown> & { id: string; updated_at: string }

// private.user_data_tables.erase_with_health (migrations 20261209100000, 20261216100000,
// 20261217100000, 20270106100000 and 20270202100000).
const serverHealthTables: ReadonlySet<string> = new Set([
  'checkins', 'food_days', 'activities', 'health_daily', 'health_numbers', 'health_number_settings', 'weekly_answers',
  'periodic_answers', 'tobacco', 'extras', 'focus', 'focus_days', 'score_snapshots', 'setup_answers',
  'people_time',
])

// platform-storage localTableClasses, class `health`, that sync (weekly_review_state is local only).
const phoneHealthTables: readonly SyncTable[] = [
  'checkins', 'food_days', 'weekly_answers', 'periodic_answers', 'focus', 'focus_days', 'tobacco', 'health_numbers',
  'health_number_settings',
]

const pullTables: readonly SyncTable[] = ['consents', 'checkins']

type RpcCall = { phone: string; fn: RpcFunction; table: string | null; epoch: number | null; ids: readonly string[] }

/** The backend's sync and erase RPCs, as one account sees them, shared by every phone. */
const createFakeBackend = () => {
  const tables = new Map<string, Map<string, WireRow>>()
  let epoch = 0
  let erasedAt: string | null = null
  // private.health_erase_requests: the epoch each request id made.
  const eraseRequests = new Map<string, number>()
  let tick = 0
  let waitedMs = 0
  const calls: RpcCall[] = []
  // Server time: one second per write, from 1 Dec 2026 09:00 UTC.
  const stamp = () => {
    tick += 1
    return new Date(Date.UTC(2026, 11, 1, 9, 0, tick) + waitedMs).toISOString()
  }
  const rowsOf = (table: string) => {
    const rows = tables.get(table) ?? new Map<string, WireRow>()
    tables.set(table, rows)
    return rows
  }

  // health_erase_conflict: a health table and a caller epoch behind the account's.
  const conflict = (table: string, callerEpoch: unknown) =>
    serverHealthTables.has(table) && epoch > (typeof callerEpoch === 'number' ? callerEpoch : 0)

  const healthErased = () => ({ data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) }, status: 409 })

  const handle = (fn: RpcFunction, args: Record<string, unknown>) => {
    switch (fn) {
      case 'sync_push': {
        const table = args.p_table as string
        if (conflict(table, args.p_health_epoch)) return healthErased()
        const accepted: WireRow[] = []
        const dropped: string[] = []
        for (const { op, record } of args.p_records as { op: string; record: WireRow }[]) {
          const rows = rowsOf(table)
          const existing = rows.get(record.id)
          if (!existing && op === 'update') {
            dropped.push(record.id)
            continue
          }
          const stored = existing?.deleted === true ? existing : { ...existing, ...record, updated_at: stamp() }
          rows.set(record.id, stored)
          accepted.push(stored)
        }
        return { data: { accepted, rejected: [], dropped, rekeyed: [] }, error: null }
      }
      case 'sync_pull': {
        const table = args.p_table as string
        if (conflict(table, args.p_health_epoch)) return healthErased()
        const cursor = (args.p_cursor as string | null) ?? null
        const limit = args.p_limit as number
        const keyOf = (row: WireRow) => `${row.updated_at},${row.id}`
        const after = [...rowsOf(table).values()].filter((row) => cursor === null || keyOf(row) > cursor).sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
        const records = after.slice(0, limit)
        const last = records.at(-1)
        return { data: { records, next_cursor: last ? keyOf(last) : cursor, has_more: after.length > limit, cursor_expired: false }, error: null }
      }
      case 'erase_my_health_data': {
        const requestId = args.p_request_id as string
        const before = eraseRequests.get(requestId)
        if (before !== undefined) return { data: before, error: null }
        const knownEpoch = args.p_known_epoch as number
        const ageMs = args.p_age_ms as number | null
        const sinceErase = erasedAt === null ? Number.NaN : Date.parse(stamp()) - Date.parse(erasedAt)
        if (epoch > knownEpoch && ageMs !== null && ageMs >= 0 && sinceErase < ageMs) {
          eraseRequests.set(requestId, knownEpoch)
          return { data: knownEpoch, error: null }
        }
        // The epoch first, then a hard delete of every health table (no tombstones).
        epoch += 1
        erasedAt = stamp()
        eraseRequests.set(requestId, epoch)
        for (const table of serverHealthTables) rowsOf(table).clear()
        return { data: epoch, error: null }
      }
      case 'health_erase_status':
        return { data: [{ epoch, erased_at: erasedAt }], error: null }
      default:
        return { data: null, error: { code: 'PGRST202', message: 'no such function' }, status: 404 }
    }
  }

  /** The `rpc` of one phone's Supabase client. Throws while that phone is offline, as supabase-js's fetch does. */
  const rpcFor =
    (phone: string, isOnline: () => boolean): RpcCaller =>
    async (fn, args) => {
      if (!isOnline()) throw new TypeError('Network request failed')
      const records = (args.p_records as { record: WireRow }[] | undefined) ?? []
      calls.push({
        phone,
        fn,
        table: typeof args.p_table === 'string' ? args.p_table : null,
        epoch: typeof args.p_health_epoch === 'number' ? args.p_health_epoch : null,
        ids: records.map(({ record }) => record.id),
      })
      return handle(fn, args)
    }

  return {
    rpcFor,
    calls,
    rows: (table: string) => [...rowsOf(table).values()],
    status: () => ({ epoch, erasedAt }),
    wait: (ms: number) => (waitedMs += ms),
  }
}

type Backend = ReturnType<typeof createFakeBackend>

/** One phone: memory outbox and store, its erase state, and the real sync stack over the shared backend. */
const openPhone = (backend: Backend, name: string, clock: { now: Date }) => {
  let online = true
  let losesEraseAnswer = false
  let requestId: string | null = null
  let requestedAt = ''
  let requests = 0
  const outbox = createMemoryOutbox()
  const records = new Map<SyncTable, Map<string, Row>>()
  const cursors = new Map<SyncTable, SyncCursor>()
  const fullPulls = new Map<SyncTable, FullPullState>()
  const rowsOf = (table: SyncTable) => {
    const rows = records.get(table) ?? new Map<string, Row>()
    records.set(table, rows)
    return rows
  }
  const store: SyncStore = {
    getRecords: async (table, ids) => new Map(ids.flatMap((id) => (rowsOf(table).has(id) ? [[id, rowsOf(table).get(id) as Row] as const] : []))),
    putRecords: async (table, written) => {
      for (const row of written) rowsOf(table).set(row.id, row as Row)
    },
    markDeleted: async (table, ids) => {
      for (const id of ids) {
        const row = rowsOf(table).get(id)
        if (row) rowsOf(table).set(id, { ...row, deleted: true })
      }
    },
    removeRecords: async (table, ids) => {
      for (const id of ids) rowsOf(table).delete(id)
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
  }

  // platform-storage createHealthEraseStore, in memory: one step deletes the health tables (live rows and tombstones),
  // their outbox entries (parked ones too) and pull cursors, and keeps consents with their outbox entries.
  const eraseState = { healthEpoch: 0, serverErasePending: false, healthImportSince: null as string | null }
  const later = (a: string | null, b: string | null) => (a === null ? b : b === null ? a : Date.parse(a) >= Date.parse(b) ? a : b)
  const local: HealthEraseLocal = {
    erase: async ({ at, serverErasePending, followedEpoch }) => {
      if (followedEpoch !== undefined) {
        if (eraseState.healthEpoch >= followedEpoch) return
        eraseState.healthEpoch = followedEpoch
      }
      for (const table of phoneHealthTables) {
        const queued = await outbox.pendingIds(table)
        await outbox.discard([...queued].map((id) => ({ table, id })))
        rowsOf(table).clear()
        cursors.delete(table)
        fullPulls.delete(table)
      }
      eraseState.healthImportSince = later(eraseState.healthImportSince, at)
      if (!serverErasePending) return
      eraseState.serverErasePending = true
      requests += 1
      requestId = `${name}-request-${requests}`
      requestedAt = at
    },
    getState: async () => ({ ...eraseState }),
    pendingRequest: async () => (requestId === null ? null : { requestId, knownEpoch: eraseState.healthEpoch, requestedAt, isCarried: false }),
    recordServerState: async ({ healthEpoch, healthImportSince, requestId: answered }) => {
      eraseState.healthEpoch = Math.max(eraseState.healthEpoch, healthEpoch)
      eraseState.healthImportSince = later(eraseState.healthImportSince, healthImportSince)
      if (answered === undefined || answered !== requestId) return
      eraseState.serverErasePending = false
      requestId = null
    },
    // Phones that already belong to the account. A new one is in apps/mobile (healthEraseTakeOver.test.ts, RF-134).
    isTakeOverPending: async () => false,
    takeOverErase: async () => undefined,
  }

  const send = backend.rpcFor(name, () => online)
  const rpc: RpcCaller = async (fn, args) => {
    const answer = await send(fn, args)
    if (fn === 'erase_my_health_data' && losesEraseAnswer) throw new TypeError('Network request failed')
    return answer
  }
  const deps: HealthEraseDeps = {
    local,
    server: createSupabaseAccountServer({
      rpc,
      invoke: async () => {
        throw new Error('not used here')
      },
    }),
    now: () => clock.now,
  }
  const client = createMemorySyncClient({
    transport: createSupabaseTransport(rpc, { healthEpoch: async () => eraseState.healthEpoch }),
    outbox,
    store,
    pullTables,
    retry: { isRetryable: isRetryableSyncError, maxAttempts: 2, sleep: async () => undefined },
  })
  const sync = createHealthEraseAwareSync(client, deps)
  let ids = 0
  const newId = (prefix: string) => {
    ids += 1
    return `${name}-${prefix}-${ids}`
  }

  /** A check-in saved on this phone and queued, as the check-in repository does. */
  const saveCheckIn = async (day: string, mood: number) => {
    const row: Row = { id: newId('checkin'), updatedAt: clock.now.toISOString(), deleted: false, deviceId: name, day, mood }
    rowsOf('checkins').set(row.id, row)
    await outbox.enqueue('checkins', row, 'insert')
    return row.id
  }

  /** An edit of a check-in the server already has. */
  const editCheckIn = async (id: string, mood: number) => {
    const row = { ...(rowsOf('checkins').get(id) as Row), mood, updatedAt: clock.now.toISOString() }
    rowsOf('checkins').set(id, row)
    await outbox.enqueue('checkins', row, 'update')
  }

  /** A consent decision: kept by the erase and pushed even after it (compliance 3.3, E6). */
  const recordConsent = async (granted: boolean, purpose = 'ai_logging') => {
    const row: Row = { id: newId('consent'), updatedAt: clock.now.toISOString(), deleted: false, deviceId: name, purpose, granted }
    rowsOf('consents').set(row.id, row)
    await outbox.enqueue('consents', row, 'insert')
    return row.id
  }

  return {
    name,
    sync: () => sync.sync(),
    deleteHealth: () => deleteHealthData(deps),
    importFloor: () => readHealthImportFloor(deps),
    saveCheckIn,
    editCheckIn,
    recordConsent,
    goOffline: () => (online = false),
    goOnline: () => (online = true),
    /** The server runs the erase, and its answer never arrives. */
    loseEraseAnswer: (loses: boolean) => (losesEraseAnswer = loses),
    eraseState: () => ({ ...eraseState }),
    rows: (table: SyncTable) => [...rowsOf(table).values()],
    queued: async (table: SyncTable) => [...(await outbox.pendingIds(table))],
    outboxSize: () => outbox.size(),
  }
}

type Phone = ReturnType<typeof openPhone>

const syncComplete = async (phone: Phone) => {
  const result = await phone.sync()
  if (result.status !== 'complete') throw new Error(`${phone.name}: sync did not complete (${result.status})`)
  return result
}

const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id).sort()

/** Two phones on one account, both synced: A's and B's check-ins are on the server and on both phones. */
const twoSyncedPhones = async () => {
  const backend = createFakeBackend()
  const clockA = { now: new Date('2026-12-01T08:00:00.000Z') }
  const clockB = { now: new Date('2026-12-01T08:00:00.000Z') }
  const a = openPhone(backend, 'phoneA', clockA)
  const b = openPhone(backend, 'phoneB', clockB)
  const fromA = await a.saveCheckIn('2026-11-29', 4)
  const fromB = await b.saveCheckIn('2026-11-30', 3)
  await syncComplete(a)
  await syncComplete(b)
  await syncComplete(a)
  expect(ids(backend.rows('checkins'))).toEqual([fromA, fromB].sort())
  expect(ids(a.rows('checkins'))).toEqual([fromA, fromB].sort())
  expect(ids(b.rows('checkins'))).toEqual([fromA, fromB].sort())
  return { backend, a, b, clockA, clockB, fromA, fromB }
}

/** The push calls one phone made for one table, refused ones included, with the epoch each carried. */
const pushedBy = (backend: Backend, phone: string, table: string) =>
  backend.calls.filter((call) => call.phone === phone && call.fn === 'sync_push' && call.table === table)

describe('two phones, one account: "Delete my health information" on phone A (F14)', () => {
  it('B has health changes queued: its next push gets health_erased, it erases its copy, takes the epoch and floor, and syncs cleanly', async () => {
    const { backend, a, b, clockB, fromB } = await twoSyncedPhones()

    // B, online, edits before A's erase reaches it but does not sync yet: an edit and a new check-in wait in its outbox.
    await b.editCheckIn(fromB, 1)
    const queuedNew = await b.saveCheckIn('2026-12-01', 2)
    expect((await b.queued('checkins')).sort()).toEqual([fromB, queuedNew].sort())

    expect(await a.deleteHealth()).toMatchObject({ status: 'erased', server: 'erased', healthEpoch: 1 })
    const { erasedAt } = backend.status()
    expect(backend.rows('checkins')).toEqual([])
    expect(a.rows('checkins')).toEqual([])

    // B's clock is 5 minutes slow: the floor must still be the server's erase time, not B's earlier "now".
    clockB.now = new Date(Date.parse(erasedAt ?? '') - 5 * 60_000)
    const pushesBefore = pushedBy(backend, 'phoneB', 'checkins').length
    const result = await b.sync()

    expect(result.status).toBe('complete')
    // The first push carried B's old epoch and was refused; after the follow nothing of B's queue was pushed again.
    const pushes = pushedBy(backend, 'phoneB', 'checkins').slice(pushesBefore)
    expect(pushes).toEqual([{ phone: 'phoneB', fn: 'sync_push', table: 'checkins', epoch: 0, ids: expect.arrayContaining([fromB, queuedNew]) }])
    expect(backend.rows('checkins')).toEqual([])
    // B's copy is gone: A's pulled check-in, B's own one, and the queued edit and insert.
    expect(b.rows('checkins')).toEqual([])
    expect(await b.queued('checkins')).toEqual([])
    expect(await b.outboxSize()).toBe(0)
    expect(b.eraseState()).toEqual({ healthEpoch: 1, serverErasePending: false, healthImportSince: erasedAt })
    expect(await b.importFloor()).toEqual({ canReadHealth: true, healthImportSince: erasedAt })

    // From now on B syncs with epoch 1, and new data flows both ways again.
    const pushesAfterFollow = pushedBy(backend, 'phoneB', 'checkins').length
    clockB.now = new Date('2026-12-01T10:00:00.000Z')
    const newOnB = await b.saveCheckIn('2026-12-01', 5)
    await syncComplete(b)
    expect(pushedBy(backend, 'phoneB', 'checkins').slice(pushesAfterFollow)).toEqual([
      { phone: 'phoneB', fn: 'sync_push', table: 'checkins', epoch: 1, ids: [newOnB] },
    ])
    await syncComplete(a)
    expect(ids(backend.rows('checkins'))).toEqual([newOnB])
    expect(ids(a.rows('checkins'))).toEqual([newOnB])
    expect(backend.rows('checkins').some((row) => row.id === fromB || row.id === queuedNew)).toBe(false)
  })

  it('B has nothing queued: its next pull gets health_erased, it erases the copy it pulled from A, then syncs cleanly', async () => {
    const { backend, a, b } = await twoSyncedPhones()
    expect(await b.outboxSize()).toBe(0)

    await a.deleteHealth()
    const callsBefore = backend.calls.length
    const result = await b.sync()

    expect(result.status).toBe('complete')
    // The pass pulls consents (not health data, no gate), then checkins with epoch 0 is refused; then the status read
    // and a second pass with epoch 1 only.
    expect(backend.calls.slice(callsBefore).map((call) => [call.phone, call.fn, call.table, call.epoch])).toEqual([
      ['phoneB', 'sync_pull', 'consents', 0],
      ['phoneB', 'sync_pull', 'checkins', 0],
      ['phoneB', 'health_erase_status', null, null],
      ['phoneB', 'sync_pull', 'consents', 1],
      ['phoneB', 'sync_pull', 'checkins', 1],
    ])
    // The refused pull wrote nothing: B's copy is gone because of the follow, and the second pass had nothing to bring.
    expect(result).toMatchObject({ status: 'complete', written: 0 })
    expect(b.rows('checkins')).toEqual([])
    expect(b.eraseState()).toMatchObject({ healthEpoch: 1, serverErasePending: false, healthImportSince: backend.status().erasedAt })
    // A second pass is an ordinary one.
    await syncComplete(b)
    expect(b.eraseState().healthEpoch).toBe(1)
  })

  it('B offline during the erase (twice): its queued health changes never reach the server, its consent decision does', async () => {
    const { backend, a, b, clockB, fromA, fromB } = await twoSyncedPhones()

    b.goOffline()
    clockB.now = new Date('2026-12-01T08:30:00.000Z')
    const offlineNew = await b.saveCheckIn('2026-12-01', 2)
    await b.editCheckIn(fromA, 1)
    await b.editCheckIn(fromB, 5)
    const consentWhileOffline = await b.recordConsent(false)
    // A sync attempt while offline fails and keeps everything queued.
    expect((await b.sync()).status).toBe('failed')
    expect(await b.outboxSize()).toBe(4)

    // A deletes, writes a new day, and deletes again, all while B is offline: the server is at epoch 2.
    await a.deleteHealth()
    await a.saveCheckIn('2026-12-01', 4)
    await syncComplete(a)
    await a.deleteHealth()
    const { epoch, erasedAt } = backend.status()
    expect(epoch).toBe(2)
    expect(backend.rows('checkins')).toEqual([])

    b.goOnline()
    clockB.now = new Date('2026-12-01T11:00:00.000Z')
    const pushesBefore = pushedBy(backend, 'phoneB', 'checkins').length
    const result = await b.sync()

    expect(result.status).toBe('complete')
    // One refused push with epoch 0; B jumps straight to epoch 2 (one follow, not two).
    expect(pushedBy(backend, 'phoneB', 'checkins').slice(pushesBefore).map((call) => call.epoch)).toEqual([0])
    expect(b.eraseState()).toEqual({ healthEpoch: 2, serverErasePending: false, healthImportSince: clockB.now.toISOString() })
    expect(Date.parse(b.eraseState().healthImportSince ?? '')).toBeGreaterThanOrEqual(Date.parse(erasedAt ?? ''))
    expect(b.rows('checkins')).toEqual([])
    expect(await b.queued('checkins')).toEqual([])
    const serverIds = ids(backend.rows('checkins'))
    for (const id of [offlineNew, fromA, fromB]) expect(serverIds).not.toContain(id)
    expect(serverIds).toEqual([])

    // The consent withdrawal made offline is not health data: it reached the server, and A gets it.
    expect(ids(backend.rows('consents'))).toEqual([consentWhileOffline])
    await syncComplete(a)
    expect(ids(a.rows('consents'))).toEqual([consentWhileOffline])
    expect(await b.outboxSize()).toBe(0)

    // Both phones keep syncing with epoch 2.
    const later = await b.saveCheckIn('2026-12-02', 3)
    await syncComplete(b)
    await syncComplete(a)
    expect(ids(a.rows('checkins'))).toEqual([later])
    expect(backend.calls.filter((call) => call.fn === 'sync_push' && call.table === 'checkins').at(-1)).toMatchObject({ phone: 'phoneB', epoch: 2, ids: [later] })
  })

  it('a health_erased answer carries the server epoch in the error the client returns before the follow', async () => {
    // The transport-level fact the follow depends on: PT409 maps to healthErased with the detail as the epoch.
    const backend = createFakeBackend()
    const a = openPhone(backend, 'phoneA', { now: new Date('2026-12-01T08:00:00.000Z') })
    await a.deleteHealth()
    const transport = createSupabaseTransport(backend.rpcFor('phoneB', () => true), { healthEpoch: async () => 0 })
    const error = await transport.pull('checkins', null, 10).catch((thrown: unknown) => thrown)
    expect(error).toBeInstanceOf(SyncTransportError)
    expect(error).toMatchObject({ kind: 'healthErased', healthEpoch: 1, retryable: false })
    await expect(transport.pull('consents', null, 10)).resolves.toMatchObject({ records: [] })
  })
})

// RF-129, with Dr. Fatima's ruling (22 Dec 2026): a late erase deletes everything the server holds; a repeat deletes nothing;
// what the asking phone added after the tap stays; the health consent is not touched and does not cancel an erase.
describe('two phones, one account: one request deletes once (RF-129)', () => {
  const eraseCalls = (backend: Backend) => backend.calls.filter(({ fn }) => fn === 'erase_my_health_data').length

  it('a lost answer, then newer data on phone B: the retry deletes nothing on either phone', async () => {
    const { backend, a, b } = await twoSyncedPhones()
    a.loseEraseAnswer(true)
    expect(await a.deleteHealth()).toMatchObject({ server: 'pending' })
    expect(backend.status().epoch).toBe(1)
    const firstErasedAt = backend.status().erasedAt

    await syncComplete(b)
    const newOnB = await b.saveCheckIn('2026-12-01', 5)
    await syncComplete(b)

    a.loseEraseAnswer(false)
    await syncComplete(a)
    expect(eraseCalls(backend)).toBe(2)
    expect(backend.status()).toEqual({ epoch: 1, erasedAt: firstErasedAt })
    expect(a.eraseState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
    await syncComplete(b)
    for (const rows of [backend.rows('checkins'), a.rows('checkins'), b.rows('checkins')]) expect(ids(rows)).toEqual([newOnB])
  })

  it('a lost answer, then phone B erases too: the retry gets its own old epoch, so A still follows B’s erase', async () => {
    const { backend, a, b } = await twoSyncedPhones()
    a.loseEraseAnswer(true)
    await a.deleteHealth()
    await a.saveCheckIn('2026-12-01', 4)
    await syncComplete(b)
    await b.deleteHealth()
    a.loseEraseAnswer(false)
    await syncComplete(a)
    expect(backend.status().epoch).toBe(2)
    expect(a.eraseState()).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    expect(a.rows('checkins')).toEqual([])
    expect(backend.rows('checkins')).toEqual([])
  })

  it('a late erase deletes what phone B added after the tap, and keeps what phone A added', async () => {
    const { backend, a, b } = await twoSyncedPhones()
    a.goOffline()
    expect(await a.deleteHealth()).toMatchObject({ server: 'pending' })
    const newOnA = await a.saveCheckIn('2026-12-02', 4)
    expect((await a.sync()).status).toBe('blocked')
    await b.saveCheckIn('2026-12-01', 5)
    await syncComplete(b)

    a.goOnline()
    await syncComplete(a)
    await syncComplete(b)
    for (const rows of [backend.rows('checkins'), a.rows('checkins'), b.rows('checkins')]) expect(ids(rows)).toEqual([newOnA])
  })

  it('a new health "yes" in between does not cancel the erase, and the erase does not touch the "yes"', async () => {
    const { backend, a, b } = await twoSyncedPhones()
    a.goOffline()
    await a.deleteHealth()
    const yesOnB = await b.recordConsent(true, 'health_processing')
    await b.saveCheckIn('2026-12-01', 5)
    await syncComplete(b)
    const yesOnA = await a.recordConsent(true, 'health_processing')
    a.goOnline()
    await syncComplete(a)
    expect(backend.rows('checkins')).toEqual([])
    expect(ids(backend.rows('consents'))).toEqual([yesOnA, yesOnB].sort())
    expect(backend.rows('consents').every(({ granted }) => granted === true)).toBe(true)
  })

  it('two erases at once on phone A (the button, a pass and a Health read): the server erases once', async () => {
    const { backend, a } = await twoSyncedPhones()
    await Promise.all([a.deleteHealth(), a.sync(), a.importFloor()])
    expect(eraseCalls(backend)).toBe(1)
    expect(backend.status().epoch).toBe(1)
    expect(a.eraseState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
  })
})

// RF-132 (Dr. Fatima, 22 Dec 2026): a request that waited while a later erase ran is done. It deletes nothing on the server,
// and the phone follows the later erase like any other phone. Whenever that can't be shown, the request deletes.
describe('two phones, one account: a request older than another erase (RF-132)', () => {
  const minute = 60_000
  const day = 24 * 60 * minute

  /** A taps delete offline and adds an entry, B deletes and adds one, A adds another: 10 minutes between the steps. */
  const waitingWhileBErases = async ({ clockShift = 0, clockChange = 0 } = {}) => {
    const phones = await twoSyncedPhones()
    const { backend, a, b, clockA, clockB } = phones
    const wait = () => {
      backend.wait(10 * minute)
      for (const clock of [clockA, clockB]) clock.now = new Date(clock.now.getTime() + 10 * minute)
    }
    const shiftA = (ms: number) => (clockA.now = new Date(clockA.now.getTime() + ms))
    shiftA(clockShift)
    a.goOffline()
    await a.deleteHealth()
    const beforeOnA = await a.saveCheckIn('2026-12-02', 4)
    wait()
    expect(await b.deleteHealth()).toMatchObject({ server: 'erased' })
    const newOnB = await b.saveCheckIn('2026-12-03', 5)
    await syncComplete(b)
    wait()
    const afterOnA = await a.saveCheckIn('2026-12-04', 3)
    shiftA(clockChange)
    a.goOnline()
    return { ...phones, wait, beforeOnA, afterOnA, newOnB }
  }
  const eraseCalls = (backend: Backend, phone: string) => backend.calls.filter((call) => call.phone === phone && call.fn === 'erase_my_health_data').length

  it.each([
    ['its clock is right', 0],
    ['its clock is a day ahead', day],
    ['its clock is a day behind', -day],
  ])('B’s newer data stays, and A follows B’s erase with its entries from before and after it: %s', async (_name, clockShift) => {
    const { backend, a, b, newOnB } = await waitingWhileBErases({ clockShift })
    await syncComplete(a)
    await syncComplete(b)
    for (const rows of [backend.rows('checkins'), a.rows('checkins'), b.rows('checkins')]) expect(ids(rows)).toEqual([newOnB])
    expect(a.eraseState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
    // No loop: the request is over, and later entries sync as usual.
    const later = await a.saveCheckIn('2026-12-05', 4)
    await syncComplete(a)
    expect(eraseCalls(backend, 'phoneA')).toBe(1)
    expect(backend.status().epoch).toBe(1)
    expect(ids(backend.rows('checkins'))).toEqual([newOnB, later].sort())
  })

  it('the same when a Health read on A comes first', async () => {
    const { backend, a, newOnB } = await waitingWhileBErases()
    expect(await a.importFloor()).toMatchObject({ canReadHealth: true })
    expect(a.rows('checkins')).toEqual([])
    expect(backend.status().epoch).toBe(1)
    expect(ids(backend.rows('checkins'))).toEqual([newOnB])
  })

  it('the answer to the skipped request is lost: the same answer comes again', async () => {
    const { backend, a, newOnB } = await waitingWhileBErases()
    a.loseEraseAnswer(true)
    expect((await a.sync()).status).toBe('blocked')
    a.loseEraseAnswer(false)
    await syncComplete(a)
    expect(backend.status().epoch).toBe(1)
    expect(ids(a.rows('checkins'))).toEqual([newOnB])
  })

  it('can’t tell, because A’s clock was moved back while it waited: it deletes, and A keeps its entries', async () => {
    const { backend, a, b, beforeOnA, afterOnA } = await waitingWhileBErases({ clockChange: -day })
    await syncComplete(a)
    await syncComplete(b)
    expect(backend.status().epoch).toBe(2)
    for (const rows of [backend.rows('checkins'), a.rows('checkins'), b.rows('checkins')]) expect(ids(rows)).toEqual([beforeOnA, afterOnA].sort())
  })

  it('B’s erase came before the tap and A had not heard of it: A’s request deletes', async () => {
    const { backend, a, b, clockA } = await twoSyncedPhones()
    a.goOffline()
    await b.deleteHealth()
    await b.saveCheckIn('2026-12-03', 5)
    await syncComplete(b)
    backend.wait(10 * minute)
    await a.deleteHealth()
    const newOnA = await a.saveCheckIn('2026-12-04', 3)
    backend.wait(5 * minute)
    clockA.now = new Date(clockA.now.getTime() + 5 * minute)
    a.goOnline()
    await syncComplete(a)
    expect(backend.status().epoch).toBe(2)
    expect(ids(backend.rows('checkins'))).toEqual([newOnA])
    expect(ids(a.rows('checkins'))).toEqual([newOnA])
  })
})
