import type { SyncRecord } from '@tothe100/platform-sync'

/**
 * What a platform-storage repository provides so sync can keep its table (architecture 5.3). The check-in,
 * food-day and weekly review repositories (weekly answers, periodic answers, focus) implement it.
 *
 * Records are in the wire shape: camelCase fields of the backend table's own columns (platform-sync maps them to
 * snake_case), plus `id`, `updatedAt`, `deleted` and `deviceId`. Local-only columns never appear in them.
 *
 * Besides these five functions, every user-facing write in the repository must queue the record in the same
 * transaction with platform-storage's `enqueueSyncChange(db, table, record, operation)`: `insert` for a record
 * made on this phone and never pushed, `update` for any change of one the server has, and deletes as a tombstone
 * (`deleted = true`, an update). Never hard-delete a synced record from a screen.
 */
export type TableSyncRepository<TRecord extends SyncRecord> = {
  /** The records with these ids, tombstones included, in the wire shape. Unknown ids are left out. */
  getSyncRecords: (ids: readonly string[]) => Promise<ReadonlyMap<string, TRecord>>
  /**
   * Writes records as given (platform-sync already merged them) and queues nothing. Keeps local-only columns of
   * an existing record. A live record whose natural key (day, week) already has another live local record: skip
   * it if that one has unpushed changes (the next push adopts it on the server), otherwise tombstone the local one.
   */
  putSyncRecords: (records: readonly TRecord[]) => Promise<void>
  /** Tombstones these ids without queueing (the server no longer has them). */
  markDeleted: (ids: readonly string[]) => Promise<void>
  /**
   * Hard-deletes records the server never had under these ids (a rekeyed insert: the server adopted the change
   * into its own record for the same key, which arrives with the next pull). Carry local-only columns over to it, or
   * with `mergeInto` (that record is already on the phone) fill its empty local-only columns, never replacing one (RF-114).
   */
  removeRecords: (ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  /** Every id in the table, tombstones included (the full-pull sweep). */
  listIds: () => Promise<readonly string[]>
}
