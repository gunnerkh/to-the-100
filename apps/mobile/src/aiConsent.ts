import type { ConsentRecord, OnboardingRepository } from '@tothe100/platform-storage'
import { consentMajor, consentMarket, type Outbox } from '@tothe100/platform-sync'
import {
  aiConsentText,
  aiConsentVersionFor,
  aiLoggingConsentPurpose,
  consentLanguageOf,
  consentMarketFor,
  healthConsentVersionFor,
  type ConsentMarket,
} from './consts'
import {
  acceptsHealthText,
  chosenConsentMarket,
  consentMarketToShow,
  hasNewerHealthGrant,
  hasOldDefaultDecision,
  healthConsentStateOf,
  needsAppUpdate,
  pauseReasonFor,
  pausesHealthIn,
  type PauseReason,
} from './healthConsent'
import type { HealthConsentState } from './onboardingAnswers'

// The AI reading consent gate (snap-confirm 15; compliance 3.3). Check 1 before anything is captured or sent: the
// latest local `aiLogging` decision must be a grant at the current text's major version, for the saved country. Every
// decision is a new row (the table is append-only) and goes to the server through the sync outbox, so `ai-extract` sees
// the same answer; a decision still waiting in the outbox is pushed before the first read (15.1).

// granted: the latest decision is a grant of the current major (or a later one), for the saved country.
// changed: the latest decision is a grant of an older major; asked again with the "We've changed…" line (15.5).
// countryChanged: it is for another country than the saved one (RF-172). Nothing is stored for that, so it counts again
// after going back to its country.
// needed: never asked, declined ("Choose foods instead", "Not now") or withdrawn in Me.
export type AiConsentStatus = 'granted' | 'needed' | 'changed' | 'countryChanged'

// The AI reading row in Me. paused: a "yes" is kept, and it counts again after a "yes" to the health agreement (RF-170).
// pausedUpdate: the same, but this app is too old for that agreement, and the newer one may ask about AI reading again.
export type AiReadingState = 'on' | 'off' | 'paused' | 'pausedUpdate'

/** Why the AI screen asks again, and it says so; null when it is not again. */
export const askAgainReasonOf = (status: AiConsentStatus): PauseReason | null =>
  status === 'changed' ? 'textChanged' : status === 'countryChanged' ? 'countryChanged' : null

// After the server refused a read, the sync that brings the reason from another phone gets this long.
export const serverRefusalSyncLimitMs = 4000

// The health-data text to show (RF-130): its market, or "Update the app" instead when this build's text is too old.
// `reason`: why it is asked again, and the screen says so; null when it is not (RF-156).
export type HealthText = { market: ConsentMarket; needsAppUpdate: boolean; reason: PauseReason | null }

// Which answer to the health agreement could not be saved. Each has its own line: after a failed "no" an old "yes" is still
// stored, so nothing may sound as if it was turned off (Dr. Fatima, 23 Dec 2026).
export type FailedHealthAnswer = 'yes' | 'no' | null

// The health row in Me (RF-130). `country`: null when none was chosen.
export type HealthSetting = { state: HealthConsentState | null; country: ConsentMarket | null }

// needsConfirm: nothing is saved yet, because the change would pause the score.
// saved: health stays off, or an earlier "yes" counts again. askAgain: saved, and the agreement waits for an answer.
export type CountryChange = 'needsConfirm' | 'saved' | 'askAgain'

export type AiConsentGate = {
  // The consent market: the saved one, or the phone's region before one is saved (RF-127). It decides the health-data
  // text and whether the AI screen uses the checkbox variant (consent ruling 2: on for Azerbaijan). Never rejects: when
  // it can't be read the region's is shown, and `answerHealth` reads it again before it stores anything. Asks for a sync
  // pass, which it doesn't wait for: the answer then says that this phone knew the latest one from another phone (RF-226).
  healthText: () => Promise<HealthText>
  // For the row in Me. Rejects when it can't be read.
  healthSetting: () => Promise<HealthSetting>
  // Decision 44: 'needed' whenever the health-data consent is off, or was off when the AI grant was made.
  status: () => Promise<AiConsentStatus>
  // For the AI reading row in Me. Rejects when it can't be read.
  readingState: () => Promise<AiReadingState>
  // `status` after the server answered `consent_required`. When this phone still says 'granted', another phone knows
  // more: one sync first, for at most `serverRefusalSyncLimitMs`. Rejects only when the status can't be read.
  statusAfterRefusal: () => Promise<AiConsentStatus>
  // Decision 44: Snap or say asks for the health-data consent first when this is false, then the AI consent.
  hasHealthConsent: () => Promise<boolean>
  // Stores the decision on the phone at once, with the country and the language of the text shown, and asks sync to
  // push it. `market` null: no text was shown ("Turn off" in Me), so a "no" copies both from the answer it ends. Throws
  // when the row could not be stored (nothing changed then), and for a grant to another country's text than the saved one.
  // A grant without the health-data consent throws StorageError 'healthConsentRequired' (decision 44).
  decide: (granted: boolean, language: string, market: ConsentMarket | null) => Promise<void>
  // Before an AI read: pushes a decision or a country still waiting in the outbox, so the server has it before `ai-extract`.
  // Never throws: offline or a failed push leaves the read to the server's own answer.
  beforeRead: () => Promise<void>
  // Decision 44, the health-data screen from Snap or say and Me: stores the answer with the market and the language of
  // the text shown, and asks sync to push it. A "yes" never turns AI reading back on (consent ruling 3); a "no" turns it
  // off in the same transaction. Throws when nothing could be stored, and when another market was saved meanwhile (read
  // `healthText` again: its text was not the one shown), and for a "yes" to a text the server no longer accepts. A "yes"
  // while health is on from a newer text stores nothing and succeeds (`hasNewerHealthGrant`).
  answerHealth: (answer: { granted: boolean; market: ConsentMarket; language: string }) => Promise<void>
  // Me → turn off. No text is shown, so no market is saved. Stores health "no" and, when AI reading was on, AI "no" in
  // one transaction (consent ruling 3). Throws when nothing could be stored.
  withdrawHealth: (language: string) => Promise<{ aiWithdrawn: boolean }>
  // Me → Your country (RF-130). Saves the country and asks sync to push it; stores no answer. Throws when it could not be
  // saved.
  changeCountry: (change: { market: ConsentMarket; isConfirmed: boolean }) => Promise<CountryChange>
}

