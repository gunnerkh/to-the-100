import { assert, assertEquals, assertFalse } from '@std/assert'
import { createFakeAdapter, defaultLimits, defaultThresholds, type FakeAnswer, type FakeScript, type VendorAdapter } from '@tothe100/core-ai-extraction'
import type { LogEvent } from '../_shared/http.ts'
import { createMemoryQuotaStore, type MemoryQuotaStore } from '../_shared/memoryQuotaStore.ts'
import { watchedRequest } from '../_shared/watchedBody.ts'
import { createAiExtractHandler } from './handler.ts'

// Counting cases from snap-confirm 6 and 11 (1, 3, 4, 4a, 4b, 5), paywall 11, the fair-use cap
// (founder decision 36) and the data rules, all through the real handler with the fake vendor.

const userId = 'user-1'
const photoBase64 = 'UEhPVE9CWVRFUw=='

const meal = JSON.stringify({
  imageKind: 'meal',
  items: [
    { section: 'food', name: 'Lentil soup', goodGroups: ['beansLentilsSoy', 'vegetables'], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.92 },
    { section: 'food', name: 'Bread', goodGroups: [], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.5 },
    { section: 'food', name: 'Maybe olives', goodGroups: ['healthyOils'], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.2 },
    { section: 'drink', name: 'Beer', goodGroups: [], limitGroups: [], drink: { kind: 'beer', volumeMl: null, count: 2, strengthPercent: null }, activity: null, people: null, confidence: 0.95 },
  ],
})
const notFood = JSON.stringify({ imageKind: 'notFood', items: [] })
const lab = JSON.stringify({ readings: [{ marker: 'ldl', value: 3.1, unit: 'mmolPerL', confidence: 0.9 }], testDate: '2026-11-20' })

type Setup = {
  store: MemoryQuotaStore
  adapter: ReturnType<typeof createFakeAdapter>
  logs: LogEvent[]
  handle: (req: Request) => Promise<Response>
}

const setup = (
  script: FakeScript = () => ({ raw: meal }),
  options: { user?: string | null; consent?: boolean; adapter?: VendorAdapter | null; timeoutMs?: number; now?: () => number } = {},
): Setup => {
  const store = createMemoryQuotaStore(options.now)
  const adapter = createFakeAdapter(script)
  const logs: LogEvent[] = []
  const handle = createAiExtractHandler({
    authenticate: async () => (options.user === undefined ? userId : options.user),
    missingAiConsent: async () => (options.consent ?? true ? null : 'ai_logging'),
    quota: store,
    adapter: options.adapter === undefined ? adapter : options.adapter,
    thresholds: defaultThresholds,
    limits: { ...defaultLimits, vendorTimeoutMs: options.timeoutMs ?? 200 },
    log: (event) => logs.push(event),
  })
  return { store, adapter, logs, handle }
}

const photo = (extra: Record<string, unknown> = {}) => ({
  kind: 'meal_photo',
  timeZone: 'Europe/Berlin',
  locale: 'en',
  image: { mimeType: 'image/jpeg', data: photoBase64 },
  ...extra,
})

