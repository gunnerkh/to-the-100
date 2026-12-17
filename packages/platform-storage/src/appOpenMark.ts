import type { SqlDatabase } from './types'

// The last day the app was opened (RF-53): Home's "Welcome back" counts from the later of this day and the last
// check-in, so a daily opener who skips check-ins is not welcomed back. The check-in day only ("YYYY-MM-DD", the 04:00
// boundary of core-scoring's `checkInDayFor`), no time of day. It lives in `sync_state` (a sync internal: never queued,
// never sent, never in the export or `phone.tables`) and its class is `setting` in `syncStateMarkClasses` (healthErase.ts):
// it is not health data, so "Delete my health information" keeps it; every wipe deletes it with the database.

/** `sync_state` key: the check-in day of the last app open. */
export const lastAppOpenDayKey = 'home.lastOpenDay'

/** The last app-open check-in day, or null before the first open. */
export const readLastAppOpenDay = async (db: SqlDatabase): Promise<string | null> =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [lastAppOpenDayKey]))?.value ?? null

/** Stores this open's check-in day, replacing the earlier one. */
export const storeLastAppOpenDay = async (db: SqlDatabase, checkInDay: string): Promise<void> => {
  await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    lastAppOpenDayKey,
    checkInDay,
  ])
}
