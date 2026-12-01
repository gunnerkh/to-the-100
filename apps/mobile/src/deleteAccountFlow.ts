/**
 * The server side of "Delete my account" (Hirao's F15 plan section 6, steps 1-3; Gunduz's `delete-account`).
 * `deleted`: the account's data is gone on the server. `noAccount`: there is no server account (the phone-only beta),
 * so only the phone is wiped. `offline`: no connection before anything was sent; nothing changed. `cancelled`: the
 * Apple sign-in sheet was closed; nothing changed. `unknown`: the request went out but no answer came back, so the
 * server may already have deleted the account (Dr. Fatima's checklist A14). Throws when the server didn't delete
 * anything, so the phone keeps its data and the user can try again.
 */
export type DeleteAccountOnServerResult = 'deleted' | 'noAccount' | 'offline' | 'cancelled' | 'unknown'

export type DeleteAccountOnServer = () => Promise<DeleteAccountOnServerResult>

/**
 * The steps of "Delete my account" (other-screens, Me tab: "Delete everything?" then confirm).
 * `review`: step 1. `confirm`: step 2, the dialog over step 1. `working`: server, then the phone wipe.
 * `offline`: nothing changed. `failed`: the server deleted nothing. `unknown`: the request was sent but no answer
 * came back; it may be deleted, so nothing may claim "nothing was changed". "Try again" asks the server again, which
 * answers "already deleted" as success, and then the phone is wiped. `wipeFailed`: the account is deleted but the
 * phone wipe stopped; the wipe marker also finishes it on the next start (architecture 5.3.3).
 */
export type DeleteAccountPhase =
  | { kind: 'review' }
  | { kind: 'confirm' }
  | { kind: 'working' }
  | { kind: 'offline' }
  | { kind: 'failed' }
  | { kind: 'unknown' }
  | { kind: 'wipeFailed' }

export type DeleteAccountServices = {
  deleteAccountOnServer: DeleteAccountOnServer
  /** The existing phone wipe (`AppSync.wipe`, architecture 5.3.3): database, key, session, notifications. */
  wipePhone: () => Promise<void>
  /** The wipe finished: drop the app's stores and start again at onboarding screen 1. */
  onDeleted: () => void
}

export type DeleteAccountFlow = {
  /** "Continue" on step 1: opens the confirm dialog. Nothing is deleted yet. */
  askToConfirm: () => void
  /** "Keep account", or closing the dialog: back to step 1 with nothing changed. */
  keep: () => void
  /** "Delete" in the dialog, or "Try again": server first, then the phone (plan 6, the order). */
  confirm: () => Promise<void>
}

export const createDeleteAccountFlow = (services: DeleteAccountServices, setPhase: (phase: DeleteAccountPhase) => void): DeleteAccountFlow => {
  // Once the server has deleted the account, "Try again" only runs the phone wipe.
  let isServerDone = false

  const wipe = async () => {
    try {
      await services.wipePhone()
    } catch {
      setPhase({ kind: 'wipeFailed' })
      return
    }
    services.onDeleted()
  }

  return {
    askToConfirm: () => setPhase({ kind: 'confirm' }),
    keep: () => setPhase({ kind: 'review' }),
    confirm: async () => {
      setPhase({ kind: 'working' })
      if (!isServerDone) {
        let result: DeleteAccountOnServerResult
        try {
          result = await services.deleteAccountOnServer()
        } catch {
          // Not logged: the error can carry account details. Nothing on the phone was deleted.
          setPhase({ kind: 'failed' })
          return
        }
        if (result === 'cancelled') {
          // A cancel is a choice, not a failure: back to step 1 with no message (other-screens 3).
          setPhase({ kind: 'review' })
          return
        }
        if (result === 'offline' || result === 'unknown') {
          setPhase({ kind: result })
          return
        }
        isServerDone = true
      }
      await wipe()
    },
  }
}
