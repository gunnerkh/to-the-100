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
import { calculateScore, checkInDayFor } from '@tothe100/core-scoring'
import { createOnboardingRepository, hasUnsentSleepTimes, type HealthNumberInput, type SetupChoices, type SqlDatabase } from '@tothe100/platform-storage'
import { maxRejections, SyncTransportError } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
// The jest-expo preset replaces the global fetch with a mock; undici is Node's own fetch.
import { fetch as nodeFetch } from 'undici'
import { addDays } from '../checkInAnswers'
import { checkInHistoryFor, checkInScoringInputFor } from '../checkInScore'
import { createCheckInStore, type CheckInStore } from '../checkInStore'
import { aiLoggingConsentPurpose, healthConsentPurpose, healthConsentVersionFor } from '../consts'
import { openOnboardingRepository } from '../healthConsent'
import { defaultRhythm, emptyAnswers, emptyBaseline, emptyProfile, type OnboardingAnswers, type ReviewDay } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { reviewDayOn } from '../reviewDays'
import { createReviewDaysStore } from '../reviewDaysStore'
import { toPeriodicAnswerInput } from '../weeklyReviewScore'
import { createAppSync, type AppSync, type SessionRpcCaller } from './appSync'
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

// `beforeFirstSync` runs on the new phone's local data before its first pass (say, onboarding answers saved before the
// account existed on this phone).
const openPhone = async (
  name: string,
  email: string,
  {
    consent = true,
    newInstallRegion,
    beforeFirstSync,
    throughNetwork = (rpc) => rpc,
  }: { consent?: boolean; newInstallRegion?: string; beforeFirstSync?: (sync: AppSync, db: SqlDatabase) => Promise<unknown>; throughNetwork?: (rpc: SessionRpcCaller) => SessionRpcCaller } = {},
): Promise<Phone> => {
  const sessionStorage = createChunkedSessionStorage(memoryKeyStore())
  const client = createBackendClient({
    url: url ?? '',
    publishableKey: publishableKey ?? '',
    storage: sessionStorage,
    autoRefreshToken: false,
    fetch: realFetch,
    requestTimeout,
  })
  const auth = createAuthService(client.auth, { sessionStorage })
  const code = await emailCode(name, email)
  expect(await step(`${name}: sign in`, auth.verifyEmailCode(email, code))).toBe('signedIn')

  const db = await step(`${name}: open the database`, openTestDatabase())
  const consents = openOnboardingRepository(db)
  // A new install answers the onboarding screen itself: nothing sets its market from outside.
  if (newInstallRegion) {
    const onboarding = createOnboardingStore(consents, { now: () => new Date(), newId: randomUUID, region: newInstallRegion, language: () => 'en' })
    const { consentMarket: market } = await onboarding.load()
    await onboarding.recordHealthDecision({ granted: true, market, language: 'en' })
  } else if (consent) {
    // Test text, major 0, which counts only where the floor is 0 (local
    // supabase/seed.sql), and only in the market of the server's user_settings row (set in beforeAll; architecture 13.4).
    await consents.recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: new Date().toISOString() })
  }
  const sync = await step(
    `${name}: start sync`,
    createAppSync({
      db,
      backend: { auth, rpc: throughNetwork((fn, args, accessToken) => client.rpc(fn, args).setHeader('Authorization', `Bearer ${accessToken}`)) },
      hasHealthConsent: newInstallRegion
        ? () => consents.hasHealthConsent()
        : async () => (await consents.latestConsent(healthConsentPurpose))?.granted === true,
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
  if (beforeFirstSync) await step(`${name}: before the first pass`, beforeFirstSync(sync, db))
  // The health-data consent recorded in onboarding reaches the server first, so the counts below are the test's own.
  if (consent || newInstallRegion) await syncOk(phone)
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

const healthVersion = healthConsentVersionFor('ww')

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

// A confirmed test user with the market the server checks health grants against (C3; the app syncs it read-only).
const createTestUser = async (email: string): Promise<string> => {
  const { data, error } = await step('create the test user', admin().auth.admin.createUser({ email, email_confirm: true }))
  if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code} ${error?.name})`)
  const settings = await step('set the market', admin().from('user_settings').insert({ user_id: data.user.id, consent_market: 'ww' }))
  if (settings.error) throw new Error(`Could not set the market (${settings.error.code})`)
  return data.user.id
}

// Every server row of one user in a table, live rows and tombstones (service role, so RLS hides none).
const serverCount = async (table: string, userId: string): Promise<number> => {
  const { count, error } = await step(`count the server ${table}`, admin().from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId))
  if (error || count === null) throw new Error(`Could not count the server ${table}`)
  return count
}

// Every row of a table on a phone, live rows and tombstones.
const localCount = async (phone: Phone, table: string): Promise<number> =>
  (await phone.db.getFirst<{ n: number }>(`SELECT count(*) AS n FROM "${table}"`))?.n ?? 0

// Past sync_pull's settle window, so the next pull returns every row written before this. A pull inside the window
// leaves the young rows out and says so (held_back, RF-111); the app then keeps a held onboarding copy (tobacco,
// profile) until a pull that held nothing back. The "first pass inside the window" case checks exactly that, without
// this wait; the other cases wait so that their checks are about rows every pull returns.
const waitForSettleWindow = () => new Promise((resolve) => setTimeout(resolve, settleWindowMs + 1000))

// An account of its own, for a case whose checks need to know every row the account has.
const withAccount = async (label: string, run: (email: string, userId: string) => Promise<void>) => {
  const email = `two-phones-${label}-${randomUUID()}@example.test`
  const userId = await createTestUser(email)
  try {
    await run(email, userId)
  } finally {
    await step('delete the test user', admin().auth.admin.deleteUser(userId))
  }
}

// RF-210: the answers from setup, as they are on a phone that finished it on 1 December, before their one-time copy.
type SetupGiven = Partial<Pick<OnboardingAnswers, 'alcohol' | 'mainFocus'>> & {
  weightKg?: number
  closePeople?: OnboardingAnswers['baseline']['closePeople']
  reviewDay?: ReviewDay
}
const setupDay = '2026-12-01'
const finishSetup = (db: SqlDatabase, { alcohol = null, mainFocus = null, weightKg, closePeople, reviewDay = 'sun' }: SetupGiven) => {
  const answers: OnboardingAnswers = {
    ...emptyAnswers,
    alcohol,
    mainFocus,
    profile: { ...emptyProfile, weightKg: weightKg ?? null },
    baseline: { ...emptyBaseline, closePeople: closePeople ?? null },
    rhythm: { ...defaultRhythm, reviewDay },
  }
  const completedAt = `${setupDay}T12:00:00.000Z`
  return createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answers), completedAt, updatedAt: completedAt })
}

// The setup answers and the review day through the stores the screens use.
const setupStoreOn = ({ db, sync }: Phone) =>
  createOnboardingStore(openOnboardingRepository(db), { now: () => new Date(), newId: randomUUID, region: 'GB', language: () => 'en', deviceId: sync.deviceId, setupAnswers: sync.setupAnswers })
const reviewDaysOn = ({ sync }: Phone) => createReviewDaysStore(sync.reviewDays, { now: () => new Date(), newId: randomUUID, deviceId: sync.deviceId })

// The person picks another answer on this phone.
const chooseAnswer = async (phone: Phone, setupChoices: SetupChoices, change: Partial<OnboardingAnswers>) => {
  const store = setupStoreOn(phone)
  const { answers } = await store.load()
  await store.save({ answers: { ...answers, ...change }, currentStep: 'save', completed: true }, { setupChoices })
}

const serverSetupAnswers = async (userId: string) => {
  const { data, error } = await step('read the server setup answers', admin().from('setup_answers').select('id, question, answer, deleted').eq('user_id', userId).order('question'))
  if (error) throw new Error('Could not read the server setup answers')
  return data
}

const serverPeriodicAnswers = async (userId: string) => {
  const { data, error } = await step('read the server periodic answers', admin().from('periodic_answers').select('answer_type, answered_on, value').eq('user_id', userId).eq('deleted', false).order('answer_type'))
  if (error) throw new Error('Could not read the server periodic answers')
  return data
}

const serverReviewDays = async (userId: string) => {
  const { data, error } = await step('read the server review days', admin().from('review_days').select('from_day, day, deleted').eq('user_id', userId).order('from_day'))
  if (error) throw new Error('Could not read the server review days')
  return {
    live: data.filter((row) => !row.deleted).map((row) => ({ fromDay: row.from_day, day: row.day })),
    tombstones: data.filter((row) => row.deleted).map((row) => ({ fromDay: row.from_day, day: row.day })),
  }
}

// Until this phone has exactly the review days the account has now.
const syncReviewDays = async (phone: Phone, userId: string) => {
  const { live } = await serverReviewDays(userId)
  await syncUntil(phone, async () => JSON.stringify(await reviewDaysOn(phone).load()) === JSON.stringify(live))
}

describeIfStack('sync between two phones on one account (local Supabase)', () => {
  const email = `two-phones-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    userId = await createTestUser(email)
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

  // RF-210 part S (docs/architecture/rf210-answers-sync.md section 5). `times` compares instants: the server writes +00:00.
  const sleepDay = '2026-12-26'
  const night = { sleepStart: '2026-12-25T22:00:00.000Z', sleepEnd: '2026-12-26T06:00:00.000Z' }
  const otherNight = { sleepStart: '2026-12-25T23:30:00.000Z', sleepEnd: '2026-12-26T05:00:00.000Z' }
  const noTimes = { sleepStart: null, sleepEnd: null }
  const instant = (time: string | null | undefined) => (time ? new Date(time).toISOString() : null)
  const timesOn = async (phone: Phone) => {
    const record = await phone.sync.checkIns.loadDay(sleepDay)
    return record && { sleepStart: instant(record.sleepStart), sleepEnd: instant(record.sleepEnd) }
  }
  const serverTimes = async (accountId: string) => {
    const { data, error } = await step('read the server sleep times', admin().from('checkins').select('sleep_start, sleep_end').eq('user_id', accountId).eq('day', sleepDay).eq('deleted', false))
    if (error) throw new Error('Could not read the server sleep times')
    return data.map((row) => ({ sleepStart: instant(row.sleep_start as string | null), sleepEnd: instant(row.sleep_end as string | null) }))
  }
  const untilTimes = (phone: Phone, times: typeof night | typeof noTimes) =>
    syncUntil(phone, async () => JSON.stringify(await timesOn(phone)) === JSON.stringify(times))
  /** What phone migration 21 leaves of times confirmed before the update. */
  const confirmBeforeUpdate = async (phone: Phone) => {
    await phone.checkIns.saveAnswers(sleepDay, { mood: 4 })
    await phone.db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2 WHERE day = ?', [night.sleepStart, night.sleepEnd, sleepDay])
  }

  it('RF-210: sleep times reach phone B, the last change wins, an older app leaves them, and clearing them reaches both', () =>
    withAccount('sleep', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      await phoneA.checkIns.saveAnswers(sleepDay, { mood: 4, ...night })
      await phoneB.checkIns.saveAnswers(sleepDay, { mood: 4, ...otherNight })
      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([night])
      expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)
      expect(await serverTimes(accountId)).toEqual([otherNight])
      await untilTimes(phoneA, otherNight)

      // An app from before the update: its record doesn't name the times.
      const [row] = await serverRows(accountId)
      const { data, error } = await step('push as an older app', phoneB.client.rpc('sync_push', { p_table: 'checkins', p_records: [{ op: 'update', record: { id: row?.id, day: sleepDay, mood: 1, deleted: false } }] }))
      expect({ error, accepted: (data as { accepted: unknown[] } | null)?.accepted.length }).toEqual({ error: null, accepted: 1 })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay(sleepDay))?.mood === 1)
      expect(await timesOn(phoneA)).toEqual(otherNight)

      await phoneA.checkIns.saveAnswers(sleepDay, noTimes)
      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([noTimes])
      await untilTimes(phoneB, noTimes)
      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect(await timesOn(phone)).toEqual(noTimes)
      }
      expect(await serverTimes(accountId)).toEqual([noTimes])
    }))

  it('RF-210: sleep times from before the update are copied to the account; a health delete on phone A keeps B\'s waiting ones out', () =>
    withAccount('sleep-before', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(true)
      await syncUntil(phoneA, async () => !(await hasUnsentSleepTimes(phoneA.db)))
      expect(await serverTimes(accountId)).toEqual([night])
      const phoneB = await openPhone('B', address)
      await untilTimes(phoneB, night)

      await phoneB.checkIns.saveAnswers(sleepDay, otherNight)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      await syncOk(phoneB)
      await waitForSettleWindow()
      for (const phone of [phoneB, phoneA]) {
        await syncOk(phone)
        expect(await timesOn(phone)).toBeNull()
      }
      expect(await serverCount('checkins', accountId)).toBe(0)
    }))

  it('RF-227: B saves the night and a mood between A\'s download and A\'s push of its times from before the update: B\'s stay', () =>
    withAccount('sleep-import', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      // The server's answer to A's push shows that the account has no times: the import then waits in A's queue.
      await syncUntil(phoneA, () => phoneA.sync.checkIns.hasSleepTimesToSend())
      expect(await serverTimes(accountId)).toEqual([noTimes])

      const phoneB = await openPhone('B', address)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(sleepDay))?.mood === 4)
      await phoneB.checkIns.saveAnswers(sleepDay, { mood: 1, ...otherNight })
      await syncOk(phoneB)
      expect(await serverTimes(accountId)).toEqual([otherNight])

      await syncOk(phoneA)
      expect(await phoneA.sync.checkIns.hasSleepTimesToSend()).toBe(false)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(false)
      expect(await serverTimes(accountId)).toEqual([otherNight])
      expect((await serverRows(accountId))[0]?.mood).toBe(1)
      expect(await timesOn(phoneA)).toEqual(otherNight)
      expect((await phoneA.sync.checkIns.loadDay(sleepDay))?.mood).toBe(1)
    }))

  it('RF-227: B saves and then clears the night between A\'s download and A\'s push: it stays empty on both', () =>
    withAccount('sleep-import-cleared', async (address, accountId) => {
      const phoneA = await openPhone('A', address)
      await confirmBeforeUpdate(phoneA)
      await syncUntil(phoneA, () => phoneA.sync.checkIns.hasSleepTimesToSend())

      const phoneB = await openPhone('B', address)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay(sleepDay))?.mood === 4)
      await phoneB.checkIns.saveAnswers(sleepDay, otherNight)
      await syncOk(phoneB)
      await phoneB.checkIns.saveAnswers(sleepDay, noTimes)
      await syncOk(phoneB)

      await syncOk(phoneA)
      expect(await serverTimes(accountId)).toEqual([noTimes])
      expect(await timesOn(phoneA)).toEqual(noTimes)
      expect(await phoneA.sync.checkIns.hasSleepTimesToSend()).toBe(false)
      expect(await hasUnsentSleepTimes(phoneA.db)).toBe(false)
    }))

  it('RF-210 closed: answer everything, sign out, sign in on an empty phone: the same answers and the same score', () =>
    withAccount('closing', async (address) => {
      const read = async (phone: Phone) => {
        const { answers } = await setupStoreOn(phone).load()
        const dateKeys = checkInHistoryFor(sleepDay)
        const records = (await phone.sync.checkIns.listDays(dateKeys[0]!, sleepDay)).map((record) => ({
          ...record,
          updatedAt: '',
          sleepStart: instant(record.sleepStart),
          sleepEnd: instant(record.sleepEnd),
        }))
        const periodicRows = (await phone.sync.periodicAnswers.listAnswers('2026-11-01')).map(({ answerType, answeredOn, value, itemAnswers }) => ({ answerType, answeredOn, value, itemAnswers }))
        periodicRows.sort((one, other) => one.answerType.localeCompare(other.answerType))
        const periodic = periodicRows.map((row) => toPeriodicAnswerInput({ ...row, id: '', updatedAt: '' }, sleepDay))
        const context = { now: new Date('2026-12-26T10:00:00.000Z'), country: 'GB', dateKeys, health: null, setupDay, weekly: { weeks: [], periodic, healthWeights: [], heightCm: 170 } }
        return {
          setup: { alcohol: answers.alcohol, mainFocus: answers.mainFocus },
          reviewDays: await reviewDaysOn(phone).load(),
          periodicRows,
          records,
          score: calculateScore(checkInScoringInputFor(answers, records, context)),
        }
      }
      const phone = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70, closePeople: '3-5', reviewDay: 'sat' }),
      })
      // The sleep area needs four nights.
      for (const ago of [4, 3, 2, 1, 0]) {
        const back = (time: string) => new Date(Date.parse(time) - ago * 86_400_000).toISOString()
        await phone.checkIns.saveAnswers(addDays(sleepDay, -ago), { mood: 4, rested: 3, drinks: 1, smokeFree: true, goodGroups: ['vegetables', 'fruit'], limitAnswer: false, sleepStart: back(night.sleepStart), sleepEnd: back(night.sleepEnd) })
      }
      const before = await read(phone)
      expect(before.score.pillars.find(({ id }) => id === 'sleep')).toMatchObject({ measured: true })
      expect(await step('A: sign out', phone.sync.signOut(), syncDeadlineMs)).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })

      await waitForSettleWindow()
      const again = await openPhone('A again', address)
      await syncOk(again)
      expect(await read(again)).toEqual(before)
    }))

  it('syncs a check-in from phone A to phone B, then the delete', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const day = '2026-11-30'

    await phoneA.checkIns.saveAnswers(day, { mood: 4, goodGroups: ['vegetables'], drinks: 0 })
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
      sleepStart: null,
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

  // RF-157: the grams of alcohol never leave a phone, so each phone must know that the other one logged that day too.
  it.each([
    ['first', '2026-11-10', '2026-11-11'],
    ['second', '2026-11-12', '2026-11-13'],
  ] as const)('RF-157: both phones log food on the same day offline, the beer on the phone that sends %s: both mark the day', async (beerOn, day, ownDay) => {
    const first = await openPhone('First', email)
    const second = await openPhone('Second', email)
    const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' } as const
    const beer = { goodGroups: [], limitGroups: [], alcoholGrams: 13, source: 'voice' } as const
    const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })
    const firstLogs = { alcoholGrams: beerOn === 'first' ? 13 : 0, logCount: 1 }
    const secondLogs = { alcoholGrams: beerOn === 'second' ? 13 : 0, logCount: 1 }

    // "None" is the answer on both phones before anything is logged.
    await first.checkIns.saveAnswers(day, { drinks: 0 })
    await syncOk(first)
    await syncUntil(second, async () => (await second.sync.checkIns.loadDay(day))?.drinks === 0)

    await first.sync.foodDays.addLog(day, beerOn === 'first' ? beer : lunch, options(first))
    await first.sync.foodDays.addLog(ownDay, lunch, options(first))
    await second.sync.foodDays.addLog(day, beerOn === 'second' ? beer : lunch, options(second))
    await syncOk(first)
    expect((await syncOk(second)).rekeyed).toHaveLength(1)

    const { data, error } = await step('read the server food days', admin().from('food_days').select('*').eq('user_id', userId).eq('day', day))
    if (error) throw new Error('Could not read the server food days')
    expect(data).toHaveLength(1)
    expect(data[0]).toMatchObject({ deleted: false })
    for (const column of ['alcohol_grams', 'log_count', 'logged_on_other_phone']) expect(data[0]).not.toHaveProperty(column)

    // The second phone knows in the pass that meets the first phone's row, not only after the settle window.
    const marked = { id: data[0].id, loggedOnOtherPhone: true }
    expect(await second.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...secondLogs })
    await syncUntil(first, async () => (await first.sync.foodDays.loadDay(day))?.loggedOnOtherPhone === true)
    await syncUntil(second, async () => (await second.sync.foodDays.loadDay(ownDay)) !== null)

    // Nothing changes once every row is past the settle window and has come back to both phones.
    await waitForSettleWindow()
    for (const phone of [first, second]) {
      await syncOk(phone)
      expect((await phone.sync.checkIns.loadDay(day))?.drinks).toBe(0)
    }
    expect(await first.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...firstLogs })
    expect(await second.sync.foodDays.loadDay(day)).toMatchObject({ ...marked, ...secondLogs })
    // A day only one phone logged: known there, not on the other one.
    expect(await first.sync.foodDays.loadDay(ownDay)).toMatchObject({ loggedOnOtherPhone: false, logCount: 1 })
    expect(await second.sync.foodDays.loadDay(ownDay)).toMatchObject({ loggedOnOtherPhone: true, logCount: 0 })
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
    // Without the consent A pushes only its waiting consent rows, and pulls only the market and decisions.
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

  // RF-25, Malik's cases (focus-days test plan FD4 and FD-S3a; architecture 5.3.6): Undo is a tombstone and delete wins.
  it('focus days: a day marked on phone A then undone is gone on phone B, and B\'s old copy brings nothing back', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const week = '2026-12-07'
    const action = 'sleep.sameBedtime'
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    await phoneA.sync.focus.saveFocus({ weekStart: week, pillar: 'sleep', action, progressDays: 0, dismissedPillars: [] }, options())
    const [kept, undone] = await phoneA.sync.focusDays.insertFocusDays(
      [
        { weekStart: week, day: '2026-12-08', action, source: 'tap', markedOn: '2026-12-08' },
        { weekStart: week, day: '2026-12-09', action, source: 'tap', markedOn: '2026-12-09' },
      ],
      options(),
    )
    if (!kept || !undone) throw new Error('Phone A did not store the two focus days')
    expect((await syncOk(phoneA)).pushed).toBe(3)

    await syncUntil(phoneB, async () => (await phoneB.sync.focusDays.listFocusDays(week)).length === 2)
    const bOldCopy = (await phoneB.sync.focusDays.getSyncRecords([undone.id])).get(undone.id)
    expect(bOldCopy).toMatchObject({ deleted: false, day: '2026-12-09', action, source: 'tap' })

    // Undo on A: the tap row becomes an empty tombstone (architecture 5.3.5).
    await phoneA.sync.focusDays.tombstoneFocusDays([undone.id], { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    const { data: onServer, error } = await step(
      'read the server focus days',
      // By id: a focus_days tombstone keeps no week either (no natural key).
      admin().from('focus_days').select('id, week_start, day, action, source, marked_on, deleted').in('id', [kept.id, undone.id]),
    )
    if (error) throw new Error('Could not read the server focus days')
    expect(onServer).toHaveLength(2)
    expect(onServer).toEqual(
      expect.arrayContaining([
        { id: kept.id, week_start: week, day: '2026-12-08', action, source: 'tap', marked_on: '2026-12-08', deleted: false },
        { id: undone.id, week_start: null, day: null, action: null, source: null, marked_on: null, deleted: true },
      ]),
    )

    await syncUntil(phoneB, async () => (await phoneB.sync.focusDays.listFocusDays(week)).length === 1)
    expect(await phoneB.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id, day: '2026-12-08' }])
    expect((await phoneB.sync.focusDays.getSyncRecords([undone.id])).get(undone.id)).toMatchObject({ deleted: true, weekStart: null, day: null, action: null, source: null })

    // FD-S3a: B pushes its old live copy (an older build replaying it): delete wins, the day does not come back.
    if (!bOldCopy) throw new Error('Phone B had no copy of the undone day')
    await phoneB.sync.outbox.enqueue('focus_days', { ...bOldCopy, updatedAt: new Date().toISOString() }, 'update')
    await syncOk(phoneB)
    const { data: after } = await step('read the undone focus day', admin().from('focus_days').select('deleted, day').eq('id', undone.id))
    expect(after).toEqual([{ deleted: true, day: null }])
    expect(await phoneB.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id }])
    await syncOk(phoneA)
    expect(await phoneA.sync.focusDays.listFocusDays(week)).toMatchObject([{ id: kept.id }])
  })

  // RF-25 (architecture 5.3.7): readings are stored as entered, in the person's unit; nothing converts them on the way.
  it('health numbers: readings entered on phone A reach phone B with their type and unit intact, then the delete', async () => {
    const phoneA = await openPhone('A', email)
    const phoneB = await openPhone('B', email)
    const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

    const pressure = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-10', inTargetRange: 'yes', source: 'manual' },
      options(),
    )
    const hba1c = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'hba1c', value: 48, valueSecondary: null, unit: 'mmol/mol', measuredOn: '2026-12-01', inTargetRange: 'not_sure', source: 'lab_photo' },
      options(),
    )
    const ldl = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'ldl_cholesterol', value: 3.4, valueSecondary: null, unit: 'mmol/L', measuredOn: '2026-12-01', inTargetRange: 'no', source: 'lab_photo' },
      options(),
    )
    const glucose = await phoneA.sync.healthNumbers.insertReading(
      { numberType: 'fasting_glucose', value: 99, valueSecondary: null, unit: 'mg/dL', measuredOn: '2026-12-02', inTargetRange: 'yes', source: 'manual' },
      options(),
    )
    expect((await syncOk(phoneA)).pushed).toBe(4)

    const { data: onServer, error } = await step(
      'read the server health numbers',
      admin().from('health_numbers').select('id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, deleted').eq('user_id', userId),
    )
    if (error) throw new Error('Could not read the server health numbers')
    expect(onServer).toEqual(
      expect.arrayContaining([
        { id: pressure.id, number_type: 'blood_pressure', value: 128, value_secondary: 82, unit: 'mmHg', measured_on: '2026-12-10', in_target_range: 'yes', source: 'manual', deleted: false },
        { id: hba1c.id, number_type: 'hba1c', value: 48, value_secondary: null, unit: 'mmol/mol', measured_on: '2026-12-01', in_target_range: 'not_sure', source: 'lab_photo', deleted: false },
        { id: ldl.id, number_type: 'ldl_cholesterol', value: 3.4, value_secondary: null, unit: 'mmol/L', measured_on: '2026-12-01', in_target_range: 'no', source: 'lab_photo', deleted: false },
        { id: glucose.id, number_type: 'fasting_glucose', value: 99, value_secondary: null, unit: 'mg/dL', measured_on: '2026-12-02', in_target_range: 'yes', source: 'manual', deleted: false },
      ]),
    )

    const ids = [pressure.id, hba1c.id, ldl.id, glucose.id]
    await syncUntil(phoneB, async () => (await phoneB.sync.healthNumbers.getSyncRecords(ids)).size === 4)
    const pulled = await phoneB.sync.healthNumbers.listReadings()
    // Everything the person entered; the times are compared below.
    const entered = (reading: HealthNumberInput & { id: string }) => ({
      id: reading.id,
      numberType: reading.numberType,
      value: reading.value,
      valueSecondary: reading.valueSecondary,
      unit: reading.unit,
      measuredOn: reading.measuredOn,
      inTargetRange: reading.inTargetRange,
      source: reading.source,
    })
    expect(pulled.filter((reading) => ids.includes(reading.id)).map(entered)).toEqual(
      expect.arrayContaining([pressure, hba1c, ldl, glucose].map(entered)),
    )
    // Same moment of saving on both phones (the server writes "+00:00").
    const bPressure = pulled.find((reading) => reading.id === pressure.id)
    expect(new Date(bPressure?.savedAt ?? '').toISOString()).toBe(new Date(pressure.savedAt ?? '').toISOString())

    await phoneA.sync.healthNumbers.deleteReading(pressure.id, { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
    expect((await syncOk(phoneA)).pushed).toBe(1)
    await syncUntil(phoneB, async () => (await phoneB.sync.healthNumbers.getSyncRecords([pressure.id])).get(pressure.id)?.deleted === true)
    // No natural key, so the date is content too: the tombstone keeps none of it (architecture 5.3.5).
    expect((await phoneB.sync.healthNumbers.getSyncRecords([pressure.id])).get(pressure.id)).toMatchObject({
      deleted: true,
      numberType: null,
      value: null,
      valueSecondary: null,
      unit: null,
      measuredOn: null,
    })
    expect((await phoneB.sync.healthNumbers.listReadings('blood_pressure')).map((reading) => reading.id)).not.toContain(pressure.id)
  })

  // RF-25 (architecture 6.3, "Pull first"): an untouched onboarding copy never overwrites the account's row.
  // Its own account, so "no tobacco row yet" does not depend on the order of the tests.
  it('tobacco: phone A\'s onboarding answer and quit plan reach phone B, whose own onboarding copy gives way', async () => {
    const tobaccoEmail = `two-phones-tobacco-${randomUUID()}@example.test`
    const tobaccoUserId = await createTestUser(tobaccoEmail)
    try {
      const phoneA = await openPhone('A', tobaccoEmail)
      const phoneB = await openPhone('B', tobaccoEmail)
      expect(await serverCount('tobacco', tobaccoUserId)).toBe(0)
      const options = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })
      const answer = { quitDate: null, smokingAtHome: false, answeredOn: '2026-12-01', stoppedAgo: null } as const

      // A: the copy is held (not queued) until A's first complete pull of `tobacco` finds no server row, then goes up.
      expect(await phoneA.sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['cigarettes'] }, options(phoneA))).toBe(true)
      expect(await phoneA.sync.outbox.size()).toBe(0)
      await syncOk(phoneA)
      expect(await phoneA.sync.outbox.size()).toBe(1)
      expect((await syncOk(phoneA)).pushed).toBe(1)

      // A starts a quit plan: a real write, last write wins.
      await phoneA.sync.tobacco.save({ ...answer, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, options(phoneA))
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const rowId = (await phoneA.sync.tobacco.load())?.id
      const serverTobacco = async () => {
        const { data, error } = await step('read the server tobacco', admin().from('tobacco').select('id, status, quit_date, products, deleted').eq('user_id', tobaccoUserId).eq('deleted', false))
        if (error) throw new Error('Could not read the server tobacco row')
        return data
      }
      const plan = { id: rowId, status: 'quitting', quit_date: '2026-12-20', products: ['cigarettes'], deleted: false }
      expect(await serverTobacco()).toEqual([plan])

      // B has its own, different onboarding answer. Its first pull after the copy must find A's row, so B waits until the
      // row is past the settle window (sync_pull holds back younger rows).
      expect(await phoneB.sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['vape'] }, options(phoneB))).toBe(true)
      await waitForSettleWindow()
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'quitting')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'], smokingAtHome: false })
      // The copy and its mark are gone, nothing of it is queued, and the next pass leaves the plan as it is.
      expect(await localCount(phoneB, 'tobacco')).toBe(1)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await serverTobacco()).toEqual([plan])

      // A finishes the plan ("Yes"): B follows.
      await phoneA.sync.tobacco.save({ ...answer, status: 'former', quitDate: '2026-12-20', products: ['cigarettes'], answeredOn: '2026-12-21' }, options(phoneA))
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'former')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'former', quitDate: '2026-12-20', answeredOn: '2026-12-21' })
    } finally {
      await step('delete the tobacco test user', admin().auth.admin.deleteUser(tobaccoUserId))
    }
  })

  // RF-111 (Hirao's #397 review): B's first pass runs inside the settle window of A's quit plan. sync_pull leaves the
  // plan out but says held_back, so B keeps its own onboarding copy held instead of sending it over A's plan. Its own
  // account, so "no tobacco row yet" does not depend on the order of the tests.
  it('tobacco: phone B\'s first pass inside the settle window keeps its copy held; A\'s plan survives and reaches B', async () => {
    const heldEmail = `two-phones-held-${randomUUID()}@example.test`
    const heldUserId = await createTestUser(heldEmail)
    try {
      const phoneA = await openPhone('A', heldEmail)
      const answer = { quitDate: null, smokingAtHome: false, answeredOn: '2026-12-01', stoppedAgo: null } as const
      const options = (sync: AppSync) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: sync.deviceId })
      const serverTobacco = async () => {
        const { data, error } = await step('read the server tobacco', admin().from('tobacco').select('id, status, quit_date, products, deleted').eq('user_id', heldUserId).eq('deleted', false))
        if (error) throw new Error('Could not read the server tobacco row')
        return data
      }

      // A writes a quit plan. The server stamps it no earlier than this clock reading.
      await phoneA.sync.tobacco.save({ ...answer, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, options(phoneA.sync))
      const beforePlanPush = Date.now()
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const rowId = (await phoneA.sync.tobacco.load())?.id
      const plan = { id: rowId, status: 'quitting', quit_date: '2026-12-20', products: ['cigarettes'], deleted: false }
      expect(await serverTobacco()).toEqual([plan])

      // B is a fresh phone with its own, different onboarding answer, held before its first pass. No wait.
      const phoneB = await openPhone('B', heldEmail, {
        beforeFirstSync: async (sync) => expect(await sync.tobacco.saveOnboardingCopy({ ...answer, status: 'current', products: ['vape'] }, options(sync))).toBe(true),
      })
      const firstPassEndedAfterMs = Date.now() - beforePlanPush
      // Without this the case proves nothing: the plan would already be past the window on B's first pull.
      if (firstPassEndedAfterMs >= settleWindowMs) {
        throw new Error(`B's first pass ended ${firstPassEndedAfterMs} ms after A's push; it must end inside the ${settleWindowMs} ms window`)
      }

      // B's pull was held back: the copy is still held, nothing is queued, and a second pass sends nothing over the plan.
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ status: 'current', products: ['vape'] })
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await serverTobacco()).toEqual([plan])

      // Past the window B gets A's plan, the copy gives way, and the plan on the server is unchanged.
      await syncUntil(phoneB, async () => (await phoneB.sync.tobacco.load())?.status === 'quitting')
      expect(await phoneB.sync.tobacco.load()).toMatchObject({ id: rowId, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] })
      expect(await localCount(phoneB, 'tobacco')).toBe(1)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      await syncOk(phoneB)
      expect(await serverTobacco()).toEqual([plan])
    } finally {
      await step('delete the held-back test user', admin().auth.admin.deleteUser(heldUserId))
    }
  })

  // RF-25, F14 (F15 test plan DH8; architecture F15 5.3, E4): "Delete my health information" on phone A. Its own account,
  // so the erase (and the epoch it raises) does not reach the other tests' data.
  it('F14 erase on phone A: phone B\'s health data and tombstones are gone after its pull, and its queued edit never arrives', async () => {
    const eraseEmail = `two-phones-erase-${randomUUID()}@example.test`
    const eraseUserId = await createTestUser(eraseEmail)
    try {
      const phoneA = await openPhone('A', eraseEmail)
      const phoneB = await openPhone('B', eraseEmail)
      const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId })

      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3, drinks: 1 })
      await phoneA.checkIns.saveAnswers('2026-12-03', { mood: 2 })
      const reading = await phoneA.sync.healthNumbers.insertReading(
        { numberType: 'hba1c', value: 5.9, valueSecondary: null, unit: 'percent', measuredOn: '2026-12-01', inTargetRange: 'yes', source: 'manual' },
        options(),
      )
      await phoneA.sync.tobacco.save({ status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-01', stoppedAgo: null }, options())
      await phoneA.sync.focus.saveFocus({ weekStart: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, options())
      await phoneA.sync.focusDays.insertFocusDays([{ weekStart: '2026-11-30', day: '2026-12-01', action: 'sleep.sameBedtime', source: 'tap', markedOn: '2026-12-01' }], options())
      expect((await syncOk(phoneA)).pushed).toBe(6)
      // A tombstone before the erase: the check-in of 3 Dec, deleted on A.
      const deletedId = (await phoneA.sync.checkIns.loadDay('2026-12-03'))?.id ?? ''
      await phoneA.sync.checkIns.deleteDay('2026-12-03', { updatedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId })
      expect((await syncOk(phoneA)).pushed).toBe(1)

      await syncUntil(
        phoneB,
        async () =>
          (await phoneB.sync.checkIns.loadDay('2026-12-02')) !== null &&
          (await phoneB.sync.checkIns.getSyncRecords([deletedId])).get(deletedId)?.deleted === true &&
          (await phoneB.sync.healthNumbers.getSyncRecords([reading.id])).size === 1 &&
          (await phoneB.sync.tobacco.load()) !== null &&
          (await phoneB.sync.focusDays.listFocusDays('2026-11-30')).length === 1,
      )
      // B, not synced yet: a change made before it hears of the erase.
      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 5 })
      expect(await phoneB.sync.outbox.size()).toBe(1)
      const consentsBefore = await serverCount('consents', eraseUserId)

      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      // The server keeps no row of the health tables, tombstones included; the consent history stays.
      for (const table of ['checkins', 'health_numbers', 'tobacco', 'focus', 'focus_days']) {
        expect({ table, rows: await serverCount(table, eraseUserId) }).toEqual({ table, rows: 0 })
      }
      expect(await serverCount('consents', eraseUserId)).toBe(consentsBefore)
      const { healthEpoch } = await (await phoneA.sync.healthEraseDeps()).local.getState()
      expect(healthEpoch).toBeGreaterThan(0)

      // B's next pass is refused with health_erased; B erases its own copy, takes the epoch and syncs again.
      await syncOk(phoneB)
      for (const table of ['checkins', 'health_numbers', 'tobacco', 'focus', 'focus_days']) {
        expect({ table, rows: await localCount(phoneB, table) }).toEqual({ table, rows: 0 })
      }
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await (await phoneB.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch, serverErasePending: false })
      expect(await serverCount('checkins', eraseUserId)).toBe(0)

      // After the settle window nothing comes back down to either phone.
      await waitForSettleWindow()
      await syncOk(phoneB)
      await syncOk(phoneA)
      for (const phone of [phoneA, phoneB]) {
        expect({ phone: phone.name, checkins: await localCount(phone, 'checkins'), readings: await localCount(phone, 'health_numbers') }).toEqual({
          phone: phone.name,
          checkins: 0,
          readings: 0,
        })
      }
    } finally {
      await step('delete the erase test user', admin().auth.admin.deleteUser(eraseUserId))
    }
  })

  // RF-210 part A (docs/architecture/rf210-answers-sync.md section 3): the setup answers and the weekly review day.
  it('RF-210: setup answers from phone A reach phone B; each phone then changes another question, and both changes stay', () =>
    withAccount('setup', async (address, accountId) => {
      const phoneA = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'sleep', weightKg: 70, closePeople: '3-5' }),
      })
      // Two setup answers, the weight, close people and the review day, copied after A's first complete pull.
      expect(await syncOk(phoneA)).toMatchObject({ pushed: 5, parked: [] })
      const [alcohol, mainFocus] = await serverSetupAnswers(accountId)
      expect([alcohol, mainFocus]).toMatchObject([
        { question: 'alcohol', answer: 'yes', deleted: false },
        { question: 'main_focus', answer: 'sleep', deleted: false },
      ])

      const phoneB = await openPhone('B', address)
      // Two tables: a pull can bring one and leave the other for the next (rows just written are held back).
      await syncUntil(phoneB, async () => {
        const choices = await phoneB.sync.setupAnswers.load()
        const periodicAnswers = await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')
        return Object.keys(choices).length === 2 && periodicAnswers.length === 2
      })
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ alcohol: 'yes', main_focus: 'sleep' })
      expect((await setupStoreOn(phoneB).load()).answers).toMatchObject({ alcohol: 'yes', mainFocus: 'sleep' })
      const periodic = await phoneB.sync.periodicAnswers.listAnswers('2026-11-01')
      expect(periodic).toHaveLength(2)
      expect(periodic).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ answerType: 'weight', answeredOn: setupDay, value: 70 }),
          expect.objectContaining({ answerType: 'close_people', answeredOn: setupDay, value: 3 }),
        ]),
      )

      // Neither phone knows of the other's change when it saves its own.
      await chooseAnswer(phoneA, { main_focus: 'stress' }, { mainFocus: 'stress' })
      await chooseAnswer(phoneB, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      expect((await syncOk(phoneB)).pushed).toBe(1)
      const changed = { alcohol: 'noOrRarely', main_focus: 'stress' }
      for (const phone of [phoneA, phoneB]) {
        await syncUntil(phone, async () => {
          const choices = await phone.sync.setupAnswers.load()
          return choices.alcohol === changed.alcohol && choices.main_focus === changed.main_focus
        })
      }
      expect(await serverSetupAnswers(accountId)).toEqual([
        { ...alcohol, answer: 'noOrRarely' },
        { ...mainFocus, answer: 'stress' },
      ])
    }))

  it('RF-210: a changed review day reaches phone B with the same history; the same day changed on both phones stays one row', () =>
    withAccount('review-day', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sat' }) })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toEqual([{ fromDay: setupDay, day: 'sat' }])

      await reviewDaysOn(phoneA).change({ fromDay: today, day: 'mon' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncReviewDays(phoneB, accountId)
      const history = await reviewDaysOn(phoneB).load()
      expect(history).toEqual([
        { fromDay: setupDay, day: 'sat' },
        { fromDay: today, day: 'mon' },
      ])
      expect(history).toEqual(await reviewDaysOn(phoneA).load())
      // The weeks before the change keep their day on B too.
      expect(reviewDayOn(history, addDays(today, -1))).toBe('sat')

      // Both phones, offline, from the same day on: the later one to sync wins.
      const nextStart = addDays(today, 5)
      await reviewDaysOn(phoneA).change({ fromDay: nextStart, day: 'sun' })
      await reviewDaysOn(phoneB).change({ fromDay: nextStart, day: 'sat' })
      await syncOk(phoneA)
      expect((await syncOk(phoneB)).rekeyed).toHaveLength(1)
      const both = [...history, { fromDay: nextStart, day: 'sat' }]
      expect((await serverReviewDays(accountId)).live).toEqual(both)
      for (const phone of [phoneA, phoneB]) {
        await syncReviewDays(phone, accountId)
        expect(await reviewDaysOn(phone).load()).toEqual(both)
      }
    }))

  // Only the review day has deleted rows on the server (a change deletes the ones that start later). A setup answer is
  // only deleted by "Delete my health information": the case after this one answers again after that.
  it('RF-210: a review day set again after it was deleted is live on both phones, next to its deleted row', () =>
    withAccount('review-day-again', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const later = addDays(today, 5)
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sun' }) })
      await reviewDaysOn(phoneA).change({ fromDay: later, day: 'mon' })
      await syncOk(phoneA)
      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toHaveLength(2)

      // An earlier start deletes the later one, on B too.
      await reviewDaysOn(phoneA).change({ fromDay: today, day: 'sat' })
      expect((await syncOk(phoneA)).pushed).toBe(2)
      expect((await serverReviewDays(accountId)).tombstones).toEqual([{ fromDay: later, day: null }])
      await syncReviewDays(phoneB, accountId)
      const earlier = [
        { fromDay: setupDay, day: 'sun' },
        { fromDay: today, day: 'sat' },
      ]
      expect(await reviewDaysOn(phoneB).load()).toEqual(earlier)

      // The same start again, on the phone that only heard of the delete.
      await reviewDaysOn(phoneB).change({ fromDay: later, day: 'mon' })
      expect(await syncOk(phoneB)).toMatchObject({ pushed: 1, parked: [] })
      const again = [...earlier, { fromDay: later, day: 'mon' }]
      expect(await serverReviewDays(accountId)).toEqual({ live: again, tombstones: [{ fromDay: later, day: null }] })
      for (const phone of [phoneA, phoneB]) {
        await syncReviewDays(phone, accountId)
        expect(await reviewDaysOn(phone).load()).toEqual(again)
      }
    }))

  it('RF-210: "Delete my health information" on phone A removes the setup answers from B, B\'s queued ones never arrive, and the review day stays', () =>
    withAccount('setup-erase', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', weightKg: 70, reviewDay: 'sat' }),
      })
      expect((await syncOk(phoneA)).pushed).toBe(3)
      const phoneB = await openPhone('B', address, { beforeFirstSync: (_, db) => finishSetup(db, {}) })
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).alcohol === 'yes')
      await syncReviewDays(phoneB, accountId)

      // B, before it hears of the delete: a changed answer, a new one (both health information) and another review day (a
      // setting). The new answer is the hard case: it is sent as an insert, which the server takes once B has the new epoch.
      await chooseAnswer(phoneB, { alcohol: 'noOrRarely' }, { alcohol: 'noOrRarely' })
      await chooseAnswer(phoneB, { main_focus: 'stress' }, { mainFocus: 'stress' })
      await reviewDaysOn(phoneB).change({ fromDay: today, day: 'mon' })
      expect(await phoneB.sync.outbox.pendingIds('setup_answers')).toHaveProperty('size', 2)
      expect(await phoneB.sync.outbox.pendingIds('setup_answers', 'insert')).toHaveProperty('size', 1)
      expect(await phoneB.sync.outbox.size()).toBe(3)

      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ status: 'erased', server: 'erased' })
      expect(await serverCount('setup_answers', accountId)).toBe(0)
      expect(await serverCount('periodic_answers', accountId)).toBe(0)
      expect((await serverReviewDays(accountId)).live).toEqual([{ fromDay: setupDay, day: 'sat' }])

      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      // Past the settle window: nothing of it comes back, on the server or to either phone.
      await waitForSettleWindow()
      const reviewDays = [
        { fromDay: setupDay, day: 'sat' },
        { fromDay: today, day: 'mon' },
      ]
      for (const phone of [phoneB, phoneA]) {
        await syncOk(phone)
        expect({ phone: phone.name, setup: await localCount(phone, 'setup_answers'), periodic: await localCount(phone, 'periodic_answers') }).toEqual({ phone: phone.name, setup: 0, periodic: 0 })
        const { answers } = await setupStoreOn(phone).load()
        expect({ alcohol: answers.alcohol, mainFocus: answers.mainFocus, weightKg: answers.profile.weightKg }).toEqual({ alcohol: null, mainFocus: null, weightKg: null })
        // The setting stays, and B's change of it arrives.
        expect(await reviewDaysOn(phone).load()).toEqual(reviewDays)
      }
      expect(await serverCount('setup_answers', accountId)).toBe(0)
      expect((await serverReviewDays(accountId)).live).toEqual(reviewDays)

      // A new answer after the delete goes to the account and to B.
      await chooseAnswer(phoneA, { main_focus: 'eating' }, { mainFocus: 'eating' })
      expect((await syncOk(phoneA)).pushed).toBe(1)
      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).main_focus === 'eating')
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ main_focus: 'eating' })
    }))

  it('RF-210: setup repeated on phone B, first pass inside the settle window: A\'s answers and review day win, B adds only what was missing', () =>
    withAccount('setup-copy', async (address, accountId) => {
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'noOrRarely', weightKg: 70, reviewDay: 'sat' }) })
      const beforePush = Date.now()
      expect((await syncOk(phoneA)).pushed).toBe(3)
      const [alcohol] = await serverSetupAnswers(accountId)
      const reviewDays = [{ fromDay: setupDay, day: 'sat' }]

      const phoneB = await openPhone('B', address, {
        beforeFirstSync: (_, db) => finishSetup(db, { alcohol: 'yes', mainFocus: 'stress', weightKg: 81, closePeople: '1-2', reviewDay: 'mon' }),
      })
      await syncOk(phoneB)
      const secondPassEndedAfterMs = Date.now() - beforePush
      // Without this the case proves nothing: A's rows would already be past the window on B's first pull.
      if (secondPassEndedAfterMs >= settleWindowMs) {
        throw new Error(`B's second pass ended ${secondPassEndedAfterMs} ms after A's push; it must end inside the ${settleWindowMs} ms window`)
      }
      // The server held A's rows back, so B sent nothing and still has its own answers.
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await serverSetupAnswers(accountId)).toEqual([alcohol])
      expect((await setupStoreOn(phoneB).load()).answers).toMatchObject({ alcohol: 'yes', mainFocus: 'stress' })

      await syncUntil(phoneB, async () => (await phoneB.sync.setupAnswers.load()).main_focus === 'stress')
      await syncOk(phoneB)
      expect(await phoneB.sync.outbox.size()).toBe(0)
      expect(await phoneB.sync.setupAnswers.load()).toEqual({ alcohol: 'noOrRarely', main_focus: 'stress' })
      expect(await reviewDaysOn(phoneB).load()).toEqual(reviewDays)
      expect(await serverSetupAnswers(accountId)).toMatchObject([alcohol, { question: 'main_focus', answer: 'stress', deleted: false }])
      expect(await serverPeriodicAnswers(accountId)).toEqual([
        { answer_type: 'close_people', answered_on: setupDay, value: 1 },
        { answer_type: 'weight', answered_on: setupDay, value: 70 },
      ])
      expect(await serverReviewDays(accountId)).toEqual({ live: reviewDays, tombstones: [] })

      await syncUntil(phoneA, async () => (await phoneA.sync.setupAnswers.load()).main_focus === 'stress')
      expect(await phoneA.sync.setupAnswers.load()).toEqual({ alcohol: 'noOrRarely', main_focus: 'stress' })
    }))

  it('RF-210: a review day the server refuses (a wrong clock) leaves phone A again and never reaches B', () =>
    withAccount('review-day-refused', async (address, accountId) => {
      const today = checkInDayFor(new Date())
      const phoneA = await openPhone('A', address, { beforeFirstSync: (_, db) => finishSetup(db, { reviewDay: 'sat' }) })
      await syncOk(phoneA)
      const reviewDays = [{ fromDay: setupDay, day: 'sat' }]

      await reviewDaysOn(phoneA).change({ fromDay: addDays(today, 30), day: 'mon' })
      expect(await reviewDaysOn(phoneA).load()).toHaveLength(2)
      for (let pass = 0; pass < maxRejections; pass += 1) await syncOk(phoneA)
      expect(await serverReviewDays(accountId)).toEqual({ live: reviewDays, tombstones: [] })
      expect(await reviewDaysOn(phoneA).load()).toEqual(reviewDays)
      expect(await phoneA.sync.outbox.size()).toBe(0)

      const phoneB = await openPhone('B', address)
      await syncReviewDays(phoneB, accountId)
      expect(await reviewDaysOn(phoneB).load()).toEqual(reviewDays)
    }))

  // RF-134, on the real `health_erase_status`: the entries from before the sign-in stay, and only a later erase removes them.
  it('a new phone after an earlier erase keeps and sends its entries, and follows the next erase', async () => {
    const newPhoneEmail = `two-phones-new-${randomUUID()}@example.test`
    const newPhoneUserId = await createTestUser(newPhoneEmail)
    try {
      const phoneA = await openPhone('A', newPhoneEmail)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      const erasedOn = await phoneA.sync.healthImportFloor()

      const options = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID })
      const phoneB = await openPhone('B', newPhoneEmail, {
        beforeFirstSync: async (sync) => {
          await sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, options())
          await sync.scoreSnapshots.saveScoreSnapshot('2026-12-05', { score: 61, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 0.5 } }, options())
        },
      })
      expect(await serverRows(newPhoneUserId)).toMatchObject([{ day: '2026-12-05', mood: 5, deleted: false }])
      expect(await serverCount('score_snapshots', newPhoneUserId)).toBe(0)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 5 })
      expect(await localCount(phoneB, 'score_snapshots')).toBe(0)
      expect(await phoneB.sync.healthImportFloor()).toEqual(erasedOn)

      expect(await step('A: delete again', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await syncOk(phoneB)
      expect(await localCount(phoneB, 'checkins')).toBe(0)
      expect(await serverCount('checkins', newPhoneUserId)).toBe(0)
    } finally {
      await step('delete the new-phone test user', admin().auth.admin.deleteUser(newPhoneUserId))
    }
  })

  // RF-134 with RF-127's rule: a "no" on another phone counts here too, and the entries are neither sent nor deleted.
  it('a new phone after an erase and a later "no": sends nothing and keeps its entries, unused', async () => {
    const address = `two-phones-no-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const saidYesAt = new Date().toISOString()
      const phoneA = await openPhone('A', address)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await openOnboardingRepository(phoneA.db).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      await waitForSettleWindow()

      // On B the person agreed and answered before the sign-in, and before the "no" on A.
      const phoneB = await openPhone('B', address, {
        consent: false,
        beforeFirstSync: (sync) => sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, { updatedAt: saidYesAt, newId: randomUUID }),
      })
      const healthB = openOnboardingRepository(phoneB.db)
      await healthB.recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: saidYesAt })
      const agrees = async () => (await healthB.latestConsent(healthConsentPurpose))?.granted
      expect(await agrees()).toBe(true)

      expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
      expect(await agrees()).toBe(false)
      // From here on only the country and the answers sync (RF-152).
      expect((await syncOk(phoneB)).pushed).toBe(0)
      expect(await serverRows(accountId)).toEqual([])
      expect(await phoneB.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 5 })
      expect(await phoneB.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  it('a new phone after an erase, then a delete on that phone: its entries are gone from both phones and the server', async () => {
    const address = `two-phones-deletes-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const phoneA = await openPhone('A', address)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })

      const phoneB = await openPhone('B', address, {
        beforeFirstSync: (sync) => sync.checkIns.saveAnswers('2026-12-05', { mood: 5 }, { updatedAt: new Date().toISOString(), newId: randomUUID }),
      })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-05'))?.mood === 5)

      expect(await step('B: delete my health information', phoneB.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      expect(await serverCount('checkins', accountId)).toBe(0)
      await waitForSettleWindow()
      for (const phone of [phoneA, phoneB]) {
        await syncOk(phone)
        expect({ phone: phone.name, checkins: await localCount(phone, 'checkins') }).toEqual({ phone: phone.name, checkins: 0 })
      }
      expect(await serverCount('checkins', accountId)).toBe(0)
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  // RF-161: the server tells of an erase only on the health tables, which a phone with health off never asks for.
  it.each([
    ['is on, with nothing waiting', false],
    ['is off already, with nothing waiting', true],
  ])('health is turned off on phone A, then deleted there; phone B %s: its copy goes at its next syncs', async (_name, isOffFirst) => {
    const address = `two-phones-off-${randomUUID()}@example.test`
    const accountId = await createTestUser(address)
    try {
      const phoneA = await openPhone('A', address)
      const phoneB = await openPhone('B', address)
      const latestOnB = async () => (await openOnboardingRepository(phoneB.db).latestConsent(healthConsentPurpose))?.granted
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-02'))?.mood === 3)
      expect(await phoneB.sync.outbox.size()).toBe(0)

      await openOnboardingRepository(phoneA.db).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      if (isOffFirst) {
        await waitForSettleWindow()
        expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
        await syncOk(phoneB)
        expect(await latestOnB()).toBe(false)
        expect(await localCount(phoneB, 'checkins')).toBe(1)
      }
      expect(await step('A: delete my health information', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      if (!isOffFirst) {
        await waitForSettleWindow()
        expect(isConsentRequired(await syncNow(phoneB))).toBe(true)
      }
      const consentsBefore = await serverCount('consents', accountId)
      expect((await syncOk(phoneB)).pushed).toBe(0)
      expect(await localCount(phoneB, 'checkins')).toBe(0)
      expect(await latestOnB()).toBe(false)
      expect(await serverCount('consents', accountId)).toBe(consentsBefore)
      expect(await (await phoneB.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
    } finally {
      await step('delete the test user', admin().auth.admin.deleteUser(accountId))
    }
  })

  // RF-129, on the real function: one request deletes once, and a late one deletes all health data on the server.
  it('an erase whose answer is lost is not run again: what phone B added since stays on the server and both phones', async () => {
    const lostEmail = `two-phones-lost-${randomUUID()}@example.test`
    const lostUserId = await createTestUser(lostEmail)
    try {
      let losesEraseAnswer = true
      const phoneA = await openPhone('A', lostEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          const answer = await rpc(fn, args, accessToken)
          if (fn === 'erase_my_health_data' && losesEraseAnswer) throw new TypeError('Network request failed')
          return answer
        },
      })
      const phoneB = await openPhone('B', lostEmail)
      await phoneA.checkIns.saveAnswers('2026-12-02', { mood: 3 })
      await syncOk(phoneA)

      expect(await step('A: delete, answer lost', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      expect(await serverCount('checkins', lostUserId)).toBe(0)
      await phoneB.checkIns.saveAnswers('2026-12-03', { mood: 5 })
      // The first pass meets the erase and drops what B had; B's next entry is newer than the erase.
      await syncOk(phoneB)
      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 4 })
      expect((await syncOk(phoneB)).pushed).toBe(1)

      losesEraseAnswer = false
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-04')) !== null)
      expect(await (await phoneA.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
      expect(await serverRows(lostUserId)).toMatchObject([{ day: '2026-12-04', mood: 4, deleted: false }])
      await syncOk(phoneB)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-04')).toMatchObject({ mood: 4 })
    } finally {
      await step('delete the lost-answer test user', admin().auth.admin.deleteUser(lostUserId))
    }
  })

  it('a late erase deletes what phone B added after the tap; what phone A added stays, and so does a new health "yes"', async () => {
    const lateEmail = `two-phones-late-${randomUUID()}@example.test`
    const lateUserId = await createTestUser(lateEmail)
    try {
      let isOffline = false
      const phoneA = await openPhone('A', lateEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          if (isOffline) throw new TypeError('Network request failed')
          return rpc(fn, args, accessToken)
        },
      })
      const phoneB = await openPhone('B', lateEmail)
      isOffline = true
      expect(await step('A: delete offline', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 2 })

      await phoneB.checkIns.saveAnswers('2026-12-04', { mood: 4 })
      await createOnboardingRepository(phoneB.db).recordConsent({ id: randomUUID(), purpose: healthConsentPurpose, version: healthVersion, granted: true, recordedAt: new Date().toISOString() })
      await syncOk(phoneB)
      expect(await serverCount('checkins', lateUserId)).toBe(1)
      const consentsBefore = await serverCount('consents', lateUserId)

      isOffline = false
      await syncOk(phoneA)
      expect(await serverRows(lateUserId)).toMatchObject([{ day: '2026-12-05', mood: 2, deleted: false }])
      expect(await serverCount('consents', lateUserId)).toBe(consentsBefore)
      await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-05')) !== null)
      expect(await phoneB.sync.checkIns.loadDay('2026-12-04')).toBeNull()
      expect(await phoneA.sync.checkIns.loadDay('2026-12-05')).toMatchObject({ mood: 2 })
    } finally {
      await step('delete the late-erase test user', admin().auth.admin.deleteUser(lateUserId))
    }
  })

  // RF-132, on the real function and with the server's own clock.
  it('a request that waited while phone B erased deletes nothing on the server, and phone A follows B\'s erase', async () => {
    const olderEmail = `two-phones-older-${randomUUID()}@example.test`
    const olderUserId = await createTestUser(olderEmail)
    try {
      let isOffline = false
      const phoneA = await openPhone('A', olderEmail, {
        throughNetwork: (rpc) => async (fn, args, accessToken) => {
          if (isOffline) throw new TypeError('Network request failed')
          return rpc(fn, args, accessToken)
        },
      })
      const phoneB = await openPhone('B', olderEmail)
      isOffline = true
      expect(await step('A: delete offline', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'pending' })
      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 2 })
      await new Promise((resolve) => setTimeout(resolve, 1500))
      expect(await step('B: delete', phoneB.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
      await phoneB.checkIns.saveAnswers('2026-12-06', { mood: 5 })
      await syncOk(phoneB)

      isOffline = false
      await syncOk(phoneA)
      expect(await serverRows(olderUserId)).toMatchObject([{ day: '2026-12-06', mood: 5, deleted: false }])
      expect(await phoneA.sync.checkIns.loadDay('2026-12-05')).toBeNull()
      expect(await (await phoneA.sync.healthEraseDeps()).local.getState()).toMatchObject({ healthEpoch: 1, serverErasePending: false })
      await syncUntil(phoneA, async () => (await phoneA.sync.checkIns.loadDay('2026-12-06'))?.mood === 5)
    } finally {
      await step('delete the older-request test user', admin().auth.admin.deleteUser(olderUserId))
    }
  })

  // RF-131, on the real functions: the pass has what was deleted in memory, from a download and for an upload.
  it.each(['sync_pull', 'sync_push'] as const)(
    'an erase while phone A has a %s on its way back: the record is gone on phone A, the server and phone B, and a later entry is not',
    async (heldCall) => {
      const raceEmail = `two-phones-race-${randomUUID()}@example.test`
      const raceUserId = await createTestUser(raceEmail)
      try {
        let isArmed = false
        let markReached: () => void = () => undefined
        let release: () => void = () => undefined
        const reached = new Promise<void>((resolve) => (markReached = resolve))
        const released = new Promise<void>((resolve) => (release = resolve))
        const phoneA = await openPhone('A', raceEmail, {
          throughNetwork: (rpc) => async (fn, args, accessToken) => {
            const answer = await rpc(fn, args, accessToken)
            if (isArmed && fn === heldCall && args.p_table === 'checkins') {
              isArmed = false
              markReached()
              await released
            }
            return answer
          },
        })
        const phoneB = await openPhone('B', raceEmail)
        await phoneB.checkIns.saveAnswers('2026-12-02', { mood: 3 })
        await syncOk(phoneB)
        await waitForSettleWindow()
        // A check-in and a food day: two batches, the second still in memory when the first comes back.
        await phoneA.checkIns.saveAnswers('2026-12-03', { mood: 4 })
        await phoneA.sync.foodDays.addLog(
          '2026-12-03',
          { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' },
          { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phoneA.sync.deviceId },
        )
        isArmed = true
        const pass = phoneA.sync.syncNow()
        await step('A: the call is on its way back', reached)
        expect(await step('A: delete', phoneA.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
        await phoneA.checkIns.saveAnswers('2026-12-04', { mood: 5 })
        release()
        expect(await step('A: the running pass', pass, syncDeadlineMs)).toMatchObject({ status: 'complete' })
        await syncOk(phoneA)

        expect(await serverRows(raceUserId)).toMatchObject([{ day: '2026-12-04', mood: 5, deleted: false }])
        expect(await serverCount('food_days', raceUserId)).toBe(0)
        await syncUntil(phoneB, async () => (await phoneB.sync.checkIns.loadDay('2026-12-04')) !== null)
        for (const phone of [phoneA, phoneB]) {
          expect(await phone.sync.checkIns.listDays('2026-12-01', '2026-12-31')).toMatchObject([{ day: '2026-12-04', mood: 5 }])
          expect(await localCount(phone, 'checkins')).toBe(1)
          expect(await localCount(phone, 'food_days')).toBe(0)
        }
      } finally {
        await step('delete the race test user', admin().auth.admin.deleteUser(raceUserId))
      }
    },
  )

  it('RF-127: a new install saves its market with the agreement, syncs health data and can turn a sharing item on', async () => {
    const createBareUser = async (name: string) => {
      const address = `${name}-${randomUUID()}@example.test`
      const { data, error } = await step(`create ${name}`, admin().auth.admin.createUser({ email: address, email_confirm: true }))
      if (error || !data.user) throw new Error(`Could not create ${name}`)
      return { id: data.user.id, email: address }
    }
    const owner = await createBareUser('new-install')
    const buddy = await createBareUser('buddy')
    try {
      const phone = await openPhone('new', owner.email, { newInstallRegion: 'GB' })
      const settings = await step('read the market', admin().from('user_settings').select('consent_market').eq('user_id', owner.id))
      expect(settings.data).toEqual([{ consent_market: 'uk' }])
      const agreement = await step('read the agreement', admin().from('consents').select('consent_version, language, granted').eq('user_id', owner.id))
      expect(agreement.data).toEqual([{ consent_version: '0.1-uk', language: 'en', granted: true }])

      const day = new Date().toISOString().slice(0, 10)
      await phone.checkIns.saveAnswers(day, { mood: 4 })
      await phone.sync.scoreSnapshots.saveScoreSnapshot(
        day,
        { score: 72, measuredCount: 8, configVersion: 'v1', pillarFractions: {} },
        { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId },
      )
      await syncOk(phone)
      expect(await serverRows(owner.id)).toMatchObject([{ day, mood: 4 }])
      await waitForSettleWindow()
      await syncOk(phone)

      // The link, as an accepted invite will make it (F10 PR 2a).
      const link = randomUUID()
      const links = await step(
        'link the buddy',
        admin().from('buddies').insert([
          { id: link, user_id: owner.id, buddy_user_id: buddy.id },
          { id: randomUUID(), user_id: buddy.id, buddy_user_id: owner.id },
        ]),
      )
      expect(links.error).toBeNull()
      const buddyPhone = await openPhone('buddy', buddy.email, { consent: false })
      const sharedScore = async () => {
        const { data, error } = await step('what the buddy sees', buddyPhone.client.rpc('buddy_shared_status'))
        expect(error).toBeNull()
        return (data as { score: number | null }[]).map((row) => row.score)
      }
      expect(await sharedScore()).not.toContain(72)
      const yes = await step(
        'agree to share the score',
        phone.client.rpc('sync_push', {
          p_table: 'consents',
          p_records: [
            {
              op: 'insert',
              record: { id: randomUUID(), purpose: 'buddy_sharing', item: 'score', buddy_link_id: link, consent_version: '1.0-en', language: 'en', granted: true, decided_at: new Date().toISOString() },
            },
          ],
        }),
      )
      expect(yes.error).toBeNull()
      expect(yes.data).toMatchObject({ accepted: [{ item: 'score' }] })
      // The switch itself is written by a server function that PR 2a adds; until then as the service role.
      const turnedOn = await step('turn the score on', admin().from('buddies').update({ share_score: true }).eq('id', link))
      expect(turnedOn.error).toBeNull()
      expect(await sharedScore()).toEqual([72])
    } finally {
      await step('delete the owner', admin().auth.admin.deleteUser(owner.id))
      await step('delete the buddy', admin().auth.admin.deleteUser(buddy.id))
    }
  })

  it('RF-127, case A: health turned off on phone A goes off on phone B in the pass that the server refuses', async () => {
    const address = `refused-${randomUUID()}@example.test`
    const { data, error } = await step('create the user', admin().auth.admin.createUser({ email: address, email_confirm: true }))
    if (error || !data.user) throw new Error('Could not create the user')
    const accountId = data.user.id
    try {
      const phoneA = await openPhone('A', address, { newInstallRegion: 'GB' })
      const phoneB = await openPhone('B', address, { newInstallRegion: 'GB' })
      const [healthA, healthB] = [openOnboardingRepository(phoneA.db), openOnboardingRepository(phoneB.db)]
      expect(await healthB.hasHealthConsent()).toBe(true)

      await healthA.withdrawHealthConsent({ version: '0.1-uk', language: 'en', recordedAt: new Date().toISOString(), deviceId: phoneA.sync.deviceId, newId: randomUUID })
      await syncOk(phoneA)
      await waitForSettleWindow()
      await phoneB.checkIns.saveAnswers('2026-12-05', { mood: 3 })

      const refused = await syncNow(phoneB)
      expect(isConsentRequired(refused)).toBe(true)
      expect(refused).toMatchObject({ phase: 'push', table: 'checkins' })
      expect(await healthB.hasHealthConsent()).toBe(false)
      expect(await serverRows(accountId)).toEqual([])
      // Kept on the phone, for when health is turned on again.
      expect(await phoneB.sync.outbox.size()).toBe(1)
    } finally {
      await step('delete the user', admin().auth.admin.deleteUser(accountId))
    }
  })

  it('RF-225: a "no" on phone B counts everywhere, though phone A\'s clock was three days ahead at the "yes"', () =>
    withAccount('clock-ahead', async (address, accountId) => {
      const phoneA = await openPhone('A', address, { consent: false })
      const phoneB = await openPhone('B', address, { consent: false })
      const [healthA, healthB] = [openOnboardingRepository(phoneA.db), openOnboardingRepository(phoneB.db)]
      const answer = (granted: boolean, recordedAt: Date) => ({
        id: randomUUID(),
        purpose: healthConsentPurpose,
        version: healthVersion,
        granted,
        recordedAt: recordedAt.toISOString(),
      })
      const isOnFor = async (health: typeof healthA) => (await health.latestConsent(healthConsentPurpose))?.granted

      await healthA.recordConsent(answer(true, new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)))
      await syncOk(phoneA)
      expect(await isOnFor(healthA)).toBe(true)

      // B has not seen the "yes" and its clock is right.
      await healthB.recordConsent(answer(false, new Date()))
      await syncNow(phoneB)

      await phoneA.checkIns.saveAnswers('2026-12-05', { mood: 3 })
      expect(isConsentRequired(await syncNow(phoneA))).toBe(true)
      expect(await serverRows(accountId)).toEqual([])
      await syncUntil(phoneA, async () => (await isOnFor(healthA)) === false, { consentRequiredIsOk: true })
      await syncUntil(phoneB, async () => (await localCount(phoneB, 'consents')) === 2, { consentRequiredIsOk: true })
      expect(await isOnFor(healthB)).toBe(false)
    }))
})
