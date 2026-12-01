import type { DeleteAccountOnServer } from './deleteAccountFlow'
import type { DeleteHealthData } from './deleteHealthFlow'
import { isSignedIn, openAppSync } from './onboardingServices'

// The app's wiring for the two F15 delete flows (Hirao's F15 plan sections 5 and 6). The screens only see these
// functions through their props, so the real implementations replace the stubs here without touching the screens.

/**
 * "Delete my health information".
 *
 * TODO(Gunduz): replace this stub (Hirao's F15 plan, PR #109, section 2.1 moves the local erase to Gunduz too):
 * the phone erase (`eraseHealthData` in one transaction, with the table classification), `healthImportSince` so past
 * Health days are never copied back (decision 53, "from now on"), `healthErasePending` and the health epoch in sync,
 * and `erase_my_health_data()` on the server. Resolve only once the phone data is deleted.
 * Sulaman then wires the in-memory store resets after a delete (Home shows "no data yet").
 *
 * Until then it deletes nothing and rejects, so the screen shows "Your health information wasn't deleted … nothing
 * was changed", which is true. It must never resolve without deleting: the done state promises the data is gone.
 */
export const appDeleteHealthData: DeleteHealthData = async () => {
  throw new Error('Deleting health information is not built yet')
}

/**
 * "Delete my account", server part.
 *
 * TODO(Gunduz): replace the signed-in branch with the `delete-account` edge function (plan 6, steps 1-3): an online
 * check that answers `offline`, the Apple sign-in sheet for a fresh authorization code, then the call with the user's
 * JWT. Answer `deleted` once `delete_user_data` is done.
 *
 * Without a server account (the phone-only beta, plan 6 step 1) there is nothing to delete on a server, so the flow
 * goes straight to the phone wipe. Signed in, it rejects until `delete-account` exists, so nothing on the phone is
 * deleted while the server still holds the account.
 */
export const appDeleteAccountOnServer: DeleteAccountOnServer = async () => {
  if (!(await isSignedIn())) return 'noAccount'
  throw new Error('delete-account is not built yet')
}

/** The phone part of account deletion: the existing sign-out wipe (architecture 5.3.3). */
export const appWipePhone = async (): Promise<void> => {
  // TODO(Sulaman): also remove the app lock setting and the export folder once those exist (plan E15).
  await (await openAppSync()).wipe('signOut')
}
