import { createHealthAdapter } from '@tothe100/platform-health'
import { createOnboardingRepository, openEncryptedDatabase } from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { Linking } from 'react-native'
import { healthConsentPurpose } from './consts'
import type { OnboardingServices } from './hooks'
import { i18n } from './i18n'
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

export const openAppOnboardingStore = async (): Promise<OnboardingStore> => {
  const { db } = await openEncryptedDatabase()
  return createOnboardingStore(createOnboardingRepository(db), {
    consentPurpose: healthConsentPurpose,
    now: () => new Date(),
    newId: randomUUID,
    region: deviceRegion(),
    language: i18n.language,
  })
}
