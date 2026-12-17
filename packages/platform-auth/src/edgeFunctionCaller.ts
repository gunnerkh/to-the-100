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
  /** The project's publishable key (`sb_publishable_...`), sent in `apikey`. */
  publishableKey: string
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

const post = async (
  fetchImpl: typeof fetch,
  target: string,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  signal: AbortSignal | undefined,
): Promise<EdgeFunctionReply> => {
  try {
    const response = await fetchImpl(target, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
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

const functionUrl = (url: string, name: string): string => {
  if (!functionNamePattern.test(name)) throw new Error('Invalid edge function name')
  return `${url.replace(/\/+$/, '')}/functions/v1/${name}`
}

export const createEdgeFunctionCaller = ({ url, publishableKey, accessToken, fetch: fetchImpl = fetch }: EdgeFunctionCallerOptions): EdgeFunctionCaller =>
  async (name, body, signal) => {
    const target = functionUrl(url, name)
    if (signal?.aborted) return { status: 'aborted' }
    const token = await accessToken().catch(() => null)
    if (!token) return { status: 'signedOut' }
    if (signal?.aborted) return { status: 'aborted' }
    return post(fetchImpl, target, { apikey: publishableKey, authorization: `Bearer ${token}` }, body, signal)
  }

export type KeyOnlyEdgeFunctionCallerOptions = Omit<EdgeFunctionCallerOptions, 'accessToken'>

/**
 * Calls an edge function with no session: the publishable key in `apikey` and no Authorization header (only
 * `account-deletion-status`, which has verify_jwt = false; architecture 5.4.2 section 3). A publishable key is not a
 * JWT, and the gateway rejects it as a Bearer token (RF-98). Never answers `signedOut`.
 */
export const createKeyOnlyEdgeFunctionCaller = ({ url, publishableKey, fetch: fetchImpl = fetch }: KeyOnlyEdgeFunctionCallerOptions): EdgeFunctionCaller =>
  async (name, body, signal) => {
    const target = functionUrl(url, name)
    if (signal?.aborted) return { status: 'aborted' }
    return post(fetchImpl, target, { apikey: publishableKey }, body, signal)
  }

/** The access token of the stored session (supabase-js refreshes an expired one first). */
export const sessionAccessToken =
  (auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null } }> }) =>
  async (): Promise<string | null> =>
    (await auth.getSession()).data.session?.access_token ?? null
