import { json, type Logger, readBodyWithLimit } from '../_shared/http.ts'
import type { SessionLookup } from '../_shared/supabaseRest.ts'

/**
 * POST /delete-account (F15 plan section 6, Hirao; compliance 3.5). The gateway's JWT check is off (`verify_jwt = false`,
 * RF-98: it rejects the new API keys), so this function checks every call itself: a user session that Supabase Auth
 * confirms, or the retry secret for `{"retryPending": true}` only.
 *
 * As the user (their session token), body `{}`, with `"appleAuthorizationCode": "<code>"` for Sign in with Apple users
 * and `"receiptHash": "<64 lowercase hex>"` (architecture 5.4.1: the SHA-256 of the receipt the phone stored first;
 * recorded with step 1, in its transaction, so account-deletion-status can answer later without a session):
 *   1. account_deletion_start: every registered row of the user is deleted and the request recorded, in one transaction;
 *   2. the RevenueCat subscriber is deleted;
 *   3. Apple: the code is exchanged for a token and the token revoked (Apple's rule for account deletion);
 *   4. the auth user is deleted.
 * Answers 200 `{"status": "deleted", "pending": [...]}` once step 1 is done: the user's data is gone then, and a step
 * that failed is retried by the hourly job (2 and 4; Apple's code is single-use, so a failed revoke is left for a
 * person, by its error code). Answers 503 when step 1 failed: nothing was deleted and the phone keeps its data.
 *
 * Already deleted: when Supabase Auth says the session's user no longer exists (it checked the token's signature), the
 * account is gone, so the answer is 200 `{"status": "deleted", "pending": []}` and nothing runs. A phone that lost the
 * connection after the server deleted everything then moves on to its wipe on "Try again" instead of failing on a
 * sign-in that no longer works (Halimat's account-delete spec, section 3).
 *
 * Body `{"retryPending": true}`: finishes unfinished deletions. Allowed with the retry-only secret in the
 * `x-account-deletion-retry-secret` header (the hourly job, which sends no API key), or with the secret key (an
 * operator by hand). The function has verify_jwt = false (RF-98), so these checks and the session lookup are the only
 * gate. The retry-only secret is accepted
 * for that exact body and nothing else: any other body with it is 403, so it can never delete an account or act as a
 * user. It is never read from the query string and never logged.
 *
 * Responses and logs carry step names, codes and counts, never user data.
 */

export type DeletionStep = 'revenuecat' | 'apple' | 'auth'

export type DeletionRecord = {
  dataDeleted: boolean
  revenuecatDeleted: boolean
  appleRequired: boolean
  appleRevoked: boolean
  authDeleted: boolean
}

export type DueDeletion = { userId: string; dataDeleted: boolean; revenuecatDeleted: boolean; authDeleted: boolean }

/** The account_deletion_* functions (service role). */
export type AccountDeletionStore = {
  /** `receiptHash` (64 lowercase hex) is recorded after the data is deleted, in the same transaction. */
  start: (userId: string, appleRequired: boolean, receiptHash: string | null) => Promise<DeletionRecord>
  /** `errorCode` null marks the step done. */
  step: (userId: string, step: DeletionStep, errorCode: string | null) => Promise<void>
  due: (limit: number) => Promise<readonly DueDeletion[]>
}

/** A failed outside call. `code` is short and safe to store: `revenuecat_http_500`, `apple_token_http_400`. */
export class DeletionStepError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`account deletion step failed: ${code}`)
    this.name = 'DeletionStepError'
    this.code = code
  }
}

export type DeleteAccountDeps = {
  /** The session token checked with Supabase Auth: a user, an account that no longer exists, or invalid. */
  lookUpSession: (req: Request) => Promise<SessionLookup>
  /** True only for a request carrying the service role key (an operator's manual retry). */
  isServiceRequest: (req: Request) => boolean
  /** True only for a request carrying the retry-only secret in its header (the hourly job, RF-19). */
  isRetrySecretRequest: (req: Request) => boolean
  store: AccountDeletionStore
  /** Null when RevenueCat is not configured on this project: the step stays pending with a code. */
  revenueCat: { deleteSubscriber: (appUserId: string) => Promise<void> } | null
  /** Null when Sign in with Apple is not configured: the step stays pending with a code. */
  apple: { revoke: (authorizationCode: string) => Promise<void> } | null
  auth: { deleteUser: (userId: string) => Promise<void> }
  log: Logger
}

/** The header the hourly job sends its retry-only secret in. Never a query parameter: URLs end up in logs. */
export const retrySecretHeader = 'x-account-deletion-retry-secret'

const retryBatch = 50
const receiptHashPattern = /^[0-9a-f]{64}$/

const errorCode = (error: unknown, fallback: string): string =>
  error instanceof DeletionStepError && /^[a-z0-9_]{1,48}$/.test(error.code) ? error.code : fallback

const runStep = async (
  deps: DeleteAccountDeps,
  userId: string,
  step: DeletionStep,
  call: (() => Promise<void>) | null,
): Promise<boolean> => {
  if (!call) {
    await deps.store.step(userId, step, `${step}_not_configured`)
    deps.log({ event: 'account_deletion_step', step, ok: false, code: `${step}_not_configured` })
    return false
  }
  try {
    await call()
  } catch (error) {
    const code = errorCode(error, `${step}_failed`)
    await deps.store.step(userId, step, code)
    deps.log({ event: 'account_deletion_step', step, ok: false, code })
    return false
  }
  await deps.store.step(userId, step, null)
  deps.log({ event: 'account_deletion_step', step, ok: true, code: null })
  return true
}

