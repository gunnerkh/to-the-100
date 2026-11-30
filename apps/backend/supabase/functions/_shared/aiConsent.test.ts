import { assertEquals, assertRejects, assertThrows } from '@std/assert'
import { aiConsentRequiredMajorFrom, consentMajor, satisfiesAiConsent, satisfiesAiReadingConsents, satisfiesHealthConsent } from './aiConsent.ts'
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

const env = { url: 'http://db.test', anonKey: 'anon', serviceRoleKey: 'service' }

const withToken = () => new Request('http://fn.test/ai-extract', { method: 'POST', headers: { authorization: 'Bearer user-token' } })

type Rows = { ai_logging: unknown; health_processing: unknown }

// Answers each consent query with the rows for its purpose and records what was asked.
const replyByPurpose = (rows: Rows, urls: string[] = [], auth: string[] = []) => (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input)
  urls.push(url)
  auth.push(new Headers(init?.headers).get('authorization') ?? '')
  const purpose = url.includes('purpose=eq.health_processing') ? 'health_processing' : 'ai_logging'
  return Promise.resolve(new Response(JSON.stringify(rows[purpose]), { status: 200 }))
}

const health = [{ granted: true, consent_version: '2026-11-29-eu' }]

Deno.test('reads the latest ai_logging and health_processing decisions as the user and applies both rules', async () => {
  const urls: string[] = []
  const auth: string[] = []
  const ai = [{ granted: true, consent_version: '1.0-az' }]
  assertEquals(await hasAiConsentWithSupabase(env, 1, replyByPurpose({ ai_logging: ai, health_processing: health }, urls, auth))(withToken()), true)
  assertEquals(await hasAiConsentWithSupabase(env, 2, replyByPurpose({ ai_logging: ai, health_processing: health }))(withToken()), false)
  assertEquals(await hasAiConsentWithSupabase(env, 1, replyByPurpose({ ai_logging: [], health_processing: health }))(withToken()), false)
  assertEquals(urls, [
    'http://db.test/rest/v1/consents?select=granted,consent_version&purpose=eq.ai_logging&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1',
    'http://db.test/rest/v1/consents?select=granted,consent_version&purpose=eq.health_processing&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1',
  ])
  // The user's own token, so row-level security limits the read to the caller's rows.
  assertEquals(auth, ['Bearer user-token', 'Bearer user-token'])
})

Deno.test('decision 44: an AI grant without a granted health-data consent is refused', async () => {
  const ai = [{ granted: true, consent_version: '1.0-en' }]
  // Never asked for health data.
  assertEquals(await hasAiConsentWithSupabase(env, 1, replyByPurpose({ ai_logging: ai, health_processing: [] }))(withToken()), false)
  // Health data withdrawn after the AI grant (the cascaded AI withdrawal not pushed yet): refused at once.
  const withdrawn = [{ granted: false, consent_version: '2026-11-29-eu' }]
  assertEquals(await hasAiConsentWithSupabase(env, 1, replyByPurpose({ ai_logging: ai, health_processing: withdrawn }))(withToken()), false)
})

Deno.test('health back on does not bring AI reading back after the cascade', async () => {
  // The cascade stored ai_logging granted = false; a later health grant leaves it false.
  const ai = [{ granted: false, consent_version: '1.0-en' }]
  assertEquals(await hasAiConsentWithSupabase(env, 1, replyByPurpose({ ai_logging: ai, health_processing: health }))(withToken()), false)
})

Deno.test('the pure rule: both latest decisions must be grants, the AI one at the required major', () => {
  const aiGrant = { granted: true, consent_version: '1.0-ja' }
  assertEquals(satisfiesHealthConsent({ granted: true, consent_version: '2026-11-29-jp' }), true)
  assertEquals(satisfiesHealthConsent({ granted: false, consent_version: '2026-11-29-jp' }), false)
  assertEquals(satisfiesHealthConsent(null), false)
  assertEquals(satisfiesAiReadingConsents({ health: health[0], ai: aiGrant }, 1), true)
  assertEquals(satisfiesAiReadingConsents({ health: null, ai: aiGrant }, 1), false)
  assertEquals(satisfiesAiReadingConsents({ health: health[0], ai: null }, 1), false)
  assertEquals(satisfiesAiReadingConsents({ health: health[0], ai: { granted: true, consent_version: '0.1-ja' } }, 1), false)
})

Deno.test('a failed consent read is an error, not a yes', async () => {
  const failing = () => Promise.resolve(new Response('{}', { status: 500 }))
  await assertRejects(() => hasAiConsentWithSupabase(env, 1, failing)(withToken()))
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
