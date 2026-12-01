import { healthErasedEpoch, type RpcCaller } from './supabaseTransport'
import type { SyncClient, SyncRunResult } from './types'

/**
 * "Delete my health information" and "Delete my account" for the phone (F15 plan sections 5 and 6, Hirao; decision 51
 * and 53; Dr. Fatima's F15 checklist R3/R4). The screens call `deleteHealthData` and `deleteAccount`; everything they
 * touch comes in through the dependencies, so this package imports no storage, Supabase or Expo code.
 *
 * The Health import floor (decision 53) is kept on the server too (`private.health_epochs.erased_at`), so a new phone,
 * a reinstall or a new sign-in never imports days the user deleted: call `readHealthImportFloor` before the first
 * Apple Health or Health Connect read after sign-in, and skip Health while it answers `offline`.
 */

// Ports ------------------------------------------------------------------------------------------------------------------

/** The phone's database side. platform-storage's `createHealthEraseStore(db)` implements it. */
export type HealthEraseLocal = {
  /**
   * In one transaction: deletes the health tables with their outbox entries and cursors, clears the health answers in
   * the profile and onboarding, sets the import floor to `at` (or keeps a later one) and, with `serverErasePending`,
   * the flag that blocks sync until the server erase succeeds.
   */
  erase: (options: { at: string; serverErasePending: boolean }) => Promise<void>
  getState: () => Promise<{ healthEpoch: number; serverErasePending: boolean; healthImportSince: string | null }>
  /** Stores the epoch and the later of the local and given import floor, and clears the pending flag, in one write. */
  recordServerState: (state: { healthEpoch: number; healthImportSince: string | null }) => Promise<void>
}

/** The server side of the health erase. `createSupabaseAccountServer` implements it. Methods throw when offline. */
export type HealthEraseServer = {
  /** `erase_my_health_data()`: returns the new epoch. */
  erase: () => Promise<number>
  /** `health_erase_status()`: epoch 0 and `erasedAt` null before any erase. */
  status: () => Promise<{ healthEpoch: number; erasedAt: string | null }>
}

export type AccountDeletionPendingStep = 'revenuecat' | 'apple' | 'auth'

/** The `delete-account` edge function. Throws `AccountDataError`. */
export type AccountDeletionServer = {
  deleteAccount: (input: { appleAuthorizationCode: string | null }) => Promise<{ pending: readonly AccountDeletionPendingStep[] }>
}

export type AccountDataErrorKind = 'offline' | 'auth' | 'server' | 'response' | 'cancelled'

/** A server call that did not succeed. Carries a kind only, never a server message. */
export class AccountDataError extends Error {
  readonly kind: AccountDataErrorKind

  constructor(kind: AccountDataErrorKind) {
    super(`Account data request failed: ${kind}`)
    this.name = 'AccountDataError'
    this.kind = kind
  }
}

// Delete my health information -----------------------------------------------------------------------------------------

export type HealthEraseDeps = {
  local: HealthEraseLocal
  /** Null when the phone has no account (phone-only beta, or signed out): the phone erase is all there is (E16). */
  server: HealthEraseServer | null
  now: () => Date
}

export type DeleteHealthDataResult = {
  status: 'erased'
  /**
   * `erased`: the server copy is gone too. `pending`: offline or the call failed; nothing syncs until it succeeds,
   * which the next sync pass retries (E2). `noAccount`: there is no server copy.
   */
  server: 'erased' | 'pending' | 'noAccount'
  /** ISO time from which Health data may be imported again (decision 53). */
  healthImportSince: string
  healthEpoch: number
}

export type PendingHealthEraseOutcome = 'nothingPending' | 'done' | 'failed'

const laterOf = (first: string | null, second: string | null): string | null => {
  if (first === null) return second
  if (second === null) return first
  return Date.parse(first) >= Date.parse(second) ? first : second
}

