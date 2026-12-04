import type { UnsyncedChanges } from '@tothe100/platform-sync'
import type { AppSync, WipeMode } from './sync'

export type { UnsyncedChanges }

/** How the earlier account signed in, kept on this phone only (`sync_state.syncedProvider`, other-screens 3). */
export type SignInMethod = 'apple' | 'google' | 'email'

/**
 * The steps of signing out and of "Delete the information on this phone" on the account mismatch screen (architecture
 * 5.3.3). `ask`: the confirm sheet, or the mismatch explanation. `confirmDelete`: the mismatch screen's own confirm.
 * `checking`: the last sync pass (at most 15 s). `unsynced`: the warning with both counts. `working`: the wipe.
 * `failed`: the check threw, nothing was deleted. `wipeFailed`: the wipe stopped part way; its marker stays, so Try
 * again (or the next start) finishes it.
 */
export type SignOutPhase =
  | { kind: 'ask' }
  | { kind: 'confirmDelete' }
  | { kind: 'checking' }
  | ({ kind: 'unsynced' } & UnsyncedChanges)
  | { kind: 'working' }
  | { kind: 'failed' }
  | { kind: 'wipeFailed' }

/**
 * The part of `AppSync` the flow uses. `signOut` runs the last pass, then answers platform-sync's
 * `countUnsyncedChanges` (architecture 5.3.3, decided 4 Dec, item 2): `pending` (Try again can clear them) and `stuck`
 * (parked, or in a local-only table: only an app update can clear them).
 */
export type SignOutSync = Pick<AppSync, 'signOut' | 'wipe'>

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

  return {
    askToDelete: () => setPhase({ kind: 'confirmDelete' }),
    check: async () => {
      setPhase({ kind: 'checking' })
      let changes: UnsyncedChanges
      try {
        changes = await (await services.openSync()).signOut()
      } catch {
        setPhase({ kind: 'failed' })
        return
      }
      if (changes.pending > 0 || changes.stuck > 0) setPhase({ kind: 'unsynced', ...changes })
      else await wipe()
    },
    wipe,
    back: () => setPhase({ kind: 'ask' }),
  }
}
