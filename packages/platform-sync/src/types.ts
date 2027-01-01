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

/** Result of merging a pulled page or a push response into the local copies of one table. */
export type MergeOutcome<TFields extends object = object> = {
  /** Records to write locally, one per id. */
  writes: readonly SyncRecord<TFields>[]
  /** Ids with an unpushed local change that lost to a tombstone (delete wins); drop them from the outbox. */
  discardPendingIds: readonly string[]
}

/**
 * `insert` for a record created on this device and never pushed; `update` for any change to a
 * record the server already has. The server never creates a row from an update (architecture 5.3.1).
 */
export type SyncOperation = 'insert' | 'update'

export type OutboxKey = {
  table: SyncTable
  id: string
}

export type OutboxEntry<TFields extends object = object> = OutboxKey & {
  /** The full record as it should be on the server: daily totals and answers only, never raw samples. */
  record: SyncRecord<TFields>
  operation: SyncOperation
  /** Increases on every enqueue; lets `acknowledge` tell a pushed entry from a newer edit. */
  sequence: number
  /**
   * Times the server refused this version of the record (an answer, not a network failure).
   * A new edit starts again at 0.
   */
  rejections: number
  /**
   * Given up after too many rejections (architecture 5.3.2, decision 5): kept, so the user's value
   * stays on the phone, but skipped by `peek` and `size` until `unparkAll`.
   */
  parked: boolean
  /**
   * The server's `updatedAt` of this row from before a restore of the server, when the phone sends the row again
   * (architecture 5.3.12). Null for a change, also for a new edit of such a row.
   */
  originalStamp: string | null
}

export type OutboxAcknowledgement = OutboxKey & Pick<OutboxEntry, 'sequence' | 'operation'> & { stored?: SyncRecord }

export type OutboxVersion = OutboxKey & Pick<OutboxEntry, 'sequence'>

/**
 * Local changes waiting to be pushed. One entry per record: enqueueing a record that is already
 * waiting replaces it, because only the latest state needs to reach the server. The app will keep
 * it in the encrypted database (platform-storage); `createMemoryOutbox` is the reference
 * implementation of this contract.
 */
export type Outbox = {
  /**
   * Queues the latest state of a record. A waiting `insert` stays an `insert` when the record is
   * edited again before it is pushed. `serverStamp`: the server's time of the row the change is made on.
   */
  enqueue: <TFields extends object>(
    table: SyncTable,
    record: SyncRecord<TFields>,
    operation: SyncOperation,
    serverStamp?: string,
  ) => Promise<void>
  /** Oldest first, at most `limit` entries, parked ones left out. Does not remove them. */
  peek: (limit: number) => Promise<readonly OutboxEntry[]>
  /**
   * Removes pushed entries. An entry is removed only if its sequence still matches, so an edit
   * made while the push was in flight stays queued; if the pushed entry was an `insert`, the
   * waiting edit becomes an `update`, because the server now has the record. A waiting row with an original stamp stays
   * an `insert`: the server refuses the stamp on an `update`. Changes that waited behind such a row
   * come after it, as an entry of their own.
   */
  acknowledge: (entries: readonly OutboxAcknowledgement[]) => Promise<void>
  /**
   * Removes entries whatever their sequence: changes the server dropped (the record is gone) or
   * that lost to a tombstone. A later edit of a deleted record loses too (delete wins).
   */
  discard: (keys: readonly OutboxKey[]) => Promise<void>
  /**
   * Counts a server refusal of the given versions; the entries stay queued. An entry edited since
   * (other sequence) is not counted. Returns the counted entries with their new totals.
   */
  recordRejection: (versions: readonly OutboxVersion[]) => Promise<readonly OutboxEntry[]>
  /** Parks entries: kept, but no longer pushed. A new edit of the record unparks it. */
  park: (keys: readonly OutboxKey[]) => Promise<void>
  /** Unparks every entry and resets its count. The app calls it once after an app update. */
  unparkAll: () => Promise<void>
  /**
   * Ids in `table` with an unpushed local change, parked ones included; input to
   * `mergePulledRecords`. With `operation`, only entries of that operation.
   */
  pendingIds: (table: SyncTable, operation?: SyncOperation) => Promise<ReadonlySet<string>>
  /** Entries waiting to be pushed, parked ones left out. */
  size: () => Promise<number>
}

export type SyncErrorCode =
  | 'idMismatch'
  | 'invalidTimestamp'
  | 'invalidLimit'
  | 'invalidOption'
  | 'stalledCursor'
  | 'unexpectedCursorExpiry'

/** Opaque pull position from the server. `null` means "from the beginning". */
export type SyncCursor = string

export type PushChange = {
  operation: SyncOperation
  record: SyncRecord
  /** See `OutboxEntry`: the server compares it with its own version of the row, and the newer one wins. */
  originalStamp?: string | null
}

