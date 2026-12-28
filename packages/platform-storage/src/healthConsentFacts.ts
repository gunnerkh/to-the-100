import { countsAsGrant, healthConsentPurpose, latestDecisionFirst } from './consents'
import type { SqlDatabase } from './types'
import { isConsentMarketSetting, type ConsentMarketSetting } from './userSettingsRepository'

/**
 * What decides whether the health-data consent counts (architecture 13.4): the latest decision, the saved market and the
 * last floors fetched from the server. The rule itself is platform-sync's `healthConsentStatusFor`.
 */
export type HealthConsentFacts = {
  latest: { granted: boolean; version: string } | null
  market: ConsentMarketSetting | null
  fetchedFloors: ConsentFloors
}

export type ConsentFloors = Readonly<Partial<Record<ConsentMarketSetting, number>>>

/** `sync_state` keys of the last fetched floors, one per market. Not about the person; kept by a health erase. */
export const consentFloorKeyPrefix = 'consentFloor.health.'

type FactsRow = { version: string | null; granted: 0 | 1 | null; market: string | null; floors: string }

const parseFloors = (json: string): ConsentFloors =>
  Object.fromEntries(
    Object.entries(JSON.parse(json) as Record<string, unknown>)
      .map(([market, floor]) => [market, Number(floor)] as const)
      .filter(([market, floor]) => isConsentMarketSetting(market) && Number.isInteger(floor)),
  )

/** One statement, so a decision and a market saved together are never read apart. */
export const readHealthConsentFacts = async (db: SqlDatabase): Promise<HealthConsentFacts> => {
  const row = await db.getFirst<FactsRow>(
    `SELECT latest.version, latest.granted,
       (SELECT consent_market FROM user_settings WHERE deleted = 0) AS market,
       (SELECT json_group_object(substr(key, ?), value) FROM sync_state WHERE substr(key, 1, ?) = ?) AS floors
     FROM (SELECT 1) LEFT JOIN (
       SELECT version, ${countsAsGrant} AS granted FROM consents WHERE purpose = ? AND deleted = 0 ORDER BY ${latestDecisionFirst} LIMIT 1
     ) AS latest`,
    [consentFloorKeyPrefix.length + 1, consentFloorKeyPrefix.length, consentFloorKeyPrefix, healthConsentPurpose],
  )
  return {
    latest: row?.version == null ? null : { version: row.version, granted: row.granted === 1 },
    market: isConsentMarketSetting(row?.market) ? row.market : null,
    fetchedFloors: parseFloors(row?.floors ?? '{}'),
  }
}

/** Keeps the fetched floors. A market the server left out keeps its last one. Returns whether anything changed. */
export const storeConsentFloors = async (db: SqlDatabase, floors: ConsentFloors): Promise<boolean> => {
  let hasChanged = false
  await db.transaction(async (transaction) => {
    const { fetchedFloors } = await readHealthConsentFacts(transaction)
    for (const [market, floor] of Object.entries(floors)) {
      if (!isConsentMarketSetting(market) || fetchedFloors[market] === floor) continue
      hasChanged = true
      await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
        `${consentFloorKeyPrefix}${market}`,
        String(floor),
      ])
    }
  })
  return hasChanged
}
