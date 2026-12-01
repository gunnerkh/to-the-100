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

/** "Delete my account": Sulaman's screen (PR #112), proposed by Malik in PR #111; not in the design table yet. */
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
]

/** The IDs F15 adds that the flows use. The rest of each flow uses IDs the app already sets (Home, Me, consent). */
export const proposedPrivacyFlowTestIds: readonly string[] = [...deleteHealthTestIds, ...deleteAccountTestIds]

/**
 * IDs a privacy flow selects that the app does not set yet, with what each waits for. privacyFlows.test.ts fails when
 * one of them appears in apps/mobile/src, so the entry goes in the same change that adds the ID to the app.
 */
export const privacyIdsAwaitingApp: Readonly<Record<string, string>> = {
  // other-screens: "Only once Export my data exists (F15)". Gunduz builds the server part of Export this round.
  'me.deleteHealth.exportLine': 'Export my data (F15)',
}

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
