/** How long a backend request may take before it is aborted, unless the caller sets another limit. */
export const defaultRequestTimeoutMs = 30_000

export type RequestTimeoutOptions = {
  timeoutMs: number
  /**
   * Called when a request is aborted by the limit (not by the caller's own signal). Gets the method and the URL
   * path only: no query string, headers or body, so no token or user value reaches a log.
   */
  onTimeout?: (request: { method: string; path: string }) => void
}

const requestPath = (input: Parameters<typeof fetch>[0]): string => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  try {
    return new URL(raw).pathname
  } catch {
    return '(unparsed)'
  }
}

/**
 * Wraps `fetch` so a request with no answer is aborted after `timeoutMs` instead of waiting for the platform's own
 * limit (minutes in Node's undici, none in some React Native builds). The limit runs until the response headers
 * arrive; behind the request door (`requestDoor.ts`) until the whole body has. PostgREST and Auth send their JSON at once, so a stall happens before the headers. The caller's own
 * signal still works. The aborted request rejects like a dropped connection: supabase-js turns that into an error
 * result, which sync retries and sign-in reports as failed.
 */
export const withRequestTimeout = (baseFetch: typeof fetch, { timeoutMs, onTimeout }: RequestTimeoutOptions): typeof fetch =>
  async (input, init) => {
    const controller = new AbortController()
    const outer = init?.signal ?? undefined
    const followOuter = () => controller.abort()
    if (outer?.aborted) controller.abort()
    else outer?.addEventListener('abort', followOuter)
    const timer = setTimeout(() => {
      onTimeout?.({ method: init?.method ?? 'GET', path: requestPath(input) })
      controller.abort()
    }, timeoutMs)
    try {
      return await baseFetch(input, { ...init, signal: controller.signal })
    } finally {
      clearTimeout(timer)
      outer?.removeEventListener('abort', followOuter)
    }
  }
