import { AccountDataError, createPrivacyDeletionServices, type PrivacyDeletionServices } from '@tothe100/platform-sync'
import type { DeleteAccountContext, DeleteAccountOnServer } from './deleteAccountFlow'
import type { DeleteHealthData } from './deleteHealthFlow'
import type { AppSync } from './sync'

// The app's wiring for the two F15 delete flows (Hirao's F15 plan sections 5 and 6) over Gunduz's platform-sync
// functions. The screens only see these functions through their props.

type DeletionSync = Pick<AppSync, 'healthEraseDeps' | 'accountDeletionDeps' | 'wipe'>

// Built for each call: whether there is an account (and so a server copy) can change between two taps.
const servicesFor = async (sync: DeletionSync): Promise<PrivacyDeletionServices & { requestUnanswered: () => boolean }> => {
  const [health, { requestUnanswered, ...account }] = await Promise.all([sync.healthEraseDeps(), sync.accountDeletionDeps()])
  // TODO(Gunduz): `appleReauthorize` for Sign in with Apple users, once Apple sign-in exists (platform-auth).
  return { ...createPrivacyDeletionServices({ health, account }), requestUnanswered }
}

/**
 * "Delete my health information": the phone in one transaction, then the server when the phone belongs to an account
 * (`server: null` without one: the phone-only beta). Resolves once the phone's data is gone; offline, the server part
 * stays pending and every sync pass tries it first, syncing nothing else until it succeeds (E2). Rejects only when
 * nothing was deleted, so the failed state's "nothing was changed" is true.
 */
export const createAppDeleteHealthData =
  (openSync: () => Promise<DeletionSync>): DeleteHealthData =>
  async () => {
    await (await servicesFor(await openSync())).deleteHealthData()
  }

/**
 * "Delete my account", server part (plan 6, steps 1-3): `delete-account` while signed in, `noAccount` without an
 * account (the phone-only beta: the phone wipe is all there is), `offline` when the phone has no connection, `unknown`
 * when the request went out and no answer came back (checklist A14). The Apple sheet closed is `cancelled`: nothing
 * changed, back to step 1. Any other failure rejects, so the phone keeps its data while the server holds the account.
 */
export const createAppDeleteAccountOnServer =
  (openSync: () => Promise<DeletionSync>): DeleteAccountOnServer =>
  async () => {
    const services = await servicesFor(await openSync())
    try {
      const result = await services.deleteAccountOnServer()
      // platform-sync answers `offline` for a request that left without an answer too: that one may have deleted.
      return result === 'offline' && services.requestUnanswered() ? 'unknown' : result
    } catch (error) {
      if (error instanceof AccountDataError && error.kind === 'cancelled') return 'cancelled'
      throw error
    }
  }

/**
 * The phone part of account deletion: the existing wipe (architecture 5.3.3), which also removes the Health import
 * floor and the erase state with the database, and the app lock setting from secure storage (F12, plan E15). The export
 * folder joins the wipe when Export my data writes one (`PendingWipeSteps.removeDeviceSettings`).
 */
export const createAppWipePhone = (openSync: () => Promise<DeletionSync>) => async (): Promise<void> => {
  // `deleteAccount`: the same steps as a sign-out; a start-up finish also shows `deletedNotice` once.
  await (await openSync()).wipe('deleteAccount')
}

/**
 * What "Delete my account" step 1 says (other-screens 3): the signed-in words when this phone has a server account
 * (the same test `deleteAccountOnServer` uses), else phone only. No store plan yet: RevenueCat isn't in the app, so
 * step 1 shows `storeNoticeAnyStore` and the done state no plan line.
 * TODO(Sulaman): `storePlan` from RevenueCat (an active entitlement and its store) once purchases are wired.
 */
export const createAppDeleteAccountContext =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<DeleteAccountContext> => {
    const { server } = await (await openSync()).accountDeletionDeps()
    return { isSignedIn: server !== null, storePlan: null }
  }
