import { assertEquals } from '@std/assert'
import { isSecretKeyRequest, supabaseAccountDeletionStore } from './accountDeletion.ts'
import { authenticateWithSupabase, keyHeaders, supabaseEnvFrom, supabaseQuotaStore } from './supabaseRest.ts'

// RF-98: the functions move off the legacy JWT keys to the publishable and secret keys. Made-up values only.
const publishable = 'sb_publishable_test-publishable-value'
const secret = 'sb_secret_test-secret-value'
const legacyAnon = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.legacy-anon-signature'
const legacyService = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.legacy-service-signature'

const envOf = (values: Record<string, string>) => (name: string) => values[name]

Deno.test('hosted projects: the default key from SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS wins over legacy keys', () => {
  const env = supabaseEnvFrom(
    envOf({
      SUPABASE_URL: 'https://project.example/',
      SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: publishable, web: 'sb_publishable_other' }),
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: secret }),
      SUPABASE_ANON_KEY: legacyAnon,
      SUPABASE_SERVICE_ROLE_KEY: legacyService,
    }),
  )
  assertEquals(env, { url: 'https://project.example', publishableKey: publishable, secretKey: secret })
})

Deno.test('local CLI: SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY win over legacy keys', () => {
  const env = supabaseEnvFrom(
    envOf({
      SUPABASE_URL: 'http://127.0.0.1:55421',
      SUPABASE_PUBLISHABLE_KEY: publishable,
      SUPABASE_SECRET_KEY: secret,
      SUPABASE_ANON_KEY: legacyAnon,
      SUPABASE_SERVICE_ROLE_KEY: legacyService,
    }),
  )
  assertEquals(env?.publishableKey, publishable)
  assertEquals(env?.secretKey, secret)
})

Deno.test('a malformed or empty key object falls through to the next source', () => {
  const env = supabaseEnvFrom(
    envOf({
      SUPABASE_URL: 'https://project.example',
      SUPABASE_PUBLISHABLE_KEYS: 'not json',
      SUPABASE_SECRET_KEYS: JSON.stringify({ billing: 'sb_secret_billing' }),
      SUPABASE_PUBLISHABLE_KEY: publishable,
      SUPABASE_SERVICE_ROLE_KEY: legacyService,
    }),
  )
  assertEquals(env?.publishableKey, publishable)
  assertEquals(env?.secretKey, legacyService)
})

Deno.test('legacy keys alone still work until every hosted project has the new keys', () => {
  const env = supabaseEnvFrom(
    envOf({ SUPABASE_URL: 'https://project.example', SUPABASE_ANON_KEY: legacyAnon, SUPABASE_SERVICE_ROLE_KEY: legacyService }),
  )
  assertEquals(env, { url: 'https://project.example', publishableKey: legacyAnon, secretKey: legacyService })
})

Deno.test('no secret key of any kind: not configured', () => {
  assertEquals(supabaseEnvFrom(envOf({ SUPABASE_URL: 'https://project.example', SUPABASE_PUBLISHABLE_KEY: publishable })), null)
})

Deno.test('new keys go in apikey only; a legacy JWT key also in Authorization; a user token always in Authorization', () => {
  assertEquals(keyHeaders(secret, null), { apikey: secret, 'content-type': 'application/json' })
  assertEquals(keyHeaders(legacyService, null).authorization, `Bearer ${legacyService}`)
  assertEquals(keyHeaders(publishable, 'user-jwt').authorization, 'Bearer user-jwt')
})

const recordingFetch = () => {
  const calls: { url: string; headers: Record<string, string> }[] = []
  const fetchImpl = ((input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), headers: { ...(init?.headers as Record<string, string>) } })
    return Promise.resolve(Response.json({ id: 'user-1', plan: 'free', local_day: '2026-12-17', daily_limit: 3, remaining: 3 }))
  }) as typeof fetch
  return { calls, fetchImpl }
}

const newKeyEnv = { url: 'https://project.example', publishableKey: publishable, secretKey: secret }

Deno.test('service calls with the secret key never send it as a Bearer token', async () => {
  const { calls, fetchImpl } = recordingFetch()
  await supabaseQuotaStore(newKeyEnv, fetchImpl).quota('user-1', 'Europe/Berlin')
  await supabaseAccountDeletionStore(newKeyEnv, fetchImpl).step('user-1', 'auth', null)
  assertEquals(calls.length, 2)
  for (const call of calls) {
    assertEquals(call.headers.apikey, secret)
    assertEquals(call.headers.authorization, undefined)
  }
})

Deno.test('a user call sends the publishable key in apikey and the user token as Bearer', async () => {
  const { calls, fetchImpl } = recordingFetch()
  const req = new Request('https://fn.example', { headers: { authorization: 'Bearer user-jwt' } })
  assertEquals(await authenticateWithSupabase(newKeyEnv, fetchImpl)(req), 'user-1')
  assertEquals(calls[0]?.headers, { apikey: publishable, 'content-type': 'application/json', authorization: 'Bearer user-jwt' })
})

Deno.test('an operator retry: a new secret key in apikey; a legacy service-role JWT as Bearer', () => {
  const withNew = isSecretKeyRequest(newKeyEnv)
  assertEquals(withNew(new Request('https://fn.example', { headers: { apikey: secret } })), true)
  assertEquals(withNew(new Request('https://fn.example', { headers: { authorization: `Bearer ${secret}` } })), false)
  assertEquals(withNew(new Request('https://fn.example', { headers: { apikey: publishable } })), false)
  assertEquals(withNew(new Request('https://fn.example')), false)

  const withLegacy = isSecretKeyRequest({ ...newKeyEnv, secretKey: legacyService })
  assertEquals(withLegacy(new Request('https://fn.example', { headers: { authorization: `Bearer ${legacyService}` } })), true)
  assertEquals(withLegacy(new Request('https://fn.example', { headers: { apikey: legacyService } })), false)
})
