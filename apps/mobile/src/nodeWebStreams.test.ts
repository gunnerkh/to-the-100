/**
 * @jest-environment node
 */
// RF-25 regression: under the jest-expo preset, undici read no response body that came after its headers (the
// preset's web-streams polyfill), so the integration tests' sign-ins hung on CI, and a finished body could fail on the
// preset's `performance` stub. With ./nodeWebStreams first, both work.
import './nodeWebStreams'
import { performance as nodePerformance } from 'node:perf_hooks'
import { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { Dispatcher, fetch as nodeFetch } from 'undici'

const body = JSON.stringify({ access_token: 'a'.repeat(900), user: { id: 'u1' } })

// RF-124: no real server. Opening a port fails in sandboxed runs (listen EPERM), and the test then hung until jest's
// 30 s timeout. This dispatcher answers undici's fetch the way its HTTP client does: headers first, then the body in two
// later chunks, as the local gateway sometimes sends GoTrue's answer. Like the client, an abort from fetch stops the
// body and ends in onError: under the preset's polyfill, fetch aborts here and the body is never read to the end.
class SplitBodyDispatcher extends Dispatcher {
  override dispatch(_options: Dispatcher.DispatchOptions, handler: Dispatcher.DispatchHandlers): boolean {
    let aborted = false
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (send: () => void) => timers.push(setTimeout(() => aborted || send(), 5))
    handler.onConnect?.((error) => {
      if (aborted) return
      aborted = true
      timers.forEach(clearTimeout)
      handler.onError?.(error ?? new Error('aborted'))
    })
    if (aborted) return true
    handler.onHeaders?.(200, [Buffer.from('content-type'), Buffer.from('application/json')], () => undefined, 'OK')
    later(() => {
      handler.onData?.(Buffer.from(body.slice(0, 500)))
      later(() => {
        handler.onData?.(Buffer.from(body.slice(500)))
        handler.onComplete?.(null)
      })
    })
    return true
  }
}

it("puts back Node's own ReadableStream and performance", () => {
  expect(globalThis.ReadableStream).toBe(NodeReadableStream)
  expect(globalThis.performance).toBe(nodePerformance)
})

it('reads a JSON body that arrives after its headers', async () => {
  const dispatcher = new SplitBodyDispatcher()
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await nodeFetch('http://127.0.0.1/auth/v1/verify', { method: 'POST', body: '{}', dispatcher })
    let timer: ReturnType<typeof setTimeout> | undefined
    const stalled = new Promise<'stalled'>((resolve) => {
      timer = setTimeout(() => resolve('stalled'), 2000)
    })
    const read = await Promise.race([response.json(), stalled]).finally(() => clearTimeout(timer))
    expect(read).toEqual(JSON.parse(body))
  }
})
