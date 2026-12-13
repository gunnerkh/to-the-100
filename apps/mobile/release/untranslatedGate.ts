import { untranslatedKeys } from '@tothe100/core-i18n'
import type { AppVariant } from './appIdentity'

type UntranslatedKeys = Record<'az' | 'ja', readonly string[]>

/**
 * The untranslated-strings gate (Hirao's review of #320): a key on `untranslatedKeys` still shows its English text to an
 * Azerbaijani or Japanese user, so a preview or production build refuses to ship until Seima's reviewed translation
 * replaces it. core-i18n's f7Strings test keeps the list honest. Local and development builds may show the English, so
 * screens can be built before the translations land. Null: no problem.
 */
export const untranslatedReleaseProblem = (variant: AppVariant, keys: UntranslatedKeys = untranslatedKeys): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const pending = (['az', 'ja'] as const).filter((language) => keys[language].length > 0)
  if (pending.length === 0) return null
  const named = pending.map((language) => `${language}: ${keys[language].join(', ')}`).join('; ')
  return `Strings still in English (untranslatedKeys in @tothe100/core-i18n) ${named}. A ${variant} build needs Seima's reviewed translations first.`
}
