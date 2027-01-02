/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import type { HealthAdapter, LocalDayRange } from '@tothe100/platform-health'
import { createSyncStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import {
  createKeyValueDeletionReceiptStore,
  type DeletionReceiptCrypto,
  type EdgeFunctionCaller,
  type RefreshSession,
  type RpcCaller,
} from '@tothe100/platform-sync'
import { createHash } from 'node:crypto'
import { createFlooredHealthAdapter as createAgreedHealthAdapter } from './healthImportFloor'
import {
  createAppDeleteAccountContext,
  createAppDeleteAccountOnServer,
  createAppDeleteHealthData,
  createAppHasHealthServerCopy,
  createAppIsDeletionSettled,
  createAppKeepAccount,
  createAppWipePhone,
} from './privacyDeletionServices'
import {
  appLockSettingKey,
  createAppSync,
  finishPendingWipe,
  HealthErasePendingError,
  languageChoiceKey,
  lengthUnitKey,
  extrasEveryDayKey,
  weightUnitKey,
  needHelpCountryKey,
  removeDeviceSettingsFrom,
  takeDeletedNotice,
  wipePendingKey,
  type AppSync,
  type AppSyncDependencies,
} from './sync'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))

// F15 end to end: Gunduz's platform-sync functions over the app's real sync and a real (sql.js) database, with a fake
// server. "Delete my health information" (erase, epoch, pending, import floor) and "Delete my account" (server first).

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const eraseTime = '2026-11-30T10:00:00.000Z'
const now = () => new Date(eraseTime)
const day = '2026-11-30'

const fakeAuth = (userId: string | null = 'user-1'): AuthService => ({
  sendEmailCode: jest.fn(async () => 'sent' as const),
  verifyEmailCode: jest.fn(async () => 'signedIn' as const),
  signInWithProvider: jest.fn(async () => 'unavailable' as const),
  hasProvider: () => false,
  current: async () => ({ userId }),
  storedUserId: async () => userId,
  currentSession: async () => (userId ? { userId: userId, accessToken: `token-${userId}` } : null),
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type FakeServer = {
  rpc: RpcCaller
  calls: string[]
  pushEpochs: unknown[]
  // Every row the server took, as `table:id`: a row here reached the server.
  accepted: string[]
  setOffline: (offline: boolean) => void
  epoch: () => number
}

// The server's health epoch and erase time, `erase_my_health_data`, `health_erase_status` and sync that answers
// PT409 (`health_erased`) when the phone's epoch is behind.
const fakeServer = ({ epoch = 0, erasedAt = null as string | null } = {}): FakeServer => {
  let serverEpoch = epoch
  let serverErasedAt = erasedAt
  let offline = false
  const calls: string[] = []
  const pushEpochs: unknown[] = []
  const accepted: string[] = []
  const eraseRequests = new Map<unknown, number>()
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    calls.push(fn)
    if (offline) throw new Error('network')
    if (fn === 'erase_my_health_data') {
      const before = eraseRequests.get(args.p_request_id)
      if (before !== undefined) return { data: before, error: null }
      serverEpoch += 1
      serverErasedAt = '2026-11-30T10:00:05.000Z'
      eraseRequests.set(args.p_request_id, serverEpoch)
      return { data: serverEpoch, error: null }
    }
    if (fn === 'health_erase_status') return { data: [{ epoch: serverEpoch, erased_at: serverErasedAt }], error: null }
    const phoneEpoch = (args.p_health_epoch as number | undefined) ?? 0
    if (fn === 'sync_push') pushEpochs.push(args.p_health_epoch)
    if (args.p_table !== 'consents' && phoneEpoch < serverEpoch) {
      return { data: null, error: { code: 'PT409', details: String(serverEpoch) }, status: 409 }
    }
    if (fn === 'sync_push') {
      const records = (args.p_records as { record: Record<string, unknown> }[]).map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' }))
      accepted.push(...(args.p_records as { record: { id?: unknown } }[]).map(({ record }) => `${String(args.p_table)}:${String(record.id)}`))
      return { data: { accepted: records }, error: null }
    }
    return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null }
  })
  return { rpc, calls, pushEpochs, accepted, setOffline: (value) => (offline = value), epoch: () => serverEpoch }
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})

const open = (overrides: Partial<AppSyncDependencies> = {}) =>
  createAppSync({
    db,
    backend: null,
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    localData: {
      marker: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
      deleteDatabase: async () => undefined,
      cancelNotifications: async () => undefined,
      removeDeviceSettings: async () => undefined,
    },
    ...overrides,
  })

const saveMood = (sync: AppSync, mood: number) =>
  sync.checkIns.saveAnswers(day, { mood }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })

const healthState = async () => {
  const state = createSyncStateRepository(db)
  return {
    epoch: await state.get('healthEpoch'),
    pending: await state.get('healthErasePending'),
    importSince: await state.get('healthImportSince'),
  }
}

