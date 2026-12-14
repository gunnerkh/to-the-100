import { healthWordingUncheckedKeys } from '@tothe100/core-i18n'
import type { AppVariant } from './appIdentity'

type HealthWordingUncheckedKeys = Record<'az' | 'ja', readonly string[]>

/**
 * The unchecked-health-wording gate (Dr. Fatima's condition on #331, 14 Dec 2026): a key marked `HW-UNCHECKED` in
 * az.ts or ja.ts shows health wording she has not checked, so a preview build (it reaches testers outside the team) or a
 * production build refuses to ship until her check clears it. core-i18n's hwUnchecked test keeps the list equal to the
 * markers. Local and development builds stay with the team and may show the draft. Null: no problem.
 */
export const healthWordingReleaseProblem = (
  variant: AppVariant,
  keys: HealthWordingUncheckedKeys = healthWordingUncheckedKeys,
): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const pending = (['az', 'ja'] as const).filter((language) => keys[language].length > 0)
  if (pending.length === 0) return null
  const named = pending.map((language) => `${language}: ${keys[language].join(', ')}`).join('; ')
  return `Strings not yet checked for health wording (HW-UNCHECKED, healthWordingUncheckedKeys in @tothe100/core-i18n) ${named}. A ${variant} build needs the health-wording check first.`
}
