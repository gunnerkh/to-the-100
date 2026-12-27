import {
  createDeletionReceipt,
  decideAccountDeletion,
  type DeleteAccountAnswer,
  type DeletionReceiptCrypto,
  deletionReceiptHash,
  deletionReceiptSettledMs,
  type DeletionReceiptStore,
  type DeletionStatusAnswer,
  type SessionCheck,
  type StoredDeletionReceipt,
} from './deletionReceipt'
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

/** `isCarried`: carried over a sign-out, so this database is newer than the request (RF-132). */
export type PendingHealthErase = { requestId: string; knownEpoch: number; requestedAt: string | null; isCarried: boolean }

/** `ageMs`: how long ago the tap was, by this phone's clock. Never a time of day: that clock can be wrong. Null: not known. */
export type HealthEraseRequest = { requestId: string; knownEpoch: number; ageMs: number | null }

/** The phone's database side. platform-storage's `createHealthEraseStore(db)` implements it. */
export type HealthEraseLocal = {
  /**
   * In one transaction: deletes the health tables with their outbox entries and cursors, clears the health answers in
   * the profile and onboarding, sets the import floor to `at` (or keeps a later one) and, with `serverErasePending`,
   * the flag that blocks sync until the server erase succeeds, with a new request id (RF-129). With `followedEpoch`
   * (another phone's erase), it also saves that epoch, or does nothing when the phone has it already (RF-131).
   */
  erase: (options: { at: string; serverErasePending: boolean; followedEpoch?: number }) => Promise<void>
  getState: () => Promise<{ healthEpoch: number; serverErasePending: boolean; healthImportSince: string | null }>
  /** The pending erase: the same id with every try, the epoch the phone knew and the time at the tap; null when nothing is pending. */
  pendingRequest: () => Promise<PendingHealthErase | null>
  /**
   * In one write: the later of the local and given import floor, and the epoch, never a lower one than stored. Ends
   * "pending" only when `requestId` is the pending erase's (RF-129).
   */
  recordServerState: (state: { healthEpoch: number; healthImportSince: string | null; requestId?: string }) => Promise<void>
  /** This database got its owner, and the account's erase state is not stored yet (RF-134). */
  isTakeOverPending: () => Promise<boolean>
  /**
   * In one transaction: stores the server's epoch and erase time and removes only what was worked out from Health data
   * from before the erase; what the person entered stays (RF-134). Nothing while an erase of this phone waits.
   */
  takeOverErase: (state: { healthEpoch: number; erasedAt: string | null }) => Promise<unknown>
}

/** The server side of the health erase. `createSupabaseAccountServer` implements it. Methods throw when offline. */
export type HealthEraseServer = {
  /**
   * `erase_my_health_data`: returns the epoch this request made. The server runs an id once; a repeat deletes nothing and
   * gets the same epoch, even when another phone's erase has raised it since (RF-129). When a later erase ran while this
   * one waited, it deletes nothing and returns `knownEpoch`: the next sync then follows that erase (RF-132).
   */
  erase: (request: HealthEraseRequest) => Promise<number>
  /** `health_erase_status()`: epoch 0 and `erasedAt` null before any erase. */
  status: () => Promise<{ healthEpoch: number; erasedAt: string | null }>
}

export type AccountDeletionPendingStep = 'revenuecat' | 'apple' | 'auth'

/** The `delete-account` and `account-deletion-status` edge functions. Throw `AccountDataError`. */
export type AccountDeletionServer = {
  /**
   * `receiptHash`: the SHA-256 of the stored receipt (architecture 5.4.1). Throws `auth` (401), `server` (503 or another
   * 4xx: nothing was deleted), `offline` (no answer) or `unanswered` (another 5xx or an unreadable answer: it may have run).
   */
  deleteAccount: (input: {
    appleAuthorizationCode: string | null
    receiptHash?: string | null
  }) => Promise<{ pending: readonly AccountDeletionPendingStep[] }>
  /**
   * With the session, before the delete is sent: records the receipt's SHA-256 with the signed-in account (Dr. Fatima's
   * ruling 7.4 E), so the status can later tell "account still there" from "account gone". Throws `cap` (the server
   * refused a new hash above its 20 per account: retrying can't help), `auth`, `server`, `offline` or `response`.
   */
  registerDeletion: (receiptHash: string) => Promise<void>
  /**
   * "Keep my account": with the session, removes this phone's own registration by hash (`cancel_account_deletion`, the
   * caller's rows only). Throws `auth` (no session), `server`, `offline` or `response`.
   */
  cancelDeletion: (receiptHash: string) => Promise<void>
  /**
   * Needs no session. `deleted`, `pending` (registered, the account is there, nothing deleted) or `not_found` (the
   * account's data is gone). Throws `offline` (no answer) or `unanswered` (5xx or an unreadable answer).
   */
  deletionStatus: (receipt: string) => Promise<'deleted' | 'pending' | 'not_found'>
}

/**
 * `unanswered`: an answer that doesn't say whether the request ran (a gateway 5xx, an unreadable body). `receipt`: the
 * deletion receipt could not be made or saved, so nothing was sent. `cap`: the server refused to register another
 * deletion receipt for this account (20 at most): nothing was sent, and "Try again" would only be refused again
 * (Dr. Fatima: no Try again loop), so the app shows no Try again for it.
 */
export type AccountDataErrorKind = 'offline' | 'auth' | 'server' | 'response' | 'cancelled' | 'unanswered' | 'receipt' | 'cap'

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

