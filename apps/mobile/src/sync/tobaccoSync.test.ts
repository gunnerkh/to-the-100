/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createOnboardingRepository, migrations, runMigrations, type SqlDatabase, type TobaccoInput } from '@tothe100/platform-storage'
import { countUnsyncedChanges, type RpcCaller } from '@tothe100/platform-sync'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { emptyTobacco, type TobaccoAnswers } from '../onboardingAnswers'
import { createQuitPlanStore } from '../quitPlanStore'
import { tobaccoAnswersFrom, tobaccoEditFor, type TobaccoEdit } from '../tobaccoEdit'
import { appPullTables, createAppSync, healthEraseSyncTables, localOnlyRecordTables, onAnyTableChanged, quitPlanSyncTables, type AppSyncDependencies } from './appSync'
import { openTestDatabase } from './testDatabase'

// The tobacco row (the quit plan, architecture 6.3) through sync: push, pull, the health-consent gate, tombstones and
// the one-time queue of migration 12.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-03T10:00:00.000Z')
const serverTime = '2026-12-03T10:00:01.000000+00:00'

const fakeAuth = (): AuthService => ({
  sendEmailCode: jest.fn(async () => 'sent' as const),
  verifyEmailCode: jest.fn(async () => 'signedIn' as const),
  signInWithProvider: jest.fn(async () => 'unavailable' as const),
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type PushArgs = { p_table: string; p_records: { op: string; record: { id: string } & Record<string, unknown> }[] }

// Accepts every push; answers the n-th pull of `tobacco` with `tobaccoPages[n]`, every other
// pull with an empty page.
const fakeServer = (tobaccoPages: Record<string, unknown>[][] = []) => {
  const pushes: PushArgs[] = []
  const pulled: string[] = []
  const pages = [...tobaccoPages]
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      pushes.push(push)
      return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: serverTime })) }, error: null }
    }
    pulled.push(String(args.p_table))
    const records = args.p_table === 'tobacco' ? (pages.shift() ?? []) : []
    return { data: { records, next_cursor: records.length > 0 ? `c${pulled.length}` : (args.p_cursor ?? null), has_more: false }, error: null }
  })
  return { rpc, pushes, pulled }
}

const serverTobacco = (overrides: Record<string, unknown> = {}) => ({
  id: '11111111-1111-4111-8111-111111111111',
  status: 'quitting',
  quit_date: '2026-12-04',
  products: ['vape', 'cigarettes'],
  smoking_at_home: false,
  answered_on: '2026-11-20',
  stopped_ago: null,
  updated_at: serverTime,
  deleted: false,
  device_id: 'phone-b',
  ...overrides,
})

const smoker: TobaccoInput = {
  status: 'current',
  quitDate: null,
  products: ['cigarettes', 'heatedTobacco'],
  smokingAtHome: true,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
  await storeSyncedHealthYes(db)
})

// Every sync opened here is stopped after the test, so a pass a test asked for never runs later.
const opened: { stop: () => void }[] = []
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
})

