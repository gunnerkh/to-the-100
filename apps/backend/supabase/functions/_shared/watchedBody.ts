/**
 * Test helper (RF-65): a POST whose body is an endless stream of bytes that are not JSON and that records whether
 * anything ever pulled from it. A handler that answers before reading the body leaves `pulled` false.
 *
 * The stream's high-water mark is 0, so it is not pulled until someone reads it. No Content-Length is sent, so a
 * size check on the header cannot answer for the handler: only reading the stream would.
 */
export const watchedRequest = (url: string, headers: Record<string, string>) => {
  const state = { pulled: false }
  const chunk = new TextEncoder().encode('x'.repeat(64 * 1024))
  const body = new ReadableStream<Uint8Array>(
    {
      pull: (controller) => {
        state.pulled = true
        controller.enqueue(chunk)
      },
    },
    { highWaterMark: 0 },
  )
  const request = new Request(url, { method: 'POST', headers, body })
  return { request, wasRead: () => state.pulled }
}
