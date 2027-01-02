/**
 * @jest-environment node
 */
// The real AI client against the local Supabase stack and its edge functions with the fake vendor: real Auth
// (email code), the `quota` and `ai-extract` functions in the edge runtime, the server's consent check and its
// counting. Run with `pnpm --filter @tothe100/mobile test:ai-integration` (it starts `supabase functions serve`
// with AI_VENDOR=fake; needs `supabase start` in apps/backend). Skipped in the normal test run.
// First: Node's own web streams instead of the preset's polyfill, or undici can wait for ever on a response body.
import './nodeWebStreams'
import { createClient } from '@supabase/supabase-js'
import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  createEdgeFunctionCaller,
  sessionAccessToken,
  type SecureKeyValueStore,
} from '@tothe100/platform-auth'
import type { RpcCaller } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
import './nodeFetchTiming'
// The jest-expo preset replaces the global fetch with a mock; undici is Node's own fetch.
import { fetch as nodeFetch } from 'undici'
import { createAiConsentGate } from './aiConsent'
import type { AiExtractRequest } from './aiExtractClient'
import { aiConsentVersionFor } from './consts'
import { openOnboardingRepository } from './healthConsent'
import { createSupabaseAiExtractClient } from './supabaseAiExtractClient'
import { createAppSync } from './sync'
import { createAutomaticPasses } from './sync/automaticPassesTestHelper'
import { openTestDatabase } from './sync/testDatabase'

// platform-auth's index also exports the Keychain store; this test keeps sessions in memory instead.
jest.mock('expo-secure-store', () => ({}))

const url = process.env.AI_TEST_SUPABASE_URL
const publishableKey = process.env.AI_TEST_PUBLISHABLE_KEY
const secretKey = process.env.AI_TEST_SECRET_KEY
// Skipped in `pnpm test` (no stack). CI runs it in the `integration` job (RF-25, .github/workflows/ci.yml) with
// REQUIRE_STACK=1, which turns a missing stack into a failure so CI never passes by skipping.
if (!(url && publishableKey && secretKey) && process.env.REQUIRE_STACK === '1') {
  throw new Error('REQUIRE_STACK=1 but AI_TEST_SUPABASE_URL, AI_TEST_PUBLISHABLE_KEY or AI_TEST_SECRET_KEY is not set')
}
const describeIfStack = url && publishableKey && secretKey ? describe : describe.skip

const realFetch = nodeFetch as unknown as typeof fetch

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

const admin = () =>
  createClient(url ?? '', secretKey ?? '', { global: { fetch: realFetch }, auth: { persistSession: false, autoRefreshToken: false } })

const emailCode = async (email: string): Promise<string> => {
  const { data, error } = await admin().auth.admin.generateLink({ type: 'magiclink', email })
  // Status and error code only: Auth's message can name the address.
  if (error) throw new Error(`Could not create a sign-in code (Auth ${error.status ?? 'no status'}, ${error.code ?? 'no code'})`)
  if (!data.properties.email_otp) throw new Error('Could not create a sign-in code (the answer has none)')
  return data.properties.email_otp
}

/** Keeps the status and error code of Auth's last refusal: the app's sign-in answers only an outcome such as 'failed'. */
const watchAuth = () => {
  let refusal = 'no refusal seen'
  const watchedFetch: typeof fetch = async (input, init) => {
    const response = await realFetch(input, init)
    if (!response.ok) refusal = `Auth ${response.status}, ${response.headers.get('x-sb-error-code') ?? 'no code'}`
    return response
  }
  return { watchedFetch, lastRefusal: () => refusal }
}

const signedInPhone = async (email: string, hasAiConsent: () => Promise<boolean>) => {
  const { watchedFetch, lastRefusal } = watchAuth()
  const client = createBackendClient({
    url: url ?? '',
    publishableKey: publishableKey ?? '',
    storage: createChunkedSessionStorage(memoryKeyStore()),
    autoRefreshToken: false,
    fetch: watchedFetch,
  })
  const auth = createAuthService(client.auth)
  const outcome = await auth.verifyEmailCode(email, await emailCode(email))
  if (outcome !== 'signedIn') throw new Error(`The sign-in failed: ${outcome} (${lastRefusal()})`)
  const call = createEdgeFunctionCaller({ url: url ?? '', publishableKey: publishableKey ?? '', accessToken: sessionAccessToken(client.auth), fetch: realFetch })
  return { auth, ai: createSupabaseAiExtractClient({ call, hasAiConsent }), rpc: ((fn, args) => client.rpc(fn, args)) as RpcCaller }
}

const voice: AiExtractRequest = { kind: 'voice', transcript: 'Lentil soup and a salad', timeZone: 'Asia/Baku', locale: 'en' }

// Written with the service role, which skips the database's health-first check: the tests below set up states the
// app cannot make, to check that ai-extract itself asks for both consents (decision 44).
// Both: a 1.0 text with its country and language (C4, RF-172), which counts whatever the local floors are (architecture 13.4).
const recordServerConsent = async (userId: string, purpose: 'ai_logging' | 'health_processing', granted: boolean, decidedAt = new Date().toISOString(), market = 'ww') => {
  const { error } = await admin()
    .from('consents')
    .insert({ user_id: userId, purpose, consent_version: `1.0-${market}`, language: 'en', granted, decided_at: decidedAt })
  if (error) throw new Error(`Could not record the server consent (${error.code})`)
}