/**
 * The restores of the server from a backup, from its answer to a phone that doesn't know the latest one. `since`: what the
 * server stamped after it may be lost. `current` is null when the server doesn't know this phone's restore and has none.
 */
export type ServerRestore = {
  current: string | null
  restores: readonly { id: string; since: string }[]
}

/** Why the server refused one record (apps/backend sync_push). Never carries a database message. */
export type PushRejectionReason = 'conflict' | 'invalid' | 'forbidden'

export type PushResult = {
  /** Records as stored, with the server's `updatedAt`. An edit of a tombstone comes back as the tombstone. */
  accepted: readonly SyncRecord[]
  /** `id` is `null` when the server could not read one from the change. */
  rejected: readonly { id: string | null; reason: PushRejectionReason }[]
  /** Ids of updates that matched no record (deleted and purged): nothing was stored. */
  dropped: readonly string[]
  /**
   * Inserts the server applied to the caller's live record with the same natural key (the same
   * day filled in on two phones, architecture 5.3.2 decision 1). `record` is the stored row
   * under the server's id; the phone replaces its own `fromId` with it.
   */
  rekeyed: readonly PushRekey[]
}

export type PushRekey = {
  fromId: string
  record: SyncRecord
}

export type PullPage = {
  /** Oldest change first, tombstones included. */
  records: readonly SyncRecord[]
  /** Cursor after the last record; unchanged when the page is empty. */
  nextCursor: SyncCursor | null
  hasMore: boolean
  /**
   * The server left out rows younger than its settle window (RF-111): more changes exist that this pull did not return.
   * Missing (an older server or a test fake) means false.
   */
  heldBack?: boolean
  /**
   * The cursor is older than the server's tombstone purge can guarantee (29 days, architecture
   * 5.3.2 decision 4): no records, pull the table again from `null`.
   */
  cursorExpired: boolean
}

/**
 * A full re-pull of one table after an expired cursor, kept in the store until the last page is
 * merged, so a pass that fails half way resumes it instead of skipping the reconcile step.
 */
export type FullPullState = {
  /** Ids returned so far by the full pull. */
  seenIds: readonly string[]
}

/**
 * The network side of sync, one table per call. The Supabase implementation (RPCs `sync_push`
 * and `sync_pull`, camelCase to snake_case mapping) lives in the app. Throwing means the call
 * did not reach a result (offline, timeout, server error); the client retries it.
 */
export type SyncTransport = {
  /** At most 500 changes per call. */
  push: (table: SyncTable, changes: readonly PushChange[]) => Promise<PushResult>
  /** `limit` is 1 to 1000. */
  pull: (table: SyncTable, cursor: SyncCursor | null, limit: number) => Promise<PullPage>
}

/** A pushed change with the row the server has for it now. */
export type SentEntry = OutboxEntry & { stored: SyncRecord }

/** The device's copies of synced records and the pull cursors (encrypted database in the app). */
export type SyncStore = {
  /** Local copies of the given ids; missing ids are left out. */
  getRecords: (table: SyncTable, ids: readonly string[]) => Promise<ReadonlyMap<string, SyncRecord>>
  /**
   * Writes records as given, tombstones included. May return the ids it left out: only live records this phone can never
   * store (RF-230, architecture 5.3.2), because the position goes past them. Any other failure is thrown.
   */
  putRecords: (table: SyncTable, records: readonly SyncRecord[]) => Promise<readonly string[] | void>
  /**
   * Turns local records into tombstones (`deleted: true`), keeping their `updatedAt` and other
   * fields; missing ids are ignored. Used when the server no longer has a record (architecture
   * 5.3.2, decision 3). The tombstones are not pushed.
   */
  markDeleted: (table: SyncTable, ids: readonly string[]) => Promise<void>
  /**
   * Hard-deletes local records that never reached the server under their id (a rekeyed insert).
   * Not a tombstone: no other device knows these ids. Missing ids are ignored. Local-only columns
   * are held for the server's record of the same key. With `mergeInto` (the id of that record,
   * already on the phone) they fill its empty local-only columns instead, never replacing a value
   * it has; nothing is queued, as local-only columns never sync (RF-114).
   */
  removeRecords: (table: SyncTable, ids: readonly string[], options?: { mergeInto?: string }) => Promise<void>
  /**
   * The server took these pushed entries; `stored` is its row afterwards. Called before they leave the outbox, so a table
   * that sends a field only when it changed can leave it out of an edit made during the push (check-in sleep times,
   * RF-210 part S).
   */
  markSent?: (table: SyncTable, entries: readonly SentEntry[]) => Promise<void>
  getCursor: (table: SyncTable) => Promise<SyncCursor | null>
  /** `null` restarts the table from the beginning. */
  setCursor: (table: SyncTable, cursor: SyncCursor | null) => Promise<void>
  /**
   * Whether more pages follow the stored position. `true` before the position of such a page is stored, `false` after the
   * position of the last one. For a store that must know if the last time in it is complete.
   */
  setHasMorePages?: (table: SyncTable, hasMore: boolean) => Promise<void>
  /** All local ids of the table, tombstones included. */
  listIds: (table: SyncTable) => Promise<readonly string[]>
  getFullPull: (table: SyncTable) => Promise<FullPullState | null>
  /** `null` once the full pull is complete. */
  setFullPull: (table: SyncTable, state: FullPullState | null) => Promise<void>
}

