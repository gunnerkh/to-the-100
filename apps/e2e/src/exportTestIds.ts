// Export my data (story PD4; Hirao's F15 plan 4; decision 56: needed before public launch, not for the first test
// build). Written before the button: Sulaman wires it this round (decision 60). exportFlows.test.ts checks these
// against the flows and apps/mobile/src. Plan: docs/qa/export-test-plan.md.

/**
 * Export test IDs for the Me row that the flows select, as named in other-screens "Export my data" (Halimat): the row,
 * `.preparingLine` while the file is built, `.tryAgain` after a failure. The row also sets `.helperLine`, `.notice` and
 * `.failedLine` (unit-tested in apps/mobile exportRow.test.tsx). Finding EF1 closed: the row is in Me → Privacy and data.
 */
export const proposedExportTestIds: readonly string[] = ['me.privacy.export', 'me.privacy.export.preparingLine', 'me.privacy.export.tryAgain']

/** The link on step 1 of both deletes (other-screens: `exportLine`, "To keep a copy, export your data first."). */
export const deleteExportLineIds: readonly string[] = [
  'me.deleteHealth.exportLine',
  'me.deleteAccount.exportLine',
]

/**
 * IDs the export flows select that the app does not set yet. exportFlows.test.ts fails when one appears in
 * apps/mobile/src, so each entry goes in the change that adds it. Empty: the delete links came with #147, the Me row
 * and its parts with Sulaman's Export row PR.
 */
export const exportIdsAwaitingApp: Readonly<Record<string, string>> = {}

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
export const exportCopyKeys = ['me.privacy.deleteAccount.exportLine', 'me.privacy.deleteHealth.exportLine'] as const

/**
 * Keys the flows need that core-i18n doesn't have yet. exportFlows.test.ts fails once one exists, so it moves to
 * `exportCopyKeys` in that change. Empty since #149 added `me.privacy.deleteHealth.exportLine` (EF3, inventory 593).
 */
export const exportKeysAwaitingI18n: readonly string[] = []

/** The file name rule (F15 plan 4; PD4). */
export const exportFileNamePattern = /^tothe100-export-\d{4}-\d{2}-\d{2}\.json$/
