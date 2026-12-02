// Export my data (story PD4; Hirao's F15 plan 4; decision 56: needed before public launch, not for the first test
// build). Written before the button: Sulaman wires it this round (decision 60). exportFlows.test.ts checks these
// against the flows and apps/mobile/src. Plan: docs/qa/export-test-plan.md.

/**
 * Export test IDs for the Me row, proposed by Malik on Sulaman's ExportLine pattern (#147: the delete links are
 * `<id>`, `<id>.preparing` while the file is built, `<id>.tryAgain` after a failure). Export test plan finding EF1: #147
 * has the links on both deletes but no "Export my data" row in Me → Privacy and data yet (PD4's entry point).
 */
export const proposedExportTestIds: readonly string[] = ['me.privacy.export', 'me.privacy.export.preparing', 'me.privacy.export.tryAgain']

/** The link on step 1 of both deletes (other-screens: `exportLine`, "To keep a copy, export your data first."). */
export const deleteExportLineIds: readonly string[] = [
  'me.deleteHealth.exportLine',
  'me.deleteHealth.exportLine.preparing',
  'me.deleteHealth.exportLine.tryAgain',
  'me.deleteAccount.exportLine',
  'me.deleteAccount.exportLine.preparing',
  'me.deleteAccount.exportLine.tryAgain',
]

/**
 * IDs the export flows select that the app does not set yet. exportFlows.test.ts fails when one appears in
 * apps/mobile/src, so each entry goes in the change that adds it. The delete links and their parts come with
 * Sulaman's #147 (which also empties privacyIdsAwaitingApp): whichever of #147 and this PR merges second removes the
 * `deleteExportLineIds` entries here; the row's entries go with the Me row.
 */
export const exportIdsAwaitingApp: Readonly<Record<string, string>> = Object.fromEntries(
  [...proposedExportTestIds, ...deleteExportLineIds].map((testId) => [testId, 'Export my data (PD4)']),
)

/**
 * Development-only links the export flows open that the app doesn't have yet. Ask for Sulaman (finding EF2):
 *   tothe100://debug/export-fake?build=failOnce|fail
 *     failOnce: the next file build fails, the one after works; fail: every build fails until the app restarts.
 * Gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), then Home. A release build never reads it.
 */
export const exportDebugLinksAwaitingApp: Readonly<Record<string, string>> = {
  'export-fake': 'make the file build fail (finding EF2)',
}

export const exportFakeBuild = ['failOnce', 'fail'] as const

/** English the flows assert (core-i18n). */
export const exportCopyKeys = ['me.privacy.deleteAccount.exportLine'] as const

/**
 * Keys the flows need that core-i18n doesn't have yet (export test plan finding EF3): the health delete's export line
 * (string inventory row 593, other-screens line 15) is in none of en.ts, az.ts, ja.ts. exportFlows.test.ts fails once
 * it exists, so it moves to `exportCopyKeys` in that change.
 */
export const exportKeysAwaitingI18n = ['me.privacy.deleteHealth.exportLine'] as const

/** The file name rule (F15 plan 4; PD4). */
export const exportFileNamePattern = /^tothe100-export-\d{4}-\d{2}-\d{2}\.json$/
