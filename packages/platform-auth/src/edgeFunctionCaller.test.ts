import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { createEdgeFunctionCaller, createKeyOnlyEdgeFunctionCaller, sessionAccessToken } from './edgeFunctionCaller'

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const options = (fetchImpl: typeof fetch, token: string | null = 'access-token') => ({
  url: 'http://127.0.0.1:55421/',
  publishableKey: 'sb_publishable_test-key',
  accessToken: async () => token,
  fetch: fetchImpl,
})

describe('createKeyOnlyEdgeFunctionCaller (RF-98)', () => {
  it('sends the publishable key in apikey only, never as a Bearer token, and needs no session', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { status: 'not_found' }))
    const call = createKeyOnlyEdgeFunctionCaller({ url: 'http://127.0.0.1:55421', publishableKey: 'sb_publishable_test-key', fetch: fetchImpl as unknown as typeof fetch })
    expect(await call('account-deletion-status', { receipt: 'r' })).toEqual({ status: 'answered', httpStatus: 200, body: { status: 'not_found' } })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://127.0.0.1:55421/functions/v1/account-deletion-status')
    expect(init.headers).toEqual({ apikey: 'sb_publishable_test-key', 'content-type': 'application/json' })
  })

  it('rejects a bad function name and keeps offline and aborted apart', async () => {
    const offline = createKeyOnlyEdgeFunctionCaller({ url: 'http://x', publishableKey: 'k', fetch: (async () => Promise.reject(new TypeError('Network request failed'))) as unknown as typeof fetch })
    await expect(offline('Bad Name', {})).rejects.toThrow('Invalid edge function name')
    expect(await offline('account-deletion-status', {})).toEqual({ status: 'offline' })
    const controller = new AbortController()
    controller.abort()
    expect(await offline('account-deletion-status', {}, controller.signal)).toEqual({ status: 'aborted' })
  })
})

describe('createEdgeFunctionCaller', () => {
  it('posts JSON with the session token and the publishable key, and returns status and body', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { status: 'ok' }))
    const call = createEdgeFunctionCaller(options(fetchImpl as unknown as typeof fetch))
    expect(await call('quota', { timeZone: 'Asia/Baku' })).toEqual({ status: 'answered', httpStatus: 200, body: { status: 'ok' } })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://127.0.0.1:55421/functions/v1/quota')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ apikey: 'sb_publishable_test-key', authorization: 'Bearer access-token', 'content-type': 'application/json' })
    expect(init.body).toBe('{"timeZone":"Asia/Baku"}')
  })

  it('sends nothing without a session', async () => {
    const fetchImpl = vi.fn()
    const call = createEdgeFunctionCaller(options(fetchImpl as unknown as typeof fetch, null))
    expect(await call('quota', {})).toEqual({ status: 'signedOut' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('keeps error statuses and non-JSON bodies as answers', async () => {
    const call = createEdgeFunctionCaller(options((async () => new Response('gateway', { status: 502 })) as unknown as typeof fetch))
    expect(await call('ai-extract', {})).toEqual({ status: 'answered', httpStatus: 502, body: null })
  })

  it('tells a network failure from an abort', async () => {
    const offline = createEdgeFunctionCaller(options((async () => Promise.reject(new TypeError('Network request failed'))) as unknown as typeof fetch))
    expect(await offline('quota', {})).toEqual({ status: 'offline' })

    const controller = new AbortController()
    const hanging = createEdgeFunctionCaller(
      options(((_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          if (init.signal?.aborted) reject(new DOMException('aborted', 'AbortError'))
          init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
        })) as unknown as typeof fetch),
    )
    const pending = hanging('ai-extract', {}, controller.signal)
    controller.abort()
    expect(await pending).toEqual({ status: 'aborted' })

    const fetchImpl = vi.fn()
    const already = createEdgeFunctionCaller(options(fetchImpl as unknown as typeof fetch))
    expect(await already('quota', {}, AbortSignal.abort())).toEqual({ status: 'aborted' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('refuses a function name that is not a plain slug', async () => {
    const call = createEdgeFunctionCaller(options(vi.fn() as unknown as typeof fetch))
    await expect(call('../rest/v1/rpc/x', {})).rejects.toThrow('Invalid edge function name')
  })

  it('reads the access token from the real Supabase auth client', async () => {
    const client = createClient('http://127.0.0.1:1', 'placeholder-anon-key', { auth: { persistSession: false } })
    expect(await sessionAccessToken(client.auth)()).toBeNull()
  })
})