const open = async (overrides: Partial<AppSyncDependencies> = {}) => {
  const sync = await createAppSync({
    db,
    backend: { auth: fakeAuth(), rpc: fakeServer().rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  return sync
}

const quitPlanStoreOf = (sync: Awaited<ReturnType<typeof open>>, onSaved = jest.fn()) =>
  createQuitPlanStore(sync.tobacco, sync.checkIns, {
    now,
    newId,
    deviceId: sync.deviceId,
    onSaved,
    onExternalChange: onAnyTableChanged(sync, quitPlanSyncTables),
  })

describe('tobacco sync (architecture 6.3)', () => {
  it('is pulled, erased with the health tables and no longer counted as local only', () => {
    expect(appPullTables).toContain('tobacco')
    expect(healthEraseSyncTables).toContain('tobacco')
    expect(localOnlyRecordTables).not.toContain('tobacco')
  })

  it('pushes a saved row in the wire format: products as a list, smoking at home as a boolean', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const onSaved = jest.fn()
    await quitPlanStoreOf(sync, onSaved).save(smoker)
    expect(onSaved).toHaveBeenCalledTimes(1)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes).toEqual([
      {
        p_health_epoch: 0,
        p_table: 'tobacco',
        p_records: [
          {
            op: 'insert',
            record: {
              id: expect.any(String),
              updated_at: '2026-12-03T10:00:00.000Z',
              deleted: false,
              device_id: sync.deviceId,
              status: 'current',
              quit_date: null,
              products: ['cigarettes', 'heatedTobacco'],
              smoking_at_home: true,
              answered_on: '2026-11-20',
              stopped_ago: null,
            },
          },
        ],
      },
    ])
    expect(server.pulled).toContain('tobacco')
    expect(await sync.outbox.size()).toBe(0)
    expect(await countUnsyncedChanges({ unsyncedCounts: async () => ({ waiting: 0, parked: 0 }) }, { db, tables: localOnlyRecordTables })).toEqual({
      pending: 0,
      stuck: 0,
    })
  })

  it('pulls a row from another phone into the local shape and tells the quit plan to read it again', async () => {
    const server = fakeServer([[serverTobacco()]])
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    const listener = jest.fn()
    store.onExternalChange?.(listener)

    await sync.syncNow()

    expect(listener).toHaveBeenCalled()
    expect(await store.load()).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      updatedAt: serverTime,
      status: 'quitting',
      quitDate: '2026-12-04',
      products: ['vape', 'cigarettes'],
      smokingAtHome: false,
      answeredOn: '2026-11-20',
      stoppedAgo: null,
    })
    expect(await db.getFirst('SELECT products, smoking_at_home FROM tobacco')).toEqual({ products: '["vape","cigarettes"]', smoking_at_home: 0 })
  })

  it('round-trips the row: what is pushed comes back from a pull unchanged', async () => {
    const first = fakeServer()
    const phoneA = await open({ backend: { auth: fakeAuth(), rpc: first.rpc } })
    await quitPlanStoreOf(phoneA).save({ ...smoker, status: 'quitting', quitDate: '2026-12-04', smokingAtHome: null })
    await phoneA.syncNow()
    const pushed = first.pushes[0]?.p_records[0]?.record

    db = await openTestDatabase()
    const second = fakeServer([[{ ...pushed, updated_at: serverTime }]])
    const phoneB = await open({ backend: { auth: fakeAuth(), rpc: second.rpc } })
    await phoneB.syncNow()
    expect(await quitPlanStoreOf(phoneB).load()).toEqual({
      id: pushed?.id,
      updatedAt: serverTime,
      status: 'quitting',
      quitDate: '2026-12-04',
      products: ['cigarettes', 'heatedTobacco'],
      smokingAtHome: null,
      answeredOn: '2026-11-20',
      stoppedAgo: null,
    })
  })

  it('does not store a row this app cannot hold (an unknown status, a plan without a quit date)', async () => {
    const server = fakeServer([[serverTobacco({ status: 'paused' }), serverTobacco({ id: '22222222-2222-4222-8222-222222222222', quit_date: null })]])
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.syncNow()
    expect(await sync.tobacco.load()).toBeNull()
  })

  it('syncs nothing without the health-data consent: no push, no pull, the row waits', async () => {
    const server = fakeServer([[serverTobacco()]])
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await quitPlanStoreOf(sync).save(smoker)
    await db.run('DELETE FROM consents')

    expect(await sync.syncNow()).toBe('notAllowed')
    // The floors only, which carry nothing of the person.
    expect(jest.mocked(server.rpc).mock.calls.map(([fn]) => fn)).toEqual(['health_consent_floors'])
    expect(await sync.outbox.size()).toBe(1)
  })

  it('with only consent decisions waiting and the consent off, pushes the decisions and leaves the row', async () => {
    const server = fakeServer([[serverTobacco()]])
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await quitPlanStoreOf(sync).save(smoker)
    await createOnboardingRepository(db).recordConsent({ id: 'h1', purpose: 'healthProcessing', version: 'v', granted: false, recordedAt: '2026-12-03T09:00:00.000Z' })

    await sync.syncNow()

    expect(server.pushes.map(({ p_table }) => p_table)).toEqual(['consents'])
    expect(server.pulled).toEqual(['user_settings', 'consents'])
    expect(await sync.tobacco.load()).toMatchObject({ status: 'current' })
    expect(await sync.outbox.size()).toBe(1)
  })

  it('a pulled tombstone empties the row: the plan has no row, and nothing is pushed back', async () => {
    const tombstone = serverTobacco({ status: null, quit_date: null, products: [], smoking_at_home: null, answered_on: null, deleted: true, updated_at: '2026-12-03T11:00:00.000000+00:00' })
    const server = fakeServer([[serverTobacco()], [tombstone]])
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await sync.syncNow()
    expect(await store.load()).toMatchObject({ status: 'quitting' })

    await sync.syncNow()

    expect(await store.load()).toBeNull()
    expect(await db.getFirst('SELECT status, quit_date, products, smoking_at_home, answered_on, deleted FROM tobacco')).toEqual({
      status: null,
      quit_date: null,
      products: '[]',
      smoking_at_home: null,
      answered_on: null,
      deleted: 1,
    })
    expect(server.pushes).toEqual([])
  })
})

