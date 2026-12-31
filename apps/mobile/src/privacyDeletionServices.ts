import { expoSecureKeyStore } from '@tothe100/platform-storage'
import { AccountDataError, deleteAccountOnServerResult, deleteHealthData } from '@tothe100/platform-sync'
import type { DeleteAccountContext, DeleteAccountOnServer, KeepAccountOutcome, SignedInAccount } from './deleteAccountFlow'
import type { DeleteHealthData } from './deleteHealthFlow'
import { clearExportFolder } from './exportServices'
import { isStartFault } from './failedStart'
import { clearPhotoFiles } from './photoFiles'
import { appScreenLinks } from './screenLinks'
import type { SignOutSync } from './signOutFlow'
import type { AppSync, WipeMode } from './sync'
import { mayCarryHealthErase } from './sync/carriedHealthErase'
import { appWipeState } from './wipeState'

// The app's wiring for the two F15 delete flows (Hirao's F15 plan sections 5 and 6) over Gunduz's platform-sync
// functions. The screens only see these functions through their props.

type DeletionSync = Pick<
  AppSync,
  'healthEraseDeps' | 'accountDeletionDeps' | 'wipe' | 'hasPendingAccountDeletion' | 'pendingAccountDeletion' | 'keepAccount' | 'accountBinding'
>

/**
 * "Delete my health information": the phone in one transaction, then the server when the phone belongs to an account
 * (`server: null` without one: the phone-only beta). Resolves once the phone's data is gone; offline, the server part
 * stays pending and every sync pass tries it first, syncing nothing else until it succeeds (E2). Rejects only when
 * nothing was deleted, so the failed state's "nothing was changed" is true. Resolves with the server copy's state,
 * so the done state can say when the server part is still to come (RF-08).
 */
export const createAppDeleteHealthData =
  (openSync: () => Promise<DeletionSync>): DeleteHealthData =>
  async () => {
    // Built for each call: whether there is an account (and so a server copy) can change between two taps.
    const result = await deleteHealthData(await (await openSync()).healthEraseDeps())
    return result.server
  }

/**
 * Whether "Delete my health information" also erases a server copy: this phone's data belongs to an account (the
 * same test the delete itself uses). Picks the signed-in words on step 1 and in the dialog (RF-08).
 */
export const createAppHasHealthServerCopy =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<boolean> =>
    (await (await openSync()).healthEraseDeps()).server !== null

/**
 * "Delete my account", server part (plan 6, steps 1-3; architecture 5.4.2). Hosted: the receipt is saved, registered
 * with the bound owner (`register_account_deletion` through boundRpc), then `delete-account` with its hash; "Try
 * again" asks the status first. `noAccount` without an account (the phone-only beta: the phone wipe is all there is),
 * `offline` when nothing was sent, `unknown` when it may have run (checklist A14), `signInNeeded` for an `unknown` with
 * `signInToFinish`, `cap` for the 20-receipt refusal. The Apple sheet closed is `cancelled`. Any other failure
 * rejects, so the phone keeps its data while the server holds the account.
 */
export const createAppDeleteAccountOnServer =
  (openSync: () => Promise<DeletionSync>): DeleteAccountOnServer =>
  async () => {
    // TODO(Gunduz): `appleReauthorize` for Sign in with Apple users, once Apple sign-in exists (platform-auth).
    // Then also: closing that sheet after `signInNeeded` must not go back to step 1, because the receipt is kept (RF-150).
    const deps = await (await openSync()).accountDeletionDeps()
    try {
      const result = await deleteAccountOnServerResult(deps)
      if (result.status === 'unknown') return result.signInToFinish ? 'signInNeeded' : 'unknown'
      return result.status
    } catch (error) {
      if (error instanceof AccountDataError && error.kind === 'cancelled') return 'cancelled'
      if (error instanceof AccountDataError && error.kind === 'cap') return 'cap'
      throw error
    }
  }

/**
 * "Keep my account" (architecture 5.4.2 section 8a; other-screens 3): status first, then the receipt and this phone's
 * registration go (`kept`, the toast), or the account was already gone and the phone was wiped (`deleted`), or it
 * can't be told and nothing changed (`unknown`). Nothing pending any more counts as kept: the reminder stops either way.
 * A wipe that failed is `deleted` too: the account is gone, and the root layout shows the failed screen (RF-145).
 */
export const createAppKeepAccount =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<KeepAccountOutcome> => {
    const sync = await openSync()
    const result = await sync.keepAccount().catch((error: unknown) => {
      if (appWipeState.snapshot().failedMode !== null) return 'deleted' as const
      throw error
    })
    if (result === 'deleted' || result === 'unknown') return result
    return 'kept'
  }

