import { describe, expect, it, vi } from 'vitest'
import { createEdgeFunctionCaller } from './edgeFunctionCaller'
import { createBackendClient } from './createBackendClient'
import { withRequestTimeout } from './requestTimeout'
import { createRequestDoor, RequestCutOffError } from './requestDoor'

const rpcUrl = 'https://region.example.com/rest/v1/rpc/sync_push'
const answers = () => vi.fn<typeof fetch>(async () => new Response('{}'))

describe('createRequestDoor', () => {
  it('lets every request through while open, and again after it was closed', async () => {
    const network = answers()
    const door = createRequestDoor()
    const guarded = door.guard(network)
    await guarded(rpcUrl)
    door.close()
    expect((await guarded(rpcUrl)).status).toBe(401)
    door.open()
    await guarded(rpcUrl)
    expect(network).toHaveBeenCalledTimes(2)
  })

  it('closed: only Auth and the deletion status leave the phone', async () => {
    const network = answers()
    const door = createRequestDoor()
    const guarded = door.guard(network)
    door.close()
    await guarded('https://region.example.com/auth/v1/token?grant_type=refresh_token')
    await guarded('https://region.example.com/functions/v1/account-deletion-status')
    for (const path of ['/functions/v1/export-data', '/functions/v1/delete-account', '/functions/v1/account-deletion-status-x', '/rest/v1/rpc/x?next=/auth/v1/']) {
      expect((await guarded(`https://region.example.com${path}`)).status).toBe(401)
    }
    expect(network).toHaveBeenCalledTimes(2)
  })

  it('closing aborts what is in flight, even when the network never answers', async () => {
    const signals: AbortSignal[] = []
    const network: typeof fetch = (_input, init) => {
      if (init?.signal) signals.push(init.signal)
      return new Promise(() => undefined)
    }
    const door = createRequestDoor()
    const guarded = door.guard(network)
    const held = guarded(rpcUrl)
    door.close()
    await expect(held).rejects.toBeInstanceOf(RequestCutOffError)
    expect(signals.map((signal) => signal.aborted)).toEqual([true])
  })

  it("the caller's own signal still aborts", async () => {
    const network: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError'))))
    const controller = new AbortController()
    const held = createRequestDoor().guard(network)(rpcUrl, { signal: controller.signal })
    controller.abort()
    await expect(held).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('a call cut off half way reads as offline, a new one as refused', async () => {
    const door = createRequestDoor()
    const network = vi.fn<typeof fetch>(() => new Promise(() => undefined))
    const call = createEdgeFunctionCaller({ url: 'https://region.example.com', publishableKey: 'key', accessToken: async () => 'token', fetch: door.guard(network) })
    const held = call('ai-extract', {})
    await vi.waitFor(() => expect(network).toHaveBeenCalledTimes(1))
    door.close()
    expect(await held).toEqual({ status: 'offline' })
    expect(await call('ai-extract', {})).toMatchObject({ status: 'answered', httpStatus: 401 })
  })

  it('supabase-js passes the refusal on as 401: no sign-out, no refresh, nothing sent', async () => {
    const session = { access_token: 'token', refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'user-a' } }
    const storage = { getItem: async () => JSON.stringify(session), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) }
    const door = createRequestDoor()
    const network = answers()
    const client = createBackendClient({ url: 'https://region.example.com', publishableKey: 'key', storage, autoRefreshToken: false, fetch: door.guard(network) })
    door.close()
    expect(await client.rpc('sync_push')).toMatchObject({ status: 401, error: { code: 'account_mismatch' } })
    expect(network).not.toHaveBeenCalled()
    expect(storage.removeItem).not.toHaveBeenCalled()
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  // Headers have arrived, the body has not: a slow connection while AI reading answers.
  const headersThenNothing = (): typeof fetch => async (_input, init) =>
    new Response(
      new ReadableStream({
        start: (body) => init?.signal?.addEventListener('abort', () => body.error(new DOMException('stopped', 'AbortError'))),
      }),
    )
  const outcomeOf = (reading: Promise<unknown>) => Promise.race([reading, new Promise((resolve) => setTimeout(() => resolve('still waiting'), 200))])

  const watchedSignal = () => {
    const { signal } = new AbortController()
    const added = vi.spyOn(signal, 'addEventListener')
    const removed = vi.spyOn(signal, 'removeEventListener')
    return { signal, listening: () => added.mock.calls.length - removed.mock.calls.length }
  }

  it.each([
    ['a body nobody reads', async () => new Response('{"ok":true}'), 200],
    ['no body', async () => new Response(null, { status: 204 }), 204],
  ])('%s: nothing stays registered', async (_name, baseFetch, status) => {
    const door = createRequestDoor()
    const { signal, listening } = watchedSignal()
    let inner: AbortSignal | null | undefined
    const response = await door.guard(async (_input, init) => {
      inner = init?.signal
      return baseFetch()
    })(rpcUrl, { signal })
    expect(response.status).toBe(status)
    expect(listening()).toBe(0)
    door.close()
    expect(inner?.aborted).toBe(false)
  })

  it('a body that fails half way rejects, and nothing stays registered', async () => {
    const { signal, listening } = watchedSignal()
    const broken = async () => new Response(new ReadableStream({ start: (body) => body.error(new TypeError('connection lost')) }))
    await expect(createRequestDoor().guard(broken)(rpcUrl, { signal })).rejects.toThrow('connection lost')
    expect(listening()).toBe(0)
  })

  it('keeps status, headers and text, and a clone reads on its own', async () => {
    const guarded = createRequestDoor().guard(async () => new Response('{"name":"Ayşe 健康"}', { status: 409, statusText: 'Conflict', headers: { 'content-range': '0-1/2' } }))
    const response = await guarded(rpcUrl)
    const copy = response.clone()
    expect(response).toMatchObject({ status: 409, statusText: 'Conflict', ok: false })
    expect(response.headers.get('content-range')).toBe('0-1/2')
    expect(await response.json()).toEqual({ name: 'Ayşe 健康' })
    expect(await copy.text()).toBe('{"name":"Ayşe 健康"}')
  })

  // As on a phone: a native response with only its own reading methods, which never hears of the abort.
  it.each(['cancel', 'close'] as const)('%s ends a read that ignores the abort', async (way) => {
    const door = createRequestDoor()
    const controller = new AbortController()
    const native = { status: 200, statusText: '', headers: new Headers(), text: () => new Promise<string>(() => undefined) } as Response
    const reading = door.guard(async () => native)(rpcUrl, { signal: controller.signal })
    const outcome = expect(reading).rejects.toMatchObject({ name: way === 'cancel' ? 'AbortError' : 'RequestCutOffError' })
    await new Promise((resolve) => setTimeout(resolve, 5))
    if (way === 'cancel') controller.abort()
    else door.close()
    await outcome
  })

  it('the time limit of the backend client covers the body too', async () => {
    const limited = withRequestTimeout(createRequestDoor().guard(headersThenNothing()), { timeoutMs: 20 })
    expect(await outcomeOf(limited(rpcUrl).catch((error: Error) => error.name))).toBe('AbortError')
  })

  it('Cancel still works while the body is on its way', async () => {
    const controller = new AbortController()
    const call = createEdgeFunctionCaller({ url: 'https://region.example.com', publishableKey: 'key', accessToken: async () => 'token', fetch: createRequestDoor().guard(headersThenNothing()) })
    const reading = call('ai-extract', {}, controller.signal)
    await new Promise((resolve) => setTimeout(resolve, 20))
    controller.abort()
    expect(await outcomeOf(reading)).toEqual({ status: 'aborted' })
  })

  it('closing also cuts an answer whose body is still on its way', async () => {
    const door = createRequestDoor()
    const call = createEdgeFunctionCaller({ url: 'https://region.example.com', publishableKey: 'key', accessToken: async () => 'token', fetch: door.guard(headersThenNothing()) })
    const reading = call('ai-extract', {})
    await new Promise((resolve) => setTimeout(resolve, 20))
    door.close()
    expect(await outcomeOf(reading)).not.toBe('still waiting')
  })
})
