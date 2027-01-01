/**
 * @jest-environment node
 */
import { checkInDayFor } from '@tothe100/core-scoring'
import type { AuthService } from '@tothe100/platform-auth'
import {
  createHealthEraseStore,
  createOnboardingRepository,
  createSyncOutboxRepository,
  createSyncStateRepository,
  createUserSettingsRepository,
  createWeeklyReviewStateRepository,
  readScoreChanges,
  scoreChangesKey,
  healthRevealingEventNames,
  readFirstScoreMark,
  type SqlDatabase,
  readOtherAccountSeen,
  createCheckInRepository,
  storeConsentFloors,
} from '@tothe100/platform-storage'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { countUnsyncedChanges, type RpcCaller } from '@tothe100/platform-sync'
import { createMealLogStore } from '../mealLogStore'
import { createWeeklyReviewStore } from '../weeklyReviewStore'
import {
  appPullTables,
  boundInvoke,
  boundRpc,
  OtherAccountError,
  createAppSync,
  localOnlyRecordTables,
  mealLogSyncTables,
  onAnyTableChanged,
  parkedEventName,
  parkedEvents,
  productEventNames,
  readSyncedProvider,
  weeklyReviewSyncTables,
  type AppSyncDependencies,
} from './appSync'
import { createAiConsentGate } from '../aiConsent'
import { openOnboardingRepository } from '../healthConsent'
import { storeHealthDecision, storeSyncedHealthYes } from '../healthConsentTestHarness'
import { noMealLogSafeguards, noWeeklyReviewSafeguards } from '../noSafeguardsTestHarness'
import { carriedHealthEraseKey } from './carriedHealthErase'
import { wipePendingKey } from './localDataWipe'
import { toCheckInSyncRecord, toConsentSyncRecord, toUserSettingsSyncRecord } from './syncAdapters'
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
    storedUserId: async () => current,
    currentSession: async () => (current ? { userId: current, accessToken: `token-${current}` } : null),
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

const isRow = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
// The rows in the answer to a push.
const acceptedRows = (data: unknown): readonly Record<string, unknown>[] => {
  if (!isRow(data) || !Array.isArray(data.accepted) || !data.accepted.every(isRow)) throw new Error('No accepted rows')
  return data.accepted
}

// Accepts every push and answers pulls with the given pages.
const fakeRpc = ({ reject = false, pulls = [] as unknown[] } = {}) => {
  const pushes: PushArgs[] = []
  const pullCursors: { table: unknown; cursor: unknown }[] = []
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      pushes.push(push)
      return reject
        ? { data: { accepted: [], rejected: push.p_records.map(({ record }) => ({ id: record.id, reason: 'invalid' })) }, error: null }
        : { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' })) }, error: null }
    }
    pullCursors.push({ table: args.p_table, cursor: args.p_cursor })
    return { data: pulls.shift() ?? { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null }
  })
  return { rpc, pushes, pullCursors }
}

// Every pass pulls `user_settings` first (architecture 13.4); fixtures that page later tables start with its empty page.
const noSettingsPage = { records: [], next_cursor: null, has_more: false }

