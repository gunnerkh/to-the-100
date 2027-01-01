# @tothe100/platform-storage

The encrypted on-device database: SQLite with SQLCipher, a key kept in the Keychain / Keystore, and a migration runner. Health data lives here and nowhere else on the phone.

## Choice: expo-sqlite with SQLCipher

The architecture doc names op-sqlite as an example. This package uses **expo-sqlite with its `useSQLCipher` option** instead because:

- it is first-party and versioned with the Expo SDK, so upgrades follow `expo install --fix`;
- SQLCipher is switched on by a config plugin (`app.config.ts`), with no hand-edited native files;
- it supports the New Architecture and is covered by Expo's own CI.

The rest of the app only sees the `SqlDatabase` type in `src/types.ts`, so switching to op-sqlite later means writing one adapter like `src/expoSqlDatabase.ts`.

## Usage

```ts
import { openEncryptedDatabase } from '@tothe100/platform-storage'

const { db, migration } = await openEncryptedDatabase()
const profile = await db.getFirst<ProfileRow>('SELECT * FROM profile WHERE deleted = 0')
```

`openEncryptedDatabase`:

1. reads the 256-bit key from expo-secure-store, or creates it with `expo-crypto` on first launch (Keychain: `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, never synced to iCloud or another device);
2. opens the file and sends `PRAGMA key` as the first statement (raw hex key, no passphrase derivation);
3. checks `PRAGMA cipher_version` and **fails closed**: if SQLCipher is missing it throws `encryptionUnavailable` instead of writing plain text;
4. reads the schema, which fails when the key doesn't match or the part it reads is damaged (`databaseDamaged`; damage elsewhere shows only when that part is read), turns on foreign keys and WAL;
5. runs pending migrations.

A stored key in the wrong format throws `invalidStoredKey`. It is never silently replaced, because a new key would make the existing data unreadable. For the same reason a missing key with a database already on the phone throws `keyMissing` and makes nothing (RF-191); the app passes `databaseExists`. Too few random bytes for a new key throw `randomSourceFailed`. A key that can't be read right now rejects with the store's own error, never `keyMissing`. On Android `secureStore.ts` makes sure of that: it tests the Keystore before every read and write and throws `secureStoreUnavailable` (architecture 11). Don't call expo-secure-store anywhere else.

`databaseDamaged` means SQLite's error 11 or 26 while the schema is read, and nothing else (MOB-006). It leads to the offer to delete, so never give it for words alone or for another step. `isDatabaseUnopenable` asks again on a new connection, just before the person's confirmed deletion: true only for a missing or wrongly formatted key or `databaseDamaged`, and it rejects when it can't tell. It makes no key and runs no migration. `src/damagedDatabase.test.ts` checks this with real SQLCipher files.

## Migrations

- `src/consts/migrations.ts` holds an ordered list. Versions are consecutive from 1.
- The current version is SQLite's `PRAGMA user_version`. Each migration and its version bump run in one exclusive transaction, so a failure leaves the database at the last good version.
- A database newer than the app (for example after a downgrade) throws `databaseNewerThanApp`; the app must not touch it.
- Never edit a migration that has shipped. Add a new one.

Tables so far: `profile` (version 1); `consents` and `onboarding_state` (version 2). `consents` is append-only: each decision is a new row with the consent text version and a timestamp (compliance 3.3). The answer in a row never changes; the server may give the row another place in the order and mark it "order unknown", and a marked "yes" doesn't count (RF-226, architecture 5.3.13). `onboarding_state` is one row with the onboarding answers as JSON; it stays on the phone and is not synced. `checkins` (version 3) holds the daily check-in answers. `food_days` (version 4) holds the AI meal results the user confirmed with "Looks right" (one row per day: groups are joined, grams of alcohol added; `alcohol_grams` and `log_count` are local only; so is `logged_on_other_phone`, version 19, RF-157: set when sync writes a row that is new here or that names another phone, kept until the row is deleted); `createFoodDayRepository(db)` gives `loadDay`, `listDays` and `addLog`.

`createOnboardingRepository(db)` gives typed reads and writes for onboarding: `loadState`, `saveState`, `recordConsent`, `latestConsent`, `hasHealthConsent`, `aiLoggingConsent`, `withdrawHealthConsent`, `keepsSetupHealthAnswers`. When setup finishes, `saveState` takes the profile too (`setupProfile`) and stores both in one transaction. Founder decision 44 is enforced there for every caller (`src/consents.ts`): an AI-logging grant without a granted health-data consent throws `StorageError('healthConsentRequired')` and stores nothing; `withdrawHealthConsent` records health-data "no" and, when AI logging is on, AI-logging "no" in one transaction (Dr. Fatima's ruling, 30 Nov 2026), and a plain health-data "no" while AI logging is on throws `aiWithdrawalRequired`; `aiLoggingConsent` reports an AI grant as not granted when the health-data consent is off now or was off when it was granted, so turning health back on never restores AI logging. `createConsentSyncRepository(db)` is the consents table for sync: pulled decisions are added as history (never edited, never deleted; buddy-sharing rows with an item are not stored yet). Migration 7 is a one-time backfill: it queues weekly review rows saved before PR #72 and consent decisions saved before PR #73, drops waiting AI grants made without a health-data grant, and adds `doneAt` to waiting check-ins (`done_at` syncs since then). Columns follow section 5.1 of the architecture doc, plus the sync fields `updated_at`, `deleted` and `device_id`. `recordConsent` appends the row and, in the same transaction, queues it in `sync_outbox` as an insert into the server's append-only `consents` (`toConsentSyncRecord`: purpose in snake_case, `consentVersion`, `decidedAt`, `item: null`).

**Profile sync (RF-89, migration 15).** `createProfileRepository(db, { onRecordChanged })` is the `profile` table for sync (one live row, natural key `{}`, like `tobacco`): `load`, `save(changes, options)` (a real edit: only the given fields change; those that get another value are queued at once, together with what still waits (RF-252, `src/changedFields.ts`), except on the held copy, below), `settleOnboardingCopy()` and the five sync-store functions. Pull first, the tobacco rule (architecture 6.3): finishing onboarding (`setupProfile`) stores the answers as a held copy, not queued, marked with `profile.copyPending`; after the first complete pull of `profile` the app calls `settleOnboardingCopy()`. The weekly review's typical day (`setTypicalDay`) and any edit through `save` are real writes. On a synced row they are queued in the same transaction. On the held copy they change the row but keep the hold and queue nothing; their values are kept in `profile.copyEdited` as JSON `{ field: value }`, the latest value per field (Hirao's ruling on #272: the server writes every column a record carries, so the whole copy must never go up over the account's row, or a reinstall would wipe the account's typical day). `settleOnboardingCopy()` returns:
- `queued`: no server row came; what the copy answers, edits included, is queued as an insert. Empty answers are left out, so they can't clear those of another phone that reached the server first (RF-217);
- `merged`: a server row came and the copy had edits; only those values are applied to the server row and queued as an update under its id, and the copy is dropped. The app should push soon;
- `dropped`: a server row came and the copy had no edits; the copy and any outbox entry are gone;
- `none`: there was no held copy.

Every path, and `save` on a phone with no profile row, clears `profile.copyPending` and `profile.copyEdited` together, in one transaction. Migration 15 gives the old fixed id `local-profile` a random uuid (the server's id is a uuid) and marks the existing row as a held copy; nothing is queued. "Delete my health information" sets `wheelchair` to null and also takes the field out of a profile change still waiting in the outbox and from `profile.copyEdited`; it queues nothing new, because the server's erase clears the answer and other phones pull it (#249).

- **The app wiring (Sulaman's half of RF-89).** `apps/mobile` pulls `profile` (`appSync.ts` `appPullTables`), keeps a local copy through this repository (`syncAdapters.ts` `localSyncTables`), calls `settleOnboardingCopy()` after a complete pass with the health-data consent and asks for a push on `queued` and `merged`. It passes the same `onRecordChanged` to `createOnboardingRepository` and `createWeeklyReviewStateRepository`. The earlier gap (push answers for `profile` dropped because the app had no local table) is closed, and the rule that no build with a backend ships before this wiring no longer applies.
- **Rule: never widen a `profile` enum or limit on the server (`sex`, `language`, the birth-year or height range, the text lengths) without a minimum app version first.** An older phone skips a pulled row it cannot read (`toProfileSyncRecord` returns null). Its held onboarding copy is then still queued as an insert at `settleOnboardingCopy`, and the server applies that insert to the live row through rekey (`apps/backend/supabase/migrations/20261202100200_sync_rekey.sql:184-205`), overwriting the account's profile with this phone's setup answers (not with its empty ones, RF-217).

`checkins` (version 3) holds one live record per local day. `sync_outbox` and `sync_state` (version 4) are the sync queue and the sync bookkeeping; both stay on the phone.

### Sync

- **`sync_outbox`**: one row per record waiting to be pushed, with the record as it should be on the server (wire fields only, camelCase JSON), the operation, a sequence and the rejection count. `createSyncOutboxRepository(db)` implements platform-sync's `Outbox` contract (same rules as its memory outbox); the app wraps it, because platform packages do not import each other. Migration 4 queues every live check-in saved before sync existed as an insert.
- **`sync_state`**: key-value rows for pull cursors, full re-pull state, the outbox sequence and this install's device id (`createSyncStateRepository(db).deviceId(newId)`; random, not linked to the hardware).
- **Check-ins:** `saveAnswers` queues the record in the **same transaction** as the write: an insert for a day created now, an update otherwise (a waiting insert stays an insert). The confirmed sleep times are in the record only when this phone changed them (`sleep_sync`, migration 21, [RF-210 part S](../../docs/architecture/rf210-answers-sync.md#5-part-s)). `deleteDay` writes a tombstone and queues it. For the sync store: `getSyncRecords`, `putSyncRecords` (keeps sleep times a record leaves out, and queues times from before they synced when the account has none; a pulled live record for a day that has another live local record is skipped while that one has unpushed changes, otherwise the local one becomes a tombstone), `markDeleted`, `removeRecords` (a rekeyed insert: its sleep times carry over to the server record for that day) and `listIds`.
- **Weekly review** (`weekly_answers`, `periodic_answers`, `focus`, version 6): every save queues the row in the same transaction (an insert for a row created now, an update otherwise), and `deleteWeek`, `deleteAnswer` and `deleteFocus` write a tombstone and queue it. All their columns sync. The sync store functions come from `createSyncedTable` (`src/syncedTable.ts`): one live row per `week_start` for weekly answers and focus (a pulled row for a week with another live local row is skipped while that one has unpushed changes, otherwise the local one becomes a tombstone); periodic answers have no natural key. The optional `onRecordChanged` hook still runs after the change is queued. `weekly_review_state` is local only and never queued.
- **Focus days** (`focus_days`, version 13; architecture 5.3.6): one row per counted focus day, no natural key (two phones that count the same day keep both rows; the count uses distinct days). `createFocusDaysRepository(db)`: `listFocusDays(weekStart)`, `insertFocusDays(rows, options)` (all or none, each insert queued) and `tombstoneFocusDays(ids, options)` for Undo (each delete queued; delete wins on every phone). Version 13 also adds `focus.counts_from` (the first day after a mid-week change, K2): `saveFocus` without `countsFrom` keeps the stored value. Health data: erased by "Delete my health information", exported live only.
- **Score snapshots** (`score_snapshots`, version 16; RF-23, [plan](../../docs/architecture/rf-23-score-snapshots-plan.md)): the daily score, one live row per check-in day (natural key `day`). `createScoreSnapshotRepository(db)`: `saveScoreSnapshot(day, input, options)` (queued in the same transaction; writes nothing for a null score or when score, measured count, version and fractions are unchanged), `saveShownScore(day, input, options)` (today: the row and the cold-start mark together; without a number the row is removed if this phone may), `removeScoreSnapshot(day, options)` (a past day), `listScoreSnapshots(fromDay, toDay)` and `latestSnapshotDay()`. `pillar_fractions` holds measured pillars only, stored with sorted keys. A tombstone keeps only the day. Health data: erased by "Delete my health information", exported live only. The app writes today with `saveShownScore` and past days with `saveScoreSnapshot`.
- **Changes past scores still have to follow** (`scoreChanges.ts`, `sync_state` key `scoreSnapshots.changes`): one entry per kind and day, no values. A delete adds its entry in its own transaction, and so do cleared sleep times (`sleepCleared`; it counts for 7 days) and a reading that is new on this phone. A corrected reading adds nothing, and neither does a pulled one before the account's first full pull is done (`firstFullPull.ts`; the app writes the key `firstFullPullKey`). Read with `readScoreChanges(db)` **before** the readings, weights, answers and check-ins; clear with `clearScoreChanges(db, seen)` after the past days and today's row are saved. A value that can't be read counts as every kind of change from `unreadableChangesDay`: keep to your own bounds. On this phone only, class `health`. An entry ends 7 days after it was added (`expireScoreChanges`, RF-272).
- **Setup answers** (`setup_answers`, version 20; RF-210, [design](../../docs/architecture/rf210-answers-sync.md)): the alcohol answer and the main focus, one live row per question. `createSetupAnswersRepository(db)`: `load()`, and `settleSetupAnswers(options)`, the one-time copy out of `onboarding_state` after a complete pull; it also turns the setup weight and close people into `periodic_answers` rows, and in the same transaction empties all four and sets the mark `setupAnswers.copied`. Later changes go through `onboardingRepository.saveState`'s `setupChoices`. `countHeldSetupAnswers(db)`: what still waits, for the sign-out check. Health data.
- **Weight from the health app** (`health_daily`, version 24; [architecture 5.3.4, H4](../../docs/architecture/architecture.md)): the weight columns of the server's table, one live row per day. `createHealthWeightRepository(db)`: `load()` (newest first), `settleReading(reading, options)` (saves the newest, empties older ones once `arePastDaysSaved`, makes a tombstone of one deleted in the health app; `null` when nothing could be read: only the clean-up) and `deleteWeight(day, options)` (keeps the day, never the number). A weight whose date is certainly too far ahead (`isSavedEarly`) gets `date_was_wrong` at the start of a reading, a typed one too, and it is sent (version 28, RF-286); in `load()` it is `dateWasWrong`. Nothing from the server takes that yes back; only deleting the weight does. Next to such a weight the newest real one stays until day 90 (RF-279). `putSyncRecords` has one exception to "queues nothing": it keeps the mark of a deleted weight when the server's tombstone arrives. Health data: erased, and exported only for days with a weight.
- **Review days** (`review_days`, version 20): one live row per `from_day`. `createReviewDaysRepository(db)`: `load()` (live rows, oldest first), `change(entry, options)` (saves the entry, deletes the rows that start later and, when it is the first change, writes the day from setup, all in one transaction), `settleReviewDay(options)` (the one-time copy of the setup day after a complete pull; an account with a review day keeps its own) and `removeRefused(ids)` (rows the server refused for good). `countHeldReviewDay(db)` and `countWaitingReviewDays(db)`: for the sign-out check. A setting: exported, kept by the health erase.
- **Focus `progressDays`** is no longer sent (RF-23 section 6); the local column stays at 0 and a pulled record without it stores 0.
- Nothing here talks to a network. Records leave the phone only through platform-sync, and the app runs that only after sign-in and with the health-data consent.

## Tests

`pnpm test` runs the migration runner and the key logic against real SQLite compiled to WebAssembly (`sql.js`) behind the same `SqlDatabase` interface. That build has **no SQLCipher**.

**Upgrades run on real SQLCipher files** (`src/encryptedUpgrade.test.ts`, `src/encryptedUpgradeStopped.test.ts`; helpers in `testing/sqlcipher`). The first run compiles the SQLCipher source that expo-sqlite ships, with the flags in expo-sqlite's own build file (about 8 s, kept in `node_modules/.cache`); nothing is downloaded. It needs a C compiler: on a Mac the Xcode command line tools, on Linux also the OpenSSL headers. Without one these tests fail and say what to install; they are never skipped. `openEncryptedDatabase` itself runs, on a connection to that SQLCipher instead of expo-sqlite's native module. Covered:
- every version, filled with invented rows (`testing/sqlcipher/inventedRows.ts`), to the newest and opened again, also when the app was killed and the last changes are only in the `-wal` file;
- a stop at every file operation of each step, with unsynced writes kept, lost, or half lost;
- a wrong key, a file from a newer version, and foreign keys.

**A new migration** needs its new columns in `inventedRows.ts`, and in `testing/sqlcipher/nothingLost.ts` any change it makes to rows that are already there and any row it adds. A test fails until both are done. Also test what a new column holds for old rows: these tests can't know the right value.

These tests don't cover expo-sqlite's native module, the keychain, Android's OpenSSL build (on a Mac), or how a phone's disk really behaves when the power goes.

## Must be tested on a device

The native side cannot be checked in CI or on a laptop. On a development build (Expo Go does not include SQLCipher), on one iPhone and one Android phone:

- [ ] First launch creates the key and database; `openEncryptedDatabase` resolves with migration `0 -> 1`.
- [ ] `PRAGMA cipher_version` returns a version (the fail-closed check passes).
- [ ] The database file pulled from the device (`xcrun simctl` container or `adb`) cannot be opened with plain `sqlite3` and does not show readable text.
- [ ] Second launch reuses the same key; data written before is still there.
- [ ] App update keeps the key and data; uninstall and reinstall starts empty (Android Keystore entries go with the app; iOS Keychain items can survive reinstall, so check what happens and decide with Hirao).
- [ ] With the device locked, a background task does not crash on the key read (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
- [ ] iPhone backups: the database folder is marked as excluded after a start, and a phone restored from a backup starts empty (RF-191).
- [ ] The key removed while the database stays (iPhone: Keychain item, Android: Keystore key): the "start again" screen shows. With the phone locked it never does.
- [ ] Android backups: `allowBackup=false`, and the secure-store backup rules are present after prebuild.

## Not done yet

- Repositories (typed read/write helpers per table), the other tables in section 5.1, and wiping the database and key for account deletion.
- Sync for the other tables (`checkins`, `food_days` and the weekly review tables queue and accept pulled records so far).