const ageOf = (requestedAt: string | null, now: Date): number | null => {
  const age = requestedAt === null ? Number.NaN : now.getTime() - Date.parse(requestedAt)
  return Number.isFinite(age) ? age : null
}

const sendPendingErases = async ({ local, now }: HealthEraseDeps, server: HealthEraseServer): Promise<PendingHealthEraseOutcome> => {
  let outcome: PendingHealthEraseOutcome = 'nothingPending'
  // Again when the person asked once more while this one was on its way: that is a request of its own.
  for (let request = await local.pendingRequest(); request !== null; request = await local.pendingRequest()) {
    const { requestId, knownEpoch, requestedAt, isCarried } = request
    let epoch: number
    try {
      epoch = await server.erase({ requestId, knownEpoch, ageMs: ageOf(requestedAt, now()) })
    } catch {
      return 'failed'
    }
    // The erase is done; the time only makes the floor more exact, so a failure here keeps the phone's own time.
    const status = await server.status().catch(() => null)
    // A database newer than the request takes the current epoch: following a later erase would delete what the person
    // entered in the new setup (RF-132, Dr. Fatima). Not without the status: the next try sends the same id again.
    if (isCarried && status === null) return 'failed'
    const healthEpoch = isCarried ? Math.max(epoch, status?.healthEpoch ?? 0) : epoch
    await local.recordServerState({ healthEpoch, healthImportSince: status?.erasedAt ?? null, requestId })
    outcome = 'done'
  }
  return outcome
}

// The last erase call per server: a phone sends one at a time (RF-129). The screen, a sync pass and a Health read can ask
// at once; whoever waited finds nothing left to send.
const lastEraseCall = new WeakMap<HealthEraseServer, Promise<unknown>>()

/**
 * Finishes a health erase the server has not done yet. Every sync pass calls it first (`createHealthEraseAwareSync`):
 * while it answers `failed`, only consent answers and the country are sent (RF-136), and nothing is pulled, or a pull
 * could bring the deleted rows back.
 */
export const completePendingHealthErase = async (deps: HealthEraseDeps): Promise<PendingHealthEraseOutcome> => {
  const { local, server } = deps
  if (!server) return (await local.getState()).serverErasePending ? 'failed' : 'nothingPending'
  const send = () => sendPendingErases(deps, server)
  const call = (lastEraseCall.get(server) ?? Promise.resolve()).then(send, send)
  lastEraseCall.set(server, call)
  return call
}

/**
 * "Delete my health information" (two-step screen, then this). Erases the phone first, in one transaction, then the
 * server. Works with the health consent on or off. Does not touch the account, settings or consent records. Rejects only
 * when the phone erased nothing: what fails after that leaves the server part `pending` (RF-184).
 */
export const deleteHealthData = async (deps: HealthEraseDeps): Promise<DeleteHealthDataResult> => {
  const at = deps.now().toISOString()
  await deps.local.erase({ at, serverErasePending: deps.server !== null })
  // `nothingPending` with an account: a sync pass sent it first. `failed` without a server: the database got its owner
  // while the erase waited for a sign-in, and the next pass sends it.
  const outcome = await completePendingHealthErase(deps).catch(() => (deps.server === null ? 'nothingPending' : 'failed'))
  const state = await deps.local.getState().catch(() => null)
  return {
    status: 'erased',
    server: outcome === 'failed' ? 'pending' : deps.server === null ? 'noAccount' : 'erased',
    healthImportSince: state?.healthImportSince ?? at,
    healthEpoch: state?.healthEpoch ?? 0,
  }
}

/**
 * Another phone erased (sync answered `health_erased` with the server's epoch, E4): erase here too, without the pending
 * flag (the server is already done), with the epoch in the same transaction, so one erase is followed once (RF-131). The
 * server's erase time is stored after it; if that fails, `readHealthImportFloor` asks again before every Health read. This phone's own pending erase goes
 * first: when it ran on the server after the other one, what was added here since the tap stays (RF-129); when the server
 * skipped it, this phone still follows (RF-132). False while the server has not taken it.
 */
export const followHealthErase = async (deps: HealthEraseDeps, serverEpoch: number): Promise<boolean> => {
  if ((await completePendingHealthErase(deps)) === 'failed') return false
  if ((await deps.local.getState()).healthEpoch >= serverEpoch) return true
  await deps.local.erase({ at: deps.now().toISOString(), serverErasePending: false, followedEpoch: serverEpoch })
  const status = deps.server ? await deps.server.status().catch(() => null) : null
  // Only the epoch erased for: a higher one in the status is an erase this phone has not followed yet.
  if (status) await deps.local.recordServerState({ healthEpoch: serverEpoch, healthImportSince: status.erasedAt })
  return true
}

/**
 * A phone whose database never belonged to this account before takes over the account's erase, so entries from before the
 * sign-in are not erased (RF-134). After any erase of its own, before the first sync or Health read. False while the
 * server can't be asked: then nothing may sync.
 */
const takeOverEarlierErase = async ({ local, server }: HealthEraseDeps): Promise<boolean> => {
  if (!server || !(await local.isTakeOverPending())) return true
  const status = await server.status().catch(() => null)
  if (status === null) return false
  await local.takeOverErase(status)
  return true
}

export type HealthImportFloor =
  | { canReadHealth: true; healthImportSince: string | null }
  /** The server could not be asked, or has not taken this phone's own erase: read no Health data yet (a deleted day must never come back). */
  | { canReadHealth: false; reason: 'offline' }

