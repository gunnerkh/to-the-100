import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { SessionStorage } from './types'

export type BackendConfig = {
  /** The project URL for the user's region (architecture 8); never hard-coded in a package. */
  url: string
  /** The public anon (publishable) key. Not a secret, but it comes from configuration, not code. */
  anonKey: string
}

export type BackendClientOptions = BackendConfig & {
  /** Where the session is kept: `createChunkedSessionStorage(expoSecureKeyValueStore)` in the app. */
  storage: SessionStorage
  /** Refresh the access token in the background. The app starts and stops it with AppState. */
  autoRefreshToken?: boolean
  /** Only for tests that need a real network under a test runner that mocks the global fetch. */
  fetch?: typeof fetch
}

export const sessionStorageKey = 'tothe100.auth'

/**
 * The Supabase client for one regional backend. The same client serves Auth and the sync RPCs,
 * so every RPC carries the signed-in user's token and row-level security applies.
 */
export const createBackendClient = ({ url, anonKey, storage, autoRefreshToken = true, fetch }: BackendClientOptions): SupabaseClient =>
  createClient(url, anonKey, {
    ...(fetch ? { global: { fetch } } : {}),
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
export const readBackendConfig = (url: string | undefined, anonKey: string | undefined): BackendConfig | null =>
  url && anonKey ? { url, anonKey } : null