// The profile is pulled right after consents (RF-89); fixtures that page later tables give it an empty page.
const noProfilePage = { records: [], next_cursor: null, has_more: false }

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

  describe('to the background (MOB-008)', () => {
    // Longer than reading the outbox takes; a pass that starts would have called the server by then.
    const goToBackground = async (sync: Awaited<ReturnType<typeof open>>) => {
      sync.request('background')
      await new Promise((resolve) => setTimeout(resolve, 50))
      await sync.scheduler.settled()
    }

    it('sends a change that waits', async () => {
      const server = fakeRpc()
      const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
      await saveMood(sync, 3)
      await goToBackground(sync)
      expect(server.pushes.map(({ p_table }) => p_table)).toContain('checkins')
      expect(await sync.outbox.size()).toBe(0)
      sync.stop()
    })

    it('sends a health deletion that waits, with nothing in the outbox', async () => {
      const server = fakeRpc()
      const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
      await createHealthEraseStore(db, newId).erase({ at: now().toISOString(), serverErasePending: true })
      expect(await sync.outbox.size()).toBe(0)
      await goToBackground(sync)
      expect(jest.mocked(server.rpc).mock.calls.map(([name]) => name)).toContain('erase_my_health_data')
      sync.stop()
    })

    it('asks the server nothing when nothing waits', async () => {
      const server = fakeRpc()
      const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
      await goToBackground(sync)
      expect(server.rpc).not.toHaveBeenCalled()
      sync.stop()
    })

    it.each(['background', 'online'] as const)('%s: asks the server nothing without an account, or after the sign-out stopped sync', async (trigger) => {
      const server = fakeRpc()
      const signedOut = await open({ backend: { auth: fakeAuth(null), rpc: server.rpc }, scheduler: { onlineDelayMs: 0 } })
      await saveMood(signedOut, 3)
      const stopped = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, scheduler: { onlineDelayMs: 0 } })
      stopped.stop()
      for (const sync of [signedOut, stopped]) {
        sync.request(trigger)
        await new Promise((resolve) => setTimeout(resolve, 50))
        await sync.scheduler.settled()
      }
      expect(server.rpc).not.toHaveBeenCalled()
      signedOut.stop()
    })
  })

  // RF-270. The scheduler's own passes are in accountGateServices.test.ts.
  describe('stop during a pass of syncNow', () => {
    // Stops while the server works on the first call of this name; that one is still answered.
    const stopDuring = async (name: Parameters<RpcCaller>[0], { isErasePending = false } = {}) => {
      const server = fakeRpc()
      const holder: { sync?: Awaited<ReturnType<typeof open>> } = {}
      const rpc: RpcCaller = async (fn, args) => {
        if (fn === name) holder.sync?.stop()
        if (fn === 'erase_my_health_data') {
          await server.rpc(fn, args)
          return { data: 1, error: null }
        }
        return server.rpc(fn, args)
      }
      const sync = await open({ backend: { auth: fakeAuth(), rpc } })
      holder.sync = sync
      await storeSyncedHealthYes(db)
      await saveMood(sync, 3)
      await sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: day, value: 81.2, itemAnswers: null }, { updatedAt: now().toISOString(), newId })
      if (isErasePending) await createHealthEraseStore(db, newId).erase({ at: now().toISOString(), serverErasePending: true })
      const result = await sync.syncNow().catch(() => 'blocked' as const)
      return { sync, result, calls: jest.mocked(server.rpc).mock.calls.map(([fn]) => fn) }
    }

    it.each([
      ['the floors are read', 'health_consent_floors', false],
      ['a waiting health deletion is sent', 'erase_my_health_data', true],
      ['a change is sent', 'sync_push', false],
    ] as const)('while %s: no other request leaves', async (_name, call, isErasePending) => {
      const { sync, calls } = await stopDuring(call, { isErasePending })
      expect(calls.at(-1)).toBe(call)
      expect(calls.filter((name) => name === call)).toHaveLength(1)
      expect(await sync.syncNow()).toBe('notAllowed')
    })

    it('what waits still waits, not counted as failed and not parked', async () => {
      const { sync, result } = await stopDuring('sync_push')
      expect(result).toMatchObject({ status: 'failed', pushed: 1, rejected: [], parked: [], error: { kind: 'stopped' } })
      expect((await sync.outbox.peek(10)).map(({ table, rejections, parked }) => ({ table, rejections, parked }))).toEqual([{ table: 'periodic_answers', rejections: 0, parked: false }])
    })

    it('while the session is read for a request: that request does not leave', async () => {
      const server = fakeRpc()
      const auth = fakeAuth()
      const sync = await open({ backend: { auth, rpc: server.rpc } })
      await saveMood(sync, 3)
      await sync.scheduler.settled()
      auth.currentSession = async () => {
        sync.stop()
        return { userId: 'user-1', accessToken: 'token-user-1' }
      }
      await sync.syncNow().catch(() => undefined)
      expect(server.rpc).not.toHaveBeenCalled()
    })
  })

  it('sends nothing without health-data consent', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toBe('notAllowed')
    // Only the floors are read; the call carries nothing of the person.
    expect(jest.mocked(server.rpc).mock.calls).toEqual([['health_consent_floors', {}, expect.any(String)]])
  })

  it('without health-data consent pushes only waiting consent decisions (the withdrawal and its AI cascade) and pulls only the market and decisions', async () => {
    const server = fakeRpc()
    let health = true
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => health })
    const consents = createOnboardingRepository(db)
    await consents.recordConsent({ id: 'h1', purpose: 'healthProcessing', version: 'v', granted: true, recordedAt: '2026-11-30T08:00:00.000Z' })
    await consents.recordConsent({ id: 'a1', purpose: 'aiLogging', version: '1.0-en', granted: true, recordedAt: '2026-11-30T08:01:00.000Z' })
    await sync.syncNow()
    server.pushes.length = 0
    jest.mocked(server.rpc).mockClear()

    await saveMood(sync, 3)
    await consents.withdrawHealthConsent({ version: 'v', recordedAt: '2026-11-30T09:00:00.000Z', newId })
    health = false

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(server.pushes.map(({ p_table, p_records }) => ({ p_table, granted: p_records.map(({ record }) => [record.purpose, record.granted]) }))).toEqual([
      { p_table: 'consents', granted: [['health_processing', false], ['ai_logging', false]] },
    ])
    expect(jest.mocked(server.rpc).mock.calls.filter(([fn]) => fn === 'sync_pull').map(([, args]) => args.p_table)).toEqual(['user_settings', 'consents'])
    // The check-in waits for the consent.
    expect(await sync.outbox.size()).toBe(1)
    // With nothing left to send: a delete on another phone (RF-161), and that phone's country and answers (RF-152).
    jest.mocked(server.rpc).mockClear()
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 0 })
    expect(jest.mocked(server.rpc).mock.calls.map(([fn, args]) => [fn, args.p_table])).toEqual([
      ['health_erase_status', undefined],
      ['sync_pull', 'user_settings'],
      ['sync_pull', 'consents'],
    ])
    expect(await sync.outbox.size()).toBe(1)
  })

  it('RF-127: the consent market is sent while health is off, after a "no" and on its own; nothing else is', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await saveMood(sync, 3)
    await storeHealthDecision(db, { granted: false, market: 'uk' })

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(server.pushes.map(({ p_table }) => p_table)).toEqual(['user_settings', 'consents'])
    expect(server.pushes[0]?.p_records[0]?.record).toMatchObject({ consent_market: 'uk' })
    expect(server.pushes[1]?.p_records[0]?.record).toMatchObject({ consent_version: '0.1-uk', language: 'en', granted: false })

    server.pushes.length = 0
    await createUserSettingsRepository(db, { onRecordChanged: sync.onRecordChanged }).setConsentMarket('jp', { updatedAt: now().toISOString(), newId })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes.map(({ p_table }) => p_table)).toEqual(['user_settings'])
    // The check-in waits for the consent.
    expect(await sync.outbox.size()).toBe(1)
  })

  it('RF-130: a country changed in Me reaches the server while health is paused by it, and while health is off; no answer or health data goes with it', async () => {
    const server = fakeRpc()
    const consents = openOnboardingRepository(db)
    await storeHealthDecision(db)
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: () => consents.hasHealthConsent() })
    await sync.syncNow()
    await saveMood(sync, 3)
    const request = jest.spyOn(sync, 'request')
    const gate = createAiConsentGate({ openConsents: async () => consents, openSync: async () => sync, newId, now, region: 'GB' })
    const pushed = () => server.pushes.map(({ p_table, p_records }) => [p_table, p_records[0]?.record.consent_market])

    server.pushes.length = 0
    expect(await gate.changeCountry({ market: 'jp', isConfirmed: true })).toBe('askAgain')
    expect(request).toHaveBeenCalledWith('recordSaved')
    await sync.syncNow()
    expect(pushed()).toEqual([['user_settings', 'jp']])
    expect(server.pushes[0]?.p_records[0]?.record).toMatchObject({ device_id: sync.deviceId })

    await gate.answerHealth({ granted: false, market: 'jp', language: 'en' })
    await sync.syncNow()
    server.pushes.length = 0
    expect(await gate.changeCountry({ market: 'az', isConfirmed: false })).toBe('saved')
    await sync.syncNow()
    expect(pushed()).toEqual([['user_settings', 'az']])
    // The check-in waits on the phone.
    expect(await sync.outbox.size()).toBe(1)
  })

  it.each<[string, () => Promise<unknown>, number]>([
    ['"no"', () => storeHealthDecision(db, { granted: false, recordedAt: '2026-11-30T08:00:00.000Z' }), 0],
    ['never answered', async () => undefined, 0],
    ['asked again after a new country', async () => (await storeSyncedHealthYes(db), await db.run("UPDATE user_settings SET consent_market = 'jp'")), 0],
    ['update the app first', () => storeHealthDecision(db, { recordedAt: '2026-11-30T08:00:00.000Z' }), 9],
  ])('RF-250: a check-in and a meal log without alcohol stay on this phone (%s), and go after a "yes"', async (_state, prepare, required) => {
    await prepare()
    const server = fakeRpc()
    let requiredMajor = required
    const rpc: RpcCaller = async (fn, args) => (fn === 'health_consent_floors' ? { data: [{ market: 'uk', required_major: requiredMajor }], error: null } : server.rpc(fn, args))
    const sync = await open({ backend: { auth: fakeAuth(), rpc }, hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent() })
    // Reads the floors.
    await sync.syncNow()
    const options = { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId }
    await sync.checkIns.saveAnswers('2026-11-30', { mood: 4, rested: 3, extras: ['sauna'], goodGroups: ['vegetables'] }, options)
    await sync.checkIns.setDoneAt('2026-11-30', now().toISOString(), options)
    await sync.foodDays.addLog('2026-11-30', { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' }, options)
    const sent = () => server.pushes.filter(({ p_table }) => p_table === 'checkins' || p_table === 'food_days').map(({ p_table, p_records }) => [p_table, p_records[0]?.record.day])
    await sync.syncNow()
    expect(sent()).toEqual([])

    // As after an update of the app, whose text is new enough.
    requiredMajor = 0
    await storeConsentFloors(db, { uk: 0 })
    await storeHealthDecision(db, { recordedAt: '2026-11-30T09:30:00.000Z' })
    await sync.syncNow()
    expect(sent().sort()).toEqual([['checkins', '2026-11-30'], ['food_days', '2026-11-30']])
  })

  describe('the server floors (RF-127, C5)', () => {
    const floorServer = () => {
      const control = { floors: [{ market: 'uk', required_major: 0 }], isDown: false, refusesHealth: false, reads: 0 }
      const server = fakeRpc()
      const rpc: RpcCaller = async (fn, args) => {
        if (fn === 'health_consent_floors') {
          control.reads += 1
          if (control.isDown) throw new TypeError('Network request failed')
          return { data: control.floors, error: null }
        }
        if (control.refusesHealth && args.p_table === 'checkins') return { data: null, error: { code: 'PT403', message: 'consent_required' } }
        return server.rpc(fn, args)
      }
      return { rpc, control }
    }
    const openWithRule = async (rpc: RpcCaller) => {
      await storeHealthDecision(db)
      return open({ backend: { auth: fakeAuth(), rpc }, hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(), scheduler: { timers: { setTimeout: () => 0 as never, clearTimeout: () => undefined } } })
    }

    it('are read once per app open and stored; a raised floor turns health off and tells the screens', async () => {
      const { rpc, control } = floorServer()
      const sync = await openWithRule(rpc)
      const listener = jest.fn()
      sync.onHealthConsentChanged(listener)
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      await sync.syncNow()
      expect(control.reads).toBe(1)

      listener.mockClear()
      control.floors = [{ market: 'uk', required_major: 1 }]
      sync.request('foreground')
      // Only the market and decisions sync now: another phone may have answered since.
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      expect(control.reads).toBeGreaterThan(1)
      expect(listener).toHaveBeenCalled()
      expect(await openOnboardingRepository(db).hasHealthConsent()).toBe(false)
    })

    it('offline the last ones stay, and they are read again on the next pass', async () => {
      const { rpc, control } = floorServer()
      control.floors = [{ market: 'uk', required_major: 1 }]
      const sync = await openWithRule(rpc)
      await sync.syncNow()
      control.isDown = true
      sync.request('foreground')
      await sync.syncNow()
      expect(await openOnboardingRepository(db).hasHealthConsent()).toBe(false)
      await sync.scheduler.settled()

      control.isDown = false
      control.reads = 0
      await sync.syncNow()
      await sync.syncNow()
      expect(control.reads).toBe(1)
    })

    it('are read again when the server refuses this phone\'s "yes"', async () => {
      const { rpc, control } = floorServer()
      const sync = await openWithRule(rpc)
      await sync.syncNow()
      control.floors = [{ market: 'uk', required_major: 1 }]
      control.refusesHealth = true
      expect(await sync.syncNow()).toMatchObject({ status: 'failed' })
      expect(await openOnboardingRepository(db).hasHealthConsent()).toBe(false)
    })
  })

  // Hirao's review of RF-127: this phone is B; the answers of phone A are on the server.
  describe('an answer given on another phone (RF-127)', () => {
    const answeredOnA = (granted: boolean, version: string, time: string) => ({
      id: `77777777-7777-4777-8777-7777777777${time.slice(0, 2)}`, purpose: 'health_processing', item: null, consent_version: version, language: 'ja', granted,
      decided_at: `2026-11-30T${time}:00+00:00`, updated_at: `2026-11-30T${time}:01.000000+00:00`, deleted: false, device_id: 'phone-a',
    })
    const marketOnServer = (market: string) => ({
      id: '88888888-8888-4888-8888-888888888888', consent_market: market, updated_at: '2026-11-30T09:30:01.000000+00:00', deleted: false, device_id: 'phone-a',
    })
    // Refuses the health tables while `refuses`; hands each table's rows out once, and says held_back while `isYoung` (for every
    // table, or only for `youngTables`).
    const accountServer = () => {
      const control = { refuses: false, isYoung: false, youngTables: [] as string[], consentsAreCutOff: false, rows: {} as Record<string, unknown[]>, calls: [] as string[] }
      const rpc: RpcCaller = async (fn, args) => {
        if (fn === 'health_consent_floors') return { data: [], error: null }
        if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
        const table = String(args.p_table)
        control.calls.push(`${fn}:${table}`)
        const isOpen = table === 'consents' || table === 'user_settings'
        if (control.refuses && !isOpen) return { data: null, error: { code: 'PT403', message: 'consent_required' } }
        if (fn === 'sync_push') {
          const { p_records: records } = args as unknown as PushArgs
          return { data: { accepted: records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T08:00:01.000000+00:00' })) }, error: null }
        }
        if (control.consentsAreCutOff && table === 'consents') return { data: null, error: { code: '22P02', message: 'cut off' }, status: 400 }
        const waiting = control.rows[table] ?? []
        const isHeldBack = control.isYoung || control.youngTables.includes(table)
        const records = isHeldBack ? [] : waiting
        if (!isHeldBack) delete control.rows[table]
        return { data: { records, next_cursor: records.length > 0 ? `c-${table}-${control.calls.length}` : (args.p_cursor ?? null), has_more: false, held_back: isHeldBack && waiting.length > 0 }, error: null }
      }
      return { rpc, control }
    }
    // Phone B after a complete pass with its "yes" (0.1-uk). Timers never fire; their delays are kept.
    const phoneB = async () => {
      const { rpc, control } = accountServer()
      const delays: number[] = []
      await storeHealthDecision(db, { recordedAt: '2026-11-30T08:00:00.000Z' })
      const isHealthOn = () => openOnboardingRepository(db).hasHealthConsent()
      const sync = await open({
        backend: { auth: fakeAuth(), rpc },
        hasHealthConsent: isHealthOn,
        scheduler: { timers: { setTimeout: (_callback, milliseconds) => delays.push(milliseconds) as never, clearTimeout: () => undefined } },
      })
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      expect(await isHealthOn()).toBe(true)
      control.calls.length = 0
      delays.length = 0
      return { sync, control, delays, isHealthOn }
    }

    it.each([
      ['a "no"', { consents: [answeredOnA(false, '0.1-uk', '09:00')] }],
      ['another country', { user_settings: [marketOnServer('eu')] }],
    ])('A: %s, while a check-in waits here: health goes off in the pass that is refused', async (_name, rows) => {
      const { sync, control, isHealthOn } = await phoneB()
      const listener = jest.fn()
      sync.onHealthConsentChanged(listener)
      Object.assign(control, { rows, refuses: true })
      await saveMood(sync, 3)

      expect(await sync.syncNow()).toMatchObject({ status: 'failed', phase: 'push', table: 'checkins' })

      expect(await isHealthOn()).toBe(false)
      expect(listener).toHaveBeenCalled()
      expect(control.calls).toEqual(['sync_push:checkins', 'sync_pull:user_settings', 'sync_pull:consents'])
      expect(await sync.outbox.size()).toBe(1)
    })

    it('A, seconds after the "no": the pull leaves it out, so one more pass comes after the settle window', async () => {
      const { sync, control, delays, isHealthOn } = await phoneB()
      Object.assign(control, { rows: { consents: [answeredOnA(false, '0.1-uk', '09:00')] }, refuses: true, isYoung: true })
      await saveMood(sync, 3)
      await sync.syncNow()
      expect(await isHealthOn()).toBe(true)
      expect(delays).toContain(12_000)

      control.isYoung = false
      await sync.syncNow()
      expect(await isHealthOn()).toBe(false)
    })

    it('B: the new country arrives, but the "yes" to it is cut off: the next pass gets it, and a full pass follows', async () => {
      const { sync, control, delays, isHealthOn } = await phoneB()
      Object.assign(control, { rows: { user_settings: [marketOnServer('eu')], consents: [answeredOnA(true, '0.1-eu', '09:30')] }, consentsAreCutOff: true })
      expect(await sync.syncNow()).toMatchObject({ status: 'failed', table: 'consents' })
      expect(await isHealthOn()).toBe(false)

      control.consentsAreCutOff = false
      control.calls.length = 0
      delays.length = 0
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      expect(await isHealthOn()).toBe(true)
      expect(await openOnboardingRepository(db).latestConsent('healthProcessing')).toMatchObject({ version: '0.1-eu', language: 'ja' })
      expect(control.calls).toEqual(['sync_pull:user_settings', 'sync_pull:consents'])
      expect(delays).toEqual([2_000])
    })

    it('B, seconds after the "yes": the new country arrives without it, so more passes follow until it is there', async () => {
      const { sync, control, delays, isHealthOn } = await phoneB()
      Object.assign(control, { rows: { user_settings: [marketOnServer('eu')], consents: [answeredOnA(true, '0.1-eu', '09:30')] }, youngTables: ['consents'] })
      // Health goes off with the country, so the phone itself stops the pass at the first health table.
      expect(await sync.syncNow()).toMatchObject({ status: 'failed', phase: 'pull', heldBack: ['consents'] })
      expect(await isHealthOn()).toBe(false)
      expect(control.calls).toEqual(['sync_pull:user_settings', 'sync_pull:consents'])
      // One more pass soon, without health tables (RF-161). When it runs, it asks for the one after the settle window.
      expect(delays).toEqual([2_000])
      expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['consents'] })

      control.youngTables = []
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      expect(await isHealthOn()).toBe(true)
    })

    it('after a "no" on this phone, only the country and the answers are asked for (RF-152)', async () => {
      const { sync, control } = await phoneB()
      await storeHealthDecision(db, { granted: false, recordedAt: '2026-11-30T09:00:00.000Z' })
      await sync.syncNow()
      control.calls.length = 0
      expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
      expect(control.calls).toEqual(['sync_pull:user_settings', 'sync_pull:consents'])
    })
  })

  it('pushes the queued check-in in the wire format and pulls only the tables with a local copy', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 3)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes).toEqual([
      {
        // The phone's health epoch (F15 5.3): 0 before any erase.
        p_health_epoch: 0,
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
    expect(jest.mocked(server.rpc).mock.calls.filter(([fn]) => fn === 'sync_pull').map(([, args]) => args.p_table)).toEqual(appPullTables)
    expect(await sync.outbox.size()).toBe(0)
  })

  it('tells listeners when sync wrote check-ins', async () => {
    const server = fakeRpc({ pulls: [noSettingsPage, { records: [], next_cursor: null, has_more: false }, noProfilePage, { records: [], next_cursor: null, has_more: false }, { records: [serverRow('11111111-1111-4111-8111-111111111111', { done_at: '2026-11-30T09:30:00+00:00' })], next_cursor: 'c1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onCheckInsChanged(listener)

    await sync.syncNow()

    expect(listener).toHaveBeenCalled()
    expect(await sync.checkIns.loadDay(day)).toMatchObject({ id: '11111111-1111-4111-8111-111111111111', mood: 4, doneAt: '2026-11-30T09:30:00+00:00' })
  })

  it('pulls consent decisions as history: a second phone sees the AI decision, nothing is pushed back', async () => {
    const consentRow = (id: string, purpose: string, granted: boolean, decidedAt: string, version: string) => ({
      id, purpose, item: null, consent_version: version, granted, decided_at: decidedAt,
      updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'phone-1',
    })
    const page = {
      records: [
        consentRow('66666666-6666-4666-8666-666666666661', 'health_processing', true, '2026-11-30T08:00:00+00:00', '2026-11-29-eu'),
        consentRow('66666666-6666-4666-8666-666666666662', 'ai_logging', true, '2026-11-30T08:01:00+00:00', '1.0-en'),
        { ...consentRow('66666666-6666-4666-8666-666666666663', 'buddy_sharing', true, '2026-11-30T08:02:00+00:00', '1.0-en'), item: 'score' },
      ],
      next_cursor: 'k1',
      has_more: false,
    }
    const server = fakeRpc({ pulls: [noSettingsPage, page] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('consents', listener)

    await sync.syncNow()

    const consents = createOnboardingRepository(db)
    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: '66666666-6666-4666-8666-666666666662', granted: true, version: '1.0-en', recordedAt: '2026-11-30T08:01:00.000Z' })
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 2 })
    expect(listener).toHaveBeenCalled()
    expect(await sync.outbox.size()).toBe(0)
  })

  it('pushes a consent decision and keeps the local row unchanged when the server copy comes back', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const consents = createOnboardingRepository(db)
    await consents.recordConsent({ id: '77777777-7777-4777-8777-777777777771', purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt: '2026-11-30T09:00:00.000Z' })

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes[0]).toMatchObject({ p_table: 'consents', p_records: [{ op: 'insert', record: { purpose: 'health_processing', decided_at: '2026-11-30T09:00:00.000Z' } }] })
    expect(await consents.latestConsent('healthProcessing')).toMatchObject({ recordedAt: '2026-11-30T09:00:00.000Z', granted: true })
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 1 })
  })

  it('pushes the consent market before the consent decisions, whatever the outbox order (architecture 13.4)', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const consents = createOnboardingRepository(db)
    await consents.recordConsent({ id: '77777777-7777-4777-8777-777777777772', purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt: '2026-11-30T09:00:00.000Z' })
    await createUserSettingsRepository(db).setConsentMarket('eu', { updatedAt: '2026-11-30T09:00:01.000Z', newId, deviceId: sync.deviceId })

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(server.pushes.map((push) => push.p_table)).toEqual(['user_settings', 'consents'])
    expect(server.pushes[0]?.p_records).toEqual([{ op: 'insert', record: expect.objectContaining({ consent_market: 'eu', deleted: false, device_id: sync.deviceId }) }])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('pulls the consent market from another phone, first of all tables, and tells its listeners', async () => {
    const settingsRow = { id: '88888888-8888-4888-8888-888888888881', consent_market: 'jp', updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const server = fakeRpc({ pulls: [{ records: [settingsRow], next_cursor: 's1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('user_settings', listener)

    await sync.syncNow()

    expect(server.pullCursors[0]?.table).toBe('user_settings')
    expect(await createUserSettingsRepository(db).getConsentMarket()).toBe('jp')
    expect(listener).toHaveBeenCalled()
    expect(await sync.outbox.size()).toBe(0)
  })

  it('decision 9: pushes Done with done_at', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.checkIns.setDoneAt(day, '2026-11-30T21:00:00.000Z', { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })

    await sync.syncNow()
    expect(server.pushes[0]?.p_records[0]?.record).toMatchObject({ day, done_at: '2026-11-30T21:00:00.000Z' })
  })

  it('pushes a confirmed meal log as a food day, without grams or the log count', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await storeSyncedHealthYes(db)
    await sync.foodDays.addLog(
      day,
      { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 13.02, source: 'voice' },
      { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId },
    )
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes).toHaveLength(1)
    expect(server.pushes[0]?.p_table).toBe('food_days')
    const record = server.pushes[0]?.p_records[0]?.record
    expect(record).toMatchObject({ day, good_groups: ['vegetables'], limit_groups: [], source: 'voice', device_id: sync.deviceId })
    expect(record).not.toHaveProperty('alcohol_grams')
    expect(record).not.toHaveProperty('log_count')
    expect((await sync.foodDays.loadDay(day))?.alcoholGrams).toBeCloseTo(13.02)
  })

  it('RF-272: a note for past scores ends at a start more than 7 days after it was added, also without the health agreement', async () => {
    const dayAgo = (days: number) => checkInDayFor(new Date(now().getTime() - days * 86_400_000))
    const note = (kind: string, days: number) => ({ kind, day: dayAgo(days), token: kind, addedOn: dayAgo(days) })
    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [scoreChangesKey, JSON.stringify([note('weightDeleted', 8), note('waistDeleted', 7)])])
    await open({ backend: null, hasHealthConsent: async () => false })
    expect((await readScoreChanges(db)).map(({ kind }) => kind)).toEqual(['waistDeleted'])
  })

  it('the weight from the health app: a day deleted on another phone stays deleted, also after this phone sent its number', async () => {
    const server = fakeRpc()
    // The server's trigger: the day was deleted on another phone, so its answer has no number (20270113100000).
    const rpc: RpcCaller = async (fn, args) => {
      const answer = await server.rpc(fn, args)
      if (fn !== 'sync_push' || args.p_table !== 'health_daily') return answer
      return { data: { accepted: acceptedRows(answer.data).map((record) => ({ ...record, weight_kg: null, weight_deleted: true, steps: null })) }, error: null }
    }
    const sync = await open({ backend: { auth: fakeAuth(), rpc } })
    await storeSyncedHealthYes(db)
    const reading = { weights: [{ day, kg: 71.44 }], fromDay: '2026-11-01', toDay: day, isAllowed: true }
    const options = { today: day, arePastDaysSaved: true, updatedAt: now().toISOString(), newId, deviceId: sync.deviceId }
    expect((await sync.healthWeights.settleReading(reading, options)).isChanged).toBe(true)
    await sync.syncNow()
    expect(server.pushes[0]).toMatchObject({ p_table: 'health_daily', p_records: [{ op: 'insert', record: { day, weight_kg: 71.4, weight_deleted: false } }] })
    expect(await sync.healthWeights.load()).toEqual({ weights: [], replacedDays: [], deletedDays: [day] })
    // Nor does this phone keep the number it copied (Dr. Fatima, 27 Dec 2026).
    expect(await db.getAll("SELECT key FROM sync_state WHERE key = 'healthWeight.savedHere'")).toEqual([])
    expect((await sync.healthWeights.settleReading(reading, options)).isChanged).toBe(false)
    expect(await sync.outbox.size()).toBe(0)
  })

  it('stores a pulled food day and tells its listeners', async () => {
    const foodRow = { id: '22222222-2222-4222-8222-222222222222', day, good_groups: ['fruit'], limit_groups: [], source: 'photo', updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const empty = { records: [], next_cursor: null, has_more: false }
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, { records: [foodRow], next_cursor: 'f1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('food_days', listener)
    await sync.syncNow()
    expect(listener).toHaveBeenCalled()
    expect(await sync.foodDays.loadDay(day)).toMatchObject({ id: foodRow.id, goodGroups: ['fruit'], alcoholGrams: 0, logCount: 0 })
  })

  it('pulls the weekly review tables into their local tables', async () => {
    const weeklyRow = { id: '33333333-3333-4333-8333-333333333333', week_start: '2026-11-24', social_days: 3, call_share: 0.5, strength_days: null, sitting_hours: 7.5, tv_hours: null, cigarettes: null, completed_at: '2026-11-30T09:00:00.000Z', updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const weightRow = { id: '44444444-4444-4444-8444-444444444444', answer_type: 'weight', answered_on: '2026-11-29', value: 72.4, item_answers: null, updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const focusRow = { id: '55555555-5555-4555-8555-555555555555', week_start: '2026-12-01', pillar: 'sleep', action: 'sleep.sameBedtime', progress_days: 10, dismissed_pillars: ['activity'], updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const empty = { records: [], next_cursor: null, has_more: false }
    const page = (record: unknown, cursor: string) => ({ records: [record], next_cursor: cursor, has_more: false })
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, empty, empty, empty, empty, page(weeklyRow, 'w1'), page(weightRow, 'p1'), empty, page(focusRow, 'f1')] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('focus', listener)
    expect(sync.pullTables).toEqual(['user_settings', 'consents', 'profile', 'food_days', 'checkins', 'health_number_settings', 'health_numbers', 'weekly_answers', 'periodic_answers', 'tobacco', 'focus', 'focus_days', 'score_snapshots', 'health_daily', 'setup_answers', 'review_days'])

    await sync.syncNow()
    expect(server.pullCursors.map((pull) => pull.table)).toEqual(sync.pullTables)
    expect(await sync.weeklyAnswers.loadWeek('2026-11-24')).toMatchObject({ id: weeklyRow.id, socialDays: 3, callShare: 0.5, sittingHours: 7.5, strengthDays: null, completedAt: weeklyRow.completed_at })
    expect(await sync.periodicAnswers.listAnswers('2026-11-01')).toMatchObject([{ id: weightRow.id, answerType: 'weight', value: 72.4 }])
    expect(await sync.focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([{ id: focusRow.id, pillar: 'sleep', progressDays: 10, dismissedPillars: ['activity'] }])
    expect(listener).toHaveBeenCalled()
    // Pulled records are not pushed back.
    expect(await sync.outbox.size()).toBe(0)
  })

  it('pushes a weekly review save in the wire format, and its delete as a tombstone', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await storeSyncedHealthYes(db)
    const options = { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId }
    await sync.weeklyAnswers.saveAnswers('2026-11-24', { socialDays: 2, callShare: 1 }, options)
    await sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-30', value: 81.2, itemAnswers: null }, options)
    await sync.focus.saveFocus({ weekStart: '2026-12-01', pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: ['sleep'] }, options)

    await sync.syncNow()
    const byTable = Object.fromEntries(server.pushes.map((push) => [push.p_table, push.p_records]))
    expect(byTable.weekly_answers).toEqual([
      { op: 'insert', record: expect.objectContaining({ week_start: '2026-11-24', social_days: 2, call_share: 1, deleted: false }) },
    ])
    // Only what was answered (RF-321).
    expect(byTable.weekly_answers?.[0]?.record).not.toHaveProperty('strength_days')
    expect(byTable.periodic_answers).toEqual([
      { op: 'insert', record: expect.objectContaining({ answer_type: 'weight', answered_on: '2026-11-30', value: 81.2, item_answers: null }) },
    ])
    expect(byTable.focus).toEqual([
      { op: 'insert', record: expect.objectContaining({ week_start: '2026-12-01', pillar: 'activity', dismissed_pillars: ['sleep'] }) },
    ])
    // RF-23 section 6: progress_days is no longer sent (the server is dropping the column).
    expect(byTable.focus?.[0]?.record).not.toHaveProperty('progress_days')
    // Never user_id: the server sets it.
    expect(server.pushes.every((push) => push.p_records.every(({ record }) => !('user_id' in record)))).toBe(true)
    expect(await sync.outbox.size()).toBe(0)

    await sync.focus.deleteFocus('2026-12-01', { updatedAt: now().toISOString(), deviceId: sync.deviceId })
    await sync.syncNow()
    expect(server.pushes.at(-1)).toMatchObject({ p_table: 'focus', p_records: [{ op: 'update', record: { deleted: true, week_start: '2026-12-01' } }] })
  })

  it('pushes a counted focus day and its Undo, and stores a pulled one (architecture 5.3.6)', async () => {
    const pulledDay = { id: '66666666-6666-4666-8666-666666666666', week_start: '2026-12-01', day: '2026-12-02', action: 'sleep.sameBedtime', source: 'tap', marked_on: '2026-12-02', updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const empty = { records: [], next_cursor: null, has_more: false }
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, empty, empty, empty, empty, empty, empty, empty, empty, { records: [pulledDay], next_cursor: 'd1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('focus_days', listener)
    await storeSyncedHealthYes(db)
    const options = { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId }
    const [stored] = await sync.focusDays.insertFocusDays([{ weekStart: '2026-12-01', day: '2026-12-01', action: 'sleep.sameBedtime', source: 'tap', markedOn: '2026-12-01' }], options)

    await sync.syncNow()
    expect(listener).toHaveBeenCalled()
    expect((await sync.focusDays.listFocusDays('2026-12-01')).map((row) => row.day)).toEqual(['2026-12-01', '2026-12-02'])
    expect(server.pushes.find((push) => push.p_table === 'focus_days')?.p_records).toEqual([
      { op: 'insert', record: expect.objectContaining({ week_start: '2026-12-01', day: '2026-12-01', action: 'sleep.sameBedtime', source: 'tap', marked_on: '2026-12-01' }) },
    ])

    await sync.focusDays.tombstoneFocusDays([stored?.id ?? ''], { updatedAt: now().toISOString(), deviceId: sync.deviceId })
    await sync.syncNow()
    expect(server.pushes.at(-1)).toMatchObject({ p_table: 'focus_days', p_records: [{ op: 'update', record: { deleted: true } }] })
  })

  it('pushes a saved daily score and stores a pulled one, one live row per day (RF-23)', async () => {
    const pulledDay = { id: '77777777-7777-4777-8777-777777777777', day: '2026-12-14', score: 58, measured_count: 6, config_version: 'v1', pillar_fractions: { sleep: 0.5, smokeFree: 1 }, updated_at: '2026-11-30T10:00:01.000000+00:00', deleted: false, device_id: 'other' }
    const empty = { records: [], next_cursor: null, has_more: false }
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, empty, empty, empty, empty, empty, empty, empty, empty, empty, { records: [pulledDay], next_cursor: 's1', has_more: false }] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    sync.onTableChanged('score_snapshots', listener)
    const options = { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId }
    await storeSyncedHealthYes(db)
    await sync.scoreSnapshots.saveScoreSnapshot('2026-12-15', { score: 64, measuredCount: 7, configVersion: 'v1', pillarFractions: { sleep: 0.75, healthNumbers: 0.5 } }, options)

    await sync.syncNow()
    expect(listener).toHaveBeenCalled()
    expect(server.pushes.find((push) => push.p_table === 'score_snapshots')?.p_records).toEqual([
      { op: 'insert', record: expect.objectContaining({ day: '2026-12-15', score: 64, measured_count: 7, config_version: 'v1', pillar_fractions: { healthNumbers: 0.5, sleep: 0.75 } }) },
    ])
    expect((await sync.scoreSnapshots.listScoreSnapshots('2026-12-01', '2026-12-31')).map(({ day, score }) => ({ day, score }))).toEqual([
      { day: '2026-12-14', score: 58 },
      { day: '2026-12-15', score: 64 },
    ])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('RF-113 2: the first full pull is finished only after a complete pass with nothing held back, per account', async () => {
    expect(await (await open({ backend: null })).hasFinishedFirstPull()).toBe(true)
    expect(await (await open({ backend: { auth: fakeAuth(null), rpc: fakeRpc().rpc } })).hasFinishedFirstPull()).toBe(true)

    // Signed in: held until a pass pulls everything. A pull that held a young row back (RF-111) does not count.
    const heldBack = jest.fn(async (fn: string, args: Record<string, unknown>) =>
      fn === 'sync_push'
        ? { data: { accepted: [] }, error: null }
        : fn === 'health_erase_status'
          ? { data: [{ epoch: 0, erased_at: null }], error: null }
        : { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false, held_back: args.p_table === 'score_snapshots' }, error: null },
    ) as unknown as RpcCaller
    const auth = fakeAuth('user-1')
    const sync = await open({ backend: { auth, rpc: heldBack } })
    const heldListener = jest.fn()
    sync.onFirstPullFinished(heldListener)
    expect(await sync.hasFinishedFirstPull()).toBe(false)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['score_snapshots'] })
    expect(await sync.hasFinishedFirstPull()).toBe(false)
    expect(heldListener).not.toHaveBeenCalled()

    // Home's baseline start is read again when the first pull ends (RF-113 14), once.
    const later = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    // A listener that throws neither fails the pass nor stops the next one.
    later.onFirstPullFinished(() => {
      throw new Error('listener')
    })
    const finished = jest.fn()
    later.onFirstPullFinished(finished)
    expect(await later.syncNow()).toMatchObject({ status: 'complete', heldBack: [] })
    expect(await later.hasFinishedFirstPull()).toBe(true)
    expect(finished).toHaveBeenCalledTimes(1)
    await later.syncNow()
    expect(finished).toHaveBeenCalledTimes(1)

    // Another account signed in on user-1's database has pulled nothing here.
    auth.setUser('user-2')
    expect(await later.hasFinishedFirstPull()).toBe(false)
    // Signed out, the bound owner's flag still counts.
    auth.setUser(null)
    expect(await later.hasFinishedFirstPull()).toBe(true)
    // The held-back pass asked for settleHeld (RF-113 13): stop both, so no timer outlives the test.
    ;[sync, later].forEach((each) => each.scheduler.stop())
  })

  it('RF-264: a table the server doesn’t know: the other answers still go up, but the first download is not finished', async () => {
    const server = fakeRpc()
    const olderServer: RpcCaller = (fn, args) =>
      args.p_table === 'review_days' ? Promise.resolve({ data: null, error: { code: '22023', message: 'not synced' }, status: 400 }) : server.rpc(fn, args)
    const sync = await open({ backend: { auth: fakeAuth('user-1'), rpc: olderServer } })
    await sync.reviewDays.change({ fromDay: day, day: 'mon' }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })
    const waiting = await sync.outbox.peek(10)
    await saveMood(sync, 3)

    expect(await sync.syncNow()).toMatchObject({ status: 'failed', phase: 'push', table: 'review_days' })
    expect(server.pushes.map(({ p_table }) => p_table)).toEqual(['checkins'])
    expect(server.pullCursors.map(({ table }) => table)).toEqual(appPullTables.filter((table) => table !== 'review_days'))
    // Untouched: not counted, not parked.
    expect(await sync.outbox.peek(10)).toEqual(waiting)
    expect(await sync.hasFinishedFirstPull()).toBe(false)
    sync.stop()
  })

  it('RF-113 13: a first pull that held rows back asks for one more pass after the settle window; a later held pass does not', async () => {
    const heldBack = jest.fn(async (fn: string, args: Record<string, unknown>) =>
      fn === 'sync_push'
        ? { data: { accepted: [] }, error: null }
        : fn === 'health_erase_status'
          ? { data: [{ epoch: 0, erased_at: null }], error: null }
        : { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false, held_back: args.p_table === 'score_snapshots' }, error: null },
    ) as unknown as RpcCaller
    const auth = fakeAuth('user-1')

    // A fresh install whose passes hold back its own recent pushes: the first pull is not finished, so settleHeld.
    const fresh = await open({ backend: { auth, rpc: heldBack } })
    const freshRequest = jest.spyOn(fresh.scheduler, 'request')
    expect(await fresh.syncNow()).toMatchObject({ status: 'complete', heldBack: ['score_snapshots'] })
    expect(freshRequest).toHaveBeenCalledWith('settleHeld')

    // Once the first pull has finished, a pass that holds rows back asks for nothing more.
    const full = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    expect(await full.syncNow()).toMatchObject({ status: 'complete', heldBack: [] })
    const done = await open({ backend: { auth, rpc: heldBack } })
    const doneRequest = jest.spyOn(done.scheduler, 'request')
    expect(await done.syncNow()).toMatchObject({ status: 'complete', heldBack: ['score_snapshots'] })
    expect(await done.hasFinishedFirstPull()).toBe(true)
    expect(doneRequest).not.toHaveBeenCalledWith('settleHeld')
    ;[fresh, full, done].forEach((sync) => sync.scheduler.stop())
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

  it('queues it on the plain database: a sign-in waits for the pass, so the pass must not wait for the gate (RF-126)', async () => {
    const closed = async (): Promise<never> => Promise.reject(new Error('behind the gate'))
    const sync = await open({
      backend: { auth: fakeAuth(), rpc: fakeRpc({ reject: true }).rpc },
      allowsProductEvents: async () => true,
      personalDb: { ...db, execute: closed, run: closed, getAll: closed, getFirst: closed, transaction: closed },
    })
    await createCheckInRepository(db).saveAnswers(day, { mood: 3 }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })
    for (let pass = 0; pass < 3; pass += 1) await sync.syncNow()
    expect((await createSyncOutboxRepository(db).peek(10)).filter((entry) => entry.table === 'events')).toHaveLength(1)
  })

  it('RF-18 (Dr. Fatima 2026-12-06): sync_change_parked carries no table name, reason, id or health detail', () => {
    const parked = [
      { table: 'checkins', id: 'rec-checkin-1', reason: 'invalid' },
      { table: 'tobacco', id: 'rec-tobacco-1', reason: 'unanswered' },
      { table: 'food_days', id: 'rec-food-1', reason: 'conflict' },
      { table: 'weekly_answers', id: 'rec-weekly-1', reason: 'forbidden' },
    ] as const
    const ids = ['ev-1', 'ev-2', 'ev-3', 'ev-4']
    const events = parkedEvents(parked, {
      newId: () => ids.shift() ?? 'ev-x',
      now: () => new Date('2026-12-06T10:00:00Z'),
      appVersion: '1.2.3',
      deviceId: 'device-1',
    })

    expect(events).toHaveLength(parked.length)
    for (const event of events) {
      expect(event).toStrictEqual({
        id: expect.stringMatching(/^ev-/),
        updatedAt: '2026-12-06T10:00:00.000Z',
        deleted: false,
        deviceId: 'device-1',
        name: 'sync_change_parked',
        occurredAt: '2026-12-06T10:00:00.000Z',
        appVersion: '1.2.3',
      })
    }
    const wire = JSON.stringify(events)
    for (const { table, id, reason } of parked) {
      expect(wire).not.toContain(table)
      expect(wire).not.toContain(id)
      expect(wire).not.toContain(`"${reason}"`)
    }
  })

  it('queues no event without product-improvement consent', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: fakeRpc({ reject: true }).rpc } })
    await saveMood(sync, 3)
    for (let pass = 0; pass < 3; pass += 1) await sync.syncNow()

    expect((await createSyncOutboxRepository(db).pendingIds('events')).size).toBe(0)
    expect((await createSyncOutboxRepository(db).peek(10)).length).toBe(0)
  })
})

