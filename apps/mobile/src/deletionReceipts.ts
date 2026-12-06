import { checkInDayFor } from '@tothe100/core-scoring'
import type { SqlDatabase } from '@tothe100/platform-storage'
import {
  createKeyValueDeletionReceiptStore,
  finishAccountDeletionOnStart,
  type AccountDeletionServer,
  type AccountDeletionStartCheck,
  type DeletionReceiptCrypto,
  type DeletionReceiptStore,
  type RefreshSession,
} from '@tothe100/platform-sync'
import { deletePendingShownKey, readBoundOwner, type WipeMarkerStore } from './sync'

// The app's side of the deletion receipt (architecture 5.4.2 sections 1 and 6; platform-sync #142). Everything here
// is injected into platform-sync; the decision table stays there.

/** The crypto port over expo-crypto: 32 random bytes for the receipt, SHA-256 for its hash. */
export const createAppDeletionReceiptCrypto = (expoCrypto: {
  getRandomBytesAsync: (length: number) => Promise<Uint8Array>
  digest: (algorithm: 'SHA-256', data: Uint8Array) => Promise<ArrayBuffer>
}): DeletionReceiptCrypto => ({
  randomBytes: (length) => expoCrypto.getRandomBytesAsync(length),
  sha256: async (data) => new Uint8Array(await expoCrypto.digest('SHA-256', data)),
})

/**
 * The receipt store over secure storage (this device only, not in backups), outside the database because the wipe
 * deletes the database. The wipe removes the key (`removeDeviceSettingsFrom`).
 */
export const createAppDeletionReceiptStore = (secureStore: WipeMarkerStore): DeletionReceiptStore => createKeyValueDeletionReceiptStore(secureStore)

type AuthErrorLike = { name?: string; status?: number } | null

/** The part of supabase-js `auth` the refresh needs. */
export type RefreshableAuth = {
  refreshSession: () => Promise<{ data: { session: { user: { id: string } } | null }; error: AuthErrorLike }>
}

// supabase-js names: no stored session, and a request that never reached Auth.
const noSessionErrors = new Set(['AuthSessionMissingError'])
const networkErrors = new Set(['AuthRetryableFetchError', 'TypeError'])

/**
 * The one session refresh before a wipe on `not_found` (Dr. Fatima C2). Auth refusing the refresh token with a 4xx is
 * `refused`; no stored session is `noSession`; a network failure (thrown, or supabase-js's retryable fetch error,
 * status 0) or an Auth 5xx is `noAnswer`, so nothing is wiped on it. platform-sync compares the user with the bound owner.
 */
export const createRefreshSession =
  (auth: RefreshableAuth): RefreshSession =>
  async () => {
    let result: Awaited<ReturnType<RefreshableAuth['refreshSession']>>
    try {
      result = await auth.refreshSession()
    } catch {
      return { status: 'noAnswer' }
    }
    const { error, data } = result
    if (error) {
      if (noSessionErrors.has(error.name ?? '')) return { status: 'noSession' }
      // Only a real 4xx refusal (an invalid or revoked refresh token) proves the account's session is gone. A 5xx, a
      // status 0 or a network error says nothing, so it is `noAnswer` and nothing is wiped (Dr. Fatima C2).
      const status = error.status ?? 0
      if (networkErrors.has(error.name ?? '') || status < 400 || status >= 500) return { status: 'noAnswer' }
      return { status: 'refused' }
    }
    return data.session ? { status: 'refreshed', userId: data.session.user.id } : { status: 'noSession' }
  }

// ---- The still-pending reminder (5.4.2 section 6; DR-F6) -------------------------------------------------------

/**
 * True when the unknown state has not been shown yet this check-in day (04:00 boundary). Any showing counts, the
 * reminder's or one opened from Me. An unreadable store counts as shown, so a broken store never repeats the reminder.
 */
export const isPendingReminderDue = async (store: Pick<WipeMarkerStore, 'getItem'>, now: Date): Promise<boolean> => {
  const shownOn = await store.getItem(deletePendingShownKey).catch(() => checkInDayFor(now))
  return shownOn !== checkInDayFor(now)
}

/** Records today's showing when the unknown state is shown (not when dismissed), so a crash doesn't bring it back. */
export const recordPendingReminderShown = async (store: Pick<WipeMarkerStore, 'setItem'>, now: Date): Promise<void> => {
  await store.setItem(deletePendingShownKey, checkInDayFor(now)).catch(() => undefined)
}

/** Pathnames of the four tabs' first screens: the only places the reminder may open over (other-screens 3). */
export const tabRootPathnames: readonly string[] = ['/', '/progress', '/family', '/me']

/**
 * Whether the reminder may open now: due from a check, on a tab's first screen, unlocked, and the keyboard down. It
 * never opens over a check-in, sheet, Need help, onboarding or typing; it waits for the next chance instead.
 */
export const canOpenPendingReminder = ({
  pathname,
  isLocked,
  isKeyboardVisible,
}: {
  pathname: string
  isLocked: boolean
  isKeyboardVisible: boolean
}): boolean => tabRootPathnames.includes(pathname) && !isLocked && !isKeyboardVisible

// ---- The app-start check (5.4.2 section 2) ---------------------------------------------------------------------

export type StartReceiptCheckDeps = {
  /** The database just opened, before any store or provider uses it. */
  db: SqlDatabase
  store: DeletionReceiptStore
  /** Only `deletionStatus` is used: the status needs no session (the anon caller). */
  server: Pick<AccountDeletionServer, 'deletionStatus'>
  refreshSession: RefreshSession
  isOnline: () => Promise<boolean>
  /** The account-delete wipe of `db` (nothing runs yet, so no sync to stop). */
  wipe: () => Promise<void>
  /** Sets `deletedNoticeKey`, so onboarding screen 1 says once that the account is deleted. */
  markDeletedNotice: () => Promise<void>
  now: () => Date
  timeoutMs?: number
}

/**
 * Runs inside `openAppDatabase` after the wipe marker and before the database promise resolves (5.4.2 section 2), so
 * nothing ever opens a database that is about to go. No receipt: no call. Offline: skipped, no 5-second wait. Any
 * error before the wipe counts as `notDeleted` and the app starts as normal; an error during the wipe is thrown, so
 * the open fails and its retry finishes the wipe through the marker (with the notice).
 */
export const checkDeletionReceiptOnStart = async (deps: StartReceiptCheckDeps): Promise<AccountDeletionStartCheck> => {
  let isWiping = false
  try {
    if ((await deps.store.read().catch(() => null)) === null) return 'noReceipt'
    if (!(await deps.isOnline())) return 'notDeleted'
    return await finishAccountDeletionOnStart({
      server: deps.server,
      receipts: { store: deps.store, owner: await readBoundOwner(deps.db), refreshSession: deps.refreshSession },
      wipe: async () => {
        isWiping = true
        await deps.wipe()
        await deps.markDeletedNotice()
      },
      now: deps.now,
      timeoutMs: deps.timeoutMs,
    })
  } catch (error) {
    if (isWiping) throw error
    return 'notDeleted'
  }
}
