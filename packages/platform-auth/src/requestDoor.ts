/**
 * The last step before the network (RF-126, architecture 5.3.3, "the cut-off"): while it is closed no request leaves
 * the phone and a new one is answered 401 here; closing it aborts the ones in flight, which the server may have handled.
 * Two kinds pass a closed door: Supabase Auth (the sign-in that closed it) and `account-deletion-status`, which carries
 * a receipt and no session.
 */
export type RequestDoor = {
  close: () => void
  open: () => void
  /** Wraps the `fetch` given to a backend client or an edge function caller. Every caller shares one door. */
  guard: (baseFetch: typeof fetch) => typeof fetch
}

/** A request the closing door aborted. Not an `AbortError`: nobody pressed Cancel, so it reads as a lost connection. */
export class RequestCutOffError extends Error {
  constructor() {
    super('The request was cut off')
    this.name = 'RequestCutOffError'
  }
}

// The answer `boundRpc` gives for another account too: sync doesn't try it again, and nothing signs out or refreshes on it.
const refusal = (): Response =>
  new Response(JSON.stringify({ code: 'account_mismatch', message: '' }), { status: 401, headers: { 'content-type': 'application/json' } })

const passesClosedDoor = (input: Parameters<typeof fetch>[0]): boolean => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  try {
    const { pathname } = new URL(raw)
    return pathname.startsWith('/auth/v1/') || pathname === '/functions/v1/account-deletion-status'
  } catch {
    return false
  }
}

export const createRequestDoor = (): RequestDoor => {
  let isClosed = false
  const cutsInFlight = new Set<() => void>()

  return {
    close: () => {
      isClosed = true
      cutsInFlight.forEach((cut) => cut())
    },
    open: () => {
      isClosed = false
    },
    guard: (baseFetch) => async (input, init) => {
      if (passesClosedDoor(input)) return baseFetch(input, init)
      if (isClosed) return refusal()
      const controller = new AbortController()
      const outer = init?.signal ?? undefined
      const followOuter = () => controller.abort()
      if (outer?.aborted) controller.abort()
      else outer?.addEventListener('abort', followOuter)
      let cut = followOuter
      const wasCut = new Promise<never>((_resolve, reject) => {
        cut = () => {
          controller.abort()
          reject(new RequestCutOffError())
        }
      })
      cutsInFlight.add(cut)
      try {
        return await Promise.race([baseFetch(input, { ...init, signal: controller.signal }), wasCut])
      } finally {
        cutsInFlight.delete(cut)
        outer?.removeEventListener('abort', followOuter)
      }
    },
  }
}
