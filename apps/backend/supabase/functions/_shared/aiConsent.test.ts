import { assertEquals, assertRejects, assertThrows } from '@std/assert'
import { aiConsentRequiredMajorFrom, aiConsentVersionOf, missingAiReadingConsent, satisfiesAiConsent } from './aiConsent.ts'
import { missingAiConsentWithSupabase } from './supabaseRest.ts'

Deno.test('AI consent versions are {major}.{minor}-{country}; anything else is not one', () => {
  assertEquals(aiConsentVersionOf('1.0-az'), { major: 1, market: 'az' })
  assertEquals(aiConsentVersionOf('2.13-jp'), { major: 2, market: 'jp' })
  for (const version of ['1.0', '2026-11-29', '1.0-AZ', '1.0-en', '1.0-ja', '1.0-fr', '1.0-eu ', 1]) assertEquals(aiConsentVersionOf(version), null)
})

Deno.test('the latest decision must be a grant with at least the required major', () => {
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '1.0-eu', language: 'en' }, 1, 'eu'), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '2.1-eu', language: 'en' }, 1, 'eu'), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '1.4-eu', language: 'en' }, 2, 'eu'), false)
  assertEquals(satisfiesAiConsent({ granted: false, consent_version: '2.0-eu', language: 'en' }, 1, 'eu'), false)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: 'test' }, 1, 'eu'), false)
  assertEquals(satisfiesAiConsent(null, 1, 'eu'), false)
})

Deno.test('RF-172: the decision must be for the saved country, with the language of its text', () => {
  const grant = { granted: true, consent_version: '1.0-az', language: 'az' }
  assertEquals(satisfiesAiConsent(grant, 1, 'az'), true)
  assertEquals(satisfiesAiConsent(grant, 1, 'eu'), false)
  assertEquals(satisfiesAiConsent(grant, 1, null), false)
  // Before RF-172 the version ended in the language and none was saved with it: "1.0-az" was Azerbaijani, in any country.
  assertEquals(satisfiesAiConsent({ ...grant, language: null }, 1, 'az'), false)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '1.0-az' }, 1, 'az'), false)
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
  // A test text recorded as "0.1-eu" passes there, and never where the required major is 1.
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-eu', language: 'en' }, 0, 'eu'), true)
  assertEquals(satisfiesAiConsent({ granted: true, consent_version: '0.1-eu', language: 'en' }, 1, 'eu'), false)
})

const env = { url: 'http://db.test', publishableKey: 'anon', secretKey: 'service' }

const withToken = () => new Request('http://fn.test/ai-extract', { method: 'POST', headers: { authorization: 'Bearer user-token' } })

type Answers = { ai_logging: unknown; health_ok: unknown; health_no?: unknown; settings?: unknown }

const decided_at = '2026-12-23T08:00:00.123456+00:00'

// Answers the AI consent query with its rows, the saved country (default eu), the question for a later health "no" with its rows (default none) and the
// health_consent_ok call with its boolean, and records what was asked.
const reply = (answers: Answers, urls: string[] = [], auth: string[] = []) => (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  urls.push(`${init?.method ?? 'GET'} ${url}`)
  auth.push(new Headers(init?.headers).get('authorization') ?? '')
  const rows = url.includes('/user_settings?')
    ? (answers.settings ?? [{ consent_market: 'eu' }])
    : url.includes('purpose=eq.health_processing')
      ? (answers.health_no ?? [])
      : answers.ai_logging
  const body = url.endsWith('/rpc/health_consent_ok') ? answers.health_ok : rows
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
}

Deno.test('asks health_consent_ok, the latest ai_logging decision, the saved country, then for a health "no" since, all as the user', async () => {
  const urls: string[] = []
  const auth: string[] = []
  const ai = [{ granted: true, consent_version: '1.0-eu', language: 'en', decided_at }]
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: true }, urls, auth))(withToken()), null)
  assertEquals(await missingAiConsentWithSupabase(env, 2, reply({ ai_logging: ai, health_ok: true }))(withToken()), 'ai_logging')
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: [], health_ok: true }))(withToken()), 'ai_logging')
  assertEquals(urls, [
    'POST http://db.test/rest/v1/rpc/health_consent_ok',
    'GET http://db.test/rest/v1/consents?select=granted,consent_version,language,decided_at&purpose=eq.ai_logging&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1',
    'GET http://db.test/rest/v1/user_settings?select=consent_market&deleted=is.false&limit=1',
    // The time as the database gave it, microseconds included, with its "+" encoded.
    'GET http://db.test/rest/v1/consents?select=id&purpose=eq.health_processing&granted=is.false&item=is.null&deleted=is.false&decided_at=gte.2026-12-23T08%3A00%3A00.123456%2B00%3A00&limit=1',
  ])
  // The user's own token, so row-level security and health_consent_ok answer for the caller only.
  assertEquals(auth, Array(4).fill('Bearer user-token'))
})

