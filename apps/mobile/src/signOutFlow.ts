import type { UnsyncedChanges } from '@tothe100/platform-sync'
import type { AppSync, SignOutCheck, WipeMode } from './sync'

export type { UnsyncedChanges }

/** How the earlier account signed in, kept on this phone only (`sync_state.syncedProvider`, other-screens 3). */
export type SignInMethod = 'apple' | 'google' | 'email'

/**
 * The steps of signing out and of "Delete the information on this phone" on the account mismatch screen (architecture
 * 5.3.3). `ask`: the confirm sheet, or the mismatch explanation. `confirmDelete`: the mismatch screen's own confirm.
 * `checking`: the last sync pass (at most 15 s). `erasePending`: a "Delete my health information" has not reached the
 * server yet (F15 E2), shown before the counts. `unsynced`: the warning with both counts. `working`: the wipe.
 * `failed`: the check threw, nothing was deleted. `wipeFailed`: the wipe stopped part way; its marker stays, so Try
 * again (or the next start) finishes it.
 */
export type SignOutPhase =
  | { kind: 'ask' }
  | { kind: 'confirmDelete' }
  | { kind: 'checking' }
  | { kind: 'erasePending' }
  | ({ kind: 'unsynced' } & UnsyncedLoss)
  | { kind: 'working' }
  | { kind: 'failed' }
  | { kind: 'wipeFailed' }

/**
 * The part of `AppSync` the flow uses. `signOut` runs the last pass, then answers platform-sync's
 * `countUnsyncedChanges` (architecture 5.3.3, decided 4 Dec, item 2): `pending` (Try again can clear them) and `stuck`
 * (parked, or in a local-only table: only an app update can clear them), and whether a health erase is still pending
 * (the pass runs it first). The wipe keeps a pending erase for the next sign-in on this phone.
 */
export type SignOutSync = Pick<AppSync, 'signOut' | 'wipe'>

/**
 * What a wipe now would lose: both counts, and `heldOnPhone` (onboarding copies held because the health-data consent is
 * off, RF-89 #273; a flag, no count). The mismatch screen never shows `heldOnPhone`: its own warning already says the
 * information on this phone is deleted.
 */
export type UnsyncedLoss = UnsyncedChanges & { heldOnPhone: boolean }

export type SignOutFlowServices = {
  openSync: () => Promise<SignOutSync>
  /** The wipe finished: drop the app's stores (`resetAppServices`) and start again at onboarding screen 1. */
  onWiped: () => void
  /** `keepSession` on the account mismatch screen: the account that just signed in stays signed in. */
  wipeMode?: WipeMode
}

export type SignOutFlow = {
  /** Mismatch screen only: "Delete the information on this phone" opens its confirm. */
  askToDelete: () => void
  /** "Sign out" on the confirm sheet, "Try again" on the warning or after `failed`: the last pass, then the counts. */
  check: () => Promise<void>
  /** "Sign out anyway", "Delete anyway", Try again after `wipeFailed` (or nothing was left): the wipe, same mode. */
  wipe: () => Promise<void>
  /** "Sign out anyway" on `erasePending`: the unsynced warning next if changes would be lost, otherwise the wipe. */
  signOutWithErasePending: () => Promise<void>
  /** "Cancel" on a confirm, the warning or `failed` (mismatch): back to the first step. */
  back: () => void
}

export const createSignOutFlow = (services: SignOutFlowServices, setPhase: (phase: SignOutPhase) => void): SignOutFlow => {
  const wipe = async () => {
    setPhase({ kind: 'working' })
    try {
      await (await services.openSync()).wipe(services.wipeMode ?? 'signOut')
    } catch {
      // The marker stays, so Try again or the next app start finishes the wipe. Errors are not logged: they can carry
      // stored values.
      setPhase({ kind: 'wipeFailed' })
      return
    }
    services.onWiped()
  }

  const countsOrWipe = async ({ pending, stuck, heldOnPhone }: UnsyncedLoss) => {
    if (pending > 0 || stuck > 0 || heldOnPhone) setPhase({ kind: 'unsynced', pending, stuck, heldOnPhone })
    else await wipe()
  }

  // The last check's counts, for "Sign out anyway" on `erasePending`.
  let lastCheck: UnsyncedLoss = { pending: 0, stuck: 0, heldOnPhone: false }

  return {
    askToDelete: () => setPhase({ kind: 'confirmDelete' }),
    check: async () => {
      setPhase({ kind: 'checking' })
      let check: SignOutCheck
      try {
        check = await (await services.openSync()).signOut()
      } catch {
        setPhase({ kind: 'failed' })
        return
      }
      lastCheck = { pending: check.pending, stuck: check.stuck, heldOnPhone: check.heldOnPhone && services.wipeMode !== 'keepSession' }
      // The mismatch screen can't reach the earlier account's server while the new account is signed in: the wipe
      // keeps the erase for that account's next sign-in, so its screen goes on as before.
      if (check.healthErasePending && services.wipeMode !== 'keepSession') setPhase({ kind: 'erasePending' })
      else await countsOrWipe(lastCheck)
    },
    wipe,
    signOutWithErasePending: () => countsOrWipe(lastCheck),
    back: () => setPhase({ kind: 'ask' }),
  }
}
