import type { DeletionReceiptLookup } from '../account-deletion-status/handler.ts'
import { type AccountDeletionStore, DeletionStepError } from '../delete-account/handler.ts'
import { isLegacyJwtKey, keyHeaders, type SupabaseEnv } from './supabaseRest.ts'

/**
 * Outside calls for delete-account: the account_deletion_* RPCs and the auth admin API (service role), RevenueCat and
 * Apple. Every key comes from the environment (`supabase secrets set`), never from code. Nothing here logs a response
 * body: errors carry the HTTP status only.
 */

const serviceHeaders = (env: SupabaseEnv): Record<string, string> => keyHeaders(env.secretKey, null)

const rpc = async (env: SupabaseEnv, fetchImpl: typeof fetch, name: string, args: Record<string, unknown>): Promise<unknown> => {
  const response = await fetchImpl(`${env.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: serviceHeaders(env),
    body: JSON.stringify(args),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`${name} failed with HTTP ${response.status}`)
  }
  return response.json()
}

const flag = (row: Record<string, unknown>, key: string): boolean => row[key] !== null && row[key] !== undefined && row[key] !== false

export const supabaseAccountDeletionStore = (env: SupabaseEnv, fetchImpl: typeof fetch = fetch): AccountDeletionStore => ({
  start: async (userId, appleRequired, receiptHash) => {
    const args: Record<string, unknown> = { p_user_id: userId, p_apple_required: appleRequired }
    // bytea through PostgREST: the hex input format.
    if (receiptHash !== null) args.p_receipt_hash = `\\x${receiptHash}`
    const row = (await rpc(env, fetchImpl, 'account_deletion_start', args)) as Record<string, unknown>
    return {
      dataDeleted: flag(row, 'data_deleted_at'),
      revenuecatDeleted: flag(row, 'revenuecat_deleted_at'),
      appleRequired: row.apple_required === true,
      appleRevoked: flag(row, 'apple_revoked_at'),
      authDeleted: flag(row, 'auth_deleted_at'),
    }
  },
  step: async (userId, step, errorCode) => {
    await rpc(env, fetchImpl, 'account_deletion_step', { p_user_id: userId, p_step: step, p_error_code: errorCode })
  },
  due: async (limit) => {
    const rows = (await rpc(env, fetchImpl, 'account_deletions_due', { p_limit: limit })) as Record<string, unknown>[]
    return rows.map((row) => ({
      userId: String(row.user_id),
      dataDeleted: row.data_deleted === true,
      revenuecatDeleted: row.revenuecat_deleted === true,
      authDeleted: row.auth_deleted === true,
    }))
  },
})

/** `account_deletion_receipt_found` and `account_deletion_request_found` for account-deletion-status. Anything but a JSON boolean is a failure. */
export const supabaseDeletionReceiptLookup = (env: SupabaseEnv, fetchImpl: typeof fetch = fetch): DeletionReceiptLookup => ({
  found: async (receiptHash) => {
    const found = await rpc(env, fetchImpl, 'account_deletion_receipt_found', { p_hash: `\\x${receiptHash}` })
    if (typeof found !== 'boolean') throw new Error('account_deletion_receipt_found answered no boolean')
    return found
  },
  requested: async (receiptHash) => {
    const requested = await rpc(env, fetchImpl, 'account_deletion_request_found', { p_hash: `\\x${receiptHash}` })
    if (typeof requested !== 'boolean') throw new Error('account_deletion_request_found answered no boolean')
    return requested
  },
})

/** Compares two strings in time that depends only on their length (the lengths are not secret). */
export const constantTimeEqual = (given: string, expected: string): boolean => {
  if (given.length !== expected.length) return false
  let difference = 0
  for (let index = 0; index < given.length; index += 1) difference |= given.charCodeAt(index) ^ expected.charCodeAt(index)
  return difference === 0
}

/**
 * True when the request carries the secret key (an operator's manual retry), compared in constant time. A new
 * `sb_secret_` key comes in `apikey` (it cannot be a Bearer token); a legacy service-role JWT in Authorization, while a
 * project still has one. delete-account has verify_jwt = false (RF-98), so nothing else checks this before the handler.
 */
export const isSecretKeyRequest = (env: SupabaseEnv) => (req: Request): boolean => {
  if (isLegacyJwtKey(env.secretKey)) return constantTimeEqual(req.headers.get('authorization') ?? '', `Bearer ${env.secretKey}`)
  return constantTimeEqual(req.headers.get('apikey') ?? '', env.secretKey)
}

/** The header the hourly job sends its retry-only secret in. Never a query parameter: URLs end up in logs. */
export const retrySecretHeader = 'x-account-deletion-retry-secret'
const retrySecretMinLength = 32

/**
 * True when the request carries the retry-only secret (RF-19 option 2, Hirao): it can only start the hourly retry, so a
 * copy leaked from pg_net's queue is worth nothing more. Compared in constant time; read from the header only. A
 * missing or short secret (`ACCOUNT_DELETION_RETRY_SECRET` not set, or under 32 characters) never matches.
 */
export const isRetrySecretRequest = (secret: string | null | undefined) => (req: Request): boolean => {
  if (!secret || secret.length < retrySecretMinLength) return false
  const given = req.headers.get(retrySecretHeader)
  return given !== null && constantTimeEqual(given, secret)
}

/** Deletes the auth user. 404 counts as done (already deleted). */
export const supabaseAuthAdmin = (env: SupabaseEnv, fetchImpl: typeof fetch = fetch) => ({
  deleteUser: async (userId: string): Promise<void> => {
    const response = await fetchImpl(`${env.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: serviceHeaders(env),
    })
    await response.body?.cancel()
    if (!response.ok && response.status !== 404) throw new DeletionStepError(`auth_http_${response.status}`)
  },
})

