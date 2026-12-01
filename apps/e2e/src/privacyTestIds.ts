// Test IDs for F15, the two delete paths in Me → Privacy and data. Written before the screens (PR #111); the screens
// are on main since PR #112 (Sulaman) and set every ID below except `me.deleteHealth.exportLine`, which waits for
// Export my data (`privacyIdsAwaitingApp`). privacyFlows.test.ts checks both directions against apps/mobile/src.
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
  // Its text (Halimat, other-screens 3, round 19; F16): new IDs, not set by the app yet (see privacyTextAwaitingApp).
  'me.deleteAccount.unknown.title',
  'me.deleteAccount.unknown.body',
  // Done (Halimat, other-screens 3 "Working and end states"; not built yet, see `privacyIdsAwaitingApp`).
  'me.deleteAccount.state.done',
  'me.deleteAccount.done.title',
  'me.deleteAccount.done.body',
  'me.deleteAccount.done.planLine',
  'me.deleteAccount.done.storeLink',
  'me.deleteAccount.done.close',
]

/** The account done state's IDs (other-screens 3 test ID table). privacyFlows.test.ts checks they are in the design. */
export const deleteAccountDoneTestIds: readonly string[] = deleteAccountTestIds.filter((testId) => /\.done(\.|$)/.test(testId))

/** The IDs F15 adds that the flows use. The rest of each flow uses IDs the app already sets (Home, Me, consent). */
export const proposedPrivacyFlowTestIds: readonly string[] = [...deleteHealthTestIds, ...deleteAccountTestIds]

/**
 * IDs a privacy flow selects that the app does not set yet, with what each waits for. privacyFlows.test.ts fails when
 * one of them appears in apps/mobile/src, so the entry goes in the same change that adds the ID to the app.
 */
export const privacyIdsAwaitingApp: Readonly<Record<string, string>> = {
  // other-screens: "Only once Export my data exists (F15)". Gunduz builds the server part of Export this round.
  'me.deleteHealth.exportLine': 'Export my data (F15)',
  // The account done state (other-screens 3). `.state.done`, `.done.title` and `.done.body` are not listed: the app's
  // templates `me.deleteAccount.state.${end}` and `me.deleteAccount.${end}.title|body` already match them, so the
  // ID check can't tell. `privacyPhasesAwaitingApp` below holds the whole state instead.
  'me.deleteAccount.done.planLine': 'Account done state (Sulaman, other-screens 3)',
  'me.deleteAccount.done.storeLink': 'Account done state (Sulaman, other-screens 3)',
  'me.deleteAccount.done.close': 'Account done state (Sulaman, other-screens 3)',
}

/**
 * Phases a privacy flow expects that `DeleteAccountPhase` (apps/mobile/src/deleteAccountFlow.ts) doesn't have yet.
 * privacyFlows.test.ts fails once the phase is in the app, so the entry goes in the same change.
 */
export const privacyPhasesAwaitingApp: Readonly<Record<string, string>> = {
  done: 'Account done state after the wipe, Done goes to Welcome (Sulaman, other-screens 3)',
}

/**
 * Text a privacy flow expects that the app doesn't show yet, as the translation key's last part. The IDs
 * `me.deleteAccount.unknown.title` and `.body` match the app's end-state templates already, so the ID check can't
 * tell; this holds them until the screen calls t('…unknownTitle'). privacyFlows.test.ts fails once it does.
 */
export const privacyTextAwaitingApp: Readonly<Record<string, string>> = {
  unknownTitle: 'F16: the unknown state shows no text (Seima key, Sulaman screen)',
  unknownBody: 'F16: the unknown state shows no text (Seima key, Sulaman screen)',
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
  'account-delete-fake': 'Fake delete-account answers for the unknown and done flows (Sulaman)',
}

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
 * Account deletion step 1 title (string inventory row 363, `settings.delete.confirmTitle`; other-screens Me tab). The
 * rest of the account copy on main is Sulaman's draft (core-i18n `me.privacy.deleteAccount`), not asserted until
 * Halimat's final text and Dr. Fatima's check.
 */
export const deleteAccountCopy = {
  title: 'Delete everything?',
} as const

/** Words the deletion copy must never use (other-screens: never "lost", "wiped" or "erased forever"; no "error"). */
export const bannedDeletionWords = ['lost', 'wiped', 'erased forever', 'error'] as const
