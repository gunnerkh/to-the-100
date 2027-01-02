/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { readHealthAnswersDiffer, storeHealthAnswersDifferSeen, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { createAiConsentGate } from '../aiConsent'
import { openOnboardingRepository } from '../healthConsent'
import { createAppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

// Two phones gave different answers (RF-226, architecture 5.3.13), with the app's real sync: what goes to the server and what
// comes back. The rule itself is tested on the server (pgTAP 47).

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-27T10:00:00.000Z')
const lastNoAt = '2026-12-27T08:00:00.123456'

let userId: string | null
let signIn: (id: string) => void
const auth: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId }),
  storedUserId: async () => userId,
  currentSession: async () => (userId ? { userId, accessToken: 'token' } : null),
  onChange: (listener) => {
    signIn = (id) => {
      userId = id
      listener({ userId: id })
    }
    return () => undefined
  },
  signOut: async () => undefined,
}

type Row = Record<string, unknown> & { id: string }
const otherPhonesNo: Row = {
  id: '99999999-9999-4999-8999-999999999999',
  updated_at: `${lastNoAt}+00:00`,
  deleted: false,
  device_id: 'phone-b',
  purpose: 'health_processing',
  item: null,
  consent_version: '0.1-uk',
  language: 'en',
  granted: false,
  decided_at: '2026-12-27T08:00:00+00:00',
  phone_decided_at: '2026-12-27T08:00:00.000000Z',
  made_after: null,
  order_unknown_with: null,
}

// The third part (up to when deletes are known, RF-261) is later than the "no": a decision made here must never claim it.
const afterTheNo = `${lastNoAt}Z,${otherPhonesNo.id},2026-12-27T09:59:59.654321Z`

