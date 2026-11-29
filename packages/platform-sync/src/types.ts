import type { syncTables } from './consts/syncTables'

export type SyncTable = (typeof syncTables)[number]

/**
 * The fields every synced record carries (architecture 5.3). `user_id` is not here: the server
 * sets and checks it from the signed-in user (row-level security), so the phone never sends it.
 */
export type SyncMetadata = {
  /** UUID, created on the device. */
  id: string
  /**
   * ISO 8601 instant with an explicit offset (`Z` or `+00:00`), set by the **server** on every
   * write (`private.set_updated_at`). Until a local change is pushed it holds a provisional device
   * time, but such a record is pending and the merge never compares it, so a phone with a wrong
   * clock cannot win or lose a conflict because of its clock.
   */
  updatedAt: string
  /** Tombstone. A deleted record keeps syncing so other devices learn about the delete. */
  deleted: boolean
  /** The device that made the last write; `null` for rows written before device ids existed. */
  deviceId: string | null
}

export type SyncRecord<TFields extends object = object> = SyncMetadata & TFields

export type MergeDecision = 'keepLocal' | 'takeRemote'

export type MergeResult<TFields extends object = object> = {
  decision: MergeDecision
  record: SyncRecord<TFields>
}

export type OutboxKey = {
  table: SyncTable
  id: string
}

export type OutboxEntry<TFields extends object = object> = OutboxKey & {
  /** The full record as it should be on the server: daily totals and answers only, never raw samples. */
  record: SyncRecord<TFields>
  /** Increases on every enqueue; lets `acknowledge` tell a pushed entry from a newer edit. */
  sequence: number
  attempts: number
}

export type OutboxAcknowledgement = OutboxKey & Pick<OutboxEntry, 'sequence'>

/**
 * Local changes waiting to be pushed. One entry per record: enqueueing a record that is already
 * waiting replaces it, because only the latest state needs to reach the server. The app will keep
 * it in the encrypted database (platform-storage); `createMemoryOutbox` is the reference
 * implementation of this contract.
 */
export type Outbox = {
  enqueue: <TFields extends object>(table: SyncTable, record: SyncRecord<TFields>) => Promise<void>
  /** Oldest first, at most `limit` entries. Does not remove them. */
  peek: (limit: number) => Promise<readonly OutboxEntry[]>
  /**
   * Removes pushed entries. An entry is removed only if its sequence still matches, so an edit
   * made while the push was in flight stays queued.
   */
  acknowledge: (entries: readonly OutboxAcknowledgement[]) => Promise<void>
  /** Counts a failed push attempt; the entries stay queued. */
  recordFailure: (keys: readonly OutboxKey[]) => Promise<void>
  /** Ids in `table` with an unpushed local change; input to `mergePulledRecords`. */
  pendingIds: (table: SyncTable) => Promise<ReadonlySet<string>>
  size: () => Promise<number>
}

export type SyncErrorCode = 'idMismatch' | 'invalidTimestamp' | 'invalidLimit'
