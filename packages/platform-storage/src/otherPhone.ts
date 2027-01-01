import { otherPhoneSeenKey } from './otherPhoneKey'
import type { SqlDatabase } from './types'

// Another phone uses this account (RF-267, Dr. Fatima, 31 Dec 2026): something from the server had another phone's name on
// it. A yes only, no name and no time. It lives in `sync_state`: never queued, never sent, not in the export. It stays until
// the database goes with a wipe; "Delete my health information" keeps it (healthErase.ts). A reinstalled app counts as
// another phone.

export { otherPhoneSeenKey }

export const readOtherPhoneSeen = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS seen FROM sync_state WHERE key = ?', [otherPhoneSeenKey])) !== null

/** Marks every live food day as logged on another phone, for when what this phone knows of them may have a gap. */
export const markLiveFoodDays = (db: SqlDatabase) => db.run('UPDATE food_days SET logged_on_other_phone = 1 WHERE deleted = 0')

/**
 * Remembers it. The first time it also marks every live food day as logged on another phone: until now nobody watched, and a
 * day both phones logged can carry this phone's name. True only that first time.
 */
export const markOtherPhoneSeen = async (db: SqlDatabase): Promise<boolean> => {
  if (await readOtherPhoneSeen(db)) return false
  let isFirst = false
  await db.transaction(async (transaction) => {
    // Checked again inside: two passes can run at the same time.
    if (await readOtherPhoneSeen(transaction)) return
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [otherPhoneSeenKey, '1'])
    await markLiveFoodDays(transaction)
    isFirst = true
  })
  return isFirst
}

/**
 * Whether a row already here has another phone's name on it, in any table that keeps one: for a phone that downloaded its
 * rows before it watched for this.
 */
export const hasRowFromOtherPhone = async (db: SqlDatabase, deviceId: string): Promise<boolean> => {
  const tables = await db.getAll<{ name: string }>(
    `SELECT tables.name AS name FROM sqlite_master AS tables JOIN pragma_table_info(tables.name) AS columns ON columns.name = 'device_id'
     WHERE tables.type = 'table'`,
  )
  for (const { name } of tables) {
    // `<>` leaves out rows without a name.
    if (await db.getFirst(`SELECT 1 AS found FROM "${name}" WHERE device_id <> ? LIMIT 1`, [deviceId])) return true
  }
  return false
}
