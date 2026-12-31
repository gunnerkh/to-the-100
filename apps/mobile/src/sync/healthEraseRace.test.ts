/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createHealthEraseStore, createOnboardingRepository, createSyncStateRepository, readHealthEraseCount, type SqlDatabase, type SqlParams } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { createDeleteHealthFlow, type DeleteHealthPhase } from '../deleteHealthFlow'
import { createAppSync, type AppSync, type AppSyncDependencies } from './appSync'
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

type ServerRow = Record<string, unknown> & { id: string }
type Hold = { reached: () => void; released: Promise<void> }

const serverProfile = {
  id: '00000000-0000-4000-8000-0000000000bb',
  birth_year: 1961,
  sex: 'female',
  height_cm: 165,
  wheelchair: true,
  typical_day: null,
  region: 'GB',
  language: 'en',
  hide_weight: false,
  updated_at: '2026-11-29T10:00:01.000000+00:00',
  deleted: false,
  device_id: 'phone-2',
}

// Not refused with an old epoch: not health tables on the server, though the erase clears the profile's wheelchair answer.
const notHealth = ['user_settings', 'consents', 'events', 'profile']

/**
 * A server with the real one's rules for an erase: it deletes the health rows, raises the epoch once per request id, and
 * refuses a health call that starts with an older epoch. An insert for a day it has comes back rekeyed. `hold` stops the
 * next such call on its way back (after the server ran it); with `on the way there`, before the server has seen it.
 */
const createServer = ({ profile = false }: { profile?: boolean } = {}) => {
  const tables = new Map<string, ServerRow[]>([
    ['checkins', [serverCheckIn]],
    ['profile', profile ? [{ ...serverProfile }] : []],
  ])
  let epoch = 0
  const requests = new Map<unknown, number>()
  const calls: string[] = []
  const epochs: [string, unknown][] = []
  const holds = new Map<string, Hold>()
  const failures = new Map<string, () => Promise<unknown>>()
  const pass = async (name: string) => {
    const hold = holds.get(name)
    holds.delete(name)
    hold?.reached()
    await hold?.released
  }
  const erase = (requestId: unknown) => {
    const before = requests.get(requestId)
    if (before !== undefined) return before
    for (const table of tables.keys()) if (!notHealth.includes(table)) tables.set(table, [])
    tables.set('profile', (tables.get('profile') ?? []).map((row) => ({ ...row, wheelchair: null })))
    epoch += 1
    requests.set(requestId, epoch)
    return epoch
  }
  const push = (table: string, records: { op: string; record: ServerRow }[]) => {
    const accepted: ServerRow[] = []
    const rekeyed: { from_id: string; record: ServerRow }[] = []
    for (const { record } of records) {
      const rows = tables.get(table) ?? []
      const sameDay = record.day === undefined ? undefined : rows.find((row) => row.day === record.day && row.id !== record.id)
      const stored = { ...record, id: sameDay?.id ?? record.id, updated_at: '2026-11-30T10:00:01.000000+00:00' }
      tables.set(table, [...rows.filter((row) => row.id !== stored.id), stored])
      if (sameDay) rekeyed.push({ from_id: record.id, record: stored })
      else accepted.push(stored)
    }
    return { accepted, rekeyed }
  }
  const rpc: RpcCaller = async (fn, args) => {
    // Read once per app open, carries nothing of the person: not part of the order these tests check.
    if (fn === 'health_consent_floors') return { data: [], error: null }
    const table = String(args.p_table)
    const isSync = fn === 'sync_pull' || fn === 'sync_push'
    const name = isSync ? `${fn}:${table}` : fn
    calls.push(name)
    if (isSync) epochs.push([name, args.p_health_epoch])
    const fail = failures.get(name)
    if (fail) {
      failures.delete(name)
      await fail()
      throw new TypeError('Network request failed')
    }
    await pass(`${name} on the way there`)
    if (fn === 'erase_my_health_data') return { data: erase(args.p_request_id), error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch, erased_at: epoch > 0 ? now().toISOString() : null }], error: null }
    if (!notHealth.includes(table) && args.p_health_epoch !== epoch) {
      return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) } }
    }
    if (fn === 'sync_push') {
      const data = push(table, args.p_records as { op: string; record: ServerRow }[])
      await pass(name)
      return { data, error: null }
    }
    const records = args.p_cursor === null ? [...(tables.get(table) ?? [])] : []
    await pass(name)
    return { data: { records, next_cursor: records.length > 0 ? 'cursor-1' : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  const hold = (name: string) => {
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    const reached = new Promise<void>((resolve) => holds.set(name, { reached: resolve, released }))
    return { reached, release: () => release() }
  }
  return {
    rpc,
    calls,
    epochs,
    hold,
    /** The next such call never reaches the server; `during` runs meanwhile. */
    failNext: (name: string, during: () => Promise<unknown>) => failures.set(name, during),
    rows: (table: string) => tables.get(table) ?? [],
    eraseFromAnotherPhone: (requestId = 'phone-2-request') => erase(requestId),
  }
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
  // This phone already belongs to the account, so it follows an erase. A new one: healthEraseTakeOver.test.ts (RF-134).
  await createSyncStateRepository(db).set('syncedUserId', 'user-1')
})

