import type { SqlDatabase } from './types'

// Columns that stay on this phone (never synced), for the sign-out screen: signing out deletes them for good
// (Dr. Fatima, RF-210 ruling 4.1). A row the person deleted has no such values left (tombstone triggers).

/** Whether a sleep time was confirmed in a check-in on this phone. Until sleep times sync (RF-210, part S). */
export const hasConfirmedSleepTimes = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM checkins WHERE deleted = 0 AND (sleep_start IS NOT NULL OR sleep_end IS NOT NULL) LIMIT 1')) !== null

/** Whether a food or drink log was saved on this phone: its grams of alcohol and the number of logs a day never sync. */
export const hasFoodLogDetails = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM food_days WHERE deleted = 0 AND log_count > 0 LIMIT 1')) !== null