/**
 * Before the first Apple Health or Health Connect read after a sign-in (new phone, reinstall, account switch) and on
 * app open when signed in: the import floor is the later of the phone's and the server's (decision 53, R3/R4). If the
 * server's epoch is ahead, this phone erases first (`followHealthErase`). A pending erase of its own is finished before
 * that (RF-129). A phone new to the account takes the server's erase over instead (RF-134). Without an account, the
 * phone's floor only.
 */
export const readHealthImportFloor = async (deps: HealthEraseDeps): Promise<HealthImportFloor> => {
  if (!deps.server) return { canReadHealth: true, healthImportSince: (await deps.local.getState()).healthImportSince }
  if ((await completePendingHealthErase(deps)) === 'failed') return { canReadHealth: false, reason: 'offline' }
  const local = await deps.local.getState()
  let status: { healthEpoch: number; erasedAt: string | null }
  try {
    status = await deps.server.status()
  } catch {
    return { canReadHealth: false, reason: 'offline' }
  }
  if (await deps.local.isTakeOverPending()) {
    await deps.local.takeOverErase(status)
    // Another erase of this phone came in between, and it is sent first.
    if (await deps.local.isTakeOverPending()) return { canReadHealth: false, reason: 'offline' }
  } else if (status.healthEpoch > local.healthEpoch) {
    if (!(await followHealthErase(deps, status.healthEpoch))) return { canReadHealth: false, reason: 'offline' }
  } else if (status.erasedAt !== null && laterOf(local.healthImportSince, status.erasedAt) !== local.healthImportSince) {
    await deps.local.recordServerState({ healthEpoch: local.healthEpoch, healthImportSince: status.erasedAt })
  }
  const after = await deps.local.getState()
  return { canReadHealth: true, healthImportSince: laterOf(after.healthImportSince, status.erasedAt) }
}

/** `blocked`: an erase of this phone has not reached the server, or an erase to take over could not be read (RF-134). */
export type HealthEraseAwareSyncResult = SyncRunResult | { status: 'blocked'; reason: 'healthErasePending' }

type EraseAnswer = { status: 'known' } | { status: 'unanswered'; error: unknown } | { status: 'blocked' }

/**
 * Asks whether the account's health data was erased on another phone, and follows that erase (RF-161). For a pass without
 * health tables, which the server never answers with `health_erased`. After any erase of this phone. A phone new to the
 * account takes the erase over instead (RF-134).
 */
const learnOfErase = async (deps: HealthEraseDeps): Promise<EraseAnswer> => {
  const { local, server } = deps
  if (!server) return { status: 'known' }
  let status: { healthEpoch: number; erasedAt: string | null }
  try {
    status = await server.status()
  } catch (error) {
    return { status: 'unanswered', error }
  }
  if (await local.isTakeOverPending()) {
    await local.takeOverErase(status)
    // Another erase of this phone came in between, and it is sent first.
    return { status: (await local.isTakeOverPending()) ? 'blocked' : 'known' }
  }
  return { status: (await followHealthErase(deps, status.healthEpoch)) ? 'known' : 'blocked' }
}

/** What waits here goes up, but nothing is fetched: a newer "yes" could turn health on over the old copy (Dr. Fatima, RF-161). */
const sendWithoutFetching = async (sendOnly: SyncClient, error: unknown): Promise<SyncRunResult> => {
  const sent = await sendOnly.sync()
  return sent.status === 'failed' ? sent : { ...sent, status: 'failed', phase: 'pull', table: 'user_settings', error }
}

export type HealthEraseAwareSyncOptions = {
  isOutdatedPass?: (error: unknown) => boolean
  sendOnly?: SyncClient
  hasHealthTables?: boolean
}

// A pass runs again at most this often because of an erase or a followed restore; the next pass goes on from there.
const maxEraseFollowUps = 2

/**
 * Wraps the sync client with the health-erase rules (F15 5.3): a pending server erase runs first and blocks the pass
 * until it succeeds, and so does an erase to take over (RF-134). A blocked pass runs only `sendOnly`: the client that
 * sends the waiting consent answers and the country, has nothing to pull, and may begin while an erase waits (RF-136,
 * Dr. Fatima). The pass runs again, at most twice, after a `health_erased` answer (this phone erases first) and
 * when the client's storage stopped it: `isOutdatedPass` tells that error, for an erase on this phone (RF-131) or a restore
 * of the server that another pass followed (architecture 5.3.12). Give
 * the client `beforeRun`, and the transport the health epoch saved there.
 *
 * `hasHealthTables` false, for a client that syncs only the consents and the country: every run first asks for another
 * phone's erase (RF-161). Without an answer only `sendOnly` runs, and the pass counts as failed, so it is tried again.
 */
