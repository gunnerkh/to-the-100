import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { defaultRequestTimeoutMs, withRequestTimeout, type RequestTimeoutOptions } from './requestTimeout'
import type { SessionStorage } from './types'

export type BackendConfig = {
  /** The project URL for the user's region (architecture 8); never hard-coded in a package. */
  url: string
  /** The project's publishable key (`sb_publishable_...`; RF-98). Not a secret, but it comes from configuration, not code. */
  publishableKey: string
}

export type BackendClientOptions = BackendConfig & {
  /** Where the session is kept: `createChunkedSessionStorage(expoSecureKeyValueStore)` in the app. */
  storage: SessionStorage
  /** Refresh the access token in the background. The app starts and stops it with AppState. */
  autoRefreshToken?: boolean
  /** Only for tests that need a real network under a test runner that mocks the global fetch. */
  fetch?: typeof fetch
  /** How long one request may wait for an answer (default 30 s). Tests set a shorter limit and a log. */
  requestTimeout?: Partial<RequestTimeoutOptions>
}

export const sessionStorageKey = 'tothe100.auth'

/**
 * The Supabase client for one regional backend. The same client serves Auth and the sync RPCs,
 * so every RPC carries the signed-in user's token and row-level security applies. Every request has a time
 * limit, so a backend that stops answering fails the request (sync retries it) instead of holding sync or sign-in.
 */
export const createBackendClient = ({ url, publishableKey, storage, autoRefreshToken = true, fetch: baseFetch, requestTimeout }: BackendClientOptions): SupabaseClient =>
  createClient(url, publishableKey, {
    global: {
      fetch: withRequestTimeout(baseFetch ?? ((input, init) => fetch(input, init)), {
        timeoutMs: requestTimeout?.timeoutMs ?? defaultRequestTimeoutMs,
        ...(requestTimeout?.onTimeout ? { onTimeout: requestTimeout.onTimeout } : {}),
      }),
    },
    auth: {
      storage,
      storageKey: sessionStorageKey,
      persistSession: true,
      autoRefreshToken,
      // No magic-link deep links in v1: the user types the code from the email.
      detectSessionInUrl: false,
    },
  })

/**
 * Reads the backend settings. Both values missing means "no backend in this build": sign-in shows
 * the "not ready" message and nothing syncs. One of the two missing is a configuration mistake and
 * is treated the same way.
 */
export const readBackendConfig = (url: string | undefined, publishableKey: string | undefined): BackendConfig | null =>
  url && publishableKey ? { url, publishableKey } : null