export type AiConsentSync = {
  deviceId: string
  outbox: Pick<Outbox, 'pendingIds'>
  syncNow: () => Promise<unknown>
  request: (trigger: 'recordSaved') => void
}

export type AiConsentGateDependencies = {
  openConsents: () => Promise<
    Pick<
      OnboardingRepository,
      | 'recordConsent'
      | 'latestConsent'
      | 'aiConsentFacts'
      | 'hasHealthConsent'
      | 'healthConsentFacts'
      | 'recordHealthDecision'
      | 'saveConsentMarket'
      | 'withdrawHealthConsent'
    >
  >
  // Null when sync cannot open (the decision still counts on the phone; it is pushed by a later sync).
  openSync: () => Promise<AiConsentSync | null>
  newId: () => string
  now: () => Date
  currentMajor?: number
  // The device region (ISO 3166 code), null when unknown.
  region?: string | null
  // Called once a health-data grant or withdrawal is stored, so screens that read the decision (Home, the check-in,
  // meal logs) read the consents table again in the same session (bug A4).
  onHealthConsentChanged?: () => void
}

// What the shipped app passes: everything, except the required major. That one always comes from the text shown, and only tests set it.
export type ShippedAiConsentGateDependencies = Required<Omit<AiConsentGateDependencies, 'currentMajor'>>

// What the server checks before a read: the decisions and the saved country.
const tablesTheServerChecks = ['consents', 'user_settings'] as const

const versionPattern = /^\d{1,4}\.\d{1,4}-[a-z]{2}$/

/**
 * `market`: the saved country, null when none was chosen; then no answer counts. An answer without a language is from before
 * RF-172: its version ended in the language, so "-az" meant Azerbaijani. The server has the same rules (_shared/aiConsent.ts).
 */
export const aiConsentStatusFor = (
  latest: Pick<ConsentRecord, 'granted' | 'version' | 'language'> | null,
  market: ConsentMarket | null,
  currentMajor: number = aiConsentText.major,
): AiConsentStatus => {
  if (!latest?.granted || market === null) return 'needed'
  const major = versionPattern.test(latest.version) ? consentMajor(latest.version) : null
  if (major === null || !latest.language) return 'changed'
  if (consentMarket(latest.version) !== market) return 'countryChanged'
  return major >= currentMajor ? 'granted' : 'changed'
}

const openSyncSafely = async (openSync: AiConsentGateDependencies['openSync']): Promise<AiConsentSync | null> => {
  try {
    return await openSync()
  } catch {
    return null
  }
}

const waitAtMost = async (work: Promise<unknown>, limitMs: number): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs)
  })
  await Promise.race([work.then(() => undefined, () => undefined), limit])
  clearTimeout(timer)
}

