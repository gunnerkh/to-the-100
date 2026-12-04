/**
 * What the sign-out warning counts (architecture 5.3.3, "Decided 4 Dec 2026", item 2).
 *
 * - `pending`: changes waiting to upload. A sync pass ("Try again") can still send them.
 * - `stuck`: changes that will not upload on their own: parked outbox entries (refused too often, 5.3.2 decision 5)
 *   plus live rows of local tables that do not sync yet. Only a new app version can clear them.
 *
 * Product events (`events`) are never counted: they are not the user's data.
 */
export type UnsyncedChanges = { pending: number; stuck: number }

/** Outbox entries that have not reached the server, product events left out, split by parked. */
export type OutboxUnsyncedCounts = { waiting: number; parked: number }

/** An outbox that can count its unsynced entries (the encrypted one in platform-storage, or the memory outbox). */
export type UnsyncedCountSource = {
  unsyncedCounts: () => Promise<OutboxUnsyncedCounts>
}

/** The one database call needed to count live rows; the platform-storage `SqlDatabase` fits. */
export type LiveRowCounter = {
  getFirst: <Row>(sql: string) => Promise<Row | null>
}

export type LocalOnlyRecords = {
  db: LiveRowCounter
  /** Local tables whose live rows (`deleted = 0`) never reach the server (the app's `localOnlyRecordTables`). */
  tables: readonly string[]
}

const tableNamePattern = /^[a-z_][a-z0-9_]*$/

const countLiveRows = async ({ db, tables }: LocalOnlyRecords): Promise<number> => {
  let live = 0
  for (const table of tables) {
    // Table names come from code, never from the user; the check keeps a typo from becoming SQL.
    if (!tableNamePattern.test(table)) throw new RangeError(`Not a local table name: ${JSON.stringify(table)}.`)
    live += (await db.getFirst<{ live: number }>(`SELECT count(*) AS live FROM "${table}" WHERE deleted = 0`))?.live ?? 0
  }
  return live
}

/**
 * Counts the changes on this phone that have not reached the account, for the sign-out and account-mismatch
 * warnings. Meals (`food_days`) sync, so they are outbox entries like any other answer. Without `localOnly`
 * (no local-only tables today) `stuck` is the parked entries only.
 */
export const countUnsyncedChanges = async (
  outbox: UnsyncedCountSource,
  localOnly?: LocalOnlyRecords,
): Promise<UnsyncedChanges> => {
  const { waiting, parked } = await outbox.unsyncedCounts()
  const localOnlyRows = localOnly === undefined ? 0 : await countLiveRows(localOnly)
  return { pending: waiting, stuck: parked + localOnlyRows }
}
