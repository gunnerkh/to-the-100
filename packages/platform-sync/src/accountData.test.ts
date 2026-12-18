import { describe, expect, it, vi } from 'vitest'
import {
  AccountDataError,
  completePendingHealthErase,
  createHealthEraseAwareSync,
  createPrivacyDeletionServices,
  createSupabaseAccountServer,
  deleteAccount,
  deleteHealthData,
  type DeleteAccountDeps,
  followHealthErase,
  type HealthEraseDeps,
  type HealthEraseLocal,
  type HealthEraseServer,
  readHealthImportFloor,
} from './accountData'
import { type RpcCaller, SyncTransportError } from './supabaseTransport'
import type { SyncClient, SyncRunResult } from './types'

const now = new Date('2026-12-01T09:00:00.000Z')
const serverTime = '2026-12-01T09:00:00.500Z'

// The phone's erase state, as platform-storage's createHealthEraseStore keeps it.
const fakeLocal = (initial: Partial<{ healthEpoch: number; serverErasePending: boolean; healthImportSince: string | null }> = {}) => {
  const state = { healthEpoch: 0, serverErasePending: false, healthImportSince: null as string | null, ...initial }
  const erases: { at: string; serverErasePending: boolean }[] = []
  const later = (a: string | null, b: string | null) => (a === null ? b : b === null ? a : Date.parse(a) >= Date.parse(b) ? a : b)
  const local: HealthEraseLocal = {
    erase: async (options) => {
      erases.push(options)
      state.healthImportSince = later(state.healthImportSince, options.at)
      if (options.serverErasePending) state.serverErasePending = true
    },
    getState: async () => ({ ...state }),
    recordServerState: async ({ healthEpoch, healthImportSince }) => {
      state.healthEpoch = healthEpoch
      state.healthImportSince = later(state.healthImportSince, healthImportSince)
      state.serverErasePending = false
    },
  }
  return { local, state, erases }
}

const fakeServer = (options: { offline?: boolean; epoch?: number; erasedAt?: string | null } = {}) => {
  let epoch = options.epoch ?? 0
  let erasedAt = options.erasedAt ?? null
  let offline = options.offline ?? false
  const server: HealthEraseServer = {
    erase: async () => {
      if (offline) throw new AccountDataError('offline')
      epoch += 1
      erasedAt = serverTime
      return epoch
    },
    status: async () => {
      if (offline) throw new AccountDataError('offline')
      return { healthEpoch: epoch, erasedAt }
    },
  }
  return { server, goOnline: () => (offline = false), epoch: () => epoch }
}

const deps = (local: HealthEraseLocal, server: HealthEraseServer | null): HealthEraseDeps => ({ local, server, now: () => now })

// For the account deletion tests without receipts: the status endpoint and the registration are never used.
const noStatus = {
  registerDeletion: async (): Promise<void> => {
    throw new Error('registerDeletion is not used without receipts')
  },
  cancelDeletion: async (): Promise<void> => {
    throw new Error('cancelDeletion is not used without receipts')
  },
  deletionStatus: async (): Promise<'not_found'> => {
    throw new Error('deletionStatus is not used without receipts')
  },
}

