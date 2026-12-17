import { describeStorageFailure } from '@tothe100/platform-storage'

export type StorageFailureContext = 'onboarding' | 'checkIn' | 'mealLog' | 'weeklyReview' | 'quitPlan' | 'focusDays' | 'appOpen'

// Development builds only: logs the StorageError code and its causes, with key material removed.
// Release builds log nothing and keep the friendly error screen.
export const logStorageFailure = (context: StorageFailureContext, error: unknown, isDev: boolean = __DEV__): void => {
  if (!isDev) return
  console.warn(`[storage] ${context} could not load: ${describeStorageFailure(error)}`)
}