describe('product events (RF-22)', () => {
  // recordEvent asks the scheduler for a pass; stop each sync so no timer outlives the test.
  const opened: Awaited<ReturnType<typeof open>>[] = []
  // Bound to the signed-in account first (fakeAuth's user-1), as after the first sync: events need an account.
  const openTracked = async (overrides: Partial<AppSyncDependencies> = {}, { bound = true } = {}) => {
    const sync = await open(overrides)
    opened.push(sync)
    if (bound) await sync.accountBinding()
    return sync
  }
  afterEach(() => {
    opened.splice(0).forEach((sync) => sync.stop())
  })
  const queuedEvents = async () => (await createSyncOutboxRepository(db).peek(50)).filter((entry) => entry.table === 'events')

  it('queues a named event with the consent: name, time, app version and device only', async () => {
    const sync = await openTracked({ allowsProductEvents: async () => true })
    await sync.recordEvent('checkin_completed')

    const events = await queuedEvents()
    expect(events).toHaveLength(1)
    expect(Object.keys(events[0]?.record ?? {}).sort()).toEqual(['appVersion', 'deleted', 'deviceId', 'id', 'name', 'occurredAt', 'updatedAt'])
    expect(events[0]?.record).toMatchObject({ name: 'checkin_completed', occurredAt: now().toISOString(), deviceId: sync.deviceId })
  })

  it('queues nothing without the product-improvement consent', async () => {
    const sync = await openTracked()
    for (const name of productEventNames) await sync.recordEvent(name)
    expect(await queuedEvents()).toEqual([])
  })

  it('queues nothing before the database belongs to an account; first_score_seen is not marked as sent then', async () => {
    const signedOut = await openTracked({ backend: { auth: fakeAuth(null), rpc: fakeRpc().rpc }, allowsProductEvents: async () => true }, { bound: false })
    await signedOut.recordEvent('first_score_seen')
    await signedOut.recordEvent('checkin_completed')
    expect(await queuedEvents()).toEqual([])

    // Signed in and bound later: the screen-8 reveal before sign-in did not use up the once-per-install event.
    const signedIn = await openTracked({ allowsProductEvents: async () => true })
    await signedIn.recordEvent('first_score_seen')
    expect((await queuedEvents()).map((entry) => entry.record.name)).toEqual(['first_score_seen'])
  })

  it('a bound account signed out still queues (the events go with the owner\'s next session)', async () => {
    const auth = fakeAuth()
    const sync = await openTracked({ backend: { auth, rpc: fakeRpc().rpc }, allowsProductEvents: async () => true })
    auth.setUser(null)
    await sync.recordEvent('focus_day_counted')
    expect(await queuedEvents()).toHaveLength(1)
  })

  it('a health-revealing event needs the health-data consent too: product consent on, health off queues nothing', async () => {
    const sync = await openTracked({ allowsProductEvents: async () => true, hasHealthConsent: async () => false })
    for (const name of productEventNames) await sync.recordEvent(name)
    expect(await queuedEvents()).toEqual([])
    // The once-per-install mark is not used up by a refused first_score_seen.
    expect(await createSyncStateRepository(db).get('event.sent.first_score_seen')).toBeNull()
  })

  it('sends first_score_seen at most once per install; the others every time', async () => {
    const sync = await openTracked({ allowsProductEvents: async () => true })
    await sync.recordEvent('first_score_seen')
    await sync.recordEvent('first_score_seen')
    await sync.recordEvent('focus_day_counted')
    await sync.recordEvent('focus_day_counted')
    expect((await queuedEvents()).map((entry) => entry.record.name)).toEqual(['first_score_seen', 'focus_day_counted', 'focus_day_counted'])
  })

  it('never throws: a failed consent read loses the event, not the save', async () => {
    const sync = await openTracked({
      allowsProductEvents: async () => {
        throw new Error('database closed')
      },
    })
    await expect(sync.recordEvent('weekly_review_completed')).resolves.toBeUndefined()
  })

  it("Hirao's condition: an events push carries the phone's health epoch", async () => {
    const server = fakeRpc()
    const sync = await openTracked({ backend: { auth: fakeAuth(), rpc: server.rpc }, allowsProductEvents: async () => true })
    await sync.recordEvent('checkin_completed')
    await sync.syncNow()
    const eventPush = server.pushes.find((push) => push.p_table === 'events') as (PushArgs & { p_health_epoch?: number }) | undefined
    expect(eventPush?.p_health_epoch).toBe(0)
    expect(eventPush?.p_records[0]?.record).toMatchObject({ name: 'checkin_completed' })
  })

  it('the names match the server allow-list and platform-storage, and all five are dropped by the health erase', () => {
    const migration = readFileSync(
      join(__dirname, '../../../backend/supabase/migrations/20261220100000_events_allow_list.sql'),
      'utf8',
    )
    const seeded = [...migration.matchAll(/\('([a-z_]+)', (true|false), '/g)].map(([, name, reveals]) => ({ name, reveals }))
    for (const name of productEventNames) expect(seeded).toContainEqual({ name, reveals: 'true' })
    expect([...healthRevealingEventNames].sort()).toEqual([...productEventNames].sort())
  })

  // RF-100 (docs/product/stories/first-score-seen.md FS1, Dr. Fatima's ruling of 14 Dec 2026): screen 8 shows the first
  // score before sign-in. Only a local mark with the check-in day is kept; the first pass with an account sends the
  // event once, with both consents; a "no", an erase or 7 days drop the mark. Tests (a) to (f) of the story.
  describe('the first score seen before sign-in (RF-100)', () => {
    const later = (days: number) => new Date(now().getTime() + days * 86_400_000)

    // Signed out at first (screen 8 comes before sign-in on screen 9); `signIn` makes user-1 the session.
    const openSignedOut = async (overrides: Partial<AppSyncDependencies> = {}) => {
      const auth = fakeAuth(null)
      const server = fakeRpc()
      const sync = await openTracked({ backend: { auth, rpc: server.rpc }, ...overrides }, { bound: false })
      return { sync, server, signIn: () => auth.setUser('user-1') }
    }

    const pushedEvents = (pushes: PushArgs[]) =>
      pushes.filter((push) => push.p_table === 'events').flatMap((push) => push.p_records.map(({ record }) => record))

    it('(a) reveal before sign-in, then bind with both consents: exactly one first_score_seen, timed when queued', async () => {
      let clock = now()
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => true, now: () => clock })
      await sync.recordEvent('first_score_seen')
      expect(await queuedEvents()).toEqual([])
      // The check-in day only: no score, level, answer or time of day.
      expect(await readFirstScoreMark(db)).toBe(checkInDayFor(now()))

      clock = later(2)
      signIn()
      // The first pass queues and pushes the event. The second must push nothing more: the mark is gone and the
      // once-per-install mark is set, so a later pass never sends a second first_score_seen.
      await sync.syncNow()
      await sync.syncNow()
      const events = pushedEvents(server.pushes)
      expect(events.map((event) => event.name)).toEqual(['first_score_seen'])
      // A name and a time only (`eventRecord`), timed when it was queued, not at the reveal.
      expect(Object.keys(events[0] ?? {}).sort()).toEqual(['app_version', 'deleted', 'device_id', 'id', 'name', 'occurred_at', 'updated_at'])
      expect(events[0]).toMatchObject({ occurred_at: clock.toISOString() })
      expect(await readFirstScoreMark(db)).toBeNull()
      expect(await createSyncStateRepository(db).get('event.sent.first_score_seen')).toBe(clock.toISOString())
    })

    it('(b) bind with product improvement off: nothing queued, the mark kept; then a "no": the mark is gone', async () => {
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => false })
      await sync.recordEvent('first_score_seen')
      signIn()
      await sync.syncNow()
      expect(pushedEvents(server.pushes)).toEqual([])
      expect(await queuedEvents()).toEqual([])
      expect(await readFirstScoreMark(db)).toBe(checkInDayFor(now()))

      await createOnboardingRepository(db).recordConsent({ id: 'pi-no', purpose: 'productImprovement', version: 'v', granted: false, recordedAt: now().toISOString() })
      expect(await readFirstScoreMark(db)).toBeNull()
    })

    it('a bind with the health-data consent off keeps the mark and queues nothing', async () => {
      const { sync, signIn } = await openSignedOut({ allowsProductEvents: async () => true, hasHealthConsent: async () => false })
      await sync.recordEvent('first_score_seen')
      signIn()
      await sync.syncNow()
      expect(await queuedEvents()).toEqual([])
      expect(await readFirstScoreMark(db)).toBe(checkInDayFor(now()))
    })

    it('(c) "Delete my health information" before the bind removes the mark; nothing is queued after the bind', async () => {
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => true })
      await sync.recordEvent('first_score_seen')
      expect(await readFirstScoreMark(db)).not.toBeNull()
      await sync.deleteHealthData()
      expect(await readFirstScoreMark(db)).toBeNull()

      signIn()
      await sync.syncNow()
      expect(pushedEvents(server.pushes)).toEqual([])
      expect(await queuedEvents()).toEqual([])
    })

    it('(d) a mark 8 days old at the bind is dropped, never sent', async () => {
      let clock = now()
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => true, now: () => clock })
      await sync.recordEvent('first_score_seen')
      expect(await readFirstScoreMark(db)).not.toBeNull()
      clock = later(8)
      signIn()
      await sync.syncNow()
      expect(pushedEvents(server.pushes)).toEqual([])
      expect(await readFirstScoreMark(db)).toBeNull()
    })

    it('(d) a mark 7 days old at the bind is still sent', async () => {
      let clock = now()
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => true, now: () => clock })
      await sync.recordEvent('first_score_seen')
      clock = later(7)
      signIn()
      await sync.syncNow()
      expect(pushedEvents(server.pushes).map((event) => event.name)).toEqual(['first_score_seen'])
    })

    it('(e) two reveals before sign-in: one event; the mark keeps the first day', async () => {
      let clock = now()
      const { sync, server, signIn } = await openSignedOut({ allowsProductEvents: async () => true, now: () => clock })
      await sync.recordEvent('first_score_seen')
      clock = later(1)
      await sync.recordEvent('first_score_seen')
      expect(await readFirstScoreMark(db)).toBe(checkInDayFor(now()))
      signIn()
      await sync.syncNow()
      // A reveal after the bind does not send a second one either.
      await sync.recordEvent('first_score_seen')
      await sync.syncNow()
      expect(pushedEvents(server.pushes).map((event) => event.name)).toEqual(['first_score_seen'])
    })

    it('(f) 8 days old and no account ever: the mark is gone after the app starts', async () => {
      const first = await openTracked({ backend: { auth: fakeAuth(null), rpc: fakeRpc().rpc }, allowsProductEvents: async () => true }, { bound: false })
      await first.recordEvent('first_score_seen')
      expect(await readFirstScoreMark(db)).not.toBeNull()
      first.stop()

      await openTracked({ backend: { auth: fakeAuth(null), rpc: fakeRpc().rpc }, now: () => later(8) }, { bound: false })
      expect(await readFirstScoreMark(db)).toBeNull()
    })

    it('the phone-only build (no backend) drops an old mark too, on a pass request', async () => {
      let clock = now()
      const sync = await openTracked({ backend: null, allowsProductEvents: async () => true, now: () => clock }, { bound: false })
      await sync.recordEvent('first_score_seen')
      expect(await readFirstScoreMark(db)).not.toBeNull()
      clock = later(8)
      expect(await sync.syncNow()).toBe('notAllowed')
      expect(await readFirstScoreMark(db)).toBeNull()
    })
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
        steps: 'not on the wire',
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
      drinksFromLog: null,
      smokeFree: false,
      goodGroups: null,
      limitAnswer: null,
      limitGroups: null,
      extras: null,
      doneAt: null,
    })
  })

  it('RF-210 part S: keeps both sleep times, also null; leaves them out when the server names only one or none', () => {
    const record = { id: 'a', updatedAt: 'u', deleted: false, deviceId: null, day }
    const night = { sleepStart: '2026-11-29T22:00:00+00:00', sleepEnd: '2026-11-30T06:00:00+00:00' }
    expect(toCheckInSyncRecord({ ...record, ...night } as never)).toMatchObject(night)
    expect(toCheckInSyncRecord({ ...record, sleepStart: null, sleepEnd: null } as never)).toMatchObject({ sleepStart: null, sleepEnd: null })
    for (const fields of [{}, { sleepStart: night.sleepStart }]) expect(toCheckInSyncRecord({ ...record, ...fields } as never)).not.toHaveProperty('sleepStart')
  })

  it('decision 9: keeps doneAt', () => {
    expect(toCheckInSyncRecord({ id: 'a', updatedAt: 'u', deleted: false, deviceId: null, day, doneAt: '2026-11-30T21:00:00+00:00' } as never)).toMatchObject({
      doneAt: '2026-11-30T21:00:00+00:00',
    })
  })
})

