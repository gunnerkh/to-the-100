import { json, type Logger, readBodyWithLimit } from '../_shared/http.ts'

/**
 * POST /account-deletion-status (architecture 5.4.1, Hirao). No JWT (`verify_jwt = false`): it must answer after the
 * access token expired and the auth user is gone. Read-only: it never deletes or changes anything.
 *
 * Body `{"receipt": "<43 base64url characters>"}`: the random receipt the phone stored before it sent delete-account
 * (which sent only the receipt's SHA-256). The receipt is hashed here and looked up with the service role:
 *   200 `{"status": "deleted"}`   the account's data was deleted by that request (or a retry of it);
 *   200 `{"status": "not_found"}` no deletion with that receipt.
 * Both answers have the same status code and keys and name no user. 400 for anything but exactly one well-formed
 * `receipt`, 405 for other methods, 413 over 256 bytes, 503 when the lookup fails. No CORS headers (the phone is not a
 * browser). Logs carry `found` or a code, never the receipt or its hash.
 *
 * Dr. Fatima's ruling 7.4 E (2 Dec 2026): the phone registers the hash with its live account before it sends the delete
 * (`register_account_deletion`), and that registration is deleted with the account's data. So there are three answers:
 *   200 `{"status": "pending"}`   registered, the account's data still exists (the delete has not run, or not yet);
 *   200 `{"status": "not_found"}` neither a deletion nor a registration: the account's data is gone (the receipt row was
 *                                 purged after 1 year, or another phone deleted the account).
 */

/**
 * `account_deletion_receipt_found` and `account_deletion_request_found` (service role). `receiptHash` is 64 lowercase
 * hex characters. `requested` is asked only when `found` is false.
 */
export type DeletionReceiptLookup = {
  found: (receiptHash: string) => Promise<boolean>
  requested: (receiptHash: string) => Promise<boolean>
}

export type AccountDeletionStatusDeps = {
  receipts: DeletionReceiptLookup
  log: Logger
}

const maxBodyBytes = 256
const receiptPattern = /^[A-Za-z0-9_-]{43}$/

/** Lowercase hex SHA-256 of the receipt's UTF-8 bytes: the same hash the phone sends to delete-account. */
export const receiptHashOf = async (receipt: string): Promise<string> => {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(receipt)))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const badRequest = (log: Logger) => {
  log({ event: 'account_deletion_status', found: null, code: 'bad_request' })
  return json(400, { status: 'bad_request', field: 'receipt', problem: 'must be the only key, 43 base64url characters' })
}

const parseReceipt = (text: string): string | null => {
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const keys = Object.keys(body)
  if (keys.length !== 1 || keys[0] !== 'receipt') return null
  const { receipt } = body as { receipt: unknown }
  return typeof receipt === 'string' && receiptPattern.test(receipt) ? receipt : null
}

export const createAccountDeletionStatusHandler = (deps: AccountDeletionStatusDeps) => async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json(405, { status: 'method_not_allowed' })
  const text = await readBodyWithLimit(req, maxBodyBytes)
  if (text === null) return json(413, { status: 'too_large' })
  const receipt = parseReceipt(text)
  if (receipt === null) return badRequest(deps.log)

  let status: 'deleted' | 'pending' | 'not_found'
  try {
    const hash = await receiptHashOf(receipt)
    if (await deps.receipts.found(hash)) status = 'deleted'
    else status = (await deps.receipts.requested(hash)) ? 'pending' : 'not_found'
  } catch {
    deps.log({ event: 'account_deletion_status', found: null, code: 'store_failed' })
    return json(503, { status: 'unavailable' })
  }
  deps.log({ event: 'account_deletion_status', found: status === 'deleted', pending: status === 'pending', code: null })
  return json(200, { status })
}
