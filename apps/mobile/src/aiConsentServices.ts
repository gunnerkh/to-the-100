import { createOnboardingRepository } from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import { appHealthConsentChanges, openAppSync, openPersonalDatabase } from './onboardingServices'

let gate: AiConsentGate | null = null

// The app's AI reading consent gate: the encrypted database's `consents` table and the app's sync outbox. One for
// the whole app, shared by Snap or say, the consent route and Me → Privacy and data.
export const appAiConsentGate = (): AiConsentGate => {
  gate ??= createAiConsentGate({
    openConsents: async () => createOnboardingRepository(await openPersonalDatabase()),
    openSync: openAppSync,
    newId: randomUUID,
    now: () => new Date(),
    region: getLocales()[0]?.regionCode ?? null,
    onHealthConsentChanged: appHealthConsentChanges.notify,
  })
  return gate
}
