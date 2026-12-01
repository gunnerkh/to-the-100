import type {
  PullPage,
  PushChange,
  PushRejectionReason,
  PushRekey,
  PushResult,
  SyncRecord,
  SyncTable,
  SyncTransport,
} from './types'

/** The error shape PostgREST returns through supabase-js. */
export type RpcError = { message?: string; code?: string; status?: number }

/**
 * The one method of a Supabase client the transport needs. `(fn, args) => client.rpc(fn, args)`
 * fits; keeping it this narrow means the package does not import supabase-js.
 */
export type RpcCaller = (
  fn: 'sync_push' | 'sync_pull',
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: RpcError | null; status?: number }>

export type SyncTransportErrorKind = 'auth' | 'request' | 'server' | 'response' | 'consentRequired'

/**
 * A call that did not reach a result. Carries a kind and the database error code only, never the
 * server message (it can quote values). `retryable` is false for auth, request and consent errors:
 * trying again with the same session and arguments cannot help. `consentRequired`: the server does
 * not count the user's health-data consent (missing, below the floor for its market or another
 * market; architecture 13.4), so it refuses that table. The pass stops and nothing is parked.
 */
export class SyncTransportError extends Error {
  readonly kind: SyncTransportErrorKind
  readonly code: string | undefined
  readonly retryable: boolean

  constructor(kind: SyncTransportErrorKind, code: string | undefined) {
    super(`Sync request failed: ${kind}${code ? ` (${code})` : ''}`)
    this.name = 'SyncTransportError'
    this.kind = kind
    this.code = code
    this.retryable = kind === 'server' || kind === 'response'
  }
}

/** For `retry.isRetryable`: stops retrying a signed-out session or a refused request. */
export const isRetryableSyncError = (error: unknown): boolean =>
  !(error instanceof SyncTransportError) || error.retryable

// 42501: no signed-in user or insufficient privilege; PGRST30x: missing, invalid or expired JWT.
const authCodes = new Set(['42501', 'PGRST301', 'PGRST302', 'PGRST303'])
// 22023: invalid parameter (unsynced table, bad cursor, too many changes); PGRST202: no such function.
const requestCodes = new Set(['22023', 'PGRST202'])

// PT403: sync_push or sync_pull refused a health table because the health-data consent does not count.
const consentRequiredCode = 'PT403'

const kindOf = (error: RpcError, status: number | undefined): SyncTransportErrorKind => {
  const httpStatus = error.status ?? status
  if (error.code === consentRequiredCode) return 'consentRequired'
  if ((error.code && authCodes.has(error.code)) || httpStatus === 401 || httpStatus === 403) return 'auth'
  if ((error.code && requestCodes.has(error.code)) || httpStatus === 400 || httpStatus === 404) return 'request'
  return 'server'
}

const toSnake = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const toCamel = (key: string) => key.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase())

/**
 * camelCase record to the table's own snake_case column names (apps/backend README, wire format).
 * `userId` is never sent: the server takes the user from the session.
 */
export const toWireRecord = (record: SyncRecord): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(record)
      .filter(([key, value]) => key !== 'userId' && value !== undefined)
      .map(([key, value]) => [toSnake(key), value]),
  )

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const fail = (): never => {
  throw new SyncTransportError('response', undefined)
}

/** A server row back to a camelCase record. `user_id` is dropped if a server ever sends it. */
export const fromWireRecord = (row: unknown): SyncRecord => {
  if (!isObject(row) || typeof row.id !== 'string' || typeof row.updated_at !== 'string' || typeof row.deleted !== 'boolean') {
    return fail()
  }
  const fields = Object.fromEntries(
    Object.entries(row)
      .filter(([key]) => key !== 'user_id')
      .map(([key, value]) => [toCamel(key), value]),
  )
  return { ...fields, id: row.id, updatedAt: row.updated_at, deleted: row.deleted, deviceId: typeof row.device_id === 'string' ? row.device_id : null }
}

// A field an older server does not send yet counts as empty (or false), so the app keeps working
// against a backend without the latest migrations.
const listField = (body: Record<string, unknown>, key: string): readonly unknown[] => {
  const value = body[key]
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : fail()
}

const rejectionReasons: ReadonlySet<string> = new Set<PushRejectionReason>(['conflict', 'invalid', 'forbidden'])

const toRejection = (item: unknown): PushResult['rejected'][number] => {
  if (!isObject(item)) return fail()
  const id = typeof item.id === 'string' ? item.id : null
  // An unknown reason from a newer server is treated as invalid: counted, then parked.
  const reason = typeof item.reason === 'string' && rejectionReasons.has(item.reason) ? (item.reason as PushRejectionReason) : 'invalid'
  return { id, reason }
}

const toRekey = (item: unknown): PushRekey => {
  if (!isObject(item) || typeof item.from_id !== 'string') return fail()
  return { fromId: item.from_id, record: fromWireRecord(item.record) }
}

export const parsePushResult = (data: unknown): PushResult => {
  if (!isObject(data)) return fail()
  return {
    accepted: listField(data, 'accepted').map(fromWireRecord),
    rejected: listField(data, 'rejected').map(toRejection),
    dropped: listField(data, 'dropped').map((id) => (typeof id === 'string' ? id : fail())),
    rekeyed: listField(data, 'rekeyed').map(toRekey),
  }
}

export const parsePullPage = (data: unknown): PullPage => {
  if (!isObject(data)) return fail()
  const nextCursor = data.next_cursor
  if (nextCursor !== undefined && nextCursor !== null && typeof nextCursor !== 'string') return fail()
  return {
    records: listField(data, 'records').map(fromWireRecord),
    nextCursor: nextCursor ?? null,
    hasMore: data.has_more === true,
    cursorExpired: data.cursor_expired === true,
  }
}

/**
 * The `SyncTransport` for the Supabase backend: the `sync_push` and `sync_pull` RPCs of
 * apps/backend, with camelCase records mapped to snake_case columns and back.
 */
export const createSupabaseTransport = (rpc: RpcCaller): SyncTransport => {
  const call = async (fn: 'sync_push' | 'sync_pull', args: Record<string, unknown>): Promise<unknown> => {
    let response: Awaited<ReturnType<RpcCaller>>
    try {
      response = await rpc(fn, args)
    } catch {
      // Offline, DNS, TLS: retried by the client.
      throw new SyncTransportError('server', undefined)
    }
    if (response.error) throw new SyncTransportError(kindOf(response.error, response.status), response.error.code)
    return response.data
  }

  return {
    push: async (table: SyncTable, changes: readonly PushChange[]) =>
      parsePushResult(
        await call('sync_push', {
          p_table: table,
          p_records: changes.map(({ operation, record }) => ({ op: operation, record: toWireRecord(record) })),
        }),
      ),
    pull: async (table, cursor, limit) =>
      parsePullPage(await call('sync_pull', { p_table: table, p_cursor: cursor, p_limit: limit })),
  }
}
