import { createOnboardingRepository, readHealthConsentFacts, type CheckHealthAgreement, type HealthConsentFacts, type HealthSaveRefusal, type OnboardingRepository, type RepositoryHooks, type SqlDatabase } from '@tothe100/platform-storage'
import { healthConsentStatusFor, healthTextCounts, type HealthConsentFloors, type HealthConsentStatus } from '@tothe100/platform-sync'
import { consentMarketFor, consentMarkets, healthConsentText, healthConsentVersionFor, type ConsentMarket, type HealthConsentText } from './consts'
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
 * The saved market, or null when nobody chose one. After an old `-default` decision that is so for `ww`, which a migration
 * wrote (Dr. Fatima's ruling, 22 Dec 2026). "Another country" picked in Me then counts only once an agreement is answered
 * (Hirao, RF-130): the phone keeps no mark of the choice.
 */
export const chosenConsentMarket = (facts: HealthConsentFacts): ConsentMarket | null =>
  facts.market === 'ww' && hasOldDefaultDecision(facts) ? null : facts.market

/**
 * The market whose text is shown, and saved with the answer: the chosen one. Without one, the phone's region is the
 * default (onboarding screen 3).
 */
export const consentMarketToShow = (facts: HealthConsentFacts, region: string | null): ConsentMarket =>
  chosenConsentMarket(facts) ?? consentMarketFor(region)

/** Why a stored "yes" no longer counts. The screens that ask again say it (RF-156). */
export type PauseReason = 'countryChanged' | 'textChanged'

/**
 * Null: health is not paused, so it is on, or it is off after a "no" or with no answer. `countryChanged`: here or on another
 * phone (RF-130), and only with a saved country, because without one the person changed nothing. `textChanged`: everything
 * else, so also this app being too old for the new text, and an old answer without a saved country (Dr. Fatima, 23 Dec 2026:
 * only team phones have one).
 */
export const pauseReasonFor = (facts: HealthConsentFacts, text?: HealthConsentText): PauseReason | null => {
  const status = healthConsentStatusOf(facts, text)
  if (status.status !== 'askAgain' && status.status !== 'updateApp') return null
  const isCountryChanged = facts.market !== null && status.status === 'askAgain' && status.reason === 'marketChanged'
  return isCountryChanged ? 'countryChanged' : 'textChanged'
}

/** With this country saved, a stored "yes" waits for an answer. Never after a "no" or with no answer: health is off then. */
export const pausesHealthIn = (facts: HealthConsentFacts, market: ConsentMarket, text?: HealthConsentText): boolean =>
  pauseReasonFor({ ...facts, market }, text) !== null

/** Whether the server accepts a "yes" to this build's text for the market. Such a "yes" is never stored when it doesn't. */
export const acceptsHealthText = (facts: HealthConsentFacts, market: ConsentMarket, text?: HealthConsentText): boolean =>
  healthTextCounts(market, healthTextMajors(text), facts.fetchedFloors)

// "1.2-uk" -> [1, 2]. An old dated version is older than any text of this form.
const versionNumbersOf = (version: string): readonly [number, number] => {
  const [, major, minor] = /^(\d+)\.(\d+)-/.exec(version) ?? []
  return [Number(major ?? 0), Number(minor ?? 0)]
}

/**
 * Health is on for this market from a newer text than this build has (a "yes" in a newer app, on another phone or before
 * a downgrade). A "yes" here then stores nothing and counts as done: this build's older text would replace the newer one,
 * and the person would be asked again once the server requires the newer one. A "no" is always stored.
 */
export const hasNewerHealthGrant = (facts: HealthConsentFacts, market: ConsentMarket, text?: HealthConsentText): boolean => {
  if (!facts.latest || facts.market !== market || healthConsentStatusOf(facts, text).status !== 'granted') return false
  const [storedMajor, storedMinor] = versionNumbersOf(facts.latest.version)
  const [major, minor] = versionNumbersOf(healthConsentVersionFor(market, text))
  return storedMajor > major || (storedMajor === major && storedMinor > minor)
}

/**
 * Asking now would not help: this build's text is too old, so the screens say "Update the app" instead (family.md 12.3).
 * Also for someone who never answered or said "no". Not while health is on: a "yes" given in a newer app still counts here.
 */
export const needsAppUpdate = (facts: HealthConsentFacts, region: string | null, text?: HealthConsentText): boolean =>
  healthConsentStatusOf(facts, text).status !== 'granted' && !acceptsHealthText(facts, consentMarketToShow(facts, region), text)

/** Whether the health-data consent counts now, asked inside a write's own transaction. */
export const isHealthConsentOnIn = async (db: SqlDatabase, text?: HealthConsentText): Promise<boolean> =>
  healthConsentStatusOf(await readHealthConsentFacts(db), text).status === 'granted'

/** Why no health information is saved now, or null. */
export const healthSaveRefusalFor = (facts: HealthConsentFacts, region: string | null, text?: HealthConsentText): HealthSaveRefusal | null => {
  const { status } = healthConsentStatusOf(facts, text)
  if (status === 'granted') return null
  if (status === 'declined') return 'healthOff'
  return needsAppUpdate(facts, region, text) ? 'updateFirst' : 'agreementNeeded'
}

/**
 * The app's check inside every save of health information (RF-250), with the text versions and the saved country. A "no" comes
 * first, also when this build's text is too old. `region`: the phone's, for when no country is saved (`needsAppUpdate`).
 */
export const healthAgreementCheck =
  (region: string | null, text?: HealthConsentText): CheckHealthAgreement =>
  async (transaction) =>
    healthSaveRefusalFor(await readHealthConsentFacts(transaction), region, text)

/**
 * The app's onboarding repository. Use this, not `createOnboardingRepository`, whose own rule knows no versions. `region`: the
 * phone's, for the reason of a refused save (`healthAgreementCheck`).
 */
export const openOnboardingRepository = (db: SqlDatabase, { region = null, ...hooks }: RepositoryHooks & { region?: string | null } = {}, text?: HealthConsentText): OnboardingRepository =>
  createOnboardingRepository(db, {
    ...hooks,
    isHealthConsentOn: (database) => isHealthConsentOnIn(database, text),
    checkHealthAgreement: healthAgreementCheck(region, text),
  })
