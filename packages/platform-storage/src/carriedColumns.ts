import type { SqlDatabase } from './types'

/**
 * Columns waiting for the server's copy of a day (sync_state `carry.<table>.<day>`). A rekeyed insert's row
 * is removed (`removeRecords`, checkins and food_days) and its sleep times, logged number of drinks, alcohol grams or meal-log count are held
 * here until the server's row for that day is written (`takeCarried`). They are health values: the health erase
 * deletes them for every health table, and a completed full re-pull deletes the table's leftovers (RF-114).
 */
export const carryKey = (table: string, day: string): string => `carry.${table}.${day}`

const carryKeyPrefix = (table: string) => `carry.${table}.`

/** Deletes every carried value of these tables. `substr` rather than LIKE: `_` in a table name is a LIKE wildcard. */
export const deleteCarried = async (db: SqlDatabase, tables: readonly string[]): Promise<void> => {
  if (tables.length === 0) return
  const prefixes = tables.map(carryKeyPrefix)
  await db.run(
    `DELETE FROM sync_state WHERE ${prefixes.map(() => 'substr(key, 1, ?) = ?').join(' OR ')}`,
    prefixes.flatMap((prefix) => [prefix.length, prefix]),
  )
}