const open = (rpc: RpcCaller, overrides: Partial<AppSyncDependencies> = {}) =>
  createAppSync({
    db,
    backend: { auth, rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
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

  it('deleted on this phone: the record does not come back', async () => {
    await deleteDuringPull(deleteHere)
    expect(await liveDays()).toEqual([])
  })

  it('deleted on another phone, found by a Health read: the record does not come back', async () => {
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

const at = () => ({ updatedAt: now().toISOString(), newId })
const stateOf = async (key: string) => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null
const queued = async (table: string) => (await db.getAll('SELECT record_id FROM sync_outbox WHERE table_name = ?', [table])).length
const erased = async (sync: AppSync) => expect((await sync.deleteHealthData()).server).toBe('erased')
const mealLog = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' as const }

// A pass sends `food_days` before `checkins`, whatever was changed first (RF-264).
describe('an erase at every point of a pass (RF-131)', () => {
  it('while an upload is on its way back: the next batch, still in memory, is not sent', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(day, { mood: 2 }, at())
    await sync.foodDays.addLog(day, mealLog, at())
    const { reached, release } = server.hold('sync_push:food_days')
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(server.calls).not.toContain('sync_push:checkins')
    expect([server.rows('checkins'), server.rows('food_days')]).toEqual([[], []])
    expect(await liveDays()).toEqual([])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('while the next batch is on its way there: the server refuses it, as it carries the epoch from before the erase', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(day, { mood: 2 }, at())
    await sync.foodDays.addLog(day, mealLog, at())
    const { reached, release } = server.hold('sync_push:checkins on the way there')
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(server.rows('checkins')).toEqual([])
    expect(await liveDays()).toEqual([])
  })

  it('between two tries of an upload: the second try still carries the old epoch, and nothing reaches the server', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(day, { mood: 2 }, at())
    server.failNext('sync_push:checkins', () => erased(sync))
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.epochs.filter(([name]) => name === 'sync_push:checkins')).toEqual([
      ['sync_push:checkins', 0],
      ['sync_push:checkins', 0],
    ])
    expect(server.rows('checkins')).toEqual([])
    expect(await liveDays()).toEqual([])
  })

  it('while the server moves a day onto its own record: neither copy comes back', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(otherDay, { mood: 2 }, at())
    const { reached, release } = server.hold('sync_push:checkins')
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(await db.getAll('SELECT id FROM checkins')).toEqual([])
    expect(await queued('checkins')).toBe(0)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('the same with an edit made during the upload, erased while the phone moves that edit: it is not sent', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(otherDay, { mood: 2 }, at())
    const { reached, release } = server.hold('sync_push:checkins')
    const pass = sync.syncNow()
    await reached
    await sync.checkIns.saveAnswers(otherDay, { mood: 1 }, at())
    // The erase starts right after the pass read the edited day. It waits until the pass has moved the edit, then deletes it.
    const { getAll } = db
    let erasing: Promise<void> | undefined
    db.getAll = async <Row,>(sql: string, params?: SqlParams) => {
      const rows = await getAll<Row>(sql, params)
      if (/FROM checkins WHERE id IN/.test(sql)) {
        db.getAll = getAll
        erasing = erased(sync)
      }
      return rows
    }
    release()
    await pass
    expect(erasing).toBeDefined()
    await erasing
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.calls.filter((name) => name === 'sync_push:checkins')).toHaveLength(1)
    expect([server.rows('checkins'), await liveDays(), await queued('checkins')]).toEqual([[], [], 0])
  })

  it('the wheelchair answer, already downloaded, stays empty', async () => {
    const server = createServer({ profile: true })
    const sync = await open(server.rpc)
    const { reached, release } = server.hold('sync_pull:profile')
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(await sync.profile.load()).toMatchObject({ birthYear: 1961, wheelchair: null })
  })

  it('the cursor and the full-pull state do not come back', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    // A pull that ends the pass right after its page would be written, so no later pass can put a cursor there.
    const cursors: (string | null)[] = []
    const { reached, release } = server.hold('sync_pull:checkins')
    const rows = db.transaction
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    db.transaction = async (task) => {
      await rows(task).finally(async () => cursors.push(await stateOf('cursor.checkins'), await stateOf('fullPull.checkins')))
    }
    release()
    await pass
    db.transaction = rows
    expect(cursors.length).toBeGreaterThan(0)
    expect(cursors.filter((value) => value !== null)).toEqual([])
  })

  it('an erase between the last download and the settling of the onboarding copies: the whole pass runs again', async () => {
    const server = createServer({ profile: true })
    let isErased = false
    const sync: AppSync = await open(server.rpc, {
      hasHealthConsent: async () => {
        if (!isErased && server.calls.at(-1) === 'sync_pull:score_snapshots') {
          isErased = true
          await erased(sync)
        }
        return true
      },
    })
    const finished: number[] = []
    sync.onFirstPullFinished(() => finished.push(server.calls.filter((name) => name === 'sync_pull:checkins').length))
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(isErased).toBe(true)
    // The first pull counts as finished only after the second round.
    expect(finished).toEqual([2])
    expect(await liveDays()).toEqual([])
  })

  it('an erase that has not reached the server: the pass does not start, so nothing is downloaded or lost', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    // The tap comes after the pass looked for a waiting erase and before it reads the count and the epoch.
    const { reached, release } = server.hold('erase_my_health_data on the way there')
    const store = createHealthEraseStore(db, newId)
    const transaction = db.transaction
    let asked = 0
    db.transaction = async (task) => {
      await transaction(task)
      asked += 1
      // 1: the account binding. 2: "is an erase waiting?" (no). Then the tap.
      if (asked === 2) {
        db.transaction = transaction
        await store.erase({ at: now().toISOString(), serverErasePending: true })
        await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
      }
    }
    const pass = sync.syncNow()
    await reached
    expect(server.calls.filter((name) => name.startsWith('sync_'))).toEqual([])
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(await liveDays()).toEqual([day])
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
  })

  it('found by a Health read while a pass runs: what the person adds right after is not erased a second time', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    const pull = server.hold('sync_pull:checkins')
    const pass = sync.syncNow()
    await pull.reached
    server.eraseFromAnotherPhone()
    // `healthImportFloor` asks for the status, erases here, and asks once more for the time: held there.
    let status = { reached: Promise.resolve(), release: () => undefined as void }
    const isErasedHere = new Promise<void>((resolve) => {
      sync.onHealthErased(() => {
        status = server.hold('health_erase_status on the way there')
        resolve()
      })
    })
    const floor = sync.healthImportFloor()
    await isErasedHere
    await status.reached
    await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
    pull.release()
    await pass
    status.release()
    await floor
    expect(await liveDays()).toEqual([day])
    expect((await createHealthEraseStore(db, newId).getState()).healthEpoch).toBe(1)
  })

  // Hirao's review: compacting the file (VACUUM) after an erase takes time, and the person can go on typing.
  const onVacuum = (task: () => Promise<void>) => {
    const { run } = db
    db.run = async (sql, params) => {
      if (sql !== 'VACUUM') return run(sql, params)
      db.run = run
      await task()
      return run(sql, params)
    }
  }

  it('refused while a Health read’s erase compacts the file, just after a save: the entry stays and is sent', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    const { reached, release } = server.hold('sync_pull:checkins on the way there')
    const pass = sync.syncNow()
    await reached
    server.eraseFromAnotherPhone()
    onVacuum(async () => {
      await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
      release()
      // The pass is refused, follows the erase and runs again, all before the compacting ends.
      expect(await pass).toMatchObject({ status: 'complete' })
    })
    expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
    expect(await liveDays()).toEqual([day])
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
    expect(await readHealthEraseCount(db)).toBe(1)
  })

  it('the app is closed while the file is compacted: what is typed offline stays, and the import limit is asked for again', async () => {
    const server = createServer()
    server.eraseFromAnotherPhone()
    // This phone's clock is a day slow, so the server's erase time is the later one.
    const slow = () => new Date(now().getTime() - 24 * 60 * 60 * 1000)
    const closed = await open(server.rpc, { now: slow })
    const isClosed = new Promise<void>((resolve) => onVacuum(() => new Promise<void>(() => resolve())))
    void closed.healthImportFloor()
    await isClosed
    expect(await closed.storedHealthImportSince()).toBe(slow().toISOString())

    const sync = await open(server.rpc, { now: slow })
    await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await liveDays()).toEqual([day])
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: true, healthImportSince: now().toISOString() })
    expect(await sync.storedHealthImportSince()).toBe(now().toISOString())
    expect(await readHealthEraseCount(db)).toBe(1)
  })

  it.each(['a sync pass', 'a Health read'])('the status call fails while %s follows an erase: the next Health read asks for the import limit again', async (finder) => {
    const server = createServer()
    const slow = () => new Date(now().getTime() - 24 * 60 * 60 * 1000)
    const sync = await open(server.rpc, { now: slow })
    const statusCalls = () => server.calls.filter((name) => name === 'health_erase_status').length
    const isPass = finder === 'a sync pass'
    if (isPass) {
      // Checked already: a second read does not ask.
      await sync.healthImportFloor()
      await sync.healthImportFloor()
      expect(statusCalls()).toBe(1)
    }
    server.eraseFromAnotherPhone()
    // The call that follows the erase fails; a Health read has its own call before it.
    sync.onHealthErased(() => server.failNext('health_erase_status', async () => undefined))
    await (isPass ? sync.syncNow() : sync.healthImportFloor())
    expect(statusCalls()).toBe(2)
    expect(await sync.storedHealthImportSince()).toBe(slow().toISOString())

    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: true, healthImportSince: now().toISOString() })
    expect(await sync.storedHealthImportSince()).toBe(now().toISOString())
    await sync.healthImportFloor()
    expect(statusCalls()).toBe(3)
  })
})

