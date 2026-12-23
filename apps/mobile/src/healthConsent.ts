import { createOnboardingRepository, readHealthConsentFacts, type HealthConsentFacts, type OnboardingRepository, type RepositoryHooks, type SqlDatabase } from '@tothe100/platform-storage'
import { healthConsentStatusFor, type HealthConsentFloors, type HealthConsentStatus } from '@tothe100/platform-sync'
import { consentMarketFor, consentMarkets, healthConsentText, type ConsentMarket, type HealthConsentText } from './consts'
import type { HealthConsentState } from './onboardingAnswers'

// The one answer to "is the health-data consent on" (architecture 13.4, phone item 4; RF-127). Everything that asks it
// goes through here: the onboarding provider (Home, Health reads, scoring, the check-in, meal logs), sync and AI reading.

/** The majors of the texts in this build, which are its built-in floors (C5). */
export const healthTextMajors = (text: HealthConsentText = healthConsentText): HealthConsentFloors =>
  Object.fromEntries(consentMarkets.map((market) => [market, text[market].major]))

export const healthConsentStatusOf = (facts: HealthConsentFacts, text?: HealthConsentText): HealthConsentStatus =>
  healthConsentStatusFor(facts.latest, facts.market, healthTextMajors(text), facts.fetchedFloors)

/** The status as the screens keep it: null means never answered. Only 'granted' means on. */
export const healthConsentStateOf = (facts: HealthConsentFacts, text?: HealthConsentText): HealthConsentState | null => {
  const { status } = healthConsentStatusOf(facts, text)
  return status === 'none' ? null : status
}

const isOldDefaultVersion = (version: string | undefined): boolean => version?.endsWith('-default') === true

/** The latest decision was made on the old text for "every other region", which also covered the UK, the US and Switzerland. */
export const hasOldDefaultDecision = (facts: HealthConsentFacts): boolean => isOldDefaultVersion(facts.latest?.version)

/**
 * The market whose text is shown, and saved with the answer: the saved one. Without one, the phone's region is the
 * default (onboarding screen 3), and so it is after an old `-default` decision, whose migrated `ww` nobody chose
 * (Dr. Fatima's ruling, 22 Dec 2026). A market saved since then by an answer, or on another phone, is kept.
 */
export const consentMarketToShow = (facts: HealthConsentFacts, region: string | null): ConsentMarket => {
  const wasNeverChosen = facts.market === null || (facts.market === 'ww' && hasOldDefaultDecision(facts))
  return wasNeverChosen || facts.market === null ? consentMarketFor(region) : facts.market
}

/** The app's onboarding repository. Use this, not `createOnboardingRepository`, whose own rule knows no versions. */
export const openOnboardingRepository = (db: SqlDatabase, hooks: RepositoryHooks = {}, text?: HealthConsentText): OnboardingRepository =>
  createOnboardingRepository(db, {
    ...hooks,
    isHealthConsentOn: async (database) => healthConsentStatusOf(await readHealthConsentFacts(database), text).status === 'granted',
  })
