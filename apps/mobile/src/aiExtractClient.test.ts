import { parseExtractRequest } from '@tothe100/core-ai-extraction'
import { parseExtractResponse, parseQuotaResponse, toExtractBody } from './aiExtractClient'
import { createFakeAiExtractClient } from './fakeAiExtractClient'

const photoRequest = { kind: 'meal_photo' as const, image: { mimeType: 'image/jpeg' as const, base64: 'aGVsbG8=' }, timeZone: 'Asia/Baku', locale: 'en' as const }

describe('ai-extract wire format', () => {
  it('builds exactly the body the server accepts, and nothing else', () => {
    expect(toExtractBody(photoRequest)).toEqual({ kind: 'meal_photo', timeZone: 'Asia/Baku', locale: 'en', image: { mimeType: 'image/jpeg', data: 'aGVsbG8=' } })
    expect(parseExtractRequest(toExtractBody(photoRequest)).ok).toBe(true)
    const voice = toExtractBody({ kind: 'voice', transcript: 'Two beers with friends', timeZone: 'Asia/Tokyo', locale: 'ja' })
    expect(parseExtractRequest(voice).ok).toBe(true)
  })

  it('maps every server answer to what the screen does (README, ai-extract table)', () => {
    expect(parseExtractResponse(200, { status: 'ok', counted: true, result: { kind: 'meal_photo', imageKind: 'meal', items: [] } })).toEqual({
      status: 'ok',
      counted: true,
      result: { kind: 'meal_photo', imageKind: 'meal', items: [] },
    })
    expect(parseExtractResponse(200, { status: 'not_found', counted: false })).toEqual({ status: 'not_found' })
    expect(parseExtractResponse(200, { status: 'could_not_read', reason: 'timeout' })).toEqual({ status: 'could_not_read', reason: 'timeout' })
    expect(parseExtractResponse(200, { status: 'limit_reached', limitKind: 'free_daily' })).toEqual({ status: 'limit_reached', limitKind: 'free_daily' })
    expect(parseExtractResponse(200, { status: 'fair_use_limit', limitKind: 'fair_use' })).toEqual({ status: 'limit_reached', limitKind: 'fair_use' })
    expect(parseExtractResponse(499, { status: 'cancelled' })).toEqual({ status: 'cancelled' })
  })

  // RF-16 (Hirao on #242): the hidden ceiling answers 200 "try_later". By design, not by the default branch: the same
  // neutral "couldn't read" as a vendor hiccup, never a limit, never counted.
  it('maps the hidden ceiling\'s "try_later" to the neutral "couldn\'t read", not a limit', () => {
    const answer = parseExtractResponse(200, { status: 'try_later', messageKey: 'ai.read.couldNotRead' })
    expect(answer).toEqual({ status: 'could_not_read', reason: 'unavailable' })
    expect(answer.status).not.toBe('limit_reached')
    expect(answer).not.toHaveProperty('counted')
  })

  it('treats anything unexpected as "couldn\'t read", never as a result', () => {
    expect(parseExtractResponse(502, null)).toEqual({ status: 'could_not_read', reason: 'unavailable' })
    expect(parseExtractResponse(403, { status: 'forbidden' })).toEqual({ status: 'could_not_read', reason: 'unavailable' })
    expect(parseExtractResponse(200, 'not json')).toEqual({ status: 'could_not_read', reason: 'unavailable' })
    expect(parseExtractResponse(200, { status: 'ok', result: { imageKind: 'cake', items: [] } })).toEqual({ status: 'could_not_read', reason: 'invalid_response' })
  })

  it('maps refusals before any read to "unavailable" (no session, no consent, no vendor)', () => {
    expect(parseExtractResponse(401, { status: 'unauthorized' })).toEqual({ status: 'unavailable', reason: 'signed_out' })
    expect(parseExtractResponse(403, { status: 'consent_required' })).toEqual({ status: 'unavailable', reason: 'consent_required' })
    expect(parseExtractResponse(503, { status: 'ai_unavailable' })).toEqual({ status: 'unavailable', reason: 'not_configured' })
  })

  it('reads the quota answer', () => {
    expect(parseQuotaResponse(200, { status: 'ok', plan: 'free', limitKind: 'free_daily', canRead: false, remaining: 0 })).toEqual({
      status: 'ok',
      quota: { plan: 'free', limitKind: 'free_daily', canRead: false },
    })
    expect(parseQuotaResponse(200, { status: 'ok', plan: 'plus', limitKind: 'fair_use', canRead: true })).toMatchObject({ quota: { plan: 'plus' } })
    expect(parseQuotaResponse(401, { status: 'unauthorized' })).toEqual({ status: 'unavailable', reason: 'signed_out' })
    expect(parseQuotaResponse(500, null)).toEqual({ status: 'error' })
  })
})