describe('Delete my health information', () => {
  it('phone-only beta (server: null): deletes the phone data, sets the import floor, reloads the screens, calls no server', async () => {
    const sync = await open()
    await saveMood(sync, 4)
    const checkInsReloaded = jest.fn()
    const healthErased = jest.fn()
    sync.onCheckInsChanged(checkInsReloaded)
    sync.onHealthErased(healthErased)

    // RF-08 (Malik on #233): no server copy, so step 1 shows the phone-only words.
    expect(await createAppHasHealthServerCopy(async () => sync)()).toBe(false)
    expect(await createAppDeleteHealthData(async () => sync)()).toBe('noAccount')

    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect(await sync.outbox.size()).toBe(0)
    expect(await healthState()).toEqual({ epoch: null, pending: null, importSince: eraseTime })
    expect(checkInsReloaded).toHaveBeenCalled()
    expect(healthErased).toHaveBeenCalled()
  })

  it('signed in: the server erases too, the epoch is stored and sent with every later push', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 4)

    expect(await createAppHasHealthServerCopy(async () => sync)()).toBe(true)
    expect(await createAppDeleteHealthData(async () => sync)()).toBe('erased')

    expect(server.calls).toContain('erase_my_health_data')
    expect(await healthState()).toEqual({ epoch: '1', pending: null, importSince: '2026-11-30T10:00:05.000Z' })
    await saveMood(sync, 3)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.pushEpochs).toEqual([1])
  })

  it('offline: the phone is erased, the server part stays pending and blocks sync until it succeeds (E2)', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 4)
    server.setOffline(true)

    expect(await createAppDeleteHealthData(async () => sync)()).toBe('pending')

    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect((await healthState()).pending).toBe(eraseTime)
    await saveMood(sync, 3)
    await expect(sync.syncNow()).rejects.toBeInstanceOf(HealthErasePendingError)
    expect(server.calls.filter((fn) => fn === 'sync_push')).toEqual([])

    // Back online, the next pass (app start, foreground) erases the server first, then syncs.
    server.setOffline(false)
    server.calls.length = 0
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.calls[0]).toBe('erase_my_health_data')
    expect(await healthState()).toMatchObject({ epoch: '1', pending: null })
  })

  // RF-08 (Dr. Fatima on #233): the done screen promises the server erase on the next online pass, so the pending
  // marker must outlive the app. A restart is a new sync over the same database.
  it('offline: the pending server erase survives an app restart, and nothing syncs until it succeeds', async () => {
    const server = fakeServer()
    const before = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(before, 4)
    server.setOffline(true)
    expect(await createAppDeleteHealthData(async () => before)()).toBe('pending')

    const afterRestart = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    expect((await healthState()).pending).toBe(eraseTime)
    await saveMood(afterRestart, 3)
    await expect(afterRestart.syncNow()).rejects.toBeInstanceOf(HealthErasePendingError)
    expect(server.calls.filter((fn) => fn === 'sync_push' || fn === 'sync_pull')).toEqual([])

    server.setOffline(false)
    server.calls.length = 0
    expect(await afterRestart.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect(server.calls[0]).toBe('erase_my_health_data')
    expect(await healthState()).toMatchObject({ epoch: '1', pending: null })
    expect(server.pushEpochs).toEqual([1])
  })

  it('a pending server erase runs even with the health consent off', async () => {
    const server = fakeServer()
    let health = true
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => health })
    server.setOffline(true)
    await createAppDeleteHealthData(async () => sync)()
    health = false
    server.setOffline(false)

    await sync.syncNow()

    expect(server.calls).toContain('erase_my_health_data')
    expect((await healthState()).pending).toBeNull()
  })

  it('another phone erased (health_erased): this phone erases too, stores the epoch and syncs again', async () => {
    const server = fakeServer({ epoch: 2, erasedAt: '2026-11-29T08:00:00.000Z' })
    // This phone already belongs to the account (a new one takes the erase over, RF-134).
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 4)
    const healthErased = jest.fn()
    sync.onHealthErased(healthErased)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })

    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect(healthErased).toHaveBeenCalled()
    expect(await healthState()).toMatchObject({ epoch: '2', pending: null })
  })

  // H-S3 (Dr. Fatima's condition on #233): another signed-in phone erased. Through followHealthErase this phone erases
  // its copy and drops the health rows it had not uploaded yet, so they never reach the server and nothing comes back.
  it('H-S3: another phone erased: this phone erases, drops its not-yet-uploaded health rows, and nothing comes back', async () => {
    const server = fakeServer({ epoch: 2, erasedAt: '2026-11-29T08:00:00.000Z' })
    // This phone already belongs to the account (a new one takes the erase over, RF-134).
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 4)
    expect(await sync.outbox.size()).toBeGreaterThan(0)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })

    // Erased here, the queued rows dropped (not uploaded once the epoch caught up), the epoch stored.
    const healthRowsOnServer = () => server.accepted.filter((row) => !row.startsWith('consents:'))
    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect(await sync.outbox.size()).toBe(0)
    expect(healthRowsOnServer()).toEqual([])
    expect(await healthState()).toMatchObject({ epoch: '2', pending: null })

    // Nothing comes back: a later sync and an app restart send no health row, and the day stays empty.
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    const afterRestart = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    expect(await afterRestart.syncNow()).toMatchObject({ status: 'complete' })
    expect(await afterRestart.checkIns.loadDay(day)).toBeNull()
    expect(healthRowsOnServer()).toEqual([])
  })

  it('a failed phone erase rejects, so the screen can say nothing was changed', async () => {
    const sync = await open()
    await saveMood(sync, 4)
    const failing = { ...sync, healthEraseDeps: async () => ({ ...(await sync.healthEraseDeps()), local: { ...(await sync.healthEraseDeps()).local, erase: async () => Promise.reject(new Error('disk')) } }) }

    await expect(createAppDeleteHealthData(async () => failing)()).rejects.toThrow()
    expect(await sync.checkIns.loadDay(day)).not.toBeNull()
  })

  // Architecture 5.4.2 section 8a and need-help.md 11.1: the Need help country and app lock are not health data.
  it('keeps the Need help country, the language and the app lock setting', async () => {
    const secure = new Map<string, string>([
      [needHelpCountryKey, 'AZ'],
      [languageChoiceKey, 'az'],
      [weightUnitKey, 'lb'],
      [lengthUnitKey, 'ftIn'],
      [extrasEveryDayKey, 'on'],
      [appLockSettingKey, 'on'],
    ])
    const marker = {
      getItem: async (key: string) => secure.get(key) ?? null,
      setItem: async (key: string, value: string) => void secure.set(key, value),
      removeItem: async (key: string) => void secure.delete(key),
    }
    const sync = await open({
      localData: { marker, deleteDatabase: async () => undefined, cancelNotifications: async () => undefined, removeDeviceSettings: removeDeviceSettingsFrom(marker) },
    })
    await saveMood(sync, 4)

    await createAppDeleteHealthData(async () => sync)()

    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect(secure.get(needHelpCountryKey)).toBe('AZ')
    expect(secure.get(languageChoiceKey)).toBe('az')
    expect(secure.get(weightUnitKey)).toBe('lb')
    expect(secure.get(lengthUnitKey)).toBe('ftIn')
    expect(secure.get(extrasEveryDayKey)).toBe('on')
    expect(secure.get(appLockSettingKey)).toBe('on')
  })
})

