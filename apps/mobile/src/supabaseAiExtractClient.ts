import type { EdgeFunctionCaller } from '@tothe100/platform-auth'
import {
  parseExtractResponse,
  parseQuotaResponse,
  toExtractBody,
  type AiExtractClient,
  type AiExtractResponse,
  type QuotaResult,
} from './aiExtractClient'
import { createFakeAiExtractClient } from './fakeAiExtractClient'

// The real `AiExtractClient`: the `quota` and `ai-extract` edge functions of the user's regional backend, called
// with the signed-in session (platform-auth createEdgeFunctionCaller). The server verifies the token, checks
// consent and counts reads; the phone only maps answers to what the screen does (aiExtractClient.ts).
//
// Consent first (compliance 3.3): without the latest local AI-logging decision being a grant, nothing is sent,
// not even the quota call. The server checks again and answers 403 `consent_required`, which maps to the same
// "unavailable" state, so a phone whose local record is out of date cannot read either.

export type SupabaseAiExtractClientOptions = {
  call: EdgeFunctionCaller
  // The latest local AI-logging consent is a grant.
  hasAiConsent: () => Promise<boolean>
}

const consentRequired = { status: 'unavailable', reason: 'consent_required' } as const

const signedOut = { status: 'unavailable', reason: 'signed_out' } as const

const consentGiven = async (hasAiConsent: () => Promise<boolean>): Promise<boolean> => {
  try {
    return await hasAiConsent()
  } catch {
    // A storage error is never taken as consent.
    return false
  }
}

export const createSupabaseAiExtractClient = ({ call, hasAiConsent }: SupabaseAiExtractClientOptions): AiExtractClient => ({
  quota: async (timeZone): Promise<QuotaResult> => {
    if (!(await consentGiven(hasAiConsent))) return consentRequired
    const reply = await call('quota', { timeZone })
    switch (reply.status) {
      case 'answered':
        return parseQuotaResponse(reply.httpStatus, reply.body)
      case 'signedOut':
        return signedOut
      case 'offline':
        return { status: 'offline' }
      case 'aborted':
        return { status: 'error' }
    }
  },

  extract: async (request, signal): Promise<AiExtractResponse> => {
    if (!(await consentGiven(hasAiConsent))) return consentRequired
    if (signal.aborted) return { status: 'cancelled' }
    const reply = await call('ai-extract', toExtractBody(request), signal)
    switch (reply.status) {
      case 'answered':
        return parseExtractResponse(reply.httpStatus, reply.body)
      case 'signedOut':
        return signedOut
      // Sent but no answer: the server finishes the read as not counted when the connection drops.
      case 'offline':
        return { status: 'connection_lost' }
      case 'aborted':
        return { status: 'cancelled' }
    }
  },
})

// For builds that must not read at all (a release build with no backend configured): every call is refused
// before anything leaves the phone.
export const createUnavailableAiExtractClient = (): AiExtractClient => ({
  quota: async () => ({ status: 'unavailable', reason: 'not_configured' }),
  extract: async () => ({ status: 'unavailable', reason: 'not_configured' }),
})

// Whether this build can read with AI at all (MF-07, Hirao): a backend is configured, or a development build uses the
// fake client. False only for a build with no backend that is not a development build (the take-home release APK): there
// nothing is read, so no AI consent is asked or recorded, and Me shows no AI reading row.
export const isAiReadingAvailable = ({ backend, isDevelopment }: { backend: unknown; isDevelopment: boolean }): boolean =>
  backend !== null || isDevelopment

// Which AI client this build uses, by the same rule as sync: no backend configured means nothing is sent anywhere.
// Development builds without a backend get the fake (fixed results, the server's counting rules); release builds
// without one can't read at all. With a backend, the real client calls `quota` and `ai-extract` with the session,
// and only when the latest local AI-logging consent is a grant.
export const chooseAppAiClient = ({
  backend,
  isDevelopment,
  hasAiConsent,
}: {
  backend: { callFunction: EdgeFunctionCaller } | null
  isDevelopment: boolean
  hasAiConsent: () => Promise<boolean>
}): AiExtractClient => {
  if (backend) return createSupabaseAiExtractClient({ call: backend.callFunction, hasAiConsent })
  return isAiReadingAvailable({ backend, isDevelopment }) ? createFakeAiExtractClient() : createUnavailableAiExtractClient()
}
