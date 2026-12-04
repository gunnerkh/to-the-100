import type { WipeMode } from './sync'

/**
 * The two counts of the pre-sign-out check (architecture 5.3.3, decided 4 Dec 2026, item 2). `pending`: outbox entries
 * that are not parked (Try again can clear them). `stuck`: parked entries and live rows of local-only tables (only a new
 * app version can clear them).
 */
export type UnsyncedChanges = { pending: number; stuck: number }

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
 * What `AppSync.signOut` answers: today `{ unsynced }`, after Gunduz's split `{ pending, stuck }`. Read through
 * `toUnsyncedChanges`, so the screen works with both.
 */
type SignOutCheckAnswer = { unsynced?: number; pending?: number; stuck?: number }

/**
 * The part of `AppSync` the flow uses. `signOut` runs the last pass; `countUnsyncedChanges` (platform-sync, Gunduz,
 * round 25) then gives the two counts. Without it the counts come from `signOut`'s answer.
 */
export type SignOutSync = {
  signOut: () => Promise<SignOutCheckAnswer>
  wipe: (mode?: WipeMode) => Promise<void>
  countUnsyncedChanges?: () => Promise<UnsyncedChanges> | UnsyncedChanges
}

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

/** The older single count is all pending: Try again is the right offer for it. */
export const toUnsyncedChanges = (answer: SignOutCheckAnswer): UnsyncedChanges => ({
  pending: answer.pending ?? answer.unsynced ?? 0,
  stuck: answer.stuck ?? 0,
})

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
        const sync = await services.openSync()
        const answer = await sync.signOut()
        changes = sync.countUnsyncedChanges ? await sync.countUnsyncedChanges() : toUnsyncedChanges(answer)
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