const at = (date: string, hour: number) => {
  const [year, month, dayOfMonth] = date.split('-').map(Number)
  if (!year || !month || !dayOfMonth) throw new Error(`Not a YYYY-MM-DD date: ${date}`)
  return new Date(year, month - 1, dayOfMonth, hour)
}

// 30 days of fake Health data: 8000 steps a day, and a night of sleep ending at 07:00 every morning.
const thirtyDaysOfHealth = (): HealthAdapter => ({
  platform: 'ios',
  getPermissionStatus: jest.fn(async () => ({ state: 'granted' as const, canRequest: false, grantedDataTypes: ['steps' as const, 'sleep' as const] })),
  requestPermissions: jest.fn(async () => ({ state: 'granted' as const, canRequest: false, grantedDataTypes: ['steps' as const, 'sleep' as const] })),
  readDailySteps: jest.fn(async (range: LocalDayRange) => range.dateKeys.map((date) => ({ date, steps: 8000 }))),
  readSleepSegments: jest.fn(async (range: LocalDayRange) =>
    range.dateKeys.map((date) => ({ start: at(date, -1), end: at(date, 7), kind: 'asleep' as const, sourceId: 'watch' })),
  ),
  readDataSources: jest.fn(async () => ({ steps: [{ id: 'phone', name: 'iPhone', isBuiltInDevice: true }], sleep: [] })),
  // Every morning at 08:00: a walk, a weight and a blood pressure reading.
  readWorkouts: jest.fn(async (range: LocalDayRange) =>
    range.dateKeys.map((date) => ({ date, start: at(date, 8), end: at(date, 9), minutes: 60, active: null, kind: 'walking' as const, strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['watch'] })),
  ),
  canReadWorkouts: jest.fn(async () => null),
  canReadWeights: jest.fn(async () => null),
  readWeights: jest.fn(async (range: LocalDayRange) => range.dateKeys.map((date) => ({ date, measuredAt: at(date, 8), kilograms: 70, sourceId: 'scale' }))),
  canReadBloodPressure: jest.fn(async () => null),
  readBloodPressure: jest.fn(async (range: LocalDayRange) =>
    range.dateKeys.map((date) => ({ date, measuredAt: at(date, 8), systolic: 120, diastolic: 80, sourceId: 'cuff' })),
  ),
  readProfileDetails: jest.fn(async () => ({ birthYear: 1968, sex: 'female' as const, heightCm: 165, wheelchair: true })),
  openSettings: jest.fn(async () => undefined),
})

const rangeOf = (days: number, end: Date): LocalDayRange => {
  const dateKeys = Array.from({ length: days }, (_, index) => {
    const date = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1 - index))
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  })
  return { start: new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1)), end, dateKeys }
}

// The health agreement stands; without it: healthImportFloor.test.ts.
const createFlooredHealthAdapter = (adapter: HealthAdapter, readFloor: Parameters<typeof createAgreedHealthAdapter>[1]) =>
  createAgreedHealthAdapter(adapter, readFloor, async () => true)