/**
 * Finishes a health erase the server has not done yet. Every sync pass calls it first (`createHealthEraseAwareSync`):
 * while it answers `failed`, nothing else syncs, or a pull could bring the deleted rows back.
 */
export const completePendingHealthErase = async ({ local, server }: HealthEraseDeps): Promise<PendingHealthEraseOutcome> => {
  const state = await local.getState()
  if (!state.serverErasePending) return 'nothingPending'
  if (!server) return 'failed'
  let epoch: number
  try {
    epoch = await server.erase()
  } catch {
    return 'failed'
  }
  // The erase is done; the time only makes the floor more exact, so a failure here keeps the phone's own time.
  const erasedAt = await server.status().then(
    (status) => status.erasedAt,
    () => null,
  )
  await local.recordServerState({ healthEpoch: epoch, healthImportSince: erasedAt })
  return 'done'
}

/**
 * "Delete my health information" (two-step screen, then this). Erases the phone first, in one transaction, then the
 * server. Works with the health consent on or off. Does not touch the account, settings or consent records.
 */
export const deleteHealthData = async (deps: HealthEraseDeps): Promise<DeleteHealthDataResult> => {
  const at = deps.now().toISOString()
  await deps.local.erase({ at, serverErasePending: deps.server !== null })
  const outcome = deps.server ? await completePendingHealthErase(deps) : 'nothingPending'
  const state = await deps.local.getState()
  return {
    status: 'erased',
    server: deps.server === null ? 'noAccount' : outcome === 'done' ? 'erased' : 'pending',
    healthImportSince: state.healthImportSince ?? at,
    healthEpoch: state.healthEpoch,
  }
}

/**
 * Another phone erased (sync answered `health_erased` with the server's epoch, E4): erase here too, without the pending
 * flag (the server is already done), and store the epoch and the server's erase time.
 */
export const followHealthErase = async (deps: HealthEraseDeps, serverEpoch: number): Promise<void> => {
  await deps.local.erase({ at: deps.now().toISOString(), serverErasePending: false })
  const status = deps.server ? await deps.server.status().catch(() => null) : null
  await deps.local.recordServerState({
    healthEpoch: Math.max(serverEpoch, status?.healthEpoch ?? 0),
    healthImportSince: status?.erasedAt ?? null,
  })
}

export type HealthImportFloor =
  | { canReadHealth: true; healthImportSince: string | null }
  /** The server could not be asked: read no Health data yet (a deleted day must never come back). */
  | { canReadHealth: false; reason: 'offline' }

/**
 * Before the first Apple Health or Health Connect read after a sign-in (new phone, reinstall, account switch) and on
 * app open when signed in: the import floor is the later of the phone's and the server's (decision 53, R3/R4). If the
 * server's epoch is ahead, this phone erases first (`followHealthErase`). Without an account, the phone's floor only.
 */
export const readHealthImportFloor = async (deps: HealthEraseDeps): Promise<HealthImportFloor> => {
  const local = await deps.local.getState()
  if (!deps.server) return { canReadHealth: true, healthImportSince: local.healthImportSince }
  let status: { healthEpoch: number; erasedAt: string | null }
  try {
    status = await deps.server.status()
  } catch {
    return { canReadHealth: false, reason: 'offline' }
  }
  if (status.healthEpoch > local.healthEpoch) {
    await followHealthErase(deps, status.healthEpoch)
  } else if (status.erasedAt !== null && laterOf(local.healthImportSince, status.erasedAt) !== local.healthImportSince) {
    await deps.local.recordServerState({ healthEpoch: local.healthEpoch, healthImportSince: status.erasedAt })
  }
  const after = await deps.local.getState()
  return { canReadHealth: true, healthImportSince: laterOf(after.healthImportSince, status.erasedAt) }
}

export type HealthEraseAwareSyncResult = SyncRunResult | { status: 'blocked'; reason: 'healthErasePending' }

