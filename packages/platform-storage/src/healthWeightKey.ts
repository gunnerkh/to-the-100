import type { SqlDatabase } from './types'

// Apart from healthWeightRepository.ts, so healthErase.ts can use the mark without an import cycle.

/** `sync_state` key: the day and number this phone last copied from its health app. Never synced, never exported. */
export const healthWeightSavedHereKey = 'healthWeight.savedHere'

/**
 * The same for the other weight that stays next to the latest copy: one whose day hasn't come yet (the clock was ahead, or a long
 * flight to an earlier time zone; RF-277), or the real one next to a weight with a wrong date (RF-286).
 */
export const healthWeightSavedAheadKey = 'healthWeight.savedAhead'

/**
 * Removes a mark once its day has no live row with a number: also when another phone deleted or replaced the weight. This
 * phone must not keep a deleted number (Dr. Fatima, 27 Dec 2026, section 5, condition 5).
 */
export const dropOrphanedSavedHere = (transaction: SqlDatabase) =>
  transaction.run(
    `DELETE FROM sync_state WHERE key IN (?, ?) AND NOT EXISTS (
       SELECT 1 FROM health_daily WHERE deleted = 0 AND weight_kg IS NOT NULL
         AND day = CASE WHEN json_valid(value) THEN json_extract(value, '$.day') END)`,
    [healthWeightSavedHereKey, healthWeightSavedAheadKey],
  )
