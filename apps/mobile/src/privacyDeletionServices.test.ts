/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import type { HealthAdapter, LocalDayRange } from '@tothe100/platform-health'
import { createSyncStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { EdgeFunctionCaller, RpcCaller } from '@tothe100/platform-sync'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createAppDeleteAccountOnServer, createAppDeleteHealthData, createAppWipePhone } from './privacyDeletionServices'
import {
  appLockSettingKey,
  createAppSync,
  finishPendingWipe,
  HealthErasePendingError,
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
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type FakeServer = {
  rpc: RpcCaller
  calls: string[]
  pushEpochs: unknown[]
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
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    calls.push(fn)
    if (offline) throw new Error('network')
    if (fn === 'erase_my_health_data') {
      serverEpoch += 1
      serverErasedAt = '2026-11-30T10:00:05.000Z'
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
      return { data: { accepted: records }, error: null }
    }
    return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null }
  })
  return { rpc, calls, pushEpochs, setOffline: (value) => (offline = value), epoch: () => serverEpoch }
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

    await createAppDeleteHealthData(async () => sync)()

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

    await createAppDeleteHealthData(async () => sync)()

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

    await createAppDeleteHealthData(async () => sync)()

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
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await saveMood(sync, 4)
    const healthErased = jest.fn()
    sync.onHealthErased(healthErased)

    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })

    expect(await sync.checkIns.loadDay(day)).toBeNull()
    expect(healthErased).toHaveBeenCalled()
    expect(await healthState()).toMatchObject({ epoch: '2', pending: null })
  })

  it('a failed phone erase rejects, so the screen can say nothing was changed', async () => {
    const sync = await open()
    await saveMood(sync, 4)
    const failing = { ...sync, healthEraseDeps: async () => ({ ...(await sync.healthEraseDeps()), local: { ...(await sync.healthEraseDeps()).local, erase: async () => Promise.reject(new Error('disk')) } }) }

    await expect(createAppDeleteHealthData(async () => failing)()).rejects.toThrow()
    expect(await sync.checkIns.loadDay(day)).not.toBeNull()
  })
})

// 30 days of fake Health data: 8000 steps a day, and a night of sleep ending at 07:00 every morning.
const thirtyDaysOfHealth = (): HealthAdapter => ({
  platform: 'ios',
  getPermissionStatus: jest.fn(async () => ({ state: 'granted' as const, canRequest: false, grantedDataTypes: ['steps' as const, 'sleep' as const] })),
  requestPermissions: jest.fn(async () => ({ state: 'granted' as const, canRequest: false, grantedDataTypes: ['steps' as const, 'sleep' as const] })),
  readDailySteps: jest.fn(async (range: LocalDayRange) => range.dateKeys.map((date) => ({ date, steps: 8000 }))),
  readSleepSegments: jest.fn(async (range: LocalDayRange) =>
    range.dateKeys.map((date) => {
      const [year, month, dayOfMonth] = date.split('-').map(Number) as [number, number, number]
      return { start: new Date(year, month - 1, dayOfMonth - 1, 23), end: new Date(year, month - 1, dayOfMonth, 7), kind: 'asleep' as const, sourceId: 'watch' }
    }),
  ),
  readDataSources: jest.fn(async () => ({ steps: [{ id: 'phone', name: 'iPhone', isBuiltInDevice: true }], sleep: [] })),
  openSettings: jest.fn(async () => undefined),
})

const rangeOf = (days: number, end: Date): LocalDayRange => {
  const dateKeys = Array.from({ length: days }, (_, index) => {
    const date = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1 - index))
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  })
  return { start: new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1)), end, dateKeys }
}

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

  it('without a delete, every day is read', async () => {
    const sync = await open()
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)
    expect((await adapter.readDailySteps(rangeOf(30, readAt))).every((entry) => entry.steps === 8000)).toBe(true)
  })

  it('a new phone or reinstall (epoch behind) follows the erase before its first read: no past day comes back (R3, R4)', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, now: () => readAt })
    const adapter = createFlooredHealthAdapter(thirtyDaysOfHealth(), sync.healthImportFloor)

    const steps = await adapter.readDailySteps(rangeOf(30, readAt))

    expect(steps.every((entry) => entry.steps === null)).toBe(true)
    expect(await healthState()).toMatchObject({ epoch: '1', importSince: readAt.toISOString() })
  })

  it('signed in, same epoch: the server erase time becomes the floor, asked once per app start', async () => {
    const server = fakeServer({ epoch: 1, erasedAt: deletedAt.toISOString() })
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

  const setup = async ({ invoke = answered(200, { status: 'deleted', pending: [] }), userId = 'user-1' as string | null, isOnline = true } = {}) => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(userId), rpc: server.rpc, invoke }, isOnline: async () => isOnline })
    const wipe = jest.spyOn(sync, 'wipe').mockResolvedValue(undefined)
    const openSync = async () => sync
    return { sync, invoke, wipe, deleteOnServer: createAppDeleteAccountOnServer(openSync), wipePhone: createAppWipePhone(openSync) }
  }

  it('signed in: calls delete-account; the phone wipe is a separate, later step', async () => {
    const { invoke, wipe, deleteOnServer, wipePhone } = await setup()
    expect(await deleteOnServer()).toBe('deleted')
    expect(invoke).toHaveBeenCalledWith('delete-account', {})
    expect(wipe).not.toHaveBeenCalled()
    await wipePhone()
    expect(wipe).toHaveBeenCalledWith('deleteAccount')
  })

  it('without an account (phone-only beta): noAccount, nothing sent', async () => {
    const { invoke, deleteOnServer } = await setup({ userId: null })
    expect(await deleteOnServer()).toBe('noAccount')
    expect(invoke).not.toHaveBeenCalled()
  })

  it('offline before sending: offline, nothing sent (E9)', async () => {
    const { invoke, deleteOnServer } = await setup({ isOnline: false })
    expect(await deleteOnServer()).toBe('offline')
    expect(invoke).not.toHaveBeenCalled()
  })

  it('sent but no answer: unknown, never "nothing was changed" (A14)', async () => {
    const { deleteOnServer } = await setup({ invoke: jest.fn(async () => Promise.reject(new Error('dropped'))) })
    expect(await deleteOnServer()).toBe('unknown')
  })

  it('a server failure rejects, so the phone keeps its data', async () => {
    const { deleteOnServer } = await setup({ invoke: answered(500, { status: 'failed' }) })
    await expect(deleteOnServer()).rejects.toThrow()
  })

  it('the phone wipe also removes the app lock setting and empties the export folder (F12, plan E15)', async () => {
    const secure = new Map<string, string>([[appLockSettingKey, 'on']])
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