// The market setting the server checks a health grant against (C3). The app does not sync it yet (Sulaman, after
// F8), so the tests write it with the service role.
const setServerMarket = async (userId: string) => {
  const { error } = await admin().from('user_settings').insert({ user_id: userId, consent_market: 'ww' })
  if (error) throw new Error(`Could not set the market (${error.code})`)
}

const grantServerConsent = async (userId: string) => {
  await recordServerConsent(userId, 'health_processing', true)
  await recordServerConsent(userId, 'ai_logging', true)
}

describeIfStack('AI client against the local edge functions (fake vendor)', () => {
  const email = `ai-client-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true })
    if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code})`)
    userId = data.user.id
    await setServerMarket(userId)
  })

  afterAll(async () => {
    if (userId) await admin().auth.admin.deleteUser(userId)
  })

  it('reads the quota with the session: Free, 3 left, can read', async () => {
    const { ai } = await signedInPhone(email, async () => true)
    expect(await ai.quota('Asia/Baku')).toEqual({ status: 'ok', quota: { plan: 'free', limitKind: 'free_daily', canRead: true } })
  })

  it('without the server copy of the AI consent, the server refuses with 403 and nothing is reserved', async () => {
    const { ai } = await signedInPhone(email, async () => true)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
  })

  it('decision 44: an AI grant without the health-data consent is refused with 403', async () => {
    await recordServerConsent(userId, 'ai_logging', true)
    const { ai } = await signedInPhone(email, async () => true)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
  })

  it('with consent, the fake vendor finds no food: "not found", not counted', async () => {
    await grantServerConsent(userId)
    const { ai } = await signedInPhone(email, async () => true)
    // The fake vendor's default script answers {"imageKind": "notFood", "items": []} (core-ai-extraction registry).
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'not_found' })
    for (let read = 0; read < 3; read += 1) {
      expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'not_found' })
    }
    // Four refunded reads: Free still has all 3.
    expect(await ai.quota('Asia/Baku')).toMatchObject({ status: 'ok', quota: { canRead: true } })
  })

  it('health-data consent withdrawn: refused at once, even before the AI withdrawal arrives (Dr. Fatima, 30 Nov 2026)', async () => {
    await grantServerConsent(userId)
    await recordServerConsent(userId, 'health_processing', false)
    const { ai } = await signedInPhone(email, async () => true)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
    // RF-164: health back on alone isn't enough, although no AI "no" has arrived. A new AI "yes" is.
    await recordServerConsent(userId, 'health_processing', true)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
    await recordServerConsent(userId, 'ai_logging', true)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'not_found' })
  })

  it('signed out: nothing is sent', async () => {
    const { auth, ai } = await signedInPhone(email, async () => true)
    await auth.signOut()
    expect(await ai.quota('Asia/Baku')).toEqual({ status: 'unavailable', reason: 'signed_out' })
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'signed_out' })
  })

  it('a bad time zone is the server\'s 400: "couldn\'t read", never a crash or a count', async () => {
    const { ai } = await signedInPhone(email, async () => true)
    expect(await ai.extract({ ...voice, timeZone: 'Mars/Olympus' }, new AbortController().signal)).toEqual({
      status: 'could_not_read',
      reason: 'unavailable',
    })
  })
})

