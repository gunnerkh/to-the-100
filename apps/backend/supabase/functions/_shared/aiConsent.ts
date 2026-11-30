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
 * The health-data consent (compliance 3.3). Its text versions are dated ("2026-11-29-eu"), not
 * `{major}.{minor}-{lang}`, so there is no major to compare yet: any grant counts. When the health text moves to
 * majors, add the floor here and in the app together.
 */
export const satisfiesHealthConsent = (latest: ConsentDecision | null | undefined): boolean => latest?.granted === true

/**
 * Decision 44 and Dr. Fatima's consent ruling (30 Nov 2026, required change 1): an AI read needs the latest
 * health-data decision **and** the latest AI-logging decision to be grants, the AI one at the required major.
 * Withdrawing the health-data consent therefore stops AI reading at once, even before the phone's cascaded
 * `ai_logging` withdrawal reaches the server.
 */
export const satisfiesAiReadingConsents = (
  latest: { health: ConsentDecision | null | undefined; ai: ConsentDecision | null | undefined },
  requiredMajor: number,
): boolean => satisfiesHealthConsent(latest.health) && satisfiesAiConsent(latest.ai, requiredMajor)

/**
 * Development and test builds of the app show the consent text with its vendor placeholders unfilled and record
 * it as major 0 ("0.1-en", snap-confirm 15.2), so such a row never counts where the required major is 1 or more.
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
