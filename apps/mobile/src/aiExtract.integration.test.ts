/**
 * @jest-environment node
 */
// The real AI client against the local Supabase stack and its edge functions with the fake vendor: real Auth
// (email code), the `quota` and `ai-extract` functions in the edge runtime, the server's consent check and its
// counting. Run with `pnpm --filter @tothe100/mobile test:ai-integration` (it starts `supabase functions serve`
// with AI_VENDOR=fake; needs `supabase start` in apps/backend). Skipped in the normal test run.
import { createClient } from '@supabase/supabase-js'
import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  createEdgeFunctionCaller,
  sessionAccessToken,
  type SecureKeyValueStore,
} from '@tothe100/platform-auth'
import { randomUUID } from 'node:crypto'
// The jest-expo preset replaces the global fetch with a mock; undici is Node's own fetch.
import { fetch as nodeFetch } from 'undici'
import type { AiExtractRequest } from './aiExtractClient'
import { createSupabaseAiExtractClient } from './supabaseAiExtractClient'

// platform-auth's index also exports the Keychain store; this test keeps sessions in memory instead.
jest.mock('expo-secure-store', () => ({}))

const url = process.env.AI_TEST_SUPABASE_URL
const anonKey = process.env.AI_TEST_ANON_KEY
const serviceRoleKey = process.env.AI_TEST_SERVICE_ROLE_KEY
const describeIfStack = url && anonKey && serviceRoleKey ? describe : describe.skip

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
  createClient(url ?? '', serviceRoleKey ?? '', { global: { fetch: realFetch }, auth: { persistSession: false, autoRefreshToken: false } })

const emailCode = async (email: string): Promise<string> => {
  const { data, error } = await admin().auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !data.properties.email_otp) throw new Error('Could not create a sign-in code')
  return data.properties.email_otp
}

const signedInPhone = async (email: string, hasAiConsent: () => Promise<boolean>) => {
  const client = createBackendClient({
    url: url ?? '',
    anonKey: anonKey ?? '',
    storage: createChunkedSessionStorage(memoryKeyStore()),
    autoRefreshToken: false,
    fetch: realFetch,
  })
  const auth = createAuthService(client.auth)
  expect(await auth.verifyEmailCode(email, await emailCode(email))).toBe('signedIn')
  const call = createEdgeFunctionCaller({ url: url ?? '', anonKey: anonKey ?? '', accessToken: sessionAccessToken(client.auth), fetch: realFetch })
  return { auth, ai: createSupabaseAiExtractClient({ call, hasAiConsent }) }
}

const voice: AiExtractRequest = { kind: 'voice', transcript: 'Lentil soup and a salad', timeZone: 'Asia/Baku', locale: 'en' }

const grantServerConsent = async (userId: string) => {
  const { error } = await admin()
    .from('consents')
    .insert({ user_id: userId, purpose: 'ai_logging', consent_version: '1.0-en', granted: true, decided_at: new Date().toISOString() })
  if (error) throw new Error(`Could not record the server consent (${error.code})`)
}

describeIfStack('AI client against the local edge functions (fake vendor)', () => {
  const email = `ai-client-${randomUUID()}@example.test`
  let userId = ''

  beforeAll(async () => {
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true })
    if (error || !data.user) throw new Error(`Could not create the test user (${error?.status} ${error?.code})`)
    userId = data.user.id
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
