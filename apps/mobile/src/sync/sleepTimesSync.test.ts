/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { calculateScore } from '@tothe100/core-scoring'
import { createOnboardingRepository, hasUnsentSleepTimes, type CheckInAnswers, type SqlParams } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { checkInHistoryFor, checkInScoringInputFor } from '../checkInScore'
import { emptyAnswers, emptyBaseline, emptyProfile } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { toPeriodicAnswerInput } from '../weeklyReviewScore'
import { createAppSync, onAnyTableChanged, setupAnswersSyncTables, type AppSyncDependencies } from './appSync'
import { openTestDatabase } from './testDatabase'

// RF-210 part S: confirmed sleep times between two phones of one account (docs/architecture/rf210-answers-sync.md
// section 5), with the app's real sync and phone tables. Against the real server: twoDevices.integration.test.ts.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-26T10:00:00.000Z')
const saved = () => ({ updatedAt: now().toISOString(), newId })

const day = '2026-12-26'
const night = { sleepStart: '2026-12-25T22:00:00.000Z', sleepEnd: '2026-12-26T06:00:00.000Z' }
const otherNight = { sleepStart: '2026-12-25T23:30:00.000Z', sleepEnd: '2026-12-26T05:00:00.000Z' }
const none = { sleepStart: null, sleepEnd: null }

const auth: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
}

type Row = Record<string, unknown> & { id: string }
const notHealth = ['user_settings', 'consents', 'events', 'profile', 'review_days']

/** The real server's rules that matter here: only the given columns change, one row per day, consent and erase refuse. */
const createAccount = () => {
  const tables: Record<string, Row[]> = {}
  const pushed: Row[] = []
  let clock = 0
  let epoch = 0
  const stamp = () => `2026-12-26T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00`
  const account = {
    agreed: true,
    /** Runs once the server has the change, before the phone hears of it. */
    duringPush: null as (() => Promise<void>) | null,
    beforePull: null as (() => Promise<void>) | null,
    hasSleepColumns: true,
    tables,
    pushed,
    erase: () => {
      for (const table of Object.keys(tables)) if (!notHealth.includes(table)) tables[table] = []
      epoch += 1
    },
    save: (table: string, record: Row) => {
      const rows = tables[table] ?? []
      const sameDay = table === 'checkins' ? rows.find((row) => row.day === record.day) : undefined
      const before = rows.find(({ id }) => id === record.id) ?? sameDay
      const columns = table === 'checkins' && account.hasSleepColumns ? { sleep_start: null, sleep_end: null, sleep_cleared: null } : {}
      const { sleep_only_if_empty: isImport, ...sent } = record
      // The trigger of 20270108200000 (RF-227).
      const hadTimes = Boolean(before?.sleep_end || before?.sleep_cleared)
      const kept = isImport && hadTimes ? { sleep_start: before?.sleep_start, sleep_end: before?.sleep_end } : {}
      // sync_push ignores columns the table doesn't have.
      if (!account.hasSleepColumns) for (const column of ['sleep_start', 'sleep_end']) delete (sent as Row)[column]
      const stored: Row = { ...columns, ...before, ...sent, ...kept, id: before?.id ?? record.id, updated_at: stamp() }
      if (account.hasSleepColumns && table === 'checkins') stored.sleep_cleared = hadTimes && !stored.sleep_end ? true : null
      tables[table] = [...rows.filter(({ id }) => id !== stored.id), stored]
      return stored
    },
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch, erased_at: epoch > 0 ? now().toISOString() : null }], error: null }
    const table = String(args.p_table)
    if (!notHealth.includes(table)) {
      if (!account.agreed) return { data: null, error: { code: 'PT403', message: 'consent_required', details: '' } }
      if (args.p_health_epoch !== epoch) return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) } }
    }
    if (fn === 'sync_push') {
      const accepted: Row[] = []
      const rekeyed: { from_id: string; record: Row }[] = []
      for (const { record } of args.p_records as unknown as { record: Row }[]) {
        if (table === 'checkins') pushed.push(record)
        const stored = account.save(table, record)
        if (stored.id === record.id) accepted.push(stored)
        else rekeyed.push({ from_id: record.id, record: stored })
      }
      const during = account.duringPush
      account.duringPush = null
      if (table === 'checkins') await during?.()
      else account.duringPush = during
      return { data: { accepted, rekeyed }, error: null }
    }
    if (table === 'checkins') await account.beforePull?.()
    const cursor = String(args.p_cursor ?? '')
    const records = (tables[table] ?? []).filter((row) => String(row.updated_at) > cursor)
    const next = records.map((row) => String(row.updated_at)).sort().at(-1) ?? (cursor || null)
    return { data: { records, next_cursor: next, has_more: false }, error: null }
  }
  return {
    ...account,
    rpc,
    onServer: () => tables.checkins?.[0],
    setAgreed: (agreed: boolean) => (account.agreed = agreed),
    setDuringPush: (run: () => Promise<void>) => (account.duringPush = run),
    setBeforePull: (run: () => Promise<void>) => (account.beforePull = run),
    /** What the rollback file does: a new time on each check-in that has sleep times, then the columns go. */
    rollBack: () => {
      account.hasSleepColumns = false
      for (const row of tables.checkins ?? []) {
        if (row.sleep_end !== null) row.updated_at = stamp()
        delete row.sleep_start
        delete row.sleep_end
        delete row.sleep_cleared
      }
    },
  }
}

