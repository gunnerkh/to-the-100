import type { AppSync, WipeMode } from './sync'

/**
 * The steps of signing out and of "Delete the data on this phone" on the account mismatch screen (architecture 5.3.3).
 * `ask`: the confirm sheet, or the mismatch explanation. `confirmDelete`: the mismatch screen's own confirm.
 * `checking`: the last sync pass (at most 15 s). `unsynced`: the warning with the count. `working`: the wipe.
 */
export type SignOutPhase =
  | { kind: 'ask' }
  | { kind: 'confirmDelete' }
  | { kind: 'checking' }
  | { kind: 'unsynced'; count: number }
  | { kind: 'working' }
  | { kind: 'failed' }

export type SignOutFlowServices = {
  openSync: () => Promise<Pick<AppSync, 'signOut' | 'wipe'>>
  /** The wipe finished: drop the app's stores (`resetAppServices`) and start again at onboarding screen 1. */
  onWiped: () => void
  /** `keepSession` on the account mismatch screen: the account that just signed in stays signed in. */
  wipeMode?: WipeMode
}

export type SignOutFlow = {
  /** Mismatch screen only: "Delete the data on this phone" opens its confirm. */
  askToDelete: () => void
  /** "Sign out" on the confirm sheet, "Try again" on the warning or after a failure: the last pass, then the count. */
  check: () => Promise<void>
  /** "Sign out anyway" (or nothing was left): the wipe. */
  wipe: () => Promise<void>
  /** "Cancel" on a confirm or the warning. */
  back: () => void
}

export const createSignOutFlow = (services: SignOutFlowServices, setPhase: (phase: SignOutPhase) => void): SignOutFlow => {
  const wipe = async () => {
    setPhase({ kind: 'working' })
    try {
      await (await services.openSync()).wipe(services.wipeMode ?? 'signOut')
    } catch {
      // The marker stays, so the next app start finishes the wipe. Errors are not logged: they can carry stored values.
      setPhase({ kind: 'failed' })
      return
    }
    services.onWiped()
  }

  return {
    askToDelete: () => setPhase({ kind: 'confirmDelete' }),
    check: async () => {
      setPhase({ kind: 'checking' })
      let unsynced: number
      try {
        unsynced = (await (await services.openSync()).signOut()).unsynced
      } catch {
        setPhase({ kind: 'failed' })
        return
      }
      if (unsynced > 0) setPhase({ kind: 'unsynced', count: unsynced })
      else await wipe()
    },
    wipe,
    back: () => setPhase({ kind: 'ask' }),
  }
}
