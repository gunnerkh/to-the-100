import { type RpcCaller, SyncTransportError } from './supabaseTransport'

/**
 * Health-consent versions on the phone (architecture 13.4, Dr. Fatima's C1-C7): the same parsing and floor rules as
 * the server (`public.consent_market`, `public.consent_major`, `public.health_consent_ok`), so the phone treats the
 * consent as off exactly when the server refuses health sync.
 */

/** The health-consent markets. Must equal the server's `public.consent_markets()` (a test reads the migration). */
export const consentMarkets = ['eu', 'uk', 'us', 'jp', 'az', 'ww'] as const

export type ConsentMarketCode = (typeof consentMarkets)[number]

const isMarket = (value: string): value is ConsentMarketCode => (consentMarkets as readonly string[]).includes(value)

const versionPattern = /^(\d{1,4})\.\d{1,4}-([a-z]{2})$/
const datedPattern = /^\d{4}-\d{2}-\d{2}-([a-z]{2}|default)$/

/** "1.0-eu" -> 'eu'; "2026-11-29-default" -> 'ww' (C1); anything else, or a market not in the list -> null (C2). */
export const consentMarket = (version: string | null | undefined): ConsentMarketCode | null => {
  if (typeof version !== 'string') return null
  const suffix = versionPattern.exec(version)?.[2] ?? datedPattern.exec(version)?.[1]
  if (suffix === undefined) return null
  const market = suffix === 'default' ? 'ww' : suffix
  return isMarket(market) ? market : null
}

/** "12.3-jp" -> 12; dated versions -> 0 (C1); null whenever the market is null. */
export const consentMajor = (version: string | null | undefined): number | null => {
  if (consentMarket(version) === null || typeof version !== 'string') return null
  const major = versionPattern.exec(version)?.[1]
  return major === undefined ? 0 : Number(major)
}

/** The lowest health-consent major that counts, per market. A missing market means "no floor": below it (C2). */
export type HealthConsentFloors = Readonly<Partial<Record<ConsentMarketCode, number>>>

/** The higher of this build's floor and the last fetched one (C5). Null when neither knows the market. */
export const effectiveHealthConsentFloor = (
  market: ConsentMarketCode,
  builtIn: HealthConsentFloors,
  fetched: HealthConsentFloors | null,
): number | null => {
  const floors = [builtIn[market], fetched?.[market]].filter((floor): floor is number => typeof floor === 'number')
  return floors.length === 0 ? null : Math.max(...floors)
}

export type HealthDecision = { granted: boolean; version: string | null | undefined }

/**
 * Whether the latest health decision counts (C2, C3): a grant whose version parses, whose market is the user's stored
 * market, and whose major reaches the effective floor of that market. No decision or no market: false.
 */
export const healthGrantCounts = (
  latest: HealthDecision | null,
  market: ConsentMarketCode | null,
  builtIn: HealthConsentFloors,
  fetched: HealthConsentFloors | null,
): boolean => {
  if (!latest?.granted || market === null) return false
  if (consentMarket(latest.version) !== market) return false
  const major = consentMajor(latest.version)
  const floor = effectiveHealthConsentFloor(market, builtIn, fetched)
  return major !== null && floor !== null && major >= floor
}

export type HealthConsentStatus =
  // Never answered.
  | { status: 'none' }
  // The only one that means "health is on".
  | { status: 'granted' }
  | { status: 'declined' }
  // The latest answer is a "yes" that no longer counts: its text is too old (always so for `-default`), or it was for another market.
  | { status: 'askAgain'; reason: 'belowFloor' | 'marketChanged' }
  // As `askAgain`, but this build's text for the market is below the server's floor too, so asking would not help.
  | { status: 'updateApp' }

/** Whether a "yes" to this build's text for the market would count (C5). False: the person has to update the app. */
export const healthTextCounts = (market: ConsentMarketCode, textMajors: HealthConsentFloors, fetched: HealthConsentFloors | null): boolean => {
  const major = textMajors[market]
  return major !== undefined && major >= (fetched?.[market] ?? 0)
}

// The old text for "every other region" also covered the UK, the US and Switzerland, so nobody chose the `ww` it was
// migrated to: that "yes" is always asked again, whatever the floor (Dr. Fatima's ruling, 22 Dec 2026).
const isOldDefaultVersion = (version: HealthDecision['version']): boolean => version?.endsWith('-default') === true

/**
 * Where the health-data consent stands (architecture 13.4, phone item 4). `textMajors` are the majors of the texts in this
 * build, which are also its built-in floors. A saved market that is missing never counts and is never guessed (C2).
 */
export const healthConsentStatusFor = (
  latest: HealthDecision | null,
  market: ConsentMarketCode | null,
  textMajors: HealthConsentFloors,
  fetched: HealthConsentFloors | null,
): HealthConsentStatus => {
  if (!latest) return { status: 'none' }
  if (!latest.granted) return { status: 'declined' }
  if (!isOldDefaultVersion(latest.version) && healthGrantCounts(latest, market, textMajors, fetched)) return { status: 'granted' }
  if (market !== null && !healthTextCounts(market, textMajors, fetched)) return { status: 'updateApp' }
  const agreedMarket = consentMarket(latest.version)
  return { status: 'askAgain', reason: agreedMarket !== null && agreedMarket !== market ? 'marketChanged' : 'belowFloor' }
}

/**
 * The server's floors (`public.health_consent_floors()`), fetched on app open when signed in (C5). Unknown markets in
 * the answer are ignored. Throws `SyncTransportError` when the call fails; keep the last fetched floors then.
 */
export const fetchHealthConsentFloors = async (rpc: RpcCaller): Promise<HealthConsentFloors> => {
  let response: Awaited<ReturnType<RpcCaller>>
  try {
    response = await rpc('health_consent_floors', {})
  } catch {
    throw new SyncTransportError('server', undefined)
  }
  if (response.error) {
    const status = response.error.status ?? response.status
    throw new SyncTransportError(status === 401 || status === 403 ? 'auth' : 'server', response.error.code)
  }
  if (!Array.isArray(response.data)) throw new SyncTransportError('response', undefined)
  const floors: Partial<Record<ConsentMarketCode, number>> = {}
  for (const row of response.data as unknown[]) {
    if (typeof row !== 'object' || row === null) throw new SyncTransportError('response', undefined)
    const { market, required_major: requiredMajor } = row as { market?: unknown; required_major?: unknown }
    if (typeof market !== 'string' || typeof requiredMajor !== 'number' || !Number.isInteger(requiredMajor) || requiredMajor < 0) {
      throw new SyncTransportError('response', undefined)
    }
    if (isMarket(market)) floors[market] = requiredMajor
  }
  return floors
}
