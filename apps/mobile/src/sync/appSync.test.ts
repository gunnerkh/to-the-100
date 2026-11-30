/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createSyncOutboxRepository, createSyncStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { createAppSync, parkedEventName, type AppSyncDependencies } from './appSync'
import { toCheckInSyncRecord } from './syncAdapters'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-11-30T10:00:00.000Z')
const day = '2026-11-30'

const fakeAuth = (userId: string | null = 'user-1'): AuthService & { setUser: (id: string | null) => void } => {
  let current = userId
  return {
    sendEmailCode: jest.fn(async () => 'sent' as const),
    verifyEmailCode: jest.fn(async () => 'signedIn' as const),
    signInWithProvider: jest.fn(async () => 'unavailable' as const),
    hasProvider: () => false,
    current: async () => ({ userId: current }),
    onChange: () => () => undefined,
    signOut: async () => undefined,
    setUser: (id) => {
      current = id
    },
  }
}

const serverRow = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  day,
  mood: 4,
  mood_tags: null,
  rested: null,
  drinks: null,
  smoke_free: null,
  good_groups: null,
  limit_answer: null,
  limit_groups: null,
  extras: null,
  updated_at: '2026-11-30T10:00:01.000000+00:00',
  deleted: false,
  device_id: 'phone',
  ...overrides,
})

type PushArgs = { p_table: string; p_records: { op: string; record: { id: string } & Record<string, unknown> }[] }

// Accepts every push and answers pulls with the given pages.
const fakeRpc = ({ reject = false, pulls = [] as unknown[] } = {}) => {
  const pushes: PushArgs[] = []
  const pullCursors: unknown[] = []
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      pushes.push(push)
      return reject
        ? { data: { accepted: [], rejected: push.p_records.map(({ record }) => ({ id: record.id, reason: 'invalid' })) }, error: null }
        : { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' })) }, error: null }
    }
    pullCursors.push(args.p_cursor)
    return { data: pulls.shift() ?? { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null }
  })
  return { rpc, pushes, pullCursors }
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})

const open = (overrides: Partial<AppSyncDependencies> = {}) =>
  createAppSync({
    db,
    backend: { auth: fakeAuth(), rpc: fakeRpc().rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })

const saveMood = (sync: Awaited<ReturnType<typeof open>>, mood: number) =>
  sync.checkIns.saveAnswers(day, { mood }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })

describe('createAppSync', () => {
  it('does nothing without a backend in this build', async () => {
    const sync = await open({ backend: null })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toBe('notAllowed')
    expect(await sync.outbox.size()).toBe(1)
  })

  it('does nothing when signed out', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(null), rpc: server.rpc } })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toBe('notAllowed')
    expect(server.rpc).not.toHaveBeenCalled()
  })

  it('sends nothing without health-data consent', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toBe('notAllowed')
    expect(server.rpc).not.toHaveBeenCalled()
  })

  it('pushes the queued check-in in the wire format and pulls only check-ins', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 3)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes).toEqual([
      {
        p_table: 'checkins',
        p_records: [
          {
            op: 'insert',
            record: expect.objectContaining({ id: expect.any(String), day, mood: 3, mood_tags: null, deleted: false, device_id: sync.deviceId }),
          },
        ],
      },
    ])
    expect(server.pushes[0]?.p_records[0]?.record).not.toHaveProperty('sleep_start')
    expect(server.pushes[0]?.p_records[0]?.record).not.toHaveProperty('user_id')
    expect(jest.mocked(server.rpc).mock.calls.filter(([fn]) => fn === 'sync_pull').map(([, args]) => args.p_table)).toEqual(['checkins'])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('tells listeners when sync wrote check-ins', async () => {
    const server = fakeRpc({ pulls: [{ records: [serverRow('11111111-1111-4111-8111-111111111111')], next_cursor: 'c1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onCheckInsChanged(listener)

    await sync.syncNow()

    expect(listener).toHaveBeenCalled()
    expect(await sync.checkIns.loadDay(day)).toMatchObject({ id: '11111111-1111-4111-8111-111111111111', mood: 4 })
  })

  it('pulls everything again when another account signs in on this phone', async () => {
    const auth = fakeAuth('user-1')
    const server = fakeRpc({ pulls: [{ records: [], next_cursor: 'cursor-of-user-1', has_more: false }] })
    const sync = await open({ backend: { auth, rpc: server.rpc } })
    await sync.syncNow()
    await sync.syncNow()
    auth.setUser('user-2')
    await sync.syncNow()

    expect(server.pullCursors).toEqual([null, 'cursor-of-user-1', null])
  })

  it('unparks parked changes once after an app update', async () => {
    const outbox = createSyncOutboxRepository(db)
    await outbox.enqueue('checkins', { id: 'a', updatedAt: now().toISOString(), deleted: false, deviceId: null }, 'update')
    await createSyncStateRepository(db).set('unparkedForVersion', '1.0.0')
    await outbox.park([{ table: 'checkins', id: 'a' }])

    await open({ appVersion: '1.0.0' })
    expect(await outbox.size()).toBe(0)

    await open({ appVersion: '1.1.0' })
    expect(await outbox.size()).toBe(1)
  })

  it('queues the neutral sync_change_parked event only with product-improvement consent', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: fakeRpc({ reject: true }).rpc }, allowsProductEvents: async () => true })
    await saveMood(sync, 3)
    for (let pass = 0; pass < 3; pass += 1) await sync.syncNow()

    const events = (await createSyncOutboxRepository(db).peek(10)).filter((entry) => entry.table === 'events')
    expect(events).toHaveLength(1)
    // Name, time, app version and device only: no table, reason, ids or values.
    expect(Object.keys(events[0]?.record ?? {}).sort()).toEqual(['appVersion', 'deleted', 'deviceId', 'id', 'name', 'occurredAt', 'updatedAt'])
    expect(events[0]?.record).toMatchObject({ name: parkedEventName, appVersion: '1.0.0' })
  })

  it('queues no event without product-improvement consent', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: fakeRpc({ reject: true }).rpc } })
    await saveMood(sync, 3)
    for (let pass = 0; pass < 3; pass += 1) await sync.syncNow()

    expect((await createSyncOutboxRepository(db).pendingIds('events')).size).toBe(0)
    expect((await createSyncOutboxRepository(db).peek(10)).length).toBe(0)
  })
})

describe('toCheckInSyncRecord', () => {
  it('keeps the wire fields and drops anything else', () => {
    expect(
      toCheckInSyncRecord({
        id: 'a',
        updatedAt: 'u',
        deleted: false,
        deviceId: null,
        day,
        mood: 2,
        moodTags: ['work', 7],
        smokeFree: false,
        sleepStart: 'not on the wire',
      } as never),
    ).toEqual({
      id: 'a',
      updatedAt: 'u',
      deleted: false,
      deviceId: null,
      day,
      mood: 2,
      moodTags: ['work'],
      rested: null,
      drinks: null,
      smokeFree: false,
      goodGroups: null,
      limitAnswer: null,
      limitGroups: null,
      extras: null,
    })
  })
})
