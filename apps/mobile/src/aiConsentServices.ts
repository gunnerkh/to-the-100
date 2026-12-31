import { randomUUID } from 'expo-crypto'
import { getLocales } from 'expo-localization'
import { createAiConsentGate, type AiConsentGate, type AiConsentGateDependencies } from './aiConsent'
import { openOnboardingRepository } from './healthConsent'
import { appHealthConsentChanges, openAppSync, openPersonalDatabase } from './onboardingServices'

let gate: AiConsentGate | null = null

// The app's AI reading consent gate: the encrypted database's `consents` table and the app's sync outbox. One for
// the whole app, shared by Snap or say, the consent route and Me → Privacy and data.
export const appAiConsentGate = (): AiConsentGate => {
  gate ??= createAiConsentGate({
    openConsents: async () => openOnboardingRepository(await openPersonalDatabase()),
    openSync: openAppSync,
    newId: randomUUID,
    now: () => new Date(),
    region: getLocales()[0]?.regionCode ?? null,
    onHealthConsentChanged: appHealthConsentChanges.notify,
    // One left out fails the type check, as in onboardingServices.ts.
  } satisfies Required<Omit<AiConsentGateDependencies, 'currentMajor'>>)
  return gate
}