// A server holding one user's tobacco row. An insert that meets the live row is applied to it and comes back rekeyed;
// every write gets a later server time; a pull returns the row when it changed since the cursor. `expireCursors` makes
// every tobacco cursor handed out so far too old (decision 4: the phone was away more than 29 days), so a pull from one
// is answered with cursor_expired and no records, as sync_pull does. While `control.young` is set the row is younger
// than the settle window: a tobacco pull leaves it out and answers held_back true (RF-111), as sync_pull does.
const tobaccoServer = (initial: Record<string, unknown> | null = null) => {
  const control = { young: false }
  let version = 0
  const stamp = () => `2026-12-03T10:00:${String((version += 1)).padStart(2, '0')}.000000+00:00`
  let row: Record<string, unknown> | null = initial ? { ...initial, updated_at: stamp() } : null
  let rowVersion = version
  let expiredUpTo = -1
  const expiredPulls: string[] = []
  const tobaccoPushes: PushArgs['p_records'] = []
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      if (push.p_table !== 'tobacco') {
        return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: stamp() })) }, error: null }
      }
      tobaccoPushes.push(...push.p_records)
      const accepted: unknown[] = []
      const rekeyed: unknown[] = []
      for (const { op, record } of push.p_records) {
        if (op === 'insert' && row && row.id !== record.id) {
          row = { ...record, id: row.id, updated_at: stamp() }
          rekeyed.push({ from_id: record.id, record: row })
        } else {
          row = { ...record, updated_at: stamp() }
          accepted.push(row)
        }
        rowVersion = version
      }
      return { data: { accepted, rejected: [], dropped: [], rekeyed }, error: null }
    }
    const from = args.p_cursor === null || args.p_cursor === undefined ? -1 : Number(args.p_cursor)
    if (args.p_table === 'tobacco' && from >= 0 && from <= expiredUpTo) {
      expiredPulls.push(String(args.p_cursor))
      return { data: { records: [], next_cursor: null, has_more: false, cursor_expired: true }, error: null }
    }
    if (args.p_table === 'tobacco' && control.young) {
      return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false, held_back: true }, error: null }
    }
    const records = args.p_table === 'tobacco' && row && rowVersion > from ? [row] : []
    return { data: { records, next_cursor: args.p_table === 'tobacco' ? String(version) : (args.p_cursor ?? null), has_more: false }, error: null }
  })
  const expireCursors = () => {
    expiredUpTo = version
    version += 1
  }
  return { rpc, tobaccoPushes, row: () => row, expireCursors, expiredPulls, control }
}

const copyPendingId = async () =>
  (await db.getFirst<{ value: string | null }>("SELECT value FROM sync_state WHERE key = 'tobacco.copyPending'"))?.value ?? null

// The quit plan's read (useQuitPlanState in hooks/useQuitPlan.ts): no live row and the health consent on, so it copies
// the onboarding answer again.
const readQuitPlan = async (store: ReturnType<typeof quitPlanStoreOf>, answer: TobaccoInput) => {
  if (!(await store.load())) await store.saveOnboardingCopy(answer)
  return store.load()
}

const serverPlan = { ...serverTobacco(), id: '44444444-4444-4444-8444-444444444444', device_id: 'phone-a' }

