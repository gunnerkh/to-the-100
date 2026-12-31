import type { SqlDatabase } from './types'

// Apart from healthWeightRepository.ts, so healthErase.ts can use the mark without an import cycle.

/** `sync_state` key: the day and number this phone last copied from its health app. Never synced, never exported. */
export const healthWeightSavedHereKey = 'healthWeight.savedHere'

/**
 * The same for the one other copy that is still needed, to notice a delete in the health app: a weight whose day hasn't come
 * yet (the clock was ahead, or a long flight to an earlier time zone), else the one before the latest (RF-277). Never a third.
 */
export const healthWeightSavedSecondKey = 'healthWeight.savedSecond'

/**
 * Removes a mark once its day has no live row with a number: also when another phone deleted or replaced the weight. This
 * phone must not keep a deleted number (Dr. Fatima, 27 Dec 2026, section 5, condition 5).
 */
export const dropOrphanedSavedHere = (transaction: SqlDatabase) =>
  transaction.run(
    `DELETE FROM sync_state WHERE key IN (?, ?) AND NOT EXISTS (
       SELECT 1 FROM health_daily WHERE deleted = 0 AND weight_kg IS NOT NULL
         AND day = CASE WHEN json_valid(value) THEN json_extract(value, '$.day') END)`,
    [healthWeightSavedHereKey, healthWeightSavedSecondKey],
  )