describe('toConsentSyncRecord', () => {
  it('keeps the decision fields; a row without them is not stored', () => {
    const row = { id: 'c', updatedAt: 'u', deleted: false, deviceId: 'p', purpose: 'ai_logging', item: null, consentVersion: '1.0-en', language: null, granted: true, decidedAt: 't', userId: 'x' }
    expect(toConsentSyncRecord(row as never)).toEqual({ id: 'c', updatedAt: 'u', deleted: false, deviceId: 'p', purpose: 'ai_logging', item: null, consentVersion: '1.0-en', language: null, granted: true, decidedAt: 't', phoneDecidedAt: null, madeAfter: null, orderUnknownWith: null })
    const order = { phoneDecidedAt: '2026-12-27T08:00:00.123456Z', madeAfter: '2026-12-27T07:00:00.654321Z', orderUnknownWith: 'other' }
    expect(toConsentSyncRecord({ ...row, ...order, sharingStopped: [] } as never)).toMatchObject(order)
    expect(toConsentSyncRecord({ ...row, granted: 'yes' } as never)).toBeNull()
    expect(toConsentSyncRecord({ ...row, decidedAt: undefined } as never)).toBeNull()
  })
})

describe('toUserSettingsSyncRecord', () => {
  it('keeps a known market and nothing else; an unknown or missing market is not stored', () => {
    const row = { id: 's', updatedAt: 'u', deleted: false, deviceId: 'p', consentMarket: 'az', userId: 'x' }
    expect(toUserSettingsSyncRecord(row as never)).toEqual({ id: 's', updatedAt: 'u', deleted: false, deviceId: 'p', consentMarket: 'az' })
    expect(toUserSettingsSyncRecord({ ...row, consentMarket: 'mars' } as never)).toBeNull()
    expect(toUserSettingsSyncRecord({ ...row, consentMarket: undefined } as never)).toBeNull()
  })
})

