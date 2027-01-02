/**
 * The AI-reading consent rule for `ai-extract` (compliance 3.3; snap-confirm 15, Dr. Fatima): the caller's
 * latest `ai_logging` decision must be a grant, its text version must be at least the required major version,
 * **and** it must be for the saved country (RF-172). Versions are `{major}.{minor}-{country}` ("1.0-az", "2.1-jp"),
 * with the language of the text in its own column. A version in any other shape, or an older major, is treated as
 * no consent, so raising the required major asks everyone again. So is a decision without a language: before RF-172
 * the version ended in the language, and "1.0-az" meant Azerbaijani, not Azerbaijan.
 *
 * The required major is server config (`AI_CONSENT_REQUIRED_MAJOR`, default 1), not code, so a new consent
 * text can be enforced with `supabase secrets set` once the app that shows it is out.
 */

export const aiConsentRequiredMajorEnvVar = 'AI_CONSENT_REQUIRED_MAJOR'

export const defaultAiConsentRequiredMajor = 1

// The countries of public.consent_markets().
const versionPattern = /^(\d{1,4})\.\d{1,4}-(ww|uk|us|eu|jp|az)$/

/** The major version and the country of an AI consent version, or null when it is not `{major}.{minor}-{country}`. */
export const aiConsentVersionOf = (version: unknown): { major: number; market: string } | null => {
  const [, major, market] = (typeof version === 'string' ? versionPattern.exec(version) : null) ?? []
  return major !== undefined && market !== undefined ? { major: Number(major), market } : null
}

export type ConsentDecision = { granted: unknown; consent_version: unknown; language?: unknown }

/**
 * True only for a granted decision, with its language, for the saved country and at the required major. No decision and
 * no saved country are no consent.
 */
export const satisfiesAiConsent = (latest: ConsentDecision | null | undefined, requiredMajor: number, savedMarket: string | null): boolean => {
  if (!latest || latest.granted !== true || typeof latest.language !== 'string') return false
  const version = aiConsentVersionOf(latest.consent_version)
  return version !== null && version.major >= requiredMajor && version.market === savedMarket
}

/** The consent ai-extract finds missing, health first (the phone asks again in that order). */
export type MissingAiConsent = 'health_processing' | 'ai_logging'

/**
 * Decision 44 and Dr. Fatima's consent ruling (30 Nov 2026, required change 1): an AI read needs a health-data grant
 * that counts **and** the latest AI-logging decision to be a grant at the required major for the saved country. Whether the health grant
 * counts is the database's answer (`public.health_consent_ok()`: floor per market, market setting, fail closed;
 * C1-C3 of 1 Dec 2026), so the rule lives in one place. Withdrawing the health-data consent, or a raised health
 * floor, stops AI reading at once, even before the phone's cascaded `ai_logging` withdrawal reaches the server.
 * C7: a forced user's AI grant is kept and counts again once the health grant does. A health "no" since the AI grant ends
 * it instead (RF-164): that needs one more question to the database, so missingAiConsentWithSupabase asks it.
 */
export const missingAiReadingConsent = (
  latest: { healthOk: boolean; ai: ConsentDecision | null | undefined; market: string | null },
  requiredMajor: number,
): MissingAiConsent | null => {
  if (!latest.healthOk) return 'health_processing'
  return satisfiesAiConsent(latest.ai, requiredMajor, latest.market) ? null : 'ai_logging'
}

/**
 * Development and test builds of the app show the consent text with its vendor placeholders unfilled and record
 * it as major 0 ("0.3-eu", snap-confirm 15.2), so such a row never counts where the required major is 1 or more.
 * Dr. Fatima's consent ruling (30 Nov 2026): 0 is accepted only together with the fake vendor, so it needs both
 * `AI_VENDOR=fake` and `AI_ALLOW_FAKE_VENDOR=1`. The flag is local-only and never set on a hosted project
 * (apps/backend/scripts/check-launch.sh checks the hosted secrets). A real vendor with 0 fails start-up even
 * where the flag is set.
 */
const allowFakeVendorEnvVar = 'AI_ALLOW_FAKE_VENDOR'
const vendorEnvVar = 'AI_VENDOR'
const fakeVendorId = 'fake'

const runsLocalFakeVendor = (env: (name: string) => string | undefined): boolean =>
  env(allowFakeVendorEnvVar)?.trim() === '1' && env(vendorEnvVar)?.trim() === fakeVendorId

/** Reads the config value. Missing means the default; a value that is not a positive integer fails start-up. */
export const aiConsentRequiredMajorFrom = (env: (name: string) => string | undefined): number => {
  const raw = env(aiConsentRequiredMajorEnvVar)?.trim()
  if (!raw) return defaultAiConsentRequiredMajor
  const isLocalTestText = raw === '0' && runsLocalFakeVendor(env)
  if (!/^\d{1,4}$/.test(raw) || (Number(raw) < 1 && !isLocalTestText)) {
    throw new Error(
      `${aiConsentRequiredMajorEnvVar} must be a positive integer (0 only with ${vendorEnvVar}=${fakeVendorId} and ${allowFakeVendorEnvVar}=1)`,
    )
  }
  return Number(raw)
}
