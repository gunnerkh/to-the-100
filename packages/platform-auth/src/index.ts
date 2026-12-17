export { createAuthService } from './authService'
export type { AuthClient, AuthServiceOptions } from './authService'
export { createChunkedSessionStorage, defaultChunkSize } from './chunkedSessionStorage'
export { createBackendClient, readBackendConfig, sessionStorageKey } from './createBackendClient'
export type { BackendClientOptions, BackendConfig } from './createBackendClient'
export { createEdgeFunctionCaller, createKeyOnlyEdgeFunctionCaller, sessionAccessToken } from './edgeFunctionCaller'
export type { EdgeFunctionCaller, EdgeFunctionCallerOptions, EdgeFunctionReply, KeyOnlyEdgeFunctionCallerOptions } from './edgeFunctionCaller'
export { defaultRequestTimeoutMs, withRequestTimeout } from './requestTimeout'
export type { RequestTimeoutOptions } from './requestTimeout'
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
  SignInMethod,
  VerifyEmailCodeResult,
} from './types'
