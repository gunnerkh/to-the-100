import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { createAuthService, type AuthClient } from './authService'

const session = { user: { id: 'user-1' } }

const createFakeAuth = (overrides: Partial<AuthClient> = {}): AuthClient => ({
  signInWithOtp: vi.fn(async () => ({ error: null })),
  verifyOtp: vi.fn(async () => ({ data: { session }, error: null })),
  signInWithIdToken: vi.fn(async () => ({ data: { session }, error: null })),
  getSession: vi.fn(async () => ({ data: { session: null } })),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
  signOut: vi.fn(async () => ({ error: null })),
  ...overrides,
})

describe('createAuthService', () => {
  it('accepts the real Supabase auth client', () => {
    // Type check only: the narrow AuthClient must stay compatible with supabase-js.
    const client = createClient('http://127.0.0.1:1', 'placeholder-anon-key', { auth: { persistSession: false } })
    const auth: AuthClient = client.auth
    expect(createAuthService(auth)).toBeDefined()
  })

  describe('sendEmailCode', () => {
    it('sends a code and lets new addresses create an account', async () => {
      const auth = createFakeAuth()
      expect(await createAuthService(auth).sendEmailCode('  someone@example.com ')).toBe('sent')
      expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'someone@example.com', options: { shouldCreateUser: true } })
    })

    it('refuses an address without calling the server', async () => {
      const auth = createFakeAuth()
      expect(await createAuthService(auth).sendEmailCode('not-an-address')).toBe('invalidEmail')
      expect(auth.signInWithOtp).not.toHaveBeenCalled()
    })

    it.each([
      [{ status: 429 }, 'rateLimited'],
      [{ status: 400, code: 'over_email_send_rate_limit' }, 'rateLimited'],
      [{ status: 400, code: 'email_address_invalid' }, 'invalidEmail'],
      [{ status: 500 }, 'failed'],
    ])('maps the server error %o to %s', async (error, expected) => {
      const auth = createFakeAuth({ signInWithOtp: vi.fn(async () => ({ error })) })
      expect(await createAuthService(auth).sendEmailCode('someone@example.com')).toBe(expected)
    })

    it('answers failed when the request throws (offline)', async () => {
      const auth = createFakeAuth({ signInWithOtp: vi.fn(async () => Promise.reject(new Error('offline'))) })
      expect(await createAuthService(auth).sendEmailCode('someone@example.com')).toBe('failed')
    })
  })

  describe('verifyEmailCode', () => {
    it('signs in with the code, ignoring spaces', async () => {
      const auth = createFakeAuth()
      expect(await createAuthService(auth).verifyEmailCode('someone@example.com', '123 456')).toBe('signedIn')
      expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'someone@example.com', token: '123456', type: 'email' })
    })

    it('refuses a code that is not digits without calling the server', async () => {
      const auth = createFakeAuth()
      expect(await createAuthService(auth).verifyEmailCode('someone@example.com', 'abc')).toBe('invalidCode')
      expect(auth.verifyOtp).not.toHaveBeenCalled()
    })

    it('answers invalidCode for an expired or wrong code', async () => {
      const auth = createFakeAuth({
        verifyOtp: vi.fn(async () => ({ data: { session: null }, error: { status: 403, code: 'otp_expired' } })),
      })
      expect(await createAuthService(auth).verifyEmailCode('someone@example.com', '123456')).toBe('invalidCode')
    })

    it('answers failed on a server error', async () => {
      const auth = createFakeAuth({ verifyOtp: vi.fn(async () => ({ data: { session: null }, error: { status: 500 } })) })
      expect(await createAuthService(auth).verifyEmailCode('someone@example.com', '123456')).toBe('failed')
    })
  })

  describe('signInWithProvider', () => {
    it('is unavailable until the provider is set up', async () => {
      const auth = createFakeAuth()
      const service = createAuthService(auth)
      expect(service.hasProvider('apple')).toBe(false)
      expect(await service.signInWithProvider('apple')).toBe('unavailable')
      expect(auth.signInWithIdToken).not.toHaveBeenCalled()
    })

    it('signs in with the ID token and nonce from the provider', async () => {
      const auth = createFakeAuth()
      const service = createAuthService(auth, {
        nativeProviders: { google: { getIdToken: async () => ({ idToken: 'id-token', nonce: 'raw-nonce' }) } },
      })
      expect(service.hasProvider('google')).toBe(true)
      expect(await service.signInWithProvider('google')).toBe('signedIn')
      expect(auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'id-token', nonce: 'raw-nonce' })
    })

    it('passes a cancel through', async () => {
      const service = createAuthService(createFakeAuth(), {
        nativeProviders: { apple: { getIdToken: async () => 'cancelled' as const } },
      })
      expect(await service.signInWithProvider('apple')).toBe('cancelled')
    })
  })

  it('reports the current user and changes', async () => {
    let callback: ((event: string, value: typeof session | null) => void) | undefined
    const unsubscribe = vi.fn()
    const auth = createFakeAuth({
      getSession: vi.fn(async () => ({ data: { session } })),
      onAuthStateChange: vi.fn((listener) => {
        callback = listener
        return { data: { subscription: { unsubscribe } } }
      }),
    })
    const service = createAuthService(auth)
    const seen: (string | null)[] = []

    expect(await service.current()).toEqual({ userId: 'user-1', signInMethod: null })
    const stop = service.onChange(({ userId }) => seen.push(userId))
    callback?.('SIGNED_OUT', null)
    stop()

    expect(seen).toEqual([null])
    expect(unsubscribe).toHaveBeenCalled()
  })

  describe('signInMethod (the mismatch screen hint, other-screens 3)', () => {
    const withProvider = (provider: unknown) => ({
      user: {
        id: 'user-1',
        email: 'someone@example.com',
        user_metadata: { full_name: 'Someone' },
        app_metadata: { provider, providers: ['email', 'apple'] },
      },
    })
    const currentFor = async (provider: unknown) =>
      createAuthService(createFakeAuth({ getSession: vi.fn(async () => ({ data: { session: withProvider(provider) } })) })).current()

    it.each(['apple', 'google', 'email'] as const)('reports %s', async (provider) => {
      expect(await currentFor(provider)).toEqual({ userId: 'user-1', signInMethod: provider })
    })

    it('reports null for any other provider, a missing one, or a value that is not one of the three', async () => {
      for (const provider of ['github', undefined, null, 'someone@example.com', ['apple'], 'Apple']) {
        expect(await currentFor(provider)).toEqual({ userId: 'user-1', signInMethod: null })
      }
    })

    it('reports null when signed out', async () => {
      expect(await createAuthService(createFakeAuth()).current()).toEqual({ userId: null, signInMethod: null })
    })

    it('never carries the email address or the name', async () => {
      const snapshot = JSON.stringify(await currentFor('email'))
      expect(snapshot).not.toContain('someone@example.com')
      expect(snapshot).not.toContain('Someone')
    })

    it('passes the method to onChange listeners too', async () => {
      let callback: ((event: string, value: ReturnType<typeof withProvider> | null) => void) | undefined
      const service = createAuthService(
        createFakeAuth({
          onAuthStateChange: vi.fn((listener) => {
            callback = listener
            return { data: { subscription: { unsubscribe: vi.fn() } } }
          }),
        }),
      )
      const seen: unknown[] = []
      service.onChange((snapshot) => seen.push(snapshot))
      callback?.('SIGNED_IN', withProvider('google'))
      expect(seen).toEqual([{ userId: 'user-1', signInMethod: 'google' }])
    })
  })

  describe('signOut', () => {
    it('signs out on this phone only, not on the user\'s other phones', async () => {
      const auth = createFakeAuth()
      await createAuthService(auth).signOut()
      expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    })

    it('ignores a server error (offline) once the session is gone from the phone', async () => {
      const auth = createFakeAuth({ signOut: vi.fn(async () => Promise.reject(new Error('offline'))) })
      await expect(createAuthService(auth).signOut()).resolves.toBeUndefined()
    })

    it('fails while the session is still stored, so a wipe does not go on without signing out', async () => {
      const auth = createFakeAuth({ getSession: vi.fn(async () => ({ data: { session } })) })
      await expect(createAuthService(auth).signOut()).rejects.toThrow('still on this phone')
    })
  })
})