describe('a "no" to health data while a pass runs (RF-131)', () => {
  const openAsking = async () => {
    const server = createServer()
    const consent = { isGiven: true }
    const sync = await open(server.rpc, { hasHealthConsent: async () => consent.isGiven })
    return { server, consent, sync }
  }
  const stopped = { status: 'failed', error: { kind: 'consentRequired' } }

  it('no further batch is sent, and what waits stays on the phone', async () => {
    const { server, consent, sync } = await openAsking()
    await sync.checkIns.saveAnswers(day, { mood: 2 }, at())
    await sync.foodDays.addLog(day, mealLog, at())
    const { reached, release } = server.hold('sync_push:food_days')
    const pass = sync.syncNow()
    await reached
    consent.isGiven = false
    release()
    expect(await pass).toMatchObject({ ...stopped, phase: 'push', table: 'checkins' })
    expect(server.calls.at(-1)).toBe('sync_push:food_days')
    expect(await queued('checkins')).toBe(1)
  })

  it('a failed upload is not tried again', async () => {
    const { server, consent, sync } = await openAsking()
    await sync.checkIns.saveAnswers(day, { mood: 2 }, at())
    server.failNext('sync_push:checkins', async () => {
      consent.isGiven = false
    })
    expect(await sync.syncNow()).toMatchObject(stopped)
    expect(server.calls.filter((name) => name === 'sync_push:checkins')).toHaveLength(1)
    expect(server.rows('checkins')).toEqual([serverCheckIn])
  })

  it('no further table is downloaded', async () => {
    const { server, consent, sync } = await openAsking()
    const { reached, release } = server.hold('sync_pull:consents')
    const pass = sync.syncNow()
    await reached
    consent.isGiven = false
    release()
    expect(await pass).toMatchObject({ ...stopped, phase: 'pull' })
    expect(server.calls.at(-1)).toBe('sync_pull:consents')
    expect(await liveDays()).toEqual([])
  })
})