export const createHealthEraseAwareSync = (
  client: SyncClient,
  deps: HealthEraseDeps,
  { isOutdatedPass = () => false, sendOnly, hasHealthTables = true }: HealthEraseAwareSyncOptions = {},
) => {
  // Whether the sending worked or not, the erase still waits.
  const blocked = async (): Promise<HealthEraseAwareSyncResult> => {
    try {
      await sendOnly?.sync()
    } catch (error) {
      // Another tap on "Delete" during the sending: what was not confirmed is sent again by the next pass.
      if (!isOutdatedPass(error)) throw error
    }
    return { status: 'blocked', reason: 'healthErasePending' }
  }
  const sync = async (): Promise<HealthEraseAwareSyncResult> => {
    for (let followUps = 0; ; followUps += 1) {
      if ((await completePendingHealthErase(deps)) === 'failed') return blocked()
      const erase: EraseAnswer = hasHealthTables ? { status: (await takeOverEarlierErase(deps)) ? 'known' : 'blocked' } : await learnOfErase(deps)
      if (erase.status === 'blocked') return blocked()
      let result: SyncRunResult
      try {
        result = sendOnly && erase.status === 'unanswered' ? await sendWithoutFetching(sendOnly, erase.error) : await client.sync()
      } catch (error) {
        if (followUps === maxEraseFollowUps || !isOutdatedPass(error)) throw error
        continue
      }
      const epoch = result.status === 'failed' ? healthErasedEpoch(result.error) : null
      if (epoch === null || followUps === maxEraseFollowUps) return result
      if (!(await followHealthErase(deps, epoch))) return blocked()
    }
  }
  return { sync }
}

// Delete my account ------------------------------------------------------------------------------------------------------

/**
 * The deletion receipt (architecture 5.4.1). With it, `deleteAccount` follows the phone decision table: a receipt is
 * saved before the first request, and "Try again" asks `account-deletion-status` first, so a retry works after the
 * token expired. Without it, `deleteAccount` behaves as before (no receipt, no status call).
 */
export type AccountDeletionReceiptDeps = {
  store: DeletionReceiptStore
  crypto: DeletionReceiptCrypto
  /**
   * The account this deletion is for: the database's bound owner (`syncedUserId`), or the signed-in user while the
   * database has no owner yet. Null with neither. A stored receipt for any other account is dropped without a call.
   */
  owner: string | null
  now: () => Date
  /** The one session refresh before a wipe on `not_found` (C2). See `RefreshSession`. */
  refreshSession: RefreshSession
}

/**
 * Refreshes the phone's session once (supabase-js `refreshSession`). `refreshed` with the session's user id when it
 * worked; `refused` when Auth refused it; `noSession` when there is none; `noAnswer` on a network error. A refresh for a
 * user other than the bound owner counts as `noSession` (it proves nothing about the owner's account).
 */
/** The limit for the status call and the session refresh, at start and on "Try again" (5 s). */
const deletionStatusTimeoutMs = 5000

export type RefreshSession = () => Promise<{ status: 'refreshed'; userId: string } | { status: 'refused' | 'noSession' | 'noAnswer' }>

const sessionCheckOf = async (refresh: RefreshSession, owner: string, timeoutMs?: number): Promise<SessionCheck> => {
  const attempt = (async (): Promise<SessionCheck> => {
    try {
      const result = await refresh()
      if (result.status !== 'refreshed') return result.status
      return result.userId === owner ? 'refreshed' : 'noSession'
    } catch {
      return 'noAnswer'
    }
  })()
  if (timeoutMs === undefined) return attempt
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<SessionCheck>((resolve) => {
    timer = setTimeout(() => resolve('noAnswer'), timeoutMs)
  })
  const result = await Promise.race([attempt, timeout])
  clearTimeout(timer)
  return result
}

export type DeleteAccountDeps = {
  /**
   * Null when there is no account (phone-only beta): only the phone wipe runs. With `receipts`, give the server
   * whenever the database has an owner, signed in or not (E23): a bound owner without a server is `failed` (auth),
   * never a "no account" wipe.
   */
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
  receipts?: AccountDeletionReceiptDeps
}

export type DeleteAccountResult =
  /** Done. `serverPending`: steps the server retries by itself (RevenueCat, Apple, auth); the data is already gone. */
  | { status: 'deleted'; serverPending: readonly AccountDeletionPendingStep[] }
  /** The Apple sheet was closed: nothing changed. */
  | { status: 'cancelled' }
  /** "Connect to the internet to delete your account": nothing changed (E9). */
  | { status: 'offline' }
  /**
   * The server refused or failed, or the receipt could not be saved: nothing was deleted. The user can try again, except
   * for `cap` (the server's limit of 20 deletion receipts per account): trying again is refused the same way.
   */
  | { status: 'failed'; reason: 'auth' | 'server' | 'receipt' | 'cap' }
  /**
   * With receipts only: the request went out and it is not known whether it ran (no answer; or a retry refused with 401
   * after the session went). The receipt stays; "Try again" and the next app start ask the status endpoint.
   * `signInToFinish`: only when the status had just confirmed the account exists (`pending`, or `not_found` with a
   * session refresh that worked) and the resend got 401: the delete did not run and needs a new sign-in (Dr. Fatima's
   * receipt check, section 3: "Sign in again to finish deleting your account"). Absent on every other unknown.
   */
  | { status: 'unknown'; signInToFinish?: true }

const deleteAnswerOf = (error: unknown): DeleteAccountAnswer => {
  if (error instanceof AccountDataError && error.kind === 'auth') return 'unauthorized'
  if (error instanceof AccountDataError && error.kind === 'server') return 'failed'
  // offline, unanswered, response, or anything unexpected: it may have run.
  return 'noAnswer'
}

const statusAnswerOf = async (server: Pick<AccountDeletionServer, 'deletionStatus'>, receipt: string): Promise<DeletionStatusAnswer> => {
  try {
    const status = await server.deletionStatus(receipt)
    if (status === 'deleted' || status === 'pending') return status
    return 'notFound'
  } catch {
    return 'noAnswer'
  }
}

/** The `failed` reason for an error that sent nothing. */
const failedReasonOf = (error: unknown): 'auth' | 'server' | 'cap' => {
  if (error instanceof AccountDataError && (error.kind === 'auth' || error.kind === 'cap')) return error.kind
  return 'server'
}