describe('storedUserId (RF-126)', () => {
  const stored = (value: string | null) => ({ getItem: vi.fn(async () => value) })

  it('names the user of the stored session without asking supabase, so an expired token offline still counts', async () => {
    const auth = createFakeAuth()
    const sessionStorage = stored(JSON.stringify({ access_token: 'old', expires_at: 1, user: { id: 'user-b' } }))
    expect(await createAuthService(auth, { sessionStorage }).storedUserId()).toBe('user-b')
    expect(sessionStorage.getItem).toHaveBeenCalledWith('tothe100.auth')
    expect(auth.getSession).not.toHaveBeenCalled()
  })

  it.each([null, 'not json', 'null', '{}', '{"user":null}', '{"user":{"id":7}}'])('reads %s as no session, as supabase does', async (value) => {
    expect(await createAuthService(createFakeAuth(), { sessionStorage: stored(value) }).storedUserId()).toBeNull()
  })

  it('throws when the storage fails: that is not signed out', async () => {
    const sessionStorage = { getItem: vi.fn(async () => Promise.reject(new Error('keychain'))) }
    await expect(createAuthService(createFakeAuth(), { sessionStorage }).storedUserId()).rejects.toThrow('keychain')
  })
})

describe('currentSession (RF-128)', () => {
  it('answers the user and the token of one read', async () => {
    const getSession = vi
      .fn()
      .mockResolvedValueOnce({ data: { session: { access_token: 'token-a', user: { id: 'user-a' } } } })
      .mockResolvedValue({ data: { session: { access_token: 'token-b', user: { id: 'user-b' } } } })
    expect(await createAuthService(createFakeAuth({ getSession })).currentSession()).toEqual({ userId: 'user-a', accessToken: 'token-a' })
    expect(getSession).toHaveBeenCalledTimes(1)
  })

  it('answers null when signed out', async () => {
    expect(await createAuthService(createFakeAuth()).currentSession()).toBeNull()
  })
})