const request = (body: unknown, signal?: AbortSignal): Request =>
  new Request('http://localhost/ai-extract', {
    method: 'POST',
    headers: { authorization: 'Bearer test', 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ...(signal ? { signal } : {}),
  })

const send = async (env: Setup, body: unknown = photo()): Promise<{ status: number; body: Record<string, unknown> }> => {
  const response = await env.handle(request(body))
  return { status: response.status, body: await response.json() }
}

const counted = (store: MemoryQuotaStore): number =>
  store.attempts.filter((attempt) => attempt.status === 'succeeded' && attempt.plan === 'free' && attempt.kind !== 'lab_report').length

/**
 * A clock that starts at 09:00 Berlin time and moves on by `stepMinutes` on every reading, so many reads spread over
 * the day like real use (and under the hidden 20-an-hour ceiling, RF-16) without crossing local midnight.
 */
const steppingClock = (stepMinutes: number) => {
  let at = Date.UTC(2026, 11, 7, 8, 0)
  return {
    now: () => at,
    step: () => {
      at += stepMinutes * 60_000
    },
  }
}

/** A script that plays the given answers in order, then meals. */
const sequence = (...answers: FakeAnswer[]): FakeScript => (_call, callNumber) => answers[callNumber - 1] ?? { raw: meal }

Deno.test('a result comes back with "Not sure" marks and hidden low-confidence items', async () => {
  const env = setup()
  const { status, body } = await send(env)
  assertEquals(status, 200)
  assertEquals(body.status, 'ok')
  assertEquals(body.counted, true)
  const items = (body.result as { items: { name: string; notSure: boolean; notSureReason: string | null }[] }).items
  assertEquals(items.map((item) => [item.name, item.notSure, item.notSureReason]), [
    ['Lentil soup', false, null],
    ['Bread', true, 'lowConfidence'],
    ['Beer', true, 'sizeUnknown'],
  ])
})

Deno.test('cases 1, 3 and 4: three results count (saved or discarded), the 4th is refused before the vendor', async () => {
  const env = setup()
  for (let read = 1; read <= 3; read += 1) assertEquals((await send(env)).body.status, 'ok')
  const fourth = await send(env)
  assertEquals(fourth.status, 200)
  assertEquals(fourth.body, { status: 'limit_reached', limitKind: 'free_daily', plan: 'free', messageKey: 'ai.limit.freeReached' })
  assertEquals(env.adapter.calls.length, 3, 'no vendor call after the limit')
  assertEquals(counted(env.store), 3)
})

Deno.test('case 4a: errors, time-out, "no food", invalid answers and Cancel are refunded', async () => {
  const env = setup(sequence({ raw: meal }, { raw: meal }, { error: 'vendor' }, { error: 'hang' }, { raw: notFood }, { raw: '{"imageKind":"meal","items":[],"mood":"calm"}' }), {
    timeoutMs: 20,
  })
  assertEquals((await send(env)).body.status, 'ok')
  assertEquals((await send(env)).body.status, 'ok')
  assertEquals((await send(env)).body, { status: 'could_not_read', reason: 'vendor_error', counted: false, messageKey: 'ai.read.couldNotRead' })
  assertEquals((await send(env)).body.reason, 'timeout')
  assertEquals((await send(env)).body, { status: 'not_found', counted: false, messageKey: 'ai.read.nothingFound' })
  assertEquals((await send(env)).body.reason, 'invalid_response')

  // Cancel before the result: the phone drops the connection while the vendor is still reading.
  const hanging = setup(() => ({ error: 'hang' }), { timeoutMs: 5_000 })
  hanging.store.attempts.push(...env.store.attempts)
  const controller = new AbortController()
  const pending = hanging.handle(request(photo(), controller.signal))
  setTimeout(() => controller.abort(), 10)
  const cancelled = await pending
  assertEquals(cancelled.status, 499)
  assertEquals(hanging.store.finishCalls.at(-1)?.failureReason, 'cancelled')

  assertEquals(counted(env.store), 2, 'only the two results count')
  assertEquals(env.store.finishCalls.map((call) => call.failureReason), [null, null, 'vendor_error', 'timeout', 'not_food', 'invalid_response'])
  assertEquals((await send(env)).body.status, 'ok', 'the next attempt is allowed')
})

Deno.test('case 4b: a read, "Retake photo", then a second read: 2 count', async () => {
  const env = setup()
  await send(env)
  await send(env)
  assertEquals(counted(env.store), 2)
})

Deno.test('case 5 and paywall 11: a lab report after 3 meal logs is allowed and never counts', async () => {
  const env = setup((call) => ({ raw: call.kind === 'lab_report' ? lab : meal }))
  for (let read = 1; read <= 3; read += 1) await send(env)
  const result = await send(env, { kind: 'lab_report', timeZone: 'Europe/Berlin', locale: 'en', labText: 'LDL-C 3.1 mmol/L' })
  assertEquals(result.body.status, 'ok')
  assertEquals(result.body.counted, false)
  assertEquals((result.body.result as { readings: unknown[] }).readings.length, 1)
  assertEquals((await send(env)).body.status, 'limit_reached')
})

Deno.test('a result whose items are all below the drop threshold is "nothing found" and refunded', async () => {
  const faint = JSON.stringify({ imageKind: 'meal', items: [{ section: 'food', name: 'Soup', goodGroups: [], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.1 }] })
  const env = setup(() => ({ raw: faint }))
  assertEquals((await send(env)).body.status, 'not_found')
  assertEquals(counted(env.store), 0)
})

Deno.test('fair use: Plus gets 30 a day, then the kind fair-use answer (not the Free limit)', async () => {
  const clock = steppingClock(4)
  const env = setup((call) => ({ raw: call.kind === 'lab_report' ? lab : meal }), { now: clock.now })
  env.store.setPlan(userId, 'plus')
  for (let read = 1; read <= 30; read += 1) {
    assertEquals((await send(env)).body.status, 'ok', `read ${read}`)
    clock.step()
  }
  const refused = await send(env)
  assertEquals(refused.body, { status: 'fair_use_limit', limitKind: 'fair_use', plan: 'plus', messageKey: 'ai.limit.fairUseReached' })
  assertEquals(env.adapter.calls.length, 30)
  const labRead = await send(env, { kind: 'lab_report', timeZone: 'Europe/Berlin', locale: 'en', labText: 'LDL-C 3.1 mmol/L' })
  assertEquals([labRead.body.status, labRead.body.counted], ['ok', false], 'a lab report is still allowed at the cap')
})

Deno.test('fair use: family members are covered; Cancel and errors do not count toward 30', async () => {
  const clock = steppingClock(4)
  const env = setup(sequence({ error: 'vendor' }, { raw: notFood }), { now: clock.now })
  env.store.setPlan(userId, 'family')
  await send(env)
  await send(env)
  for (let read = 1; read <= 30; read += 1) {
    assertEquals((await send(env)).body.status, 'ok', `read ${read}`)
    clock.step()
  }
  assertEquals((await send(env)).body.status, 'fair_use_limit')
})

const labRequest = { kind: 'lab_report', timeZone: 'Europe/Berlin', locale: 'en', labText: 'LDL-C 3.1 mmol/L' }

Deno.test('hidden ceiling (RF-16): 20 attempts an hour of any kind, then "try_later" with no vendor call', async () => {
  const clock = steppingClock(1)
  const env = setup((call) => ({ raw: call.kind === 'lab_report' ? lab : meal }), { now: clock.now })
  env.store.setPlan(userId, 'plus')
  for (let read = 1; read <= 20; read += 1) {
    assertEquals((await send(env, labRequest)).body.status, 'ok', `lab report ${read}`)
    clock.step()
  }
  const refused = await send(env)
  assertEquals(refused.body, { status: 'try_later', messageKey: 'ai.read.couldNotRead' })
  assertEquals(env.adapter.calls.length, 20, 'no vendor call at the ceiling')
  assertEquals(env.store.attempts.length, 20, 'a refusal stores nothing')
  assert(env.logs.some((event) => event.event === 'ai_extract_ceiling' && event.plan === 'plus'))
  assertFalse(env.logs.some((event) => event.event === 'ai_extract_refused'), 'its own log event, not the plan refusal')
  // The clock is at minute 20. At minute 63 the attempts of minutes 0 to 3 have left the hour.
  for (let minute = 20; minute < 63; minute += 1) clock.step()
  assertEquals((await send(env)).body.status, 'ok', 'an hour after the first attempts, reads work again')
})

Deno.test('hidden ceiling (RF-16): failed and cancelled reads count too, unlike the Free limit', async () => {
  const clock = steppingClock(1)
  const env = setup(() => ({ error: 'vendor' }), { now: clock.now })
  for (let read = 1; read <= 20; read += 1) {
    assertEquals((await send(env)).body.status, 'could_not_read', `failed read ${read}`)
    clock.step()
  }
  assertEquals(counted(env.store), 0, 'none of them counts toward the Free limit')
  assertEquals((await send(env)).body.status, 'try_later')
})

Deno.test('hidden ceiling (RF-16): 60 attempts in 24 hours, spread out, also reach it', async () => {
  const clock = steppingClock(10)
  const env = setup(() => ({ error: 'vendor' }), { now: clock.now })
  env.store.setPlan(userId, 'plus')
  for (let read = 1; read <= 60; read += 1) {
    assertEquals((await send(env)).body.status, 'could_not_read', `failed read ${read}`)
    clock.step()
  }
  assertEquals((await send(env)).body.status, 'try_later')
})

Deno.test('the attempt is finished before the response is returned', async () => {
  const env = setup()
  const response = await env.handle(request(photo()))
  assertEquals(env.store.finishCalls.length, 1)
  assertEquals(env.store.attempts[0]?.status, 'succeeded')
  assertEquals(response.status, 200)
})

Deno.test('only the photo and the fixed prompt reach the vendor; Health data is refused', async () => {
  const env = setup()
  for (const extra of [{ steps: 9000 }, { healthKit: { sleepMinutes: 420 } }, { userId: 'someone-else' }]) {
    const { status, body } = await send(env, photo(extra))
    assertEquals(status, 400)
    assertEquals(body.status, 'bad_request')
  }
  assertEquals(env.adapter.calls.length, 0)
  assertEquals(env.store.attempts.length, 0, 'a bad request reserves nothing')

  await send(env)
  const call = env.adapter.calls[0]
  assert(call)
  assertEquals(Object.keys(call).sort(), ['kind', 'media', 'promptVersion', 'responseSchema', 'systemPrompt', 'userText'])
  assertEquals(call.media, { mimeType: 'image/jpeg', base64: photoBase64 })
  const sent = JSON.stringify(call)
  assertFalse(sent.includes(userId))
  assertFalse(sent.includes('Europe/Berlin'))
})

Deno.test('nothing about the input is logged or echoed back', async () => {
  const env = setup((call) => ({ raw: call.kind === 'voice' ? notFood : meal }))
  const { body } = await send(env)
  assertFalse(JSON.stringify(body).includes(photoBase64))
  await send(env, { kind: 'voice', timeZone: 'Europe/Berlin', locale: 'en', transcript: 'my secret dinner words' })
  const logged = JSON.stringify(env.logs)
  assertFalse(logged.includes(photoBase64))
  assertFalse(logged.includes('secret dinner'))
  assertFalse(logged.includes('Lentil'))
})

Deno.test('RF-64: a rejected output logs the reason code and item index only, never the key the model wrote', async () => {
  const withKey = JSON.stringify({
    imageKind: 'meal',
    items: [
      { section: 'food', name: 'Soup', goodGroups: [], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.9 },
      { section: 'food', name: 'Rice', goodGroups: [], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.9, insulinForMyDiabetes: 4 },
    ],
  })
  const labWithKey = JSON.stringify({ readings: [{ marker: 'ldl', value: 3.1, unit: 'mmolPerL', confidence: 0.9, tumourMarkerHigh: true }], testDate: null })
  const env = setup((call) => ({ raw: call.kind === 'lab_report' ? labWithKey : withKey }))
  assertEquals((await send(env)).body.reason, 'invalid_response')
  assertEquals((await send(env, labRequest)).body.reason, 'invalid_response')
  const rejected = env.logs.filter((event) => event.event === 'ai_extract_rejected')
  assertEquals(rejected, [
    { event: 'ai_extract_rejected', kind: 'meal_photo', vendor: env.adapter.id, reason: 'unknownField', itemIndex: 1 },
    { event: 'ai_extract_rejected', kind: 'lab_report', vendor: env.adapter.id, reason: 'unknownField', itemIndex: 0 },
  ])
  const logged = JSON.stringify(env.logs)
  assertFalse(logged.includes('insulin'))
  assertFalse(logged.includes('tumour'))
  assertFalse(logged.includes('LDL-C'))
})

Deno.test('voice: transcript only, with activity items; a person the reader returns is left out; text is fenced', async () => {
  const said = JSON.stringify({
    imageKind: 'drinkOnly',
    items: [
      { section: 'drink', name: 'Beer', goodGroups: [], limitGroups: [], drink: { kind: 'beer', volumeMl: 500, count: 2, strengthPercent: null }, activity: null, people: null, confidence: 0.9 },
      { section: 'people', name: 'With friends', goodGroups: [], limitGroups: [], drink: null, activity: null, people: { kind: 'friends' }, confidence: 0.9 },
      { section: 'activity', name: 'Walk', goodGroups: [], limitGroups: [], drink: null, activity: { kind: 'walk', minutes: 40 }, people: null, confidence: 0.8 },
    ],
  })
  const env = setup(() => ({ raw: said }))
  const spoken = await send(env, { kind: 'voice', timeZone: 'Asia/Tokyo', locale: 'ja', transcript: 'two big beers with friends, then a 40 minute walk' })
  assertEquals(spoken.body.status, 'ok')
  const { items } = spoken.body.result as { items: { section: string }[] }
  assertEquals(items.map((item) => item.section), ['drink', 'activity'])
  assertFalse(JSON.stringify(spoken.body).includes('With friends'))
  assert(env.adapter.calls[0]?.userText.startsWith('<<<TRANSCRIPT'))
  assertEquals(env.adapter.calls[0]?.media, null)
})

Deno.test('voice: a read with only people finds nothing and is refunded', async () => {
  const said = JSON.stringify({ imageKind: 'drinkOnly', items: [{ section: 'people', name: 'With friends', goodGroups: [], limitGroups: [], drink: null, activity: null, people: { kind: 'friends' }, confidence: 0.9 }] })
  const env = setup(() => ({ raw: said }))
  const { body } = await send(env, { kind: 'voice', timeZone: 'Asia/Tokyo', locale: 'ja', transcript: 'an evening with friends' })
  assertEquals(body.status, 'not_found')
  assertEquals(counted(env.store), 0)
})

Deno.test('raw audio never reaches the vendor: an audio body is refused before anything is reserved (SF1 rule 6)', async () => {
  const env = setup()
  const audio = { mimeType: 'audio/mp4', data: 'QVVESU8=' }
  for (const body of [
    { kind: 'voice', timeZone: 'Asia/Tokyo', locale: 'ja', audio },
    { kind: 'voice', timeZone: 'Asia/Tokyo', locale: 'ja', transcript: 'tea', audio },
    { kind: 'meal_photo', timeZone: 'Asia/Tokyo', locale: 'ja', audio },
    { kind: 'meal_photo', timeZone: 'Asia/Tokyo', locale: 'ja', image: audio },
  ]) {
    const { status, body: reply } = await send(env, body)
    assertEquals(status, 400)
    assertEquals(reply.status, 'bad_request')
  }
  assertEquals(env.adapter.calls.length, 0)
  assertEquals(env.store.attempts.length, 0, 'a refused request reserves nothing')
})

Deno.test('a photo answer that says who someone was with is rejected and refunded', async () => {
  const people = JSON.stringify({ imageKind: 'meal', items: [{ section: 'people', name: 'With family', goodGroups: [], limitGroups: [], drink: null, activity: null, people: { kind: 'family' }, confidence: 0.9 }] })
  const env = setup(() => ({ raw: people }))
  assertEquals((await send(env)).body.reason, 'invalid_response')
  assertEquals(counted(env.store), 0)
})

Deno.test('no session, no consent or no vendor: refused before any reservation', async () => {
  const noUser = setup(undefined, { user: null })
  assertEquals((await send(noUser)).status, 401)
  const noConsent = setup(undefined, { consent: false })
  assertEquals((await send(noConsent)).body, { status: 'consent_required', purpose: 'ai_logging' })
  const noVendor = setup(undefined, { adapter: null })
  assertEquals((await send(noVendor)).status, 503)
  for (const env of [noUser, noConsent, noVendor]) assertEquals(env.store.attempts.length, 0)
})

Deno.test('an unknown time zone is a bad request and reserves nothing', async () => {
  const env = setup()
  const { status, body } = await send(env, photo({ timeZone: 'Mars/Olympus' }))
  assertEquals(status, 400)
  assertEquals(body.field, 'timeZone')
  assertEquals(env.store.attempts.length, 0)
})

Deno.test('only POST with JSON under the size limit', async () => {
  const env = setup()
  assertEquals((await env.handle(new Request('http://localhost/ai-extract'))).status, 405)
  const notJson = await env.handle(new Request('http://localhost/ai-extract', { method: 'POST', body: 'photo please' }))
  assertEquals(notJson.status, 400)
  const huge = 'A'.repeat(Math.ceil((defaultLimits.maxImageBytes * 4) / 3) + 128 * 1024)
  const tooLarge = await env.handle(request(photo({ image: { mimeType: 'image/jpeg', data: huge } })))
  assertEquals(tooLarge.status, 413)
})

Deno.test('RF-65: no session is 401 before the body is read, so a large invalid body costs nothing', async () => {
  const env = setup(undefined, { user: null })
  const { request: req, wasRead } = watchedRequest('http://localhost/ai-extract', { authorization: 'Bearer wrong' })
  const response = await env.handle(req)
  assertEquals(response.status, 401)
  assertEquals(await response.json(), { status: 'unauthorized' })
  assertFalse(wasRead(), 'the body was read before the session was checked')
  assertEquals(env.store.attempts.length, 0)
  assertEquals(env.adapter.calls.length, 0)
})
