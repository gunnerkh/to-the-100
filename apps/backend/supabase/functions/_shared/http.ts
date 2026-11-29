/** JSON responses. Bodies never contain the photo, audio, transcript, OCR text or vendor text. */

export const json = (status: number, body: Record<string, unknown>): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

/** Events for logs and cost reports: enums, numbers and ids only, never content. */
export type LogEvent = Record<string, string | number | boolean | null>

export type Logger = (event: LogEvent) => void

export const consoleLogger: Logger = (event) => console.log(JSON.stringify(event))

/** Reads the body up to a size limit without trusting Content-Length. Null when it is too large. */
export const readBodyWithLimit = async (req: Request, maxBytes: number): Promise<string | null> => {
  const declared = Number(req.headers.get('content-length') ?? '0')
  if (declared > maxBytes) return null
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}