// The stores the screens open (onboardingServices.ts) subscribe to sync with onAnyTableChanged; a pulled change
// reaches them, so the weekly review, Home's focus card and the check-in's meal lines reload without a restart.
describe('screens reload after a pull', () => {
  const empty = { records: [], next_cursor: null, has_more: false }
  const page = (record: unknown, cursor: string) => ({ records: [record], next_cursor: cursor, has_more: false })
  const pulledAt = '2026-11-30T10:00:01.000000+00:00'
  const weeklyRow = { id: '66666666-6666-4666-8666-666666666666', week_start: '2026-11-23', social_days: 4, call_share: 0, strength_days: 2, sitting_hours: null, tv_hours: null, cigarettes: null, completed_at: '2026-11-29T18:00:00.000Z', updated_at: pulledAt, deleted: false, device_id: 'other' }
  const focusRow = { id: '77777777-7777-4777-8777-777777777777', week_start: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progress_days: 0, dismissed_pillars: [], updated_at: pulledAt, deleted: false, device_id: 'other' }
  const foodRow = { id: '88888888-8888-4888-8888-888888888888', day, good_groups: ['fruit'], limit_groups: [], source: 'photo', updated_at: pulledAt, deleted: false, device_id: 'other' }

  it('tells the weekly review store once per pulled table, and its next load has the pulled week and focus', async () => {
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, empty, empty, empty, empty, page(weeklyRow, 'w1'), empty, empty, page(focusRow, 'f1')] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = createWeeklyReviewStore(
      { weeklyAnswers: sync.weeklyAnswers, periodicAnswers: sync.periodicAnswers, healthWeights: sync.healthWeights, focus: sync.focus, state: createWeeklyReviewStateRepository(db) },
      { ...noWeeklyReviewSafeguards, now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, weeklyReviewSyncTables) },
    )
    const listener = jest.fn()
    store.onExternalChange?.(listener)
    expect((await store.load(day)).focus).toEqual([])

    await sync.syncNow()
    expect(listener).toHaveBeenCalledTimes(2)
    const loaded = await store.load(day)
    expect(loaded.weeks).toMatchObject([{ id: weeklyRow.id, socialDays: 4, strengthDays: 2 }])
    expect(loaded.focus).toMatchObject([{ id: focusRow.id, pillar: 'sleep', action: 'sleep.sameBedtime' }])
  })

  it('tells the meal log store about pulled food days, and stops after unsubscribing', async () => {
    const laterRow = { ...foodRow, good_groups: ['vegetables'], updated_at: '2026-11-30T10:00:02.000000+00:00' }
    // One pull per table and pass, in appPullTables order: the market, consents, the profile, food days, check-ins, then
    // the rest (16 tables a pass).
    const server = fakeRpc({
      pulls: [noSettingsPage, empty, noProfilePage, page(foodRow, 'f1'), ...Array.from({ length: 12 }, () => empty), noSettingsPage, empty, noProfilePage, page(laterRow, 'f2'), empty],
    })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = createMealLogStore(sync.foodDays, { ...noMealLogSafeguards, now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, mealLogSyncTables) })
    const listener = jest.fn()
    const unsubscribe = store.onExternalChange?.(listener)

    await sync.syncNow()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(await store.loadDays(day, day)).toMatchObject([{ id: foodRow.id, goodGroups: ['fruit'] }])

    unsubscribe?.()
    await sync.syncNow()
    expect(await store.loadDays(day, day)).toMatchObject([{ id: foodRow.id, goodGroups: ['vegetables'] }])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('does not tell the weekly review store about check-ins or food days', async () => {
    const checkInRow = serverRow('99999999-9999-4999-8999-999999999999')
    const server = fakeRpc({ pulls: [noSettingsPage, empty, noProfilePage, page(foodRow, 'f1'), page(checkInRow, 'c1')] })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const listener = jest.fn()
    onAnyTableChanged(sync, weeklyReviewSyncTables)(listener)
    await sync.syncNow()
    expect(listener).not.toHaveBeenCalled()
  })
})

