// PROPOSED test IDs for F15, the two delete paths in Me → Privacy and data, written before the screens exist.
// Sulaman is building them now; the flows tagged `privacy` + `pending` use only the IDs below. When his screens land:
// compare this list with his IDs, rename here and in the flows in one change (privacyFlows.test.ts keeps both in
// step), run the flows, then remove `pending`. Plan: docs/qa/f15-test-plan.md.
//
// Sources:
// - "Delete my health information": Halimat's test ID table, docs/design/other-screens.md ("Test IDs" under
//   "Delete my health information (F15)"). Every ID here is in that table; privacyFlows.test.ts checks it.
// - "Delete my account": no test IDs in the design or in Hirao's F15 plan yet. GUESSED by Malik on the same pattern
//   (row under `me.privacy`, step 1 screen root `me.deleteAccount`, step 2 dialog root `me.deleteAccountConfirm`).
//   Halimat or Sulaman to confirm or rename.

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

/** "Delete my account": GUESSED (no table in the design yet). */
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
  // "from now on" (Dr. Fatima's F15 checklist R1/R6; Halimat's branch halimat-answers-day1): the import restarts
  // from the moment of deletion, not from midnight.
  restartLine:
    'Your score will start again from the beginning, and the app will copy steps and sleep from {healthApp} again, from now on. To stop that, turn off health information first.',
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

/**
 * Design text replaced by a later ruling but still on main until the copy PR merges. The design check accepts it only
 * in place of the line named here; no flow may expect it. DROP this when halimat-answers-day1 is on main.
 */
export const designTextAwaitingMerge: Partial<Record<keyof typeof deleteHealthCopy, string>> = {
  restartLine:
    'Your score will start again from the beginning, and the app will copy steps and sleep from {healthApp} again, from today on. To stop that, turn off health information first.',
}

/** Wording a ruling retired: no flow may expect it on screen. */
export const retiredPrivacyCopy = ['from today on'] as const

/** Account deletion step 1 title (string inventory row 363, `settings.delete.confirmTitle`; other-screens Me tab). */
export const deleteAccountCopy = {
  title: 'Delete everything?',
} as const

/** Words the deletion copy must never use (other-screens: never "lost", "wiped" or "erased forever"; no "error"). */
export const bannedDeletionWords = ['lost', 'wiped', 'erased forever', 'error'] as const