type Account = ReturnType<typeof createAccount>

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (account: Account, { db, ...overrides }: Partial<AppSyncDependencies> = {}) => {
  const database = db ?? (await openTestDatabase())
  const sync = await createAppSync({
    db: database,
    backend: { auth, rpc: account.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  return {
    db: database,
    sync,
    save: (answers: Partial<CheckInAnswers>) => sync.checkIns.saveAnswers(day, answers, saved()),
    times: async () => {
      const record = await sync.checkIns.loadDay(day)
      return record && { sleepStart: record.sleepStart, sleepEnd: record.sleepEnd }
    },
    /** The sign-out line about sleep times. */
    hasLine: () => hasUnsentSleepTimes(database),
  }
}

type Phone = Awaited<ReturnType<typeof openPhone>>

/** What migration 21 leaves on a phone that confirmed times before the update. */
const confirmBeforeUpdate = async ({ db, save }: Phone, times = night, answers: Partial<CheckInAnswers> = { mood: 4 }) => {
  await save(answers)
  await db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2', [times.sleepStart, times.sleepEnd])
  await db.run("DELETE FROM sync_state WHERE key = 'cursor.checkins'")
}

const inAccount = (times: { sleepStart: string | null; sleepEnd: string | null }) => ({ sleep_start: times.sleepStart, sleep_end: times.sleepEnd })

describe('two phones', () => {
  it('a confirmed time reaches the other phone; the sign-out line goes once it is in the account', async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save({ mood: 4, ...night })
    expect(await phoneA.hasLine()).toBe(true)

    await phoneA.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(night))
    expect(await phoneA.hasLine()).toBe(false)
    await phoneB.sync.syncNow()
    expect(await phoneB.times()).toEqual(night)
    expect(await phoneB.hasLine()).toBe(false)
  })

  it('a time cleared on one phone is cleared in the account and on the other', async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save(night)
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()

    await phoneA.save(none)
    await phoneA.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(none))
    await phoneB.sync.syncNow()
    expect(await phoneB.times()).toEqual(none)
    await phoneB.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(none))
  })

  it('an older app on the account never removes a time: it does not name the columns', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save({ mood: 4, ...night })
    await phone.sync.syncNow()

    account.save('checkins', { id: account.onServer()!.id, day, mood: 1 })
    expect(account.onServer()).toMatchObject({ mood: 1, ...inAccount(night) })
    await phone.sync.syncNow()
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ mood: 1, ...night })
  })

  it('two different times for one night: the last one saved counts on both', async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save({ mood: 4, ...night })
    await phoneB.save({ mood: 4, ...otherNight })
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await phoneA.sync.syncNow()
    expect(account.tables.checkins).toHaveLength(1)
    expect([await phoneA.times(), await phoneB.times()]).toEqual([otherNight, otherNight])
  })

  it('another answer on a phone that has not heard of a new time does not put the old one back', async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save({ mood: 4, ...night })
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    await phoneB.save(otherNight)
    await phoneB.sync.syncNow()

    await phoneA.save({ mood: 2 })
    await phoneA.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 2, ...inAccount(otherNight) })
    expect(await phoneA.times()).toEqual(otherNight)
  })
})

