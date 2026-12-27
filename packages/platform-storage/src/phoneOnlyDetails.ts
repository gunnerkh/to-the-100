import type { SqlDatabase } from './types'

// What only this phone has, for the sign-out screen: signing out deletes it for good (Dr. Fatima, RF-210 ruling 4.1).
// A row the person deleted has no such values left (tombstone triggers).

/**
 * Whether a sleep time confirmed on this phone isn't in the account yet (RF-210 part S): it waits to be sent, was
 * confirmed before sleep times synced, or stays here because health information is off.
 */
export const hasUnsentSleepTimes = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM checkins WHERE deleted = 0 AND sleep_sync <> 0 AND (sleep_start IS NOT NULL OR sleep_end IS NOT NULL) LIMIT 1')) !== null

/**
 * Check-ins with sleep times from before they synced that wait for the account's copy and aren't queued for another reason:
 * the outbox count doesn't know them, and the next pass sends them.
 */
export const countSleepTimesToCompare = async (db: SqlDatabase): Promise<number> =>
  (
    await db.getFirst<{ n: number }>(
      `SELECT count(*) AS n FROM checkins WHERE deleted = 0 AND sleep_sync = 2
         AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.table_name = 'checkins' AND o.record_id = checkins.id)`,
    )
  )?.n ?? 0

/** Whether a food or drink log was saved on this phone: its grams of alcohol and the number of logs a day never sync. */
export const hasFoodLogDetails = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM food_days WHERE deleted = 0 AND log_count > 0 LIMIT 1')) !== null
