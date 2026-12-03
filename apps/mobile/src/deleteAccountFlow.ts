import type { ConfirmIdentity } from './deleteHealthFlow'

/**
 * The server side of "Delete my account" (Hirao's F15 plan section 6, steps 1-3; Gunduz's `delete-account`).
 * `deleted`: the account's data is gone on the server. `noAccount`: there is no server account (the phone-only beta),
 * so only the phone is wiped. `offline`: no connection before anything was sent; nothing changed. `cancelled`: the
 * Apple sign-in sheet was closed; nothing changed. `unknown`: the request went out but no answer came back, so the
 * server may already have deleted the account (Dr. Fatima's checklist A14). Hosted only (architecture 5.4.2):
 * `signInNeeded`: "Try again" got a 401 after the status confirmed the account exists (platform-sync's
 * `signInToFinish`); `cap`: the server refused another deletion receipt (20 per account), nothing was sent and a retry
 * would be refused the same way. Throws when the server didn't delete anything, so the phone keeps its data and the
 * user can try again.
 */
export type DeleteAccountOnServerResult = 'deleted' | 'noAccount' | 'offline' | 'cancelled' | 'unknown' | 'signInNeeded' | 'cap'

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
export type DeleteAccountContext = {
  isSignedIn: boolean
  storePlan: KnownStorePlan | null
  /**
   * A deletion receipt is stored for this account (architecture 5.4.2 section 3): an earlier request may have deleted
   * the account, so the visit opens at the unknown state, never at step 1. Always false in the phone-only build.
   */
  hasPendingDelete?: boolean
}

/** Phone only, no known plan: the words that are true when nothing else is known. */
export const phoneOnlyContext: DeleteAccountContext = { isSignedIn: false, storePlan: null, hasPendingDelete: false }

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
  | { kind: 'unknown'; keepUnanswered?: boolean }
  | { kind: 'signInNeeded' }
  | { kind: 'cap' }
  | { kind: 'wipeFailed' }
  | { kind: 'done' }

/**
 * "Keep my account" on the unknown state (architecture 5.4.2 section 8a). `kept`: the pending delete is gone (toast
 * `keptToast`). `deleted`: the account was already deleted, so the phone was wiped (Welcome with `deletedNotice`, no
 * toast). `unknown`: it can't be told (offline, no answer); nothing changed and the screen stays at unknown.
 */
export type KeepAccountOutcome = 'kept' | 'deleted' | 'unknown'

/** After "Sign in" on the sign-in-needed state: the same account as the phone's data, or another one. */
export type SignedInAccount = 'sameAccount' | 'otherAccount'

export type DeleteAccountServices = {
  deleteAccountOnServer: DeleteAccountOnServer
  /** The existing phone wipe (`AppSync.wipe`, architecture 5.3.3): database, key, session, notifications. */
  wipePhone: () => Promise<void>
  /**
   * Device authentication when app lock is on (A12): once per screen visit, after "Delete account" and before the server
   * call, so a cancelled prompt sends nothing (no receipt is created). Without it, nothing is asked.
   */
  confirmIdentity?: ConfirmIdentity
  /** Hosted only: "Keep my account". Without it the unknown state has no Keep button. */
  keepAccount?: () => Promise<KeepAccountOutcome>
  /**
   * Hosted only: true when the pending delete is settled (receipt older than 1 hour). Keep is shown only then; with a
   * young receipt (the first hour) it is hidden, because its request may still be running (Hirao, #163).
   */
  isDeletionSettled?: () => Promise<boolean>
}

export type DeleteAccountFlow = {
  /** "Continue" on step 1: opens the confirm dialog. Nothing is deleted yet. */
  askToConfirm: () => void
  /** "Keep account", or closing the dialog: back to step 1 with nothing changed. */
  keep: () => void
  /** "Delete" in the dialog, or "Try again": server first, then the phone (plan 6, the order). */
  confirm: () => Promise<void>
  /** A visit with a pending delete opens here: at unknown, so nothing may say "nothing was changed" (A14). */
  startPending: () => void
  /** "Keep my account": `unknown` keeps the unknown state with the offline line; the screen handles the rest. */
  keepAccount: () => Promise<KeepAccountOutcome>
  /** After a sign-in on the sign-in-needed state: the same account finishes the delete at once, without step 2. */
  signedIn: (account: SignedInAccount) => Promise<void>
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

  const flow: DeleteAccountFlow = {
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
        if (result === 'signInNeeded') {
          // The server just confirmed the account is there and nothing ran: "nothing was changed" is true again.
          hadUnknown = false
          setPhase({ kind: 'signInNeeded' })
          return
        }
        if (result === 'cap') {
          // Refused before anything ran; no receipt is kept, and a retry would be refused the same way.
          setPhase({ kind: 'cap' })
          return
        }
        isServerDone = true
      }
      await wipe()
    },
    startPending: () => {
      hadUnknown = true
      setPhase({ kind: 'unknown' })
    },
    keepAccount: async () => {
      if (!services.keepAccount) return 'unknown'
      const outcome = await services.keepAccount().catch((): KeepAccountOutcome => 'unknown')
      if (outcome === 'unknown') setPhase({ kind: 'unknown', keepUnanswered: true })
      return outcome
    },
    signedIn: async (account) => {
      // Another account: nothing is deleted for either; the account-mismatch rule takes over (the screen closes).
      if (account === 'sameAccount') await flow.confirm()
    },
  }
  return flow
}