/**
 * Wraps the sync client with the health-erase rules (F15 5.3): a pending server erase runs first and blocks the pass
 * until it succeeds; a `health_erased` answer erases this phone and runs the pass again (at most twice). Give the
 * Supabase transport `healthEpoch: async () => (await local.getState()).healthEpoch` so every call sends the epoch.
 */
export const createHealthEraseAwareSync = (client: SyncClient, deps: HealthEraseDeps) => ({
  sync: async (): Promise<HealthEraseAwareSyncResult> => {
    if ((await completePendingHealthErase(deps)) === 'failed') return { status: 'blocked', reason: 'healthErasePending' }
    let result = await client.sync()
    for (let follow = 0; follow < 2; follow += 1) {
      const epoch = result.status === 'failed' ? healthErasedEpoch(result.error) : null
      if (epoch === null) break
      await followHealthErase(deps, epoch)
      result = await client.sync()
    }
    return result
  },
})

// Delete my account ------------------------------------------------------------------------------------------------------

export type DeleteAccountDeps = {
  /** Null when there is no account (phone-only beta): only the phone wipe runs. */
  server: AccountDeletionServer | null
  isOnline: () => Promise<boolean>
  /**
   * Sign in with Apple users only: shows Apple's sign-in sheet again and returns a fresh authorization code (Apple
   * requires the token to be revoked on deletion), or null when the user closed the sheet. Leave out for other users.
   */
  appleReauthorize?: () => Promise<string | null>
  /**
   * The local wipe (architecture 5.3.3: marker, scheduler, database and key, session, notifications) plus the app lock
   * setting and the export folder. Runs only after the server deletion succeeded. If it is interrupted, the wipe
   * marker finishes it on the next start.
   */
  wipe: () => Promise<void>
}

export type DeleteAccountResult =
  /** Done. `serverPending`: steps the server retries by itself (RevenueCat, Apple, auth); the data is already gone. */
  | { status: 'deleted'; serverPending: readonly AccountDeletionPendingStep[] }
  /** The Apple sheet was closed: nothing changed. */
  | { status: 'cancelled' }
  /** "Connect to the internet to delete your account": nothing changed (E9). */
  | { status: 'offline' }
  /** The server refused or failed: nothing on the phone was deleted; the user can try again. */
  | { status: 'failed'; reason: 'auth' | 'server' }

/** "Delete my account" (two-step screen, then this). Server first, then the phone (F15 6). */
export const deleteAccount = async (deps: DeleteAccountDeps): Promise<DeleteAccountResult> => {
  if (!deps.server) {
    await deps.wipe()
    return { status: 'deleted', serverPending: [] }
  }
  if (!(await deps.isOnline())) return { status: 'offline' }

  let appleAuthorizationCode: string | null = null
  if (deps.appleReauthorize) {
    appleAuthorizationCode = await deps.appleReauthorize()
    if (appleAuthorizationCode === null) return { status: 'cancelled' }
  }

  let pending: readonly AccountDeletionPendingStep[]
  try {
    ;({ pending } = await deps.server.deleteAccount({ appleAuthorizationCode }))
  } catch (error) {
    if (error instanceof AccountDataError && error.kind === 'offline') return { status: 'offline' }
    return { status: 'failed', reason: error instanceof AccountDataError && error.kind === 'auth' ? 'auth' : 'server' }
  }
  await deps.wipe()
  return { status: 'deleted', serverPending: pending }
}

/**
 * The server half of "Delete my account" on its own, for screens that run the phone wipe themselves (Sulaman's
 * `privacyDeletionServices`, PR #112): `deleted` (server done, now wipe), `noAccount` (no server account: wipe only),
 * `offline` (nothing changed). Throws `AccountDataError` when nothing was deleted for another reason: `cancelled` (the
 * Apple sheet was closed), `auth` or `server`.
 */
export const deleteAccountOnServer = async (
  deps: Omit<DeleteAccountDeps, 'wipe'>,
): Promise<'deleted' | 'noAccount' | 'offline'> => {
  const result = await deleteAccount({ ...deps, wipe: async () => undefined })
  if (deps.server === null) return 'noAccount'
  if (result.status === 'deleted' || result.status === 'offline') return result.status
  throw new AccountDataError(result.status === 'cancelled' ? 'cancelled' : result.reason)
}

