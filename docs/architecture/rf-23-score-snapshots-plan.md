# RF-23 score snapshots: storage and sync plan

Gunduz, 14 Dec 2026. **Status: agreed by Hirao, 14 Dec 2026, with his decisions in section 10.** PR B merged (#332) and PR A merged (#342, the server migration, section 7); PR C (the writer, section 3) merged (#420). The Home trend, the first reader, merged (#423); What changed (How your score works 14.4, areas added and no longer counted) is in PR (Sulaman, 19 Dec); Past weekly reviews is next.

Register row: [RF-23](../process/review-findings-2026-12-05.md). Decisions: T-RS5 (storage and sync merge before any screen writes a new table, with a guard test over the sync, erase, export and unsynced-count lists), T-SP9 (RF-23 starts this sprint, storage and sync first), and the 12 Dec status check (drop `focus.progress_days` inside the RF-23 migration, not in its own PR). Readers: the Home trend (score display rules rows 6-8), What changed (Score info 14.4) and Past weekly reviews (`ReviewProgressEntry.tsx`).

## 1. What exists today

The server half is mostly there; the phone half is missing.

| Piece | State |
|---|---|
| `public.score_snapshots` | Exists since `20261128100300`: `day`, `score` 0-100, `measured_count` 0-11, `config_version`, `pillar_fractions jsonb` (object), sync columns. Owner RLS and the `(user_id, updated_at)` pull index from `private.secure_user_table`. Live-only unique index `score_snapshots_user_day_live_key (user_id, day) where not deleted` (`20261202100000`). |
| Server sync | Registered: mode `edit`, natural key `{day}` (`20261217100000`), so two phones writing the same day are rekeyed onto one row. Direct writes revoked (T-RS2, `20261224100000`): only `sync_push` writes. |
| Server tombstones | `score`, `measured_count`, `config_version` relax to nullable for tombstones (`*_live_check`); `pillar_fractions` empties to `{}` (`20261214100000`, pgTAP 19). |
| Server erase, export, account delete | In the registry with `erase_with_health = true` and `include_in_export = true` (pgTAP 14 lists it); account delete cascades. Export leaves tombstones out (`20261213100000`). |
| Buddy view | `buddy_shared_status()` already reads the score from `score_snapshots` (live rows only, last 7 days). |
| `platform-sync` | `score_snapshots` is in `syncTables`, so the wire is allowed; there is no wire record type. |
| Phone | **Nothing:** no local table, no repository, not in `appPullTables`, not in `localTableClasses`, nothing writes a snapshot. `useHomeView` passes `lastWeeklyScore: null`. |

So RF-23 is mainly a phone storage and sync job, plus one small server migration (a shape check and the `progress_days` drop).

## 2. The table

**Server: no new table.** One migration adds:

- `private.pillar_ids()`: the 11 pillar ids in one SQL function (`activity`, `food`, `smokeFree`, `fitness`, `healthNumbers`, `sleep`, `familyFriends`, `alcohol`, `body`, `mood`, `purpose`). `focus.pillar`'s check is replaced to use it (today the list is written out in `20261128100300`), so the two checks can't drift.
- `score_snapshots_pillar_fractions_check`: `private.valid_pillar_fractions(pillar_fractions)`, true when the object has at most 11 keys, every key is in `private.pillar_ids()`, and every value is a JSON number from 0 to 1. `{}` passes, so tombstones still pass. Today the column only checks "is an object", and the comment says "shape is checked by the app before sync"; the server should not trust that.
- A table comment that points here.
- No new index: the live unique key covers "this owner, this day" (buddy view, pull by day) and the pull index covers sync.

**Phone: new local table, migration 16 `create_score_snapshots`**, a copy of the server shape like `focus_days` (migration 13):

| Column | Type | Live row | Tombstone |
|---|---|---|---|
| `id` | TEXT primary key (uuid) | | kept |
| `day` | TEXT (ISO date) | not null | kept (natural key; a day is not health content) |
| `score` | INTEGER 0-100 | not null | null |
| `measured_count` | INTEGER 0-11 | not null | null |
| `config_version` | TEXT 1-16 chars | not null | null |
| `pillar_fractions` | TEXT (JSON object) | pillar id → fraction 0-1, measured pillars only | `{}` |
| `updated_at`, `deleted`, `device_id` | sync columns | | |

- Live-only unique index on `day where deleted = 0`, like the server.
- The tombstone trigger and its entry in `consts/tombstoneContent.ts` (architecture 5.3.5), so a tombstone on the phone keeps no score either.
- `localTableClasses.score_snapshots = 'health'`. That one line puts it in "Delete my health information" on the phone and in "Export my data" (`exportedLocalTables` is derived from the classes; live rows only).
- An unmeasured pillar is **absent** from `pillar_fractions`, not 0, so "Now counted in your score: {area}." (scoring spec 8) can tell the two apart.

## 3. How the phone writes and syncs it

**Repository** `platform-storage/src/scoreSnapshotRepository.ts` on `createSyncedTable` (natural key `day`), plus:

- `saveScoreSnapshot(day, result)`: upsert the live row for that day and queue it in the outbox in the same transaction. **Skipped** when the score is null (fewer than 6 pillars measured; Q1), when the health consent is off (the score isn't calculated then), or when nothing changed (same score, measured count, version and fractions). The last rule matters: the score is recalculated on every app open and every answer, and without it each recalculation would queue a push.
- `listScoreSnapshots(fromDay, toDay)`: live rows, for the Home trend and What changed.
- `latestSnapshotDay()`: for the backfill below.

**There is no backfill any more (RF-223).** [Scoring spec 8.1](../scoring/scoring-spec.md#81-past-scores-what-changes-them-and-what-doesnt) replaces what this plan says about it: a past day without a row stays empty.

**Wire record** in `platform-sync` (`ScoreSnapshotSyncRecord`, camelCase as for the other tables) and the adapter in `apps/mobile/src/sync/syncAdapters.ts`. `score_snapshots` joins `appPullTables` (after `focus_days`) and `healthEraseSyncTables`. Edit mode and the `{day}` rekey are already on the server, so two phones that save the same day end with one row, last write wins. That is fine because both phones calculate from the same synced inputs.

**When the phone writes (the writer, PR C):**
- After each recalculation (app open, saved answer, Health import), save **today's** row. It is rewritten during the day and is final once the day ends. This replaces "stored once at local midnight" (scoring spec 8), which a phone can't do reliably because the app is usually closed at midnight. The buddy view then shows today's running score, as it does now from the same table.
- On app open, **backfill** the days since `latestSnapshotDay()`, up to 7 days back, calculating each day as described in Q3. Without this, a week with the app unopened on review day has no weekly score. **Changed in PR C after Hirao's #420 review:** the missed days are the last 7 with no live row (so a failed backfill or a gap is filled on a later load), yesterday is scored again on each load (late Health; the areas of an answer changed since stay as stored, RF-219), past days wait for the weekly answers, and no past day on or before the Health import floor's day is written (an erased day is never rescored). Follow-ups: RF-113.
- Data entered for a past date recalculates and rewrites that day's row (scoring spec 10), **but only when the row's `config_version` is the current one**. A row from an older config is never rewritten (scoring spec 10: "keep old snapshots with their version"). The trend after a config change recalculates last week in memory (score display rules row 7) and stores nothing.
- The **weekly score** is not stored separately. It is read as the live row for the last day of the user's review week, so a change of review day needs no migration.

**Which "day".** The **check-in day** (04:00 to 03:59, `checkInDayFor`), the same day key as `checkins` and `focus_days`, so the score for a day includes a late-evening check-in (Q2).

## 4. Erase, export, account delete, sign-out

| Path | Server | Phone |
|---|---|---|
| Delete my health information | Already in the erase list (`erase_with_health`, pgTAP 14); the health epoch refuses an older phone's queued push (pgTAP 16). | `health` class: rows, outbox entries and pull cursor deleted with the other health tables. |
| Export my data | Already exported, live rows only (pgTAP 15). | `health` class → in `phone.tables`, live rows only. |
| Account delete | `on delete cascade` from `auth.users`. | The account wipe removes the whole database. |
| Sign-out warning | n/a | Pulled table, so its unsent rows are counted as `pending` from the outbox; it is not in `localOnlyRecordTables`. |
| Consent withdrawn | `sync_push` refuses health tables without the consent. | No score is calculated, so nothing is written. |

## 5. The T-RS5 guard

Most of the guard exists: `apps/mobile/src/sync/syncTableLists.test.ts` (RF-20: every local record table is pulled or counted as local only; every synced health table is erased), the `localTableClasses` test (every SQLite table has a class), and pgTAP 14 and 19 (registry and tombstone columns, server side). Its gap: a table the **server** syncs but the phone has no copy of (`score_snapshots` today) passes everything. Additions in PR B:

1. **Every server sync table is placed.** Each name in `platform-sync`'s `syncTables` is in `appPullTables` or in a new `serverOnlyTables` list with a reason: `activities`, `health_daily`, `extras` (F6, not on the phone yet), `buddies` (F14), `events` (write-only). Adding to that list needs a reviewer, like `notRecordTables`.
2. **Every pulled table is exported.** Each `appPullTables` entry is in `exportedLocalTables`.
3. **Score snapshots named explicitly**, like the health-numbers case: synced, pulled, erased, exported, not local-only.
4. **Server (pgTAP 31, below):** the registry row for `score_snapshots` (`erase_with_health`, `include_in_export`), `sync_natural_key = {day}`, mode `edit`, and the tombstone columns. A new table still can't join the registry without someone deciding its values (pgTAP 14).

## 6. Dropping `focus.progress_days` in the same migration

Unused since #284 (MF-19): the server stopped reading it in `20261216100000`, and the phone writes 0 and passes it through.

- **Server (same migration):** drop `focus_progress_days_check`, then the column. Redefine `private.tombstone_content_columns()` without `progress_days` in the `focus` entry (the current one is in `20261217100000`). `buddy_shared_status()` doesn't read it and keeps its `focus_progress_days` output name, which is the API. An older phone that still **sends** `progressDays` is fine: `sync_push` uses `jsonb_populate_record`, which ignores keys with no column.
- **Phone:** nothing is required. `toFocusSyncRecord` (`apps/mobile/src/sync/weeklySync.ts:173`) has stored 0 for a missing `progressDays` since #65, so a phone that pulls a focus row without it still stores 0. PR B stops sending `progressDays` and adds a test that a focus pull with no `progressDays` stores 0. The local column stays (default 0); see Q4.
- **pgTAP edits:** 03, 11, 19, 21 and 22 insert or read `progress_days` and are updated. `22_focus_days_two_phone_undo.test.sql:41` still pushes `"progress_days": 0`; it is kept as the "older phone still sends it" case (the push is accepted and the key ignored). pgTAP 31 checks the column is gone.
- **Rollback** re-adds `progress_days smallint not null default 0` with the 0-10 check and the deprecation comment, and restores the previous `tombstone_content_columns()`. Nothing is lost: every value written since #284 is 0.

## 7. Migration and rollback

Renamed on 16 Dec: the `20261228100000` migration slot and pgTAP 30 were taken that day by RF-82 (#339), so PR A uses `20261229100000` and pgTAP 31.

- `apps/backend/supabase/migrations/20261229100000_score_snapshots_shape_and_drop_progress_days.sql`: `private.pillar_ids()` and the `focus.pillar` check that uses it, `private.valid_pillar_fractions`, the check (added `not valid` then validated, in case a test row on staging has a bad shape), the table comment, the `progress_days` drop and `tombstone_content_columns()`.
- `apps/backend/supabase/rollbacks/20261229100000_score_snapshots_shape_and_drop_progress_days.down.sql`: drop the check and both functions, restore the written-out `focus.pillar` check, re-add the column and restore the previous function.
- Phone migration 16 `create_score_snapshots`. Phone migrations only move forward. A phone that goes back to an older build can't open the newer database: it asks the person to look for an update (since MOB-006, 31 Dec 2026) and keeps the data. Updating the app opens it again (existing behaviour).

## 8. Tests

- **pgTAP `31_score_snapshots.test.sql`** (renamed from 30, see section 7): the registry and sync values above; owner isolation (also in pgTAP 02) and no direct insert; `focus.pillar` and the shape check accept the same 11 ids (both from `private.pillar_ids()`); the shape check rejects an unknown pillar, a value above 1 or a string value, and accepts `{}` and a tombstone; push, pull and a two-phone rekey on the same day; a tombstone keeps no content; the health erase removes the rows and the export holds live rows only; `focus.progress_days` is gone and the buddy view still counts focus days; a push with `progress_days` in the record (an older phone) is accepted.
- **Vitest, `platform-storage`:** the repository (upsert by day, nothing queued when unchanged or when the score is null, a tombstone empties content), migration 16 on an empty database and on a migration-15 database, the class and the export, and the health erase removing rows and outbox entries.
- **Vitest, `platform-sync` and `apps/mobile`:** the wire record round trip; `appSync.test.ts` pull order; the T-RS5 guard additions in section 5; `twoPhoneHealthErase` already names the table; a focus pull with no `progressDays` stores 0.
- **Not runnable today:** Docker is not running, so pgTAP can't run on 14 Dec, and staging still waits for the founder's database password. pgTAP has to pass locally before PR A merges (T-RS11: the PR says whether pgTAP ran locally or only in CI). The migration is applied to staging only after the password arrives (EU staging fallback: January). **16 Dec:** pgTAP ran locally with Docker for PR A: 33 files, 824 assertions pass (pgTAP 31: 32), and the rollback check passes; staging still waits for the password.

## 9. PR split and dates

Target from the sprint plan: **PRs open by 23 Dec**. Dates agreed with Hirao on 14 Dec. At most two open PRs each (T-SP3), so each PR opens when a slot is free.

| PR | Contents | Needs | Open | Merge |
|---|---|---|---|---|
| **B. Phone storage and sync** (first) | Phone migration 16, repository, tombstone entry, class, wire record, adapter, `appPullTables`, guard additions, `progressDays` made optional. No screen changes. | Plan agreed | Thu 17 Dec | by Tue 22 Dec (Hirao) |
| **A. Server migration** | Section 7 migration and rollback, pgTAP 31, edits to pgTAP 03, 11, 19, 21 and 22, `apps/backend/README.md`. | Docker for pgTAP | Mon 21 Dec | by Wed 23 Dec |
| **C. The writer** | `saveScoreSnapshot` after each recalculation and the 7-day backfill (section 3). Writes data only, so it comes after A and B (T-RS5). | A and B merged | early January | with Sulaman's Home trend (T-SP9) |

B goes first because it doesn't need Docker; A no longer depends on B. The trend, What changed and Past weekly reviews (reading) stay with Sulaman in January.

## 10. Hirao's decisions (14 Dec 2026)

The open questions as written on 14 Dec, with Hirao's answers.

- **Q1. Days with no number.** **Decided: store a row only when the score has a number; `score` stays `not null`.** "Building your score" days have no row.
- **Q2. Which day.** **Decided: the check-in day** (`checkInDayFor`, 04:00 boundary), as `checkins` and `focus_days`. Kataoka updates scoring spec 8 ("local midnight") to match.
- **Q3. Backfill.** **Decided: yes, up to 7 days.** Each missed day is calculated by passing that day's end as `now`, with check-ins, food and Health data cut off at that day, onboarding answers and the profile at their current value, and periodic answers at the latest one on or before that day. This is an accepted approximation (a birth year or onboarding answer changed since then is not rolled back) and gets a code comment saying so. **PR C is gated on a test that a backfill of today equals today's live score.**
- **Q4. Local `progress_days`.** **Decided: keep the phone column** (default 0, unused). No SQLite table rebuild in this work.
- **Q5. Buddy view "today".** **Decided: not in RF-23.** `buddy_shared_status()` picks days by the server's UTC `current_date` while rows use the owner's check-in day. New register row [RF-104](../process/review-findings-2026-12-05.md) (P2, Gunduz), planned after F14 testing.
- **Q6. Tester build.** **Answered: no tester APK went out**, so no build syncs with a hosted backend and A does not wait on testers.