describe('Health import floor (decision 53)', () => {
  // Local times, so the test holds in any time zone: deleted at 12:00 on 15 Nov, read on 20 Nov.
  const deletedAt = new Date(2026, 10, 15, 12, 0)
  const readAt = new Date(2026, 10, 20, 18, 0)

  it('after a delete, 30 days of Health samples import only what came after the deletion', async () => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)
    const range = rangeOf(30, readAt)

    const steps = await adapter.readDailySteps(range)
    expect(steps.filter((entry) => entry.steps !== null).map((entry) => entry.date)).toEqual(['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'])

    const sleep = await adapter.readSleepSegments(range)
    expect(sleep.every((segment) => segment.end.getTime() > deletedAt.getTime() && segment.start.getTime() >= deletedAt.getTime())).toBe(true)
    expect(sleep).toHaveLength(5)
  })

  it('after a delete, no workout, weight or blood pressure from before it comes back, and wheelchair use is asked again', async () => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)

    const after = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20']
    expect((await adapter.readWorkouts(rangeOf(30, readAt), { maxMinutes: 480 })).map(({ date }) => date)).toEqual(after)
    expect((await adapter.readWeights(rangeOf(30, readAt))).map(({ date }) => date)).toEqual(after)
    expect((await adapter.readBloodPressure(rangeOf(30, readAt))).map(({ date }) => date)).toEqual(after)
    expect(await adapter.readProfileDetails()).toEqual({ birthYear: 1968, sex: 'female', heightCm: 165, wheelchair: null })
  })

  // The adapter drops them before it puts recordings together or drops copies. Afterwards the kind and source of a deleted
  // workout would already be in another one, and a deleted reading would have taken a later one with it.
  it('after a delete, the adapter is told from when workouts and blood pressure may be read', async () => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()
    const range = rangeOf(30, readAt)

    const adapter = createFlooredHealthAdapter(health, sync.healthImportFloor)

    await adapter.readWorkouts(range, { maxMinutes: 480 })
    await adapter.readBloodPressure(range)

    expect(health.readWorkouts).toHaveBeenCalledWith(range, { maxMinutes: 480, since: deletedAt })
    expect(health.readBloodPressure).toHaveBeenCalledWith(range, deletedAt)
  })

  it.each([
    ['after the deletion: from then', new Date(2026, 10, 18), new Date(2026, 10, 18), ['2026-11-18', '2026-11-19', '2026-11-20']],
    ['before the deletion: from the deletion', new Date(2026, 10, 10), deletedAt, ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20']],
  ])('after a delete, workouts asked for from a day %s', async (_name, askedSince, since, days) => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()
    const range = rangeOf(30, readAt)
    const workouts = await createFlooredHealthAdapter(health, sync.healthImportFloor).readWorkouts(range, { maxMinutes: 480, since: askedSince })
    expect(health.readWorkouts).toHaveBeenCalledWith(range, { maxMinutes: 480, since })
    expect(workouts.map(({ date }) => date)).toEqual(days)
  })

  // The adapter starts sleep a day before the range, so a later start of the range alone would not keep deleted nights out.
  it.each([
    ['in the range', rangeOf(30, readAt)],
    ['on the day before the range', rangeOf(5, readAt)],
  ])('after a delete %s, the adapter is told from when data sources may be named (RF-235)', async (_name, range) => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()

    await createFlooredHealthAdapter(health, sync.healthImportFloor).readDataSources(range, ['sleep'])

    expect(health.readDataSources).toHaveBeenCalledWith(range, ['sleep'], deletedAt)
  })

  // Steps count from the day after the deletion, sleep from the deletion itself: the apps named follow the same rule.
  it('after a delete, step apps are named from the next day on, sleep apps from the deletion (RF-235)', async () => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()
    const app = (id: string) => ({ id, name: id, isBuiltInDevice: false })
    // Both apps wrote once, an hour after the deletion. As on iPhone, both kinds are answered whatever was asked for.
    const written = new Date(2026, 10, 15, 13)
    jest.mocked(health.readDataSources).mockImplementation(async (_range, _dataTypes, since) => {
      const isNamed = !since || written >= since
      return { steps: isNamed ? [app('walk')] : [], sleep: isNamed ? [app('nap')] : [] }
    })

    const adapter = createFlooredHealthAdapter(health, sync.healthImportFloor)
    expect(await adapter.readDataSources(rangeOf(30, readAt))).toEqual({ steps: [], sleep: [app('nap')] })
    expect(await adapter.readDataSources(rangeOf(30, readAt), ['steps'])).toEqual({ steps: [], sleep: [] })
    expect(health.readDataSources).toHaveBeenCalledWith(rangeOf(30, readAt), ['steps'], new Date(2026, 10, 16))
  })

  it('on the day of the delete, no step app is looked for', async () => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()
    const range = rangeOf(30, new Date(2026, 10, 15, 18))

    expect((await createFlooredHealthAdapter(health, sync.healthImportFloor).readDataSources(range)).steps).toEqual([])
    expect(jest.mocked(health.readDataSources).mock.calls).toEqual([[range, ['sleep'], deletedAt]])
  })

  it.each([
    ['later than the delete: it counts', new Date(2026, 10, 18, 9), new Date(2026, 10, 18, 9)],
    ['earlier than the delete: the delete counts', new Date(2026, 10, 10, 9), deletedAt],
  ])('data sources asked for from a time %s', async (_name, asked, used) => {
    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()
    const range = rangeOf(30, readAt)

    await createFlooredHealthAdapter(health, sync.healthImportFloor).readDataSources(range, ['sleep'], asked)

    expect(health.readDataSources).toHaveBeenCalledWith(range, ['sleep'], used)
  })

  it('without a delete, the time data sources are asked for from is passed on', async () => {
    const sync = await open()
    const health = thirtyDaysOfHealth()
    const range = rangeOf(30, readAt)
    const asked = new Date(2026, 10, 18, 9)

    await createFlooredHealthAdapter(health, sync.healthImportFloor).readDataSources(range, ['steps', 'sleep'], asked)

    expect(health.readDataSources).toHaveBeenCalledWith(range, ['steps', 'sleep'], asked)
  })

  it('a delete after the range: no data source is even looked for', async () => {
    const sync = await open({ now: () => readAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()

    expect(await createFlooredHealthAdapter(health, sync.healthImportFloor).readDataSources(rangeOf(3, deletedAt))).toEqual({ steps: [], sleep: [] })
    expect(health.readDataSources).not.toHaveBeenCalled()
  })

  it('without a delete, workouts, weights, blood pressure and all profile details are read', async () => {
    const sync = await open()
    const health = thirtyDaysOfHealth()
    const adapter = createFlooredHealthAdapter(health, sync.healthImportFloor)

    expect(await adapter.readWorkouts(rangeOf(30, readAt), { maxMinutes: 480 })).toHaveLength(30)
    expect(await adapter.readWeights(rangeOf(30, readAt))).toHaveLength(30)
    expect(await adapter.readBloodPressure(rangeOf(30, readAt))).toHaveLength(30)
    expect(await adapter.readProfileDetails(['wheelchair'])).toMatchObject({ wheelchair: true })
    expect(health.readProfileDetails).toHaveBeenCalledWith(['wheelchair'])
  })

  it('a floor that cannot be read: no workout, weight, blood pressure or profile detail is read', async () => {
    const health = thirtyDaysOfHealth()
    const adapter = createFlooredHealthAdapter(health, async () => Promise.reject(new Error('db')))

    expect(await adapter.readWorkouts(rangeOf(30, readAt), { maxMinutes: 480 })).toEqual([])
    expect(await adapter.readWeights(rangeOf(30, readAt))).toEqual([])
    expect(await adapter.readBloodPressure(rangeOf(30, readAt))).toEqual([])
    expect(await adapter.readProfileDetails()).toEqual({ birthYear: null, sex: null, heightCm: null, wheelchair: null })
    for (const read of [health.readWorkouts, health.readWeights, health.readBloodPressure, health.readProfileDetails]) expect(read).not.toHaveBeenCalled()
  })

  it('a delete after the range: blood pressure is not even read', async () => {
    const sync = await open({ now: () => readAt })
    await createAppDeleteHealthData(async () => sync)()
    const health = thirtyDaysOfHealth()

    expect(await createFlooredHealthAdapter(health, sync.healthImportFloor).readBloodPressure(rangeOf(3, deletedAt))).toEqual([])
    expect(health.readBloodPressure).not.toHaveBeenCalled()
  })

  it('blood pressure: the later of the delete and the asked start counts, and the asked start alone without a delete', async () => {
    const asked = new Date(2026, 10, 18, 9)
    const earlier = new Date(2026, 9, 1)
    const range = rangeOf(30, readAt)
    const health = thirtyDaysOfHealth()
    const noDelete = await open()
    const withoutDelete = await createFlooredHealthAdapter(health, noDelete.healthImportFloor).readBloodPressure(range, asked)
    expect(health.readBloodPressure).toHaveBeenLastCalledWith(range, asked)
    expect(withoutDelete.length).toBeGreaterThan(0)
    expect(withoutDelete.every(({ measuredAt }) => measuredAt.getTime() >= asked.getTime())).toBe(true)

    const sync = await open({ now: () => deletedAt })
    await createAppDeleteHealthData(async () => sync)()
    const adapter = createFlooredHealthAdapter(health, sync.healthImportFloor)
    await adapter.readBloodPressure(range, asked)
    expect(health.readBloodPressure).toHaveBeenLastCalledWith(range, asked)
    await adapter.readBloodPressure(range, earlier)
    expect(health.readBloodPressure).toHaveBeenLastCalledWith(range, deletedAt)
  })

  it('without a delete, every day is read', async () => {
    const sync = await open()
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)
    expect((await adapter.readDailySteps(rangeOf(30, readAt))).every((entry) => entry.steps === 8000)).toBe(true)
  })

  it('a new phone or reinstall takes the erase over before its first read: no day up to the erase comes back (R3, R4, RF-134)', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, now: () => readAt })
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)

    const steps = await adapter.readDailySteps(rangeOf(30, readAt))

    expect(steps.filter((entry) => entry.steps !== null)).toHaveLength(5)
    expect(await healthState()).toMatchObject({ epoch: '1', importSince: deletedAt.toISOString() })
  })

  it('a phone that missed the erase (epoch behind) follows it before its first read: no past day comes back', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, now: () => readAt })
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)

    const steps = await adapter.readDailySteps(rangeOf(30, readAt))

    expect(steps.every((entry) => entry.steps === null)).toBe(true)
    expect(await healthState()).toMatchObject({ epoch: '1', importSince: readAt.toISOString() })
  })

  it('signed in, same epoch: the server erase time becomes the floor, asked once per app start', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
    await createSyncStateRepository(db).set('syncedUserId', 'user-1')
    await createSyncStateRepository(db).set('healthEpoch', '1')
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)

    const steps = await adapter.readDailySteps(rangeOf(30, readAt))
    await adapter.readSleepSegments(rangeOf(30, readAt))

    expect(steps.filter((entry) => entry.steps !== null)).toHaveLength(5)
    expect(server.calls.filter((fn) => fn === 'health_erase_status')).toHaveLength(1)
    expect((await healthState()).importSince).toBe(deletedAt.toISOString())
  })

  it('signed in and offline before the first check: nothing is read (fails closed)', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
    server.setOffline(true)
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const health = thirtyDaysOfHealth()
    const adapter = createFlooredHealthAdapter(health, sync.healthImportFloor)

    expect((await adapter.readDailySteps(rangeOf(30, readAt))).every((entry) => entry.steps === null)).toBe(true)
    expect(await adapter.readSleepSegments(rangeOf(30, readAt))).toEqual([])
    expect(await adapter.readDataSources(rangeOf(30, readAt))).toEqual({ steps: [], sleep: [] })
    expect(health.readDailySteps).not.toHaveBeenCalled()
  })

  it('a floor that cannot be read counts as offline', async () => {
    const health = thirtyDaysOfHealth()
    const adapter = createFlooredHealthAdapter(health, async () => Promise.reject(new Error('db')))
    expect(await adapter.readSleepSegments(rangeOf(3, readAt))).toEqual([])
    expect(health.readSleepSegments).not.toHaveBeenCalled()
  })
})

