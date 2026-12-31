import { syncedUserIdKey } from './accountBinding'
import type { SqlDatabase } from './types'

/**
 * `sync_state` key: the account whose first full pull this database finished (RF-113 2). The app's sync writes it, once per
 * account (appSync.ts, `finishFullPass`). Not `fullPull.<table>`: that is there only while a repeated full pull runs.
 */
export const firstFullPullKey = 'firstFullPullFor'

/**
 * Whether the owner's first full pull is done. Until then a pulled row is what the account already had, not something new.
 * False without an owner: nothing is pulled then. Read in the transaction that stores the rows.
 */
export const isFirstFullPullDone = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS done FROM sync_state AS pulled JOIN sync_state AS owner ON owner.value = pulled.value WHERE pulled.key = ? AND owner.key = ?', [
    firstFullPullKey,
    syncedUserIdKey,
  ])) !== null