// A mood tapped while the push of the times is on its way: the times are in the account, so they don't go again.
describe('an answer saved during the push of sleep times', () => {
  it.each([
    ['of a check-in the account has', async (account: Account, phone: Phone) => {
      await phone.save({ mood: 3 })
      await phone.sync.syncNow()
      expect(account.onServer()).toBeDefined()
    }],
    ['of the day\'s first check-in', async () => undefined],
    ['of a check-in another phone made too (a rekey)', async (account: Account) => void account.save('checkins', { id: newId(), day, mood: 3, deleted: false })],
  ])('%s: a newer time from another phone stays', async (_name, prepare) => {
    const account = createAccount()
    const phone = await openPhone(account)
    await prepare(account, phone)
    await phone.save(night)
    account.setDuringPush(() => phone.save({ mood: 5 }))
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(night))
    expect(await phone.times()).toEqual(night)

    account.save('checkins', { id: account.onServer()!.id, ...inAccount(otherNight) })
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 5, ...inAccount(otherNight) })
    expect(await phone.times()).toEqual(otherNight)
  })

  it('a time changed during the push still goes', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save(night)
    account.setDuringPush(() => phone.save(otherNight))
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(true)
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(otherNight))
    expect(await phone.hasLine()).toBe(false)
  })

  // The moved answer leaves the times out, because this phone has none of its own to send. Filled in from the account, they
  // would count as changed here and go again with the next answer.
  it.each(['no night yet', 'a night'] as const)('an answer moved onto the check-in of another phone, with %s: a night confirmed there later stays', async (start) => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    const phoneB = await openPhone(account)
    await phoneA.save(start === 'a night' ? { mood: 4, ...night } : { mood: 4 })
    await phoneA.sync.syncNow()

    await phoneB.save({ mood: 2 })
    account.setDuringPush(() => phoneB.save({ mood: 3 }))
    await phoneB.sync.syncNow()
    expect(await phoneB.sync.outbox.size()).toBe(1)

    await phoneA.save(otherNight)
    await phoneA.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(otherNight))
    await phoneB.save({ rested: 4 })
    await phoneB.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 3, rested: 4, ...inAccount(otherNight) })
  })
})

/** Starts `save` right after the phone runs a statement that `matches`, as a tap at that moment would. Once. */
const saveAfter = ({ db }: Phone, matches: (sql: string, params: SqlParams) => boolean, save: () => Promise<void>) => {
  const { run, getAll } = db
  let saving: Promise<void> | undefined
  const check = (sql: string, params: SqlParams = []) => {
    if (!saving && matches(sql, params)) saving = save()
  }
  db.run = async (sql, params) => {
    await run(sql, params)
    check(sql, params)
  }
  db.getAll = async <Result,>(sql: string, params?: SqlParams) => {
    const rows = await getAll<Result>(sql, params)
    check(sql, params)
    return rows
  }
  return async () => {
    expect(saving).toBeDefined()
    await saving
  }
}