const memoryMarker = () => {
  const items = new Map<string, string>()
  return {
    items,
    getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      items.set(key, value)
    },
    removeItem: async (key: string) => {
      items.delete(key)
    },
  }
}

describe('account binding (architecture 5.3.3)', () => {
  it('the first account to sign in adopts the database and gets the check-ins saved before sign-in', async () => {
    const auth = fakeAuth(null)
    const server = fakeRpc()
    const sync = await open({ backend: { auth, rpc: server.rpc } })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toBe('notAllowed')

    auth.setUser('user-1')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushes[0]).toMatchObject({ p_table: 'checkins', p_records: [{ op: 'insert', record: { mood: 3 } }] })
    expect(await sync.accountBinding()).toBe('bound')
  })

  it('binds once and never re-binds; keeps the sign-in method at adoption only (#198)', async () => {
    const auth = { ...fakeAuth('user-1'), current: async () => ({ userId: 'user-1', signInMethod: 'apple' as const }) }
    const sync = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    expect(await sync.accountBinding()).toBe('adopted')
    expect(await sync.accountBinding()).toBe('bound')
    const state = createSyncStateRepository(db)
    expect(await state.get('syncedUserId')).toBe('user-1')
    expect(await readSyncedProvider(db)).toBe('apple')
  })

  it('stores no method when the session has none, and changes nothing for another account', async () => {
    const auth = fakeAuth('user-1')
    const sync = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    expect(await sync.accountBinding()).toBe('adopted')
    expect(await readSyncedProvider(db)).toBeNull()
    auth.setUser('user-2')
    expect(await sync.accountBinding()).toBe('otherAccount')
    expect(await createSyncStateRepository(db).get('syncedUserId')).toBe('user-1')
  })

  it('another account on this phone: no push, no pull, no cursor reset, and the app is told', async () => {
    const auth = fakeAuth('user-1')
    const server = fakeRpc({ pulls: [noSettingsPage, { records: [], next_cursor: null, has_more: false }, noProfilePage, { records: [], next_cursor: null, has_more: false }, { records: [], next_cursor: 'cursor-of-user-1', has_more: false }] })
    const sync = await open({ backend: { auth, rpc: server.rpc } })
    await sync.syncNow()
    const callsBefore = jest.mocked(server.rpc).mock.calls.length
    const mismatch = jest.fn()
    sync.onAccountMismatch(mismatch)

    auth.setUser('user-2')
    await saveMood(sync, 2)

    expect(await sync.syncNow()).toBe('notAllowed')
    expect(jest.mocked(server.rpc).mock.calls).toHaveLength(callsBefore)
    expect(mismatch).toHaveBeenCalledTimes(1)
    expect(await sync.accountBinding()).toBe('otherAccount')
    expect(await createSyncStateRepository(db).get('cursor.checkins')).toBe('cursor-of-user-1')
    expect(await sync.outbox.size()).toBe(1)
  })

  it('the RPC guard refuses every call after the session changed during a pass', async () => {
    const auth = fakeAuth('user-1')
    const calls: string[] = []
    const rpc: RpcCaller = jest.fn(async (fn, args) => {
      if (fn === 'health_consent_floors') return { data: [], error: null }
      if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
      calls.push(`${fn}:${String(args.p_table)}`)
      // Another account signs in while the first pull is on the wire.
      if (fn === 'sync_pull') auth.setUser('user-2')
      return { data: { records: [], next_cursor: null, has_more: false }, error: null }
    })
    const sync = await open({ backend: { auth, rpc } })
    await saveMood(sync, 3)
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
    await createSyncOutboxRepository(db).discard([{ table: 'checkins', id: (await sync.outbox.peek(1))[0]!.id }])

    const result = await sync.syncNow()

    expect(result).toMatchObject({ status: 'failed' })
    expect(calls).toEqual(['sync_pull:user_settings'])
  })
})

