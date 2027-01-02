import type { SqlDatabase, SyncOutboxEntry, SyncOutboxKey, SyncOperation, SyncPayload } from './types'

type OutboxRow = {
  table_name: string
  record_id: string
  operation: SyncOperation
  record: string
  sequence: number
  rejections: number
  parked: 0 | 1
  original_stamp: string | null
  changes_after: string | null
}

export type SyncOutboxRepository = {
  enqueue: (table: string, record: SyncPayload, operation: SyncOperation, serverStamp?: string) => Promise<void>
  peek: (limit: number) => Promise<SyncOutboxEntry[]>
  acknowledge: (entries: readonly (SyncOutboxKey & { sequence: number; operation: SyncOperation; stored?: { updatedAt: string } })[]) => Promise<void>
  discard: (keys: readonly SyncOutboxKey[]) => Promise<void>
  recordRejection: (versions: readonly (SyncOutboxKey & { sequence: number })[]) => Promise<SyncOutboxEntry[]>
  park: (keys: readonly SyncOutboxKey[]) => Promise<void>
  unparkAll: () => Promise<void>
  pendingIds: (table: string, operation?: SyncOperation) => Promise<Set<string>>
  size: () => Promise<number>
  /**
   * Changes that have not reached the server, parked ones included (unlike `size`), product events left out: the
   * count the sign-out warning shows (architecture 5.3.3).
   */
  unsyncedCount: () => Promise<number>
  /**
   * The same changes split for the sign-out warning (architecture 5.3.3, decided 4 Dec 2026): `waiting` will still be
   * pushed, `parked` will not until an app update. Product events left out. Input to platform-sync
   * `countUnsyncedChanges`.
   */
  unsyncedCounts: () => Promise<{ waiting: number; parked: number }>
}

const sequenceKey = 'outbox.sequence'

const toEntry = (row: OutboxRow): SyncOutboxEntry => ({
  table: row.table_name,
  id: row.record_id,
  record: JSON.parse(row.record) as SyncPayload,
  operation: row.operation,
  sequence: row.sequence,
  rejections: row.rejections,
  parked: row.parked === 1,
  originalStamp: row.original_stamp,
})

const nextSequence = async (db: SqlDatabase): Promise<number> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [sequenceKey])
  const next = Number(row?.value ?? '0') + 1
  await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    sequenceKey,
    String(next),
  ])
  return next
}

/**
 * Queues the latest state of a record inside the caller's transaction, so a check-in write and its
 * outbox entry commit together. A waiting `insert` stays an `insert`; a new edit starts its
 * rejection count again and unparks the entry. `originalStamp` is only for a row sent again after a restore of the server
 * (serverRestore.ts) and for the one-time setup copies (`setupCopyStamp`); without it an edit empties the stored one, so the edit counts as new.
 * `serverStamp`: the server's time of the row this change was made on. Kept while it waits, for a restore of the server.
 */
export const enqueueSyncChange = async (
  db: SqlDatabase,
  table: string,
  // The whole record, or for a table that allows it (check-in sleep times, RF-227) only the fields to change.
  record: { id: string } & Partial<SyncPayload>,
  operation: SyncOperation,
  originalStamp: string | null = null,
  serverStamp: string | null = null,
): Promise<void> => {
  const sequence = await nextSequence(db)
  await db.run(
    `INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence, rejections, parked, original_stamp, server_stamp)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)
     ON CONFLICT (table_name, record_id) DO UPDATE SET
       operation = CASE WHEN sync_outbox.operation = 'insert' THEN 'insert' ELSE excluded.operation END,
       record = excluded.record, sequence = excluded.sequence, rejections = 0, parked = 0,
       original_stamp = excluded.original_stamp, server_stamp = coalesce(excluded.server_stamp, sync_outbox.server_stamp), changes_after = NULL`,
    [table, record.id, operation, JSON.stringify(record), sequence, originalStamp, serverStamp],
  )
}

/** Puts a waiting change behind all others, in the caller's transaction, and changes nothing else of it. */
export const moveToEndOfQueue = async (db: SqlDatabase, { table, id }: SyncOutboxKey): Promise<void> =>
  db.run('UPDATE sync_outbox SET sequence = ? WHERE table_name = ? AND record_id = ?', [await nextSequence(db), table, id])

const getEntry = (db: SqlDatabase, { table, id }: SyncOutboxKey) =>
  db.getFirst<OutboxRow>('SELECT * FROM sync_outbox WHERE table_name = ? AND record_id = ?', [table, id])

/**
 * The persistent outbox in the encrypted database: the platform-sync `Outbox` contract (same rules
 * as its `createMemoryOutbox`), with every multi-step change in one transaction.
 */
