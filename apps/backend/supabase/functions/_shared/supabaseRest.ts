import { missingAiReadingConsent, type ConsentDecision, type MissingAiConsent } from './aiConsent.ts'
import { InvalidQuotaInputError, type FailureReason, type Plan, type QuotaState, type QuotaStore, type Reservation } from './quotaStore.ts'

/**
 * Supabase Auth and PostgREST over plain fetch (no client library). The project URL and keys come from the
 * environment that Supabase sets for every edge function; nothing is hard-coded, so a second regional project
 * (Azerbaijan, pending legal advice) runs the same code.
 *
 * Keys (RF-98): the publishable key (`sb_publishable_...`, RLS applies) and the secret key (`sb_secret_...`,
 * bypasses RLS). Read in this order:
 *   1. SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS: JSON objects of named keys (hosted projects); the key
 *      named `default` is used.
 *   2. SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY: one key each (the local CLI stack).
 *   3. Legacy: SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (JWTs, deprecated by Supabase). Only when no new key
 *      of that kind is set; remove once every hosted project has the new keys (README, "API keys").
 * Each kind is resolved on its own, so a project never mixes a new publishable key with a missing secret key.
 */

export type SupabaseEnv = { url: string; publishableKey: string; secretKey: string }

/** The kind of key a value is: new opaque keys go in `apikey` only, legacy JWTs also in Authorization. */
export const isLegacyJwtKey = (key: string): boolean => !key.startsWith('sb_') && key.split('.').length === 3

const namedDefaultKey = (json: string | undefined): string | null => {
  if (!json) return null
  try {
    const keys = JSON.parse(json) as unknown
    if (typeof keys !== 'object' || keys === null || Array.isArray(keys)) return null
    const key = (keys as Record<string, unknown>).default
    return typeof key === 'string' && key !== '' ? key : null
  } catch {
    return null
  }
}

const keyFrom = (env: (name: string) => string | undefined, kind: 'PUBLISHABLE' | 'SECRET', legacyName: string): string | null =>
  namedDefaultKey(env(`SUPABASE_${kind}_KEYS`)) || env(`SUPABASE_${kind}_KEY`) || env(legacyName) || null

export const supabaseEnvFrom = (env: (name: string) => string | undefined): SupabaseEnv | null => {
  const url = env('SUPABASE_URL')
  const publishableKey = keyFrom(env, 'PUBLISHABLE', 'SUPABASE_ANON_KEY')
  const secretKey = keyFrom(env, 'SECRET', 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !publishableKey || !secretKey) return null
  return { url: url.replace(/\/+$/, ''), publishableKey, secretKey }
}

/** The startup error when supabaseEnvFrom finds nothing. Names the variables, never a value. */
export const missingSupabaseEnvMessage =
  'SUPABASE_URL and the publishable and secret keys (SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS) must be set'

/**
 * Request headers for a key. New `sb_` keys go in `apikey` only: the gateway rejects them as a Bearer token. A legacy
 * JWT key also goes in Authorization when there is no user token.
 */
export const keyHeaders = (key: string, bearer: string | null): Record<string, string> => {
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' }
  const token = bearer ?? (isLegacyJwtKey(key) ? key : null)
  if (token) headers.authorization = `Bearer ${token}`
  return headers
}

export const bearerToken = (req: Request): string | null => {
  const header = req.headers.get('authorization') ?? ''
  const match = /^Bearer\s+([A-Za-z0-9._~+/=-]+)$/.exec(header)
  return match?.[1] ?? null
}

/** Verifies the session token with Supabase Auth and returns the user id, or null. */
export const authenticateWithSupabase =
  (env: SupabaseEnv, fetchImpl: typeof fetch = fetch) =>
  async (req: Request): Promise<string | null> => {
    const token = bearerToken(req)
    if (!token) return null
    const response = await fetchImpl(`${env.url}/auth/v1/user`, { headers: keyHeaders(env.publishableKey, token) })
    if (!response.ok) {
      await response.body?.cancel()
      return null
    }
    const user = (await response.json()) as { id?: unknown }
    return typeof user.id === 'string' ? user.id : null
  }

/** The signed-in user as Supabase Auth returns it: only the fields the export shows, never tokens or metadata. */
export type SessionUser = {
  id: string
  email: string | null
  createdAt: string | null
  lastSignInAt: string | null
  /** Sign-in methods (`apple`, `email`, ...), sorted, no identity ids. */
  providers: readonly string[]
}

/**
 * The result of checking a session token with Supabase Auth:
 * - `user`: the token is valid and the user exists;
 * - `gone`: Auth checked the token's signature and its user no longer exists (`user_not_found`): the account was
 *   deleted. Only Auth can say this, so a made-up token never gets it;
 * - `invalid`: no token, a bad or expired one, or Auth could not be asked.
 */