describe('Delete my account', () => {
  const answered = (status: number, data: unknown): EdgeFunctionCaller => jest.fn(async () => ({ status, data }))

  // The receipt in a fake secure store, real SHA-256, fixed random bytes (architecture 5.4.2 section 1).
  const receiptPorts = (refresh: RefreshSession = async () => ({ status: 'refused' })) => {
    const secure = new Map<string, string>()
    const store = createKeyValueDeletionReceiptStore({
      getItem: async (key) => secure.get(key) ?? null,
      setItem: async (key, value) => void secure.set(key, value),
      removeItem: async (key) => void secure.delete(key),
    })
    const crypto: DeletionReceiptCrypto = {
      randomBytes: (length) => new Uint8Array(length).fill(7),
      sha256: async (data) => new Uint8Array(createHash('sha256').update(data).digest()),
    }
    return { secure, deletionReceipts: { store, crypto, refreshSession: jest.fn(refresh) } }
  }

  // register_account_deletion and cancel_account_deletion on top of the sync fake.
  const accountRpc = (server: FakeServer, { registered = true as boolean } = {}): RpcCaller =>
    jest.fn(async (fn, args) => {
      if (fn === 'register_account_deletion') return { data: registered, error: null }
      if (fn === 'cancel_account_deletion') return { data: true, error: null }
      return server.rpc(fn, args)
    })

  const setup = async ({
    invoke = answered(200, { status: 'deleted', pending: [] }),
    status = answered(200, { status: 'pending' }),
    userId = 'user-1' as string | null,
    isOnline = true,
    registered = true,
    hosted = true,
    refresh = undefined as RefreshSession | undefined,
  } = {}) => {
    const server = fakeServer()
    const rpc = accountRpc(server, { registered })
    const ports = receiptPorts(refresh)
    const sync = await open({
      backend: hosted ? { auth: fakeAuth(userId), rpc, invoke, anonInvoke: status } : null,
      isOnline: async () => isOnline,
      deletionReceipts: hosted ? ports.deletionReceipts : undefined,
    })
    const wipe = jest.spyOn(sync, 'wipe').mockResolvedValue(undefined)
    const openSync = async () => sync
    return {
      sync,
      rpc,
      invoke,
      status,
      wipe,
      secure: ports.secure,
      store: ports.deletionReceipts.store,
      refreshSession: ports.deletionReceipts.refreshSession,
      deleteOnServer: createAppDeleteAccountOnServer(openSync),
      wipePhone: createAppWipePhone(openSync),
      loadContext: createAppDeleteAccountContext(openSync),
      keep: createAppKeepAccount(openSync),
    }
  }

  // A receipt saved earlier by this phone: `hoursAgo` > 1 makes a `pending` status final (settled).
  const storedReceipt = (hoursAgo: number) => ({
    receipt: 'B'.repeat(43),
    userId: 'user-1',
    createdAt: new Date(now().getTime() - hoursAgo * 60 * 60 * 1000).toISOString(),
  })

  it('first Delete: saves the receipt, registers its hash through the bound caller, then sends delete-account with it', async () => {
    const { rpc, invoke, wipe, wipePhone, deleteOnServer, store } = await setup()
    expect(await deleteOnServer()).toBe('deleted')
    const registered = (rpc as jest.Mock).mock.calls.find(([fn]) => fn === 'register_account_deletion')
    const hash = (invoke as jest.Mock).mock.calls[0]?.[1]?.receiptHash as string
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(registered?.[1]).toEqual({ p_hash: `\\x${hash}` })
    expect(invoke).toHaveBeenCalledWith('delete-account', { receiptHash: hash }, 'token-user-1')
    // The app removes the receipt in its own wipe, never before.
    expect(await store.read()).toMatchObject({ userId: 'user-1' })
    expect(wipe).not.toHaveBeenCalled()
    await wipePhone()
    expect(wipe).toHaveBeenCalledWith('deleteAccount')
  })

  it('phone-only build (no backend, no receipts): noAccount, nothing sent, no receipt', async () => {
    const { invoke, deleteOnServer, store } = await setup({ hosted: false })
    expect(await deleteOnServer()).toBe('noAccount')
    expect(invoke).not.toHaveBeenCalled()
    expect(await store.read()).toBeNull()
  })

  it('hosted but never signed in (no bound owner): noAccount, nothing sent', async () => {
    const { invoke, deleteOnServer } = await setup({ userId: null })
    expect(await deleteOnServer()).toBe('noAccount')
    expect(invoke).not.toHaveBeenCalled()
  })

  it('offline before sending: offline, nothing sent, no receipt (E9)', async () => {
    const { invoke, deleteOnServer, store } = await setup({ isOnline: false })
    expect(await deleteOnServer()).toBe('offline')
    expect(invoke).not.toHaveBeenCalled()
    expect(await store.read()).toBeNull()
  })

  it('sent but no answer: unknown, the receipt stays, and the next visit opens at unknown (A14)', async () => {
    const { deleteOnServer, store, loadContext } = await setup({ invoke: jest.fn(async () => Promise.reject(new Error('dropped'))) })
    expect(await deleteOnServer()).toBe('unknown')
    expect(await store.read()).not.toBeNull()
    expect(await loadContext()).toEqual({ isSignedIn: true, storePlan: null, hasPendingDelete: true })
  })

  it('a server failure rejects, so the phone keeps its data; the receipt goes', async () => {
    const { deleteOnServer, store } = await setup({ invoke: answered(503, null) })
    await expect(deleteOnServer()).rejects.toThrow()
    expect(await store.read()).toBeNull()
  })

  it('the 20-receipt refusal is cap: nothing sent, no receipt kept (no Try again loop)', async () => {
    const { deleteOnServer, invoke, store } = await setup({ registered: false })
    expect(await deleteOnServer()).toBe('cap')
    expect(invoke).not.toHaveBeenCalled()
    expect(await store.read()).toBeNull()
  })

  it('Try again: the status (anon caller, no session) says deleted, so the phone wipe follows', async () => {
    const { deleteOnServer, store, status, invoke } = await setup({ status: answered(200, { status: 'deleted' }) })
    await store.save(storedReceipt(2))
    expect(await deleteOnServer()).toBe('deleted')
    expect(status).toHaveBeenCalledWith('account-deletion-status', { receipt: 'B'.repeat(43) })
    expect(invoke).not.toHaveBeenCalled()
  })

  it('Try again: the account is there (pending) and the resend gets 401: sign-in needed, receipt kept', async () => {
    const { deleteOnServer, store } = await setup({ invoke: answered(401, null) })
    await store.save(storedReceipt(2))
    expect(await deleteOnServer()).toBe('signInNeeded')
    expect(await store.read()).not.toBeNull()
  })

  it('a first-attempt 401 is failed (rejects), never sign-in needed', async () => {
    const { deleteOnServer } = await setup({ invoke: answered(401, null) })
    await expect(deleteOnServer()).rejects.toThrow()
  })

  it('bound owner, no session: the server is still there (E23), so it fails as auth, never a noAccount wipe', async () => {
    const { sync } = await setup()
    await sync.accountBinding()
    const invoke = answered(200, { status: 'deleted', pending: [] })
    const signedOut = await open({
      backend: { auth: fakeAuth(null), rpc: fakeServer().rpc, invoke, anonInvoke: answered(200, { status: 'pending' }) },
      deletionReceipts: receiptPorts().deletionReceipts,
    })
    expect((await signedOut.accountDeletionDeps()).server).not.toBeNull()
    await expect(createAppDeleteAccountOnServer(async () => signedOut)()).rejects.toThrow()
    expect(invoke).not.toHaveBeenCalled()
  })

  describe('Keep my account', () => {
    it('is offered only for a settled pending delete: hidden while the receipt is 1 hour old or less', async () => {
      const young = await setup()
      await young.store.save(storedReceipt(0.5))
      expect(await createAppIsDeletionSettled(async () => young.sync)()).toBe(false)

      const old = await setup()
      await old.store.save(storedReceipt(2))
      expect(await createAppIsDeletionSettled(async () => old.sync)()).toBe(true)

      const none = await setup()
      expect(await createAppIsDeletionSettled(async () => none.sync)()).toBe(false)
    })

    it('settled pending: removes the receipt and this phone registration (kept)', async () => {
      const { keep, store, rpc, wipe } = await setup()
      await store.save(storedReceipt(2))
      expect(await keep()).toBe('kept')
      expect(await store.read()).toBeNull()
      expect((rpc as jest.Mock).mock.calls.map(([fn]) => fn)).toContain('cancel_account_deletion')
      expect(wipe).not.toHaveBeenCalled()
    })

    it('the account is already deleted: the phone is wiped (deleted), never kept', async () => {
      const { keep, store, wipe } = await setup({ status: answered(200, { status: 'deleted' }) })
      await store.save(storedReceipt(2))
      expect(await keep()).toBe('deleted')
      expect(wipe).toHaveBeenCalledWith('deleteAccount')
    })

    it('offline or no answer: nothing changes, the receipt stays (unknown)', async () => {
      const offline = await setup({ isOnline: false })
      await offline.store.save(storedReceipt(2))
      expect(await offline.keep()).toBe('unknown')
      expect(await offline.store.read()).not.toBeNull()

      const noAnswer = await setup({ status: jest.fn(async () => Promise.reject(new Error('dropped'))) })
      await noAnswer.store.save(storedReceipt(2))
      expect(await noAnswer.keep()).toBe('unknown')
      expect(await noAnswer.store.read()).not.toBeNull()
    })
  })

  describe('the foreground check (checkPendingAccountDeletion)', () => {
    it('status deleted: wipes as an account delete', async () => {
      const { sync, store, wipe } = await setup({ status: answered(200, { status: 'deleted' }) })
      await sync.accountBinding()
      await store.save(storedReceipt(2))
      expect(await sync.checkPendingAccountDeletion()).toBe('deleted')
      expect(wipe).toHaveBeenCalledWith('deleteAccount')
    })

    it('settled pending: stillPending, nothing wiped, receipt kept', async () => {
      const { sync, store, wipe } = await setup()
      await sync.accountBinding()
      await store.save(storedReceipt(2))
      expect(await sync.checkPendingAccountDeletion()).toBe('stillPending')
      expect(wipe).not.toHaveBeenCalled()
      expect(await store.read()).not.toBeNull()
    })

    it('offline: no call, notDeleted, even when the server would say deleted', async () => {
      const { sync, store, status } = await setup({ isOnline: false, status: answered(200, { status: 'deleted' }) })
      await sync.accountBinding()
      await store.save(storedReceipt(2))
      expect(await sync.checkPendingAccountDeletion()).toBe('notDeleted')
      expect(status).not.toHaveBeenCalled()
    })

    it('phone-only build: notDeleted, nothing pending', async () => {
      const { sync } = await setup({ hosted: false })
      expect(await sync.checkPendingAccountDeletion()).toBe('notDeleted')
      expect(await sync.hasPendingAccountDeletion()).toBe(false)
      expect(await sync.pendingAccountDeletion()).toBe('none')
    })
  })

  it('the phone wipe also removes the app lock setting, the Need help country and the language, and empties the export folder (F12, plan E15)', async () => {
    const secure = new Map<string, string>([
      [appLockSettingKey, 'on'],
      [needHelpCountryKey, 'JP'],
      [languageChoiceKey, 'ja'],
      [weightUnitKey, 'kg'],
      [lengthUnitKey, 'cm'],
      [extrasEveryDayKey, 'on'],
    ])
    let exportFolderCleared = false
    const marker = {
      getItem: async (key: string) => secure.get(key) ?? null,
      setItem: async (key: string, value: string) => void secure.set(key, value),
      removeItem: async (key: string) => void secure.delete(key),
    }
    const sync = await open({
      backend: { auth: fakeAuth(), rpc: fakeServer().rpc },
      localData: {
        marker,
        deleteDatabase: async () => undefined,
        cancelNotifications: async () => undefined,
        removeDeviceSettings: removeDeviceSettingsFrom(marker, async () => {
          exportFolderCleared = true
        }),
      },
    })

    await createAppWipePhone(async () => sync)()

    expect(exportFolderCleared).toBe(true)
    expect(secure.has(appLockSettingKey)).toBe(false)
    expect(secure.has(needHelpCountryKey)).toBe(false)
    expect(secure.has(languageChoiceKey)).toBe(false)
    expect(secure.has(weightUnitKey)).toBe(false)
    expect(secure.has(lengthUnitKey)).toBe(false)
    expect(secure.has(extrasEveryDayKey)).toBe(false)
    expect(secure.has(wipePendingKey)).toBe(false)
  })

  // Dr. Fatima 9.5 item 5: "Your account is deleted" on wipe-failed is true only if the marker survives the throw.
  it('a wipe that throws leaves the deleteAccount marker; the next start finishes it and sets the notice', async () => {
    const secure = new Map<string, string>()
    const marker = {
      getItem: async (key: string) => secure.get(key) ?? null,
      setItem: async (key: string, value: string) => void secure.set(key, value),
      removeItem: async (key: string) => void secure.delete(key),
    }
    const steps = {
      marker,
      deleteDatabase: async () => undefined,
      cancelNotifications: async () => undefined,
      removeDeviceSettings: removeDeviceSettingsFrom(marker),
    }
    const sync = await open({
      backend: { auth: fakeAuth(), rpc: fakeServer().rpc },
      localData: { ...steps, deleteDatabase: async () => Promise.reject(new Error('disk')) },
    })

    await expect(createAppWipePhone(async () => sync)()).rejects.toThrow('disk')
    expect(secure.get(wipePendingKey)).toBe('deleteAccount')

    expect(await finishPendingWipe({ ...steps, signOut: async () => undefined })).toBe(true)
    expect(secure.has(wipePendingKey)).toBe(false)
    expect(await takeDeletedNotice(marker)).toBe(true)
  })
})