// The server's answer is handled in several steps on the phone. A tap between two of them must not be lost.
describe('an answer saved while the phone handles what the server sent', () => {
  const readsQueue = (sql: string) => sql.startsWith('SELECT record_id FROM sync_outbox')
  const readsCopies = (sql: string) => sql.includes('FROM checkins WHERE id IN')
  const otherPhoneMadeIt = (account: Account) => account.save('checkins', { id: newId(), day, mood: 3, deleted: false })

  it("a time confirmed while a newer mood moves onto the account's check-in is sent too", async () => {
    const account = createAccount()
    const { id } = otherPhoneMadeIt(account)
    const phone = await openPhone(account)
    await phone.save({ mood: 4 })
    account.setDuringPush(async () => {
      await phone.save({ mood: 5 })
      saved = saveAfter(phone, (sql, params) => sql.includes('INSERT INTO sync_outbox') && params[1] === id, () => phone.save(night))
    })
    let saved: () => Promise<void> = async () => undefined
    await phone.sync.syncNow()
    await saved()
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 5, ...inAccount(night) })
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ mood: 5, ...night })
  })

  it.each([
    ["an answer to a new check-in that moves onto the account's", otherPhoneMadeIt, readsCopies],
    ['an answer to a check-in the account just took', () => undefined, readsQueue],
  ])('%s is kept, whatever the answer', async (_name, prepare, matches) => {
    const account = createAccount()
    prepare(account)
    const phone = await openPhone(account)
    await phone.save({ mood: 4, drinks: 1 })
    let saved: () => Promise<void> = async () => undefined
    account.setDuringPush(async () => {
      saved = saveAfter(phone, matches, () => phone.save({ mood: 5, ...night }))
    })
    await phone.sync.syncNow()
    await saved()
    // One more tap writes the whole row again: what the phone shows must be right by now.
    await phone.save({ drinks: 2 })
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 5, drinks: 2, ...inAccount(night) })
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ mood: 5, drinks: 2, ...night })
  })

  it('an answer saved while a download is stored is kept', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save({ mood: 4 })
    await phone.sync.syncNow()
    account.save('checkins', { id: account.onServer()!.id, drinks: 1 })
    let saved: () => Promise<void> = async () => undefined
    account.setBeforePull(async () => {
      account.setBeforePull(async () => undefined)
      saved = saveAfter(phone, readsQueue, () => phone.save({ mood: 5, ...night }))
    })
    await phone.sync.syncNow()
    await saved()
    await phone.save({ rested: 2 })
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 5, rested: 2, ...inAccount(night) })
  })
})