/** RevenueCat REST v1. The app user id is the Supabase user id (decision on entitlements). 404 counts as done. */
export const revenueCatClient = (secretApiKey: string, fetchImpl: typeof fetch = fetch) => ({
  deleteSubscriber: async (appUserId: string): Promise<void> => {
    const response = await fetchImpl(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${secretApiKey}` },
    })
    await response.body?.cancel()
    if (!response.ok && response.status !== 404) throw new DeletionStepError(`revenuecat_http_${response.status}`)
  },
})

export type AppleSignInConfig = {
  teamId: string
  /** The app's bundle id (Sign in with Apple client id). */
  clientId: string
  keyId: string
  /** The .p8 private key (PKCS#8 PEM). */
  privateKeyPem: string
}

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const encodeJson = (value: unknown): string => base64Url(new TextEncoder().encode(JSON.stringify(value)))

const pemToPkcs8 = (pem: string): Uint8Array<ArrayBuffer> => {
  const base64 = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '')
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

/** The client secret Apple asks for: an ES256 JWT signed with the Sign in with Apple key, valid 5 minutes. */
export const appleClientSecret = async (config: AppleSignInConfig, now: Date = new Date()): Promise<string> => {
  const key = await crypto.subtle.importKey('pkcs8', pemToPkcs8(config.privateKeyPem), { name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
  ])
  const issuedAt = Math.floor(now.getTime() / 1000)
  const unsigned = `${encodeJson({ alg: 'ES256', kid: config.keyId })}.${encodeJson({
    iss: config.teamId,
    iat: issuedAt,
    exp: issuedAt + 300,
    aud: 'https://appleid.apple.com',
    sub: config.clientId,
  })}`
  // WebCrypto returns the raw r||s signature, which is the JWS ES256 format.
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned)))
  return `${unsigned}.${base64Url(signature)}`
}

/** Exchanges the authorization code for a refresh token and revokes it. The token is never stored or logged. */
export const appleRevoker = (config: AppleSignInConfig, fetchImpl: typeof fetch = fetch) => ({
  revoke: async (authorizationCode: string): Promise<void> => {
    const clientSecret = await appleClientSecret(config)
    const tokenResponse = await fetchImpl('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authorizationCode,
        client_id: config.clientId,
        client_secret: clientSecret,
      }),
    })
    if (!tokenResponse.ok) {
      await tokenResponse.body?.cancel()
      throw new DeletionStepError(`apple_token_http_${tokenResponse.status}`)
    }
    const { refresh_token: refreshToken } = (await tokenResponse.json()) as { refresh_token?: unknown }
    if (typeof refreshToken !== 'string') throw new DeletionStepError('apple_token_missing')
    const revokeResponse = await fetchImpl('https://appleid.apple.com/auth/revoke', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        token: refreshToken,
        token_type_hint: 'refresh_token',
        client_id: config.clientId,
        client_secret: clientSecret,
      }),
    })
    await revokeResponse.body?.cancel()
    if (!revokeResponse.ok) throw new DeletionStepError(`apple_revoke_http_${revokeResponse.status}`)
  },
})

export const appleConfigFrom = (env: (name: string) => string | undefined): AppleSignInConfig | null => {
  const teamId = env('APPLE_TEAM_ID')
  const clientId = env('APPLE_CLIENT_ID')
  const keyId = env('APPLE_SIGN_IN_KEY_ID')
  const privateKeyPem = env('APPLE_SIGN_IN_PRIVATE_KEY')
  if (!teamId || !clientId || !keyId || !privateKeyPem) return null
  return { teamId, clientId, keyId, privateKeyPem }
}