Deno.test('decision 44 and C2: no health grant that counts means no AI read, whatever the AI decision', async () => {
  const ai = [{ granted: true, consent_version: '1.0-eu', language: 'en' }]
  // Never asked, withdrawn, below the floor for its market or another market: the database says false.
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: false }))(withToken()), 'health_processing')
  // Anything but a JSON true is no.
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: 'true' }))(withToken()), 'health_processing')
})

Deno.test('health back on does not bring AI reading back after the cascade', async () => {
  // The cascade stored ai_logging granted = false; a later health grant leaves it false.
  const ai = [{ granted: false, consent_version: '1.0-eu', language: 'en' }]
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai, health_ok: true }))(withToken()), 'ai_logging')
})

Deno.test('the pure rule: health first, then the AI grant at the required major', () => {
  const aiGrant = { granted: true, consent_version: '1.0-eu', language: 'en' }
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: aiGrant, market: 'eu' }, 1), null)
  // C7: a kept AI grant is useless while the health grant does not count.
  assertEquals(missingAiReadingConsent({ healthOk: false, ai: aiGrant, market: 'eu' }, 1), 'health_processing')
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: null, market: 'eu' }, 1), 'ai_logging')
  assertEquals(missingAiReadingConsent({ healthOk: true, ai: { granted: true, consent_version: '0.1-eu', language: 'en' }, market: 'eu' }, 1), 'ai_logging')
})

Deno.test('a failed consent read is an error, not a yes', async () => {
  const failing = () => Promise.resolve(new Response('{}', { status: 500 }))
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, failing)(withToken()))
})

Deno.test('RF-164: a health "no" since the AI "yes" means the AI consent is missing, although health is on again', async () => {
  const ai_logging = [{ granted: true, consent_version: '1.0-eu', language: 'en', decided_at }]
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging, health_ok: true, health_no: [{ id: 'no' }] }))(withToken()), 'ai_logging')
  // Health off comes first, as before.
  assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging, health_ok: false, health_no: [{ id: 'no' }] }))(withToken()), 'health_processing')
})

Deno.test('RF-164: the question is asked only for an AI "yes" that counts', async () => {
  for (const ai of [null, { granted: false, consent_version: '1.0-eu', language: 'en', decided_at }, { granted: true, consent_version: '0.1-eu', language: 'en', decided_at }]) {
    const urls: string[] = []
    assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging: ai ? [ai] : [], health_ok: true }, urls))(withToken()), 'ai_logging')
    assertEquals(urls.length, 3)
  }
})

Deno.test('RF-164: when the question fails, or has no time to ask with, it is an error, not a yes', async () => {
  const ai_logging = [{ granted: true, consent_version: '1.0-eu', language: 'en', decided_at }]
  const answered = reply({ ai_logging, health_ok: true })
  const failing = (input: string | URL | Request, init?: RequestInit) =>
    String(input).includes('purpose=eq.health_processing') ? Promise.resolve(new Response('{}', { status: 500 })) : answered(input, init)
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, failing)(withToken()))
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, reply({ ai_logging, health_ok: true, health_no: { message: 'not a list' } }))(withToken()))
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, reply({ ai_logging: [{ granted: true, consent_version: '1.0-eu', language: 'en' }], health_ok: true }))(withToken()))
})

Deno.test('RF-172: an AI "yes" for another country, or with no saved country, is missing', async () => {
  const ai_logging = [{ granted: true, consent_version: '1.0-eu', language: 'en', decided_at }]
  for (const settings of [[{ consent_market: 'az' }], [], [{ consent_market: null }]]) {
    assertEquals(await missingAiConsentWithSupabase(env, 1, reply({ ai_logging, health_ok: true, settings }))(withToken()), 'ai_logging')
  }
})

Deno.test('RF-172: when the saved country cannot be read, it is an error, not a yes', async () => {
  const ai_logging = [{ granted: true, consent_version: '1.0-eu', language: 'en', decided_at }]
  const answered = reply({ ai_logging, health_ok: true })
  const failing = (input: string | URL | Request, init?: RequestInit) =>
    String(input).includes('/user_settings?') ? Promise.resolve(new Response('{}', { status: 500 })) : answered(input, init)
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, failing)(withToken()))
  await assertRejects(() => missingAiConsentWithSupabase(env, 1, reply({ ai_logging, health_ok: true, settings: { message: 'not a list' } }))(withToken()))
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