/** `mark`: what the server answers about a pushed decision; left out, as the server's rule says for `otherPhonesNo`. */
const createServer = ({ rows = [otherPhonesNo], mark }: { rows?: Row[]; mark?: Record<string, unknown> } = {}) => {
  const server = { isDown: false, breaksAfterFirstPage: false, pushed: [] as Row[], calls: [] as string[] }
  const hadReceivedTheNo = ({ made_after: madeAfter }: Row) => typeof madeAfter === 'string' && madeAfter >= `${lastNoAt}Z`
  const markFor = (row: Row) => (row.granted && rows.includes(otherPhonesNo) && !hadReceivedTheNo(row) ? { order_unknown_with: otherPhonesNo.id, decided_at: '2026-12-27T07:59:59.999999+00:00' } : {})
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    server.calls.push(`${fn} ${String(args.p_table)}`)
    if (server.isDown) return { data: null, error: { code: 'XX000', message: 'down' } }
    if (fn === 'sync_push') {
      const records = (args.p_records as { record: Row }[]).map(({ record }) => record)
      if (args.p_table === 'consents') server.pushed.push(...records)
      return { data: { accepted: records.map((record) => ({ ...record, ...(mark ?? markFor(record)), updated_at: '2026-12-27T10:00:01.000001+00:00' })) }, error: null }
    }
    const isFirst = args.p_table === 'consents' && args.p_cursor === null
    if (server.breaksAfterFirstPage && args.p_table === 'consents') {
      if (!isFirst) return { data: null, error: { code: 'XX000', message: 'down' } }
      return { data: { records: rows, next_cursor: afterTheNo, has_more: true }, error: null }
    }
    return { data: { records: isFirst ? rows : [], next_cursor: isFirst && rows.length > 0 ? afterTheNo : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  return Object.assign(server, { rpc })
}

let db: SqlDatabase
const opened: { stop: () => void }[] = []

beforeEach(async () => {
  userId = null
  db = await openTestDatabase()
})
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (rpc: RpcCaller) => {
  const consents = openOnboardingRepository(db)
  const sync = await createAppSync({
    db,
    backend: { auth, rpc },
    hasHealthConsent: () => consents.hasHealthConsent(),
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
  })
  opened.push(sync)
  const answer = (granted: boolean) =>
    consents.recordHealthDecision({ granted, version: '0.1-uk', market: 'uk', language: 'en', recordedAt: now().toISOString(), newId })
  return { sync, consents, answer }
}
const stored = () => db.getAll<{ id: string }>('SELECT id FROM consents')

describe('signing in before the first answer', () => {
  it("reads the account's answers, stores none of them, and the first \"yes\" says it knew the last \"no\"", async () => {
    const server = createServer()
    const { sync, answer } = await openPhone(server.rpc)
    signIn('user-1')
    await sync.scheduler.settled()
    expect(server.calls).toEqual(['sync_pull consents'])
    expect([await stored(), await db.getAll('SELECT consent_market FROM user_settings')]).toEqual([[], []])

    await answer(true)
    await sync.syncNow()
    expect(server.pushed).toMatchObject([{ granted: true, made_after: `${lastNoAt}Z`, phone_decided_at: '2026-12-27T10:00:00.000Z', device_id: sync.deviceId }])
    // The ordinary download starts at the beginning, so the "no" is in this phone's history too.
    expect(await stored()).toHaveLength(2)
  })

  it('saves the answer without it when the server can\'t be read', async () => {
    const server = createServer()
    const { sync, answer } = await openPhone(server.rpc)
    server.isDown = true
    signIn('user-1')
    await sync.scheduler.settled()
    server.isDown = false
    await answer(true)
    await sync.syncNow()
    expect(server.pushed).toMatchObject([{ granted: true, made_after: null }])
  })

  it('keeps no position of a read that stopped half way', async () => {
    const server = createServer()
    server.breaksAfterFirstPage = true
    const { sync, answer } = await openPhone(server.rpc)
    signIn('user-1')
    await sync.scheduler.settled()
    expect(await db.getAll("SELECT key FROM sync_state WHERE key IN ('consents.readUpTo', 'cursor.consents')")).toEqual([])
    server.breaksAfterFirstPage = false
    await answer(true)
    await sync.syncNow()
    expect(server.pushed).toMatchObject([{ made_after: null }])
  })

  it('keeps the position apart from the download, which starts at the beginning and brings every answer', async () => {
    const server = createServer()
    const { sync, answer } = await openPhone(server.rpc)
    signIn('user-1')
    await sync.scheduler.settled()
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'cursor.%' OR key LIKE 'fullPull.%'")).toEqual([])
    await answer(false)
    await sync.syncNow()
    expect((await stored()).map(({ id }) => id)).toContain(otherPhonesNo.id)
  })

  it('an answer does not wait for a slow read', async () => {
    const server = createServer()
    const { sync, consents, answer } = await openPhone(async (...call) => (call[0] === 'sync_pull' ? new Promise<never>(() => undefined) : server.rpc(...call)))
    signIn('user-1')
    await answer(true)
    expect(await consents.hasHealthConsent()).toBe(true)
    sync.stop()
  })

  it('reads nothing while signed out, and nothing for another account than the owner of this phone\'s data', async () => {
    const server = createServer()
    const { sync } = await openPhone(server.rpc)
    sync.request('foreground')
    await sync.scheduler.settled()
    expect(server.calls).toEqual([])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('syncedUserId', 'owner')")
    signIn('user-2')
    await sync.scheduler.settled()
    expect(server.calls).toEqual([])
  })

  it('an account without an answer gives no position', async () => {
    const server = createServer({ rows: [] })
    const { sync, answer } = await openPhone(server.rpc)
    signIn('user-1')
    await sync.scheduler.settled()
    await answer(true)
    await sync.syncNow()
    expect(server.pushed).toMatchObject([{ made_after: null }])
  })
})

describe('a download that stops between two pages', () => {
  it('claims a moment less until the last page is there: the next page can hold a "no" of the same time', async () => {
    const server = createServer()
    const { sync, answer } = await openPhone(server.rpc)
    await answer(true)
    userId = 'user-1'
    server.breaksAfterFirstPage = true
    await sync.syncNow()
    expect(await stored()).toHaveLength(2)
    await answer(false)
    server.breaksAfterFirstPage = false
    await sync.syncNow()
    await answer(true)
    await sync.syncNow()
    expect(server.pushed).toHaveLength(3)
    const [, between, after] = server.pushed
    expect(String(between?.made_after) < `${lastNoAt}Z`).toBe(true)
    expect(String(between?.made_after)).toMatch(/^2026-12-27T08:00:00\.12/)
    expect(after?.made_after).toBe(`${lastNoAt}Z`)
  })
})

describe('one phone: "no", installed again, then "yes" in setup', () => {
  const isOnEverywhere = async (consents: ReturnType<typeof openOnboardingRepository>) => ({
    isOn: await consents.hasHealthConsent(),
    marked: (await db.getAll('SELECT id FROM consents WHERE order_unknown_with IS NOT NULL')).length,
  })

  it('signed in before setup: the "yes" counts', async () => {
    const { sync, consents, answer } = await openPhone(createServer().rpc)
    signIn('user-1')
    await sync.scheduler.settled()
    await answer(true)
    await sync.syncNow()
    expect(await isOnEverywhere(consents)).toEqual({ isOn: true, marked: 0 })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it('signed in at the end of setup: the phone could not know of the "no", so health is off and Home says so once', async () => {
    const server = createServer()
    const { sync, consents, answer } = await openPhone(server.rpc)
    await answer(true)
    userId = 'user-1'
    await sync.syncNow()
    expect(await isOnEverywhere(consents)).toEqual({ isOn: false, marked: 1 })
    const pair = await readHealthAnswersDiffer(db)
    expect(pair).toHaveLength(1)

    await storeHealthAnswersDifferSeen(db, pair)
    await sync.syncNow()
    expect(await readHealthAnswersDiffer(db)).toEqual([])
    // "OK" recorded nothing, and a "yes" after it counts: this phone has the "no" now.
    expect(server.pushed).toHaveLength(1)
    await answer(true)
    await sync.syncNow()
    expect(await isOnEverywhere(consents)).toEqual({ isOn: true, marked: 1 })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })
})

it('a "yes" the server marks is off on this phone as soon as it answers, before the "no" is here', async () => {
  const server = createServer({ rows: [], mark: { order_unknown_with: otherPhonesNo.id } })
  const { sync, consents, answer } = await openPhone(server.rpc)
  userId = 'user-1'
  await answer(true)
  expect(await consents.hasHealthConsent()).toBe(true)
  await sync.syncNow()
  expect(await consents.hasHealthConsent()).toBe(false)
  expect(await db.getAll('SELECT granted, order_unknown_with FROM consents')).toEqual([{ granted: 1, order_unknown_with: otherPhonesNo.id }])
})

it('AI reading is asked for again, not as a changed text, after an uncertain "no" and a new "yes" to health', async () => {
  const no = { ...otherPhonesNo, order_unknown_with: 'the-yes', updated_at: '2026-12-27T10:00:02.000000+00:00', decided_at: '2026-12-27T10:00:02+00:00' }
  const server = createServer({ rows: [no] })
  const { sync, consents, answer } = await openPhone(server.rpc)
  const gate = createAiConsentGate({ openConsents: async () => consents, openSync: async () => sync, newId, now })
  await answer(true)
  await gate.decide(true, 'en', 'uk')
  expect(await gate.status()).toBe('granted')
  userId = 'user-1'
  await sync.syncNow()
  expect(await gate.status()).toBe('needed')
  await answer(true)
  expect([await gate.hasHealthConsent(), await gate.status()]).toEqual([true, 'needed'])
})

it('opening the health or AI text asks for a pass, and the text does not wait for it', async () => {
  const server = createServer()
  const { sync, consents } = await openPhone(server.rpc)
  const request = jest.fn()
  const gate = createAiConsentGate({ openConsents: async () => consents, openSync: async () => ({ ...sync, request }), newId, now })
  await gate.healthText()
  expect(request).toHaveBeenCalledWith('recordSaved')
  const isStuck = createAiConsentGate({ openConsents: async () => consents, openSync: () => new Promise(() => undefined), newId, now })
  expect(await isStuck.healthText()).toMatchObject({ needsAppUpdate: false })
})