export const createSyncOutboxRepository = (db: SqlDatabase): SyncOutboxRepository => ({
  enqueue: (table, record, operation, serverStamp) =>
    db.transaction((transaction) => enqueueSyncChange(transaction, table, record, operation, null, serverStamp)),

  peek: async (limit) => {
    if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`Outbox peek limit must be a positive integer, got ${limit}`)
    const rows = await db.getAll<OutboxRow>('SELECT * FROM sync_outbox WHERE parked = 0 ORDER BY sequence LIMIT ?', [limit])
    return rows.map(toEntry)
  },

  acknowledge: (entries) =>
    db.transaction(async (transaction) => {
      for (const pushed of entries) {
        // The whole row went first, after a restore of the server. Now its changes go, as a new edit (checkInRepository.ts).
        const entry = await getEntry(transaction, pushed)
        if (entry?.sequence === pushed.sequence && entry.changes_after !== null) {
          await transaction.run(
            `UPDATE sync_outbox SET record = changes_after, changes_after = NULL, original_stamp = NULL, operation = 'update', sequence = ?
             WHERE table_name = ? AND record_id = ?`,
            [await nextSequence(transaction), pushed.table, pushed.id],
          )
        }
        await transaction.run('DELETE FROM sync_outbox WHERE table_name = ? AND record_id = ? AND sequence = ?', [
          pushed.table,
          pushed.id,
          pushed.sequence,
        ])
        // Edited while its insert was in flight: the server has the record now. A row sent again after a restore stays an
        // insert: the server refuses an original stamp on an update (architecture 5.3.12).
        if (pushed.operation === 'insert') {
          await transaction.run(
            "UPDATE sync_outbox SET operation = 'update' WHERE table_name = ? AND record_id = ? AND original_stamp IS NULL",
            [pushed.table, pushed.id],
          )
        }
        if (pushed.stored) {
          await transaction.run('UPDATE sync_outbox SET server_stamp = ? WHERE table_name = ? AND record_id = ?', [pushed.stored.updatedAt, pushed.table, pushed.id])
        }
      }
    }),

  discard: (keys) =>
    db.transaction(async (transaction) => {
      for (const { table, id } of keys) {
        await transaction.run('DELETE FROM sync_outbox WHERE table_name = ? AND record_id = ?', [table, id])
      }
    }),

  recordRejection: async (versions) => {
    const counted: SyncOutboxEntry[] = []
    await db.transaction(async (transaction) => {
      for (const version of versions) {
        await transaction.run(
          'UPDATE sync_outbox SET rejections = rejections + 1 WHERE table_name = ? AND record_id = ? AND sequence = ?',
          [version.table, version.id, version.sequence],
        )
        const row = await getEntry(transaction, version)
        if (row?.sequence === version.sequence) counted.push(toEntry(row))
      }
    })
    return counted
  },

  park: (keys) =>
    db.transaction(async (transaction) => {
      for (const { table, id } of keys) {
        await transaction.run('UPDATE sync_outbox SET parked = 1 WHERE table_name = ? AND record_id = ?', [table, id])
      }
    }),

  unparkAll: () => db.run('UPDATE sync_outbox SET parked = 0, rejections = 0 WHERE parked = 1'),

  pendingIds: async (table, operation) => {
    const rows =
      operation === undefined
        ? await db.getAll<{ record_id: string }>('SELECT record_id FROM sync_outbox WHERE table_name = ?', [table])
        : await db.getAll<{ record_id: string }>('SELECT record_id FROM sync_outbox WHERE table_name = ? AND operation = ?', [
            table,
            operation,
          ])
    return new Set(rows.map((row) => row.record_id))
  },

  size: async () => (await db.getFirst<{ waiting: number }>('SELECT count(*) AS waiting FROM sync_outbox WHERE parked = 0'))?.waiting ?? 0,

  unsyncedCount: async () =>
    (await db.getFirst<{ unsynced: number }>("SELECT count(*) AS unsynced FROM sync_outbox WHERE table_name <> 'events'"))?.unsynced ?? 0,

  unsyncedCounts: async () => {
    const counts = await db.getFirst<{ waiting: number | null; parked: number | null }>(
      "SELECT sum(CASE WHEN parked = 0 THEN 1 ELSE 0 END) AS waiting, sum(CASE WHEN parked = 1 THEN 1 ELSE 0 END) AS parked FROM sync_outbox WHERE table_name <> 'events'",
    )
    return { waiting: counts?.waiting ?? 0, parked: counts?.parked ?? 0 }
  },
})