describe('deleteHealthData', () => {
  it('erases the phone, then the server, and keeps the server erase time as the import floor', async () => {
    const { local, state, erases } = fakeLocal()
    const { server } = fakeServer()
    expect(await deleteHealthData(deps(local, server))).toEqual({
      status: 'erased',
      server: 'erased',
      healthImportSince: serverTime,
      healthEpoch: 1,
    })
    expect(erases).toEqual([{ at: now.toISOString(), serverErasePending: true }])
    expect(state.serverErasePending).toBe(false)
  })

  it('offline: the phone erase stands, the server erase stays pending and blocks sync (E2)', async () => {
    const { local, state } = fakeLocal()
    const { server, goOnline } = fakeServer({ offline: true })
    expect(await deleteHealthData(deps(local, server))).toMatchObject({ server: 'pending', healthImportSince: now.toISOString(), healthEpoch: 0 })
    expect(state.serverErasePending).toBe(true)

    const client: SyncClient = { sync: vi.fn() }
    expect(await createHealthEraseAwareSync(client, deps(local, server)).sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(client.sync).not.toHaveBeenCalled()

    goOnline()
    expect(await completePendingHealthErase(deps(local, server))).toBe('done')
    expect(state).toMatchObject({ healthEpoch: 1, serverErasePending: false, healthImportSince: serverTime })
  })

  it('without an account: phone erase only, no pending flag (E16)', async () => {
    const { local, erases } = fakeLocal()
    expect(await deleteHealthData(deps(local, null))).toEqual({
      status: 'erased',
      server: 'noAccount',
      healthImportSince: now.toISOString(),
      healthEpoch: 0,
    })
    expect(erases[0]?.serverErasePending).toBe(false)
  })

  it('a failure of the phone erase stops before the server is asked (all or nothing, E3)', async () => {
    const { local } = fakeLocal()
    const { server, epoch } = fakeServer()
    local.erase = async () => {
      throw new Error('disk full')
    }
    await expect(deleteHealthData(deps(local, server))).rejects.toThrow('disk full')
    expect(epoch()).toBe(0)
  })
})

describe('another phone erased (E4)', () => {
  const failedWith = (error: unknown): SyncRunResult => ({
    status: 'failed',
    phase: 'push',
    table: 'checkins',
    error,
    pushed: 0,
    written: 0,
    rejected: [],
    parked: [],
    rekeyed: [],
    dropped: [],
    reconciled: [],
    discarded: [],
    heldBack: [],
  })

  it('a health_erased answer erases this phone without a pending flag, stores the epoch and syncs again', async () => {
    const { local, state, erases } = fakeLocal()
    const { server } = fakeServer({ epoch: 2, erasedAt: '2026-11-30T08:00:00.000Z' })
    const complete: SyncRunResult = { ...failedWith(null), status: 'complete' } as SyncRunResult
    const client: SyncClient = {
      sync: vi
        .fn<SyncClient['sync']>()
        .mockResolvedValueOnce(failedWith(new SyncTransportError('healthErased', 'PT409', 2)))
        .mockResolvedValueOnce(complete),
    }
    expect(await createHealthEraseAwareSync(client, deps(local, server)).sync()).toBe(complete)
    expect(erases).toEqual([{ at: now.toISOString(), serverErasePending: false }])
    expect(state.healthEpoch).toBe(2)
    expect(client.sync).toHaveBeenCalledTimes(2)
  })

  it('other failures are returned as they are', async () => {
    const { local, erases } = fakeLocal()
    const result = failedWith(new SyncTransportError('server', undefined))
    const client: SyncClient = { sync: vi.fn(async () => result) }
    expect(await createHealthEraseAwareSync(client, deps(local, fakeServer().server)).sync()).toBe(result)
    expect(erases).toEqual([])
  })

  it('followHealthErase keeps the server epoch when status is unreachable', async () => {
    const { local, state } = fakeLocal()
    await followHealthErase(deps(local, fakeServer({ offline: true }).server), 5)
    expect(state.healthEpoch).toBe(5)
  })
})

describe('readHealthImportFloor (decision 53; Dr. Fatima R3/R4)', () => {
  it('a new phone or reinstall takes the server erase time, and erases if the server epoch is ahead', async () => {
    const { local, state, erases } = fakeLocal()
    const { server } = fakeServer({ epoch: 1, erasedAt: '2026-11-20T10:00:00.000Z' })
    const floor = await readHealthImportFloor(deps(local, server))
    expect(floor).toEqual({ canReadHealth: true, healthImportSince: now.toISOString() })
    expect(erases).toHaveLength(1)
    expect(state.healthEpoch).toBe(1)
  })

  it('keeps the later of the phone and the server floor', async () => {
    const { local } = fakeLocal({ healthEpoch: 1, healthImportSince: '2026-11-10T00:00:00.000Z' })
    const { server } = fakeServer({ epoch: 1, erasedAt: '2026-11-20T00:00:00.000Z' })
    expect(await readHealthImportFloor(deps(local, server))).toEqual({ canReadHealth: true, healthImportSince: '2026-11-20T00:00:00.000Z' })
  })

  it('offline: no Health reads, so no deleted day can come back', async () => {
    const { local } = fakeLocal()
    expect(await readHealthImportFloor(deps(local, fakeServer({ offline: true }).server))).toEqual({ canReadHealth: false, reason: 'offline' })
  })

  it('no erase anywhere: Health may be read without a floor; without an account, the phone floor only', async () => {
    expect(await readHealthImportFloor(deps(fakeLocal().local, fakeServer().server))).toEqual({ canReadHealth: true, healthImportSince: null })
    const { local } = fakeLocal({ healthImportSince: '2026-11-01T00:00:00.000Z' })
    expect(await readHealthImportFloor(deps(local, null))).toEqual({ canReadHealth: true, healthImportSince: '2026-11-01T00:00:00.000Z' })
  })
})

describe('deleteAccount', () => {
  const setup = (overrides: Partial<DeleteAccountDeps> = {}) => {
    const calls: string[] = []
    const accountDeps: DeleteAccountDeps = {
      server: {
        ...noStatus,
        deleteAccount: async ({ appleAuthorizationCode }) => {
          calls.push(`server:${appleAuthorizationCode ?? 'none'}`)
          return { pending: [] }
        },
      },
      isOnline: async () => true,
      wipe: async () => void calls.push('wipe'),
      ...overrides,
    }
    return { accountDeps, calls }
  }

  it('deletes on the server first, then wipes the phone', async () => {
    const { accountDeps, calls } = setup()
    expect(await deleteAccount(accountDeps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(calls).toEqual(['server:none', 'wipe'])
  })

  it('sends a fresh Apple code for Sign in with Apple users; closing the sheet changes nothing', async () => {
    const { accountDeps, calls } = setup({ appleReauthorize: async () => 'apple-code' })
    await deleteAccount(accountDeps)
    expect(calls).toEqual(['server:apple-code', 'wipe'])

    const cancelled = setup({ appleReauthorize: async () => null })
    expect(await deleteAccount(cancelled.accountDeps)).toEqual({ status: 'cancelled' })
    expect(cancelled.calls).toEqual([])
  })

  it('offline or a failed server call: nothing on the phone is deleted (E9)', async () => {
    const offline = setup({ isOnline: async () => false })
    expect(await deleteAccount(offline.accountDeps)).toEqual({ status: 'offline' })
    expect(offline.calls).toEqual([])

    for (const [kind, expected] of [
      ['offline', { status: 'offline' }],
      ['auth', { status: 'failed', reason: 'auth' }],
      ['server', { status: 'failed', reason: 'server' }],
    ] as const) {
      const failing = setup({
        server: {
          ...noStatus,
          deleteAccount: async () => {
            throw new AccountDataError(kind)
          },
        },
      })
      expect(await deleteAccount(failing.accountDeps)).toEqual(expected)
      expect(failing.calls).toEqual([])
    }
  })

  it('without an account (phone-only beta): the wipe only', async () => {
    const { accountDeps, calls } = setup({ server: null })
    expect(await deleteAccount(accountDeps)).toEqual({ status: 'deleted', serverPending: [] })
    expect(calls).toEqual(['wipe'])
  })

  it('passes on the steps the server will retry (E8)', async () => {
    const { accountDeps } = setup({ server: { ...noStatus, deleteAccount: async () => ({ pending: ['revenuecat'] }) } })
    expect(await deleteAccount(accountDeps)).toEqual({ status: 'deleted', serverPending: ['revenuecat'] })
  })
})

describe('createPrivacyDeletionServices (the shapes apps/mobile injects)', () => {
  const accountServer = (fail?: 'offline' | 'server') => ({
    ...noStatus,
    deleteAccount: async () => {
      if (fail) throw new AccountDataError(fail)
      return { pending: [] }
    },
  })
  const services = (account: Partial<Omit<DeleteAccountDeps, 'wipe'>> = {}) =>
    createPrivacyDeletionServices({
      health: deps(fakeLocal().local, null),
      account: { server: accountServer(), isOnline: async () => true, ...account },
    })

  it('deleteHealthData resolves to nothing once the phone erase is done', async () => {
    await expect(services().deleteHealthData()).resolves.toBeUndefined()
  })

  it('deleteAccountOnServer answers deleted, noAccount or offline, and throws when nothing was deleted', async () => {
    expect(await services().deleteAccountOnServer()).toBe('deleted')
    expect(await services({ server: null }).deleteAccountOnServer()).toBe('noAccount')
    expect(await services({ isOnline: async () => false }).deleteAccountOnServer()).toBe('offline')
    expect(await services({ server: accountServer('offline') }).deleteAccountOnServer()).toBe('offline')
    await expect(services({ server: accountServer('server') }).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'server' })
    await expect(services({ appleReauthorize: async () => null }).deleteAccountOnServer()).rejects.toMatchObject({ kind: 'cancelled' })
  })
})

describe('createSupabaseAccountServer', () => {
  const rpcAnswering = (answers: Record<string, Awaited<ReturnType<RpcCaller>>>): RpcCaller =>
    vi.fn(async (fn) => {
      const answer = answers[fn]
      if (!answer) throw new Error(`unexpected ${fn}`)
      return answer
    })

  it('calls erase_my_health_data and health_erase_status', async () => {
    const rpc = rpcAnswering({
      erase_my_health_data: { data: 2, error: null },
      health_erase_status: { data: [{ epoch: 2, erased_at: serverTime }], error: null },
    })
    const server = createSupabaseAccountServer({ rpc, invoke: vi.fn() })
    expect(await server.erase()).toBe(2)
    expect(await server.status()).toEqual({ healthEpoch: 2, erasedAt: serverTime })
    expect(rpc).toHaveBeenCalledWith('erase_my_health_data', {})
  })

  it('maps failures to offline, auth, server and response', async () => {
    const thrown: RpcCaller = async () => {
      throw new TypeError('Network request failed')
    }
    await expect(createSupabaseAccountServer({ rpc: thrown, invoke: vi.fn() }).erase()).rejects.toMatchObject({ kind: 'offline' })
    const denied = rpcAnswering({ erase_my_health_data: { data: null, error: { code: '42501' } } })
    await expect(createSupabaseAccountServer({ rpc: denied, invoke: vi.fn() }).erase()).rejects.toMatchObject({ kind: 'auth' })
    const odd = rpcAnswering({ health_erase_status: { data: [{ epoch: 'x' }], error: null } })
    await expect(createSupabaseAccountServer({ rpc: odd, invoke: vi.fn() }).status()).rejects.toMatchObject({ kind: 'response' })
  })

  it('invokes delete-account with the Apple code only when there is one', async () => {
    const invoke = vi.fn(async () => ({ status: 200, data: { status: 'deleted', pending: ['apple', 'unknown'] } }))
    const server = createSupabaseAccountServer({ rpc: vi.fn(), invoke })
    expect(await server.deleteAccount({ appleAuthorizationCode: 'c' })).toEqual({ pending: ['apple'] })
    await server.deleteAccount({ appleAuthorizationCode: null })
    expect(invoke).toHaveBeenNthCalledWith(1, 'delete-account', { appleAuthorizationCode: 'c' })
    expect(invoke).toHaveBeenNthCalledWith(2, 'delete-account', {})
  })

  it('maps delete-account answers: 401 auth, 503 server, thrown offline', async () => {
    const answering = (status: number) => createSupabaseAccountServer({ rpc: vi.fn(), invoke: async () => ({ status, data: { status: 'x' } }) })
    await expect(answering(401).deleteAccount({ appleAuthorizationCode: null })).rejects.toMatchObject({ kind: 'auth' })
    await expect(answering(503).deleteAccount({ appleAuthorizationCode: null })).rejects.toMatchObject({ kind: 'server' })
    const thrown = createSupabaseAccountServer({
      rpc: vi.fn(),
      invoke: async () => {
        throw new TypeError('offline')
      },
    })
    await expect(thrown.deleteAccount({ appleAuthorizationCode: null })).rejects.toMatchObject({ kind: 'offline' })
  })
})
