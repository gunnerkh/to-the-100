import { healthEraseStateKeys } from './healthErase'
import type { SqlDatabase } from './types'

// The account this database belongs to (architecture 5.3.3), and how that account signed in (other-screens 3, the
// account-mismatch method hint; Dr. Fatima's sign-off of 4 Dec 2026, condition 1). Both live in `sync_state`, on this
// phone only: never queued, never sent, never in the export (sync_state is a sync internal), never logged. Every wipe
// (sign-out, mismatch delete, account delete) deletes the database and both keys with it. "Delete my health
// information" keeps them: the phone stays bound to the account.

/** The bound owner's user id. */
export const syncedUserIdKey = 'syncedUserId'

/** How the bound owner signed in: `apple`, `google` or `email`. Never an email address, relay address or name. */
export const syncedProviderKey = 'syncedProvider'

/**
 * `1` once a session of another account was seen on this phone (RF-126, architecture 5.3.3 "the account gate"). Never a
 * user id. While it is set, a phone where nobody is signed in stays closed until the owner signs in again.
 */
export const otherAccountSeenKey = 'otherAccountSeen'

export const signInMethods = ['apple', 'google', 'email'] as const

export type SyncedSignInMethod = (typeof signInMethods)[number]

/**
 * `adopted`: this database had no owner and now belongs to the user. `bound`: it already belongs to the user.
 * `otherAccount`: it belongs to someone else; only `otherAccountSeen` is set (the mismatch screen takes over).
 */
export type AccountBindingResult = 'bound' | 'adopted' | 'otherAccount'

const isSignInMethod = (value: unknown): value is SyncedSignInMethod => signInMethods.some((method) => method === value)

const read = async (db: SqlDatabase, key: string) =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null

const write = (db: SqlDatabase, key: string, value: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])

export const readOtherAccountSeen = async (db: SqlDatabase): Promise<boolean> => (await read(db, otherAccountSeenKey)) !== null

/** Written once, so a pass that is refused again and again does not write again. */
export const markOtherAccountSeen = async (db: SqlDatabase): Promise<void> => {
  if (!(await readOtherAccountSeen(db))) await write(db, otherAccountSeenKey, '1')
}

const clearOtherAccountSeen = async (db: SqlDatabase): Promise<void> => {
  if (await readOtherAccountSeen(db)) await db.run('DELETE FROM sync_state WHERE key = ?', [otherAccountSeenKey])
}

/**
 * Binds the database to the signed-in user (architecture 5.3.3): never re-binds, never resets cursors. On adoption it
 * also keeps the sign-in method (platform-auth's `AuthSnapshot.signInMethod`), in the same transaction, so a database
 * never has an owner with another owner's method. Only `apple`, `google` or `email` is stored; anything else (null,
 * an unknown provider) stores nothing, and the mismatch screen then shows no hint. The method is written only at
 * adoption (Dr. Fatima, condition 1): a phone bound before this shipped keeps no method until its next wipe.
 * `otherAccount` sets `otherAccountSeen`; the owner's own sign-in removes it (RF-126).
 * Adoption also marks the health data here as entered before the account (RF-134): the account's earlier health erase is
 * then taken over (`takeOverErase`), not followed. A database that already had an owner never gets the mark.
 */
export const bindAccount = async (db: SqlDatabase, userId: string, signInMethod: unknown): Promise<AccountBindingResult> => {
  const result = await bindOwner(db, userId, signInMethod)
  if (result === 'otherAccount') await markOtherAccountSeen(db)
  else await clearOtherAccountSeen(db)
  return result
}

const bindOwner = async (db: SqlDatabase, userId: string, signInMethod: unknown): Promise<AccountBindingResult> => {
  const owner = await read(db, syncedUserIdKey)
  if (owner === userId) return 'bound'
  if (owner !== null) return 'otherAccount'
  let result: AccountBindingResult = 'adopted'
  await db.transaction(async (transaction) => {
    // Checked again inside the transaction: two callers at start-up must not both adopt.
    const current = await read(transaction, syncedUserIdKey)
    if (current !== null) {
      result = current === userId ? 'bound' : 'otherAccount'
      return
    }
    await write(transaction, syncedUserIdKey, userId)
    await write(transaction, healthEraseStateKeys.takeOverPending, '1')
    if (isSignInMethod(signInMethod)) await write(transaction, syncedProviderKey, signInMethod)
    else await transaction.run('DELETE FROM sync_state WHERE key = ?', [syncedProviderKey])
  })
  return result
}

/** The database's bound owner, or null. */
export const readSyncedUserId = (db: SqlDatabase): Promise<string | null> => read(db, syncedUserIdKey)

/** The stored sign-in method, or null when it is missing (phones bound before it was kept) or not one of the three. */
export const readSyncedProvider = async (db: SqlDatabase): Promise<SyncedSignInMethod | null> => {
  const stored = await read(db, syncedProviderKey)
  return isSignInMethod(stored) ? stored : null
}