/**
 * Whether "Keep my account" is offered (Hirao's review of #163): only for a settled pending delete (receipt older than
 * 1 hour). A young one's request may still be running, so Keep could only answer "can't tell"; it stays hidden.
 */
export const createAppIsDeletionSettled =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<boolean> =>
    (await (await openSync()).pendingAccountDeletion()) === 'settled'

/** After a sign-in on the sign-in-needed state: the session's account against the one this phone's data belongs to. */
export const createAppSignedInAccount =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<SignedInAccount> =>
    (await (await openSync()).accountBinding()) === 'bound' ? 'sameAccount' : 'otherAccount'

/**
 * A wipe the person waits for (RF-158; Dr. Fatima, 23 Dec 2026). The wipe finishes also when a meal photo or the export
 * file (RF-183) can't be deleted. Then this rejects and the root layout shows the failed screen, so nothing says that
 * everything is gone. "Try again" only tries the files: the finished wipe answers at once.
 */
const wipeWithFiles = async (sync: Pick<AppSync, 'wipe'>, mode?: WipeMode): Promise<void> => {
  const answerFiles = appWipeState.waitForFiles()
  await sync.wipe(mode)
  const isExportGone = await clearExportFolder()
  const areGone = clearPhotoFiles() && isExportGone
  answerFiles(areGone)
  if (!areGone) throw new Error('A meal photo or an export file is still on this phone')
}

/** "Try again" on the failed screen (RF-145): the same wipe again, however it was started. The screen shows the result. */
export const createAppRetryWipe =
  (openSync: () => Promise<Pick<AppSync, 'wipe'>>, openDatabase: () => Promise<unknown>) =>
  async (): Promise<void> => {
    const { failedMode, isRetrying } = appWipeState.snapshot()
    if (failedMode === null || isRetrying) return
    appWipeState.retry()
    if (failedMode === 'unknown' || isStartFault(failedMode) || appWipeState.isFromStart()) {
      // There is no sync yet. The start finishes the wipe, and reports how it ended by itself.
      await openDatabase().catch(() => undefined)
      return
    }
    try {
      const sync = await openSync()
      if (appWipeState.includesFiles()) await wipeWithFiles(sync, failedMode)
      else await sync.wipe(failedMode)
      appWipeState.finish()
    } catch {
      // Not logged: the error can carry stored values.
      appWipeState.fail()
    }
  }

/** For sign-out and the account mismatch delete: their sync, with the wipe above. */
export const createAppOpenSignOutSync =
  (openSync: () => Promise<SignOutSync>) =>
  async (): Promise<SignOutSync> => {
    const sync = await openSync()
    return { signOut: sync.signOut, wipe: (mode) => wipeWithFiles(sync, mode) }
  }

/**
 * The phone part of account deletion: the existing wipe (architecture 5.3.3), which also removes the Health import
 * floor and the erase state with the database, and the app lock setting from secure storage (F12, plan E15), with the
 * export folder and the meal photo files. A file that stays rejects, as in `wipeWithFiles`.
 */
export const createAppWipePhone = (openSync: () => Promise<DeletionSync>) => async (): Promise<void> => {
  const sync = await openSync().catch(async (error: unknown) => {
    // The account is gone by now, so this is a failed wipe although no step of it ran.
    appScreenLinks.startWipe()
    appWipeState.waitForFiles()
    appWipeState.start('deleteAccount')
    appWipeState.checkedErase(await mayCarryHealthErase(expoSecureKeyStore))
    appWipeState.fail()
    throw error
  })
  // `deleteAccount`: the same steps as a sign-out; a start-up finish also shows `deletedNotice` once.
  await wipeWithFiles(sync, 'deleteAccount')
}

/**
 * What "Delete my account" step 1 says (other-screens 3): the signed-in words when this phone's data belongs to an
 * account (the bound owner, signed in or not; 5.4.2 section 4), else phone only. A stored receipt opens it at unknown. No store plan yet: RevenueCat isn't in the app, so
 * step 1 shows `storeNoticeAnyStore` and the done state no plan line.
 * TODO(Sulaman): `storePlan` from RevenueCat (an active entitlement and its store) once purchases are wired.
 */
export const createAppDeleteAccountContext =
  (openSync: () => Promise<DeletionSync>) =>
  async (): Promise<DeleteAccountContext> => {
    const sync = await openSync()
    const { server } = await sync.accountDeletionDeps()
    return { isSignedIn: server !== null, storePlan: null, hasPendingDelete: await sync.hasPendingAccountDeletion() }
  }
