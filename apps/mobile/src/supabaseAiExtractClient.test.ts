import type { EdgeFunctionCaller, EdgeFunctionReply } from '@tothe100/platform-auth'
import { chooseAppAiClient, createSupabaseAiExtractClient, createUnavailableAiExtractClient, isAiReadingAvailable } from './supabaseAiExtractClient'

const voiceRequest = { kind: 'voice' as const, transcript: 'Lentil soup and bread', timeZone: 'Asia/Baku', locale: 'en' as const }

const caller = (reply: EdgeFunctionReply) => {
  const calls: { name: string; body: Record<string, unknown>; signal?: AbortSignal }[] = []
  const call: EdgeFunctionCaller = async (name, body, signal) => {
    calls.push({ name, body, signal })
    return reply
  }
  return { call, calls }
}

const answered = (httpStatus: number, body: unknown): EdgeFunctionReply => ({ status: 'answered', httpStatus, body })

const signal = () => new AbortController().signal

describe('Supabase AI client', () => {
  it('sends nothing at all without AI-logging consent', async () => {
    const { call, calls } = caller(answered(200, { status: 'ok' }))
    const client = createSupabaseAiExtractClient({ call, hasAiConsent: async () => false })
    expect(await client.quota('Asia/Baku')).toEqual({ status: 'unavailable', reason: 'consent_required' })
    expect(await client.extract(voiceRequest, signal())).toEqual({ status: 'unavailable', reason: 'consent_required' })
    expect(calls).toEqual([])
  })

  it('treats a consent lookup that fails as no consent', async () => {
    const { call, calls } = caller(answered(200, { status: 'ok' }))
    const client = createSupabaseAiExtractClient({ call, hasAiConsent: async () => Promise.reject(new Error('locked')) })
    expect(await client.quota('Asia/Baku')).toEqual({ status: 'unavailable', reason: 'consent_required' })
    expect(calls).toEqual([])
  })

  it('asks `quota` with only the time zone and maps its answer', async () => {
    const { call, calls } = caller(answered(200, { status: 'ok', plan: 'free', limitKind: 'free_daily', canRead: false, remaining: 0 }))
    const client = createSupabaseAiExtractClient({ call, hasAiConsent: async () => true })
    expect(await client.quota('Asia/Baku')).toEqual({ status: 'ok', quota: { plan: 'free', limitKind: 'free_daily', canRead: false } })
    expect(calls).toEqual([{ name: 'quota', body: { timeZone: 'Asia/Baku' }, signal: undefined }])
  })

  it('maps no session, no network and an abort on `quota`', async () => {
    const quota = async (reply: EdgeFunctionReply) =>
      createSupabaseAiExtractClient({ call: caller(reply).call, hasAiConsent: async () => true }).quota('Asia/Baku')
    expect(await quota({ status: 'signedOut' })).toEqual({ status: 'unavailable', reason: 'signed_out' })
    expect(await quota({ status: 'offline' })).toEqual({ status: 'offline' })
    expect(await quota({ status: 'aborted' })).toEqual({ status: 'error' })
    expect(await quota(answered(401, { status: 'unauthorized' }))).toEqual({ status: 'unavailable', reason: 'signed_out' })
  })

  it('sends the wire body to `ai-extract` with the abort signal', async () => {
    const { call, calls } = caller(answered(200, { status: 'ok', counted: true, result: { kind: 'voice', imageKind: 'meal', items: [] } }))
    const client = createSupabaseAiExtractClient({ call, hasAiConsent: async () => true })
    const abort = signal()
    expect(await client.extract(voiceRequest, abort)).toEqual({ status: 'ok', counted: true, result: { kind: 'voice', imageKind: 'meal', items: [] } })
    expect(calls).toEqual([
      { name: 'ai-extract', body: { kind: 'voice', timeZone: 'Asia/Baku', locale: 'en', transcript: 'Lentil soup and bread' }, signal: abort },
    ])
  })

  it('maps the server refusals and transport failures of `ai-extract`', async () => {
    const extract = async (reply: EdgeFunctionReply) =>
      createSupabaseAiExtractClient({ call: caller(reply).call, hasAiConsent: async () => true }).extract(voiceRequest, signal())
    // The server's own consent check (its copy of the consent) stays in force.
    expect(await extract(answered(403, { status: 'consent_required' }))).toEqual({ status: 'unavailable', reason: 'consent_required' })
    expect(await extract(answered(503, { status: 'ai_unavailable' }))).toEqual({ status: 'unavailable', reason: 'not_configured' })
    expect(await extract(answered(200, { status: 'limit_reached', limitKind: 'free_daily' }))).toEqual({ status: 'limit_reached', limitKind: 'free_daily' })
    expect(await extract({ status: 'signedOut' })).toEqual({ status: 'unavailable', reason: 'signed_out' })
    expect(await extract({ status: 'offline' })).toEqual({ status: 'connection_lost' })
    expect(await extract({ status: 'aborted' })).toEqual({ status: 'cancelled' })
  })

  it('does not send a read that was already cancelled', async () => {
    const { call, calls } = caller(answered(200, {}))
    const client = createSupabaseAiExtractClient({ call, hasAiConsent: async () => true })
    expect(await client.extract(voiceRequest, AbortSignal.abort())).toEqual({ status: 'cancelled' })
    expect(calls).toEqual([])
  })
})

describe('choosing the AI client for a build', () => {
  it('uses the real client when a backend is configured', async () => {
    const { call, calls } = caller(answered(200, { status: 'ok', plan: 'plus', limitKind: 'fair_use', canRead: true }))
    const client = chooseAppAiClient({ backend: { callFunction: call }, isDevelopment: true, hasAiConsent: async () => true })
    expect(await client.quota('Asia/Tokyo')).toMatchObject({ status: 'ok', quota: { plan: 'plus' } })
    expect(calls).toHaveLength(1)
  })

  it('uses the fake in development builds without a backend', async () => {
    const client = chooseAppAiClient({ backend: null, isDevelopment: true, hasAiConsent: async () => false })
    expect(await client.quota('Asia/Baku')).toMatchObject({ status: 'ok' })
  })

  it('cannot read at all in release builds without a backend', async () => {
    const client = chooseAppAiClient({ backend: null, isDevelopment: false, hasAiConsent: async () => true })
    expect(await client.quota('Asia/Baku')).toEqual({ status: 'unavailable', reason: 'not_configured' })
    expect(await client.extract(voiceRequest, signal())).toEqual({ status: 'unavailable', reason: 'not_configured' })
    expect(await createUnavailableAiExtractClient().quota('Asia/Baku')).toEqual({ status: 'unavailable', reason: 'not_configured' })
  })
  it('AI reading is available with a backend or in a development build, never in a release build without one (MF-07)', () => {
    const backend = { callFunction: caller(answered(200, {})).call }
    expect(isAiReadingAvailable({ backend, isDevelopment: false })).toBe(true)
    expect(isAiReadingAvailable({ backend, isDevelopment: true })).toBe(true)
    expect(isAiReadingAvailable({ backend: null, isDevelopment: true })).toBe(true)
    expect(isAiReadingAvailable({ backend: null, isDevelopment: false })).toBe(false)
  })
})