/** A failed remove is harmless: the next start drops a receipt whose account no longer owns the database. */
const removeReceipt = (store: DeletionReceiptStore) => store.remove().catch(() => undefined)

/** The stored receipt when it is this account's; one for another account is removed (never used, never sent). */
const ownReceipt = async (receipts: Pick<AccountDeletionReceiptDeps, 'store' | 'owner'>) => {
  const stored = await receipts.store.read().catch(() => null)
  if (stored === null) return null
  if (receipts.owner === null || stored.userId !== receipts.owner) {
    await removeReceipt(receipts.store)
    return null
  }
  return stored
}

/**
 * True only when the receipt is known to be older than `deletionReceiptSettledMs`. An unreadable `createdAt` or one in
 * the future (the clock moved back) is not settled, so a request that may still be running is never called final.
 */
const isSettled = (stored: StoredDeletionReceipt, now: Date): boolean => {
  const createdAt = Date.parse(stored.createdAt)
  if (Number.isNaN(createdAt)) return false
  return now.getTime() - createdAt > deletionReceiptSettledMs
}

const deleteAccountWithReceipt = async (
  deps: DeleteAccountDeps,
  receipts: AccountDeletionReceiptDeps,
  { removeAfterWipe }: { removeAfterWipe: boolean },
): Promise<DeleteAccountResult> => {
  const { server } = deps
  const owner = receipts.owner
  const wipe = async (pending: readonly AccountDeletionPendingStep[]): Promise<DeleteAccountResult> => {
    await deps.wipe()
    if (removeAfterWipe) await removeReceipt(receipts.store)
    return { status: 'deleted', serverPending: pending }
  }
  if (!server) {
    // "No account" must mean no account (E23): a database with an owner has a server copy.
    return owner === null ? wipe([]) : { status: 'failed', reason: 'auth' }
  }
  if (owner === null) return { status: 'failed', reason: 'auth' }

  const send = async (receiptHash: string, attempt: 'first' | 'retry', appleAuthorizationCode: string | null): Promise<DeleteAccountResult> => {
    let pending: readonly AccountDeletionPendingStep[] = []
    let answer: DeleteAccountAnswer = 'deleted'
    try {
      ;({ pending } = await server.deleteAccount({ appleAuthorizationCode, receiptHash }))
    } catch (error) {
      answer = deleteAnswerOf(error)
    }
    const decision = decideAccountDeletion({ kind: 'deleteAnswered', attempt, answer })
    if (decision === 'wipe') return wipe(pending)
    if (decision === 'failed') {
      // Step 1 rolled back or never ran: the hash was never recorded, so the receipt can go.
      await removeReceipt(receipts.store)
      return { status: 'failed', reason: answer === 'unauthorized' ? 'auth' : 'server' }
    }
    // A retry is only sent after the status confirmed the account exists; a 401 then means the session is gone.
    if (attempt === 'retry' && answer === 'unauthorized') return { status: 'unknown', signInToFinish: true }
    return { status: 'unknown' }
  }

  const appleCode = async (): Promise<string | null | 'cancelled'> => {
    if (!deps.appleReauthorize) return null
    return (await deps.appleReauthorize()) ?? 'cancelled'
  }

  const stored = await ownReceipt(receipts)
  if (stored) {
    // A request went out before: the status decides. Offline, it stays unknown (that request may have run).
    if (!(await deps.isOnline())) return { status: 'unknown' }
    const answer = await statusAnswerOf(server, stored.receipt)
    const settled = isSettled(stored, receipts.now())
    let decision = decideAccountDeletion({ kind: 'statusAnswered', trigger: 'retry', answer, settled })
    if (decision === 'checkSession') {
      const session = await sessionCheckOf(receipts.refreshSession, owner, deletionStatusTimeoutMs)
      decision = decideAccountDeletion({ kind: 'sessionChecked', trigger: 'retry', session })
    }
    if (decision === 'wipe') return wipe([])
    if (decision !== 'sendDelete' && decision !== 'registerAndSend') return { status: 'unknown' }
    const receiptHash = await deletionReceiptHash(stored.receipt, receipts.crypto)
    if (decision === 'registerAndSend') {
      try {
        // Idempotent on the server: the same hash again, before the delete (C1, C2).
        await server.registerDeletion(receiptHash)
      } catch (error) {
        // The account exists and its registration is gone; the cap refused it again, so no delete was sent and none
        // can be: nothing was changed (true), and the receipt goes so "Try again" does not loop.
        if (error instanceof AccountDataError && error.kind === 'cap') {
          await removeReceipt(receipts.store)
          return { status: 'failed', reason: 'cap' }
        }
        return { status: 'unknown' }
      }
    }
    const code = await appleCode()
    if (code === 'cancelled') return { status: 'cancelled' }
    return send(receiptHash, 'retry', code)
  }

  if (!(await deps.isOnline())) return { status: 'offline' }
  const code = await appleCode()
  if (code === 'cancelled') return { status: 'cancelled' }
  let receiptHash: string
  try {
    const receipt = await createDeletionReceipt(receipts.crypto)
    receiptHash = await deletionReceiptHash(receipt, receipts.crypto)
    await receipts.store.save({ receipt, userId: owner, createdAt: receipts.now().toISOString() })
  } catch {
    // The receipt could not be made or saved: nothing is sent (decision table, first row: `failed`, which is true).
    return { status: 'failed', reason: 'receipt' }
  }
  try {
    // Registered with the live account before the delete (ruling 7.4 E): from here on, `not_found` means "gone".
    await server.registerDeletion(receiptHash)
  } catch (error) {
    // Not registered, so no delete is sent and the receipt goes: nothing was changed (true).
    await removeReceipt(receipts.store)
    if (error instanceof AccountDataError && error.kind === 'offline') return { status: 'offline' }
    return { status: 'failed', reason: failedReasonOf(error) }
  }
  return send(receiptHash, 'first', code)
}

