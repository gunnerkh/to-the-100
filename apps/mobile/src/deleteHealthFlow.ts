/**
 * Deletes the user's health information (F15, decision 51; Hirao's F15 plan section 5). Resolves once it is deleted;
 * throws when nothing was deleted, so the failed state's "nothing was changed" stays true (one transaction).
 * Turning health off never calls this: that keeps the data (decision 51).
 */
export type DeleteHealthData = () => Promise<void>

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
  /** "Delete" in the dialog, or "Try again" after a failure (straight away, without step 2 again). */
  confirm: () => Promise<void>
}

export const createDeleteHealthFlow = (deleteHealthData: DeleteHealthData, setPhase: (phase: DeleteHealthPhase) => void): DeleteHealthFlow => ({
  askToConfirm: () => setPhase({ kind: 'confirm' }),
  keep: () => setPhase({ kind: 'review' }),
  confirm: async () => {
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
})
