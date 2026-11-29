import { createHealthAdapter } from '@tothe100/platform-health'
import {
  createCheckInRepository,
  createFoodDayRepository,
  createOnboardingRepository,
  openEncryptedDatabase,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { Linking } from 'react-native'
import { createCheckInStore, type CheckInStore } from './checkInStore'
import { healthConsentPurpose } from './consts'
import type { OnboardingServices } from './hooks'
import { i18n } from './i18n'
import { createMealLogStore, type MealLogStore } from './mealLogStore'
import { createOnboardingStore, type OnboardingStore } from './onboardingStore'

const deviceRegion = (): string | null => getLocales()[0]?.regionCode ?? null

// The real services for the app. Nothing here sends onboarding answers off the phone.
export const createAppOnboardingServices = (): OnboardingServices => ({
  healthAdapter: createHealthAdapter(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  region: deviceRegion(),
  now: () => new Date(),
  openUrl: (url) => Linking.openURL(url),
  // TODO(Sulaman): ask through platform-notifications (expo-notifications, local only) once it exists.
  requestNotificationPermission: async () => undefined,
  // TODO(Gunduz): Supabase Auth (Apple, Google, email magic link). Until then onboarding ends on the phone.
  signIn: async () => 'unavailable',
})

let openingDatabase: Promise<SqlDatabase> | null = null

// One encrypted connection for the whole app. A failed open is not kept, so "Try again" opens it again.
const openAppDatabase = (): Promise<SqlDatabase> => {
  openingDatabase ??= openEncryptedDatabase().then(
    ({ db }) => db,
    (error: unknown) => {
      openingDatabase = null
      throw error
    },
  )
  return openingDatabase
}

export const openAppCheckInStore = async (): Promise<CheckInStore> =>
  createCheckInStore(createCheckInRepository(await openAppDatabase()), { now: () => new Date(), newId: randomUUID })

// Snap or say's confirmed AI meal results (food_days), in the same encrypted database.
export const openAppMealLogStore = async (): Promise<MealLogStore> =>
  createMealLogStore(createFoodDayRepository(await openAppDatabase()), { now: () => new Date(), newId: randomUUID })

export const openAppOnboardingStore = async (): Promise<OnboardingStore> => {
  const db = await openAppDatabase()
  return createOnboardingStore(createOnboardingRepository(db), {
    consentPurpose: healthConsentPurpose,
    now: () => new Date(),
    newId: randomUUID,
    region: deviceRegion(),
    language: i18n.language,
  })
}
