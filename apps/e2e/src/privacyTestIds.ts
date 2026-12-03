// Test IDs for F15, the two delete paths in Me → Privacy and data. Written before the screens (PR #111); the screens
// are on main since PR #112 (Sulaman) and set every ID below; `me.deleteHealth.exportLine` came with the export link
// (round 22, W8). privacyFlows.test.ts checks both directions against apps/mobile/src.
// The flows stay `pending` until the delete functions are wired to the screens (Sulaman, after PR #113); the steps to
// remove `pending` are in docs/qa/f15-test-plan.md section 8.
//
// Sources:
// - "Delete my health information": Halimat's test ID table, docs/design/other-screens.md ("Test IDs" under
//   "Delete my health information (F15)"). Every ID here is in that table; privacyFlows.test.ts checks it.
// - "Delete my account": not in the design table yet. Malik proposed these on the same pattern (PR #111) and Sulaman
//   used them in PR #112 (renaming his `manageSubscription` to `storeLink`). Halimat to add them to the design table.

/** "Delete my health information": the Privacy and data row, step 1, step 2 and the result states (design table). */
export const deleteHealthTestIds: readonly string[] = [
  'me.privacy.deleteHealth',
  // Step 1, pushed screen.
  'me.deleteHealth',
  'me.deleteHealth.back',
  'me.deleteHealth.title',
  'me.deleteHealth.intro',
  'me.deleteHealth.deletedList',
  'me.deleteHealth.keptList',
  'me.deleteHealth.restartLine',
  'me.deleteHealth.exportLine',
  'me.deleteHealth.undoLine',
  'me.deleteHealth.continue',
  'me.deleteHealth.cancel',
  // Step 2, confirm dialog.
  'me.deleteHealthConfirm',
  'me.deleteHealthConfirm.title',
  'me.deleteHealthConfirm.body',
  'me.deleteHealthConfirm.confirm',
  'me.deleteHealthConfirm.keep',
  // Result, on the step 1 screen.
  'me.deleteHealth.state.done',
  'me.deleteHealth.done.title',
  'me.deleteHealth.done.body',
  'me.deleteHealth.done.offLine',
  'me.deleteHealth.done.close',
]

/**
 * "Delete my account": Sulaman's screen (PR #112), proposed by Malik in PR #111; the done state's IDs are Halimat's
 * (other-screens 3 test ID table); the unknown state's are Sulaman's (PR #119).
 */
export const deleteAccountTestIds: readonly string[] = [
  'me.privacy.deleteAccount',
  // Step 1, pushed screen ("Delete everything?").
  'me.deleteAccount',
  'me.deleteAccount.back',
  'me.deleteAccount.title',
  'me.deleteAccount.storeNotice',
  'me.deleteAccount.storeLink',
  'me.deleteAccount.continue',
  'me.deleteAccount.cancel',
  // Step 2, confirm dialog.
  'me.deleteAccountConfirm',
  'me.deleteAccountConfirm.confirm',
  'me.deleteAccountConfirm.keep',
  // "Unknown": the request went out, no answer came back (checklist A14; Sulaman, PR #119). Try again asks the server
  // again ("already deleted" counts as success) and then wipes the phone; Not now goes back with the phone unchanged.
  'me.deleteAccount.state.unknown',
  'me.deleteAccount.unknown.retry',
  'me.deleteAccount.unknown.notNow',
  // The unknown flow checks these end states never show after an unknown (Sulaman, PR #119).
  'me.deleteAccount.state.failed',
  'me.deleteAccount.state.offline',
  // Its text (Halimat, other-screens 3, round 19; F16): shown since sulaman-delete-screens.
  'me.deleteAccount.unknown.title',
  'me.deleteAccount.unknown.body',
  // Done (Halimat, other-screens 3 "Working and end states"; built in sulaman-delete-screens).
  'me.deleteAccount.state.done',
  'me.deleteAccount.done.title',
  'me.deleteAccount.done.body',
  'me.deleteAccount.done.planLine',
  'me.deleteAccount.done.storeLink',
  'me.deleteAccount.done.close',
  // Round 22-23 receipt states (Halimat #148, other-screens 3 test ID table; Hirao 5.4.2; Gunduz #142). Hosted only:
  // on a development build the account-server-fake link (below) drives them. Delete receipt test plan
  // (docs/qa/delete-account-receipt-test-plan.md), DA26-DA66.
  // Unknown, round 22: "Keep my account" (equal weight with Try again), its toast, and the marker when the
  // still-pending reminder opened the screen.
  'me.deleteAccount.unknown.keepAccount',
  'me.deleteAccount.keptToast',
  'me.deleteAccount.unknown.fromReminder',
  // Sign-in needed: only after "Try again" got a 401 once the status had confirmed the account exists.
  'me.deleteAccount.state.signInNeeded',
  'me.deleteAccount.signInNeeded.title',
  'me.deleteAccount.signInNeeded.body',
  'me.deleteAccount.signInNeeded.signIn',
  'me.deleteAccount.signInNeeded.notNow',
  // The 20-registration cap: the support address, no Try again; the web page button only once its URL is in config.
  'me.deleteAccount.state.cap',
  'me.deleteAccount.cap.title',
  'me.deleteAccount.cap.body',
  'me.deleteAccount.cap.emailUs',
  'me.deleteAccount.cap.openWebDelete',
  'me.deleteAccount.cap.notNow',
  // The first-attempt 401 lands on the failed state (with its Try again), never on sign-in needed.
  'me.deleteAccount.failed.retry',
  'me.deleteAccount.failed.notNow',
  // Retry buttons that must never show: the cap and sign-in-needed states have none (the app's end-state template
  // would give them one).
  'me.deleteAccount.cap.retry',
  'me.deleteAccount.signInNeeded.retry',
]

