export { createAuthService, readStoredUserId } from './authService'
export type { AuthClient, AuthServiceOptions } from './authService'
export { createChunkedSessionStorage, defaultChunkSize } from './chunkedSessionStorage'
export { createBackendClient, readBackendConfig, sessionStorageKey } from './createBackendClient'
export type { BackendClientOptions, BackendConfig } from './createBackendClient'
export { createEdgeFunctionCaller, createKeyOnlyEdgeFunctionCaller, sessionAccessToken } from './edgeFunctionCaller'
export type { EdgeFunctionCaller, EdgeFunctionCallerOptions, EdgeFunctionReply, KeyOnlyEdgeFunctionCallerOptions } from './edgeFunctionCaller'
export { defaultRequestTimeoutMs, withRequestTimeout } from './requestTimeout'
export type { RequestTimeoutOptions } from './requestTimeout'
export { createRequestDoor, RequestCutOffError } from './requestDoor'
export type { RequestDoor } from './requestDoor'
export { expoSecureKeyValueStore } from './expoSecureKeyValueStore'
export type {
  AuthService,
  AuthSession,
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
