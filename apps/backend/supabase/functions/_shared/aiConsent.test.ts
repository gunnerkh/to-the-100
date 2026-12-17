import { assertEquals, assertRejects, assertThrows } from '@std/assert'
import { aiConsentRequiredMajorFrom, consentMajor, missingAiReadingConsent, satisfiesAiConsent } from './aiConsent.ts'
import { missingAiConsentWithSupabase } from './supabaseRest.ts'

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
  const fake = { AI_VENDOR: 'fake', AI_CONSENT_REQUIRED_MAJOR: '0' }
  assertEquals(aiConsentRequiredMajorFrom(env({ ...fake, AI_ALLOW_FAKE_VENDOR: '1' })), 0)
  assertThrows(() => aiConsentRequiredMajorFrom(env({ ...fake, AI_ALLOW_FAKE_VENDOR: '' })))
  assertThrows(() => aiConsentRequiredMajorFrom(env({ ...fake, AI_ALLOW_FAKE_VENDOR: 'true' })))
  // Consent ruling (30 Nov 2026): 0 only together with the fake vendor, so a real or missing vendor fails start-up
  // even where the flag is set.
  assertThrows(() => aiConsentRequiredMajorFrom(env({ ...fake, AI_VENDOR: 'google-vertex-eu', AI_ALLOW_FAKE_VENDOR: '1' })))
  assertThrows(() => aiConsentRequiredMajorFrom(env({ AI_CONSENT_REQUIRED_MAJOR: '0', AI_ALLOW_FAKE_VENDOR: '1' })))
  // A test text recorded as "0.1-en" passes there, and never where the required major is 1.
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-en' }, 0), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-en' }, 1), false)
})

const env = { url: 'http://db.test', publishableKey: 'anon', secretKey: 'service' }

const withToken = () => new Request('http://fn.test/ai-extract', { method: 'POST', headers: { authorization: 'Bearer user-token' } })

type Answers = { ai_logging: unknown; health_ok: unknown }

// Answers the AI consent query with its rows and the health_consent_ok call with its boolean, and records what
// was asked.
const reply = (answers: Answers, urls: string[] = [], auth: string[] = []) => (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  urls.push(`${init?.method ?? 'GET'} ${url}`)
  auth.push(new Headers(init?.headers).get('authorization') ?? '')
  const body = url.endsWith('/rpc/health_consent_ok') ? answers.health_ok : answers.ai_logging
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
}

Deno.test('asks health_consent_ok, then reads the latest ai_logging decision, both as the user', async () => {
  const urls: string[] = []
  const auth: string[] = []
  const ai = [{ granted: true, consent_version: '1.0-az' }]
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: true }, urls, auth))(withToken()), null)
  assertEquals(await missingAiConsentWithSupabase(env, 2, reply({ ai_logging: ai, health_ok: true }))(withToken()), 'ai_logging')
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: [], health_ok: true }))(withToken()), 'ai_logging')
  assertEquals(urls, [
    'POST http://db.test/rest/v1/rpc/health_consent_ok',
    'GET http://db.test/rest/v1/consents?select=granted,consent_version&purpose=eq.ai_logging&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1',
  ])
  // The user's own token, so row-level security and health_consent_ok answer for the caller only.
  assertEquals(auth, ['Bearer user-token', 'Bearer user-token'])
})

Deno.test('decision 44 and C2: no health grant that counts means no AI read, whatever the AI decision', async () => {
  const ai = [{ granted: true, consent_version: '1.0-en' }]
  // Never asked, withdrawn, below the floor for its market or another market: the database says false.
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: false }))(withToken()), 'health_processing')
  // Anything but a JSON true is no.
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: 'true' }))(withToken()), 'health_processing')
})

Deno.test('health back on does not bring AI reading back after the cascade', async () => {
  // The cascade stored ai_logging granted = false; a later health grant leaves it false.
  const ai = [{ granted: false, consent_version: '1.0-en' }]
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: true }))(withToken()), 'ai_logging')
})

Deno.test('the pure rule: health first, then the AI grant at the required major', () => {
  const aiGrant = { granted: true, consent_version: '1.0-ja' }
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: aiGrant }, 1), null)
  // C7: a kept AI grant is useless while the health grant does not count.
  assertEquals(missingAiReadingConsent({ healthOk: false, ai: aiGrant }, 1), 'health_processing')
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: null }, 1), 'ai_logging')
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: { granted: true, consent_version: '0.1-ja' } }, 1), 'ai_logging')
})

Deno.test('a failed consent read is an error, not a yes', async () => {
  const failing = () => Promise.resolve(new Response('{}', { status: 500 }))
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, failing)(withToken()))
})

Deno.test('no token: no consent and no request', async () => {
  let called = false
  const fetchImpl = () => {
    called = true
    return Promise.resolve(new Response('[]'))
  }
  assertEquals(await missingAiConsentWithSupabase(env, 1, fetchImpl)(new Request('http://fn.test/ai-extract', { method: 'POST' })), 'health_processing')
  assertEquals(called, false)
})