describe('signing out', () => {
  it('both passes share one limit, and the second never starts after it', async () => {
    const account = createAccount()
    const limitMs = 54_321
    const phone = await openPhone(account, { signOutSyncLimitMs: limitMs })
    await confirmBeforeUpdate(phone)
    const timers = jest.spyOn(global, 'setTimeout')
    await phone.sync.signOut()
    expect(timers.mock.calls.filter(([, ms]) => ms === limitMs)).toHaveLength(1)
    timers.mockRestore()

    // The limit passes during the first pass; when that pass ends, no second one starts.
    const slowAccount = createAccount()
    const slow = await openPhone(slowAccount, { signOutSyncLimitMs: 20 })
    await confirmBeforeUpdate(slow)
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    slowAccount.setBeforePull(() => held)
    await slow.sync.signOut()
    const pushes = slowAccount.pushed.length
    release()
    await new Promise((resolve) => setTimeout(resolve, 200))
    // The pass did find the night; only the push of a second one would send it.
    expect(await slow.sync.checkIns.hasSleepTimesToSend()).toBe(true)
    expect(slowAccount.pushed).toHaveLength(pushes)
  })

  it('a pass that is still running moves a night into the outbox between the counts: it is counted all the same', async () => {
    const account = createAccount()
    const phone = await openPhone(account, { signOutSyncLimitMs: 50 })
    await phone.save({ mood: 4 })
    await phone.sync.syncNow()
    const row = account.onServer()!
    await confirmBeforeUpdate(phone, night, {})
    await phone.db.run('DELETE FROM sync_outbox')
    // The pull never answers in time.
    account.setBeforePull(() => new Promise(() => undefined))
    const record = { id: row.id, updatedAt: String(row.updated_at), deleted: false, deviceId: null, day, mood: 4, moodTags: null, rested: null, drinks: null, smokeFree: null, goodGroups: null, limitAnswer: null, limitGroups: null, extras: null, doneAt: null, ...none }
    const getFirst = phone.db.getFirst
    let move: Promise<void> | undefined
    phone.db.getFirst = async <Result,>(sql: string, params?: SqlParams) => {
      const result = await getFirst<Result>(sql, params)
      if (sql.includes('AS waiting') && sql.includes('AS parked') && !move) {
        move = phone.sync.checkIns.putSyncRecords([record])
        await Promise.race([move, new Promise((resolve) => setTimeout(resolve, 30))])
      }
      return result
    }
    expect(await phone.sync.signOut()).toMatchObject({ pending: 1 })
    expect(move).toBeDefined()
    await move
  })

  it('a server without the columns takes the other answers only: a time confirmed now is not marked as saved', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save({ mood: 3 })
    await phone.sync.syncNow()
    account.rollBack()
    await phone.save(night)
    // A mood saved during the push stays the newer copy here, so the server's answer isn't stored over it.
    account.setDuringPush(() => phone.save({ mood: 5 }))
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(true)
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(true)
    expect(await phone.times()).toEqual(night)
  })

  it('after a server rollback the phone has the only copy: the sign-out says so', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save({ mood: 4, ...night })
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(false)

    account.rollBack()
    expect(await phone.sync.signOut()).toMatchObject({ pending: 1 })
    expect(await phone.hasLine()).toBe(true)
    expect(await phone.times()).toEqual(night)
  })
})

describe('times confirmed before the update', () => {
  it('are copied to the account; the line shows until then', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await confirmBeforeUpdate(phone)
    expect(await phone.hasLine()).toBe(true)

    // The first pass finds that the account has none, the one it asks for sends them.
    const request = jest.spyOn(phone.sync.scheduler, 'request')
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(true)
    expect(request).toHaveBeenCalledWith('recordSaved')
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 4, ...inAccount(night) })
    expect(await phone.hasLine()).toBe(false)

    const pushes = account.pushed.length
    await phone.sync.syncNow()
    expect(account.pushed).toHaveLength(pushes)
  })

  it("give way to the account's", async () => {
    const account = createAccount()
    const phoneA = await openPhone(account)
    await phoneA.save({ mood: 4, ...otherNight })
    await phoneA.sync.syncNow()
    const phoneB = await openPhone(account)
    await confirmBeforeUpdate(phoneB)
    await phoneB.sync.syncNow()
    await phoneB.sync.syncNow()
    expect(await phoneB.times()).toEqual(otherNight)
    expect(account.onServer()).toMatchObject(inAccount(otherNight))
  })

  it('signing out sends them first, so nothing is left behind', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await confirmBeforeUpdate(phone)
    expect(await phone.sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })
    expect(account.onServer()).toMatchObject(inAccount(night))
  })
})

