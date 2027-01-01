import type { CheckInStoreDependencies } from './checkInStore'
import type { OnboardingServices } from './hooks'
import type { PastReadingsStoreOptions } from './pastReadings'
import type { SavedReadingsStoreOptions } from './savedReadings'
import type { WeeklyReviewStoreDependencies } from './weeklyReviewStore'

// "None" for the safeguards a store or service must be given (health erase, past scores, account gate), so the app's own
// wiring can't forget one. A test spreads the one it needs first and then gives the safeguards it is about. Never used by
// the app: `safeguardWiring.test.ts` checks that its wiring has no "none".

export const noCheckInSafeguards = {
  onExternalChange: undefined,
  onHealthErased: undefined,
  healthEraseCount: undefined,
  readHealthEraseCount: undefined,
  scoreSnapshots: undefined,
} satisfies Partial<CheckInStoreDependencies>

export const noWeeklyReviewSafeguards = {
  onExternalChange: undefined,
  onHealthErased: undefined,
  healthEraseCount: undefined,
  readHealthEraseCount: undefined,
  readScoreChanges: undefined,
  isSetupCopied: undefined,
} satisfies Partial<WeeklyReviewStoreDependencies>

export const noSavedReadingsSafeguards = {
  onExternalChange: undefined,
  readHealthEraseCount: undefined,
  readScoreChanges: undefined,
} satisfies SavedReadingsStoreOptions

export const noPastReadingsSafeguards = { onExternalChange: undefined, readHealthEraseCount: undefined } satisfies PastReadingsStoreOptions

export const noMealLogSafeguards = { onExternalChange: undefined, drinkDays: undefined, loadCheckIns: undefined, readHealthEraseCount: undefined }

export const noFocusDaysSafeguards = { onExternalChange: undefined }

export const noServiceSafeguards = {
  deleteHealthWeight: undefined,
  healthImportFloor: undefined,
  healthAnswersDiffer: undefined,
  onHealthTextShown: undefined,
  onAccountChange: undefined,
  needHelp: undefined,
  clearPhotoFiles: undefined,
  clearExportFolder: undefined,
  mayEraseWait: undefined,
} satisfies Partial<OnboardingServices>