describe('the guard costs the person nothing (RF-131, Malik)', () => {
  const add = (sync: AppSync, on: string, mood: number) => sync.checkIns.saveAnswers(on, { mood }, at())
  const count = (server: ReturnType<typeof createServer>, name: string) => server.calls.filter((call) => call === name).length
  const parked = async () => (await db.getAll('SELECT record_id FROM sync_outbox WHERE parked = 1 OR rejections > 0')).length

  it.each([
    ['on its way back', 'sync_push:checkins'],
    ['on its way there', 'sync_push:checkins on the way there'],
  ])('the same day entered again after the tap, with its old upload %s: the new answer stays and goes up', async (_name, point) => {
    const server = createServer()
    const sync = await open(server.rpc)
    await add(sync, day, 1)
    const { reached, release } = server.hold(point)
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    await add(sync, day, 5)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(await db.getAll('SELECT day, mood FROM checkins WHERE deleted = 0')).toEqual([{ day, mood: 5 }])
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
    expect(await sync.outbox.size()).toBe(0)
  })

  // `rounds` erases, each while that round's check-in page is on its way back.
  const eraseInRounds = async (rounds: number, server: ReturnType<typeof createServer>, sync: AppSync, pass: Promise<unknown>, first: ReturnType<ReturnType<typeof createServer>['hold']>) => {
    let held = first
    for (let round = 1; round <= rounds; round += 1) {
      await Promise.race([held.reached, pass])
      const next = round < rounds ? server.hold('sync_pull:checkins') : null
      await erased(sync)
      await add(sync, day, round)
      held.release()
      if (next) held = next
    }
  }

  it('stopped twice by erases: the third round finishes, and the last answer is on the phone and the server', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    const first = server.hold('sync_pull:checkins')
    const pass = sync.syncNow()
    await eraseInRounds(2, server, sync, pass, first)
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 2 }])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('stopped three times: the pass gives up with nothing lost, and the next one sends everything', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    const first = server.hold('sync_pull:checkins')
    const pass = sync.syncNow().catch((error: unknown) => error)
    await eraseInRounds(3, server, sync, pass, first)
    expect(await pass).toMatchObject({ code: 'healthErased' })
    expect(await db.getAll('SELECT day, mood FROM checkins WHERE deleted = 0')).toEqual([{ day, mood: 3 }])
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 3 }])
    expect([await sync.outbox.size(), await parked()]).toEqual([0, 0])
  })

  it('stopped three times in the background: a retry comes by itself after 30 s at the latest', async () => {
    const server = createServer()
    const timers: { callback: () => void; milliseconds: number }[] = []
    const sync = await open(server.rpc, {
      scheduler: {
        random: () => 1,
        timers: {
          setTimeout: (callback, milliseconds) => {
            timers.push({ callback, milliseconds })
            return timers.length as never
          },
          clearTimeout: () => undefined,
        },
      },
    })
    const first = server.hold('sync_pull:checkins')
    sync.request('foreground')
    await eraseInRounds(3, server, sync, new Promise(() => undefined), first)
    while (timers.length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
    expect(timers.map(({ milliseconds }) => milliseconds)).toEqual([30_000])
    timers[0]?.callback()
    while (server.rows('checkins').length === 0) await new Promise((resolve) => setTimeout(resolve, 5))
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 3 }])
  })

  it('without an erase nothing is repeated: one call per table, and the consent asked once per call', async () => {
    const server = createServer()
    const hasHealthConsent = jest.fn(async () => true)
    const sync = await open(server.rpc, { hasHealthConsent })
    await sync.syncNow()
    server.calls.length = 0
    hasHealthConsent.mockClear()
    await add(sync, day, 4)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    expect([...server.calls].sort()).toEqual(['sync_push:checkins', ...sync.pullTables.map((table) => `sync_pull:${table}`)].sort())
    // Two tables need no consent; the pass itself asks before, at the start and before settling.
    expect(hasHealthConsent.mock.calls.length).toBeLessThanOrEqual(server.calls.length - 2 + 3)
  })

  it('two passes asked at once and an erase during them: both finish, and the answer goes up once', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    const { reached, release } = server.hold('sync_pull:checkins')
    const passes = Promise.all([sync.syncNow(), sync.syncNow()])
    await reached
    await erased(sync)
    await add(sync, day, 5)
    release()
    expect(await passes).toMatchObject([{ status: 'complete' }, { status: 'complete' }])
    expect(count(server, 'sync_push:checkins')).toBe(1)
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
  })

  it('a "no", then a "yes": all that waited goes up, nothing is parked or counted as refused', async () => {
    const server = createServer()
    const consent = { isGiven: true }
    const sync = await open(server.rpc, { hasHealthConsent: async () => consent.isGiven })
    await add(sync, day, 2)
    await sync.foodDays.addLog(day, mealLog, at())
    // More rounds than a refusal by the server may have before an entry is parked.
    for (let round = 0; round < 6; round += 1) {
      server.failNext('sync_push:food_days', async () => {
        consent.isGiven = false
      })
      expect(await sync.syncNow()).toMatchObject({ status: 'failed', error: { kind: 'consentRequired' } })
      consent.isGiven = true
    }
    expect([await queued('checkins'), await queued('food_days'), await parked()]).toEqual([1, 1, 0])
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect([server.rows('checkins').filter((row) => row.day === day), server.rows('food_days')]).toMatchObject([[{ mood: 2 }], [{ day }]])
    expect(await sync.outbox.size()).toBe(0)
  })

  it('the "no" itself reaches the server while an erase stops its pass, and is not lost from the queue', async () => {
    const server = createServer()
    const consent = { isGiven: true }
    const sync = await open(server.rpc, { hasHealthConsent: async () => consent.isGiven })
    await sync.syncNow()
    const consents = createOnboardingRepository(db)
    await consents.recordConsent({ id: '77777777-7777-4777-8777-777777777771', purpose: 'healthProcessing', version: 'v', granted: true, recordedAt: '2026-11-30T08:00:00.000Z' })
    await consents.withdrawHealthConsent({ version: 'v', recordedAt: '2026-11-30T09:00:00.000Z', newId })
    consent.isGiven = false
    const { reached, release } = server.hold('sync_push:consents')
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(server.rows('consents').filter((row) => row.granted === false)).toHaveLength(1)
    expect(await queued('consents')).toBe(0)
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 2 })
  })

  it('a "no" and its own pass while the old download is held: that pass starting does not let the deleted record in', async () => {
    const server = createServer()
    const consent = { isGiven: true }
    const sync = await open(server.rpc, { hasHealthConsent: async () => consent.isGiven })
    const { reached, release } = server.hold('sync_pull:checkins')
    const old = sync.syncNow()
    await reached
    await erased(sync)
    await createOnboardingRepository(db).recordConsent({ id: '77777777-7777-4777-8777-777777777772', purpose: 'healthProcessing', version: 'v', granted: false, recordedAt: '2026-11-30T09:00:00.000Z' })
    consent.isGiven = false
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 1 })
    release()
    await old
    expect(await liveDays()).toEqual([])
  })

  it('a page with no records but a new cursor, held over an erase: the old cursor is not stored', async () => {
    const server = createServer()
    let pages = 0
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    let reach: () => void = () => undefined
    const reached = new Promise<void>((resolve) => (reach = resolve))
    const sync = await open(async (fn, args) => {
      if (fn !== 'sync_pull' || args.p_table !== 'checkins') return server.rpc(fn, args)
      pages += 1
      if (pages > 1) return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false }, error: null }
      reach()
      await released
      return { data: { records: [], next_cursor: 'before-the-erase', has_more: false }, error: null }
    })
    const pass = sync.syncNow()
    await reached
    await erased(sync)
    release()
    expect(await pass).toMatchObject({ status: 'complete' })
    expect(pages).toBe(2)
    expect(await stateOf('cursor.checkins')).toBeNull()
  })
})