describe('sign-out (architecture 5.3.3)', () => {
  it('runs a last pass, then counts nothing left when everything reached the server', async () => {
    const server = fakeRpc()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 3)

    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })
    expect(server.pushes).toHaveLength(1)
  })

  it('offline: counts what has not reached the server, without an error', async () => {
    const rpc: RpcCaller = jest.fn(async () => Promise.reject(new TypeError('Network request failed')))
    const sync = await open({ backend: { auth: fakeAuth(), rpc } })
    await saveMood(sync, 3)

    expect(await sync.signOut()).toEqual({ pending: 1, stuck: 0, heldOnPhone: false, healthErasePending: false })
  })

  it('stops waiting for the last pass after the limit', async () => {
    const rpc: RpcCaller = jest.fn(() => new Promise<never>(() => undefined))
    const sync = await open({ backend: { auth: fakeAuth(), rpc }, signOutSyncLimitMs: 20 })
    await saveMood(sync, 3)

    expect(await sync.signOut()).toEqual({ pending: 1, stuck: 0, heldOnPhone: false, healthErasePending: false })
  })

  it('counts parked changes as stuck and meal logs (food days) as pending, not product events', async () => {
    const outbox = createSyncOutboxRepository(db)
    const record = (id: string) => ({ id, updatedAt: now().toISOString(), deleted: false, deviceId: 'phone' })
    await outbox.enqueue('checkins', record('a'), 'insert')
    await outbox.enqueue('food_days', record('b'), 'insert')
    await outbox.enqueue('events', record('c'), 'insert')
    await outbox.park([{ table: 'checkins', id: 'a' }])

    expect(await countUnsyncedChanges(outbox, { db, tables: localOnlyRecordTables })).toEqual({ pending: 1, stuck: 1 })
  })

  it('a parked change reaches the sign-out warning as stuck', async () => {
    const rpc: RpcCaller = jest.fn(async () => Promise.reject(new TypeError('Network request failed')))
    const sync = await open({ backend: { auth: fakeAuth(), rpc } })
    await saveMood(sync, 3)
    const outbox = createSyncOutboxRepository(db)
    await outbox.park((await outbox.peek(100)).map(({ table, id }) => ({ table, id })))

    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 1, heldOnPhone: false, healthErasePending: false })
  })

  it('counts live rows of a table listed as not syncing yet as stuck (none today: food days sync since #65)', async () => {
    const sync = await open({ backend: null })
    await saveMood(sync, 3)
    const outbox = createSyncOutboxRepository(db)
    await outbox.discard((await outbox.peek(100)).map(({ table, id }) => ({ table, id })))

    expect(await countUnsyncedChanges(outbox, { db, tables: localOnlyRecordTables })).toEqual({ pending: 0, stuck: 0 })
    // Stand-in for a local-only table: its live rows are lost on sign-out, so they count.
    expect(await countUnsyncedChanges(outbox, { db, tables: ['checkins'] })).toEqual({ pending: 0, stuck: 1 })
  })

  it('wipes in order: marker, stop sync, sign out, database and key, notifications, app lock setting, marker cleared', async () => {
    const steps: string[] = []
    const marker = memoryMarker()
    const auth = fakeAuth()
    auth.signOut = async () => {
      steps.push(`signOut (marker ${marker.items.has(wipePendingKey) ? 'set' : 'missing'})`)
    }
    const sync = await open({
      backend: { auth, rpc: fakeRpc().rpc },
      localData: {
        marker,
        deleteDatabase: async () => void steps.push('deleteDatabase'),
        cancelNotifications: async () => void steps.push('cancelNotifications'),
        removeDeviceSettings: async () => void steps.push('removeDeviceSettings'),
      },
    })
    const stop = jest.spyOn(sync.scheduler, 'stop')

    await sync.wipe()

    expect(stop).toHaveBeenCalled()
    expect(steps).toEqual(['signOut (marker set)', 'deleteDatabase', 'cancelNotifications', 'removeDeviceSettings'])
    expect(marker.items.has(wipePendingKey)).toBe(false)
  })

  it('a failed wipe step leaves the marker, so the next start finishes it', async () => {
    const marker = memoryMarker()
    const sync = await open({
      localData: {
        marker,
        deleteDatabase: async () => Promise.reject(new Error('app killed')),
        cancelNotifications: async () => undefined,
        removeDeviceSettings: async () => undefined,
      },
    })

    await expect(sync.wipe()).rejects.toThrow('app killed')
    expect(marker.items.get(wipePendingKey)).toBe('signOut')
  })

  it('the account mismatch delete keeps the new account signed in', async () => {
    const auth = fakeAuth('user-2')
    const signOut = jest.fn(async () => undefined)
    auth.signOut = signOut
    const marker = memoryMarker()
    const sync = await open({
      backend: { auth, rpc: fakeRpc().rpc },
      localData: { marker, deleteDatabase: async () => undefined, cancelNotifications: async () => undefined, removeDeviceSettings: async () => undefined },
    })

    await sync.wipe('keepSession')

    expect(signOut).not.toHaveBeenCalled()
    expect(marker.items.has(wipePendingKey)).toBe(false)
  })

  it('refuses to wipe without the wipe steps', async () => {
    const sync = await open()
    await expect(sync.wipe()).rejects.toThrow('No local data wipe configured')
  })
})

// Architecture 5.4.2 section 4: delete-account acts on the JWT's user, so it goes only as the bound owner.
describe('boundInvoke', () => {
  const setup = async (sessionUser: string | null, owner: string | null) => {
    const db = await openTestDatabase()
    const state = createSyncStateRepository(db)
    if (owner) await state.set('syncedUserId', owner)
    const invoke = jest.fn(async () => ({ status: 200, data: { status: 'deleted' } }))
    const anonInvoke = jest.fn(async () => ({ status: 200, data: { status: 'pending' } }))
    const auth = { currentSession: async () => (sessionUser ? { userId: sessionUser, accessToken: `token-${sessionUser}` } : null) }
    return { invoke, anonInvoke, caller: boundInvoke({ invoke, anonInvoke }, auth, state) }
  }

  it('signed in as another account: 401 for delete-account and no request; the status call still goes', async () => {
    const { invoke, anonInvoke, caller } = await setup('user-b', 'user-a')
    expect(await caller('delete-account', {})).toEqual({ status: 401, data: null })
    expect(invoke).not.toHaveBeenCalled()
    await caller('account-deletion-status', { receipt: 'r' })
    expect(anonInvoke).toHaveBeenCalledWith('account-deletion-status', { receipt: 'r' })
  })

  it('no session: 401 without a request', async () => {
    const { invoke, caller } = await setup(null, 'user-a')
    expect(await caller('delete-account', {})).toEqual({ status: 401, data: null })
    expect(invoke).not.toHaveBeenCalled()
  })

  it('the bound owner: delete-account goes with the session; the status never carries it', async () => {
    const { invoke, anonInvoke, caller } = await setup('user-a', 'user-a')
    await caller('delete-account', { receiptHash: 'h' })
    expect(invoke).toHaveBeenCalledWith('delete-account', { receiptHash: 'h' }, 'token-user-a')
    await caller('account-deletion-status', { receipt: 'r' })
    expect(invoke).toHaveBeenCalledTimes(1)
    expect(anonInvoke).toHaveBeenCalledTimes(1)
  })
})

// The offline-erase gap (F15 E2): "Delete my health information" offline, then sign out. The wipe deletes the database
// and its pending flag, so the erase is carried in secure storage to the next sign-in of that account on this phone.
describe('a health delete that has not reached the server at sign-out', () => {
  // Offline until `goOnline`. Online, the erase answers epoch 2 and every pull is empty; every call is recorded.
  // With `skips` it answers an erase as the real one does when a later erase ran while it waited (RF-132): the known epoch.
  // Without `isErased` the account never had an erase.
  const eraseServer = ({ skips = false, isErased = true } = {}) => {
    let isOnline = false
    const eraseArgs: Record<string, unknown>[] = []
    const calls: string[] = []
    const requestIds: unknown[] = []
    const rpc: RpcCaller = jest.fn(async (fn, args) => {
      if (fn === 'erase_my_health_data') {
        requestIds.push(args.p_request_id)
        eraseArgs.push(args)
      }
      calls.push(fn === 'sync_pull' || fn === 'sync_push' ? `${fn}:${String(args.p_table)}` : fn)
      if (!isOnline) throw new TypeError('Network request failed')
      if (fn === 'erase_my_health_data') return { data: skips ? args.p_known_epoch : 2, error: null }
      if (skips && args.p_table !== 'consents' && args.p_table !== 'user_settings' && args.p_health_epoch === 0) {
        return { data: null, error: { code: 'PT409', message: 'health_erased', details: '2' }, status: 409 }
      }
      if (fn === 'health_erase_status') return { data: [isErased ? { epoch: 2, erased_at: '2026-11-30T10:00:00.000Z' } : { epoch: 0, erased_at: null }], error: null }
      if (fn === 'sync_push') {
        const push = args as unknown as PushArgs
        return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' })) }, error: null }
      }
      return { data: { records: [], next_cursor: null, has_more: false }, error: null }
    })
    return {
      rpc,
      calls,
      requestIds,
      eraseArgs,
      goOnline: () => {
        isOnline = true
      },
    }
  }

  const tap = { requestedAt: '2026-11-29T08:00:00.000Z', knownEpoch: 1 }

  const wipeSteps = (marker: ReturnType<typeof memoryMarker>) => ({
    marker,
    deleteDatabase: async () => undefined,
    cancelNotifications: async () => undefined,
    removeDeviceSettings: async () => undefined,
  })

  const carried = (marker: ReturnType<typeof memoryMarker>) => JSON.parse(marker.items.get(carriedHealthEraseKey) ?? '[]')

  it('sign-out says the delete is still pending, and no longer once the pass got it to the server', async () => {
    const server = eraseServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    expect((await sync.deleteHealthData()).server).toBe('pending')

    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: true })
    server.goOnline()
    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })
    expect(server.calls.filter((call) => call === 'erase_my_health_data')).toHaveLength(3)
  })

  it('the wipe keeps it for the account; the next sign-in deletes the server copy before anything is pulled', async () => {
    const marker = memoryMarker()
    const server = eraseServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, localData: wipeSteps(marker) })
    await sync.deleteHealthData()
    await sync.wipe()
    expect(carried(marker)).toEqual([{ owner: 'user-1', at: now().toISOString(), requestId: server.requestIds[0], requestedAt: now().toISOString(), knownEpoch: 0 }])

    // Signed in again on this phone, with a new database, still offline: nothing syncs, nothing is pulled.
    db = await openTestDatabase()
    server.calls.length = 0
    const again = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, localData: wipeSteps(marker) })
    await expect(again.syncNow()).rejects.toThrow('The server health erase is still pending')
    expect(server.calls).toEqual(['erase_my_health_data'])
    expect(await createHealthEraseStore(db, () => 'unused').getState()).toEqual({ healthEpoch: 0, serverErasePending: true, healthImportSince: now().toISOString() })
    expect(carried(marker)).toEqual([])

    // Online: the server copy goes first, then the pass runs.
    server.goOnline()
    server.calls.length = 0
    await again.syncNow()
    expect(server.calls.slice(0, 4)).toEqual(['erase_my_health_data', 'health_erase_status', 'health_erase_status', 'sync_pull:user_settings'])
    expect(await createHealthEraseStore(db, () => 'unused').getState()).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    // One request, whatever the sign-out did to the database (RF-129).
    expect(typeof server.requestIds[0]).toBe('string')
    expect(new Set(server.requestIds).size).toBe(1)
  })

  it.each([true, false])('says that a wipe starts before its first step, also when keeping the pending delete fails (works: %s, RF-140)', async (works) => {
    const marker = memoryMarker()
    const steps: string[] = []
    const watched = {
      ...marker,
      setItem: async (key: string, value: string) => {
        steps.push(key)
        if (!works && key === carriedHealthEraseKey) throw new Error('Secure storage failed')
        await marker.setItem(key, value)
      },
    }
    const sync = await open({
      backend: { auth: fakeAuth(), rpc: eraseServer().rpc },
      localData: { ...wipeSteps(marker), marker: watched, onStart: () => void steps.push('start') },
    })
    await sync.deleteHealthData()
    const wipe = sync.wipe()
    await (works ? wipe : expect(wipe).rejects.toThrow('Secure storage failed'))
    expect(steps).toEqual(works ? ['start', carriedHealthEraseKey, wipePendingKey] : ['start', carriedHealthEraseKey])
  })

  it('one older than a year still deletes the server copy, with its own id (Dr. Fatima, 22 Dec 2026)', async () => {
    const marker = memoryMarker()
    marker.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: '2025-06-01T10:00:00.000Z', requestId: 'carried' }]))
    const server = eraseServer()
    server.goOnline()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, localData: wipeSteps(marker) })
    await sync.syncNow()
    expect(server.requestIds).toEqual(['carried'])
    expect(server.calls[0]).toBe('erase_my_health_data')
    expect(carried(marker)).toEqual([])
  })

  it('what is in the new database before the erase comes back stays (Dr. Fatima, 22 Dec 2026)', async () => {
    const marker = memoryMarker()
    marker.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: now().toISOString(), requestId: 'carried' }]))
    const auth = fakeAuth(null)
    const server = eraseServer()
    server.goOnline()
    const sync = await open({ backend: { auth, rpc: server.rpc }, localData: wipeSteps(marker) })
    await saveMood(sync, 4)
    auth.setUser('user-1')
    await sync.syncNow()
    expect(server.requestIds).toEqual(['carried'])
    expect(await sync.checkIns.loadDay(day)).toMatchObject({ mood: 4 })
  })

  it('sends the tap’s age and the epoch known then, not the import floor, which can be later (RF-132)', async () => {
    const marker = memoryMarker()
    marker.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: now().toISOString(), requestId: 'carried', ...tap }]))
    const server = eraseServer()
    server.goOnline()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, localData: wipeSteps(marker) })
    await sync.syncNow()
    expect(server.eraseArgs).toEqual([{ p_request_id: 'carried', p_known_epoch: 1, p_age_ms: now().getTime() - Date.parse(tap.requestedAt) }])
  })

  it('a later erase ran while it was carried: it ends, and what was entered in the new setup stays (RF-132)', async () => {
    const marker = memoryMarker()
    marker.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: tap.requestedAt, requestId: 'carried', requestedAt: tap.requestedAt, knownEpoch: 0 }]))
    const auth = fakeAuth(null)
    const server = eraseServer({ skips: true })
    server.goOnline()
    const sync = await open({ backend: { auth, rpc: server.rpc }, localData: wipeSteps(marker) })
    await saveMood(sync, 4)
    auth.setUser('user-1')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.requestIds).toEqual(['carried'])
    expect(await sync.checkIns.loadDay(day)).toMatchObject({ mood: 4 })
    expect(await createHealthEraseStore(db, () => 'unused').getState()).toMatchObject({ healthEpoch: 2, serverErasePending: false })
  })

  it('no owner at the tap, and the sign-in gives it one before the phone erase: the server copy goes too', async () => {
    const server = eraseServer()
    server.goOnline()
    const auth = fakeAuth(null)
    const state = createSyncStateRepository(db)
    // The sign-in the phone erase waits for: it binds the database first.
    const runPersonal = async <Result,>(action: () => Promise<Result>) => {
      await state.set('syncedUserId', 'user-1')
      auth.setUser('user-1')
      return action()
    }
    const sync = await open({ backend: { auth, rpc: server.rpc }, runPersonal })
    expect((await sync.deleteHealthData()).server).toBe('pending')
    await sync.syncNow()
    expect(new Set(server.requestIds).size).toBe(1)
    expect((await createHealthEraseStore(db, () => 'unused').getState()).serverErasePending).toBe(false)
  })

  it('no owner at the tap: the server erase goes by itself soon after, without another reason to sync', async () => {
    const server = eraseServer()
    server.goOnline()
    const auth = fakeAuth(null)
    const state = createSyncStateRepository(db)
    const runPersonal = async <Result,>(action: () => Promise<Result>) => {
      await state.set('syncedUserId', 'user-1')
      auth.setUser('user-1')
      return action()
    }
    const sync = await open({ backend: { auth, rpc: server.rpc }, runPersonal })
    await sync.scheduler.settled()
    server.requestIds.length = 0
    jest.useFakeTimers({ doNotFake: ['Date', 'setImmediate', 'nextTick', 'queueMicrotask'] })
    try {
      await sync.deleteHealthData()
      expect(server.requestIds).toEqual([])
      await jest.advanceTimersByTimeAsync(3_000)
      await sync.scheduler.settled()
      expect(server.requestIds).toHaveLength(1)
    } finally {
      jest.useRealTimers()
      sync.stop()
    }
  })

  it('another account signing in on this phone leaves it for its own account', async () => {
    const marker = memoryMarker()
    marker.items.set(carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: now().toISOString(), requestId: 'carried-user-1', ...tap }]))
    const server = eraseServer({ isErased: false })
    server.goOnline()
    const other = await open({ backend: { auth: fakeAuth('user-2'), rpc: server.rpc }, localData: wipeSteps(marker) })

    await other.syncNow()
    expect(server.calls).not.toContain('erase_my_health_data')
    expect(await createHealthEraseStore(db, () => 'unused').getState()).toMatchObject({ serverErasePending: false })
    // Nothing of it shows, and nothing of it is used: no epoch, no import floor, no pending delete.
    expect(await createHealthEraseStore(db, () => 'unused').getState()).toEqual({ healthEpoch: 0, serverErasePending: false, healthImportSince: null })
    expect(await other.signOut()).toMatchObject({ healthErasePending: false })
    expect(carried(marker)).toEqual([{ owner: 'user-1', at: now().toISOString(), requestId: 'carried-user-1', ...tap }])
  })

  it('the mismatch delete keeps it for the earlier account; a delete with nothing pending keeps nothing', async () => {
    const marker = memoryMarker()
    const auth = fakeAuth()
    const sync = await open({ backend: { auth, rpc: eraseServer().rpc }, localData: wipeSteps(marker) })
    await sync.deleteHealthData()
    auth.setUser('user-2')
    await sync.wipe('keepSession')
    expect(carried(marker)).toEqual([{ owner: 'user-1', at: now().toISOString(), requestId: expect.any(String), requestedAt: now().toISOString(), knownEpoch: 0 }])

    db = await openTestDatabase()
    const fresh = memoryMarker()
    const online = eraseServer()
    online.goOnline()
    const quiet = await open({ backend: { auth: fakeAuth(), rpc: online.rpc }, localData: wipeSteps(fresh) })
    expect((await quiet.deleteHealthData()).server).toBe('erased')
    await quiet.wipe()
    expect(fresh.items.has(carriedHealthEraseKey)).toBe(false)
  })

  it('"Delete my account" drops it for that account only', async () => {
    const marker = memoryMarker()
    marker.items.set(
      carriedHealthEraseKey,
      JSON.stringify([
        { owner: 'user-1', at: now().toISOString(), requestId: 'carried-user-1', ...tap },
        { owner: 'user-9', at: now().toISOString(), requestId: 'carried-user-9', ...tap },
      ]),
    )
    const server = eraseServer()
    server.goOnline()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, localData: wipeSteps(marker) })
    // Bound to user-1 with its erase back on the database; then the account goes.
    await sync.syncNow()
    marker.items.set(
      carriedHealthEraseKey,
      JSON.stringify([
        { owner: 'user-1', at: now().toISOString(), requestId: 'carried-user-1', ...tap },
        { owner: 'user-9', at: now().toISOString(), requestId: 'carried-user-9', ...tap },
      ]),
    )
    await sync.wipe('deleteAccount')
    expect(carried(marker)).toEqual([{ owner: 'user-9', at: now().toISOString(), requestId: 'carried-user-9', ...tap }])
  })
})

