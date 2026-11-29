export { createAuthService } from './authService'
export type { AuthClient, AuthServiceOptions } from './authService'
export { createChunkedSessionStorage, defaultChunkSize } from './chunkedSessionStorage'
export { createBackendClient, readBackendConfig, sessionStorageKey } from './createBackendClient'
export type { BackendClientOptions, BackendConfig } from './createBackendClient'
export { expoSecureKeyValueStore } from './expoSecureKeyValueStore'
export type {
  AuthService,
  AuthSnapshot,
  NativeIdTokenProvider,
  NativeProvider,
  ProviderSignInResult,
  SecureKeyValueStore,
  SendEmailCodeResult,
  SessionStorage,
  VerifyEmailCodeResult,
} from './types'