/** The two calls the F15 screens take by injection (apps/mobile `privacyDeletionServices`). */
export type PrivacyDeletionServices = {
  /** Resolves once the phone's health data is gone (the server part may still be pending: E2). Throws when nothing was deleted. */
  deleteHealthData: () => Promise<void>
  deleteAccountOnServer: () => Promise<'deleted' | 'noAccount' | 'offline'>
}

export const createPrivacyDeletionServices = (deps: {
  health: HealthEraseDeps
  account: Omit<DeleteAccountDeps, 'wipe'>
}): PrivacyDeletionServices => ({
  deleteHealthData: async () => {
    await deleteHealthData(deps.health)
  },
  deleteAccountOnServer: () => deleteAccountOnServer(deps.account),
})

// Supabase ---------------------------------------------------------------------------------------------------------------

/**
 * Calls an edge function with the user's session, for example
 * `async (name, body) => { const r = await fetch(`${url}/functions/v1/${name}`, ...); return { status: r.status, data: await r.json() } }`.
 * Throws when the request did not reach the server (offline).
 */
export type EdgeFunctionCaller = (name: 'delete-account' | 'export-data', body: Record<string, unknown>) => Promise<{ status: number; data: unknown }>

const pendingSteps: ReadonlySet<string> = new Set<AccountDeletionPendingStep>(['revenuecat', 'apple', 'auth'])

const rpcValue = async (rpc: RpcCaller, fn: 'erase_my_health_data' | 'health_erase_status'): Promise<unknown> => {
  let response: Awaited<ReturnType<RpcCaller>>
  try {
    response = await rpc(fn, {})
  } catch {
    throw new AccountDataError('offline')
  }
  if (response.error) {
    const status = response.error.status ?? response.status
    const auth = status === 401 || status === 403 || response.error.code === '42501'
    throw new AccountDataError(auth ? 'auth' : 'server')
  }
  return response.data
}

/** The server ports over the app's Supabase client: `rpc` as for the sync transport, `invoke` for edge functions. */
export const createSupabaseAccountServer = ({
  rpc,
  invoke,
}: {
  rpc: RpcCaller
  invoke: EdgeFunctionCaller
}): HealthEraseServer & AccountDeletionServer => ({
  erase: async () => {
    const epoch = await rpcValue(rpc, 'erase_my_health_data')
    if (typeof epoch !== 'number' || !Number.isInteger(epoch) || epoch < 1) throw new AccountDataError('response')
    return epoch
  },
  status: async () => {
    const data = await rpcValue(rpc, 'health_erase_status')
    const row: unknown = Array.isArray(data) ? data[0] : data
    if (typeof row !== 'object' || row === null) throw new AccountDataError('response')
    const { epoch, erased_at: erasedAt } = row as { epoch?: unknown; erased_at?: unknown }
    if (typeof epoch !== 'number' || (erasedAt !== null && typeof erasedAt !== 'string')) throw new AccountDataError('response')
    return { healthEpoch: epoch, erasedAt: erasedAt ?? null }
  },
  deleteAccount: async ({ appleAuthorizationCode }) => {
    let response: { status: number; data: unknown }
    try {
      response = await invoke('delete-account', appleAuthorizationCode ? { appleAuthorizationCode } : {})
    } catch {
      throw new AccountDataError('offline')
    }
    if (response.status === 401) throw new AccountDataError('auth')
    const body = response.data as { status?: unknown; pending?: unknown } | null
    if (response.status !== 200 || body?.status !== 'deleted') throw new AccountDataError('server')
    const pending = Array.isArray(body.pending) ? body.pending.filter((step): step is AccountDeletionPendingStep => pendingSteps.has(step)) : []
    return { pending }
  },
})
