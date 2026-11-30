/**
 * The AI-reading consent rule for `ai-extract` (compliance 3.3; snap-confirm 15, Dr. Fatima): the caller's
 * latest `ai_logging` decision must be a grant **and** its text version must be at least the required major
 * version. Versions are `{major}.{minor}-{lang}` ("1.0-az", "2.1-ja"). A version in any other shape, or an
 * older major, is treated as no consent, so raising the required major asks everyone again.
 *
 * The required major is server config (`AI_CONSENT_REQUIRED_MAJOR`, default 1), not code, so a new consent
 * text can be enforced with `supabase secrets set` once the app that shows it is out.
 */

export const aiConsentRequiredMajorEnvVar = 'AI_CONSENT_REQUIRED_MAJOR'

export const defaultAiConsentRequiredMajor = 1

const versionPattern = /^(\d{1,4})\.(\d{1,4})-[a-z]{2}$/

/** The major version of a consent text version, or null when it is not `{major}.{minor}-{lang}`. */
export const consentMajor = (version: unknown): number | null => {
  if (typeof version !== 'string') return null
  const match = versionPattern.exec(version)
  return match ? Number(match[1]) : null
}

export type ConsentDecision = { granted: unknown; consent_version: unknown }

/** True only for a granted decision whose version meets the required major. No decision is no consent. */
export const satisfiesAiConsent = (latest: ConsentDecision | null | undefined, requiredMajor: number): boolean => {
  if (!latest || latest.granted !== true) return false
  const major = consentMajor(latest.consent_version)
  return major !== null && major >= requiredMajor
}

/**
 * Development and test builds of the app show the consent text with its vendor placeholders unfilled and record
 * it as major 0 ("0.1-en", snap-confirm 15.2), so such a row never counts where the required major is 1 or more.
 * 0 is accepted only together with the fake vendor (`AI_ALLOW_FAKE_VENDOR=1`), which is itself local-only, so a
 * hosted project can never be configured to accept test consents.
 */
const allowFakeVendorEnvVar = 'AI_ALLOW_FAKE_VENDOR'

/** Reads the config value. Missing means the default; a value that is not a positive integer fails start-up. */
export const aiConsentRequiredMajorFrom = (env: (name: string) => string | undefined): number => {
  const raw = env(aiConsentRequiredMajorEnvVar)?.trim()
  if (!raw) return defaultAiConsentRequiredMajor
  const isLocalTestText = raw === '0' && env(allowFakeVendorEnvVar)?.trim() === '1'
  if (!/^\d{1,4}$/.test(raw) || (Number(raw) < 1 && !isLocalTestText)) {
    throw new Error(`${aiConsentRequiredMajorEnvVar} must be a positive integer (0 only with ${allowFakeVendorEnvVar}=1)`)
  }
  return Number(raw)
}