/**
 * The receipt-state IDs (round 22-23) from Halimat's other-screens 3 test ID table. privacyFlows.test.ts checks each
 * one is in that table.
 */
export const deleteAccountReceiptTestIds: readonly string[] = [
  'me.deleteAccount.unknown.keepAccount',
  'me.deleteAccount.keptToast',
  'me.deleteAccount.unknown.fromReminder',
  'me.deleteAccount.state.signInNeeded',
  'me.deleteAccount.signInNeeded.title',
  'me.deleteAccount.signInNeeded.body',
  'me.deleteAccount.signInNeeded.signIn',
  'me.deleteAccount.signInNeeded.notNow',
  'me.deleteAccount.state.cap',
  'me.deleteAccount.cap.title',
  'me.deleteAccount.cap.body',
  'me.deleteAccount.cap.emailUs',
  'me.deleteAccount.cap.openWebDelete',
  'me.deleteAccount.cap.notNow',
]

/** IDs a flow may only ever assert as not visible: a retry button on a state that must not have one. */
export const deleteAccountNeverVisibleIds: readonly string[] = ['me.deleteAccount.cap.retry', 'me.deleteAccount.signInNeeded.retry']

/** The account done state's IDs (other-screens 3 test ID table). privacyFlows.test.ts checks they are in the design. */
export const deleteAccountDoneTestIds: readonly string[] = deleteAccountTestIds.filter((testId) => /\.done(\.|$)/.test(testId))

/** The IDs F15 adds that the flows use. The rest of each flow uses IDs the app already sets (Home, Me, consent). */
export const proposedPrivacyFlowTestIds: readonly string[] = [...deleteHealthTestIds, ...deleteAccountTestIds]

/**
 * IDs a privacy flow selects that the app does not set yet, with what each waits for. privacyFlows.test.ts fails when
 * one of them appears in apps/mobile/src, so the entry goes in the same change that adds the ID to the app.
 */
export const privacyIdsAwaitingApp: Readonly<Record<string, string>> = {
  // Not matched by an end-state template, so the plain check sees them (Sulaman, receipt wiring, 5.4.2 section 8).
  'me.deleteAccount.unknown.keepAccount': 'Keep my account on the unknown state (#148; keepAccount from #142)',
  'me.deleteAccount.keptToast': 'the toast after Keep my account (#148)',
  'me.deleteAccount.unknown.fromReminder': 'the marker view when the still-pending reminder opened the screen (#148)',
  'me.deleteAccount.signInNeeded.signIn': 'the Sign in button on the sign-in-needed state (#148)',
  'me.deleteAccount.cap.emailUs': 'Email us on the cap state (#148)',
  'me.deleteAccount.cap.openWebDelete': 'Open the deletion page, only once a deletion page URL is in config (#148, A11)',
}