export type SessionLookup = { kind: 'user'; user: SessionUser } | { kind: 'gone' } | { kind: 'invalid' }

const stringOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null)

const providersOf = (user: Record<string, unknown>): string[] => {
  const identities = Array.isArray(user.identities) ? (user.identities as unknown[]) : []
  const names = identities
    .map((identity) => (typeof identity === 'object' && identity !== null ? (identity as { provider?: unknown }).provider : null))
    .filter((provider): provider is string => typeof provider === 'string' && /^[a-z0-9_]{1,32}$/.test(provider))
  return [...new Set(names)].sort()
}

export const lookUpSessionWithSupabase =
  (env: SupabaseEnv, fetchImpl: typeof fetch = fetch) =>
  async (req: Request): Promise<SessionLookup> => {
    const token = bearerToken(req)
    if (!token) return { kind: 'invalid' }
    let response: Response
    try {
      response = await fetchImpl(`${env.url}/auth/v1/user`, { headers: keyHeaders(env.publishableKey, token) })
    } catch {
      return { kind: 'invalid' }
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error_code?: unknown }
      const userGone = (response.status === 403 || response.status === 404) && body.error_code === 'user_not_found'
      return userGone ? { kind: 'gone' } : { kind: 'invalid' }
    }
    const user = (await response.json().catch(() => null)) as Record<string, unknown> | null
    if (!user || typeof user.id !== 'string') return { kind: 'invalid' }
    return {
      kind: 'user',
      user: {
        id: user.id,
        email: stringOrNull(user.email),
        createdAt: stringOrNull(user.created_at),
        lastSignInAt: stringOrNull(user.last_sign_in_at),
        providers: providersOf(user),
      },
    }
  }

/** export_data_document(uid) with the service role: the user's registered rows as one JSON document (F15 4). */
export const supabaseExportStore = (env: SupabaseEnv, fetchImpl: typeof fetch = fetch) => ({
  exportDocument: async (userId: string): Promise<Record<string, unknown>> => {
    const response = await fetchImpl(`${env.url}/rest/v1/rpc/export_data_document`, {
      method: 'POST',
      headers: keyHeaders(env.secretKey, null),
      body: JSON.stringify({ p_user_id: userId }),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`export_data_document failed with HTTP ${response.status}`)
    }
    const document = (await response.json()) as unknown
    if (typeof document !== 'object' || document === null || Array.isArray(document)) {
      throw new Error('export_data_document returned no document')
    }
    return document as Record<string, unknown>
  },
})

// The caller's latest AI-logging decision, in the same order as public.has_consent.
const latestAiConsentQuery =
  'consents?select=granted,consent_version,language,decided_at&purpose=eq.ai_logging&item=is.null&deleted=is.false&order=decided_at.desc,updated_at.desc&limit=1'

const fetchOwnRows = async (env: SupabaseEnv, token: string, query: string, fetchImpl: typeof fetch): Promise<unknown[]> => {
  const response = await fetchImpl(`${env.url}/rest/v1/${query}`, { headers: keyHeaders(env.publishableKey, token) })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`consent check failed with HTTP ${response.status}`)
  }
  const rows = (await response.json()) as unknown
  if (!Array.isArray(rows)) throw new Error('consent check returned no list')
  return rows
}

type DatedDecision = ConsentDecision & { decided_at?: unknown }

const fetchLatestAiConsent = async (env: SupabaseEnv, token: string, fetchImpl: typeof fetch): Promise<DatedDecision | null> =>
  ((await fetchOwnRows(env, token, latestAiConsentQuery, fetchImpl))[0] as DatedDecision | undefined) ?? null

// The caller's country for the agreements (C3), or null when none is saved.
const fetchSavedMarket = async (env: SupabaseEnv, token: string, fetchImpl: typeof fetch): Promise<string | null> => {
  const [settings] = (await fetchOwnRows(env, token, 'user_settings?select=consent_market&deleted=is.false&limit=1', fetchImpl)) as { consent_market?: unknown }[]
  return typeof settings?.consent_market === 'string' ? settings.consent_market : null
}

/**
 * Whether the caller said "no" to health data at or after `decidedAt`, the time of their AI "yes" (RF-164). The time goes
 * back exactly as the database gave it: a Date would drop its microseconds, and an unencoded "+" in "+00:00" would arrive
 * as a space.
 */
