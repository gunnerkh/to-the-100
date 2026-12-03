// `support.email` (other-screens 3, the cap state): from build config, never typed into a translated string. Until
// the real address exists the config holds this placeholder (`.invalid` can never deliver mail).
// TODO(Sulaman, Malik): the release check (DR-F8) must fail a build for anyone outside the team while it is empty or
// this placeholder.
export const supportEmailPlaceholder = 'support@tothe100.invalid'

export const supportEmail: string = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || supportEmailPlaceholder

// The web deletion page (A11). Null until the website exists: the cap state then offers only "Email us".
export const deletionPageUrl: string | null = process.env.EXPO_PUBLIC_DELETION_PAGE_URL || null