/**
 * Phases a privacy flow expects that `DeleteAccountPhase` (apps/mobile/src/deleteAccountFlow.ts) doesn't have yet.
 * privacyFlows.test.ts fails once the phase is in the app, so the entry goes in the same change.
 */
export const privacyPhasesAwaitingApp: Readonly<Record<string, string>> = {
  // The screen's end-state template is `me.deleteAccount.state.${end}` and `me.deleteAccount.${end}.title|body|retry|
  // notNow`, so `state.signInNeeded`, `signInNeeded.title`, `state.cap`, `cap.title` and the rest already "exist" for
  // the ID check (F18). These two hold them until the phases are in `DeleteAccountPhase`. The phase names must be
  // exactly these, because the template derives the IDs from them (DR-F3).
  signInNeeded: 'sign-in needed after a 401 on Try again, account confirmed (#148; signInToFinish from #142)',
  cap: 'the 20-registration cap: support address, no Try again (#148; needs a distinct result from #142, DR-F1)',
}

/**
 * Text a privacy flow expects that the app doesn't show yet, as the translation key's last part. The IDs
 * `me.deleteAccount.unknown.title` and `.body` match the app's end-state templates already, so the ID check can't
 * tell; this holds them until the screen calls t('…unknownTitle'). privacyFlows.test.ts fails once it does.
 */
export const privacyTextAwaitingApp: Readonly<Record<string, string>> = {
  keepAccount: 'Keep my account (#148); key not in core-i18n yet (DR-F2)',
  keptToast: '"We won\'t ask about deleting your account again." (#148); key not in core-i18n yet (DR-F2)',
  signInAgainBody: '"Sign in again to finish deleting your account." (#148; Dr. Fatima 5 item 5); not in core-i18n yet',
  capBody: 'the cap body with {supportEmail} (#148); not in core-i18n yet (DR-F2)',
}

/**
 * Development-only links a privacy flow opens that the app doesn't have yet (route file under apps/mobile/src/app).
 * `account-delete-fake` sets what the fake `deleteAccountOnServer` answers, like snap-fake does for the AI client, so
 * the hosted-only states can run on a phone-only development build:
 *   tothe100://debug/account-delete-fake?scenario=noAnswerThenDeleted|noAnswer|deleted|noAccount[&storePlan=active]
 *   - noAnswerThenDeleted: the first request gets no answer (`unknown`), the next answers "already deleted";
 *   - noAnswer: every request gets no answer; deleted: the server deletes (signed-in wording); noAccount: phone only;
 *   - storePlan=active: the phone knew of an active plan in this phone's store before deleting (done plan line).
 * Gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), then goes to Home. privacyFlows.test.ts fails once
 * the route exists, so the entry goes in the same change.
 */
export const privacyDebugLinksAwaitingApp: Readonly<Record<string, string>> = {
  'account-server-fake': 'fake server answers for the receipt states, with the real receipt and wipe (DR-F4)',
}

/**
 * Ask for Sulaman (delete receipt test plan, DR-F4). account-delete-fake replaces the whole `deleteAccountOnServer`, so
 * it can't reach the receipt, the start check, the reminder or Keep my account. This link swaps only the **server
 * port** (`AccountDeletionServer` and the session refresh) and gives the database a fake bound owner, so platform-sync's
 * real decision table, the real secure-storage receipt, the real start and foreground checks and the real wipe run:
 *   tothe100://debug/account-server-fake?register=…&delete=…&status=…[&refresh=…][&signIn=…][&receiptAge=old]
 *     [&reminderShown=yesterday]
 *   - register: ok | cap (register_account_deletion answers true | false, the 20-registration refusal)
 *   - delete: the delete-account answers in order, comma-separated, the last one repeats:
 *     noAnswer | deleted | unauthorized | failed
 *   - status: the account-deletion-status answers in order, the last repeats: pending | notFound | deleted | noAnswer
 *   - refresh: the one session refresh before a wipe on not_found: refreshed | refused (default refused)
 *   - signIn: what the sign-in-needed state's Sign in does, in order: sameAccount | cancel | otherAccount
 *   - receiptAge=old: receipts this phone saves are dated 2 hours back, so `pending` is final at once (a flow can't
 *     wait an hour). Without it a receipt is dated now.
 *   - reminderShown=yesterday: sets the still-pending reminder's day key (`tothe100.delete-pending-shown.v1`) to the
 *     day before, so the next start or foreground is a new day for the reminder. Nothing else about time is faked.
 * Kept in the app's own storage like app-lock-fake, so it survives a restart (the start check needs that); Maestro's
 * clearState removes it. Gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), then Home. Opening it again
 * replaces the answers but keeps any receipt already stored.
 */
