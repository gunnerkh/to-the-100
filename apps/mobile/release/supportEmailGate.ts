import { supportEmailPlaceholder } from '../src/consts/support'
import type { AppVariant } from './appIdentity'

// One @, something before it, a dot in the domain, no spaces: enough to catch a typo, not a full address check.
const looksLikeAnAddress = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/**
 * The support email gate (RF-31, Sulaman S-05): "We'll delete it for you" and "Email us" offer this address, so a
 * preview or production build refuses while EXPO_PUBLIC_SUPPORT_EMAIL is empty, the `.invalid` placeholder or not an
 * address. Local and development builds fall back to the placeholder. Null: no problem.
 */
export const supportEmailReleaseProblem = (variant: AppVariant, configured: string | undefined): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const address = (configured ?? '').trim()
  if (address === '') return `EXPO_PUBLIC_SUPPORT_EMAIL is empty. A ${variant} build needs the real support address.`
  if (address === supportEmailPlaceholder || address.endsWith('.invalid')) {
    return `EXPO_PUBLIC_SUPPORT_EMAIL is the placeholder (${address}), which can never receive mail. A ${variant} build needs the real support address.`
  }
  if (!looksLikeAnAddress(address)) return `EXPO_PUBLIC_SUPPORT_EMAIL ("${address}") is not an email address. A ${variant} build needs the real support address.`
  return null
}
