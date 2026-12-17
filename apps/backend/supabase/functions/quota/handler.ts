import { json, readBodyWithLimit } from '../_shared/http.ts'
import { InvalidQuotaInputError, type QuotaStore } from '../_shared/quotaStore.ts'

/**
 * POST /quota with {"timeZone": "<IANA name>"}: today's remaining AI reads for the signed-in
 * user, so the phone shows the limit sheet (Free) or the fair-use sheet (Plus, family) before the
 * camera or microphone opens (snap-confirm 2.1 check 3). The app never shows this as a running
 * counter; it only acts on remaining = 0. Lab reports are always allowed and are not reflected.
 *
 * Response: {"plan", "localDay", "dailyLimit", "remaining", "limitKind", "canRead"}
 */

export type QuotaDeps = {
  authenticate: (req: Request) => Promise<string | null>
  quota: QuotaStore
}

export const createQuotaHandler = (deps: QuotaDeps) => async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json(405, { status: 'method_not_allowed' })
  // RF-65: the session first, so a caller without one gets 401 before the body is read.
  const userId = await deps.authenticate(req)
  if (!userId) return json(401, { status: 'unauthorized' })

  const text = await readBodyWithLimit(req, 1024)
  if (text === null) return json(413, { status: 'too_large' })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return json(400, { status: 'bad_request', field: 'body', problem: 'is not JSON' })
  }
  const keys = typeof body === 'object' && body !== null && !Array.isArray(body) ? Object.keys(body) : null
  if (!keys || keys.some((key) => key !== 'timeZone')) return json(400, { status: 'bad_request', field: 'body', problem: 'only timeZone is accepted' })
  const timeZone = (body as { timeZone?: unknown }).timeZone
  if (typeof timeZone !== 'string' || timeZone.length === 0 || timeZone.length > 64) {
    return json(400, { status: 'bad_request', field: 'timeZone', problem: 'must be an IANA time-zone name' })
  }

  try {
    const state = await deps.quota.quota(userId, timeZone)
    return json(200, { status: 'ok', ...state, canRead: state.remaining > 0 })
  } catch (error) {
    if (error instanceof InvalidQuotaInputError) return json(400, { status: 'bad_request', field: 'timeZone', problem: 'is not a known IANA time zone' })
    throw error
  }
}