// The fake follows the server's counting rules (snap-confirm 6 and test cases 3, 4, 4a, 6, 6a, 6b).
describe('fake ai-extract client', () => {
  let clock = new Date('2026-11-30T10:00:00Z')
  const now = () => clock
  const signal = () => new AbortController().signal
  const read = (client: ReturnType<typeof createFakeAiExtractClient>, timeZone = 'Asia/Baku') =>
    client.extract({ ...photoRequest, timeZone }, signal())

  beforeEach(() => {
    clock = new Date('2026-11-30T10:00:00Z')
  })

  it('returns realistic items: a "Not sure" item, and nothing under the drop threshold', async () => {
    const response = await read(createFakeAiExtractClient({ delayMs: 0, now }))
    expect(response.status).toBe('ok')
    if (response.status !== 'ok') return
    expect(response.result.items.map((item) => item.name)).toEqual(['Lentil soup', 'Bread', 'Salad with olive oil', 'Cola'])
    expect(response.result.items.find((item) => item.name === 'Bread')).toMatchObject({ notSure: true, notSureReason: 'lowConfidence' })
  })

  it('Free: 3 counted reads a day, then the limit, before any read', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now })
    for (let index = 0; index < 3; index += 1) expect((await read(client)).status).toBe('ok')
    expect(await client.quota('Asia/Baku')).toEqual({ status: 'ok', quota: { plan: 'free', limitKind: 'free_daily', canRead: false } })
    expect(await read(client)).toEqual({ status: 'limit_reached', limitKind: 'free_daily' })
  })

  it('errors, "not found", a dropped connection and Cancel do not count', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now })
    await read(client)
    await read(client)
    for (const scenario of ['couldNotRead', 'notFound', 'connectionLost'] as const) {
      client.setScenario(scenario)
      expect((await read(client)).status).not.toBe('ok')
    }
    client.setScenario('hang')
    const abort = new AbortController()
    const pending = client.extract(photoRequest, abort.signal)
    abort.abort()
    expect(await pending).toEqual({ status: 'cancelled' })
    client.setScenario('auto')
    expect(client.countedReads()).toBe(2)
    expect(await client.quota('Asia/Baku')).toMatchObject({ status: 'ok', quota: { canRead: true } })
  })

  it('Free: the 7th counted read in 24 hours is refused even after a time-zone change', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now })
    clock = new Date('2026-11-30T18:00:00Z')
    for (let index = 0; index < 3; index += 1) await read(client, 'Europe/London')
    // In Tokyo it is already 1 December: a new local day.
    for (let index = 0; index < 3; index += 1) expect((await read(client, 'Asia/Tokyo')).status).toBe('ok')
    expect(await read(client, 'Pacific/Kiritimati')).toEqual({ status: 'limit_reached', limitKind: 'free_daily' })
  })

  it('Plus: 30 a day, then the fair-use answer', async () => {
    const client = createFakeAiExtractClient({ plan: 'plus', delayMs: 0, now })
    for (let index = 0; index < 30; index += 1) await read(client)
    expect(await read(client)).toEqual({ status: 'limit_reached', limitKind: 'fair_use' })
  })

  it('reads a voice log: two beers with friends, without the friends until AI agreement 1.0 (step 3 rulings 1.1)', async () => {
    const response = await createFakeAiExtractClient({ delayMs: 0, now }).extract(
      { kind: 'voice', transcript: 'Two beers with friends', timeZone: 'Asia/Baku', locale: 'en' },
      signal(),
    )
    expect(response.status === 'ok' && response.result.items.map((item) => [item.section, item.name, item.notSureReason])).toEqual([
      ['drink', 'Beer', 'sizeUnknown'],
    ])
  })
})