describe('times from before the update, when another phone saves the night after the download (RF-227)', () => {
  /** Phone A has downloaded the check-in without times and is about to send its own. */
  const aboutToImport = async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await confirmBeforeUpdate(phone)
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 4, ...inAccount(none) })
    const pushes = account.pushed.length
    return { account, phone, sent: () => account.pushed.slice(pushes) }
  }

  it("the other phone's times and mood stay, and arrive here", async () => {
    const { account, phone, sent } = await aboutToImport()
    const other = await openPhone(account)
    await other.sync.syncNow()
    await other.save({ mood: 1, ...otherNight })
    await other.sync.syncNow()

    await phone.sync.syncNow()
    expect(sent().at(-1)).toEqual({ id: account.onServer()!.id, ...inAccount(night), sleep_only_if_empty: true })
    expect(account.onServer()).toMatchObject({ mood: 1, ...inAccount(otherNight) })
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ mood: 1, ...otherNight })
    expect(await phone.hasLine()).toBe(false)
  })

  it('the other phone saves and then clears the night: it stays empty, also here, and nothing is sent again', async () => {
    const { account, phone, sent } = await aboutToImport()
    const other = await openPhone(account)
    await other.sync.syncNow()
    await other.save(otherNight)
    await other.sync.syncNow()
    await other.save(none)
    await other.sync.syncNow()

    await phone.sync.syncNow()
    expect(sent().at(-1)).toMatchObject({ ...inAccount(night), sleep_only_if_empty: true })
    expect(account.onServer()).toMatchObject({ mood: 4, ...inAccount(none) })
    expect(await phone.times()).toEqual(none)
    expect(await phone.hasLine()).toBe(false)
    const pushes = sent().length
    await phone.sync.syncNow()
    expect(sent()).toHaveLength(pushes)
  })

  it('a night cleared before this phone updated: its old times are not sent', async () => {
    const account = createAccount()
    const other = await openPhone(account)
    await other.save({ mood: 4, ...otherNight })
    await other.sync.syncNow()
    await other.save(none)
    await other.sync.syncNow()
    const pushes = account.pushed.length

    const phone = await openPhone(account)
    await confirmBeforeUpdate(phone)
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.pushed.slice(pushes).filter((record) => 'sleep_start' in record)).toEqual([])
    expect(account.onServer()).toMatchObject(inAccount(none))
    expect(await phone.times()).toEqual(none)
    expect(await phone.hasLine()).toBe(false)
  })

  it("only a mood on the other phone: it stays, and these times are saved", async () => {
    const { account, phone } = await aboutToImport()
    account.save('checkins', { id: account.onServer()!.id, mood: 1 })
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 1, ...inAccount(night) })
    expect(await phone.sync.checkIns.loadDay(day)).toMatchObject({ mood: 1, ...night })
    expect(await phone.hasLine()).toBe(false)
  })

  it('a mood saved here meanwhile goes first, then the times', async () => {
    const { account, phone } = await aboutToImport()
    await phone.save({ mood: 5 })
    await phone.sync.syncNow()
    expect(await phone.hasLine()).toBe(true)
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject({ mood: 5, ...inAccount(night) })
    expect(await phone.hasLine()).toBe(false)
  })

  it('a time changed here meanwhile is an ordinary change: the last one saved counts', async () => {
    const { account, phone } = await aboutToImport()
    account.save('checkins', { id: account.onServer()!.id, ...inAccount(night) })
    await phone.save(otherNight)
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(otherNight))
  })

  it('signing out while it waits counts it once', async () => {
    const { account, phone } = await aboutToImport()
    account.setAgreed(false)
    expect(await phone.sync.signOut()).toMatchObject({ pending: 1 })
  })
})

