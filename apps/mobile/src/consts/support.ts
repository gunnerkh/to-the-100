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
