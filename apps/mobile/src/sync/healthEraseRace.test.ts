/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createHealthEraseStore, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { createAppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

// "Delete my health information" while a server call is on its way, with the app's real sync and the real phone tables
// (sql.js, every migration). Only the server and the session are stand-ins.

const day = '2026-11-30'
const otherDay = '2026-11-29'
const now = () => new Date('2026-11-30T10:00:00.000Z')

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

const auth: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token-user-1' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
}

const serverCheckIn = {
  id: '00000000-0000-4000-8000-0000000000aa',
  day: otherDay,
  mood: 4,
  mood_tags: null,
  rested: null,
  drinks: null,
  smoke_free: null,
  good_groups: null,
  limit_answer: null,
  limit_groups: null,
  extras: null,
  updated_at: '2026-11-29T10:00:01.000000+00:00',
  deleted: false,
  device_id: 'phone-2',
}

/**
 * One check-in on the server, and the server's rules for an erase: it deletes the check-in, raises the epoch once per
 * request id, and refuses a health call that starts with an older epoch. `hold` stops the next pull of a table after the
 * server has read its rows.
 */
const createServer = () => {
  let rows = [serverCheckIn]
  let epoch = 0
  const requests = new Map<unknown, number>()
  const calls: string[] = []
  const holds = new Map<string, { reached: () => void; released: Promise<void> }>()
  const pass = async (name: string) => {
    const hold = holds.get(name)
    holds.delete(name)
    hold?.reached()
    await hold?.released
  }
  const erase = (requestId: unknown) => {
    const before = requests.get(requestId)
    if (before !== undefined) return before
    rows = []
    epoch += 1
    requests.set(requestId, epoch)
    return epoch
  }
  const rpc: RpcCaller = async (fn, args) => {
    const name = fn === 'sync_pull' || fn === 'sync_push' ? `${fn}:${String(args.p_table)}` : fn
    calls.push(name)
    if (fn === 'erase_my_health_data') return { data: erase(args.p_request_id), error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch, erased_at: epoch > 0 ? now().toISOString() : null }], error: null }
    if (args.p_table === 'checkins' && args.p_health_epoch !== epoch) {
      return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) } }
    }
    if (fn === 'sync_push') {
      const records = args.p_records as { record: object }[]
      return { data: { accepted: records.map(({ record }) => ({ ...record, updated_at: '2026-11-30T10:00:01.000000+00:00' })) }, error: null }
    }
    const records = args.p_table === 'checkins' && args.p_cursor === null ? [...rows] : []
    await pass(name)
    return { data: { records, next_cursor: records.length > 0 ? 'cursor-1' : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  const hold = (name: string) => {
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    const reached = new Promise<void>((resolve) => holds.set(name, { reached: resolve, released }))
    return { reached, release: () => release() }
  }
  return { rpc, calls, hold, eraseFromAnotherPhone: () => erase('phone-2-request') }
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})

const open = (rpc: RpcCaller) =>
  createAppSync({
    db,
    backend: { auth, rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
  })

const liveDays = async () =>
  (await db.getAll<{ day: string }>('SELECT day FROM checkins WHERE deleted = 0 ORDER BY day')).map((row) => row.day)

describe('a download that was running when the health data was deleted (RF-131)', () => {
  // The check-in's page has left the server when the person deletes. It arrives after the phone and server erase.
  const deleteDuringPull = async (erase: (sync: Awaited<ReturnType<typeof open>>, server: ReturnType<typeof createServer>) => Promise<unknown>) => {
    const server = createServer()
    const sync = await open(server.rpc)
    const { reached, release } = server.hold('sync_pull:checkins')
    const pass = sync.syncNow()
    await reached
    await erase(sync, server)
    expect(await liveDays()).not.toContain(otherDay)
    release()
    await pass.catch(() => undefined)
    return { server, sync }
  }
  const deleteHere = async (sync: Awaited<ReturnType<typeof open>>) => {
    expect((await sync.deleteHealthData()).server).toBe('erased')
  }

  // Known open. `failing` turns red once RF-131 is fixed; then make both a plain `it`.
  it.failing('deleted on this phone: the record does not come back', async () => {
    await deleteDuringPull(deleteHere)
    expect(await liveDays()).toEqual([])
  })

  it.failing('deleted on another phone, found by a Health read: the record does not come back', async () => {
    await deleteDuringPull(async (sync, server) => {
      server.eraseFromAnotherPhone()
      expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
      expect((await createHealthEraseStore(db, newId).getState()).healthEpoch).toBe(1)
    })
    expect(await liveDays()).toEqual([])
  })

  it('what the person adds after the tap stays, and the next pass sends it', async () => {
    const { server, sync } = await deleteDuringPull(async (running) => {
      await deleteHere(running)
      await running.checkIns.saveAnswers(day, { mood: 2 }, { updatedAt: now().toISOString(), newId, deviceId: running.deviceId })
    })
    expect(await liveDays()).toContain(day)
    await sync.syncNow()
    expect(await liveDays()).toContain(day)
    expect(server.calls).toContain('sync_push:checkins')
  })
})