const finishSteps = async (
  deps: DeleteAccountDeps,
  userId: string,
  done: { revenuecat: boolean; auth: boolean },
  appleCode: string | null,
): Promise<DeletionStep[]> => {
  const pending: DeletionStep[] = []
  const { revenueCat, apple } = deps
  if (!done.revenuecat) {
    const ok = await runStep(deps, userId, 'revenuecat', revenueCat ? () => revenueCat.deleteSubscriber(userId) : null)
    if (!ok) pending.push('revenuecat')
  }
  if (appleCode !== null) {
    const ok = await runStep(deps, userId, 'apple', apple ? () => apple.revoke(appleCode) : null)
    if (!ok) pending.push('apple')
  }
  if (!done.auth) {
    const ok = await runStep(deps, userId, 'auth', () => deps.auth.deleteUser(userId))
    if (!ok) pending.push('auth')
  }
  return pending
}

const parseBody = (text: string): Record<string, unknown> | null => {
  if (text.trim() === '') return {}
  try {
    const body: unknown = JSON.parse(text)
    return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** A refused retry (wrong or missing secret, or the secret with another body). Neutral: no header value, no body. */
const logRetryRejected = (deps: DeleteAccountDeps): void =>
  deps.log({ event: 'account_deletion_retry', ok: false, code: 'retry_secret_rejected' })

const retryPending = async (deps: DeleteAccountDeps): Promise<Response> => {
  const due = await deps.store.due(retryBatch)
  let finished = 0
  for (const row of due) {
    try {
      let done = { revenuecat: row.revenuecatDeleted, auth: row.authDeleted }
      if (!row.dataDeleted) {
        const record = await deps.store.start(row.userId, false, null)
        done = { revenuecat: record.revenuecatDeleted, auth: record.authDeleted }
      }
      const pending = await finishSteps(deps, row.userId, done, null)
      if (pending.length === 0) finished += 1
    } catch {
      deps.log({ event: 'account_deletion_retry', ok: false, code: 'store_failed' })
    }
  }
  return json(200, { status: 'ok', due: due.length, finished })
}

export const createDeleteAccountHandler = (deps: DeleteAccountDeps) => async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json(405, { status: 'method_not_allowed' })
  const readBody = async (): Promise<Record<string, unknown> | null | 'too_large'> => {
    const text = await readBodyWithLimit(req, 4096)
    return text === null ? 'too_large' : parseBody(text)
  }

  // RF-65: the caller proves who it is before the body is read. The retry secret and the secret key are headers; anyone
  // else needs a session Supabase Auth confirms (a user, or an account already gone). Without one: 401, body unread.
  if (deps.isRetrySecretRequest(req)) {
    const body = await readBody()
    if (body === 'too_large') return json(413, { status: 'too_large' })
    const keys = body ? Object.keys(body) : []
    if (!body || keys.length !== 1 || keys[0] !== 'retryPending' || body.retryPending !== true) {
      logRetryRejected(deps)
      return json(403, { status: 'forbidden' })
    }
    return retryPending(deps)
  }
  const service = deps.isServiceRequest(req)
  let session: SessionLookup | null = null
  if (!service) {
    session = await deps.lookUpSession(req)
    if (session.kind === 'invalid') {
      // A wrong retry secret with no session: still one neutral rejected-retry event, never the header's value.
      if (req.headers.has(retrySecretHeader)) logRetryRejected(deps)
      return json(401, { status: 'unauthorized' })
    }
  }

  const body = await readBody()
  if (body === 'too_large') return json(413, { status: 'too_large' })
  if (!body) return json(400, { status: 'bad_request', field: 'body', problem: 'is not a JSON object' })

  if (body.retryPending === true) {
    if (!service) {
      logRetryRejected(deps)
      return json(401, { status: 'unauthorized' })
    }
    return retryPending(deps)
  }

  const keys = Object.keys(body)
  if (keys.some((key) => key !== 'appleAuthorizationCode' && key !== 'receiptHash')) {
    return json(400, { status: 'bad_request', field: 'body', problem: 'only appleAuthorizationCode and receiptHash are accepted' })
  }
  const appleCode = body.appleAuthorizationCode
  if (appleCode !== undefined && (typeof appleCode !== 'string' || appleCode.length === 0 || appleCode.length > 1024)) {
    return json(400, { status: 'bad_request', field: 'appleAuthorizationCode', problem: 'must be a non-empty string' })
  }
  const receiptHash = body.receiptHash
  if (receiptHash !== undefined && (typeof receiptHash !== 'string' || !receiptHashPattern.test(receiptHash))) {
    return json(400, { status: 'bad_request', field: 'receiptHash', problem: 'must be 64 lowercase hex characters' })
  }

  session ??= await deps.lookUpSession(req)
  if (session.kind === 'gone') {
    deps.log({ event: 'account_deletion_start', ok: true, code: 'already_deleted' })
    return json(200, { status: 'deleted', pending: [] })
  }
  if (session.kind !== 'user') return json(401, { status: 'unauthorized' })
  const userId = session.user.id

  let record: DeletionRecord
  try {
    record = await deps.store.start(userId, typeof appleCode === 'string', typeof receiptHash === 'string' ? receiptHash : null)
  } catch {
    deps.log({ event: 'account_deletion_start', ok: false, code: 'store_failed' })
    return json(503, { status: 'unavailable' })
  }
  deps.log({ event: 'account_deletion_start', ok: true, code: null })

  const appleToRevoke = typeof appleCode === 'string' && !record.appleRevoked ? appleCode : null
  const pending = await finishSteps(deps, userId, { revenuecat: record.revenuecatDeleted, auth: record.authDeleted }, appleToRevoke)
  return json(200, { status: 'deleted', pending })
}
