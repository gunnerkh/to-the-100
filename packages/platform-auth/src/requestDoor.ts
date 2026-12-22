/**
 * The last step before the network (RF-126, architecture 5.3.3, "the cut-off"): while it is closed no request leaves
 * the phone and a new one is answered 401 here; closing it aborts the ones in flight, until their whole body has
 * arrived. The server may have handled those.
 * Two kinds pass a closed door: Supabase Auth (the sign-in that closed it) and `account-deletion-status`, which carries
 * a receipt and no session.
 */
export type RequestDoor = {
  close: () => void
  open: () => void
  /**
   * Wraps the `fetch` given to a backend client or an edge function caller. Every caller shares one door. Resolves once
   * the whole body has arrived, and only for text answers.
   */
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

const abortError = (): Error => Object.assign(new Error('The request was aborted'), { name: 'AbortError' })

// The answer with its body already here, so a request is over when `guard` resolves: Cancel, a time limit and the door
// reach the body too, and nothing stays registered for a body nobody reads. The response itself is not wrapped: Expo's
// is a native object that reads its body natively, and React Native's own has no stream. Every guarded answer is JSON
// text, so nothing is streamed or binary. An empty text becomes null, which 204 needs.
const withWholeBody = async (response: Response): Promise<Response> => {
  const text = await response.text()
  return new Response(text === '' ? null : text, { status: response.status, statusText: response.statusText, headers: response.headers })
}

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
      const outer = init?.signal ?? undefined
      if (outer?.aborted) throw abortError()
      const controller = new AbortController()
      let cut: () => void = () => undefined
      let followOuter: () => void = () => undefined
      // Rejects by itself, so nothing depends on how soon the platform's fetch notices the abort.
      const stopped = new Promise<never>((_resolve, reject) => {
        const stopWith = (error: Error) => {
          controller.abort()
          reject(error)
        }
        cut = () => stopWith(new RequestCutOffError())
        followOuter = () => stopWith(abortError())
      })
      cutsInFlight.add(cut)
      outer?.addEventListener('abort', followOuter)
      try {
        return await Promise.race([baseFetch(input, { ...init, signal: controller.signal }).then(withWholeBody), stopped])
      } finally {
        cutsInFlight.delete(cut)
        outer?.removeEventListener('abort', followOuter)
      }
    },
  }
}
