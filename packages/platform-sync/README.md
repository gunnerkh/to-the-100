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
| `createSyncClient({ transport, outbox, store, inTransaction })` | Pushes the outbox, then pulls each table, with retries and back-off. `inTransaction` runs what is read and written around one server answer as one transaction of the phone's database. |
| `onlyForMemoryStore({ outbox, store })` | The `inTransaction` for a store in memory. Never for the phone's database: an answer saved between two steps would be lost. |
| `createSupabaseTransport(rpc)`, `isRetryableSyncError`, `SyncTransportError` | The transport for the `sync_push` and `sync_pull` RPCs (section below). |
| `SyncTransport`, `SyncStore` | What the app supplies: the network calls, and the local copies plus pull cursors and full-pull state. |
| `toFocusDaySyncRecord`, `focusDaysSyncTable` | The `focus_days` wire record (architecture 5.3.6): one row per counted focus day, no natural key. Drops a pulled live row the phone table would refuse (unknown source, day outside its week, wrong `markedOn`); a tombstone comes back empty. |
| `toScoreSnapshotSyncRecord`, `scoreSnapshotsSyncTable`, `scorePillarWireIds` | The `score_snapshots` wire record (RF-23): one live row per check-in day, natural key `{day}`, `edit` mode. Drops a pulled row without a real day, or a live row the phone table would refuse (score outside 0-100, measured count outside 0-11, version missing or over 16 characters, an unknown pillar or a fraction outside 0-1); a tombstone keeps only its day. |
| `toProfileSyncRecord`, `profileSyncTable`, `ProfileSyncRecord` | The `profile` wire record (RF-89): one live row per user, `edit` mode. Drops a pulled live row the phone cannot hold (unknown sex or language, a birth year or height outside the server's range, too-long text), so a later push cannot erase the server's value; a missing field is unanswered (null, `hideWeight` false). The `wheelchair = null` erase: the server keeps an old phone from bringing the answer back and sends the stored null in the push answer, which the client stores (`profile.test.ts`, server half pgTAP 29). |
| `maxRejections`, `maxUnanswered` | When a refused change is parked (3 server refusals; 10 for `unanswered`). |
| `countUnsyncedChanges(outbox, localOnly?)` | The sign-out warning's counts (architecture 5.3.3, decided 4 Dec 2026): `{ pending, stuck }`. `pending` = outbox entries still to push; `stuck` = parked entries plus live rows of local-only tables (`localOnly: { db, tables }`). Product events are not counted; meals sync, so they count. `outbox` is anything with `unsyncedCounts()`: the platform-storage `SyncOutboxRepository` or `createMemoryOutbox()`. |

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

`sync()` runs one pass and returns a summary (`pushed`, `written`, `rejected`, `parked`, `rekeyed`, `dropped`, `reconciled`, `discarded`) with `status: 'complete'`, or `status: 'failed'` with the phase, table and error. A second call while a pass runs gets the same pass.

- **Push:** takes a snapshot of the outbox, groups it by table and sends batches (default 200, server maximum 500). Accepted changes are acknowledged and the server copies stored, except for records edited again meanwhile (still pending), unless the server copy is a tombstone. Rejected changes stay queued with `rejections` counted; after 3 (10 for `unanswered`) they are parked and listed in `parked`, which the app turns into the neutral event `sync_change_parked` (table and reason only). Rejected `events` are removed at once. **Same day on two phones:** an insert for a day (week, extra type, or the one profile or tobacco row) that already has a live record on the server is stored over that record and comes back in `rekeyed`. The client removes its own row (`SyncStore.removeRecords`, a hard delete: no other device knows that id) and stores the server row; an edit made during the push moves onto the server's id as an `update`. A dropped update is discarded and the local copy becomes a tombstone (`SyncStore.markDeleted`), keeping its last server `updatedAt`; it is not pushed.
- **Pull:** for each table, from the saved cursor, pages (default 500, server maximum 1000) are merged and written, and the cursor is saved after each page. A server that says more pages follow without moving the cursor stops the pass (`stalledCursor`).
- **Expired cursor:** a cursor holds the position of the last row and a time up to which this phone knows all deletes. That time says how far deletes are known, not how old the latest delete is. Only when both are more than 29 days old (RF-261) does the server answer `cursorExpired`: it purges tombstones after 30 days, so the phone may have missed a delete. An old position with a recent time is still valid. The client pulls the table again from `null`, keeping the ids it sees in the store (`FullPullState`) page by page. When the last page is in, local records the full pull did not return are tombstoned (`reconciled`) and their pending updates discarded; pending inserts stay. A pass that fails half way resumes the full pull next time and reconciles only when it completes; if it stopped before the first cursor was saved, it starts with no seen ids. A second `cursorExpired` for one table in a pass is `unexpectedCursorExpiry`: that table counts as refused (below), so a download can't start over without end. The table that waits for it is skipped too, and the others go on. For `user_settings` and `consents` the whole pass stops.
- **Buddy links** are not synced (F10, `docs/architecture/f10-family-plan.md`). The phone will read them through the family functions, and what a buddy shares live through `buddy_shared_status()`; it never stores another person's sharing switches.
- **Retries:** each call is tried up to 4 times with exponential back-off (500 ms doubling, capped at 30 s, jitter between half and the full delay). `retry.isRetryable` lets the app stop retrying errors such as a signed-out session. The pass stops at the first call that still fails; work done before it is kept.
- **Refused table (RF-264):** when the server refuses one table (`request`, but not `PGRST202`), the pass skips it in both directions, and the table that waits for it (`waitsFor` in `syncClient.ts`), and goes on with the others. It ends as `failed` and names the first refused table, unless another failure stopped it later. `user_settings` and `consents` still stop the pass.

## Supabase transport

`createSupabaseTransport(rpc)` is the `SyncTransport` for `apps/backend`. `rpc` is `(fn, args) => client.rpc(fn, args)` from the app's Supabase client, so this package does not import supabase-js.

- Records go out with snake_case column names (`moodTags` to `mood_tags`, `updatedAt` to `updated_at`) and come back camelCase. `userId` is never sent and `user_id` is dropped if a server sends it.
- Push answers: `accepted`, `rejected` (`id`, `reason`; an unknown reason counts as `invalid`), `dropped` and `rekeyed` (`from_id`, `record`). Pull answers: `records`, `next_cursor`, `has_more`, `held_back` (rows younger than the settle window were left out, RF-111; the run lists those tables in `heldBack`), `cursor_expired`. **A missing field counts as `[]`, `null` or `false`**, so the app keeps working against a server without the latest migrations. `parked` is not a server field: the client decides it from the rejection counts.
- Errors are `SyncTransportError` with a `kind` and the database code only, never the server message. `auth` (`42501`, `PGRST301`-`303`, HTTP 401/403) and `request` (`22023`, `PGRST202`, HTTP 400/404) are not retryable; pass `isRetryableSyncError` as `retry.isRetryable`. A thrown request (offline) and server errors are retried.

## Consent versions on the phone (architecture 13.4, C1-C7)

- `user_settings` (the consent market only) is a sync table. It and `consents` are pushed and pulled before every
  other table: the server takes both without the health-data consent and refuses health tables until a grant that
  counts has arrived. The market goes first, because a grant counts only in the user's market and an AI grant pushed
  before it would be refused and counted toward parking.
- `consent_required` (PT403) is `SyncTransportError` kind `consentRequired`: not retried, nothing parked.
- `consentMarkets`, `consentMarket`, `consentMajor`: the same parsing as the server (a test compares the market list
  with the migration). `effectiveHealthConsentFloor` and `healthGrantCounts`: the floor check (the higher of this
  build's floor and the fetched one). `fetchHealthConsentFloors(rpc)`: the server's floors, fetched on app open.

## Delete my health information and Delete my account (F15)

`src/accountData.ts`. Everything comes in by injection; platform-storage's `createHealthEraseStore(db, newId)` is the local
side, `createSupabaseAccountServer({ rpc, invoke })` the server side.

- `deleteHealthData(deps)`: phone erase in one transaction (sets `healthImportSince`, and `healthErasePending` when
  signed in), then `erase_my_health_data`. Offline: the server part stays pending.
- **One request deletes once (RF-129).** Every tap has its own id, sent with each try; the server runs an id once and
  answers a repeat with the epoch it made. `completePendingHealthErase` sends one erase at a time per server object, and
  goes on while a newer tap waits. Only the answer to the saved id ends "pending".
- **A request older than another erase (RF-132).** The phone sends the epoch it knew and the age of the tap. When the
  server skips the request it answers the known epoch, and the phone follows the later erase; a request carried over a
  sign-out takes the current epoch instead, so the new setup is not erased.
- `createHealthEraseAwareSync(client, deps, options)`: a pending server erase is tried first on every pass and blocks it
  until it succeeds. A blocked pass runs only `sendOnly` (RF-136): a client that sends the waiting consent answers and the
  country and pulls nothing; its guard needs `runsWhileErasePending`. A
  `health_erased` answer (PT409, another phone erased) erases this phone and runs the pass again. Give the transport
  `healthEpoch` so every call sends `p_health_epoch`.
- **An erase, or a restore another pass followed, while a pass runs (RF-131, RF-231).** `beforeRun` starts each run: the app reads the erase count and the epoch there
  (platform-storage `createHealthEraseGuard(db).begin`), and the transport sends that saved epoch for the whole run. The
  client's store and outbox write through `guard.db`, which writes nothing after an erase, or after another pass followed
  a server restore, and throws; the wrapper (`isOutdatedPass: isOutdatedPassError`) then runs the pass again, at most
  twice. Each client needs its own guard.
- `hasHealthConsent` is asked before every try of every call except `user_settings` and `consents`. After a "no" the pass
  ends as `failed` with `consentRequired`; what was queued stays queued.
- `twoPhoneHealthErase.test.ts` runs the whole two-phone script
  (F14) through the real client, transport and wrapper: B's queued health changes are dropped by its erase and never
  pushed again, B takes the server's epoch and erase time (even with a slow clock), consents keep syncing, and a phone
  offline through two erases follows once. The server half is pgTAP 16.
- `readHealthImportFloor(deps)`: before the first Health read after sign-in. The later of the phone's and the server's
  erase time; `canReadHealth: false` when offline (decision 53) or while this phone's own erase has not reached the server.
- `deleteAccount(deps)`: offline check, Apple re-authorization, `delete-account`, then the injected wipe. With
  `deps.receipts` (architecture 5.4.1, Dr. Fatima's ruling 7.4 E) it follows the phone decision table
  (`decideAccountDeletion`, pure, one Vitest case per row): the first "Delete" saves a receipt (`createDeletionReceipt`,
  32 random bytes as base64url), registers its SHA-256 with the signed-in account (`registerDeletion`, RPC
  `register_account_deletion`; a failure removes the receipt and sends nothing: `failed` or `offline`), then sends
  `receiptHash`. "Try again" with a stored receipt asks `account-deletion-status` first: `deleted` or `not_found` (the
  account's data is gone): wipe; `pending` (the account is there): send again with the same hash, then a 401 is
  `unknown`, never `failed`. The receipt is removed only after the wipe. A bound owner without a server is `failed`
  (auth), never a "no account" wipe (E23). Random bytes and SHA-256 come in through `DeletionReceiptCrypto`.
- `finishAccountDeletionOnStart(deps)`: the app-start check (E22), also the foreground check after Not now
  (architecture 5.4.2). Drops a receipt for another account without a call. `deleted` or `not_found`: wipe, then remove
  the receipt; result `deleted` (show `deletedNotice` once). `pending` for a receipt older than
  `deletionReceiptSettledMs` (1 hour, from `now`): result `stillPending`, data and receipt kept, the app shows the
  unknown state again (never kept silently). `pending` for a younger receipt, no answer, the 5-second limit or no
  server: result `notDeleted`, the receipt kept. This check never drops a receipt of this owner except after a wipe.
- Before any wipe on `not_found` (start check and "Try again"), `receipts.refreshSession` is called once (Dr. Fatima
  C2): a refresh that works for the bound owner proves the account exists, so the start check gives `stillPending` and
  "Try again" registers the same receipt again (idempotent) and sends the delete. Refused or no session: wipe. No
  answer or a time-out: nothing is wiped. A refusal of a new receipt above 20 per account is `failed` (server).
- `signInToFinish`: an `unknown` result carries `signInToFinish: true` only when the status had just confirmed the
  account exists (`pending`, or `not_found` with a refresh that worked) and the resend got 401; the receipt is kept.
  `deleteAccountOnServerResult(deps)` is `deleteAccountOnServer` with that flag (`{ status: 'unknown',
  signInToFinish }`), for the screen's "Sign in again to finish deleting your account". The session refresh on "Try
  again" has the same 5-second limit as the start check.
- `keepAccount({ server, receipts: { store, owner, crypto } })`: "Keep my account". Removes the local receipt; with a
  server (signed in, through `boundRpc`) also this phone's registration (`cancel_account_deletion`). `cancelled`,
  `localOnly` (no session or the call failed: the server row stays harmlessly) or `noReceipt`.
- `hasPendingAccountDeletion({ store, owner })`: true only when a receipt is stored for this owner (the stored receipt
  is the pending-delete marker); a receipt for another owner is removed and gives false. No network call. The app
  opens "Delete my account" at `unknown` when it is true.
- `createKeyValueDeletionReceiptStore(store)`: the receipt store over a key-value secure store (key
  `deletionReceiptStorageKey`).
- `createPrivacyDeletionServices`: used only by this package's tests; the app has its own in
  `apps/mobile/src/privacyDeletionServices.ts`. The two shapes the F15 screens take (`deleteHealthData: () => Promise<void>`,
  `deleteAccountOnServer: () => Promise<'deleted' | 'noAccount' | 'offline' | 'unknown'>`; `unknown` only with receipts).

## Export my data (F15 4)

`src/exportData.ts`. `exportMyData(invoke)` calls the `export-data` edge function and returns the server's copy
(`ServerDataExport`: format header, `account`, `healthErase.erasedAt`, `tables` with rows as stored); it throws
`AccountDataError` (`offline`, `auth`, `server`, `response`). `serverExportSection({ invoke })` never throws and gives
the export file's `server` section: the document, or `server: null` with `serverIncluded: false` and a reason
(`noAccount`, `offline`, `auth`, `server`). Erased health rows are never in the server copy.

The sync order (market, then consents, then the rest) is proven against a fake server that refuses a grant until the
market row exists and refuses health tables until a grant (`syncClient.test.ts`, Hirao's request in #118).

## Where the rest lives

- **Persistent outbox and store:** `platform-storage` (`sync_outbox` and `sync_state` tables, migration 4; `createSyncOutboxRepository`, `createSyncStateRepository`, the check-in repository's sync methods). A check-in save and its outbox entry commit in one transaction. Platform packages cannot import each other, so the app joins the two (`apps/mobile/src/sync/syncAdapters.ts`). Only `checkins` has a local table so far; the app pulls only `checkins` until the other repositories get sync methods.
- **When sync runs:** `apps/mobile/src/sync/syncScheduler.ts`: app start, foreground, 2 seconds after a check-in save, sign-in; retries with back-off from 30 s to 15 min; never blocks the UI. Nothing syncs without sign-in **and** the health-data consent.
- **Parked changes:** the app queues the neutral event `sync_change_parked` (name, time, app version and device id only: the events table has no properties column, so the table and reason cannot be sent; only with product-improvement consent) and calls `outbox.unparkAll()` once when the app version or the recorded commit changes. Two builds with the same version and commit count as one, and a local build without a commit goes by its version only.
- **Tombstone purge:** `apps/backend` migration `20261203100000_purge_job.sql`, daily with pg_cron.

## Not built yet

- Sync for the other tables (`activities`, `extras`, and the other columns of `health_daily`: today only the weight, `toHealthDailySyncRecord`): each needs a local table with the sync columns and the four store operations. The profile has both halves in the packages (RF-89); the app wiring is Sulaman's.
- Carrying the table and reason with `sync_change_parked`: needs two enum-checked columns on `events` (Dr. Fatima to agree first).

## Round 2 decisions (architecture 5.3.2): all coded

| # | Decision | Where |
|---|---|---|
| 1 | Same day on two phones: an insert that hits a live natural-key row is applied to that row and comes back in `rekeyed`; the client swaps its id for the server's | `20261202100200_sync_rekey.sql` (`sync_natural_key`, `sync_push`), `applyRekey` in `syncClient.ts` |
| 2 | Live-only unique keys (`where not deleted`) on every table, guarded | `20261202100000_live_unique_keys.sql`, guard in `01_schema_guards` |
| 3 | Dropped update leaves a local tombstone (`SyncStore.markDeleted`), keeping the last server `updatedAt` | `handleDropped` in `syncClient.ts` |
| 4 | Position and known deletes both older than 29 days: `cursorExpired`, full re-pull, tombstone what was not returned (pending inserts excepted), resumable | `20261202100300_sync_cursor_expiry.sql`, `20270120100000_cursor_deletes_known.sql`, `pullTable` and `reconcile` in `syncClient.ts` |
| 5 | Parked after 3 server rejections (10 for `unanswered`); network failures not counted; rejected `events` removed at once; `unparkAll` after an app update | `memoryOutbox.ts`, `handleRejections` in `syncClient.ts`, `consts/rejectionLimits.ts` |
| 6 | Buddy links pulled only by their owner. Replaced by F10: `buddies` is not synced at all | `20270104100000_buddy_links_end_together.sql`, Pull section above |
| 7 | `authenticated` statement timeout pinned at 8 s; settle window in `sync_settle_window()`; guard that timeout + 2 s <= window | `20261202100100_settle_window_and_timeout.sql`, guard in `34_sync_round_two`, PR checklist L |

The settle window, cursor limit and natural keys are `public` functions, not `private` as first written in 5.3.2: `sync_push` and `sync_pull` run as the caller, and app users have no usage on the `private` schema. `private.tombstone_retention()` stays private (the purge job runs as the service role).