export type RetryOptions = {
  /** Total tries per call, including the first. */
  maxAttempts: number
  baseDelayMs: number
  maxDelayMs: number
  /** Whether a thrown error is worth another try. Default: always. */
  isRetryable: (error: unknown) => boolean
  sleep: (milliseconds: number) => Promise<void>
  /** Returns a number in [0, 1); used for jitter. */
  random: () => number
}

/** The phone's side of a sync: what waits to be sent, and its copies of the records. */
export type SyncLocal = { outbox: Outbox; store: SyncStore }

export type SyncClientOptions = {
  transport: SyncTransport
  outbox: Outbox
  store: SyncStore
  /**
   * Runs `task` in one transaction of the phone's database, on an outbox and a store that belong to it. The client reads
   * and writes around a server answer inside it, so an answer the person saves meanwhile comes before or after all of it
   * and is never lost in between. Required, so it can't be left out by mistake; a memory store passes `onlyForMemoryStore`.
   */
  inTransaction: (task: (local: SyncLocal) => Promise<void>) => Promise<void>
  /** Tables to pull, in order. Default `defaultPullTables`. */
  pullTables?: readonly SyncTable[]
  /** Changes per push call, 1 to 500. Default 200. */
  pushBatchSize?: number
  /** Records per pull call, 1 to 1000. Default 500. */
  pullPageSize?: number
  retry?: Partial<RetryOptions>
  /**
   * Awaited at the start of every run, before anything is read (RF-131): the app saves the health erase count and epoch
   * the whole run uses. A throw ends the run.
   */
  beforeRun?: () => Promise<void>
  /**
   * The phone's health-data consent, asked before every request (tries again included) for a table that needs it: all
   * but `user_settings` and `consents`. After a "no" the run stops as if the server had refused (`consentRequired`).
   */
  hasHealthConsent?: () => Promise<boolean>
  /**
   * Whether sync was stopped for good, asked before every request, tries again included (RF-270). The run then ends as
   * failed (`stopped`): what waits is neither counted nor parked. A request already on its way is not cut off.
   */
  isStopped?: () => boolean
  /**
   * The server was restored from a backup (architecture 5.3.12): queues what it may have lost and saves its restore id.
   * True: the run starts again, twice at most. False (nothing changed) or without this, the run ends as failed.
   */
  followServerRestore?: (restore: ServerRestore) => Promise<boolean>
}

/** `unstorable`: the server took the change into a record this phone can never store (RF-230). */
export type PushRejection = OutboxKey & { reason: PushRejectionReason | 'unanswered' | 'unstorable' }

export type SyncRunSummary = {
  /** Changes the server accepted. */
  pushed: number
  /** Records written to the local store (push responses and pulled pages). */
  written: number
  /** Changes the server refused; they stay in the outbox, except rejected `events`, which are removed. */
  rejected: readonly PushRejection[]
  /**
   * Changes given up on in this run (too many rejections, or `unstorable`). The app records the neutral event
   * `sync_change_parked` with the table and reason only, never values or ids.
   */
  parked: readonly PushRejection[]
  /** Inserts adopted into an existing record for the same day; keyed by the id this phone had. */
  rekeyed: readonly OutboxKey[]
  /** Updates the server dropped (record purged); removed from the outbox, local copy tombstoned. */
  dropped: readonly OutboxKey[]
  /**
   * Local records a full re-pull did not return (purged on the server): tombstoned locally, and
   * their pending updates discarded.
   */
  reconciled: readonly OutboxKey[]
  /** Unpushed changes that lost to a tombstone; removed from the outbox. */
  discarded: readonly OutboxKey[]
  /**
   * Tables whose last pull page of this run said rows younger than the server's settle window were held back (RF-111).
   * Such a pull is not the whole table yet: the app does not settle an onboarding copy (tobacco, profile) after it.
   */
  heldBack: readonly SyncTable[]
  /** How many records from the server this phone can never store and left out, by table (RF-230). A number only. */
  skipped: Readonly<Partial<Record<SyncTable, number>>>
}

export type SyncRunResult = SyncRunSummary &
  ({ status: 'complete' } | { status: 'failed'; phase: 'push' | 'pull'; table: SyncTable; error: unknown })

export type SyncClient = {
  /** Push the outbox, then pull every table. A call while a run is going returns that run. */
  sync: () => Promise<SyncRunResult>
}