/**
 * "Delete my account" (two-step screen, then this). Server first, then the phone (F15 6). With `receipts`, the phone
 * decision table of architecture 5.4.1 (`decideAccountDeletion`); the receipt is removed after the wipe.
 */
export const deleteAccount = async (deps: DeleteAccountDeps): Promise<DeleteAccountResult> => {
  if (deps.receipts) return deleteAccountWithReceipt(deps, deps.receipts, { removeAfterWipe: true })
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
 * `offline` (nothing changed), `unknown` (with receipts only: it may have run; keep the receipt, offer "Try again").
 * Throws `AccountDataError` when nothing was deleted for another reason: `cancelled` (the Apple sheet was closed),
 * `auth`, `server`, `receipt` or `cap` (the receipt limit: show no "Try again"). With receipts the receipt is NOT removed here: the app removes it after its own wipe
 * (`DeletionReceiptStore.remove`, after the wipe marker is cleared).
 */
export const deleteAccountOnServer = async (
  deps: Omit<DeleteAccountDeps, 'wipe'>,
): Promise<'deleted' | 'noAccount' | 'offline' | 'unknown'> => {
  const noWipe = async () => undefined
  const result = deps.receipts
    ? await deleteAccountWithReceipt({ ...deps, wipe: noWipe }, deps.receipts, { removeAfterWipe: false })
    : await deleteAccount({ ...deps, wipe: noWipe })
  if (deps.server === null && result.status === 'deleted') return 'noAccount'
  if (result.status === 'deleted' || result.status === 'offline' || result.status === 'unknown') return result.status
  throw new AccountDataError(result.status === 'cancelled' ? 'cancelled' : result.reason)
}

/**
 * `deleteAccountOnServer` with the `unknown` result as an object, so the app can see `signInToFinish` (Hirao, 5.4.2:
 * the unknown state then offers "Sign in again to finish deleting your account"). Same throws as deleteAccountOnServer.
 */
export const deleteAccountOnServerResult = async (
  deps: Omit<DeleteAccountDeps, 'wipe'>,
): Promise<{ status: 'deleted' | 'noAccount' | 'offline' } | { status: 'unknown'; signInToFinish: boolean }> => {
  if (!deps.receipts) {
    const status = await deleteAccountOnServer(deps)
    return status === 'unknown' ? { status, signInToFinish: false } : { status }
  }
  const result = await deleteAccountWithReceipt({ ...deps, wipe: async () => undefined }, deps.receipts, { removeAfterWipe: false })
  if (deps.server === null && result.status === 'deleted') return { status: 'noAccount' }
  if (result.status === 'deleted' || result.status === 'offline') return { status: result.status }
  if (result.status === 'unknown') return { status: 'unknown', signInToFinish: result.signInToFinish === true }
  throw new AccountDataError(result.status === 'cancelled' ? 'cancelled' : result.reason)
}

export type AccountDeletionStartCheck =
  /** No receipt stored: nothing to check. */
  | 'noReceipt'
  /** A receipt for another account (or a database with no owner): removed without a call. */
  | 'droppedOtherAccount'
  /**
   * The status said `deleted`, or `not_found` (the account's data is gone, by this request or another phone) and the
   * one session refresh was refused or there was no session: the phone was wiped, then the receipt removed. Show
   * `deletedNotice` once, then onboarding (Welcome).
   */
  | 'deleted'
  /**
   * It can't be told yet: no answer, a time-out, no server, or `pending` for a receipt of 1 hour or less (the request
   * may still be running). Start as normal; the receipt stays, so "Delete my account" still opens at unknown.
   */
  | 'notDeleted'
  /**
   * `pending` for a receipt older than 1 hour, or `not_found` while a session refresh for the owner still works (C2):
   * the account still exists and the delete did not run. Start with the data
   * and the receipt kept, and show the unknown state again (`unknownBody`); "Try again" sends the delete again with the
   * same receipt. Never kept silently (Dr. Fatima's ruling 7.4 E).
   */
  | 'stillPending'

/**
 * The app-start check (architecture 5.4.1; E22), and the foreground check after Not now (5.4.2 section 6): once per
 * start when a receipt is stored, after the wipe-marker check and before the scheduler's first pass. `owner` is the
 * database's bound owner (`syncedUserId`), never the session's user. The status call is limited to `timeoutMs`
 * (default 5 s); on time-out the app starts as normal. `now` dates the 1-hour rule: `pending` for an older receipt is
 * final (`stillPending`), for a younger one it can't be told yet (`notDeleted`). The receipt is removed only after a
 * wipe, or when it belongs to another account; this check never drops it otherwise.
 */
export const finishAccountDeletionOnStart = async (deps: {
  server: Pick<AccountDeletionServer, 'deletionStatus'> | null
  receipts: Pick<AccountDeletionReceiptDeps, 'store' | 'owner' | 'refreshSession'>
  wipe: () => Promise<void>
  now: () => Date
  timeoutMs?: number
}): Promise<AccountDeletionStartCheck> => {
  const stored = await deps.receipts.store.read().catch(() => null)
  if (stored === null) return 'noReceipt'
  if (deps.receipts.owner === null || stored.userId !== deps.receipts.owner) {
    await removeReceipt(deps.receipts.store)
    return 'droppedOtherAccount'
  }
  if (!deps.server) return 'notDeleted'
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), deps.timeoutMs ?? deletionStatusTimeoutMs)
  })
  const server = deps.server
  const answer = await Promise.race([statusAnswerOf(server, stored.receipt), timeout.then((): DeletionStatusAnswer => 'noAnswer')])
  clearTimeout(timer)
  const settled = isSettled(stored, deps.now())
  let decision = decideAccountDeletion({ kind: 'statusAnswered', trigger: 'appStart', answer, settled })
  if (decision === 'checkSession') {
    // The same limit again for the refresh: on time-out the app starts as normal and nothing is wiped.
    const session = await sessionCheckOf(deps.receipts.refreshSession, stored.userId, deps.timeoutMs ?? deletionStatusTimeoutMs)
    decision = decideAccountDeletion({ kind: 'sessionChecked', trigger: 'appStart', session })
  }
  if (decision === 'stillPending') return 'stillPending'
  if (decision !== 'wipe') return 'notDeleted'
  await deps.wipe()
  await removeReceipt(deps.receipts.store)
  return 'deleted'
}

