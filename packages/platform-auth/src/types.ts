/**
 * A small string store, so the session storage can be tested without the Keychain. The app uses
 * platform-storage's `expoSecureKeyStore` (Keychain / Keystore, with the Android check).
 */
export type SecureKeyValueStore = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

/** The storage shape Supabase Auth persists its session to (`SupportedStorage`). */
export type SessionStorage = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
  removeItem: (key: string) => Promise<void>
}

export type SendEmailCodeResult = 'sent' | 'invalidEmail' | 'rateLimited' | 'failed'

export type VerifyEmailCodeResult = 'signedIn' | 'invalidCode' | 'failed'

/**
 * `unavailable`: the provider is not set up in this build (Sign in with Apple and Google need the
 * developer accounts, see the README). The app then keeps the data on the phone.
 */
export type ProviderSignInResult = 'signedIn' | 'cancelled' | 'unavailable' | 'failed'

export type NativeProvider = 'apple' | 'google'

/**
 * Gets an ID token from the platform's own sign-in sheet (expo-apple-authentication, Google Sign-In).
 * Not built yet: both need developer accounts. `nonce` is the raw nonce whose hash was given to
 * the provider, so Supabase can check it.
 */
export type NativeIdTokenProvider = {
  getIdToken: () => Promise<{ idToken: string; nonce?: string } | 'cancelled'>
}

/**
 * How the account signed in, for the account-mismatch screen's method hint (other-screens 3; Dr. Fatima's sign-off of
 * 4 Dec 2026, condition 1). Only the method: never an email address, a masked email, an Apple relay address or a name.
 */
export type SignInMethod = 'apple' | 'google' | 'email'

export type AuthSnapshot = {
  /** The Supabase user id; `null` when signed out. Never logged. */
  userId: string | null
  /**
   * The session's sign-in method (Supabase `app_metadata.provider`), or `null` when signed out or when the provider is
   * not one of the three. Optional only so older fakes still type-check; `current` and `onChange` always set it.
   */
  signInMethod?: SignInMethod | null
}

/** One read of the session: whose it is and the token that proves it, together (RF-128). */
export type AuthSession = { userId: string; accessToken: string }

export type AuthService = {
  /** Emails a one-time code (and a magic link) to the address. Creates the account if it is new. */
  sendEmailCode: (email: string) => Promise<SendEmailCodeResult>
  /** Checks the code from the email and signs in. */
  verifyEmailCode: (email: string, code: string) => Promise<VerifyEmailCodeResult>
  signInWithProvider: (provider: NativeProvider) => Promise<ProviderSignInResult>
  /** Whether the provider can be offered in this build. */
  hasProvider: (provider: NativeProvider) => boolean
  current: () => Promise<AuthSnapshot>
  /**
   * The user and the access token from one read (supabase-js refreshes an expired one first), or null when signed out.
   * A caller that checks the user sends this same token: read separately, the session can change in between (RF-128).
   */
  currentSession: () => Promise<AuthSession | null>
  /**
   * The user id of the session stored on this phone, or null without one (RF-126). Reads the session storage only: no
   * refresh and no network call, so an expired token offline still names its user, where `current()` answers null.
   * Throws when the storage can't be read, which is not the same as signed out.
   */
  storedUserId: () => Promise<string | null>
  /** Called on sign-in, sign-out and token refresh. Returns an unsubscribe function. */
  onChange: (listener: (snapshot: AuthSnapshot) => void) => () => void
  /** Signs out on this phone only (`scope: 'local'`). Works offline. Throws only if the session is still stored. */
  signOut: () => Promise<void>
}
