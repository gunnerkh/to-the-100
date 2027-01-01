// Test helper only: the simulated phones of the integration tests (twoDevices, serverRestore), against a local Supabase
// stack: real Auth (email code), the real sync_push and sync_pull, the real outbox, sync store and repositories on an
// in-memory SQLite database per phone. A test that imports this file mocks 'expo-secure-store' (platform-auth's index also
// exports the Keychain store; sessions are kept in memory here).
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
import { createOnboardingRepository, createUserSettingsRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { SyncTransportError } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
// The jest-expo preset replaces the global fetch with a mock; undici is Node's own fetch.
import { fetch as nodeFetch } from 'undici'
import { createCheckInStore, type CheckInStore } from '../checkInStore'
import { healthConsentPurpose, healthConsentVersionFor } from '../consts'
import { openOnboardingRepository } from '../healthConsent'
import { noCheckInSafeguards } from '../noSafeguardsTestHarness'
import { defaultRhythm, emptyAnswers, emptyBaseline, emptyDrinking, emptyProfile, type OnboardingAnswers, type ReviewDay } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { createReviewDaysStore } from '../reviewDaysStore'
import { createAutomaticPasses } from './automaticPassesTestHelper'
import { createAppSync, type AppSync, type SessionRpcCaller } from './appSync'
import { openTestDatabase } from './testDatabase'

const url = process.env.SYNC_TEST_SUPABASE_URL
const publishableKey = process.env.SYNC_TEST_PUBLISHABLE_KEY
const secretKey = process.env.SYNC_TEST_SECRET_KEY
// Skipped in `pnpm test` (no stack). CI runs it in the `integration` job (RF-25, .github/workflows/ci.yml) with
// REQUIRE_STACK=1, which turns a missing stack into a failure so CI never passes by skipping.
if (!(url && publishableKey && secretKey) && process.env.REQUIRE_STACK === '1') {
  throw new Error('REQUIRE_STACK=1 but SYNC_TEST_SUPABASE_URL, SYNC_TEST_PUBLISHABLE_KEY or SYNC_TEST_SECRET_KEY is not set')
}
export const describeIfStack = url && publishableKey && secretKey ? describe : describe.skip

// sync_pull holds rows back until they are older than the settle window (10 s, sync_settle_window()).
export const settleWindowMs = 10_000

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
export const syncDeadlineMs = 60_000

// A stall fails with the step's name instead of the test's 120 s timeout.
export const step = async <T,>(name: string, work: PromiseLike<T>, deadlineMs = callDeadlineMs): Promise<T> => {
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

export const memoryKeyStore = (): SecureKeyValueStore => {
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

// How far a phone's clock is off. A test can change it while the phone is in use.
export type PhoneClock = { offsetMs: number }

export type Phone = { name: string; client: SupabaseClient; db: SqlDatabase; sync: AppSync; checkIns: CheckInStore; auth: AuthService; clock: PhoneClock; now: () => Date }

export const realFetch = nodeFetch as unknown as typeof fetch

// One service-role client for the whole file, so no admin client is left behind per call.
let adminClient: SupabaseClient | undefined
export const admin = (): SupabaseClient => {
  adminClient ??= createClient(url ?? '', secretKey ?? '', {
    global: { fetch: withRequestTimeout(realFetch, requestTimeout) },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return adminClient
}

// The code the email would carry, from the admin API instead of the mail catcher.
export const emailCode = async (label: string, email: string): Promise<string> => {
  const { data, error } = await step(`${label}: sign-in code`, admin().auth.admin.generateLink({ type: 'magiclink', email }))
  if (error || !data.properties.email_otp) throw new Error('Could not create a sign-in code')
  return data.properties.email_otp
}

// Every phone a test opens, closed after the test so nothing of one test runs into the next.
const openedPhones: Phone[] = []

const closePhone = async (phone: Phone) => {
  phone.sync.stop()
  await phone.client.removeAllChannels()
  await phone.client.auth.stopAutoRefresh()
  await phone.db.close()
}

/**
 * Sync, realtime channels, token refresh and the database of every phone opened so far: a test that timed out must not keep
 * working against the stack while the next one runs.
 */
export const closeOpenedPhones = async (): Promise<void> => {
  await Promise.all(openedPhones.splice(0).map(closePhone))
}

/** After the last test of a file. */
export const closeAdmin = async (): Promise<void> => {
  await admin().removeAllChannels()
  await admin().auth.stopAutoRefresh()
}

/**
 * The account's country on the phone, as the server has it. Without it a "yes" doesn't count yet, and no health information is
 * saved (RF-250); the first download can leave a row this young out.
 */
export const haveAccountMarket = async ({ db, auth }: Pick<Phone, 'db' | 'auth'>): Promise<void> => {
  const { userId } = await auth.current()
  const { data, error } = await step('read the market', admin().from('user_settings').select('id, consent_market, updated_at').eq('user_id', userId).eq('deleted', false).maybeSingle())
  if (error) throw new Error(`Could not read the market (${error.code})`)
  if (data) await createUserSettingsRepository(db).putSyncRecords([{ id: data.id, consentMarket: data.consent_market, updatedAt: data.updated_at, deleted: false, deviceId: null }])
}

// `beforeFirstSync` runs on the new phone's local data before its first pass (say, onboarding answers saved before the
// account existed on this phone). RF-226: with `clock` the phone runs on that clock and asks the app's own question whether
// health is on. `setupBeforeSignIn` answers before the phone can read anything of the account; with `readsAccountFirst` the
// app's scheduler gets its pass after sign-in, before the first answer.
export const openPhone = async (
  name: string,
  email: string,
  {
    consent = true,
    newInstallRegion,
    beforeFirstSync,
    clock,
    setupBeforeSignIn,
    readsAccountFirst = false,
    throughNetwork = (rpc) => rpc,
  }: {
    consent?: boolean
    newInstallRegion?: string
    beforeFirstSync?: (sync: AppSync, db: SqlDatabase) => Promise<unknown>
    clock?: PhoneClock
    setupBeforeSignIn?: (phone: Pick<Phone, 'db' | 'now'>) => Promise<unknown>
    readsAccountFirst?: boolean
    throughNetwork?: (rpc: SessionRpcCaller) => SessionRpcCaller
  } = {},
): Promise<Phone> => {
  const phoneClock = clock ?? { offsetMs: 0 }
  const now = () => new Date(Date.now() + phoneClock.offsetMs)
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
    await haveAccountMarket({ db, auth })
  }
  if (setupBeforeSignIn) await setupBeforeSignIn({ db, now })
  const automaticPasses = createAutomaticPasses()
  const sync = await step(
    `${name}: start sync`,
    createAppSync({
      db,
      backend: { auth, rpc: throughNetwork((fn, args, accessToken) => client.rpc(fn, args).setHeader('Authorization', `Bearer ${accessToken}`)) },
      hasHealthConsent: newInstallRegion || clock
        ? () => consents.hasHealthConsent()
        : async () => (await consents.latestConsent(healthConsentPurpose))?.granted === true,
      allowsProductEvents: async () => false,
      appVersion: 'test',
      newId: randomUUID,
      now,
      scheduler: { timers: automaticPasses.timers },
    }),
  )
  if (readsAccountFirst) {
    sync.request('foreground')
    await step(`${name}: the pass after sign-in`, sync.scheduler.settled())
  }
  automaticPasses.switchOff(sync)
  const checkIns = createCheckInStore(sync.checkIns, { ...noCheckInSafeguards, now, newId: randomUUID, deviceId: sync.deviceId })
  const phone: Phone = { name, client, db, sync, checkIns, auth, clock: phoneClock, now }
  openedPhones.push(phone)
  if (beforeFirstSync) await step(`${name}: before the first pass`, beforeFirstSync(sync, db))
  // The health-data consent recorded in onboarding reaches the server first, so the counts below are the test's own.
  if (consent || newInstallRegion) await syncOk(phone)
  return phone
}

/** As if the access token's hour were over: the client asks for a new one before it uses the session again. */
export const expireAccessToken = async (phone: Phone): Promise<void> => {
  const { data } = await phone.client.auth.getSession()
  if (!data.session) throw new Error(`${phone.name}: not signed in`)
  await phone.client.auth['storage'].setItem(phone.client.auth['storageKey'], JSON.stringify({ ...data.session, expires_at: Math.floor(Date.now() / 1000) - 60 }))
}

// One sync pass with its own deadline.
export const syncNow = (phone: Phone) => step(`${phone.name}: sync`, phone.sync.syncNow(), syncDeadlineMs)

// Where and why a pass stopped: the phase, the table and the error kind and code, never a server message.
export const whyFailed = (result: Awaited<ReturnType<AppSync['syncNow']>>): string => {
  if (result === 'notAllowed') return 'not allowed'
  if (result.status === 'complete') return 'complete'
  const { error } = result
  const reason = error instanceof SyncTransportError ? `${error.kind}${error.code ? ` ${error.code}` : ''}` : error instanceof Error ? error.name : 'unknown'
  return `${result.phase} ${result.table}: ${reason}`
}

export const syncOk = async (phone: Phone) => {
  const result = await syncNow(phone)
  if (result === 'notAllowed' || result.status !== 'complete') throw new Error(`${phone.name}: sync did not complete (${whyFailed(result)})`)
  return result
}

export const healthVersion = healthConsentVersionFor('ww')

// A pass the server stopped because the account's health-data consent no longer counts (PT403): the consents were
// pulled first, the health tables refused.
export const isConsentRequired = (result: Awaited<ReturnType<AppSync['syncNow']>>) =>
  result !== 'notAllowed' && result.status === 'failed' && result.error instanceof SyncTransportError && result.error.kind === 'consentRequired'

// Syncs until the check (a pull result) holds, for at most the settle window plus a margin. With
// `consentRequiredIsOk`, a pass stopped by the server's consent_required counts as done.
export const syncUntil = async (phone: Phone, check: () => Promise<boolean>, { consentRequiredIsOk = false } = {}) => {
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

export const serverRows = async (userId: string) => {
  const { data, error } = await step('read the server check-ins', admin().from('checkins').select('id, day, mood, deleted').eq('user_id', userId).order('day'))
  if (error) throw new Error('Could not read the server rows')
  return data
}

// A confirmed test user with the market the server checks health grants against (C3; the app syncs it read-only).
export const createTestUser = async (email: string): Promise<string> => {
  const { data, error } = await step('create the test user', admin().auth.admin.createUser({ email, email_confirm: true }))
  if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code} ${error?.name})`)
  const settings = await step('set the market', admin().from('user_settings').insert({ user_id: data.user.id, consent_market: 'ww' }))
  if (settings.error) throw new Error(`Could not set the market (${settings.error.code})`)
  return data.user.id
}

// Every server row of one user in a table, live rows and tombstones (service role, so RLS hides none).
export const serverCount = async (table: string, userId: string): Promise<number> => {
  const { count, error } = await step(`count the server ${table}`, admin().from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId))
  if (error || count === null) throw new Error(`Could not count the server ${table}`)
  return count
}

// Every row of a table on a phone, live rows and tombstones.
export const localCount = async (phone: Phone, table: string): Promise<number> =>
  (await phone.db.getFirst<{ n: number }>(`SELECT count(*) AS n FROM "${table}"`))?.n ?? 0

// Past sync_pull's settle window, so the next pull returns every row written before this. A pull inside the window
// leaves the young rows out and says so (held_back, RF-111); the app then keeps a held onboarding copy (tobacco,
// profile) until a pull that held nothing back. The "first pass inside the window" case checks exactly that, without
// this wait; the other cases wait so that their checks are about rows every pull returns.
export const waitForSettleWindow = () => new Promise((resolve) => setTimeout(resolve, settleWindowMs + 1000))

// An account of its own, for a case whose checks need to know every row the account has.
export const withAccount = async (label: string, run: (email: string, userId: string) => Promise<void>) => {
  const email = `two-phones-${label}-${randomUUID()}@example.test`
  const userId = await createTestUser(email)
  try {
    await run(email, userId)
  } finally {
    await step('delete the test user', admin().auth.admin.deleteUser(userId))
  }
}

// The night that ends on `sleepDay`, as confirmed in the check-in. Times are compared as instants: the server writes +00:00.
export const sleepDay = '2026-12-26'
export const night = { sleepStart: '2026-12-25T22:00:00.000Z', sleepEnd: '2026-12-26T06:00:00.000Z' }
export const otherNight = { sleepStart: '2026-12-25T23:30:00.000Z', sleepEnd: '2026-12-26T05:00:00.000Z' }
export const noTimes = { sleepStart: null, sleepEnd: null }
export const instant = (time: string | null | undefined) => (time ? new Date(time).toISOString() : null)
export const timesOn = async (phone: Phone) => {
  const record = await phone.sync.checkIns.loadDay(sleepDay)
  return record && { sleepStart: instant(record.sleepStart), sleepEnd: instant(record.sleepEnd) }
}
export const serverTimes = async (accountId: string) => {
  const { data, error } = await step('read the server sleep times', admin().from('checkins').select('sleep_start, sleep_end').eq('user_id', accountId).eq('day', sleepDay).eq('deleted', false))
  if (error) throw new Error('Could not read the server sleep times')
  return data.map((row) => ({ sleepStart: instant(row.sleep_start as string | null), sleepEnd: instant(row.sleep_end as string | null) }))
}
/** What phone migration 21 leaves of times confirmed before they synced: never sent. */
export const leaveUnsentTimes = (phone: Phone, { sleepStart, sleepEnd }: typeof night) =>
  phone.db.run('UPDATE checkins SET sleep_start = ?, sleep_end = ?, sleep_sync = 2 WHERE day = ?', [sleepStart, sleepEnd, sleepDay])
export const confirmBeforeUpdate = async (phone: Phone) => {
  await phone.checkIns.saveAnswers(sleepDay, { mood: 4 })
  await leaveUnsentTimes(phone, night)
}

// RF-210: the answers from setup, as they are on a phone that finished it on 1 December, before their one-time copy.
export type SetupGiven = Partial<Pick<OnboardingAnswers, 'alcohol' | 'mainFocus' | 'drinking'>> & {
  weightKg?: number
  closePeople?: OnboardingAnswers['baseline']['closePeople']
  reviewDay?: ReviewDay
}
export const setupDay = '2026-12-01'
export const finishSetup = (db: SqlDatabase, { alcohol = null, mainFocus = null, drinking = emptyDrinking, weightKg, closePeople, reviewDay = 'sun' }: SetupGiven) => {
  const answers: OnboardingAnswers = {
    ...emptyAnswers,
    alcohol,
    mainFocus,
    drinking,
    profile: { ...emptyProfile, weightKg: weightKg ?? null },
    baseline: { ...emptyBaseline, closePeople: closePeople ?? null },
    rhythm: { ...defaultRhythm, reviewDay },
  }
  const completedAt = `${setupDay}T12:00:00.000Z`
  return createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answers), completedAt, updatedAt: completedAt })
}

// The review days through the store the screens use.
export const reviewDaysOn = ({ sync }: Phone) => createReviewDaysStore(sync.reviewDays, { now: () => new Date(), newId: randomUUID, deviceId: sync.deviceId })

export const serverSetupAnswers = async (userId: string) => {
  const { data, error } = await step('read the server setup answers', admin().from('setup_answers').select('id, question, answer, deleted').eq('user_id', userId).order('question'))
  if (error) throw new Error('Could not read the server setup answers')
  return data
}

export const serverPeriodicAnswers = async (userId: string) => {
  const { data, error } = await step('read the server periodic answers', admin().from('periodic_answers').select('answer_type, answered_on, value').eq('user_id', userId).eq('deleted', false).order('answer_type'))
  if (error) throw new Error('Could not read the server periodic answers')
  return data
}

export const serverReviewDays = async (userId: string) => {
  const { data, error } = await step('read the server review days', admin().from('review_days').select('from_day, day, deleted').eq('user_id', userId).order('from_day'))
  if (error) throw new Error('Could not read the server review days')
  return {
    live: data.filter((row) => !row.deleted).map((row) => ({ fromDay: row.from_day, day: row.day })),
    tombstones: data.filter((row) => row.deleted).map((row) => ({ fromDay: row.from_day, day: row.day })),
  }
}
