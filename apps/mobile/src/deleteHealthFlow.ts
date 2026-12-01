/**
 * Deletes the user's health information (F15, decision 51; Hirao's F15 plan section 5). Resolves once it is deleted;
 * throws when nothing was deleted, so the failed state's "nothing was changed" stays true (one transaction).
 * Turning health off never calls this: that keeps the data (decision 51).
 */
export type DeleteHealthData = () => Promise<void>

/**
 * Device authentication before deleting, when app lock is on (F15 B3, A12; `useAppLock().confirmIdentity`): true to go
 * on. Asked once per screen visit, after "Delete" in the dialog and before anything is sent, so a cancelled prompt
 * changes nothing and sends nothing (Hirao, architecture 5.4.2). Without app lock it answers true at once.
 */
export type ConfirmIdentity = () => Promise<boolean>

const identityNotAsked: ConfirmIdentity = async () => true

/**
 * The steps of "Delete my health information" (other-screens, "Delete my health information").
 * `review`: step 1, what's deleted and what stays. `confirm`: step 2, the dialog over step 1.
 * `working`: the delete. `done` and `failed`: the end states on the step 1 screen.
 */
export type DeleteHealthPhase = { kind: 'review' } | { kind: 'confirm' } | { kind: 'working' } | { kind: 'done' } | { kind: 'failed' }

export type DeleteHealthFlow = {
  /** "Continue" on step 1: opens the confirm dialog. Nothing is deleted yet. */
  askToConfirm: () => void
  /** "Keep it", or closing the dialog: back to step 1 with nothing changed. */
  keep: () => void
  /**
   * "Delete" in the dialog, or "Try again" after a failure (straight away, without step 2 again). With app lock on, the
   * phone's authentication first, once; cancelled goes back to step 1 with nothing changed.
   */
  confirm: () => Promise<void>
}

export const createDeleteHealthFlow = (
  deleteHealthData: DeleteHealthData,
  setPhase: (phase: DeleteHealthPhase) => void,
  confirmIdentity: ConfirmIdentity = identityNotAsked,
): DeleteHealthFlow => {
  let isIdentityConfirmed = false
  return {
    askToConfirm: () => setPhase({ kind: 'confirm' }),
    keep: () => setPhase({ kind: 'review' }),
    confirm: async () => {
      if (!isIdentityConfirmed) {
        if (!(await confirmIdentity())) {
          setPhase({ kind: 'review' })
          return
        }
        isIdentityConfirmed = true
      }
      setPhase({ kind: 'working' })
      try {
        await deleteHealthData()
      } catch {
        // Not logged: the error can carry stored values.
        setPhase({ kind: 'failed' })
        return
      }
      setPhase({ kind: 'done' })
    },
  }
}
