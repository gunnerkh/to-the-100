# @tothe100/platform-auth

Sign-in on Supabase Auth (architecture 8) and the backend client the app uses for Auth and the sync RPCs.

| Export | What it does |
|---|---|
| `createBackendClient({ url, publishableKey, storage })` | The Supabase client for one regional project. Session persisted to `storage`, no URL session detection (no magic-link deep links in v1). Every request is aborted after 30 s without an answer (`requestTimeout` to change it), so a backend that stops answering fails the request (sync retries it, sign-in answers `failed`) instead of holding the app. |
| `withRequestTimeout(fetch, { timeoutMs, onTimeout })` | The fetch wrapper behind that limit. The limit runs until the response headers arrive; the caller's own signal still works. `onTimeout` gets the method and URL path only. |
| `readBackendConfig(url, publishableKey)` | `null` when either is missing: the build has no backend, so sign-in is "unavailable" and nothing syncs. |
| `createAuthService(client.auth, { nativeProviders })` | `sendEmailCode`, `verifyEmailCode`, `signInWithProvider`, `hasProvider`, `current`, `onChange`, `signOut`. Results are plain codes. `signOut` signs out on this phone only (`scope: 'local'`), works offline, and throws only if the session is still stored. |
| `createChunkedSessionStorage(store)` | Session storage over a secure key-value store (the app passes platform-storage's `expoSecureKeyStore`), in chunks of 1800 characters (expo-secure-store warns above 2048 bytes). A missing chunk reads as signed out. |
| `createEdgeFunctionCaller({ url, publishableKey, accessToken })` | POSTs JSON to `<url>/functions/v1/<name>` with the session's access token (`sessionAccessToken(client.auth)`). Answers `answered` (HTTP status and parsed JSON), `signedOut` (nothing sent), `offline` or `aborted`. Used by the app's AI client for `quota` and `ai-extract`. |
| `createKeyOnlyEdgeFunctionCaller({ url, publishableKey })` | The same POST with no session: the publishable key in `apikey` only, no Authorization (a publishable key is not a JWT). Only for `account-deletion-status` (`verify_jwt = false`). |

## Sign-in methods

- **Email code** (works now, also for local development): `sendEmailCode(email)` asks Supabase to email a one-time code (new addresses get an account), `verifyEmailCode(email, code)` signs in. Results: `sent`, `invalidEmail`, `rateLimited`, `failed`; `signedIn`, `invalidCode`, `failed`. On the local stack the email lands in Mailpit (`http://127.0.0.1:55424`); each address gets at most one email a minute, and a code works for 10 minutes. No account has a password ([architecture 8.1](../../docs/architecture/architecture.md)); `src/signInTakeover.integration.test.ts` proves it against the real auth server (backend README, "Sign-in settings").
- **Sign in with Apple and Google: not set up.** They need the Apple Developer Program and a Google Cloud OAuth client (founder's accounts). The interface is there: pass a `NativeIdTokenProvider` per provider (an ID token from `expo-apple-authentication` or Google Sign-In, with the raw nonce); without one, `signInWithProvider` answers `unavailable` and `hasProvider` is false. Enable the providers in `config.toml` / the dashboard at the same time.

## Rules

- Email addresses, codes, tokens and server messages are never logged or stored by this package (the session itself is in the Keychain).
- Signing in does not start sync by itself: the app syncs only with the health-data consent (compliance 3.3).
- The URL and publishable key (`sb_publishable_...`, never the legacy anon JWT; RF-98) come from build configuration (`apps/mobile/.env.example`), never from code. The publishable key is public by design; row-level security protects the data.

## Sign-out

Signing out wipes the phone's database, its key, the outbox and the session; another account signing in on a phone that holds data stops sync and asks the user what to do. The rules are in [architecture 5.3.3](../../docs/architecture/architecture.md#533-sign-out-and-account-switch-on-one-phone-30-nov-2026-hirao); the code is in `apps/mobile/src/sync/appSync.ts` and `apps/mobile/src/sync/localDataWipe.ts`.

## Not built yet

- Apple and Google providers (above).
- Choosing the regional project from the user's region (architecture 8). One URL per build today.
