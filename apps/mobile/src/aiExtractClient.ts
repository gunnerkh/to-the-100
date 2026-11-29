import {
  imageKinds,
  isOneOf,
  type AppLocale,
  type ImageKind,
  type ImageMimeType,
  type PresentedItem,
} from '@tothe100/core-ai-extraction'

// The phone's side of the `ai-extract` and `quota` edge functions (apps/backend README, "Edge functions";
// snap-confirm 2, 6 and 7). Screens talk only to `AiExtractClient`, so the transport (Supabase session, fetch) can
// come later without touching them. Until then the app uses the fake in fakeAiExtractClient.ts.
//
// Only the photo or the transcript is ever sent: no Health data, no answers, no ids (compliance 3.4).

export type AiPlan = 'free' | 'plus' | 'family'

// Free: 3 a day and 6 in 24 hours. Paid: the fair-use cap of 30 a day (founder decision 36).
export type AiLimitKind = 'free_daily' | 'fair_use'

export type QuotaState = {
  plan: AiPlan
  limitKind: AiLimitKind
  canRead: boolean
}

export type QuotaResult = { status: 'ok'; quota: QuotaState } | { status: 'offline' } | { status: 'error' }

export type AiExtractInput =
  | { kind: 'meal_photo'; image: { mimeType: ImageMimeType; base64: string } }
  // Spoken on the phone and turned into text there (architecture 7.2); audio never leaves the phone in v1.
  | { kind: 'voice'; transcript: string }

export type AiExtractRequest = AiExtractInput & {
  // IANA name ("Asia/Baku"): the server counts the read on this local day.
  timeZone: string
  // Item names come back in the app language.
  locale: AppLocale
}

export type AiReadResult = { kind: 'meal_photo' | 'voice'; imageKind: ImageKind; items: PresentedItem[] }

export type AiCouldNotReadReason = 'vendor_error' | 'timeout' | 'invalid_response' | 'unavailable'

// What the screen acts on. Only `ok` counts toward the limits (snap-confirm 6).
export type AiExtractResponse =
  | { status: 'ok'; counted: boolean; result: AiReadResult }
  | { status: 'not_found' }
  | { status: 'could_not_read'; reason: AiCouldNotReadReason }
  | { status: 'limit_reached'; limitKind: AiLimitKind }
  // The phone lost the connection before the answer arrived.
  | { status: 'connection_lost' }
  // Aborted by the phone (Cancel or the 15-second time-out).
  | { status: 'cancelled' }

export type AiExtractClient = {
  // Called before the camera or the voice screen opens, so the limit sheet comes first (snap-confirm 2.1).
  quota: (timeZone: string) => Promise<QuotaResult>
  extract: (request: AiExtractRequest, signal: AbortSignal) => Promise<AiExtractResponse>
}

// ---- Wire format, for the transport (Gunduz) --------------------------------------------------------------

// The JSON body `ai-extract` accepts (no other keys, packages/core-ai-extraction parseExtractRequest).
export const toExtractBody = (request: AiExtractRequest): Record<string, unknown> => {
  const base = { kind: request.kind, timeZone: request.timeZone, locale: request.locale }
  return request.kind === 'meal_photo'
    ? { ...base, image: { mimeType: request.image.mimeType, data: request.image.base64 } }
    : { ...base, transcript: request.transcript }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const couldNotReadReasons: readonly AiCouldNotReadReason[] = ['vendor_error', 'timeout', 'invalid_response']

// Maps the function's HTTP status and JSON to what the screen does. Anything unexpected is "couldn't read",
// never a crash and never a count. The items were validated on the server; the phone trusts their shape.
export const parseExtractResponse = (httpStatus: number, body: unknown): AiExtractResponse => {
  if (httpStatus === 499) return { status: 'cancelled' }
  if (!isRecord(body)) return { status: 'could_not_read', reason: 'unavailable' }
  if (httpStatus !== 200) return { status: 'could_not_read', reason: 'unavailable' }
  switch (body.status) {
    case 'ok': {
      const result = body.result
      if (!isRecord(result) || !isOneOf(imageKinds, result.imageKind) || !Array.isArray(result.items)) {
        return { status: 'could_not_read', reason: 'invalid_response' }
      }
      if (result.kind !== 'meal_photo' && result.kind !== 'voice') return { status: 'could_not_read', reason: 'invalid_response' }
      return {
        status: 'ok',
        counted: body.counted === true,
        result: { kind: result.kind, imageKind: result.imageKind, items: result.items as PresentedItem[] },
      }
    }
    case 'not_found':
      return { status: 'not_found' }
    case 'could_not_read':
      return {
        status: 'could_not_read',
        reason: isOneOf(couldNotReadReasons, body.reason) ? body.reason : 'vendor_error',
      }
    case 'limit_reached':
      return { status: 'limit_reached', limitKind: 'free_daily' }
    case 'fair_use_limit':
      return { status: 'limit_reached', limitKind: 'fair_use' }
    default:
      return { status: 'could_not_read', reason: 'unavailable' }
  }
}

// `quota` answers {"status": "ok", "plan", "limitKind", "canRead", ...}.
export const parseQuotaResponse = (httpStatus: number, body: unknown): QuotaResult => {
  if (httpStatus !== 200 || !isRecord(body) || body.status !== 'ok') return { status: 'error' }
  const plan = body.plan === 'plus' || body.plan === 'family' ? body.plan : 'free'
  const limitKind: AiLimitKind = body.limitKind === 'fair_use' ? 'fair_use' : 'free_daily'
  return { status: 'ok', quota: { plan, limitKind, canRead: body.canRead !== false } }
}