const preSyncRow = (products: string) =>
  `INSERT INTO tobacco (id, status, quit_date, products, smoking_at_home, answered_on, updated_at, device_id)
   VALUES ('33333333-3333-4333-8333-333333333333', 'quitting', '2026-12-01', '${products}', 1, '2026-11-20', '2026-12-01T08:00:00.000Z', 'phone-b')`

describe('a change in Me (profile 7.2, 7.3; architecture 6.3)', () => {
  // What the page showed when it opened, and what the person chose there.
  const editOf = (row: TobaccoInput, answers: Partial<TobaccoAnswers>): TobaccoEdit => {
    const shown = tobaccoAnswersFrom(row, emptyTobacco, '2026-12-03', null)
    return { row, shown, answers: { ...shown, ...answers }, setupDay: null }
  }
  const save = async (store: ReturnType<typeof quitPlanStoreOf>, edit: TobaccoEdit) => {
    let outcome = ''
    await store.edit((current) => {
      const result = tobaccoEditFor(edit, current, '2026-12-03')
      outcome = result.outcome
      return result.outcome === 'write' ? result.row : null
    })
    return outcome
  }
  const smokerRow = { ...serverPlan, status: 'current', quit_date: null, products: ['cigarettes'] }

  it('a plan started on phone A arrives while the page is open on phone B: the answer there is not saved, and A keeps the plan', async () => {
    const server = tobaccoServer(smokerRow)
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await sync.syncNow()
    const opened = editOf((await store.load())!, { status: 'never', products: [] })
    // Phone A.
    await server.rpc('sync_push', { p_table: 'tobacco', p_records: [{ op: 'update', record: { ...serverPlan, products: ['cigarettes'] } }] })
    await sync.syncNow()

    expect(await save(store, opened)).toBe('changedElsewhere')
    await sync.syncNow()
    expect(server.row()).toMatchObject({ status: 'quitting', quit_date: '2026-12-04', products: ['cigarettes'] })
    expect(server.tobaccoPushes).toHaveLength(1)
  })

  it('a quit date moved on phone A meanwhile stays moved: only the product goes up', async () => {
    const server = tobaccoServer(serverPlan)
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await sync.syncNow()
    const opened = editOf((await store.load())!, { products: ['vape'] })
    await server.rpc('sync_push', { p_table: 'tobacco', p_records: [{ op: 'update', record: { ...serverPlan, quit_date: '2026-12-09', smoking_at_home: true } }] })
    await sync.syncNow()

    expect(await save(store, opened)).toBe('write')
    await sync.syncNow()
    expect(server.row()).toMatchObject({ status: 'quitting', quit_date: '2026-12-09', products: ['vape'], smoking_at_home: true, answered_on: '2026-11-20' })
  })

  it('on an onboarding copy still held for the first pull it is a real answer, and goes up as new (rule 6)', async () => {
    const server = tobaccoServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await store.saveOnboardingCopy(smoker)
    expect(await save(store, editOf(smoker, { status: 'never', products: [] }))).toBe('write')
    expect(await copyPendingId()).toBeNull()
    await sync.syncNow()
    expect(server.tobaccoPushes).toEqual([{ op: 'insert', record: expect.objectContaining({ status: 'never', products: [], answered_on: '2026-12-03' }) }])
  })
})

