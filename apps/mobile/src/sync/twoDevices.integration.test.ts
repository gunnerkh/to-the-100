/**
 * @jest-environment node
 */
// Two simulated phones on one account, against the local Supabase stack: real Auth (email code), the real
// sync_push and sync_pull RPCs, the real outbox, sync store and check-in repository on an in-memory SQLite
// database per phone. Run with `pnpm --filter @tothe100/mobile test:sync-integration` (needs `supabase start`
// in apps/backend). Skipped in the normal test run.
// First: Node's own web streams instead of the preset's polyfill, or undici can wait for ever on a response body
// (RF-25: the sign-ins that hung on CI).
import '../nodeWebStreams'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  withRequestTimeout,
  type AuthService,
  type SecureKeyValueStore,
} from '@tothe100/platform-auth'
import { createOnboardingRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { SyncTransportError } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
// The jest-expo preset replaces the global fetch with a mock; undici is Node's own fetch.
import { fetch as nodeFetch } from 'undici'
import { createCheckInStore, type CheckInStore } from '../checkInStore'
import { aiLoggingConsentPurpose, consentVersionFor, healthConsentPurpose } from '../consts'
import { createAppSync, type AppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

// platform-auth's index also exports the Keychain store; this test keeps sessions in memory instead.
jest.mock('expo-secure-store', () => ({}))

const url = process.env.SYNC_TEST_SUPABASE_URL
const publishableKey = process.env.SYNC_TEST_PUBLISHABLE_KEY
const secretKey = process.env.SYNC_TEST_SECRET_KEY
// Skipped in `pnpm test` (no stack). CI runs it in the `integration` job (RF-25, .github/workflows/ci.yml) with
// REQUIRE_STACK=1, which turns a missing stack into a failure so CI never passes by skipping.
if (!(url && publishableKey && secretKey) && process.env.REQUIRE_STACK === '1') {
  throw new Error('REQUIRE_STACK=1 but SYNC_TEST_SUPABASE_URL, SYNC_TEST_PUBLISHABLE_KEY or SYNC_TEST_SECRET_KEY is not set')
}
const describeIfStack = url && publishableKey && secretKey ? describe : describe.skip

// sync_pull holds rows back until they are older than the settle window (10 s, sync_settle_window()).
const settleWindowMs = 10_000

// RF-25: in CI the hang moved between tests from run to run, so every request and every step has a limit.
// One request to the stack: aborted after 10 s, logged by method and path (never the query or body).
const requestTimeoutMs = 10_000
const requestTimeout = {
  timeoutMs: requestTimeoutMs,
  onTimeout: ({ method, path }: { method: string; path: string }) => console.warn(`Request timed out after ${requestTimeoutMs / 1000} s: ${method} ${path}`),
}
// One awaited step: a network call (one request, so above the request limit), or a sync pass (up to 4 attempts
// of one request each, with back-off between them, in the table where it stops).
const callDeadlineMs = 20_000
const syncDeadlineMs = 60_000

// A stall fails with the step's name instead of the test's 120 s timeout.
const step = async <T,>(name: string, work: PromiseLike<T>, deadlineMs = callDeadlineMs): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Step "${name}" did not finish within ${deadlineMs / 1000} s`)), deadlineMs)
  })
  try {
    return await Promise.race([Promise.resolve(work), deadline])
  } finally {
    clearTimeout(timer)
  }
}

const memoryKeyStore = (): SecureKeyValueStore => {
  const items = new Map<string, string>()
  return {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      items.set(key, value)
    },
    removeItem: async (key) => {
      items.delete(key)
    },
  }
}

type Phone = { name: string; client: SupabaseClient; db: SqlDatabase; sync: AppSync; checkIns: CheckInStore; auth: AuthService }

const realFetch = nodeFetch as unknown as typeof fetch

// One service-role client for the whole file, so no admin client is left behind per call.
let adminClient: SupabaseClient | undefined
const admin = (): SupabaseClient => {
  adminClient ??= createClient(url ?? '', secretKey ?? '', {
    global: { fetch: withRequestTimeout(realFetch, requestTimeout) },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return adminClient
}

// The code the email would carry, from the admin API instead of the mail catcher.
const emailCode = async (label: string, email: string): Promise<string> => {
  const { data, error } = await step(`${label}: sign-in code`, admin().auth.admin.generateLink({ type: 'magiclink', email }))
  if (error || !data.properties.email_otp) throw new Error('Could not create a sign-in code')
  return data.properties.email_otp
}

// Every phone a test opens, closed after the test (afterEach) so nothing of one test runs into the next.
const openedPhones: Phone[] = []

const closePhone = async (phone: Phone) => {
  phone.sync.stop()
  await phone.client.removeAllChannels()
  await phone.client.auth.stopAutoRefresh()
  await phone.db.close()
}

const openPhone = async (name: string, email: string, { consent = true } = {}): Promise<Phone> => {
  const client = createBackendClient({
    url: url ?? '',
    publishableKey: publishableKey ?? '',
    storage: createChunkedSessionStorage(memoryKeyStore()),
    autoRefreshToken: false,
    fetch: realFetch,
    requestTimeout,
  })
  const auth = createAuthService(client.auth)
  const code = await emailCode(name, email)
  expect(await step(`${name}: sign in`, auth.verifyEmailCode(email, code))).toBe('signedIn')

  const db = await step(`${name}: open the database`, openTestDatabase())
  const consents = createOnboardingRepository(db)
  if (consent) {
    // The version today's app records: dated, so major 0, which counts only where the floor is 0 (local
    // supabase/seed.sql), and only in the market of the server's user_settings row (set in beforeAll; architecture 13.4).
    await consents.recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: new Date().toISOString() })
  }
  const sync = await step(
    `${name}: start sync`,
    createAppSync({
      db,
      backend: { auth, rpc: (fn, args) => client.rpc(fn, args) },
      hasHealthConsent: async () => (await consents.latestConsent(healthConsentPurpose))?.granted === true,
      allowsProductEvents: async () => false,
      appVersion: 'test',
      newId: randomUUID,
      now: () => new Date(),
    }),
  )
  sync.stop()
  const checkIns = createCheckInStore(sync.checkIns, { now: () => new Date(), newId: randomUUID, deviceId: sync.deviceId })
  const phone = { name, client, db, sync, checkIns, auth }
  openedPhones.push(phone)
  // The health-data consent recorded in onboarding reaches the server first, so the counts below are the test's own.
  if (consent) await syncOk(phone)
  return phone
}

// One sync pass with its own deadline.
const syncNow = (phone: Phone) => step(`${phone.name}: sync`, phone.sync.syncNow(), syncDeadlineMs)

// Where and why a pass stopped: the phase, the table and the error kind and code, never a server message.
const whyFailed = (result: Awaited<ReturnType<AppSync['syncNow']>>): string => {
  if (result === 'notAllowed') return 'not allowed'
  if (result.status === 'complete') return 'complete'
  const { error } = result
  const reason = error instanceof SyncTransportError ? `${error.kind}${error.code ? ` ${error.code}` : ''}` : error instanceof Error ? error.name : 'unknown'
  return `${result.phase} ${result.table}: ${reason}`
}

const syncOk = async (phone: Phone) => {
  const result = await syncNow(phone)
  if (result === 'notAllowed' || result.status !== 'complete') throw new Error(`${phone.name}: sync did not complete (${whyFailed(result)})`)
  return result
}

const healthVersion = consentVersionFor('default')

// A pass the server stopped because the account's health-data consent no longer counts (PT403): the consents were
// pulled first, the health tables refused.
const isConsentRequired = (result: Awaited<ReturnType<AppSync['syncNow']>>) =>
  result !== 'notAllowed' && result.status === 'failed' && result.error instanceof SyncTransportError && result.error.kind === 'consentRequired'

// Syncs until the check (a pull result) holds, for at most the settle window plus a margin. With
// `consentRequiredIsOk`, a pass stopped by the server's consent_required counts as done.
const syncUntil = async (phone: Phone, check: () => Promise<boolean>, { consentRequiredIsOk = false } = {}) => {
  const deadline = Date.now() + settleWindowMs + 8000
  for (;;) {
    if (consentRequiredIsOk) {
      const result = await syncNow(phone)
      if (!isConsentRequired(result) && (result === 'notAllowed' || result.status !== 'complete')) {
        throw new Error(`${phone.name}: sync did not complete (${whyFailed(result)})`)
      }
    } else {
      await syncOk(phone)
    }
    if (await step(`${phone.name}: check the pulled data`, check())) return
    if (Date.now() > deadline) throw new Error(`${phone.name}: the change did not arrive`)
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}

const serverRows = async (userId: string) => {
  const { data, error } = await step('read the server check-ins', admin().from('checkins').select('id, day, mood, deleted').eq('user_id', userId).order('day'))
  if (error) throw new Error('Could not read the server rows')
  return data
}

describeIfStack('sync between two phones on one account (local Supabase)', () => {
  const email = `two-phones-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    const { data, error } = await step('create the test user', admin().auth.admin.createUser({ email, email_confirm: true }))
    if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code} ${error?.name})`)
    userId = data.user.id
    // The market setting the server checks health grants against (C3). The app does not sync it yet (after F8).
    const settings = await step('set the market', admin().from('user_settings').insert({ user_id: userId, consent_market: 'ww' }))
    if (settings.error) throw new Error(`Could not set the market (${settings.error.code})`)
  })

  afterEach(async () => {
    // Sync, realtime channels, token refresh and the database of every phone the test opened: a test that timed out
    // must not keep working against the stack while the next one runs.
    await Promise.all(openedPhones.splice(0).map(closePhone))
  })

  afterAll(async () => {
    // Cascades to every synced row of the user.
    if (userId) await step('delete the test user', admin().auth.admin.deleteUser(userId))
    await admin().removeAllChannels()
    await admin().auth.stopAutoRefresh()
  })

  it('syncs a check-in from phone A to phone B, then the delete', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-30'

    await phoneA.checkIns.saveAnswers(day, { mood: 4, goodGroups: ['vegetables'], drinks: 0, sleepEnd: '2026-11-30T07:00:00+01:00' })
    const pushed = await syncOk(phoneA)
    expect(pushed.pushed).toBe(1)
    expect(await phoneA.sync.outbox.size()).toBe(0)

    const [onServer] = await serverRows(userId)
    expect(onServer).toMatchObject({ day, mood: 4, deleted: false })
    const recordId = onServer?.id ?? ''

    await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(day)) !== null)
    expect(await phoneB.sync.checkIns.loadDay(day)).toMatchObject({
      id: recordId,
      mood: 4,
      goodGroups: ['vegetables'],
      drinks: 0,
      // Local-only fields never leave phone A.
      sleepEnd: null,
    })

    await phoneA.sync.checkIns.deleteDay(day, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    // Tombstones keep no content (architecture 5.3.5, Dr. Fatima R2): the server stores the delete empty (migration
    // 20261214100000_tombstone_content), and both phones' copies are empty too (platform-storage migration 9).
    expect(await serverRows(userId)).toMatchObject([{ id: recordId, deleted: true, mood: null }])
    expect((await phoneA.sync.checkIns.getSyncRecords([recordId])).get(recordId)).toMatchObject({ deleted: true, mood: null, goodGroups: null })

    await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(day)) === null)
    expect((await phoneB.sync.checkIns.getSyncRecords([recordId])).get(recordId)).toMatchObject({ deleted: true, mood: null, goodGroups: null, drinks: null })
  })

  it('keeps one record when both phones fill in the same day offline', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-29'

    await phoneA.checkIns.saveAnswers(day, { mood: 2 })
    await phoneB.checkIns.saveAnswers(day, { mood: 5, rested: 3 })

    await syncOk(phoneA)
    const second = await syncOk(phoneB)
    expect(second.rekeyed).toHaveLength(1)

    const live = (await serverRows(userId)).filter((row) => row.day === day && !row.deleted)
    expect(live).toHaveLength(1)
    const serverId = live[0]?.id
    expect(await phoneB.sync.checkIns.loadDay(day)).toMatchObject({ id: serverId, mood: 5, rested: 3 })

    await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(day))?.mood === 5)
    expect(await phoneA.sync.checkIns.loadDay(day)).toMatchObject({ id: serverId, mood: 5, rested: 3 })
  })

  it('syncs a confirmed meal log (food day) to the other phone, without grams or the log count', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-27'
    const options = { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId }

    await phoneA.sync.foodDays.addLog(day, { goodGroups: ['vegetables'], limitGroups: ['sugaryDrinks'], alcoholGrams: 0, source: 'photo' }, options)
    await phoneA.sync.foodDays.addLog(day, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 13.02, source: 'voice' }, options)
    expect((await syncOk(phoneA)).pushed).toBe(1)

    const { data, error } = await step('read the server food days', admin().from('food_days').select('*').eq('user_id', userId).eq('day', day))
    if (error) throw new Error('Could not read the server food days')
    expect(data).toHaveLength(1)
    expect(data[0]).toMatchObject({ good_groups: ['vegetables', 'fruit'], limit_groups: ['sugaryDrinks'], source: 'voice', deleted: false })
    expect(data[0]).not.toHaveProperty('alcohol_grams')

    await syncUntil(phoneB, async () => (await phoneB.sync.foodDays.loadDay(day)) !== null)
    expect(await phoneB.sync.foodDays.loadDay(day)).toMatchObject({
      goodGroups: ['vegetables', 'fruit'],
      limitGroups: ['sugaryDrinks'],
      source: 'voice',
      // Grams and the count stay on phone A.
      alcoholGrams: 0,
      logCount: 0,
    })
    expect((await phoneA.sync.foodDays.loadDay(day))?.alcoholGrams).toBeCloseTo(13.02)
  })

  it('syncs the weekly review (answers, typed weight, focus) to the other phone, then a deleted focus', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-11-23'
    const focusWeek = '2026-11-30'
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    await phoneA.sync.weeklyAnswers.saveAnswers(week, { socialDays: 3, callShare: 0.5, sittingHours: 7.5 }, options())
    await phoneA.sync.weeklyAnswers.markCompleted(week, '2026-11-29T18:00:00.000Z', options())
    await phoneA.sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72.4, itemAnswers: null }, options())
    await phoneA.sync.periodicAnswers.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 17, itemAnswers: [4, 3, 3, 4, 3] }, options())
    await phoneA.sync.focus.saveFocus({ weekStart: focusWeek, pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 10, dismissedPillars: ['activity'] }, options())
    const pushed = await syncOk(phoneA)
    expect(pushed.pushed).toBe(4)
    expect(pushed.parked).toEqual([])
    expect(await phoneA.sync.outbox.size()).toBe(0)

    const { data: weights, error } = await step(
      'read the server weights',
      admin().from('periodic_answers').select('answer_type, value').eq('user_id', userId).eq('answer_type', 'weight'),
    )
    if (error) throw new Error('Could not read the server periodic answers')
    expect(weights).toEqual([{ answer_type: 'weight', value: 72.4 }])

    await syncUntil(phoneB, async () => (await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).length === 1)
    const pulledWeek = await phoneB.sync.weeklyAnswers.loadWeek(week)
    expect(pulledWeek).toMatchObject({ socialDays: 3, callShare: 0.5, sittingHours: 7.5, strengthDays: null })
    // The server writes timestamptz as "+00:00"; the instant is what matters.
    expect(new Date(pulledWeek?.completedAt ?? '').toISOString()).toBe('2026-11-29T18:00:00.000Z')
    expect(await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ answerType: 'weight', value: 72.4 }),
        expect.objectContaining({ answerType: 'who5', value: 17, itemAnswers: [4, 3, 3, 4, 3] }),
      ]),
    )
    // RF-23 PR B (#332): `progressDays` is no longer sent (the server is dropping the column), so phone B gets the
    // server default 0, not phone A's 10.
    expect(await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).toMatchObject([{ pillar: 'sleep', progressDays: 0, dismissedPillars: ['activity'] }])

    await phoneA.sync.focus.deleteFocus(focusWeek, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    await syncUntil(phoneB, async () => (await phoneB.sync.focus.listFocus(focusWeek, focusWeek)).length === 0)
  })

  it('keeps one weekly answers row when both phones answer the same week offline', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-11-16'
    const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })

    await phoneA.sync.weeklyAnswers.saveAnswers(week, { strengthDays: 1 }, options(phoneA))
    await phoneB.sync.weeklyAnswers.saveAnswers(week, { strengthDays: 4 }, options(phoneB))
    await syncOk(phoneA)
    expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)

    const { data, error } = await step(
      'read the server weekly answers',
      admin().from('weekly_answers').select('id, strength_days').eq('user_id', userId).eq('week_start', week).eq('deleted', false),
    )
    if (error) throw new Error('Could not read the server weekly answers')
    // Last write wins per row (architecture 5.3.4 decision 7).
    expect(data).toEqual([{ id: expect.any(String), strength_days: 4 }])
    await syncUntil(phoneA, async () => (await phoneA.sync.weeklyAnswers.loadWeek(week))?.strengthDays === 4)
    expect((await phoneA.sync.weeklyAnswers.loadWeek(week))?.id).toBe(data[0]?.id)
  })

  it('consents: phone B pulls phone A\'s AI decision and the health-off cascade; done_at syncs (decisions 44 and 9)', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const consentsA = createOnboardingRepository(phoneA.db)
    const consentsB = createOnboardingRepository(phoneB.db)
    const day = '2026-11-26'

    await consentsA.recordConsent({ id: randomUUID(), purpose: aiLoggingConsentPurpose, version: '0.1-en', granted: true, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    await phoneA.checkIns.saveAnswers(day, { mood: 3 })
    await phoneA.sync.checkIns.setDoneAt(day, '2026-11-26T21:00:00.000Z', { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })
    const pushed = await syncOk(phoneA)
    expect(pushed.rejected).toEqual([])

    await syncUntil(phoneB, async () => (await consentsB.aiLoggingConsent())?.granted === true && (await phoneB.sync.checkIns.loadDay(day)) !== null)
    expect(await consentsB.aiLoggingConsent()).toMatchObject({ granted: true, version: '0.1-en', deviceId: phoneA.sync.deviceId })
    expect(new Date((await phoneB.sync.checkIns.loadDay(day))?.doneAt ?? '').toISOString()).toBe('2026-11-26T21:00:00.000Z')
    // Pulled decisions are history on B, not B's own changes.
    expect(await phoneB.sync.outbox.size()).toBe(0)

    // Undo Done on B reaches A.
    await phoneB.sync.checkIns.setDoneAt(day, null, { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneB.sync.deviceId })
    await syncOk(phoneB)
    await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(day))?.doneAt === null)

    // A turns the health-data consent off: AI logging goes off too, and B sees both.
    await consentsA.withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
    // Without the consent A pushes only its waiting consent rows: both reach the server, nothing is pulled.
    const { data: before } = await step('count the server consents', admin().from('consents').select('id').eq('user_id', userId))
    expect(await syncOk(phoneA)).toMatchObject({ pushed: 2, rejected: [] })
    const { data: after } = await step('count the server consents again', admin().from('consents').select('id').eq('user_id', userId))
    expect((after ?? []).length - (before ?? []).length).toBe(2)

    // The server no longer counts the account's health grant, so B's pass stops at the health tables after the
    // consents were pulled (architecture 13.4).
    await syncUntil(phoneB, async () => !(await consentsB.hasHealthConsent()), { consentRequiredIsOk: true })
    expect(await consentsB.aiLoggingConsent()).toMatchObject({ granted: false })

    // Decision 44 on the server: an AI grant pushed while the latest health-data decision is "no" is refused.
    const sneaky = randomUUID()
    await phoneB.sync.outbox.enqueue(
      'consents',
      { id: sneaky, updatedAt: new Date().toISOString(), deleted: false, deviceId: null, purpose: 'ai_logging', item: null, consentVersion: '0.1-en', granted: true, decidedAt: new Date().toISOString() },
      'insert',
    )
    const refused = await syncNow(phoneB)
    expect(refused).toMatchObject({ rejected: [{ table: 'consents', id: sneaky, reason: 'forbidden' }] })
  })

  it('sends nothing from a phone without health-data consent, even when signed in', async () => {
    const phoneC = await openPhone('C', email, { consent: false })
    await phoneC.checkIns.saveAnswers('2026-11-28', { mood: 3 })

    expect(await syncNow(phoneC)).toBe('notAllowed')
    expect((await serverRows(userId)).filter((row) => row.day === '2026-11-28')).toEqual([])
    // Still queued on the phone, for when consent is given.
    expect(await phoneC.sync.outbox.size()).toBe(1)
  })

  // Architecture 5.3.3: the database belongs to the first account. Account B signing in on phone A never syncs.
  it('another account signing in on phone A: no push and no pull, and the app is told', async () => {
    const otherEmail = `other-account-${randomUUID()}@example.test`
    const { data, error } = await step('create the second user', admin().auth.admin.createUser({ email: otherEmail, email_confirm: true }))
    if (error || !data.user) throw new Error('Could not create the second test user')
    const otherUserId = data.user.id
    try {
      const phoneA = await openPhone('A', email)
      await phoneA.checkIns.saveAnswers('2026-11-27', { mood: 2 })
      const mismatch = jest.fn()
      phoneA.sync.onAccountMismatch(mismatch)

      const code = await emailCode('second user', otherEmail)
      expect(await step('second user signs in on phone A', phoneA.auth.verifyEmailCode(otherEmail, code))).toBe('signedIn')

      expect(await syncNow(phoneA)).toBe('notAllowed')
      expect(mismatch).toHaveBeenCalled()
      expect(await step('account binding', phoneA.sync.accountBinding())).toBe('otherAccount')
      expect(await serverRows(otherUserId)).toEqual([])
      // Still queued for the first account.
      expect(await phoneA.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the second user', admin().auth.admin.deleteUser(otherUserId))
    }
  })
})
