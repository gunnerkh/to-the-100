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
export type RpcError = { message?: string; code?: string; status?: number; details?: string | null }

/**
 * The one method of a Supabase client the transport needs. `(fn, args) => client.rpc(fn, args)`
 * fits; keeping it this narrow means the package does not import supabase-js.
 */
export type RpcFunction =
  | 'sync_push'
  | 'sync_pull'
  | 'health_consent_floors'
  | 'erase_my_health_data'
  | 'health_erase_status'
  | 'health_import_since'
  | 'register_account_deletion'
  | 'cancel_account_deletion'

export type RpcCaller = (
  fn: RpcFunction,
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: RpcError | null; status?: number }>

export type SyncTransportErrorKind = 'auth' | 'request' | 'server' | 'response' | 'consentRequired' | 'healthErased'

/**
 * A call that did not reach a result. Carries a kind and the database error code only, never the
 * server message (it can quote values). `retryable` is false for auth, request and consent errors:
 * trying again with the same session and arguments cannot help. `consentRequired`: the server does
 * not count the user's health-data consent (missing, below the floor for its market or another
 * market; architecture 13.4), so it refuses that table. The pass stops and nothing is parked.
 * `healthErased`: the user deleted their health information on another phone (or this one, and the server's epoch is
 * ahead of the one this phone sent). `healthEpoch` is the server's epoch. The phone must erase its own health data
 * first (`followHealthErase`); the pass stops and nothing is parked.
 */
export class SyncTransportError extends Error {
  readonly kind: SyncTransportErrorKind
  readonly code: string | undefined
  readonly retryable: boolean
  /** The server's health epoch, for `healthErased` only. */
  readonly healthEpoch: number | null

  constructor(kind: SyncTransportErrorKind, code: string | undefined, healthEpoch: number | null = null) {
    super(`Sync request failed: ${kind}${code ? ` (${code})` : ''}`)
    this.name = 'SyncTransportError'
    this.kind = kind
    this.code = code
    this.retryable = kind === 'server' || kind === 'response'
    this.healthEpoch = kind === 'healthErased' ? healthEpoch : null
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
// PT409: sync_push or sync_pull refused a health table because the caller's health epoch is behind (F15 5.3).
const healthErasedCode = 'PT409'

/** The server's epoch from a `health_erased` answer, or null when the error is something else. */
export const healthErasedEpoch = (error: unknown): number | null =>
  error instanceof SyncTransportError && error.kind === 'healthErased' ? error.healthEpoch : null

const parseEpoch = (details: string | null | undefined): number | null => {
  const epoch = Number(details)
  return details && Number.isInteger(epoch) && epoch > 0 ? epoch : null
}

const kindOf = (error: RpcError, status: number | undefined): SyncTransportErrorKind => {
  const httpStatus = error.status ?? status
  if (error.code === consentRequiredCode) return 'consentRequired'
  if (error.code === healthErasedCode) return 'healthErased'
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
    heldBack: data.held_back === true,
    cursorExpired: data.cursor_expired === true,
  }
}

/**
 * The `SyncTransport` for the Supabase backend: the `sync_push` and `sync_pull` RPCs of
 * apps/backend, with camelCase records mapped to snake_case columns and back.
 */
export type SupabaseTransportOptions = {
  /**
   * The health epoch this phone has caught up with (F15 5.3), sent with every push and pull as `p_health_epoch`.
   * Without it nothing is sent, and the server treats the phone as epoch 0. It must stay the same for a whole run (the
   * one `beforeRun` saved, RF-131): read again after an erase, it would let records from before the erase through.
   */
  healthEpoch?: () => Promise<number>
}

export const createSupabaseTransport = (rpc: RpcCaller, options: SupabaseTransportOptions = {}): SyncTransport => {
  const epochArgs = async (): Promise<Record<string, unknown>> =>
    options.healthEpoch ? { p_health_epoch: await options.healthEpoch() } : {}

  const call = async (fn: 'sync_push' | 'sync_pull', args: Record<string, unknown>): Promise<unknown> => {
    let response: Awaited<ReturnType<RpcCaller>>
    try {
      response = await rpc(fn, args)
    } catch {
      // Offline, DNS, TLS: retried by the client.
      throw new SyncTransportError('server', undefined)
    }
    if (response.error) {
      const kind = kindOf(response.error, response.status)
      throw new SyncTransportError(kind, response.error.code, kind === 'healthErased' ? parseEpoch(response.error.details) : null)
    }
    return response.data
  }

  return {
    push: async (table: SyncTable, changes: readonly PushChange[]) =>
      parsePushResult(
        await call('sync_push', {
          p_table: table,
          p_records: changes.map(({ operation, record }) => ({ op: operation, record: toWireRecord(record) })),
          ...(await epochArgs()),
        }),
      ),
    pull: async (table, cursor, limit) =>
      parsePullPage(await call('sync_pull', { p_table: table, p_cursor: cursor, p_limit: limit, ...(await epochArgs()) })),
  }
}
