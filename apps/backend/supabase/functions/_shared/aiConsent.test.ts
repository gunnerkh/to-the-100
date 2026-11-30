import { assertEquals, assertThrows } from '@std/assert'
import { aiConsentRequiredMajorFrom, consentMajor, satisfiesAiConsent } from './aiConsent.ts'
import { hasAiConsentWithSupabase } from './supabaseRest.ts'

Deno.test('consent versions are {major}.{minor}-{lang}; anything else has no major', () => {
  assertEquals(consentMajor('1.0-az'), 1)
  assertEquals(consentMajor('2.13-ja'), 2)
  assertEquals(consentMajor('1.0'), null)
  assertEquals(consentMajor('2026-11-29'), null)
  assertEquals(consentMajor('1.0-AZ'), null)
  assertEquals(consentMajor(1), null)
})

Deno.test('the latest decision must be a grant with at least the required major', () => {
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '1.0-en' }, 1), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '2.1-ja' }, 1), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '1.4-az' }, 2), false)
  assertEquals(satisfiesAiConsent({ granted: false, consent_version: '2.0-en' }, 1), false)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: 'test' }, 1), false)
  assertEquals(satisfiesAiConsent(null, 1), false)
})

Deno.test('the required major is config: default 1, a bad value fails start-up', () => {
  assertEquals(aiConsentRequiredMajorFrom(() => undefined), 1)
  assertEquals(aiConsentRequiredMajorFrom(() => ' 2 '), 2)
  assertThrows(() => aiConsentRequiredMajorFrom(() => '0'))
  assertThrows(() => aiConsentRequiredMajorFrom(() => 'two'))
})

Deno.test('0 (the test consent text of development builds) is accepted only with the local fake vendor', () => {
  const env = (values: Record<string, string>) => (name: string) => values[name]
  assertEquals(aiConsentRequiredMajorFrom(env({ AI_CONSENT_REQUIRED_MAJOR: '0', AI_ALLOW_FAKE_VENDOR: '1' })), 0)
  assertThrows(() => aiConsentRequiredMajorFrom(env({ AI_CONSENT_REQUIRED_MAJOR: '0', AI_ALLOW_FAKE_VENDOR: '' })))
  assertThrows(() => aiConsentRequiredMajorFrom(env({ AI_CONSENT_REQUIRED_MAJOR: '0', AI_ALLOW_FAKE_VENDOR: 'true' })))
  // A test text recorded as "0.1-en" passes there, and never where the required major is 1.
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-en' }, 0), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-en' }, 1), false)
})

const env = { url: 'http://db.test', anonKey: 'anon', serviceRoleKey: 'service' }

const withToken = () => new Request('http://fn.test/ai-extract', { method: 'POST', headers: { authorization: 'Bearer user-token' } })

Deno.test('reads the latest ai_logging decision as the user and applies the version rule', async () => {
  const urls: string[] = []
  const auth: string[] = []
  const reply = (rows: unknown) => (input: string | URL | Request, init?: RequestInit) => {
    urls.push(String(input))
    auth.push(new Headers(init?.headers).get('authorization') ?? '')
    return Promise.resolve(new Response(JSON.stringify(rows), { status: 200 }))
  }
  assertEquals(await hasAiConsentWithSupabase(env, 1, reply([{ granted: true, consent_version: '1.0-az' }]))(withToken()), true)
  assertEquals(await hasAiConsentWithSupabase(env, 2, reply([{ granted: true, consent_version: '1.0-az' }]))(withToken()), false)
  assertEquals(await hasAiConsentWithSupabase(env, 1, reply([]))(withToken()), false)
  assertEquals(urls[0], 'http://db.test/rest/v1/consents?select=granted,consent_version&purpose=eq.ai_logging&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1')
  // The user's own token, so row-level security limits the read to the caller's rows.
  assertEquals(auth[0], 'Bearer user-token')
})

Deno.test('no token: no consent and no request', async () => {
  let called = false
  const fetchImpl = () => {
    called = true
    return Promise.resolve(new Response('[]'))
  }
  assertEquals(await hasAiConsentWithSupabase(env, 1, fetchImpl)(new Request('http://fn.test/ai-extract', { method: 'POST' })), false)
  assertEquals(called, false)
})
