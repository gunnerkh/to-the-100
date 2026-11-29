# @tothe100/platform-sync

The sync layer between the phone and the backend (architecture 5.3 and 5.3.1): record types, the merge rules, the outbox contract and the sync client. No network library: the app supplies a `SyncTransport` (the Supabase one calls the `sync_push` and `sync_pull` RPCs in `apps/backend`).

## What is here

| Export | What it does |
|---|---|
| `SyncRecord<T>` | A synced record: `id`, `updatedAt`, `deleted`, `deviceId` plus the table's own fields. Same names as the server and on-device tables (`updated_at`, `deleted`, `device_id`). `user_id` is left to the server. |
| `syncTables`, `defaultPullTables`, `SyncTable` | The server tables the phone syncs; the default pull list leaves out `events` (write-only). |
| `mergeRecord(local, remote, localPending)` | Pure merge of one record. Returns `keepLocal` or `takeRemote` and the winning record. |
| `mergePulledRecords(localById, pulled, pendingIds)` | Merges a pulled page for one table. Returns the records to write locally and the pending ids that lost to a tombstone. |
| `mergePushedRecords(accepted, pendingIds)` | Decides what to store from a push response (same return shape). |
| `Outbox` | Contract for the queue of local changes waiting to be pushed. |
| `createMemoryOutbox()` | In-memory reference implementation, for tests. |
| `createSyncClient({ transport, outbox, store })` | Pushes the outbox, then pulls each table, with retries and back-off. |
| `SyncTransport`, `SyncStore` | What the app supplies: the network calls, and the local copies plus pull cursors. |
| `maxRejections`, `maxUnanswered` | When a refused change is parked (3 server refusals; 10 for `unanswered`). |

All merge policy is in `src/mergeRecord.ts`; the client only calls it.

## Merge rules (delete wins)

1. No local copy: take the remote one (including a tombstone, so the delete is remembered).
2. Either copy deleted: the deleted copy wins. A pulled tombstone beats an unpushed local edit, and that edit is dropped from the outbox. If both are deleted, take the remote one. A deleted record is never brought back; the server enforces the same rule with a trigger (an update of a tombstone is ignored and returns the tombstone).
3. The local copy has an unpushed change: keep it. Push runs before pull, and the server stamps the push later than anything it already has.
4. Otherwise the later `updatedAt` wins; on a tie the server copy wins. Times are compared as instants with microsecond precision, so `+04:00` and `Z` compare correctly.

**Clock skew:** only server times are compared. A pending record's `updatedAt` is a provisional device time and is never read by the merge. After a push the app stores the row the server returns. Timestamps without an offset are rejected (`SyncError` `invalidTimestamp`).

**Deletes** are tombstones (`deleted: true`) and sync like any other change. The server purges tombstones after 30 days (architecture section 8).

The merge rules stay in this package; there is no `core-sync` (architecture 5.3.1, decision 2). Keep `mergeRecord`, `mergePulledRecords` and the types free of React Native, Expo and Supabase imports, so they can move to a core package unchanged if a second consumer appears.

## Outbox

One entry per record, with an operation: `insert` for a record created on this device and never pushed, `update` for anything the server already has. The server never creates a row from an update, so an edit of a record that was deleted and purged cannot recreate it (it comes back as `dropped`).

- A new edit replaces the waiting entry; a waiting `insert` stays an `insert`.
- `acknowledge` removes an entry only if its `sequence` still matches, so an edit made during an in-flight push is kept; if the pushed entry was an `insert`, the kept edit becomes an `update`.
- `discard` removes entries whatever their sequence: dropped updates and edits that lost to a tombstone.
- `recordRejection` counts a server refusal of the pushed version only (same `sequence`); a newer edit starts at 0. Network failures are never counted.
- `park` keeps an entry but hides it from `peek` and `size`; `unparkAll` (called by the app once after an app update) brings every parked entry back with a fresh count. A new edit of a parked record unparks it.
- `pendingIds(table)` feeds the merge functions; parked entries count as pending, so a pull never overwrites the user's value.

## Sync client

`sync()` runs one pass and returns a summary (`pushed`, `written`, `rejected`, `parked`, `rekeyed`, `dropped`, `discarded`) with `status: 'complete'`, or `status: 'failed'` with the phase, table and error. A second call while a pass runs gets the same pass.

- **Push:** takes a snapshot of the outbox, groups it by table and sends batches (default 200, server maximum 500). Accepted changes are acknowledged and the server copies stored, except for records edited again meanwhile (still pending), unless the server copy is a tombstone. Rejected changes stay queued with `rejections` counted; after 3 (10 for `unanswered`) they are parked and listed in `parked`, which the app turns into the neutral event `sync_change_parked` (table and reason only). Rejected `events` are removed at once. **Same day on two phones:** an insert for a day (week, extra type, or the one profile or tobacco row) that already has a live record on the server is stored over that record and comes back in `rekeyed`. The client removes its own row (`SyncStore.removeRecords`, a hard delete: no other device knows that id) and stores the server row; an edit made during the push moves onto the server's id as an `update`. A dropped update is discarded and the local copy becomes a tombstone (`SyncStore.markDeleted`), keeping its last server `updatedAt`; it is not pushed.
- **Pull:** for each table, from the saved cursor, pages (default 500, server maximum 1000) are merged and written, and the cursor is saved after each page. A server that says more pages follow without moving the cursor stops the pass (`stalledCursor`).
- **Retries:** each call is tried up to 4 times with exponential back-off (500 ms doubling, capped at 30 s, jitter between half and the full delay). `retry.isRetryable` lets the app stop retrying errors such as a signed-out session. The pass stops at the first call that still fails; work done before it is kept.

## Not built yet

- The Supabase transport (in the app): calls the RPCs, maps camelCase to snake_case, and should mark auth errors as not retryable.
- A persistent outbox and store in the encrypted database (`platform-storage`). The real store should check pending ids and write in one transaction; the memory versions can interleave an edit between the two steps (the next pass corrects it).

## Decided, not coded yet (architecture 5.3.2)

1. **Same day on two phones:** an insert that hits a live natural-key conflict is applied by the server as an update of the existing live row and comes back in `rekeyed` (`fromId` plus the stored row). The client removes its local row `fromId`, stores the server row and moves any newer pending edit onto the server's id.
2. **Live-only unique keys** on every table (`where not deleted`), including `profile`, `tobacco`, `weekly_answers`, `focus`, `score_snapshots` and `buddies`.
3. **Dropped update:** the client writes a local tombstone (`SyncStore.markDeleted`), keeping the last server `updatedAt`.
4. **Old cursor:** `sync_pull` answers `cursorExpired` for a cursor more than 29 days old. The client pulls the table from `null`, then tombstones local records the full pull did not return (pending inserts excepted).
5. **Rejected changes:** only server answers count (`rejections`, not network failures). After 3 rejections (10 for `unanswered`) the entry is parked: kept, skipped by `peek`, unparked once after an app update. Rejected `events` are discarded at once. The app records the neutral event `sync_change_parked` with table and reason only.
6. **Buddy links** are pulled only by their owner. This is deliberate: the buddy reads what is shared live through `buddy_shared_status()` and never stores another person's sharing switches.
7. **Settle window:** `sync_pull` waits 10 seconds before it returns a row. That relies on the `authenticated` statement timeout of 8 seconds, which a migration pins and a pgTAP test guards. Service-role writers to synced tables keep each transaction under 5 seconds.
