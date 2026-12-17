import {
  buildVendorCall,
  interpretVendorOutput,
  parseExtractRequest,
  type ExtractionLimits,
  type ExtractionThresholds,
  type VendorAdapter,
} from '@tothe100/core-ai-extraction'
import { json, readBodyWithLimit, type Logger } from '../_shared/http.ts'
import type { MissingAiConsent } from '../_shared/aiConsent.ts'
import { InvalidQuotaInputError, type FailureReason, type QuotaStore } from '../_shared/quotaStore.ts'

/**
 * POST /ai-extract: one AI read of a meal photo, a voice log (transcript only) or lab report
 * text (architecture 7, snap-confirm 2 and 6, README "Free AI log limit").
 *
 * Order, which the counting rules depend on:
 *   1. verify the session; the user id comes from the token, never from the body. 401 before a byte of the body is
 *      read (RF-65): a caller without a session cannot make the function buffer and parse up to 5.6 MB
 *   2. parse the body strictly (only photo or text; no audio, nothing from Health)
 *   3. check the health-data and AI consents (403 `consent_required` with the missing `purpose`)
 *   4. reserve a slot (ai_log_reserve); refused -> "limit_reached", "fair_use_limit" or (the hidden ceiling,
 *      RF-16) "try_later", no vendor call
 *   5. call the vendor, at most 15 seconds, aborted if the phone disconnects
 *   6. validate the answer against the strict schema
 *   7. finish the attempt (ai_log_finish) BEFORE returning: a result counts, everything else is refunded
 *
 * The photo and text live only in this request's memory: they are not stored, not
 * logged and not put in any error, and the response carries only the validated item list.
 */

export type AiExtractDeps = {
  authenticate: (req: Request) => Promise<string | null>
  /** The consent that is missing (health first), or null when both count. */
  missingAiConsent: (req: Request) => Promise<MissingAiConsent | null>
  quota: QuotaStore
  /** Null when no vendor is configured or its compliance gate is not passed. */
  adapter: VendorAdapter | null
  thresholds: ExtractionThresholds
  limits: ExtractionLimits
  log: Logger
  now?: () => number
}

/** Base64 grows data by 4/3; allow the largest photo plus the JSON around it. There is no audio input. */
const maxBodyBytes = (limits: ExtractionLimits): number => Math.ceil((limits.maxImageBytes * 4) / 3) + 64 * 1024

/** Message keys the phone maps to its own strings (core-i18n); the server sends no copy. */
export const messageKeys = {
  freeLimit: 'ai.limit.freeReached',
  fairUse: 'ai.limit.fairUseReached',
  couldNotRead: 'ai.read.couldNotRead',
  nothingFound: 'ai.read.nothingFound',
} as const

type VendorFailure = { failure: FailureReason }

const isAbortError = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError'

export const createAiExtractHandler = (deps: AiExtractDeps) => async (req: Request): Promise<Response> => {
  const now = deps.now ?? Date.now
  if (req.method !== 'POST') return json(405, { status: 'method_not_allowed' })
  const userId = await deps.authenticate(req)
  if (!userId) return json(401, { status: 'unauthorized' })

  const text = await readBodyWithLimit(req, maxBodyBytes(deps.limits))
  if (text === null) return json(413, { status: 'too_large' })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return json(400, { status: 'bad_request', field: 'body', problem: 'is not JSON' })
  }
  const parsed = parseExtractRequest(body, deps.limits)
  if (!parsed.ok) return json(400, { status: 'bad_request', field: parsed.field, problem: parsed.problem })
  const request = parsed.value

  if (!deps.adapter) return json(503, { status: 'ai_unavailable' })
  const adapter = deps.adapter
  const missing = await deps.missingAiConsent(req)
  if (missing) return json(403, { status: 'consent_required', purpose: missing })

  let reservation
  try {
    reservation = await deps.quota.reserve(userId, request.kind, request.timeZone)
  } catch (error) {
    if (error instanceof InvalidQuotaInputError) return json(400, { status: 'bad_request', field: 'timeZone', problem: 'is not a known IANA time zone' })
    throw error
  }
  if (!reservation.allowed && reservation.reason === 'hard_ceiling') {
    // RF-16: the hidden ceiling. Its own status and log event; the phone shows its neutral "could not read" state.
    deps.log({ event: 'ai_extract_ceiling', kind: request.kind, plan: reservation.plan })
    return json(200, { status: 'try_later', messageKey: messageKeys.couldNotRead })
  }
  if (!reservation.allowed) {
    const fairUse = reservation.reason === 'fair_use'
    deps.log({ event: 'ai_extract_refused', kind: request.kind, plan: reservation.plan, reason: reservation.reason })
    return json(200, {
      status: fairUse ? 'fair_use_limit' : 'limit_reached',
      limitKind: fairUse ? 'fair_use' : 'free_daily',
      plan: reservation.plan,
      messageKey: fairUse ? messageKeys.fairUse : messageKeys.freeLimit,
    })
  }
  const { attemptId } = reservation

  const finishFailed = async (failure: FailureReason, extra: Record<string, unknown> = {}): Promise<Response> => {
    await deps.quota.finish(userId, attemptId, false, failure)
    deps.log({ event: 'ai_extract_finished', kind: request.kind, vendor: adapter.id, outcome: failure, counted: false })
    if (failure === 'cancelled') return json(499, { status: 'cancelled', counted: false })
    if (failure === 'not_food') return json(200, { status: 'not_found', counted: false, messageKey: messageKeys.nothingFound })
    return json(200, { status: 'could_not_read', reason: failure, counted: false, messageKey: messageKeys.couldNotRead, ...extra })
  }

  const call = buildVendorCall(request, deps.limits)
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), deps.limits.vendorTimeoutMs)
  const signal = AbortSignal.any([req.signal, timeout.signal])
  const started = now()
  let reply
  try {
    reply = await adapter.generate(call, signal).catch((error: unknown): VendorFailure => {
      if (req.signal.aborted) return { failure: 'cancelled' }
      if (timeout.signal.aborted || isAbortError(error)) return { failure: 'timeout' }
      return { failure: 'vendor_error' }
    })
  } finally {
    clearTimeout(timer)
  }
  const latencyMs = now() - started
  if ('failure' in reply) return finishFailed(reply.failure)

  const outcome = interpretVendorOutput(request.kind, reply.raw, deps.thresholds, deps.limits)
  if (outcome.outcome === 'rejected') {
    // RF-64: the reason code and item index only. Never the detail or anything the model wrote.
    deps.log({ event: 'ai_extract_rejected', kind: request.kind, vendor: adapter.id, reason: outcome.reason, itemIndex: outcome.itemIndex })
    return finishFailed('invalid_response')
  }
  if (outcome.outcome === 'nothingFound') return finishFailed('not_food')

  // A result exists. It counts now, even if the phone has just disconnected: the server cannot
  // tell (snap-confirm 6, "Cancel ... If the server had already finished the read, it counts").
  await deps.quota.finish(userId, attemptId, true, null)
  deps.log({
    event: 'ai_extract_finished',
    kind: request.kind,
    vendor: adapter.id,
    model: adapter.model,
    promptVersion: call.promptVersion,
    outcome: 'result',
    counted: reservation.counts,
    latencyMs,
    inputTokens: reply.usage.inputTokens,
    outputTokens: reply.usage.outputTokens,
  })
  return json(200, { status: 'ok', counted: reservation.counts, promptVersion: call.promptVersion, result: outcome.result })
}
