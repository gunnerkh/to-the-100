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
  type HealthEraseRequest,
  type HealthEraseServer,
  readHealthImportFloor,
} from './accountData'
import { type RpcCaller, SyncTransportError } from './supabaseTransport'
import type { SyncClient, SyncRunResult } from './types'

const now = new Date('2026-12-01T09:00:00.000Z')
const serverTime = '2026-12-01T09:00:00.500Z'

// The phone's erase state, as platform-storage's createHealthEraseStore keeps it.
const fakeLocal = (initial: Partial<{ healthEpoch: number; serverErasePending: boolean; healthImportSince: string | null; requestedAt: string | null; isCarried: boolean; isNewToAccount: boolean }> = {}) => {
  const { requestedAt: initialRequestedAt = null, isCarried = false, isNewToAccount = false, ...initialState } = initial
  let isTakeOverPending = isNewToAccount
  const takenOver: { healthEpoch: number; erasedAt: string | null }[] = []
  const state = { healthEpoch: 0, serverErasePending: false, healthImportSince: null as string | null, ...initialState }
  let requestedAt = initialRequestedAt
  let requests = 0
  let requestId = state.serverErasePending ? 'request-0' : null
  const erases: { at: string; serverErasePending: boolean }[] = []
  const later = (a: string | null, b: string | null) => (a === null ? b : b === null ? a : Date.parse(a) >= Date.parse(b) ? a : b)
  const local: HealthEraseLocal = {
    erase: async ({ followedEpoch, ...options }) => {
      if (followedEpoch !== undefined) {
        if (state.healthEpoch >= followedEpoch) return
        state.healthEpoch = followedEpoch
      }
      erases.push(options)
      state.healthImportSince = later(state.healthImportSince, options.at)
      if (!options.serverErasePending) return
      state.serverErasePending = true
      requests += 1
      requestId = `request-${requests}`
      requestedAt = options.at
    },
    getState: async () => ({ ...state }),
    pendingRequest: async () => (requestId === null ? null : { requestId, knownEpoch: state.healthEpoch, requestedAt, isCarried }),
    recordServerState: async ({ healthEpoch, healthImportSince, requestId: answered }) => {
      state.healthEpoch = Math.max(state.healthEpoch, healthEpoch)
      state.healthImportSince = later(state.healthImportSince, healthImportSince)
      if (answered === undefined || answered !== requestId) return
      state.serverErasePending = false
      requestId = null
    },
    isTakeOverPending: async () => isTakeOverPending,
    takeOverErase: async (taken) => {
      if (!isTakeOverPending || state.serverErasePending) return
      isTakeOverPending = false
      takenOver.push(taken)
      state.healthEpoch = Math.max(state.healthEpoch, taken.healthEpoch)
      state.healthImportSince = later(state.healthImportSince, taken.erasedAt)
    },
  }
  return { local, state, erases, takenOver }
}