// RF-164: the server's own times and web address, which the Deno tests can't check. Every decision has a fixed time, to
// the microsecond, and the order they are recorded in is the order they reach the server.
describeIfStack('a health "no" since the AI "yes" (RF-164)', () => {
  const health = 'health_processing' as const
  const at = (time: string) => `2026-12-01T${time}+00:00`
  const yesAt = at('10:00:00.123456')
  const accepted = { status: 'not_found' }
  const refused = { status: 'unavailable', reason: 'consent_required' }
  const userIds: string[] = []

  const newPerson = async () => {
    const email = `ai-health-no-${randomUUID()}@example.test`
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true })
    if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code})`)
    const userId = data.user.id
    userIds.push(userId)
    await setServerMarket(userId)
    await recordServerConsent(userId, health, true, at('09:00:00'))
    await recordServerConsent(userId, 'ai_logging', true, yesAt)
    const { ai } = await signedInPhone(email, async () => true)
    return {
      userId,
      record: (purpose: 'ai_logging' | 'health_processing', granted: boolean, time: string) => recordServerConsent(userId, purpose, granted, time),
      read: () => ai.extract(voice, new AbortController().signal),
    }
  }

  afterAll(async () => {
    for (const userId of userIds) await admin().auth.admin.deleteUser(userId)
  })

  it('AI "yes", health "no", health "yes": refused, until a new AI "yes"', async () => {
    const { record, read } = await newPerson()
    expect(await read()).toEqual(accepted)
    await record(health, false, at('11:00:00'))
    await record(health, true, at('12:00:00'))
    expect(await read()).toEqual(refused)
    await record('ai_logging', true, at('13:00:00'))
    expect(await read()).toEqual(accepted)
  })

  it('a "no" at the same moment, or a microsecond later: refused; a microsecond earlier: accepted', async () => {
    for (const [time, expected] of [
      [yesAt, refused],
      [at('10:00:00.123457'), refused],
      [at('10:00:00.123455'), accepted],
    ] as const) {
      const { record, read } = await newPerson()
      await record(health, false, time)
      await record(health, true, at('12:00:00'))
      expect(await read()).toEqual(expected)
    }
  })

  it('a "no" from before the AI "yes" that reaches the server late: accepted', async () => {
    const { record, read } = await newPerson()
    await record(health, false, at('08:00:00'))
    expect(await read()).toEqual(accepted)
  })

  it('health only paused by a country change and given again, with no "no" between: accepted', async () => {
    const { userId, record, read } = await newPerson()
    const setMarket = async (market: string) => {
      const { error } = await admin().from('user_settings').update({ consent_market: market }).eq('user_id', userId)
      if (error) throw new Error(`Could not change the market (${error.code})`)
    }
    await setMarket('eu')
    expect(await read()).toEqual(refused)
    await setMarket('ww')
    await record(health, true, at('12:00:00'))
    expect(await read()).toEqual(accepted)
  })

  it('RF-172: the saved country changed: refused until an AI "yes" for that country, and accepted again after going back', async () => {
    const { userId, read } = await newPerson()
    const moveTo = async (market: string) => {
      const { error } = await admin().from('user_settings').update({ consent_market: market }).eq('user_id', userId)
      if (error) throw new Error(`Could not change the market (${error.code})`)
      await recordServerConsent(userId, health, true, new Date().toISOString(), market)
    }
    await moveTo('uk')
    expect(await read()).toEqual(refused)
    await moveTo('ww')
    expect(await read()).toEqual(accepted)
    await moveTo('uk')
    await recordServerConsent(userId, 'ai_logging', true, new Date().toISOString(), 'uk')
    expect(await read()).toEqual(accepted)
  })

  it("another person's \"no\" changes nothing", async () => {
    const { read } = await newPerson()
    const other = await newPerson()
    await other.record(health, false, at('11:00:00'))
    expect(await read()).toEqual(accepted)
  })
})

// The consent screen's decision as the app stores it: a local row, queued in the outbox and pushed with the app's own
// sync (sync_push into public.consents) before the read; the server's version check then accepts it. Development
// builds record major 0 ("0.3-ww"), so the script serves the functions with AI_CONSENT_REQUIRED_MAJOR=0.
describeIfStack('AI consent from the phone, through the sync outbox, to ai-extract (snap-confirm 15)', () => {
  const email = `ai-consent-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true })
    if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code})`)
    userId = data.user.id
  })

  afterAll(async () => {
    if (userId) await admin().auth.admin.deleteUser(userId)
  })

  it('agree: the row reaches the server and the read goes through; turn off: reads are refused again', async () => {
    const db = await openTestDatabase()
    const consents = openOnboardingRepository(db)
    const gateRef: { status: () => Promise<string> } = { status: async () => 'needed' }
    const { auth, ai, rpc } = await signedInPhone(email, async () => (await gateRef.status()) === 'granted')
    const automaticPasses = createAutomaticPasses()
    const sync = await createAppSync({
      db,
      backend: { auth, rpc },
      hasHealthConsent: () => consents.hasHealthConsent(),
      allowsProductEvents: async () => false,
      appVersion: 'test',
      newId: randomUUID,
      now: () => new Date(),
      scheduler: { timers: automaticPasses.timers },
    })
    automaticPasses.switchOff(sync)
    const gate = createAiConsentGate({ openConsents: async () => consents, openSync: async () => sync, newId: randomUUID, now: () => new Date() })
    gateRef.status = gate.status
    // Sync needs the health-data consent (onboarding screen 3). It is pushed too, with the country.
    await gate.answerHealth({ granted: true, market: 'ww', language: 'en' })

    // Not asked yet: the phone sends nothing.
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })

    await gate.decide(true, 'en', 'ww')
    await gate.beforeRead()
    expect([(await sync.outbox.pendingIds('consents')).size, (await sync.outbox.pendingIds('user_settings')).size]).toEqual([0, 0])
    const { data: stored } = await admin().from('consents').select('purpose, consent_version, language, granted').eq('user_id', userId).eq('purpose', 'ai_logging')
    expect(stored).toEqual([{ purpose: 'ai_logging', consent_version: aiConsentVersionFor('ww'), language: 'en', granted: true }])
    // The fake vendor finds no food in this text: a real answer from ai-extract, not a refusal.
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'not_found' })

    // Withdrawn in Me: the phone stops at once, and the server refuses too once the "no" is pushed.
    await gate.decide(false, 'en', null)
    expect(await ai.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
    await gate.beforeRead()
    const { ai: otherPhone } = await signedInPhone(email, async () => true)
    expect(await otherPhone.extract(voice, new AbortController().signal)).toEqual({ status: 'unavailable', reason: 'consent_required' })
    sync.stop()
  })
})