export const accountServerFakeParams = {
  register: ['ok', 'cap'],
  delete: ['noAnswer', 'deleted', 'unauthorized', 'failed'],
  status: ['pending', 'notFound', 'deleted', 'noAnswer'],
  refresh: ['refreshed', 'refused'],
  signIn: ['sameAccount', 'cancel', 'otherAccount'],
  receiptAge: ['old'],
  reminderShown: ['yesterday'],
} as const satisfies Record<string, readonly string[]>

/** Parameters every account-server-fake link must give (the rest have defaults). */
export const accountServerFakeRequired: readonly string[] = ['register', 'delete', 'status']

/** Parameters that take a comma-separated sequence of answers (one per request, the last repeats). */
export const accountServerFakeSequences: readonly string[] = ['delete', 'status', 'signIn']

/** Scenarios the flows may ask of the account-delete-fake link (see above). */
export const accountDeleteFakeScenarios = ['noAnswerThenDeleted', 'noAnswer', 'deleted', 'noAccount'] as const

/** IDs that are F15's: a flow may select one of these only if it is on the proposed list. */
export const isPrivacyF15Id = (testId: string): boolean =>
  /^me\.(deleteHealth|deleteHealthConfirm|deleteAccount|deleteAccountConfirm)(\.|$)/.test(testId) ||
  testId === 'me.privacy.deleteHealth' ||
  testId === 'me.privacy.deleteAccount'

/**
 * English copy the flows assert, exactly as in docs/design/other-screens.md (Halimat; Dr. Fatima checked the
 * deletion wording). privacyFlows.test.ts checks every line is still in the design and that the flows match it.
 * `{healthApp}` is "Apple Health" or "Health Connect"; the flows match it with `.*`.
 */
export const deleteHealthCopy = {
  row: 'Delete my health information',
  title: 'Delete your health information?',
  // Decision 58 (Round 20, Halimat; wording by Dr. Fatima): sleep comes back from the moment of deletion, steps from
  // the next full calendar day, because Health gives steps as one total per day.
  restartLine:
    'Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first.',
  undoLine: "This can't be undone.",
  confirmTitle: 'Delete your health information now?',
  confirmBody: "It's deleted from this phone straight away. This can't be undone.",
  confirm: 'Delete',
  keep: 'Keep it',
  doneTitle: 'Your health information is deleted',
  doneOffLine: 'Your score stays off. You can turn it back on in Me.',
  healthOffBodyWithDelete:
    "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.",
} as const

/** Wording a ruling retired: no flow may expect it on screen. */
export const retiredPrivacyCopy = ['from today on'] as const

/**
 * Account deletion step 1 title (string inventory row 363; other-screens 3, Round 19: "Delete your account?", naming
 * the action as the row does, W2; signed off by Dr. Fatima, F15 checklist 9.5).
 */
export const deleteAccountCopy = {
  title: 'Delete your account?',
} as const

/**
 * English of the round-22 receipt states, exactly as in other-screens 3 (Halimat #148; Dr. Fatima approved the sign-in
 * line, receipt check 5 item 5, and the Keep rules, item 4). Not in core-i18n yet (DR-F2): the flows check by ID; these
 * lines are checked against the design and the banned words.
 */
export const deleteAccountReceiptCopy = {
  keepAccount: 'Keep my account',
  keptToast: "We'll stop reminding you to finish deleting your account.",
  signInAgainBody: 'Sign in again to finish deleting your account.',
  capBody: "This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you.",
} as const

/** The sign-in-needed state never says these (other-screens 3: plain words, W3, W9). */
export const signInNeededBannedWords = ['session', 'token', 'expired'] as const

/** The Keep path never says these (Dr. Fatima, receipt check 5 item 4 (e): no "Are you sure", no loss wording). */
export const keepAccountBannedWords = ['are you sure', 'lose', 'losing', 'miss ', 'gone forever'] as const

/** Words the deletion copy must never use (other-screens: never "lost", "wiped" or "erased forever"; no "error"). */
export const bannedDeletionWords = ['lost', 'wiped', 'erased forever', 'error'] as const
