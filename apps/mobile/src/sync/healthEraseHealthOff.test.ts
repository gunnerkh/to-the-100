/**
 * @jest-environment node
 */
import { readHealthConsentFacts, type HealthDecisionInput, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { aiConsentStatusFor } from '../aiConsent'
import { healthConsentStateOf, openOnboardingRepository } from '../healthConsent'
import { storeHealthDecision } from '../healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from '../healthEraseTakeOverTestHarness'
import { createAppSync, type AppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

// RF-161 and RF-152 (Dr. Fatima and Hirao, 23 Dec 2026): this phone is B. A delete on phone A is followed at B's next
// sync whether health information is on, off, paused or needs a newer app, and only the delete, the country and the
// answers are exchanged. With the app's real sync, tables and consent rule; the server and session are stand-ins.

const now = new Date(2026, 11, 12, 10, 0)
const at = (hour: number) => new Date(2026, 11, 12, hour, 0).toISOString()
const days = ['2026-12-01', '2026-12-05']

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

let db: SqlDatabase
const opened: AppSync[] = []

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const isHealthOn = () => openOnboardingRepository(db).hasHealthConsent()
const answer = (sync: AppSync, granted: boolean, recordedAt: string, overrides: Partial<HealthDecisionInput> = {}) =>
  openOnboardingRepository(db, { onRecordChanged: sync.onRecordChanged }).recordHealthDecision({
    granted, market: 'uk', version: '0.1-uk', language: 'en', recordedAt, newId, ...overrides,
  })
const answersHere = () => db.getAll('SELECT * FROM consents ORDER BY id')
const daysHere = async () => (await db.getAll<{ day: string }>('SELECT day FROM checkins ORDER BY day')).map(({ day }) => day)
const healthState = async () => healthConsentStateOf(await readHealthConsentFacts(db))
const enter = async (sync: AppSync, entered: readonly string[] = days) => {
  for (const day of entered) await sync.checkIns.saveAnswers(day, { mood: 4 }, { updatedAt: now.toISOString(), newId })
}

type Server = ReturnType<typeof createAccountServer>

const openApp = async (server: Server, { auth = createSwitchableAuth('user-1'), rpc = server.rpc }: { auth?: ReturnType<typeof createSwitchableAuth>; rpc?: RpcCaller } = {}) => {
  // What waits to run, and after how long. Nothing runs until the test says so.
  const timers = new Map<number, { run: () => void; delay: number }>()
  let lastTimer = 0
  const sync = await createAppSync({
    db,
    backend: { auth, rpc },
    hasHealthConsent: isHealthOn,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => now,
    scheduler: {
      timers: {
        setTimeout: (run, delay) => {
          timers.set((lastTimer += 1), { run, delay })
          return lastTimer as never
        },
        clearTimeout: (timer) => void timers.delete(timer as never),
      },
    },
  })
  opened.push(sync)
  return {
    sync,
    delays: () => [...timers.values()].map(({ delay }) => delay),
    // The pass that is waiting, without anyone opening the app again.
    runWaitingPass: async () => {
      const waiting = [...timers.values()]
      timers.clear()
      waiting.forEach(({ run }) => run())
      await sync.scheduler.settled()
    },
  }
}

/** Phone B after a complete sync with its "yes", with nothing waiting. */
const syncedPhone = async () => {
  const server = createAccountServer()
  await storeHealthDecision(db, { recordedAt: at(6) })
  const app = await openApp(server)
  await enter(app.sync)
  expect(await app.sync.syncNow()).toMatchObject({ status: 'complete' })
  expect(server.days('checkins')).toEqual(days)
  expect(await app.sync.outbox.size()).toBe(0)
  server.calls.length = 0
  return { server, ...app }
}

// The person opens the app again.
const foreground = async ({ sync }: { sync: AppSync }) => {
  sync.request('foreground')
  await sync.scheduler.settled()
}

const allowedWhileOff = ['health_erase_status', 'sync_pull:user_settings', 'sync_pull:consents', 'sync_push:user_settings', 'sync_push:consents']
const otherCalls = ({ calls }: Server) => calls.filter((name) => !allowedWhileOff.includes(name))

// How health information on phone B stops being on; each ends with nothing waiting and the copy still there.
const states: [string, string, (app: Awaited<ReturnType<typeof syncedPhone>>) => Promise<unknown>][] = [
  ['2: off', 'declined', ({ sync }) => answer(sync, false, at(7))],
  ['3: paused, after a change of country on A', 'askAgain', async ({ server }) => server.moveOnAnotherPhone('eu')],
  ['4: the app is too old for the agreement', 'updateApp', async ({ server }) => server.requireTextMajor('uk', 1)],
]

describe('a delete on another phone is followed while health information is off (RF-161)', () => {
  it('1: on here and nothing waiting; the person turns it off on A, then deletes: the copy goes without opening the app again', async () => {
    const { server, sync, runWaitingPass } = await syncedPhone()
    server.answerOnAnotherPhone(false, at(8))
    server.eraseFromAnotherPhone(at(9))
    await sync.syncNow()
    expect(await isHealthOn()).toBe(false)
    await runWaitingPass()
    expect(await daysHere()).toEqual([])
    expect(await isHealthOn()).toBe(false)
    expect(otherCalls(server)).toEqual([])
  })

  it.each(states)('%s: the copy goes, the answers stay as they were, and nothing else is exchanged', async (_name, state, turnOff) => {
    const app = await syncedPhone()
    const { server, sync } = app
    await turnOff(app)
    await foreground(app)
    await foreground(app)
    expect(await healthState()).toBe(state)
    expect(await daysHere()).toEqual(days)
    expect(await sync.outbox.size()).toBe(0)
    const answers = await answersHere()
    const sent = server.healthAnswers()

    server.calls.length = 0
    server.eraseFromAnotherPhone(at(9))
    await foreground(app)
    expect(await daysHere()).toEqual([])
    expect(await healthState()).toBe(state)
    expect(await answersHere()).toEqual(answers)
    expect(server.healthAnswers()).toEqual(sent)
    // The agreement versions are read too; the stand-in server doesn't list that call.
    // Asked twice: the second time for the moment of the delete, once it is followed.
    expect(server.calls).toEqual(['health_erase_status', 'health_erase_status', 'sync_pull:user_settings', 'sync_pull:consents'])
  })

  it('5: a "no" waits here: the copy goes and the "no" arrives', async () => {
    const { server, sync } = await syncedPhone()
    await answer(sync, false, at(8))
    server.eraseFromAnotherPhone(at(9))
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await daysHere()).toEqual([])
    expect(server.healthAnswers()).toEqual([true, false])
    expect(otherCalls(server)).toEqual([])
  })

  it('5: the same, and the server doesn\'t say whether there was a delete: the "no" arrives, the copy stays, and the retry removes it', async () => {
    const app = await syncedPhone()
    const { server, sync } = app
    await answer(sync, false, at(8))
    server.eraseFromAnotherPhone(at(9))
    server.cutOff('health_erase_status')
    await foreground(app)
    expect(server.healthAnswers()).toEqual([true, false])
    expect(await daysHere()).toEqual(days)
    expect(server.calls.filter((name) => name.startsWith('sync_pull'))).toEqual([])
    expect(app.delays()).toHaveLength(1)

    server.reconnect()
    await app.runWaitingPass()
    expect(await daysHere()).toEqual([])
    expect(otherCalls(server)).toEqual([])
  })

  it('5: a refused "yes" and a question without an answer: the sync is still tried again', async () => {
    const { server, sync: earlier } = await syncedPhone()
    const rpc: RpcCaller = async (fn, args) =>
      args.p_table === 'checkins' ? { data: null, error: { code: 'PT403', message: 'consent_required' } } : server.rpc(fn, args)
    earlier.stop()
    const refused = await openApp(server, { rpc })
    await enter(refused.sync, ['2026-12-06'])
    server.answerOnAnotherPhone(false, at(8))
    server.eraseFromAnotherPhone(at(9))
    server.cutOff('health_erase_status')
    await foreground(refused)
    expect(await isHealthOn()).toBe(true)
    expect(await daysHere()).toHaveLength(3)
    expect(refused.delays()).toHaveLength(1)

    server.reconnect()
    await refused.runWaitingPass()
    expect(await isHealthOn()).toBe(false)
    expect(await daysHere()).toEqual([])
  })

  it('the question has no answer while a newer "yes" waits on the server: health stays off, and at the retry the copy goes first', async () => {
    const server = createAccountServer()
    await storeHealthDecision(db, { recordedAt: at(6) })
    const copyAtPull: number[] = []
    const app = await openApp(server, {
      rpc: async (fn, args) => {
        if (fn === 'sync_pull' && args.p_table === 'consents') copyAtPull.push((await daysHere()).length)
        return server.rpc(fn, args)
      },
    })
    await enter(app.sync)
    await answer(app.sync, false, at(7))
    await foreground(app)
    server.eraseFromAnotherPhone(at(8))
    server.answerOnAnotherPhone(true, at(9))
    copyAtPull.length = 0

    server.cutOff('health_erase_status')
    await foreground(app)
    expect(await isHealthOn()).toBe(false)
    expect(await daysHere()).toEqual(days)
    expect(copyAtPull).toEqual([])

    server.reconnect()
    await app.runWaitingPass()
    expect(await isHealthOn()).toBe(true)
    expect(await daysHere()).toEqual([])
    expect(copyAtPull).toEqual([0])
  })

  it('6: a new phone whose "no" was sent keeps its own entries (RF-134), and a later delete removes them', async () => {
    const server = createAccountServer({ erasedAt: at(5) })
    const auth = createSwitchableAuth()
    await storeHealthDecision(db, { recordedAt: at(6) })
    const app = await openApp(server, { auth })
    await enter(app.sync)
    await answer(app.sync, false, at(7))
    auth.signIn('user-1')
    server.cutOff('health_erase_status')
    await foreground(app)
    expect(server.healthAnswers()).toEqual([true, false])
    server.reconnect()
    await app.runWaitingPass()
    await foreground(app)
    expect(await daysHere()).toEqual(days)

    server.eraseFromAnotherPhone(at(9))
    await foreground(app)
    expect(await daysHere()).toEqual([])
    expect(otherCalls(server)).toEqual([])
  })

  it('8: no new delete: nothing is removed', async () => {
    const app = await syncedPhone()
    app.server.eraseFromAnotherPhone(at(6))
    await foreground(app)
    await foreground(app)
    await enter(app.sync)
    await answer(app.sync, false, at(8))
    await foreground(app)
    await foreground(app)
    expect(await daysHere()).toEqual(days)
  })

  it('8: a delete made here waits and fails: it goes first, so the question isn\'t sent', async () => {
    const app = await syncedPhone()
    await answer(app.sync, false, at(8))
    await foreground(app)
    app.server.cutOff('erase_my_health_data')
    await app.sync.deleteHealthData()
    app.server.calls.length = 0
    await foreground(app)
    expect(app.server.calls.length).toBeGreaterThan(0)
    expect(app.server.calls.filter((name) => name !== 'erase_my_health_data')).toEqual([])
  })

  it('9: two syncs at once: what is entered after the first removal stays', async () => {
    const { server, sync } = await syncedPhone()
    await answer(sync, false, at(8))
    await sync.syncNow()
    sync.stop()
    server.eraseFromAnotherPhone(at(9))
    // Both hear of the delete; the second gets that answer only after the first has finished.
    let asked = 0
    let deliver: () => void = () => undefined
    const delivered = new Promise<void>((resolve) => (deliver = resolve))
    const { sync: reopened } = await openApp(server, {
      rpc: async (fn, args) => {
        const reply = await server.rpc(fn, args)
        if (fn === 'health_erase_status' && (asked += 1) === 2) await delivered
        return reply
      },
    })
    const first = reopened.syncNow()
    const second = reopened.syncNow()
    await first
    expect(await daysHere()).toEqual([])
    await enter(reopened, ['2026-12-12'])
    deliver()
    await second
    expect(await daysHere()).toEqual(['2026-12-12'])
  })
})

describe('a delete made here keeps failing (RF-136)', () => {
  const lastDay = '2026-12-12'
  /** The delete is done here and waits for the server; after it a check-in and a profile answer were entered. */
  const waitingPhone = async () => {
    const app = await syncedPhone()
    app.server.cutOff('erase_my_health_data')
    expect(await app.sync.deleteHealthData()).toMatchObject({ server: 'pending' })
    await enter(app.sync, [lastDay])
    await app.sync.profile.save({ heightCm: 171, wheelchair: true }, { updatedAt: now.toISOString(), newId })
    app.server.calls.length = 0
    return app
  }
  const sentCalls = ['erase_my_health_data', 'sync_push:user_settings', 'sync_push:consents']
  const isWaiting = async ({ sync }: { sync: AppSync }) => (await sync.signOut()).healthErasePending

  it('1: the "no" and the country arrive, no health or profile answer is sent, and nothing is fetched', async () => {
    const app = await waitingPhone()
    await answer(app.sync, false, at(8), { market: 'eu', version: '0.1-eu' })
    await foreground(app)
    // The delete is tried first.
    expect(app.server.calls).toEqual(sentCalls)
    expect(app.server.healthAnswers()).toEqual([true, false])
    expect(app.server.rows('user_settings')).toMatchObject([{ consent_market: 'eu' }])
    expect(app.server.days('checkins')).toEqual(days)
    expect(app.server.rows('profile')).toEqual([])
    expect(await daysHere()).toEqual([lastDay])
    // Still tried again, and what arrived is not sent twice.
    expect(app.delays()).toHaveLength(1)
    app.server.calls.length = 0
    await app.runWaitingPass()
    expect(app.server.calls).toEqual(['erase_my_health_data'])
    expect(await isWaiting(app)).toBe(true)
  })

  it('2 and 3: "no" and then "yes" arrive in that order and no health data moves; once the delete is through, everything syncs and nothing deleted comes back', async () => {
    const app = await waitingPhone()
    await answer(app.sync, false, at(8))
    await answer(app.sync, true, at(9))
    expect(await isHealthOn()).toBe(true)
    await foreground(app)
    expect(app.server.calls).toEqual(['erase_my_health_data', 'sync_push:consents'])
    expect(app.server.healthAnswers()).toEqual([true, false, true])
    expect(app.server.days('checkins')).toEqual(days)

    app.server.reconnect()
    app.server.calls.length = 0
    await app.runWaitingPass()
    expect(app.server.calls[0]).toBe('erase_my_health_data')
    expect(app.server.calls).toContain('sync_pull:checkins')
    expect(app.server.days('checkins')).toEqual([lastDay])
    expect(await daysHere()).toEqual([lastDay])
    expect(app.server.rows('profile')).toHaveLength(1)
    expect(await isWaiting(app)).toBe(false)
  })

  it('3: the same after only a "no": the delete still runs, and nothing else is sent', async () => {
    const app = await waitingPhone()
    await answer(app.sync, false, at(8))
    await foreground(app)
    app.server.reconnect()
    app.server.calls.length = 0
    await app.runWaitingPass()
    expect(app.server.calls[0]).toBe('erase_my_health_data')
    expect(app.server.days('checkins')).toEqual([])
    expect(app.server.calls.filter((name) => name !== 'erase_my_health_data' && !allowedWhileOff.includes(name))).toEqual([])
    expect(await daysHere()).toEqual([lastDay])
  })
})

describe('a "yes" given on another phone after a "no" here (RF-152, Dr. Fatima\'s conditions)', () => {
  const phoneWithNo = async (recordedAt = at(7)) => {
    const app = await syncedPhone()
    await answer(app.sync, false, recordedAt)
    return app
  }

  it('turns health information on here, and everything syncs again', async () => {
    const app = await phoneWithNo()
    await foreground(app)
    app.server.answerOnAnotherPhone(true, at(8))
    await foreground(app)
    expect(await isHealthOn()).toBe(true)
    expect(otherCalls(app.server)).toEqual([])
    await app.runWaitingPass()
    expect(app.server.calls).toContain('sync_pull:checkins')
    expect(await daysHere()).toEqual(days)
  })

  it('1: an answer waiting here goes up before anything is fetched, and an older "yes" never replaces the newer "no"', async () => {
    const app = await phoneWithNo(at(9))
    app.server.answerOnAnotherPhone(true, at(8))
    await foreground(app)
    const { calls } = app.server
    expect(calls.indexOf('sync_push:consents')).toBeGreaterThanOrEqual(0)
    expect(calls.indexOf('sync_push:consents')).toBeLessThan(calls.findIndex((name) => name.startsWith('sync_pull')))
    expect(await answersHere()).toHaveLength(3)
    await foreground(app)
    expect(await isHealthOn()).toBe(false)
    expect(otherCalls(app.server)).toEqual([])
  })

  it('2: a "yes" for another country, or to a text that is too old, doesn\'t count: this phone asks', async () => {
    const app = await phoneWithNo()
    await foreground(app)
    app.server.answerOnAnotherPhone(true, at(8), '0.1-eu')
    await foreground(app)
    expect(await answersHere()).toHaveLength(3)
    expect(await healthState()).toBe('askAgain')

    app.server.answerOnAnotherPhone(true, at(9))
    app.server.requireTextMajor('uk', 1)
    await foreground(app)
    expect(await answersHere()).toHaveLength(4)
    expect(await healthState()).toBe('updateApp')
    expect(otherCalls(app.server)).toEqual([])
  })

  it('4: AI reading stays off until the person agrees to it again', async () => {
    const app = await syncedPhone()
    const consents = openOnboardingRepository(db, { onRecordChanged: app.sync.onRecordChanged })
    const agreeToAi = (recordedAt: string) => consents.recordConsent({ id: newId(), purpose: 'aiLogging', version: '1.0-uk', language: 'en', granted: true, recordedAt })
    const aiStatus = async () => aiConsentStatusFor(await consents.aiLoggingConsent(), 'uk')
    await agreeToAi(at(7))
    await foreground(app)
    expect(await aiStatus()).toBe('granted')
    // The "no" and the later "yes" of phone A come together.
    app.server.answerOnAnotherPhone(false, at(8))
    app.server.answerOnAnotherPhone(true, at(9))
    await foreground(app)
    expect(await isHealthOn()).toBe(true)
    expect(await aiStatus()).toBe('needed')
    await answer(app.sync, false, new Date(2026, 11, 12, 9, 10).toISOString())
    await foreground(app)
    app.server.answerOnAnotherPhone(true, new Date(2026, 11, 12, 9, 20).toISOString())
    await foreground(app)
    expect(await isHealthOn()).toBe(true)
    expect(await aiStatus()).toBe('needed')
    await agreeToAi(new Date(2026, 11, 12, 9, 30).toISOString())
    expect(await aiStatus()).toBe('granted')
  })

  it('5: a phone where nobody answered reads only the consent decisions and keeps only the position', async () => {
    const server = createAccountServer({ erasedAt: at(5) })
    const app = await openApp(server)
    server.answerOnAnotherPhone(true, at(8))
    await foreground(app)
    expect(await app.sync.syncNow()).toBe('notAllowed')
    expect(server.calls).toEqual(['sync_pull:consents'])
    expect(await answersHere()).toEqual([])
    expect(await healthState()).toBeNull()
  })

  it('another account on this phone asks nothing, and gets nothing', async () => {
    const { server, sync } = await phoneWithNo()
    await sync.syncNow()
    sync.stop()
    server.answerOnAnotherPhone(true, at(8))
    server.eraseFromAnotherPhone(at(9))
    server.calls.length = 0
    const other = await openApp(server, { auth: createSwitchableAuth('user-2') })
    await foreground(other)
    expect(await other.sync.syncNow()).toBe('notAllowed')
    expect(server.calls).toEqual([])
    expect(await isHealthOn()).toBe(false)
    expect(await daysHere()).toEqual(days)
  })
})