/**
 * Whether a delete is pending on this phone (architecture 5.4.2 sections 3 and 6): true only when a receipt is stored
 * for `owner`, the database's bound owner. The stored receipt is the marker: it exists only after a confirmed delete
 * was sent and the phone does not yet know the result. A receipt for another account (or with no owner) is removed and
 * gives false, as in `deleteAccount`. No network call. A failed read gives false (the same as `deleteAccount`'s
 * own read, which then starts a new delete).
 */
export const hasPendingAccountDeletion = async (receipts: Pick<AccountDeletionReceiptDeps, 'store' | 'owner'>): Promise<boolean> =>
  (await ownReceipt(receipts)) !== null

/**
 * The pending delete on this phone and its age (Hirao's ruling on #163): `none` (no receipt for `owner`, as
 * `hasPendingAccountDeletion` false), `young` (a receipt of 1 hour or less, or with an unreadable `createdAt`: its
 * request may still be running, so the app hides "Keep my account", which would only answer `unknown` then) or
 * `settled` (older than 1 hour: "Keep my account" can cancel). The same `isSettled` rule as the start check and
 * `keepAccount`. No network call; a receipt for another account is removed, as in `hasPendingAccountDeletion`.
 */
export type PendingAccountDeletion = 'none' | 'young' | 'settled'

export const pendingAccountDeletion = async (
  receipts: Pick<AccountDeletionReceiptDeps, 'store' | 'owner' | 'now'>,
): Promise<PendingAccountDeletion> => {
  const stored = await ownReceipt(receipts)
  if (stored === null) return 'none'
  return isSettled(stored, receipts.now()) ? 'settled' : 'young'
}

/**
 * What "Keep my account" found (architecture 5.4.2 section 8a). `noReceipt`: nothing was pending for this owner.
 * `cancelled`: the account is there; the local receipt and this phone's server registration were removed. `localOnly`:
 * the account is there and the local receipt was removed, but the cancel call failed, so the server row stays
 * harmlessly (it goes with the account if the account is ever deleted, and no phone holds its receipt any more).
 * `deleted`: the first request had already deleted the account, so the phone was wiped and the receipt removed: show
 * `deletedNotice` once, then onboarding, never a "kept" toast. `unknown`: it can't be told yet (offline, no server, no
 * answer, a time-out, or `pending` for a receipt of 1 hour or less, whose request may still be running): nothing
 * changed and the receipt stays, shown as the unknown state (ruling 7.4 E: a deleted account's data must never stay on
 * the phone silently).
 */
export type KeepAccountResult = 'noReceipt' | 'cancelled' | 'localOnly' | 'deleted' | 'unknown'

/**
 * "Keep my account" (Dr. Fatima, receipt check section 5; architecture 5.4.2 section 8a; ruling 7.4 E): the person
 * stops a pending delete. It asks `account-deletion-status` once first (5 s limit), because the first request may
 * already have deleted the account:
 * - `deleted`, or `not_found` with the one session refresh refused or no session (C2): the account is gone; the
 *   existing wipe runs, then the receipt goes (`deleted`).
 * - `pending` for a receipt older than 1 hour (the start check's settled rule), or `not_found` while the refresh still
 *   works for the owner: the account is there and the delete did not run; cancel this phone's registration and
 *   remove the receipt (`cancelled`, or `localOnly` if the cancel call fails).
 * - `pending` for a receipt of 1 hour or less: the first request may still be running, and a cancel now would drop
 *   the receipt the start check needs if it then deletes the account. Nothing changes (`unknown`).
 * - Offline, no server, no answer, a time-out, or a refresh with no answer: nothing changes, the receipt stays
 *   (`unknown`).
 */
