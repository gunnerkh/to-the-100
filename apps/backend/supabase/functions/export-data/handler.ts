import { json, type Logger, readBodyWithLimit } from '../_shared/http.ts'
import type { SessionLookup, SessionUser } from '../_shared/supabaseRest.ts'

/**
 * POST /export-data (F15 plan section 4, compliance 3.5; GDPR Art. 15 and 20). "Export my data", server copy.
 *
 * As the user (their session token), body empty or `{}`. Answers 200 with one JSON document, as a file:
 *
 *   { "format": "tothe100-server-export", "formatVersion": 1, "exportedAt", "userId",
 *     "account": { "email", "createdAt", "lastSignInAt", "providers" },
 *     "healthErase": { "erasedAt" },             // the last "Delete my health information", or null
 *     "tables": { "<table>": [rows as stored, deleted rows left out] } }
 *
 * The rows come from export_data_document (export_user_data: every registered table, only this user's rows). Deleted
 * rows (tombstones) are left out since migration 20261213100000. Erased health rows are not in it: the erase
 * hard-deletes them. 401 without a valid session, 503 when the database could not answer. No zip: one JSON file is
 * readable and small (day totals and answers only; no photos, audio or samples).
 *
 * Logs carry the outcome, the table count and the size, never content.
 */

export type ExportDataDeps = {
  lookUpSession: (req: Request) => Promise<SessionLookup>
  store: { exportDocument: (userId: string) => Promise<Record<string, unknown>> }
  log: Logger
}

const maxBodyBytes = 1024

const isEmptyBody = (text: string): boolean => {
  if (text.trim() === '') return true
  try {
    const body: unknown = JSON.parse(text)
    return typeof body === 'object' && body !== null && !Array.isArray(body) && Object.keys(body).length === 0
  } catch {
    return false
  }
}

const accountSection = (user: SessionUser) => ({
  email: user.email,
  createdAt: user.createdAt,
  lastSignInAt: user.lastSignInAt,
  providers: user.providers,
})

/** `tothe100-server-export-2026-12-01.json`, from the document's own export time (UTC day). */
export const exportFileName = (exportedAt: unknown): string => {
  const day = typeof exportedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(exportedAt) ? exportedAt.slice(0, 10) : 'undated'
  return `tothe100-server-export-${day}.json`
}

export const createExportDataHandler = (deps: ExportDataDeps) => async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json(405, { status: 'method_not_allowed' })
  // RF-65: the session first, so a caller without one gets 401 before the body is read.
  const session = await deps.lookUpSession(req)
  if (session.kind !== 'user') return json(401, { status: 'unauthorized' })

  const text = await readBodyWithLimit(req, maxBodyBytes)
  if (text === null) return json(413, { status: 'too_large' })
  if (!isEmptyBody(text)) return json(400, { status: 'bad_request', field: 'body', problem: 'must be empty or {}' })

  let document: Record<string, unknown>
  try {
    document = await deps.store.exportDocument(session.user.id)
  } catch {
    deps.log({ event: 'export_data', ok: false, code: 'store_failed' })
    return json(503, { status: 'unavailable' })
  }
  if (document.userId !== session.user.id || typeof document.tables !== 'object' || document.tables === null) {
    deps.log({ event: 'export_data', ok: false, code: 'bad_document' })
    return json(503, { status: 'unavailable' })
  }

  const { tables, ...header } = document
  const body = JSON.stringify({ ...header, account: accountSection(session.user), tables })
  deps.log({ event: 'export_data', ok: true, tables: Object.keys(tables).length, bytes: body.length })
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${exportFileName(document.exportedAt)}"`,
      'cache-control': 'no-store',
    },
  })
}
