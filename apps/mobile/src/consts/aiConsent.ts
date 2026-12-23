import type { ConsentMarket } from './onboarding'

// The AI reading consent text (snap-confirm 15, Dr. Fatima). Its version is stored with every decision as
// `{major}.{minor}-{language}` ("1.0-az"), which the server's `ai-extract` checks against AI_CONSENT_REQUIRED_MAJOR.
//
// The vendor is not chosen yet (PRD open question 6), so the text still has its placeholders. Until they are filled
// the screen shows the raw tokens (so nobody mistakes it for final text) and the version stays at major 0: a test
// consent then never counts on a hosted project, where the required major is 1 or more (15.2). When the vendor and
// counsel lines are filled in here, raise `aiConsentText` to 1.0 in the same change (aiConsent.test.ts checks both).
// A major change (15.5: new vendor, region, kind of content, retention or use) raises the major and asks everyone
// again with the "We've changed how AI reading works" line.
//
// 0.2 (RF-05, 12 Dec 2026): no voice recordings and no kept lab report file, in EN, AZ and JA (Dr. Fatima, review-sprint
// rulings 2.1). A minor change: it narrows what is sent and kept, so nobody is asked again.

export const aiConsentText = { major: 0, minor: 2 } as const

// The values for the ICU placeholders in the `aiConsent.*` and `me.privacy.aiReadingHelper` strings.
export const aiConsentPlaceholders = {
  AI_VENDOR_NAME: '{AI_VENDOR_NAME}',
  AI_VENDOR_ADDRESS: '{AI_VENDOR_ADDRESS}',
  AI_REGION: '{AI_REGION}',
  TRANSFER_LINE_IF_NEEDED: '{TRANSFER_LINE_IF_NEEDED}',
  MARKET_LEGAL_LINE: '{MARKET_LEGAL_LINE}',
} as const

const consentLanguages = ['en', 'az', 'ja'] as const

export type ConsentLanguage = (typeof consentLanguages)[number]

// The language a consent text was shown in: part of the AI version, and stored with a health-data decision (C4).
// Pseudo-locales count as English.
export const consentLanguageOf = (language: string): ConsentLanguage =>
  consentLanguages.find((known) => language === known || language.startsWith(`${known}-`)) ?? 'en'

export const aiConsentVersionFor = (language: string): string =>
  `${aiConsentText.major}.${aiConsentText.minor}-${consentLanguageOf(language)}`

// Per-market setting (Dr. Fatima's consent ruling, 30 Nov 2026, section 2): where a statement plus "Agree and
// continue" may not count as explicit consent, the AI screen uses the onboarding T4 pattern instead: one unticked box
// labelled with the agreement line, the same button, never disabled. On for Azerbaijan until counsel answers
// (lawyer-questions-azerbaijan.md 7).
export const aiConsentCheckboxMarkets: Readonly<Record<ConsentMarket, boolean>> = {
  ww: false,
  uk: false,
  us: false,
  eu: false,
  jp: false,
  az: true,
}

export const aiConsentUsesCheckbox = (market: ConsentMarket): boolean => aiConsentCheckboxMarkets[market]
