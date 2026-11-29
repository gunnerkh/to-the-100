import { VendorError } from './types.ts'

/**
 * OAuth access tokens for Vertex AI from a Google service account key, using only fetch and
 * WebCrypto (works in Deno edge functions and Node 20+). The key comes from an environment
 * variable or a secret; it is never written to disk, logged or put in an error message.
 *
 * For one-off evaluation runs an access token from `gcloud auth print-access-token` can be given
 * instead (GOOGLE_VERTEX_ACCESS_TOKEN).
 */

export type ServiceAccountKey = { client_email: string; private_key: string; token_uri?: string }

export type TokenSource = () => Promise<string>

const cloudPlatformScope = 'https://www.googleapis.com/auth/cloud-platform'
const defaultTokenUri = 'https://oauth2.googleapis.com/token'

export const parseServiceAccountKey = (json: string): ServiceAccountKey => {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('the service account key is not valid JSON')
  }
  if (typeof parsed !== 'object' || parsed === null) throw new Error('the service account key is not an object')
  const { client_email: email, private_key: key, token_uri: tokenUri } = parsed as Record<string, unknown>
  if (typeof email !== 'string' || typeof key !== 'string' || !key.includes('PRIVATE KEY')) {
    throw new Error('the service account key needs client_email and private_key')
  }
  return { client_email: email, private_key: key, ...(typeof tokenUri === 'string' ? { token_uri: tokenUri } : {}) }
}

const base64UrlFromBytes = (bytes: Uint8Array): string => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const base64UrlFromText = (text: string): string => base64UrlFromBytes(new TextEncoder().encode(text))

const pemToDer = (pem: string): ArrayBuffer => {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '')
  const binary = atob(body)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return buffer
}

export const signServiceAccountJwt = async (key: ServiceAccountKey, nowSeconds: number): Promise<string> => {
  const header = base64UrlFromText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64UrlFromText(
    JSON.stringify({
      iss: key.client_email,
      scope: cloudPlatformScope,
      aud: key.token_uri ?? defaultTokenUri,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  )
  const signingInput = `${header}.${claims}`
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(key.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput))
  return `${signingInput}.${base64UrlFromBytes(new Uint8Array(signature))}`
}

/** Exchanges a signed JWT for an access token and caches it until a minute before expiry. */
export const serviceAccountTokenSource = (
  key: ServiceAccountKey,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): TokenSource => {
  let cached: { token: string; expiresAt: number } | null = null
  return async () => {
    if (cached && cached.expiresAt - 60_000 > now()) return cached.token
    const assertion = await signServiceAccountJwt(key, Math.floor(now() / 1000))
    const response = await fetchImpl(key.token_uri ?? defaultTokenUri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new VendorError('could not get a Google access token', response.status)
    }
    const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown }
    if (typeof body.access_token !== 'string') throw new VendorError('Google token response had no access token')
    const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 3600
    cached = { token: body.access_token, expiresAt: now() + expiresIn * 1000 }
    return cached.token
  }
}

export const staticTokenSource =
  (token: string): TokenSource =>
  async () =>
    token
