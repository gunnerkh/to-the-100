import type { ConfirmIdentity } from './deleteHealthFlow'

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

// ---- What step 1 and the done state say (other-screens 3) ------------------------------------------------------

/** The store a plan was bought in: `apple` is the App Store, `google` Google Play. */
export type StoreId = 'apple' | 'google'

/** An active paid plan the phone knows of (RevenueCat), with its purchase store when known. */
export type KnownStorePlan = { store: StoreId | null }

/**
 * What the screen needs to choose its words, read once before step 1 and kept through the wipe (the done state reads
 * nothing from the database, which is gone). `isSignedIn`: the signed-in wording (G3); `storePlan`: null when the phone
 * knows of no active plan.
 */
export type DeleteAccountContext = { isSignedIn: boolean; storePlan: KnownStorePlan | null }

/** Phone only, no known plan: the words that are true when nothing else is known. */
export const phoneOnlyContext: DeleteAccountContext = { isSignedIn: false, storePlan: null }

/** The purchase store, only when the phone knows of an active plan and where it was bought (`storeNotice`, `donePlanLine`). */
export const purchaseStoreOf = ({ storePlan }: DeleteAccountContext): StoreId | null => storePlan?.store ?? null

/**
 * The subscriptions link opens this phone's store: shown when the plan was bought there or the store isn't known,
 * hidden when the plan is known to come from the other platform's store (the link can't open there).
 */
export const showsStoreLink = (context: DeleteAccountContext, phoneStore: StoreId): boolean => {
  const purchaseStore = purchaseStoreOf(context)
  return purchaseStore === null || purchaseStore === phoneStore
}

export type DeletedItem = 'account' | 'health' | 'profile' | 'buddies'

/** "What's deleted", in order. `family` waits for Family (A8); buddies and the account exist only when signed in. */
export const deletedItemsFor = ({ isSignedIn }: DeleteAccountContext): readonly DeletedItem[] =>
  isSignedIn ? ['account', 'health', 'profile', 'buddies'] : ['health', 'profile']

/**
 * The steps of "Delete my account" (other-screens 3: step 1, then the confirm dialog).
 * `review`: step 1. `confirm`: step 2, the dialog over step 1. `working`: server, then the phone wipe. `done`: the
 * phone is wiped; the Done button starts again at onboarding screen 1.
 * `offline`: nothing changed. `failed`: the server deleted nothing. `unknown`: the request was sent but no answer
 * came back; it may be deleted, so nothing may claim "nothing was changed". "Try again" asks the server again, which
 * answers "already deleted" as success, and then the phone is wiped. After an unknown, every outcome that isn't a
 * delete stays unknown, never offline or failed (checklist A14, 9.5 item 1). `wipeFailed`: the account is deleted but
 * the phone wipe stopped; the wipe marker also finishes it on the next start (architecture 5.3.3).
 */
export type DeleteAccountPhase =
  | { kind: 'review' }
  | { kind: 'confirm' }
  | { kind: 'working' }
  | { kind: 'offline' }
  | { kind: 'failed' }
  | { kind: 'unknown' }
  | { kind: 'wipeFailed' }
  | { kind: 'done' }

export type DeleteAccountServices = {
  deleteAccountOnServer: DeleteAccountOnServer
  /** The existing phone wipe (`AppSync.wipe`, architecture 5.3.3): database, key, session, notifications. */
  wipePhone: () => Promise<void>
  /**
   * Device authentication when app lock is on (A12): once per screen visit, after "Delete account" and before the server
   * call, so a cancelled prompt sends nothing (no receipt is created). Without it, nothing is asked.
   */
  confirmIdentity?: ConfirmIdentity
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
  // Once a request went out without an answer, the account may be gone: "nothing was changed" is never said again.
  let hadUnknown = false
  let isIdentityConfirmed = false

  const wipe = async () => {
    try {
      await services.wipePhone()
    } catch {
      setPhase({ kind: 'wipeFailed' })
      return
    }
    // The person sees that it worked; Done (on the screen) starts the app again (other-screens 3, done state).
    setPhase({ kind: 'done' })
  }

  const notDeleted = (kind: 'offline' | 'failed' | 'unknown') => {
    if (kind === 'unknown' || hadUnknown) {
      hadUnknown = true
      setPhase({ kind: 'unknown' })
      return
    }
    setPhase({ kind })
  }

  return {
    askToConfirm: () => setPhase({ kind: 'confirm' }),
    keep: () => setPhase({ kind: 'review' }),
    confirm: async () => {
      if (!isIdentityConfirmed && services.confirmIdentity && !(await services.confirmIdentity())) {
        // A cancel is a choice: back to step 1, nothing changed, nothing sent (like the Apple sheet closed).
        setPhase({ kind: 'review' })
        return
      }
      isIdentityConfirmed = true
      setPhase({ kind: 'working' })
      if (!isServerDone) {
        let result: DeleteAccountOnServerResult
        try {
          result = await services.deleteAccountOnServer()
        } catch {
          // Not logged: the error can carry account details. Nothing on the phone was deleted.
          notDeleted('failed')
          return
        }
        if (result === 'cancelled') {
          // A cancel is a choice, not a failure: back to step 1 with no message (other-screens 3).
          setPhase({ kind: 'review' })
          return
        }
        if (result === 'offline' || result === 'unknown') {
          notDeleted(result)
          return
        }
        isServerDone = true
      }
      await wipe()
    },
  }
}
