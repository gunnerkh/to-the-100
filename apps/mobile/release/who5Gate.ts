import { supportedLanguages, type SupportedLanguage } from '@tothe100/core-i18n'
import { who5Enabled } from '../src/consts'
import type { AppVariant } from './appIdentity'

/**
 * The languages for which WHO has given written permission to use WHO-5 (docs/compliance/licence-requests.md). Only a PR
 * that links the permission sets one to true.
 */
export const who5Permitted: Readonly<Record<SupportedLanguage, boolean>> = { en: false, az: false, ja: false }

/**
 * The WHO-5 gate (Dr. Fatima, 2 Jan 2027): a preview or production build refuses while WHO-5 is on in a language without
 * WHO's written permission. Local and development builds stay with the team. Null: no problem.
 */
export const who5ReleaseProblem = (
  variant: AppVariant,
  enabled: Readonly<Record<SupportedLanguage, boolean>> = who5Enabled,
  permitted: Readonly<Record<SupportedLanguage, boolean>> = who5Permitted,
): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const refused = supportedLanguages.filter((language) => enabled[language] && !permitted[language])
  if (refused.length === 0) return null
  return `WHO-5 is on without WHO's written permission (who5Enabled in apps/mobile/src/consts/weeklyReview.ts): ${refused.join(', ')}. A ${variant} build needs the permission first (who5Permitted in apps/mobile/release/who5Gate.ts).`
}
