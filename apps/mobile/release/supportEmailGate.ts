import { looksLikeAnAddress, supportEmailPlaceholder, webPageFrom, webPageIn } from '../src/consts/support'
import type { AppVariant } from './appIdentity'

// Names that can never be ours (RFC 2606 and 6761): `help@example.com` and `https://example.com/privacy` are what the team
// uses to see Help and contact in full.
const reservedHost = /(^|\.)(example\.(com|net|org)|example|test|invalid|localhost)\.?$/i

/**
 * The support email gate (RF-31, Sulaman S-05): "We'll delete it for you" and "Email us" offer this address, so a
 * preview or production build refuses while EXPO_PUBLIC_SUPPORT_EMAIL is empty, the `.invalid` placeholder or not an
 * address, or a reserved test name. Local and development builds fall back to the placeholder. Null: no problem.
 */
export const supportEmailReleaseProblem = (variant: AppVariant, configured: string | undefined): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const address = (configured ?? '').trim()
  if (address === '') return `EXPO_PUBLIC_SUPPORT_EMAIL is empty. A ${variant} build needs the real support address.`
  if (address === supportEmailPlaceholder || address.endsWith('.invalid')) {
    return `EXPO_PUBLIC_SUPPORT_EMAIL is the placeholder (${address}), which can never receive mail. A ${variant} build needs the real support address.`
  }
  if (reservedHost.test(address.slice(address.lastIndexOf('@') + 1))) return `EXPO_PUBLIC_SUPPORT_EMAIL (${address}) is a test address. A ${variant} build needs the real support address.`
  if (!looksLikeAnAddress(address)) return `EXPO_PUBLIC_SUPPORT_EMAIL ("${address}") is not an email address. A ${variant} build needs the real support address.`
  return null
}

export type WebPageSetting = 'EXPO_PUBLIC_PRIVACY_POLICY_URL' | 'EXPO_PUBLIC_TERMS_URL'

const hostOf = (address: string): string | null => {
  try {
    return new URL(address).hostname
  } catch {
    return null
  }
}

/**
 * The same gate for the two web pages of Help and contact (rulings 5.12): a preview or production build refuses while the
 * address of the privacy policy or the terms is empty, a reserved test name, not `https://` or not a web address. It
 * also needs `{language}`, so that nobody gets a page in another language by mistake (one page for all can use
 * `?lang={language}`), and no other brace: a misspelled `{Language}` would stay in the address. Local and development
 * builds hide the row. What the pages say is checked by a person.
 */
export const webPageReleaseProblem = (variant: AppVariant, setting: WebPageSetting, configured: string | undefined): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const needs = `A ${variant} build needs the real page.`
  const address = (configured ?? '').trim()
  if (address === '') return `${setting} is empty. ${needs}`
  const filledIn = webPageIn(address, 'en')
  const host = hostOf(filledIn)
  if (host !== null && reservedHost.test(host)) return `${setting} (${address}) is a placeholder or test address. ${needs}`
  if (!/^https:\/\//i.test(address)) return `${setting} (${address}) does not start with https://. ${needs}`
  if (host === null || webPageFrom(filledIn) === null) return `${setting} (${address}) is not a web address. ${needs}`
  if (/[{}]/.test(filledIn)) return `${setting} (${address}) has a brace that is not part of {language}. ${needs}`
  if (filledIn === address) return `${setting} (${address}) has no {language}. One page for all languages can use ?lang={language}. ${needs}`
  return null
}