describe('pull before copying (Hirao, #167 review)', () => {
  it('(a) a server row with an active plan: after the first pull phone B shows the plan, and nothing B sends changes it', async () => {
    const server = tobaccoServer(serverPlan)
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await store.saveOnboardingCopy(smoker)
    expect(await store.load()).toMatchObject({ status: 'current' })

    await sync.syncNow()
    await sync.syncNow()

    expect(await store.load()).toMatchObject({ id: serverPlan.id, status: 'quitting', quitDate: '2026-12-04', products: ['vape', 'cigarettes'] })
    expect(server.tobaccoPushes).toEqual([])
    expect(server.row()).toMatchObject({ id: serverPlan.id, status: 'quitting' })
    expect(await db.getFirst('SELECT count(*) AS n FROM tobacco')).toEqual({ n: 1 })
    expect(await sync.outbox.size()).toBe(0)
  })

  it('(a2) RF-111: the server row is younger than the settle window on B\'s first pull: the copy stays held, then gives way', async () => {
    const server = tobaccoServer(serverPlan)
    server.control.young = true
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await store.saveOnboardingCopy(smoker)
    const copyId = await copyPendingId()

    // The pull comes back complete with nothing, but held_back: the copy is not settled, so nothing is queued or sent.
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['tobacco'] })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['tobacco'] })
    expect(await copyPendingId()).toBe(copyId)
    expect(await sync.outbox.size()).toBe(0)
    expect(server.tobaccoPushes).toEqual([])

    // Past the window the plan comes down and the copy gives way: A's plan is untouched.
    server.control.young = false
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: [] })
    await sync.syncNow()
    expect(await copyPendingId()).toBeNull()
    expect(await store.load()).toMatchObject({ id: serverPlan.id, status: 'quitting', quitDate: '2026-12-04' })
    expect(server.tobaccoPushes).toEqual([])
    expect(server.row()).toMatchObject({ id: serverPlan.id, status: 'quitting', products: ['vape', 'cigarettes'] })
  })

  it('(a3) RF-111 (Hirao, #401): a skipped settle asks for one pass after the settle window, which settles the copy', async () => {
    jest.useFakeTimers()
    try {
      const server = tobaccoServer(serverPlan)
      server.control.young = true
      const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
      const store = quitPlanStoreOf(sync)
      await store.saveOnboardingCopy(smoker)

      // Nothing else asks for a pass (no app start, foreground or save): only the skipped settle does.
      expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['tobacco'] })
      expect(await copyPendingId()).toEqual(expect.any(String))
      expect(jest.getTimerCount()).toBe(1)

      // The row is past the window by the time the pass runs: the plan comes down, the copy gives way, nothing is sent.
      server.control.young = false
      await jest.advanceTimersByTimeAsync(12_000)
      await sync.scheduler.settled()
      expect(await copyPendingId()).toBeNull()
      expect(await store.load()).toMatchObject({ id: serverPlan.id, status: 'quitting' })
      expect(server.tobaccoPushes).toEqual([])
      // Settled, so no further pass is asked for.
      expect(jest.getTimerCount()).toBe(0)
    } finally {
      jest.useRealTimers()
    }
  })

  it('(a4) RF-111: no pass is asked for when the held-back table has no held copy', async () => {
    jest.useFakeTimers()
    try {
      const server = tobaccoServer(serverPlan)
      const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
      // The first pull has finished, so only RF-111 could ask for a pass (an unfinished first pull asks too, RF-113 13).
      expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: [] })
      expect(await sync.hasFinishedFirstPull()).toBe(true)
      server.control.young = true
      expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['tobacco'] })
      expect(jest.getTimerCount()).toBe(0)
    } finally {
      jest.useRealTimers()
    }
  })

  it('(b) no server row: B keeps its copy and sends it after the first pull', async () => {
    const server = tobaccoServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await store.saveOnboardingCopy(smoker)

    await sync.syncNow()
    expect(server.tobaccoPushes).toEqual([])
    await sync.syncNow()

    expect(server.tobaccoPushes).toEqual([{ op: 'insert', record: expect.objectContaining({ status: 'current', products: ['cigarettes', 'heatedTobacco'] }) }])
    expect(await store.load()).toMatchObject({ status: 'current' })
  })

  it('(c) migration 12 marks a row stored before sync; a server row then wins', async () => {
    db = await openTestDatabase(migrations.slice(0, 11))
    await db.run(preSyncRow('["cigarettes"]'))
    await runMigrations(db, migrations)
    const server = tobaccoServer({ ...serverPlan, status: 'current', quit_date: null })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })

    await sync.syncNow()
    await sync.syncNow()

    expect(await sync.tobacco.load()).toMatchObject({ id: serverPlan.id, status: 'current', quitDate: null })
    expect(server.tobaccoPushes).toEqual([])
    expect(server.row()).toMatchObject({ status: 'current' })
  })

  it('(c) migration 12 without a server row: the stored row is sent once', async () => {
    db = await openTestDatabase(migrations.slice(0, 11))
    await db.run(preSyncRow('["vape"]'))
    await runMigrations(db, migrations)
    const server = tobaccoServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })

    await sync.syncNow()
    await sync.syncNow()
    await sync.syncNow()

    expect(server.tobaccoPushes).toEqual([
      {
        op: 'insert',
        record: expect.objectContaining({ id: '33333333-3333-4333-8333-333333333333', status: 'quitting', quit_date: '2026-12-01', products: ['vape'], smoking_at_home: true }),
      },
    ])
  })

  it('(d) a real write before the first pull (quit date set offline) is sent and wins by the normal rule', async () => {
    const server = tobaccoServer({ ...serverPlan, status: 'current', quit_date: null })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = quitPlanStoreOf(sync)
    await store.saveOnboardingCopy(smoker)
    await store.save({ ...smoker, status: 'quitting', quitDate: '2026-12-05' })

    await sync.syncNow()
    await sync.syncNow()

    expect(server.tobaccoPushes).toEqual([{ op: 'insert', record: expect.objectContaining({ status: 'quitting', quit_date: '2026-12-05' }) }])
    expect(server.row()).toMatchObject({ id: serverPlan.id, status: 'quitting', quit_date: '2026-12-05' })
    expect(await store.load()).toMatchObject({ id: serverPlan.id, status: 'quitting', quitDate: '2026-12-05' })
    expect(await db.getFirst('SELECT count(*) AS n FROM tobacco WHERE deleted = 0')).toEqual({ n: 1 })
  })

  it('(e) a held copy meets a full re-pull (cursor expired) and no server row: dropped once, read again, sent once', async () => {
    const server = tobaccoServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    const store = quitPlanStoreOf(sync)
    store.onExternalChange?.(listener)

    // An earlier complete pass left a tobacco cursor; the copy is made after it (say the health consent came later),
    // so it is held until the next complete pull.
    await sync.syncNow()
    expect(await sync.tobacco.load()).toBeNull()
    await store.saveOnboardingCopy(smoker)
    const firstCopy = (await store.load())?.id
    expect(firstCopy).toEqual(expect.any(String))
    expect(await copyPendingId()).toBe(firstCopy)

    // The phone is away long enough for the cursor to expire. The full re-pull returns nothing, the engine tombstones
    // every unseen row without a queued insert (the held copy has none), and the settle step finds no live row.
    server.expireCursors()
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.expiredPulls).toHaveLength(1)
    expect(await store.load()).toBeNull()
    expect(await copyPendingId()).toBeNull()
    expect(await db.getFirst('SELECT count(*) AS n FROM tobacco')).toEqual({ n: 0 })
    expect(await sync.outbox.size()).toBe(0)
    expect(server.tobaccoPushes).toEqual([])
    // The drop tells the quit plan to read again.
    expect(listener).toHaveBeenCalled()

    // That read finds no row and copies the onboarding answer again, held as before.
    const secondCopy = await readQuitPlan(store, smoker)
    expect(secondCopy).toMatchObject({ status: 'current', products: ['cigarettes', 'heatedTobacco'], answeredOn: '2026-11-20' })
    expect(secondCopy?.id).not.toBe(firstCopy)
    expect(await copyPendingId()).toBe(secondCopy?.id)

    // The next complete pull (cursor fine again) finds no server row and queues the copy; the pass after sends it.
    await sync.syncNow()
    expect(server.tobaccoPushes).toEqual([])
    await sync.syncNow()
    await sync.syncNow()

    expect(server.expiredPulls).toHaveLength(1)
    expect(server.tobaccoPushes).toEqual([
      {
        op: 'insert',
        record: expect.objectContaining({
          id: secondCopy?.id,
          deleted: false,
          status: 'current',
          quit_date: null,
          products: ['cigarettes', 'heatedTobacco'],
          smoking_at_home: true,
          answered_on: '2026-11-20',
          stopped_ago: null,
        }),
      },
    ])
    expect(server.row()).toMatchObject({ id: secondCopy?.id, deleted: false, status: 'current', products: ['cigarettes', 'heatedTobacco'], answered_on: '2026-11-20' })
    expect(await store.load()).toMatchObject({ id: secondCopy?.id, status: 'current', quitDate: null, products: ['cigarettes', 'heatedTobacco'], smokingAtHome: true })
    expect(await db.getFirst('SELECT count(*) AS n FROM tobacco WHERE deleted = 0')).toEqual({ n: 1 })
    expect(await copyPendingId()).toBeNull()
    expect(await sync.outbox.size()).toBe(0)
  })
})

