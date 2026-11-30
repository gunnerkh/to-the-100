/**
 * Calls an edge function of the regional backend (`<url>/functions/v1/<name>`) as the signed-in
 * user: the session's access token goes in `Authorization`, so the function takes the user id from
 * the token and never from the body. No token means no request at all.
 *
 * Plain codes only: bodies, tokens and server messages are never logged here.
 */

export type EdgeFunctionReply =
  /** The function answered (any HTTP status). `body` is the parsed JSON, or `null` when it was not JSON. */
  | { status: 'answered'; httpStatus: number; body: unknown }
  /** No session on this phone; nothing was sent. */
  | { status: 'signedOut' }
  /** The request did not reach the function or the answer did not arrive (no network, connection dropped). */
  | { status: 'offline' }
  /** Aborted through the signal (Cancel, or the screen's own time-out). */
  | { status: 'aborted' }

export type EdgeFunctionCaller = (name: string, body: Record<string, unknown>, signal?: AbortSignal) => Promise<EdgeFunctionReply>

export type EdgeFunctionCallerOptions = {
  /** The project URL of the user's region (architecture 8). */
  url: string
  anonKey: string
  /** The current access token, refreshed if needed; `null` when signed out. */
  accessToken: () => Promise<string | null>
  fetch?: typeof fetch
}

const functionNamePattern = /^[a-z][a-z0-9-]{0,62}$/

const isAbort = (error: unknown, signal: AbortSignal | undefined): boolean =>
  signal?.aborted === true || (error instanceof Error && error.name === 'AbortError')

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export const createEdgeFunctionCaller = ({ url, anonKey, accessToken, fetch: fetchImpl = fetch }: EdgeFunctionCallerOptions): EdgeFunctionCaller => {
  const base = url.replace(/\/+$/, '')

  return async (name, body, signal) => {
    if (!functionNamePattern.test(name)) throw new Error('Invalid edge function name')
    if (signal?.aborted) return { status: 'aborted' }
    const token = await accessToken().catch(() => null)
    if (!token) return { status: 'signedOut' }
    if (signal?.aborted) return { status: 'aborted' }
    try {
      const response = await fetchImpl(`${base}/functions/v1/${name}`, {
        method: 'POST',
        headers: { apikey: anonKey, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        ...(signal ? { signal } : {}),
      })
      const parsed = await readJson(response)
      if (signal?.aborted) return { status: 'aborted' }
      return { status: 'answered', httpStatus: response.status, body: parsed }
    } catch (error) {
      return isAbort(error, signal) ? { status: 'aborted' } : { status: 'offline' }
    }
  }
}

/** The access token of the stored session (supabase-js refreshes an expired one first). */
export const sessionAccessToken =
  (auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null } }> }) =>
  async (): Promise<string | null> =>
    (await auth.getSession()).data.session?.access_token ?? null
