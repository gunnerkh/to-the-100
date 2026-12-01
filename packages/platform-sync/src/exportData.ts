import { AccountDataError, type EdgeFunctionCaller } from './accountData'

/**
 * "Export my data", server part (F15 plan section 4). The phone builds its own file from the local database
 * (platform-storage, Sulaman) and adds this as its `server` section, unmerged.
 */

/**
 * The server's copy of the user's data, as `export-data` answers it: every registered table, rows as stored (snake_case
 * columns, tombstones included), plus the account and the time of the last "Delete my health information". Erased
 * health rows are never in it (the erase hard-deletes them on the server).
 */
export type ServerDataExport = {
  format: 'tothe100-server-export'
  formatVersion: 1
  exportedAt: string
  userId: string
  account: {
    email: string | null
    createdAt: string | null
    lastSignInAt: string | null
    providers: readonly string[]
  }
  healthErase: { erasedAt: string | null }
  tables: Readonly<Record<string, readonly Readonly<Record<string, unknown>>[]>>
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isNullableString = (value: unknown): value is string | null => value === null || typeof value === 'string'

const isAccount = (value: unknown): boolean =>
  isRecord(value) &&
  isNullableString(value.email) &&
  isNullableString(value.createdAt) &&
  isNullableString(value.lastSignInAt) &&
  Array.isArray(value.providers) &&
  value.providers.every((provider) => typeof provider === 'string')

const isTables = (value: unknown): boolean =>
  isRecord(value) && Object.values(value).every((rows) => Array.isArray(rows) && rows.every(isRecord))

const isServerDataExport = (value: unknown): value is ServerDataExport =>
  isRecord(value) &&
  value.format === 'tothe100-server-export' &&
  value.formatVersion === 1 &&
  typeof value.exportedAt === 'string' &&
  typeof value.userId === 'string' &&
  isAccount(value.account) &&
  isRecord(value.healthErase) &&
  isNullableString(value.healthErase.erasedAt) &&
  isTables(value.tables)

/**
 * Calls `export-data` with the user's session. Throws `AccountDataError`: `offline` (the request did not reach the
 * server), `auth` (401 or 403: signed out, or the account no longer exists), `server` (any other failure), `response`
 * (an answer that is not the export document).
 */
export const exportMyData = async (invoke: EdgeFunctionCaller): Promise<ServerDataExport> => {
  let response: { status: number; data: unknown }
  try {
    response = await invoke('export-data', {})
  } catch {
    throw new AccountDataError('offline')
  }
  if (response.status === 401 || response.status === 403) throw new AccountDataError('auth')
  if (response.status !== 200) throw new AccountDataError('server')
  if (!isServerDataExport(response.data)) throw new AccountDataError('response')
  return response.data
}

export type ServerExportSection =
  | { serverIncluded: true; server: ServerDataExport }
  /**
   * The phone file is still made, with `server: null` (F15 4). `noAccount`: not signed in (phone-only beta);
   * `offline`; `auth`: the session no longer works; `server`: the server failed or answered something else. The screen
   * may offer "Try again" for `offline` and `server` before sharing the phone-only file.
   */
  | { serverIncluded: false; server: null; reason: 'noAccount' | 'offline' | 'auth' | 'server' }

/**
 * The `server` section of the export file; never throws. `invoke` is null when the phone has no account. Allowed with
 * the health consent off or below the floor (E13): the right of access doesn't depend on that consent.
 */
export const serverExportSection = async ({ invoke }: { invoke: EdgeFunctionCaller | null }): Promise<ServerExportSection> => {
  if (!invoke) return { serverIncluded: false, server: null, reason: 'noAccount' }
  try {
    return { serverIncluded: true, server: await exportMyData(invoke) }
  } catch (error) {
    const kind = error instanceof AccountDataError ? error.kind : 'server'
    return { serverIncluded: false, server: null, reason: kind === 'offline' || kind === 'auth' ? kind : 'server' }
  }
}
