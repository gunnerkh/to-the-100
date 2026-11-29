# @tothe100/platform-sync

The start of the sync layer between the phone and the backend (architecture 5.3): record types, the last-write-wins merge and the outbox contract. No network code yet.

## What is here

| Export | What it does |
|---|---|
| `SyncRecord<T>` | A synced record: `id`, `updatedAt`, `deleted`, `deviceId` plus the table's own fields. Same names as the server and on-device tables (`updated_at`, `deleted`, `device_id`). `user_id` is left to the server. |
| `syncTables`, `SyncTable` | The server tables the phone syncs. |
| `mergeRecord(local, remote, localPending)` | Pure merge of one record. Returns `keepLocal` or `takeRemote` and the winning record. |
| `mergePulledRecords(localById, pulled, pendingIds)` | Merges a pulled page for one table and returns only the records to write locally. |
| `Outbox` | Contract for the queue of local changes waiting to be pushed. |
| `createMemoryOutbox()` | In-memory reference implementation, for tests. |

## Merge rules (as built)

"Last write" means last to reach the server. The server overwrites `updated_at` with its own clock on every insert and update (`private.set_updated_at` in the foundation migration), so the merge only ever compares server times:

1. No local copy: take the remote one (including a tombstone, so the delete is remembered).
2. The local copy has an unpushed change: keep it. Push runs before pull, and the server stamps the push later than anything it already has, so the local change is the last write.
3. Otherwise the later `updatedAt` wins. Times are compared as instants with microsecond precision, so `+04:00` and `Z` compare correctly and two writes in the same millisecond still order.
4. Equal `updatedAt`: a delete wins, so a tie never brings a deleted record back. Otherwise the server copy wins.

**Clock skew:** a phone with a wrong clock can't win or lose a conflict because of it. A pending record's `updatedAt` is only a provisional device time and is never compared. After a push, the app stores the row the server returns, with the server's `updatedAt`. Timestamps without an offset are rejected (`SyncError` `invalidTimestamp`), because they would be read in the phone's own time zone.

**Deletes** are tombstones (`deleted: true`) and sync like any other change. The server purges tombstones after 30 days (architecture section 8).

**Decided, not built yet: delete wins** (architecture 5.3.1, decision 3). A deleted record is never brought back. The rules above change as follows: right after rule 1, if either copy is deleted, the deleted copy wins. A pulled tombstone then beats an unpushed local edit, and that edit is dropped from the outbox. Until the code follows, the current behaviour is that an edit reaching the server after a delete restores the record.

The merge rules stay in this package; there is no `core-sync` (5.3.1, decision 2). Keep `mergeRecord`, `mergePulledRecords` and the types free of React Native, Expo and Supabase imports, so they can move to a core package unchanged if a second consumer appears.

## Outbox

One entry per record. A new edit replaces the waiting entry, because only the latest state has to reach the server. `acknowledge` removes an entry only if its `sequence` still matches, so an edit made during an in-flight push is not lost. `pendingIds(table)` feeds `mergePulledRecords`.

## Not built yet

- A persistent outbox in the encrypted database (`platform-storage`). The memory outbox is lost when the app closes.
- The push and pull client (Supabase), pull cursors and paging, retries and back-off.
- Append-only tables (`consents`, `events`): the server refuses updates and deletes there, so the push client must only insert.
- Mapping between `SyncRecord` (camelCase) and the snake_case table rows.
