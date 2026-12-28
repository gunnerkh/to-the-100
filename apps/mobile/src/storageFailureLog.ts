import { describeStorageFailure } from '@tothe100/platform-storage'
import { appCrashReports } from './crashReportServices'

export type StorageFailureContext = 'onboarding' | 'checkIn' | 'mealLog' | 'weeklyReview' | 'quitPlan' | 'focusDays' | 'savedReadings' | 'pastReadings' | 'reviewDays' | 'appOpen' | 'healthAnswersDiffer'

// Development builds: logs the StorageError code and its causes, with key material removed.
// Release builds log nothing and keep the friendly error screen. After a yes to crash reports the error is reported, without
// its message, its causes or the context (RF-196).
export const logStorageFailure = (context: StorageFailureContext, error: unknown, isDev: boolean = __DEV__): void => {
  appCrashReports().report(error)
  if (!isDev) return
  console.warn(`[storage] ${context} could not load: ${describeStorageFailure(error)}`)
}