describe('after an erase, later ones are followed and Health is read again (RF-131, Malik)', () => {
  const epoch = async () => (await createHealthEraseStore(db, newId).getState()).healthEpoch

  it.each(['a sync pass', 'a Health read'])('another erase while this phone follows the first: %s follows that one too', async (next) => {
    const server = createServer()
    const sync = await open(server.rpc)
    server.eraseFromAnotherPhone('first')
    let erases = 0
    sync.onHealthErased(() => {
      erases += 1
      if (erases === 1) server.eraseFromAnotherPhone('second')
    })
    expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
    // The status call already said 2; only 1 was erased for.
    expect([await epoch(), erases]).toEqual([1, 1])
    await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
    if (next === 'a sync pass') expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    else expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
    expect([await epoch(), erases, await readHealthEraseCount(db)]).toEqual([2, 2, 2])
    expect(await liveDays()).toEqual([])
    // Settled: nothing is erased a third time.
    await sync.checkIns.saveAnswers(day, { mood: 4 }, at())
    await sync.syncNow()
    await sync.healthImportFloor()
    expect([erases, await liveDays()]).toEqual([2, [day]])
  })

  it('compacting fails every time (no space): the erase is followed once, and sync goes on', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    server.eraseFromAnotherPhone()
    const { run } = db
    db.run = async (sql, params) => (sql === 'VACUUM' ? Promise.reject(new Error('disk full')) : run(sql, params))
    const reload = jest.fn()
    sync.onHealthErased(reload)
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    // The data is gone, so the screens must not keep showing it.
    expect(reload).toHaveBeenCalledTimes(1)
    await sync.checkIns.saveAnswers(day, { mood: 5 }, at())
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
    expect(server.rows('checkins')).toMatchObject([{ day, mood: 5 }])
    expect(await readHealthEraseCount(db)).toBe(1)
  })

  // RF-178: an export file made before the erase holds the erased data.
  describe('the export ends when the data is gone, and only then', () => {
    const openWithExport = async (server: ReturnType<typeof createServer>, endExport = jest.fn(async (_cause?: 'serverErased') => undefined)) => ({
      sync: await open(server.rpc, { endExport }),
      endExport,
    })
    // `isBroken`: which statement fails, as on a full disk.
    const breakSql = (isBroken: (sql: string) => boolean) => {
      const { transaction, run } = db
      const failing = (original: SqlDatabase['run']): SqlDatabase['run'] => async (sql, params) =>
        isBroken(sql) ? Promise.reject(new Error('disk full')) : original(sql, params)
      db.run = failing(run)
      db.transaction = (work) => transaction((inside) => work({ ...inside, run: failing(inside.run) }))
    }

    it('deleted here: once', async () => {
      const { sync, endExport } = await openWithExport(createServer())
      await sync.deleteHealthData()
      // Once for the phone, once when the server confirmed it (RF-181).
      expect(endExport.mock.calls).toEqual([[], ['serverErased']])
    })

    it('deleted offline: again when the server confirms it later, and not for a try that failed', async () => {
      const server = createServer()
      const { sync, endExport } = await openWithExport(server)
      server.failNext('erase_my_health_data', async () => undefined)
      expect(await sync.deleteHealthData()).toMatchObject({ server: 'pending' })
      expect(endExport.mock.calls).toEqual([[]])
      await sync.syncNow()
      expect(endExport.mock.calls).toEqual([[], ['serverErased']])
    })

    it('a delete that failed and changed nothing: the export goes on', async () => {
      const { sync, endExport } = await openWithExport(createServer())
      await sync.checkIns.saveAnswers(day, { mood: 4 }, at())
      breakSql((sql) => sql.startsWith('DELETE FROM "checkins"'))
      await expect(sync.deleteHealthData()).rejects.toThrow('disk full')
      expect(await liveDays()).toEqual([day])
      expect(endExport).not.toHaveBeenCalled()
    })

    it('the data is gone but compacting failed: the export ends', async () => {
      const { sync, endExport } = await openWithExport(createServer())
      await sync.checkIns.saveAnswers(day, { mood: 4 }, at())
      breakSql((sql) => sql === 'VACUUM')
      await sync.deleteHealthData()
      expect(await liveDays()).toEqual([])
      expect(endExport).toHaveBeenCalledWith()
    })

    it('the erase count can’t be read: the export ends, and the delete still works', async () => {
      const { sync, endExport } = await openWithExport(createServer())
      const { getFirst, transaction } = db
      // Inside the erase's own transaction it still can be.
      let isInside = false
      db.transaction = (work) => transaction((inside) => {
        isInside = true
        return work(inside).finally(() => (isInside = false))
      })
      db.getFirst = async (sql, params) => {
        if (!isInside && params?.includes('healthEraseCount')) throw new Error('disk')
        return getFirst(sql, params)
      }
      await sync.deleteHealthData()
      expect(endExport).toHaveBeenCalledWith()
    })

    it('ending the export fails: the delete still works', async () => {
      const { sync, endExport } = await openWithExport(createServer(), jest.fn(async (_cause?: 'serverErased') => Promise.reject(new Error('files'))))
      expect(await sync.deleteHealthData()).toMatchObject({ server: 'erased' })
      expect(endExport).toHaveBeenCalledTimes(2)
    })

    it('another phone’s delete, found by a Health read and followed by a pass: once', async () => {
      const server = createServer()
      const { sync, endExport } = await openWithExport(server)
      server.eraseFromAnotherPhone()
      await sync.healthImportFloor()
      await sync.syncNow()
      expect(endExport).toHaveBeenCalledTimes(1)
    })
  })

  describe('the meal photo files left on this phone (RF-182)', () => {
    it('go when it follows another phone’s delete, once', async () => {
      const server = createServer()
      const clearPhotoFiles = jest.fn()
      const sync = await open(server.rpc, { clearPhotoFiles })
      await sync.syncNow()
      expect(clearPhotoFiles).not.toHaveBeenCalled()
      server.eraseFromAnotherPhone()
      await sync.syncNow()
      await sync.healthImportFloor()
      expect(clearPhotoFiles).toHaveBeenCalledTimes(1)
    })

    it('are left to the screen after a delete here: it says when one stays', async () => {
      const clearPhotoFiles = jest.fn()
      const sync = await open(createServer().rpc, { clearPhotoFiles })
      await sync.deleteHealthData()
      expect(clearPhotoFiles).not.toHaveBeenCalled()
    })
  })

  // RF-184 with the screen's own flow: a full disk lets the delete through, but not the compacting.
  it('deleted here, compacting fails: done, the photos go, the server deletes in the same try, and the next starts compact', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    await sync.checkIns.saveAnswers(day, { mood: 4 }, at())
    const { run } = db
    db.run = async (sql, params) => (sql === 'VACUUM' ? Promise.reject(new Error('disk full')) : run(sql, params))
    const phases: DeleteHealthPhase[] = []
    const clearPhotoFiles = jest.fn(() => true)
    const deleteHere = async () => (await sync.deleteHealthData()).server
    await createDeleteHealthFlow(deleteHere, clearPhotoFiles, async () => true, async () => true, (phase) => phases.push(phase)).confirm()
    expect(phases).toEqual([{ kind: 'working' }, { kind: 'done', server: 'erased', isExportLeft: false, isPhotoLeft: false, mayEraseWait: false }])
    expect(clearPhotoFiles).toHaveBeenCalledTimes(1)
    expect(await liveDays()).toEqual([])
    expect(server.calls).toContain('erase_my_health_data')
    const vacuumPending = () => createSyncStateRepository(db).get('healthVacuumPending')
    expect(await vacuumPending()).not.toBeNull()

    // Still no room: the app opens all the same.
    await (await open(server.rpc)).syncNow()
    expect(await vacuumPending()).not.toBeNull()
    db.run = run
    await open(server.rpc)
    expect(await vacuumPending()).toBeNull()
  })

  it('deleted offline after Health was confirmed: no Health read until the server has the erase, then again, asked for once', async () => {
    const server = createServer()
    const sync = await open(server.rpc)
    expect(await sync.healthImportFloor()).toMatchObject({ canReadHealth: true })
    server.failNext('erase_my_health_data', async () => undefined)
    expect((await sync.deleteHealthData()).server).toBe('pending')
    server.failNext('erase_my_health_data', async () => undefined)
    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: true, healthImportSince: now().toISOString() })
    const asked = server.calls.filter((name) => name === 'health_erase_status').length
    await sync.healthImportFloor()
    expect(server.calls.filter((name) => name === 'health_erase_status')).toHaveLength(asked)
  })
})