describe('what stops them', () => {
  it('without the agreement nothing is sent and the line stays; with it they go', async () => {
    const account = createAccount()
    let agreed = false
    const phone = await openPhone(account, { hasHealthConsent: async () => agreed })
    await phone.save({ mood: 4, ...night })
    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.pushed).toEqual([])
    expect(await phone.hasLine()).toBe(true)

    agreed = true
    await phone.sync.syncNow()
    expect(account.onServer()).toMatchObject(inAccount(night))
    expect(await phone.hasLine()).toBe(false)
  })

  it("the account's agreement ended while the phone still has it: refused, and the times stay on the phone", async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save(night)
    account.setAgreed(false)
    await phone.sync.syncNow()
    expect(account.tables.checkins ?? []).toEqual([])
    expect(await phone.times()).toEqual(night)
    expect(await phone.hasLine()).toBe(true)
  })

  it.each([
    ['a new time', async (phone: Phone) => phone.save(night)],
    ['times from before the update', async (phone: Phone) => confirmBeforeUpdate(phone)],
  ])('a health delete on another phone while %s waits: it is erased here and never arrives', async (_name, confirm) => {
    const account = createAccount()
    const phone = await openPhone(account)
    await phone.save({ mood: 3 })
    await phone.sync.syncNow()
    await confirm(phone)
    account.erase()

    await phone.sync.syncNow()
    await phone.sync.syncNow()
    expect(account.tables.checkins ?? []).toEqual([])
    expect(await phone.times()).toBeNull()
    expect(await phone.hasLine()).toBe(false)
  })
})

it('RF-210 closed: answer everything, sign out, sign in on an empty phone: the same answers and the same score', async () => {
  const account = createAccount()
  const setupDay = '2026-12-01'
  const read = async ({ db, sync }: Phone) => {
    const store = createOnboardingStore(createOnboardingRepository(db), {
      now,
      newId,
      region: 'GB',
      language: () => 'en',
      deviceId: sync.deviceId,
      setupAnswers: sync.setupAnswers,
      onSetupAnswersChanged: onAnyTableChanged(sync, setupAnswersSyncTables),
    })
    const { answers } = await store.load()
    const dateKeys = checkInHistoryFor(day)
    const records = await sync.checkIns.listDays(dateKeys[0]!, day)
    const periodicRows = await sync.periodicAnswers.listAnswers('2026-01-01')
    const periodic = periodicRows.map((row) => toPeriodicAnswerInput(row, day))
    const context = { now: now(), country: 'GB', dateKeys, health: null, setupDay, weekly: { weeks: [], periodic, healthWeights: [], heightCm: 170 } }
    return {
      checkIns: records.map((record) => ({ ...record, updatedAt: null })),
      setup: { alcohol: answers.alcohol, mainFocus: answers.mainFocus },
      periodic: periodicRows.map(({ answerType, answeredOn, value }) => ({ answerType, answeredOn, value })),
      score: calculateScore(checkInScoringInputFor(answers, records, context)),
    }
  }

  const phone = await openPhone(account)
  const setup = { ...emptyAnswers, alcohol: 'yes', mainFocus: 'sleep', profile: { ...emptyProfile, heightCm: 170, weightKg: 70 }, baseline: { ...emptyBaseline, closePeople: '3-5' } }
  await createOnboardingRepository(phone.db).saveState({ currentStep: 'done', answers: JSON.stringify(setup), completedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' })
  // The sleep area needs four nights.
  for (const ago of [1, 2, 3, 4]) {
    const back = (time: string) => new Date(Date.parse(time) - ago * 86_400_000).toISOString()
    await phone.sync.checkIns.saveAnswers(back(night.sleepEnd).slice(0, 10), { mood: 3, sleepStart: back(night.sleepStart), sleepEnd: back(night.sleepEnd) }, saved())
  }
  await phone.save({ mood: 4, moodTags: ['work'], rested: 3, drinks: 1, smokeFree: true, goodGroups: ['vegetables', 'fruit'], limitAnswer: true, limitGroups: ['sugaryDrinks'], ...night } as Partial<CheckInAnswers>)
  await phone.sync.syncNow()
  await phone.sync.syncNow()
  const before = await read(phone)
  expect(before.checkIns).toHaveLength(5)
  expect(before.checkIns.at(-1)).toMatchObject(night)
  expect(before.score.pillars.find(({ id }) => id === 'sleep')).toMatchObject({ measured: true })
  expect(await phone.sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })

  const again = await openPhone(account)
  await again.sync.syncNow()
  expect(await read(again)).toEqual(before)
})
