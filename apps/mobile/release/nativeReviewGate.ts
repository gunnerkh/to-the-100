import { localeInfo, supportedLanguages, type LocaleInfo, type SupportedLanguage } from '@tothe100/core-i18n'
import type { AppVariant } from './appIdentity'

/**
 * The native-review gate: a language marked `needsNativeReview` in core-i18n's `localeInfo` has texts no native speaker has
 * approved, so a preview build (it reaches testers outside the team) or a production build refuses to ship until the review
 * is done and the mark says `reviewed`. Local and development builds stay with the team and may show the texts. Null: no
 * problem.
 */
export const nativeReviewReleaseProblem = (
  variant: AppVariant,
  locales: Record<SupportedLanguage, LocaleInfo> = localeInfo,
): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const pending = supportedLanguages.filter((language) => locales[language].reviewStatus === 'needsNativeReview')
  if (pending.length === 0) return null
  const named = pending.map((language) => `${language} (${locales[language].nativeName})`).join(', ')
  return `Languages not yet reviewed by a native speaker (needsNativeReview, localeInfo in @tothe100/core-i18n): ${named}. A ${variant} build needs a native speaker's review first.`
}