const hasHealthNoSince = async (env: SupabaseEnv, token: string, decidedAt: unknown, fetchImpl: typeof fetch): Promise<boolean> => {
  if (typeof decidedAt !== 'string' || decidedAt === '') throw new Error('consent check returned no decision time')
  const query = `consents?select=id&purpose=eq.health_processing&granted=is.false&item=is.null&deleted=is.false&decided_at=gte.${encodeURIComponent(decidedAt)}&limit=1`
  return (await fetchOwnRows(env, token, query, fetchImpl)).length > 0
}

// Whether the caller's health-data grant counts (public.health_consent_ok: floor per market, market setting).
const fetchHealthConsentOk = async (env: SupabaseEnv, token: string, fetchImpl: typeof fetch): Promise<boolean> => {
  const response = await fetchImpl(`${env.url}/rest/v1/rpc/health_consent_ok`, {
    method: 'POST',
    headers: keyHeaders(env.publishableKey, token),
    body: '{}',
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`health consent check failed with HTTP ${response.status}`)
  }
  return (await response.json()) === true
}

/**
 * AI consent (compliance 3.3, snap-confirm 15; decision 44; Dr. Fatima's rulings of 30 Nov and 1 Dec 2026), checked
 * as the user: row-level security lets the caller read only their own consent rows, and health_consent_ok answers
 * for the caller only. Returns the missing consent, health first, or null when both count
 * (_shared/aiConsent.ts, missingAiReadingConsent). A health "no" at or after the AI "yes" ends that "yes" for good, also
 * after a later health "yes" (Dr. Fatima, 23 Dec 2026, RF-164): the person agrees to AI reading again.
 */
export const missingAiConsentWithSupabase =
  (env: SupabaseEnv, requiredMajor: number, fetchImpl: typeof fetch = fetch) =>
  async (req: Request): Promise<MissingAiConsent | null> => {
    const token = bearerToken(req)
    if (!token) return 'health_processing'
    const healthOk = await fetchHealthConsentOk(env, token, fetchImpl)
    if (!healthOk) return 'health_processing'
    const [ai, market] = await Promise.all([fetchLatestAiConsent(env, token, fetchImpl), fetchSavedMarket(env, token, fetchImpl)])
    const missing = missingAiReadingConsent({ healthOk, ai, market }, requiredMajor)
    if (missing) return missing
    return (await hasHealthNoSince(env, token, ai?.decided_at, fetchImpl)) ? 'ai_logging' : null
  }

const callRpc = async (env: SupabaseEnv, fetchImpl: typeof fetch, name: string, args: Record<string, unknown>): Promise<unknown> => {
  const response = await fetchImpl(`${env.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: keyHeaders(env.secretKey, null),
    body: JSON.stringify(args),
  })
  if (response.ok) return response.json()
  const error = (await response.json().catch(() => ({}))) as { code?: unknown }
  // 22023 = invalid parameter value (unknown time zone or kind); the message names no user data.
  if (error.code === '22023') throw new InvalidQuotaInputError(`${name} refused its arguments`)
  throw new Error(`${name} failed with HTTP ${response.status}`)
}

const asPlan = (value: unknown): Plan => (value === 'plus' || value === 'family' ? value : 'free')

export const supabaseQuotaStore = (env: SupabaseEnv, fetchImpl: typeof fetch = fetch): QuotaStore => ({
  reserve: async (userId, kind, timeZone): Promise<Reservation> => {
    const result = (await callRpc(env, fetchImpl, 'ai_log_reserve', { p_user_id: userId, p_kind: kind, p_time_zone: timeZone })) as Record<string, unknown>
    const plan = asPlan(result.plan)
    const localDay = String(result.local_day)
    if (result.allowed === true && typeof result.attempt_id === 'string') {
      return { allowed: true, attemptId: result.attempt_id, plan, counts: result.counts === true, localDay }
    }
    const reason = result.reason === 'fair_use' || result.reason === 'hard_ceiling' ? result.reason : 'daily_limit'
    return { allowed: false, plan, localDay, reason }
  },
  finish: async (userId: string, attemptId: string, succeeded: boolean, failureReason: FailureReason | null): Promise<void> => {
    await callRpc(env, fetchImpl, 'ai_log_finish', {
      p_user_id: userId,
      p_attempt_id: attemptId,
      p_succeeded: succeeded,
      p_failure_reason: failureReason,
    })
  },
  quota: async (userId, timeZone): Promise<QuotaState> => {
    const result = (await callRpc(env, fetchImpl, 'ai_log_quota', { p_user_id: userId, p_time_zone: timeZone })) as Record<string, unknown>
    return {
      plan: asPlan(result.plan),
      localDay: String(result.local_day),
      dailyLimit: Number(result.daily_limit),
      remaining: Number(result.remaining),
      limitKind: result.limit_kind === 'fair_use' ? 'fair_use' : 'free_daily',
    }
  },
})
