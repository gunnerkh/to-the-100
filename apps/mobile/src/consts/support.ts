// `support.email` (other-screens 3, the cap state): from build config, never typed into a translated string. Until
// the real address exists the config holds this placeholder (`.invalid` can never deliver mail).
// A preview or production build refuses while it is empty or this placeholder (release/supportEmailGate.ts, RF-31).
export const supportEmailPlaceholder = 'support@tothe100.invalid'

// Trimmed the same way the release gate trims it, so ' help@x.app ' passes the gate and is also what the app offers;
// an empty or blank value falls back to the placeholder.
export const supportEmailFrom = (configured: string | undefined): string => configured?.trim() || supportEmailPlaceholder

export const supportEmail: string = supportEmailFrom(process.env.EXPO_PUBLIC_SUPPORT_EMAIL)

// The web deletion page (A11). Null until the website exists: the cap state then offers only "Email us".
export const deletionPageUrl: string | null = process.env.EXPO_PUBLIC_DELETION_PAGE_URL || null

// The bare address: letters, digits and `. _ + -`, an @ and a normal domain. Stricter than the mail standard, because the app
// writes `mailto:` in front of it and copies it as it is: no `mailto:`, no `?subject=`, no brackets, no full stop at the end.
export const looksLikeAnAddress = (value: string): boolean =>
  /^[a-z0-9_+-]+(\.[a-z0-9_+-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+([a-z]{2,}|xn--[a-z0-9-]*[a-z0-9])$/i.test(value)

/** The support address for Help and contact, or null while there is none that can get mail: the row is then hidden. */
export const reachableEmailFrom = (configured: string | undefined): string | null => {
  const address = supportEmailFrom(configured)
  return looksLikeAnAddress(address) && !/\.invalid$/i.test(address) ? address : null
}

export const contactEmail: string | null = reachableEmailFrom(process.env.EXPO_PUBLIC_SUPPORT_EMAIL)

/** A web page's address, or null while it is empty or not https: the row is then hidden. */
export const webPageFrom = (configured: string | undefined): string | null => {
  const address = configured?.trim() ?? ''
  return /^https:\/\/[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$/i.test(address) && !/^https:\/\/[^/?#]+\.invalid([:/?#]|$)/i.test(address) ? address : null
}

// The privacy policy and the terms (rulings 5.12). `{language}` in the address becomes en, az or ja. A preview or production
// build refuses while one is missing, isn't real or has no `{language}` (release/supportEmailGate.ts).
export const privacyPolicyUrl: string | null = webPageFrom(process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL)
export const termsUrl: string | null = webPageFrom(process.env.EXPO_PUBLIC_TERMS_URL)

/** The page in the app's language. Nothing else goes into the address. */
export const webPageIn = (url: string, language: string): string => url.replaceAll('{language}', language)
