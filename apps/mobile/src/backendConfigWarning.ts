/**
 * A development hint for a half-configured backend (RF-98): the URL is set but the publishable key is not, so the app
 * would silently run phone-only. Names the variables only, never a value. Null when both or neither are set.
 */
export const backendConfigWarning = (url: string | undefined, publishableKey: string | undefined): string | null =>
  url && !publishableKey
    ? 'EXPO_PUBLIC_SUPABASE_URL is set but EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not, so the app runs phone-only (no sign-in, no sync). ' +
      'Set EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the sb_publishable_ key; the old EXPO_PUBLIC_SUPABASE_ANON_KEY is no longer read.'
    : null
