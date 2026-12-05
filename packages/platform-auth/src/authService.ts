import type {
  AuthService,
  AuthSnapshot,
  NativeIdTokenProvider,
  NativeProvider,
  SendEmailCodeResult,
  SignInMethod,
  VerifyEmailCodeResult,
} from './types'

type AuthErrorLike = { status?: number; code?: string }

// `app_metadata.provider` is the method the session signed in with (Supabase Auth: `email` for the emailed code,
// `apple`, `google`). The user's email and name are on the same object; nothing here reads them.
type SessionLike = { user: { id: string; app_metadata?: { provider?: unknown } } } | null

/**
 * The part of `SupabaseClient['auth']` this package uses. Kept narrow so tests can pass a fake;
 * the real client satisfies it.
 */
export type AuthClient = {
  signInWithOtp: (credentials: { email: string; options?: { shouldCreateUser?: boolean } }) => Promise<{
    error: AuthErrorLike | null
  }>
  verifyOtp: (params: { email: string; token: string; type: 'email' }) => Promise<{
    data: { session: SessionLike }
    error: AuthErrorLike | null
  }>
  signInWithIdToken: (credentials: { provider: NativeProvider; token: string; nonce?: string }) => Promise<{
    data: { session: SessionLike }
    error: AuthErrorLike | null
  }>
  getSession: () => Promise<{ data: { session: SessionLike } }>
  onAuthStateChange: (callback: (event: string, session: SessionLike) => void) => {
    data: { subscription: { unsubscribe: () => void } }
  }
  signOut: (options?: { scope?: 'global' | 'local' | 'others' }) => Promise<{ error: AuthErrorLike | null }>
}

export type AuthServiceOptions = {
  /** ID-token sources for Sign in with Apple and Google. Leave out a provider that is not set up. */
  nativeProviders?: Partial<Record<NativeProvider, NativeIdTokenProvider>>
}

// A light check only; Supabase Auth checks the address properly.
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const otpPattern = /^\d{6,10}$/

const signInMethods: readonly SignInMethod[] = ['apple', 'google', 'email']

/** The session's sign-in method, only if it is one of the three (an allow-list, so nothing else can pass through). */
const signInMethodOf = (session: SessionLike): SignInMethod | null => {
  const provider = session?.user.app_metadata?.provider
  return signInMethods.find((method) => method === provider) ?? null
}

const snapshotOf = (session: SessionLike): AuthSnapshot => ({
  userId: session?.user.id ?? null,
  signInMethod: session ? signInMethodOf(session) : null,
})

const sendResultFor = (error: AuthErrorLike): SendEmailCodeResult => {
  if (error.status === 429 || error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') {
    return 'rateLimited'
  }
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return 'invalidEmail'
  return 'failed'
}

const verifyResultFor = (error: AuthErrorLike): VerifyEmailCodeResult =>
  error.code === 'otp_expired' || error.code === 'otp_disabled' || error.status === 403 || error.status === 400
    ? 'invalidCode'
    : 'failed'

/**
 * Sign-in on top of Supabase Auth (architecture 8): an emailed one-time code for local
 * development and as the fallback, Sign in with Apple and Google through ID tokens later.
 * Results are plain codes; email addresses, tokens and server messages are never logged here.
 */
export const createAuthService = (auth: AuthClient, options: AuthServiceOptions = {}): AuthService => {
  const nativeProviders = options.nativeProviders ?? {}

  return {
    sendEmailCode: async (email) => {
      const address = email.trim()
      if (!emailPattern.test(address)) return 'invalidEmail'
      try {
        const { error } = await auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } })
        return error ? sendResultFor(error) : 'sent'
      } catch {
        return 'failed'
      }
    },

    verifyEmailCode: async (email, code) => {
      const token = code.replace(/\s/g, '')
      if (!otpPattern.test(token)) return 'invalidCode'
      try {
        const { data, error } = await auth.verifyOtp({ email: email.trim(), token, type: 'email' })
        if (error) return verifyResultFor(error)
        return data.session ? 'signedIn' : 'failed'
      } catch {
        return 'failed'
      }
    },

    // TODO(Gunduz): Sign in with Apple (expo-apple-authentication) and Google Sign-In need the Apple
    // Developer and Google Cloud accounts. Pass their NativeIdTokenProvider here once they exist.
    signInWithProvider: async (provider) => {
      const source = nativeProviders[provider]
      if (!source) return 'unavailable'
      try {
        const token = await source.getIdToken()
        if (token === 'cancelled') return 'cancelled'
        const { data, error } = await auth.signInWithIdToken({ provider, token: token.idToken, nonce: token.nonce })
        return !error && data.session ? 'signedIn' : 'failed'
      } catch {
        return 'failed'
      }
    },

    hasProvider: (provider) => nativeProviders[provider] !== undefined,

    current: async () => snapshotOf((await auth.getSession()).data.session),

    onChange: (listener) => {
      const { data } = auth.onAuthStateChange((_event, session) => listener(snapshotOf(session)))
      return () => data.subscription.unsubscribe()
    },

    // `local`: this phone only. The supabase-js default (`global`) would sign the user out of their other phones too
    // (architecture 5.3.3). supabase-js removes the local session before it calls the server, so this works offline;
    // a server error is ignored, but a session still on the phone afterwards is an error, so a wipe stops there.
    signOut: async () => {
      try {
        await auth.signOut({ scope: 'local' })
      } catch {
        // Checked below.
      }
      if ((await auth.getSession()).data.session !== null) throw new Error('The session is still on this phone')
    },
  }
}