export const keepAccount = async (deps: {
  server: Pick<AccountDeletionServer, 'cancelDeletion' | 'deletionStatus'> | null
  receipts: Pick<AccountDeletionReceiptDeps, 'store' | 'owner' | 'crypto' | 'refreshSession' | 'now'>
  isOnline: () => Promise<boolean>
  /** The account-delete wipe, as `finishAccountDeletionOnStart` takes it. */
  wipe: () => Promise<void>
  timeoutMs?: number
}): Promise<KeepAccountResult> => {
  const stored = await ownReceipt(deps.receipts)
  if (stored === null) return 'noReceipt'
  const server = deps.server
  if (!server || !(await deps.isOnline())) return 'unknown'

  const timeoutMs = deps.timeoutMs ?? deletionStatusTimeoutMs
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<DeletionStatusAnswer>((resolve) => {
    timer = setTimeout(() => resolve('noAnswer'), timeoutMs)
  })
  const answer = await Promise.race([statusAnswerOf(server, stored.receipt), timeout])
  clearTimeout(timer)
  if (answer === 'noAnswer') return 'unknown'
  if (answer === 'pending' && !isSettled(stored, deps.receipts.now())) return 'unknown'

  let gone = answer === 'deleted'
  if (answer === 'notFound') {
    const session = await sessionCheckOf(deps.receipts.refreshSession, stored.userId, timeoutMs)
    if (session === 'noAnswer') return 'unknown'
    gone = session === 'refused' || session === 'noSession'
  }
  if (gone) {
    await deps.wipe()
    await removeReceipt(deps.receipts.store)
    return 'deleted'
  }

  const cancelled = await deletionReceiptHash(stored.receipt, deps.receipts.crypto)
    .then((hash) => server.cancelDeletion(hash))
    .then(
      () => true,
      () => false,
    )
  await removeReceipt(deps.receipts.store)
  return cancelled ? 'cancelled' : 'localOnly'
}

/** The two calls the F15 screens take by injection (apps/mobile `privacyDeletionServices`). */
export type PrivacyDeletionServices = {
  /** Resolves once the phone's health data is gone (the server part may still be pending: E2). Throws when nothing was deleted. */
  deleteHealthData: () => Promise<void>
  deleteAccountOnServer: () => Promise<'deleted' | 'noAccount' | 'offline' | 'unknown'>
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
export type EdgeFunctionCaller = (
  name: 'delete-account' | 'account-deletion-status' | 'export-data',
  body: Record<string, unknown>,
) => Promise<{ status: number; data: unknown }>

const pendingSteps: ReadonlySet<string> = new Set<AccountDeletionPendingStep>(['revenuecat', 'apple', 'auth'])

const rpcValue = async (
  rpc: RpcCaller,
  fn: 'erase_my_health_data' | 'health_erase_status' | 'register_account_deletion' | 'cancel_account_deletion',
  args: Record<string, unknown> = {},
): Promise<unknown> => {
  let response: Awaited<ReturnType<RpcCaller>>
  try {
    response = await rpc(fn, args)
  } catch {
    throw new AccountDataError('offline')
  }
  if (response.error) {
    // 54000: the 20-receipt limit, raised by register_account_deletion (Hirao re-review). Final, not a server fault.
    if (fn === 'register_account_deletion' && response.error.code === '54000') throw new AccountDataError('cap')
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
  erase: async ({ requestId, knownEpoch, ageMs }) => {
    const epoch = await rpcValue(rpc, 'erase_my_health_data', { p_request_id: requestId, p_known_epoch: knownEpoch, p_age_ms: ageMs })
    if (typeof epoch !== 'number' || !Number.isInteger(epoch) || epoch < 0) throw new AccountDataError('response')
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
  deleteAccount: async ({ appleAuthorizationCode, receiptHash }) => {
    let response: { status: number; data: unknown }
    try {
      response = await invoke('delete-account', {
        ...(appleAuthorizationCode ? { appleAuthorizationCode } : {}),
        ...(receiptHash ? { receiptHash } : {}),
      })
    } catch {
      throw new AccountDataError('offline')
    }
    if (response.status === 401) throw new AccountDataError('auth')
    // 503 (step 1 rolled back) and 4xx: nothing was deleted. Any other 5xx (a gateway time-out) may have run.
    if (response.status === 503 || (response.status >= 400 && response.status < 500)) throw new AccountDataError('server')
    const body = response.data as { status?: unknown; pending?: unknown } | null
    if (response.status !== 200 || body?.status !== 'deleted') throw new AccountDataError('unanswered')
    const pending = Array.isArray(body.pending) ? body.pending.filter((step): step is AccountDeletionPendingStep => pendingSteps.has(step)) : []
    return { pending }
  },
  // With the session, before delete-account (ruling 7.4 E). PostgREST takes bytea as '\\x<hex>'.
  registerDeletion: async (receiptHash) => {
    const registered = await rpcValue(rpc, 'register_account_deletion', { p_hash: `\\x${receiptHash}` })
    // false: refused, a new hash above 20 for this account (counted on the server). Nothing is sent: `failed`, `cap`.
    if (registered === false) throw new AccountDataError('cap')
    if (registered !== true) throw new AccountDataError('response')
  },
  cancelDeletion: async (receiptHash) => {
    const removed = await rpcValue(rpc, 'cancel_account_deletion', { p_hash: `\\x${receiptHash}` })
    if (typeof removed !== 'boolean') throw new AccountDataError('response')
  },
  // JWT-free and read-only on the server (architecture 5.4.1): the app's caller must send it without a session too.
  deletionStatus: async (receipt) => {
    let response: { status: number; data: unknown }
    try {
      response = await invoke('account-deletion-status', { receipt })
    } catch {
      throw new AccountDataError('offline')
    }
    const status = (response.data as { status?: unknown } | null)?.status
    if (response.status === 200 && (status === 'deleted' || status === 'pending' || status === 'not_found')) return status
    throw new AccountDataError('unanswered')
  },
})
