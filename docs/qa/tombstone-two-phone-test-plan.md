# Two-phone tombstone test plan (architecture 5.3.5)

| | |
|---|---|
| Owner | Malik (QA) |
| Date | 3 December 2026 |
| Covers | Architecture 5.3.5 "Malik": delete a check-in, a food day, a WHO-5 answer and a focus on phone A; after sync, both phones and the server hold empty tombstones; neither export (phone #153, server `20261213100000`) contains them; a late edit from phone B brings nothing back |
| Sources | [Architecture 5.3.5](../architecture/architecture.md#535-tombstones-keep-no-content-the-server-and-the-rest-of-the-phone-2-dec-2026-hirao); Dr. Fatima's [receipt registration check](../compliance/receipt-registration-check-2026-12-02.md) 5 item 3 (tombstones out of both exports) and the Export privacy check R2; #151 (phone migration 9), #153 (phone export), Gunduz's tombstone steps 1 and 2 (branch `gunduz-tombstone-steps`, this round) |
| Waits for | Docker back; step 1 (server migration) applied to the local stack; step 2 (phone migration 10) in the dev build. Before step 1 the server run is **expected to fail** (that is the finding the plan exists to close) |

## 1. What "empty" means

A tombstone keeps only `id`, the natural key (`day` for check-ins, food days; `week_start` for focus; none for `periodic_answers`, `activities` or `health_numbers`, so their dates are content), `deleted`, `updated_at`, `device_id` (and `user_id` on the server). Every other column is null, or its empty default where it stays `NOT NULL` (`'{}'`, `0`). The checks treat null, an empty list and 0 as empty; `false` counts as content (a deleted check-in's "smoke free: no" is content).

## 2. Cases

| ID | Steps | Expected | Level |
|---|---|---|---|
| TS1 | Phone A saves a check-in (mood, tags, drinks, smoke-free, rested), a food day (photo, groups), a WHO-5 answer (score and items) and a focus (area, action, progress, dismissed areas); syncs | All accepted by the server | S, D |
| TS2 | Phone B syncs | B shows all four | S, D |
| TS3 | Phone A deletes all four; syncs. Two pushed as an older build would (with content), two as a build with migration 10 (nulls in `food_days.source`, `focus.pillar`, `focus.action`) | Server rows: `deleted = true`, no content, whatever the push carried (`tombstone_clear`); the null pushes are accepted (relaxed columns) | S |
| TS4 | Phone B syncs | B's pull returns the four as empty tombstones; B's screens no longer show them (Home, check-in history, food day, weekly review WHO-5, focus) | S (wire), D (screens), U (Gunduz: what B stores) |
| TS5 | Phone B, **offline before TS3**, edits the check-in (mood), the WHO-5 answer and the focus; then comes online and syncs | The server ignores the edits (`tombstone_wins`): still deleted, still empty; B's push answer hands back the tombstone, so B drops its edit; nothing reappears on A after A syncs | S, D |
| TS6 | Phone B replays its original insert of the food day from the outbox (reinstalled mid-sync) | Nothing comes back | S |
| TS7 | Server export (`export_user_data`, and Me → Export on a signed-in phone, server section) | None of the four; no row with `deleted` true at all; a live check-in from the same week is there | S, D |
| TS8 | Phone export on A and on B (Me → Export my data); pull the file while the share sheet is open (export test plan section 5); `pnpm --filter @tothe100/e2e export:check <file>` | No deleted row in `phone.tables` or `server.tables` (the checker now fails on one); live rows present | D + checker |
| TS9 | Checker unit cases | A tombstone (`deleted` 1 or true) in either section fails the file; live rows (0 / false) pass | U (`exportFile.test.ts`, in `pnpm test`) |
| TS10 | Step 2 on B's dev build: a pulled tombstone with null `source` is stored (no failed pull pass); A dev build from before step 2 fails that pull | As 5.3.5 "Order and dev phones": dev phones update or reinstall when step 1 is applied | D, U (Gunduz) |
| TS11 | The same run for an activity and a blood pressure (server-synced, no phone holds them yet; Gunduz relaxes their columns in step 1) | Same as TS3-TS7 for both | S |

Levels: **S** server half, automated (section 3); **D** two devices by hand on the local stack (section 4); **U** unit.

## 3. Server half, automated (S)

`apps/e2e/local-stack/two-phone-tombstones.sql`, run by `pnpm --filter @tothe100/e2e tombstones:local` (`apps/e2e/scripts/two-phone-tombstones.sh`). 25 pgTAP checks covering TS1-TS7 and TS11. As in pgTAP 16, "phone A" and "phone B" are one session with device ids `phone-a` and `phone-b`, through the real `sync_push`, `sync_pull` and `export_user_data`. It runs in one transaction that always rolls back, with a random throwaway user, so it can run on a stack people are using. The runner never starts, stops or resets the stack; it skips (exit 0) when Docker or the database is down, and fails with `REQUIRE_DATABASE=1`. `tombstoneScript.test.ts` (in `pnpm test`) keeps the script honest without a database: it always rolls back, its plan count equals its checks, and every table gets an insert from A, a delete from A, a late push from B, and a content check on the server row and on B's pull.

**Not run yet:** Docker is down on the Mac (status, decision 50 list), and step 1 is not merged. Result goes in Gunduz's PR or mine, with the commit.

## 4. Two devices by hand (D)

1. `supabase start` in `apps/backend` with step 1 applied; a dev build with step 2 on an iOS simulator (A) and an Android emulator (B), both pointed at the local stack and signed in to one test account (email code from Mailpit).
2. A: today's check-in, a food day by photo, the WHO-5 answers (weekly review), a focus. Sync on both (pull to refresh on Home). B shows all four (TS1, TS2).
3. B: airplane mode. Edit the check-in's mood and the focus (TS5 setup).
4. A: delete all four. Sync. Check on the server (Studio or `psql`): the four rows are deleted and empty (TS3).
5. B: airplane mode off, sync. B shows none of the four; A still shows none after its next sync (TS4, TS5).
6. Export on A and B; pull each file (export test plan section 5); run `export:check` on both (TS7, TS8). Also signed in, so the server section is in the file.
7. Record: date, commit, device names, pass or the failing step with what was seen.

## 5. Findings

| # | Finding | Owner | Status |
|---|---|---|---|
| TF1 | **The export checker didn't look for tombstones.** Fixed here: `exportFileProblems` fails a file with a deleted row in either section (TS9) | Malik | Fixed in this PR |
| TF2 | **Phone B's local copy can't be inspected on a device** (SQLCipher database, key in the Keychain). TS4's "what B stores" rests on Gunduz's migration-10 Vitest plus B's export (TS8). Suggestion: the dev-only debug screen could show, per synced table, the count of deleted rows with any non-empty content column (counts only, never values), so a device run can prove it | Sulaman, Gunduz | Suggestion |