describe('the account gate reads whose data this is (RF-126)', () => {
  const ownedBy = async (owner: string | null, stored: string | null) => {
    if (owner) await createSyncStateRepository(db).set('syncedUserId', owner)
    const auth = { ...fakeAuth(stored), current: jest.fn(async () => ({ userId: null })), currentSession: jest.fn(async () => null) }
    return { auth, sync: await open({ backend: { auth, rpc: fakeRpc().rpc } }) }
  }

  it.each([
    ['no owner, nobody signed in', null, null, { state: 'open', isSignedIn: false }],
    ['no owner, someone signed in', null, 'user-b', { state: 'open', isSignedIn: true }],
    ['the owner, nobody signed in', 'user-a', null, { state: 'open', isSignedIn: false }],
    ['the owner signed in', 'user-a', 'user-a', { state: 'open', isSignedIn: true }],
    ['another account signed in', 'user-a', 'user-b', { state: 'otherAccount', isSignedIn: true }],
  ] as const)('%s, from the stored session only', async (_name, owner, stored, expected) => {
    const { auth, sync } = await ownedBy(owner, stored)
    expect(await sync.accountState()).toEqual(expected)
    expect(auth.current).not.toHaveBeenCalled()
    expect(await readOtherAccountSeen(db)).toBe(expected.state === 'otherAccount')
    expect(auth.currentSession).not.toHaveBeenCalled()
  })

  it('the other account stays shut out after its session is gone, until the owner signs in', async () => {
    const auth = fakeAuth('user-b')
    await createSyncStateRepository(db).set('syncedUserId', 'user-a')
    const sync = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    await sync.accountState()
    auth.setUser(null)
    expect(await sync.accountState()).toEqual({ state: 'otherAccount', isSignedIn: false })
    auth.setUser('user-a')
    await sync.accountBinding()
    auth.setUser(null)
    expect(await sync.accountState()).toEqual({ state: 'open', isSignedIn: false })
  })

  it('a user known from before counts when the stored session is already gone', async () => {
    const { sync } = await ownedBy('user-a', null)
    expect(await sync.accountState('user-b')).toMatchObject({ state: 'otherAccount' })
    expect(await sync.accountState()).toMatchObject({ state: 'otherAccount' })
  })

  it('paused: syncNow answers at once, although a pass is still running; pause waits for that pass', async () => {
    let answer: () => void = () => undefined
    const held = new Promise<void>((resolve) => (answer = resolve))
    const rpc: RpcCaller = jest.fn(async (fn) => {
      await held
      if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
      return { data: { records: [], next_cursor: null, has_more: false }, error: null }
    })
    const sync = await open({ backend: { auth: fakeAuth(), rpc } })
    const pass = sync.syncNow()
    while (jest.mocked(rpc).mock.calls.length === 0) await new Promise((resolve) => setImmediate(resolve))
    let isPaused = false
    const pausing = sync.pause().then(() => (isPaused = true))
    expect(await sync.syncNow()).toBe('notAllowed')
    expect(isPaused).toBe(false)
    answer()
    await pass
    await pausing
    sync.resume()
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
  })

  it("the export refuses another account, offline with an expired token too: the owner's data is in no file", async () => {
    const { sync } = await ownedBy('user-a', 'user-b')
    await expect(sync.exportSources()).rejects.toBeInstanceOf(OtherAccountError)
  })
})

// RF-128: the user was checked, then supabase-js read the token again right before sending. A session that changed in
// between sent the owner's records with the other account's token.
describe('the checked token is the sent token (RF-128, test 4c)', () => {
  // The session of `user-a`, which becomes `user-b`'s right after it was read once.
  const switchingAuth = () => {
    const sessions = [{ userId: 'user-a', accessToken: 'token-a' }]
    return { currentSession: jest.fn(async () => sessions.shift() ?? { userId: 'user-b', accessToken: 'token-b' }) }
  }
  const ownedByA = async () => {
    const state = createSyncStateRepository(db)
    await state.set('syncedUserId', 'user-a')
    return state
  }

  it.each([
    ['sync_push', { p_table: 'checkins', p_records: [] }],
    ['sync_push', { p_table: 'consents', p_records: [] }],
    ['sync_pull', { p_table: 'checkins', p_cursor: null }],
    ['erase_my_health_data', { p_request_id: 'r' }],
    ['health_erase_status', {}],
    ['health_import_since', {}],
    ['health_consent_floors', {}],
    ['register_account_deletion', { p_hash: 'h' }],
    ['cancel_account_deletion', { p_hash: 'h' }],
  ] as const)('%s %j goes out with the owner’s token, then not at all', async (fn, args) => {
    const rpc = jest.fn(async () => ({ data: null, error: null }))
    const call = boundRpc(rpc, switchingAuth(), await ownedByA())
    await call(fn, args)
    expect(rpc).toHaveBeenCalledWith(fn, args, 'token-a')
    expect(await call(fn, args)).toMatchObject({ status: 401 })
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it.each(['delete-account', 'export-data'] as const)('%s goes out with the owner’s token, then not at all', async (name) => {
    const invoke = jest.fn(async () => ({ status: 200, data: {} }))
    const call = boundInvoke({ invoke }, switchingAuth(), await ownedByA())
    await call(name, {})
    expect(invoke).toHaveBeenCalledWith(name, {}, 'token-a')
    expect(await call(name, {})).toEqual({ status: 401, data: null })
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it("the export's server copy is checked when it is sent, not only when the export began", async () => {
    await ownedByA()
    const auth = fakeAuth('user-a')
    const invoke = jest.fn(async () => ({ status: 200, data: {} }))
    const sync = await open({ backend: { auth, rpc: fakeRpc().rpc, invoke } })
    const sources = await sync.exportSources()
    auth.setUser('user-b')
    expect(await sources.invoke?.('export-data', {})).toEqual({ status: 401, data: null })
    expect(invoke).not.toHaveBeenCalled()
  })

  it('AI reading gets a token only for the owner', async () => {
    await ownedByA()
    const auth = fakeAuth('user-a')
    const sync = await open({ backend: { auth, rpc: fakeRpc().rpc } })
    expect(await sync.ownerAccessToken()).toBe('token-user-a')
    auth.setUser('user-b')
    expect(await sync.ownerAccessToken()).toBeNull()
  })
})
