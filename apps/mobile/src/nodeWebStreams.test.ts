/**
 * @jest-environment node
 */
// RF-25 regression: under the jest-expo preset, undici read no response body that came after its headers (the
// preset's web-streams polyfill), so the integration tests' sign-ins hung on CI, and a finished body could fail on the
// preset's `performance` stub. With ./nodeWebStreams first, both work.
import './nodeWebStreams'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { performance as nodePerformance } from 'node:perf_hooks'
import { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { fetch as nodeFetch } from 'undici'

const body = JSON.stringify({ access_token: 'a'.repeat(900), user: { id: 'u1' } })

// Headers first, the body in two later writes, as the local gateway sometimes sends GoTrue's answer.
const startSplitServer = async (): Promise<Server> => {
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json')
    response.flushHeaders()
    setTimeout(() => {
      response.write(body.slice(0, 500))
      setTimeout(() => response.end(body.slice(500)), 5)
    }, 5)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return server
}

it("puts back Node's own ReadableStream and performance", () => {
  expect(globalThis.ReadableStream).toBe(NodeReadableStream)
  expect(globalThis.performance).toBe(nodePerformance)
})

it('reads a JSON body that arrives after its headers', async () => {
  const server = await startSplitServer()
  const { port } = server.address() as AddressInfo
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await nodeFetch(`http://127.0.0.1:${port}/auth/v1/verify`, { method: 'POST', body: '{}' })
      let timer: ReturnType<typeof setTimeout> | undefined
      const stalled = new Promise<'stalled'>((resolve) => {
        timer = setTimeout(() => resolve('stalled'), 2000)
      })
      const read = await Promise.race([response.json(), stalled]).finally(() => clearTimeout(timer))
      expect(read).toEqual(JSON.parse(body))
    }
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})
