/**
 * The server copy after the phone's delete (platform-sync `DeleteHealthDataResult.server`). `erased`: gone too.
 * `pending`: offline or the call failed; the next sync pass retries it first (E2). `noAccount`: there is none.
 */
export type DeleteHealthServer = 'erased' | 'pending' | 'noAccount'

/**
 * Deletes the user's health information (F15, decision 51; Hirao's F15 plan section 5). Resolves once the phone's
 * copy is deleted, with what happened to the server copy; throws when nothing was deleted, so the failed state's
 * "nothing was changed" stays true (one transaction). Turning health off never calls this: that keeps the data.
 */
export type DeleteHealthData = () => Promise<DeleteHealthServer>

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
 * `working`: the delete. `done` and `failed`: the end states on the step 1 screen. `done` has the server copy's state
 * (RF-08) and whether an export file (RF-183) or a meal photo file (RF-158) is left. `mayEraseWait`, only with a file
 * left: a deletion may still have to be sent from this phone, so its line doesn't say that deleting the app helps.
 */
export type DeleteHealthPhase =
  | { kind: 'review' }
  | { kind: 'confirm' }
  | { kind: 'working' }
  | { kind: 'done'; server: DeleteHealthServer; isExportLeft: boolean; isPhotoLeft: boolean; mayEraseWait: boolean }
  | { kind: 'failed' }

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
  /** After the delete: the meal photo files. False: one is still on the phone, and the done state says so. */
  clearPhotoFiles: () => boolean,
  /** The same for the app's copy of an export file (RF-183). */
  clearExportFolder: () => Promise<boolean>,
  /** Whether another deletion, such as an earlier account's, may still have to be sent from this phone. Never throws. */
  mayOtherEraseWait: () => Promise<boolean>,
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
      let server: DeleteHealthServer
      try {
        server = await deleteHealthData()
      } catch {
        // Not logged: the error can carry stored values.
        setPhase({ kind: 'failed' })
        return
      }
      const isExportLeft = !(await clearExportFolder())
      const isPhotoLeft = !clearPhotoFiles()
      const mayEraseWait = (isExportLeft || isPhotoLeft) && (server === 'pending' || (await mayOtherEraseWait()))
      setPhase({ kind: 'done', server, isExportLeft, isPhotoLeft, mayEraseWait })
    },
  }
}