export const createAiConsentGate = ({
  openConsents,
  openSync,
  newId,
  now,
  currentMajor = aiConsentText.major,
  region = null,
  onHealthConsentChanged = () => undefined,
}: AiConsentGateDependencies): AiConsentGate => {
  const readHealthText = async (): Promise<HealthText> => {
    const facts = await (await openConsents()).healthConsentFacts()
    return {
      market: consentMarketToShow(facts, region),
      needsAppUpdate: needsAppUpdate(facts, region),
      reason: pauseReasonFor(facts),
    }
  }
  const readStatus = async (): Promise<AiConsentStatus> => {
    const { latest, health } = await (await openConsents()).aiConsentFacts()
    return aiConsentStatusFor(latest, health.market, currentMajor)
  }
  return {
    healthText: () => {
      void openSyncSafely(openSync).then((sync) => sync?.request('recordSaved'))
      return readHealthText().catch(() => ({ market: consentMarketFor(region), needsAppUpdate: false, reason: null }))
    },

    healthSetting: async () => {
      const consents = await openConsents()
      const facts = await consents.healthConsentFacts()
      return { state: healthConsentStateOf(facts), country: chosenConsentMarket(facts) }
    },

    status: readStatus,

    readingState: async () => {
      const { latest, kept, health } = await (await openConsents()).aiConsentFacts()
      if (aiConsentStatusFor(latest, health.market, currentMajor) === 'granted') return 'on'
      // The health agreement that is shown next also saves its country.
      const countsAgain = pauseReasonFor(health) !== null && aiConsentStatusFor(kept, consentMarketToShow(health, region), currentMajor) === 'granted'
      if (!countsAgain) return 'off'
      return needsAppUpdate(health, region) ? 'pausedUpdate' : 'paused'
    },

    statusAfterRefusal: async () => {
      const known = await readStatus()
      if (known !== 'granted') return known
      await waitAtMost(openSyncSafely(openSync).then((sync) => sync?.syncNow()), serverRefusalSyncLimitMs)
      return readStatus()
    },

    hasHealthConsent: async () => (await openConsents()).hasHealthConsent(),

    decide: async (granted, language, shown) => {
      const consents = await openConsents()
      const sync = await openSyncSafely(openSync)
      // While health doesn't count, `recordConsent` refuses the "yes" itself: the health agreement comes first then.
      if (granted && chosenConsentMarket(await consents.healthConsentFacts()) !== shown && (await consents.hasHealthConsent())) {
        throw new Error('The country changed while its AI text was open')
      }
      const ended = shown === null ? await consents.latestConsent(aiLoggingConsentPurpose) : null
      await consents.recordConsent({
        id: newId(),
        purpose: aiLoggingConsentPurpose,
        version: ended?.version ?? aiConsentVersionFor(shown ?? consentMarketToShow(await consents.healthConsentFacts(), region)),
        language: ended ? ended.language : consentLanguageOf(language),
        granted,
        recordedAt: now().toISOString(),
        deviceId: sync?.deviceId ?? null,
      })
      sync?.request('recordSaved')
    },

    beforeRead: async () => {
      try {
        const sync = await openSync()
        if (!sync) return
        const waiting = await Promise.all(tablesTheServerChecks.map((table) => sync.outbox.pendingIds(table)))
        if (waiting.some((ids) => ids.size > 0)) await sync.syncNow()
      } catch {
        // Offline or the push failed: the server answers `consent_required` if it really has no grant.
      }
    },

    answerHealth: async ({ granted, market: shown, language }) => {
      const consents = await openConsents()
      // Before the facts, so no wait separates the check from the write.
      const sync = await openSyncSafely(openSync)
      const facts = await consents.healthConsentFacts()
      if (consentMarketToShow(facts, region) !== shown) throw new Error('The consent market changed while its text was open')
      if (granted && hasNewerHealthGrant(facts, shown)) return
      if (granted && !acceptsHealthText(facts, shown)) throw new Error('This health-data text is too old')
      await consents.recordHealthDecision({
        granted,
        market: shown,
        version: healthConsentVersionFor(shown),
        language: consentLanguageOf(language),
        recordedAt: now().toISOString(),
        deviceId: sync?.deviceId ?? null,
        newId,
      })
      onHealthConsentChanged()
      sync?.request('recordSaved')
    },

    withdrawHealth: async (language) => {
      const consents = await openConsents()
      const facts = await consents.healthConsentFacts()
      // An old `-default` agreement is withdrawn under its own version: its market is still to be chosen when the person
      // is asked again (Dr. Fatima, 22 Dec 2026).
      const version = facts.latest && hasOldDefaultDecision(facts) ? facts.latest.version : healthConsentVersionFor(consentMarketToShow(facts, region))
      const sync = await openSyncSafely(openSync)
      const result = await consents.withdrawHealthConsent({
        version,
        language: consentLanguageOf(language),
        recordedAt: now().toISOString(),
        deviceId: sync?.deviceId ?? null,
        newId,
      })
      onHealthConsentChanged()
      sync?.request('recordSaved')
      return result
    },

    changeCountry: async ({ market, isConfirmed }) => {
      const consents = await openConsents()
      const sync = await openSyncSafely(openSync)
      const pausesHealth = pausesHealthIn(await consents.healthConsentFacts(), market)
      if (pausesHealth && !isConfirmed) return 'needsConfirm'
      await consents.saveConsentMarket(market, { updatedAt: now().toISOString(), newId, deviceId: sync?.deviceId })
      onHealthConsentChanged()
      sync?.request('recordSaved')
      return pausesHealth ? 'askAgain' : 'saved'
    },
  }
}