const fakeServer = (options: { offline?: boolean; epoch?: number; erasedAt?: string | null } = {}) => {
  let epoch = options.epoch ?? 0
  let erasedAt = options.erasedAt ?? null
  let offline = options.offline ?? false
  const sent: HealthEraseRequest[] = []
  const requestIds: string[] = []
  const ran = new Map<string, number>()
  const server: HealthEraseServer = {
    erase: async (request) => {
      const { requestId } = request
      sent.push(request)
      requestIds.push(requestId)
      if (offline) throw new AccountDataError('offline')
      const before = ran.get(requestId)
      if (before !== undefined) return before
      epoch += 1
      erasedAt = serverTime
      ran.set(requestId, epoch)
      return epoch
    },
    status: async () => {
      if (offline) throw new AccountDataError('offline')
      return { healthEpoch: epoch, erasedAt }
    },
  }
  return { server, goOnline: () => (offline = false), epoch: () => epoch, requestIds, sent }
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

  // RF-184: only an erase that deleted nothing may look failed.
  it('the phone is erased but the server’s answer can’t be stored: erased, with the server part still pending', async () => {
    const { local, state } = fakeLocal()
    const { server } = fakeServer()
    const full = async () => Promise.reject(new Error('disk full'))
    expect(await deleteHealthData(deps({ ...local, recordServerState: full }, server))).toMatchObject({ status: 'erased', server: 'pending' })
    expect(state.serverErasePending).toBe(true)
    expect(await deleteHealthData(deps({ ...local, getState: full }, null))).toMatchObject({ status: 'erased', server: 'noAccount' })
  })

  it('rejects when the phone erase itself fails, and asks the server nothing', async () => {
    const { server, sent } = fakeServer()
    const local = { ...fakeLocal().local, erase: async () => Promise.reject(new Error('disk full')) }
    await expect(deleteHealthData(deps(local, server))).rejects.toThrow('disk full')
    expect(sent).toEqual([])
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
    skipped: {},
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

  // RF-131: an erase on this phone stopped the pass.
  it('runs a pass stopped by an erase again, at most twice, and sends the waiting erase first', async () => {
    const { local, state } = fakeLocal()
    const { server, epoch } = fakeServer()
    const stop = new Error('erased')
    const isOutdatedPass = (error: unknown) => error === stop
    const complete: SyncRunResult = { ...failedWith(null), status: 'complete' } as SyncRunResult
    const pendingAtStart: boolean[] = []
    const client: SyncClient = {
      sync: vi.fn(async () => {
        pendingAtStart.push(state.serverErasePending)
        if (pendingAtStart.length > 1) return complete
        await local.erase({ at: now.toISOString(), serverErasePending: true })
        throw stop
      }),
    }
    expect(await createHealthEraseAwareSync(client, deps(local, server), { isOutdatedPass }).sync()).toBe(complete)
    expect(pendingAtStart).toEqual([false, false])
    expect(epoch()).toBe(1)

    const always: SyncClient = { sync: vi.fn(async () => Promise.reject(stop)) }
    await expect(createHealthEraseAwareSync(always, deps(local, server), { isOutdatedPass }).sync()).rejects.toBe(stop)
    expect(always.sync).toHaveBeenCalledTimes(3)
  })

  it('stays blocked when the erase that stopped the pass can not reach the server; any other error is thrown as it is', async () => {
    const { local } = fakeLocal()
    const { server } = fakeServer({ offline: true })
    const client: SyncClient = {
      sync: vi.fn(async () => {
        await local.erase({ at: now.toISOString(), serverErasePending: true })
        throw new Error('erased')
      }),
    }
    const blocked = createHealthEraseAwareSync(client, deps(local, server), { isOutdatedPass: () => true })
    expect(await blocked.sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(client.sync).toHaveBeenCalledTimes(1)

    const broken: SyncClient = { sync: vi.fn(async () => Promise.reject(new Error('disk full'))) }
    await expect(createHealthEraseAwareSync(broken, deps(fakeLocal().local, fakeServer().server)).sync()).rejects.toThrow('disk full')
    expect(broken.sync).toHaveBeenCalledTimes(1)
  })

  it('an erase newer than the followed one is not marked as followed; the next Health read follows it', async () => {
    const { local, state, erases } = fakeLocal()
    const { server } = fakeServer({ epoch: 2, erasedAt: serverTime })
    expect(await followHealthErase(deps(local, server), 1)).toBe(true)
    expect(state.healthEpoch).toBe(1)
    await readHealthImportFloor(deps(local, server))
    expect(state.healthEpoch).toBe(2)
    expect(erases).toHaveLength(2)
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

// RF-129: a health erase deletes only once.
describe('one server erase per request', () => {
  const heldServer = (server: HealthEraseServer) => {
    const releases: (() => void)[] = []
    const held: HealthEraseServer = {
      ...server,
      erase: async (request) => {
        await new Promise<void>((resolve) => releases.push(resolve))
        return server.erase(request)
      },
    }
    return { held, releases }
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

  it('a retry sends the same id; a new tap sends a new one', async () => {
    const { local } = fakeLocal()
    const { server, goOnline, requestIds, epoch } = fakeServer({ offline: true })
    await deleteHealthData(deps(local, server))
    await completePendingHealthErase(deps(local, server))
    goOnline()
    await completePendingHealthErase(deps(local, server))
    expect(requestIds).toEqual(['request-1', 'request-1', 'request-1'])
    await deleteHealthData(deps(local, server))
    expect(requestIds.at(-1)).toBe('request-2')
    expect(epoch()).toBe(2)
  })

  it('two at once: only one call is on its way, and the second finds nothing left to send', async () => {
    const { local, state } = fakeLocal({ serverErasePending: true })
    const { server, requestIds } = fakeServer()
    const { held, releases } = heldServer(server)
    const both = Promise.all([completePendingHealthErase(deps(local, held)), completePendingHealthErase(deps(local, held))])
    await settle()
    expect(releases).toHaveLength(1)
    releases[0]?.()
    expect(await both).toEqual(['done', 'nothingPending'])
    expect(requestIds).toEqual(['request-0'])
    expect(state).toMatchObject({ healthEpoch: 1, serverErasePending: false })
  })

  it('a new tap while an erase is on its way: the first answer does not end it, and it is sent next', async () => {
    const { local, state } = fakeLocal({ serverErasePending: true })
    const { server, requestIds } = fakeServer()
    const { held, releases } = heldServer(server)
    const first = completePendingHealthErase(deps(local, held))
    await settle()
    const tap = deleteHealthData(deps(local, held))
    await settle()
    releases[0]?.()
    await settle()
    expect(state.serverErasePending).toBe(true)
    releases[1]?.()
    expect(await first).toBe('done')
    expect(await tap).toMatchObject({ server: 'erased', healthEpoch: 2 })
    expect(requestIds).toEqual(['request-0', 'request-1'])
  })

  it('a failed call does not hold up the next one', async () => {
    const { local } = fakeLocal({ serverErasePending: true })
    const { server, goOnline } = fakeServer({ offline: true })
    expect(await completePendingHealthErase(deps(local, server))).toBe('failed')
    goOnline()
    expect(await completePendingHealthErase(deps(local, server))).toBe('done')
  })

  it('the database got its owner while the erase waited for a sign-in: pending, not "no account"', async () => {
    const { local } = fakeLocal()
    const bound: HealthEraseLocal = { ...local, erase: (options) => local.erase({ ...options, serverErasePending: true }) }
    expect(await deleteHealthData(deps(bound, null))).toMatchObject({ server: 'pending' })
  })

  it('sends the epoch it knew and how long ago the tap was; no age when the tap time is not known (RF-132)', async () => {
    const { server, sent } = fakeServer()
    const sendWith = (requestedAt: string | null) =>
      completePendingHealthErase(deps(fakeLocal({ serverErasePending: true, healthEpoch: 3, requestedAt }).local, server))
    await sendWith('2026-12-01T08:00:00.000Z')
    await sendWith('2026-12-01T10:00:00.000Z')
    await sendWith(null)
    await sendWith('')
    expect(sent.map(({ knownEpoch, ageMs }) => [knownEpoch, ageMs])).toEqual([[3, 3_600_000], [3, -3_600_000], [3, null], [3, null]])
  })

  // RF-132: the server skipped the request because a later erase ran; it answers the known epoch.
  const skipping = (status: HealthEraseServer['status']): HealthEraseServer => ({ erase: async ({ knownEpoch }) => knownEpoch, status })

  it('an erase carried over a sign-out takes the current epoch: the new setup is not erased', async () => {
    const { local, state, erases } = fakeLocal({ serverErasePending: true, isCarried: true })
    const server = skipping(async () => ({ healthEpoch: 2, erasedAt: serverTime }))
    expect(await readHealthImportFloor(deps(local, server))).toEqual({ canReadHealth: true, healthImportSince: serverTime })
    expect(state).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    expect(erases).toEqual([])
  })

  it('a carried erase waits for the current epoch when the status can’t be read', async () => {
    const { local, state, erases } = fakeLocal({ serverErasePending: true, isCarried: true })
    const server = skipping(async () => {
      throw new AccountDataError('offline')
    })
    expect(await completePendingHealthErase(deps(local, server))).toBe('failed')
    expect(state).toMatchObject({ healthEpoch: 0, serverErasePending: true })
    expect(erases).toEqual([])
  })

  it('an ordinary skipped erase ends, and this phone then follows the later one, once', async () => {
    const { local, state, erases } = fakeLocal({ serverErasePending: true })
    const server = skipping(async () => ({ healthEpoch: 2, erasedAt: serverTime }))
    await readHealthImportFloor(deps(local, server))
    await readHealthImportFloor(deps(local, server))
    expect(erases).toEqual([{ at: now.toISOString(), serverErasePending: false }])
    expect(state).toMatchObject({ healthEpoch: 2, serverErasePending: false })
  })

  it('following another phone sends this phone’s own erase first, and does not erase it again', async () => {
    const { local, erases } = fakeLocal({ serverErasePending: true })
    expect(await followHealthErase(deps(local, fakeServer({ epoch: 1 }).server), 1)).toBe(true)
    expect(erases).toEqual([])
    const waiting = fakeLocal({ serverErasePending: true })
    expect(await followHealthErase(deps(waiting.local, fakeServer({ offline: true }).server), 1)).toBe(false)
    expect(waiting.erases).toEqual([])
    expect(waiting.state.serverErasePending).toBe(true)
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

  // RF-129 (c): this phone's own erase waits for the server, and another phone's erase put the server's epoch ahead.
  it('a pending erase is sent first: this phone is not erased again, so what was added after the tap stays', async () => {
    const { local, state, erases } = fakeLocal({ serverErasePending: true, healthImportSince: '2026-11-30T10:00:00.000Z' })
    const { server, epoch } = fakeServer({ epoch: 1, erasedAt: '2026-11-30T12:00:00.000Z' })
    expect(await readHealthImportFloor(deps(local, server))).toMatchObject({ canReadHealth: true })
    expect(erases).toEqual([])
    expect(state).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    expect(epoch()).toBe(2)
  })

  it('a pending erase the server does not take: no Health yet, and the request is kept', async () => {
    const { local, state, erases } = fakeLocal({ serverErasePending: true })
    const { server } = fakeServer({ epoch: 1, erasedAt: '2026-11-30T12:00:00.000Z' })
    const refusing: HealthEraseServer = {
      ...server,
      erase: async () => {
        throw new AccountDataError('server')
      },
    }
    expect(await readHealthImportFloor(deps(local, refusing))).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(erases).toEqual([])
    expect(state.serverErasePending).toBe(true)
  })

  it('a pending erase the server does not take, and no erase from another phone: no Health yet either', async () => {
    const { local, state } = fakeLocal({ serverErasePending: true })
    const refusing: HealthEraseServer = {
      ...fakeServer().server,
      erase: async () => {
        throw new AccountDataError('server')
      },
    }
    expect(await readHealthImportFloor(deps(local, refusing))).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(state.serverErasePending).toBe(true)
  })

  it('no erase anywhere: Health may be read without a floor; without an account, the phone floor only', async () => {
    expect(await readHealthImportFloor(deps(fakeLocal().local, fakeServer().server))).toEqual({ canReadHealth: true, healthImportSince: null })
    const { local } = fakeLocal({ healthImportSince: '2026-11-01T00:00:00.000Z' })
    expect(await readHealthImportFloor(deps(local, null))).toEqual({ canReadHealth: true, healthImportSince: '2026-11-01T00:00:00.000Z' })
  })
})

// RF-134: this phone's database never belonged to the account before the sign-in.
describe('a phone new to the account takes an earlier erase over', () => {
  const erasedAt = '2026-01-15T10:00:00.000Z'
  const complete = { status: 'complete' } as SyncRunResult

  it('before the first sync: nothing is erased, and the pass starts with the server epoch', async () => {
    const { local, state, erases, takenOver } = fakeLocal({ isNewToAccount: true })
    const epochAtStart: number[] = []
    const client: SyncClient = {
      sync: vi.fn(async () => {
        epochAtStart.push(state.healthEpoch)
        return complete
      }),
    }
    const sync = createHealthEraseAwareSync(client, deps(local, fakeServer({ epoch: 3, erasedAt }).server))
    expect(await sync.sync()).toBe(complete)
    expect(await sync.sync()).toBe(complete)
    expect(epochAtStart).toEqual([3, 3])
    expect(takenOver).toEqual([{ healthEpoch: 3, erasedAt }])
    expect(erases).toEqual([])
  })

  it('before the first Health read: the same, and the server erase time is the floor', async () => {
    const { local, state, erases } = fakeLocal({ isNewToAccount: true })
    const { server } = fakeServer({ epoch: 3, erasedAt })
    expect(await readHealthImportFloor(deps(local, server))).toEqual({ canReadHealth: true, healthImportSince: erasedAt })
    expect(state.healthEpoch).toBe(3)
    expect(erases).toEqual([])
  })

  it('the status can’t be read: nothing syncs and Health is not read, until it can', async () => {
    const { local, takenOver } = fakeLocal({ isNewToAccount: true })
    const { server, goOnline } = fakeServer({ offline: true, epoch: 3, erasedAt })
    const client: SyncClient = { sync: vi.fn(async () => complete) }
    const sync = createHealthEraseAwareSync(client, deps(local, server))
    expect(await sync.sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(await readHealthImportFloor(deps(local, server))).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(client.sync).not.toHaveBeenCalled()
    expect(takenOver).toEqual([])
    goOnline()
    expect(await sync.sync()).toBe(complete)
    expect(takenOver).toHaveLength(1)
  })

  it('a waiting erase of its own is sent first', async () => {
    const { local, erases, takenOver } = fakeLocal({ isNewToAccount: true, serverErasePending: true, isCarried: true })
    const { server, requestIds } = fakeServer({ epoch: 3, erasedAt })
    await createHealthEraseAwareSync({ sync: async () => complete }, deps(local, server)).sync()
    expect(requestIds).toEqual(['request-0'])
    expect(takenOver).toEqual([{ healthEpoch: 4, erasedAt: serverTime }])
    expect(erases).toEqual([])
  })

  it('an erase tapped here during the status call: no Health yet, and that erase is sent first', async () => {
    const { local, takenOver } = fakeLocal({ isNewToAccount: true })
    const { server } = fakeServer({ epoch: 3, erasedAt })
    const tapping: HealthEraseServer = {
      ...server,
      status: async () => {
        await local.erase({ at: now.toISOString(), serverErasePending: true })
        return server.status()
      },
    }
    expect(await readHealthImportFloor(deps(local, tapping))).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(takenOver).toEqual([])
    await readHealthImportFloor(deps(local, server))
    expect(takenOver).toEqual([{ healthEpoch: 4, erasedAt: serverTime }])
  })

  it('an erase on another phone after that is followed', async () => {
    const { local, erases } = fakeLocal({ isNewToAccount: true })
    await readHealthImportFloor(deps(local, fakeServer({ epoch: 3, erasedAt }).server))
    await readHealthImportFloor(deps(local, fakeServer({ epoch: 4, erasedAt: serverTime }).server))
    expect(erases).toEqual([{ at: now.toISOString(), serverErasePending: false }])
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
    expect(await server.erase({ requestId: 'request-1', knownEpoch: 1, ageMs: 60_000 })).toBe(2)
    expect(await server.status()).toEqual({ healthEpoch: 2, erasedAt: serverTime })
    expect(rpc).toHaveBeenCalledWith('erase_my_health_data', { p_request_id: 'request-1', p_known_epoch: 1, p_age_ms: 60_000 })
  })

  it('maps failures to offline, auth, server and response', async () => {
    const thrown: RpcCaller = async () => {
      throw new TypeError('Network request failed')
    }
    await expect(createSupabaseAccountServer({ rpc: thrown, invoke: vi.fn() }).erase({ requestId: 'request-1', knownEpoch: 0, ageMs: null })).rejects.toMatchObject({ kind: 'offline' })
    const denied = rpcAnswering({ erase_my_health_data: { data: null, error: { code: '42501' } } })
    await expect(createSupabaseAccountServer({ rpc: denied, invoke: vi.fn() }).erase({ requestId: 'request-1', knownEpoch: 0, ageMs: null })).rejects.toMatchObject({ kind: 'auth' })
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

// RF-161: a pass without health tables, which the server never answers with `health_erased`.
describe('a pass that asks for an erase on another phone first', () => {
  const erasedAt = '2026-11-30T10:00:00.000Z'
  const summary = { pushed: 1, written: 0, rejected: [], parked: [], rekeyed: [], dropped: [], reconciled: [], discarded: [], heldBack: [], skipped: {} }
  const complete: SyncRunResult = { ...summary, status: 'complete' }
  const open = (local: HealthEraseLocal, server: HealthEraseServer | null, sent: SyncRunResult = complete) => {
    const client = { sync: vi.fn(async () => complete) }
    const sendOnly = { sync: vi.fn(async () => sent) }
    return { client, sendOnly, sync: createHealthEraseAwareSync(client, deps(local, server), { sendOnly, hasHealthTables: false }) }
  }

  it('erases here before the pass, once', async () => {
    const { local, state, erases } = fakeLocal({ healthEpoch: 1 })
    const { client, sendOnly, sync } = open(local, fakeServer({ epoch: 2, erasedAt }).server)
    client.sync.mockImplementation(async () => {
      expect(erases).toHaveLength(1)
      return complete
    })
    expect(await sync.sync()).toBe(complete)
    expect(await sync.sync()).toBe(complete)
    expect(erases).toEqual([{ at: now.toISOString(), serverErasePending: false }])
    expect(state).toMatchObject({ healthEpoch: 2, serverErasePending: false })
    expect(client.sync).toHaveBeenCalledTimes(2)
    expect(sendOnly.sync).not.toHaveBeenCalled()
  })

  it.each([false, true])('no answer: what waits is sent, nothing is fetched or erased, and the pass can be retried (new to the account: %s)', async (isNewToAccount) => {
    const { local, erases, takenOver } = fakeLocal({ isNewToAccount })
    const { client, sendOnly, sync } = open(local, fakeServer({ offline: true, epoch: 2, erasedAt }).server)
    expect(await sync.sync()).toEqual({ ...summary, status: 'failed', phase: 'pull', table: 'user_settings', error: new AccountDataError('offline') })
    expect(sendOnly.sync).toHaveBeenCalledTimes(1)
    expect(client.sync).not.toHaveBeenCalled()
    expect([...erases, ...takenOver]).toEqual([])
  })

  it('no answer, and the sending fails too: its own failure is returned', async () => {
    const failed: SyncRunResult = { ...summary, status: 'failed', phase: 'push', table: 'consents', error: new SyncTransportError('auth', undefined) }
    const { sync } = open(fakeLocal().local, fakeServer({ offline: true }).server, failed)
    expect(await sync.sync()).toBe(failed)
  })

  it('an erase of this phone goes first; while the server has not taken it, nothing is asked and only what waits is sent', async () => {
    const { local } = fakeLocal({ serverErasePending: true })
    const { server } = fakeServer({ offline: true })
    const status = vi.spyOn(server, 'status')
    const { client, sendOnly, sync } = open(local, server)
    expect(await sync.sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(status).not.toHaveBeenCalled()
    expect(client.sync).not.toHaveBeenCalled()
    expect(sendOnly.sync).toHaveBeenCalledTimes(1)
  })

  it.each([true, false])('RF-136: a waiting erase goes first, then only `sendOnly` runs, and the pass stays blocked (health tables: %s)', async (hasHealthTables) => {
    const order: string[] = []
    const { local } = fakeLocal({ serverErasePending: true })
    const { server } = fakeServer({ offline: true })
    vi.spyOn(server, 'erase').mockImplementation(async () => {
      order.push('erase')
      throw new AccountDataError('offline')
    })
    const stop = new Error('erased')
    const sendOnly = {
      sync: vi.fn(async () => {
        order.push('send')
        return complete
      }),
    }
    const client = { sync: vi.fn(async () => complete) }
    const sync = createHealthEraseAwareSync(client, deps(local, server), { sendOnly, hasHealthTables, isOutdatedPass: (error) => error === stop })
    const blocked = { status: 'blocked', reason: 'healthErasePending' }
    expect(await sync.sync()).toEqual(blocked)
    expect(order).toEqual(['erase', 'send'])
    // Deleted once more during the sending.
    sendOnly.sync.mockRejectedValueOnce(stop)
    expect(await sync.sync()).toEqual(blocked)
    sendOnly.sync.mockRejectedValueOnce(new Error('disk full'))
    await expect(sync.sync()).rejects.toThrow('disk full')
    expect(client.sync).not.toHaveBeenCalled()
  })

  it('a phone new to the account takes the erase over instead', async () => {
    const { local, erases, takenOver } = fakeLocal({ isNewToAccount: true })
    const { sync } = open(local, fakeServer({ epoch: 3, erasedAt }).server)
    expect(await sync.sync()).toBe(complete)
    expect(await sync.sync()).toBe(complete)
    expect(takenOver).toEqual([{ healthEpoch: 3, erasedAt }])
    expect(erases).toEqual([])
  })

  it('a phone new to the account can\'t ask about an earlier erase: only what waits is sent, also with health tables (RF-136)', async () => {
    const client = { sync: vi.fn(async () => complete) }
    const sendOnly = { sync: vi.fn(async () => complete) }
    const { local } = fakeLocal({ isNewToAccount: true })
    const sync = createHealthEraseAwareSync(client, deps(local, fakeServer({ offline: true }).server), { sendOnly })
    expect(await sync.sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(sendOnly.sync).toHaveBeenCalledTimes(1)
    expect(client.sync).not.toHaveBeenCalled()
  })

  it('an erase tapped here during the question: that one is sent before anything else', async () => {
    const { local, takenOver } = fakeLocal({ isNewToAccount: true })
    const { server } = fakeServer({ epoch: 3, erasedAt })
    const tapping: HealthEraseServer = {
      ...server,
      status: async () => {
        await local.erase({ at: now.toISOString(), serverErasePending: true })
        return server.status()
      },
    }
    const { client, sendOnly, sync } = open(local, tapping)
    expect(await sync.sync()).toEqual({ status: 'blocked', reason: 'healthErasePending' })
    expect(sendOnly.sync).toHaveBeenCalledTimes(1)
    expect(client.sync).not.toHaveBeenCalled()
    expect(takenOver).toEqual([])
  })
})
