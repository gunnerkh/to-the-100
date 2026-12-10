import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withRequestTimeout } from './requestTimeout'

const abortError = () => new DOMException('The operation was aborted.', 'AbortError')

// A fetch that never answers on its own: like the real one, it rejects when its signal aborts (or already has).
const stalledFetch = vi.fn((_input: Parameters<typeof fetch>[0], init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    if (init?.signal?.aborted) reject(abortError())
    init?.signal?.addEventListener('abort', () => reject(abortError()))
  }),
)

describe('withRequestTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    stalledFetch.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('aborts a request with no answer after the limit and reports the method and path only', async () => {
    const onTimeout = vi.fn()
    const timed = withRequestTimeout(stalledFetch, { timeoutMs: 1000, onTimeout })

    const request = timed('http://127.0.0.1:54321/rest/v1/rpc/sync_pull?token=secret', { method: 'POST', body: '{"p_table":"checkins"}' })
    const settled = expect(request).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(999)
    expect(onTimeout).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await settled
    expect(onTimeout).toHaveBeenCalledWith({ method: 'POST', path: '/rest/v1/rpc/sync_pull' })
  })

  it('returns the answer and clears the limit when the backend answers in time', async () => {
    const onTimeout = vi.fn()
    const answer = new Response('{}', { status: 200 })
    const timed = withRequestTimeout(async () => answer, { timeoutMs: 1000, onTimeout })

    expect(await timed('http://127.0.0.1:54321/auth/v1/verify', { method: 'POST' })).toBe(answer)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(5000)
    expect(onTimeout).not.toHaveBeenCalled()
  })

  it("still follows the caller's own signal, without counting it as a time-out", async () => {
    const onTimeout = vi.fn()
    const timed = withRequestTimeout(stalledFetch, { timeoutMs: 1000, onTimeout })
    const caller = new AbortController()

    const request = timed('http://127.0.0.1:54321/rest/v1/checkins', { signal: caller.signal })
    caller.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    expect(vi.getTimerCount()).toBe(0)
    expect(onTimeout).not.toHaveBeenCalled()
  })

  it('passes an already aborted signal on, so the request is not sent', async () => {
    const timed = withRequestTimeout(stalledFetch, { timeoutMs: 1000 })
    const caller = new AbortController()
    caller.abort()

    await expect(timed('http://127.0.0.1:54321/rest/v1/checkins', { signal: caller.signal })).rejects.toMatchObject({ name: 'AbortError' })
    expect(stalledFetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
  })
})
