# @tothe100/backend

Supabase project files for To-the-100: Postgres schema, row-level security, the buddy shared
view, and export and deletion. There is no linked cloud project yet; everything here runs on a
local Supabase stack. See [architecture sections 5 and 8](../../docs/architecture/architecture.md)
and the [compliance doc](../../docs/compliance/compliance.md).

## Layout

| Path | What it is |
|---|---|
| `supabase/config.toml` | Local stack config. Ports are 5542x (not the CLI default 5432x) so it can run next to another local Supabase project. Storage and Realtime are off. |
| `supabase/migrations/` | Up migrations, applied in order by the Supabase CLI |
| `supabase/rollbacks/` | One `<migration>.down.sql` per migration. Not applied by the CLI; run by hand to roll back, and checked by `pnpm test` |
| `supabase/tests/` | pgTAP tests, run by `pnpm test` (or `supabase test db`) |
| `scripts/test.sh` | The package `test` script (see below) |

## What the schema does

- **Server-only tables** in `private`: `entitlements` and `ai_log_attempts` (see "Free AI log
  limit" below). Not synced, not in the Data API.
- **Synced tables** (architecture 5.2): `profile`, `consents`, `checkins`, `food_days`,
  `activities`, `health_daily`, `health_numbers`, `weekly_answers`, `periodic_answers`,
  `tobacco`, `extras`, `focus`, `score_snapshots`, `buddies`, `events`. Each has `id`,
  `user_id`, `updated_at`, `deleted` and `device_id` (architecture 5.3).
- **Only daily totals and user answers.** There are no columns for raw Health samples, photos,
  audio, OCR text or transcripts; a pgTAP guard fails if one is added.
- **Row-level security on every table**, locked to `auth.uid()`, for the `authenticated` role
  only. `anon` has no privileges on any table. Most tables get the same policies from one
  helper, `private.secure_user_table()`, so they cannot drift apart.
- **`updated_at` is set by the server** on every insert and update (trigger), whatever the
  client sends. Sync pull cursors use the server clock.
- **Consents and events are append-only.** A new consent decision is a new row; events are
  accepted only while the user's latest `product_improvement` consent is a grant.
- **Buddies.** `buddies` holds one row per direction (owner shares with buddy) with one switch
  per item (score, steps, check-in, focus), all off by default. Links are created by the future
  `invite` edge function, so users have no insert policy. Buddies read
  **`shared_status`**, a `security_invoker` view over `buddy_shared_status()`. That function is
  the only security-definer function in `public` (a guard test enforces this): it returns the
  last 7 days for owners who share with the caller, and returns `null` for any item whose switch
  is off **or** whose latest `buddy_sharing` consent for that item is not a grant. Buddies can
  never read the owner's base tables, so mood and other check-in answers stay private.
- **Table registry.** `private.user_data_tables` lists every table and user column.
  `export_user_data(uuid)` and `delete_user_data(uuid)` loop over it; both can be called only
  by `service_role` (edge functions). Guard tests fail if a public table, or any column
  referencing `auth.users`, is missing from the registry, so a new table cannot be left out of
  export and deletion.
- **Delete wins.** Every public table has a `tombstone_wins` trigger: an update of a row with
  `deleted = true` is ignored and returns the tombstone unchanged, so no late edit brings a
  deleted record back. Real deletes (account deletion, the 30-day purge) are unaffected. The
  per-day tables (`checkins`, `food_days`, `health_daily`, `extras`) are unique per day among
  live rows only (partial indexes `where not deleted`), so a deleted day can get a new record.
- **Sync RPCs** (security invoker, for `authenticated` only; architecture 5.3.1):
  - `sync_push(table, changes)`: up to 500 `{"op": "insert" | "update", "record": {...}}` for
    one table. Inserts create records made on the phone; updates change existing ones and never
    create a row (an update that matches nothing is returned as `dropped`). `user_id` is always
    the caller and `updated_at` the server clock, whatever the client sends. Each change runs in
    its own savepoint and is `accepted` (stored row), `rejected` (`conflict`, `invalid`,
    `forbidden`; never the database message) or `dropped`. `consents` and `events` take inserts
    only; `buddies` takes the owner's updates only.
  - `sync_pull(table, cursor, limit)`: the caller's rows changed after the cursor, oldest first
    by `(updated_at, id)`, tombstones included, up to 1000 per page, with `next_cursor` and
    `has_more`. Rows younger than 10 seconds are held back (settle window), because
    `updated_at` is the transaction start time and a slower transaction could still commit an
    earlier one; 10 seconds is above the 8-second API statement timeout.
  - `sync_table_mode(table)`: the list of synced tables and how each accepts pushes. A guard
    test checks it against every public table and its grants.
- **Second region.** Migrations contain no project URL, region or key. A second regional
  project (Azerbaijan, if the legal answer requires it) runs the same migrations unchanged; the
  app picks the backend URL from the user's region (architecture 8). There are no cross-project
  references.

## Check-in wire format (for the phone's check-ins repository)

The check-in record syncs through `sync_push('checkins', ...)` and `sync_pull('checkins', ...)`
like every other table: one JSON object per record, the table's own **snake_case** column names,
dates as `YYYY-MM-DD`. The phone maps them to its camelCase fields in its repository.

```json
{
  "id": "6f1c2a9e-1d6b-4b8e-9a51-0c3c3f7d2b10",
  "day": "2026-11-30",
  "mood": 4,
  "mood_tags": ["work"],
  "rested": 3,
  "drinks": 2,
  "smoke_free": null,
  "good_groups": ["vegetables", "fishSeafood"],
  "limit_answer": true,
  "limit_groups": ["sweetsPastries"],
  "extras": null,
  "deleted": false,
  "device_id": "ios-3f9a",
  "updated_at": "2026-11-30T19:04:12.123456+00:00"
}
```

| Field | Type | Values | `null` means |
|---|---|---|---|
| `id` | UUID string | made on the phone | (never null) |
| `day` | date | the user's local date of the check-in | (never null) |
| `mood` | integer | 1-5, the face the user tapped (Very low ... Very happy). Never inferred | not answered |
| `mood_tags` | string array | up to 10 ids from "What's affecting it?" (`work`, `sleep`, `family`, `health`, `money`, `other`) | not opened |
| `rested` | integer | 1-5, the morning rested faces | not answered |
| `drinks` | integer | 0-50 standard drinks (10 g). "3 or more" sends the stepper's real count | not answered, or not a drinker |
| `smoke_free` | boolean | `true` smoke-free, `false` "I slipped" | not answered, or not in quit mode |
| `good_groups` | string array | `vegetables`, `fruit`, `wholeGrains`, `beansLentilsSoy`, `nutsSeeds`, `fishSeafood`, `healthyOils`; `[]` = "None of these" | not answered |
| `limit_answer` | boolean | "Any of these today?" `true` Yes, `false` No | not answered |
| `limit_groups` | string array | `processedMeat`, `sugaryDrinks`, `friedOrFastFood`, `sweetsPastries`, `verySalty`. Only with `limit_answer: true`; `[]` = Yes, no chip yet | no chips |
| `extras` | string array | up to 12 camelCase ids (`waterGoal`, `sunscreen`, `timeOutdoors`, `sauna`, `mindfulMinutes`, `hobby`); `[]` = row shown, nothing chosen | row not shown or not answered |
| `deleted` | boolean | tombstone (delete wins) | (never null) |
| `device_id` | string | up to 64 characters | written before device ids existed |
| `updated_at` | ISO 8601 | **set by the server**; ignored on push | (never null on pull) |

Rules:
- **Unanswered is never "no".** Send `null` for a card that was blank or not shown; never `false`,
  `0` or `[]` for it. `[]`, `false` and `0` are real answers.
- **Push whole records** (every field, `null` included), so clearing an answer reaches the server.
- **Never send `user_id`**; pulled records never contain it. `updated_at` is the server's clock.
- Group ids are those in `tools/ai-eval/src/taxonomy.ts` (scoring spec 6.2). Arrays have no
  duplicates and no `null` elements.
- Invalid values come back as `rejected` with reason `invalid` (for example `drinks: 51`, an
  unknown group, `limit_groups` without `limit_answer: true`).
- One live check-in per user and day. Two phones that create the same day offline: the second
  insert is a `conflict` today; architecture 5.3.2 (PR #40) changes that to adopting it into the
  live row.

## Free AI log limit (server only)

Rule (snap-confirm 6, paywall 11): Free users get 3 AI logs per local day. A read counts when it
returns a result, even if the user discards it; a read that fails (vendor error, time-out,
dropped connection, "no food found", Cancel before the result) is refunded; lab reports never
count; Plus and family plan members have no limit.

- **Tables, in `private`** (not in the Data API, not synced, row-level security on with no
  policies, no grants to `anon` or `authenticated`): `private.entitlements` (plan per user, set
  only by the server; no row or an expired `valid_until` = Free) and `private.ai_log_attempts`
  (one row per vendor call allowed: user, local day, kind, plan, whether it counts, status,
  failure reason; **no photo, transcript, OCR text or result**). Both are in the registry, so
  export and deletion include them (the registry now has a `table_schema` column).
- **Functions, service role only** (the edge functions; app users cannot call them, so a modified
  app cannot refund itself or change its plan):
  - `ai_log_reserve(user_id, kind, time_zone)`: `kind` is `meal_photo`, `voice` or `lab_report`;
    `time_zone` is the phone's IANA name (`Europe/Berlin`, `Asia/Baku`, `Asia/Tokyo`; offsets
    and abbreviations are refused). Returns `{"allowed", "attempt_id", "plan", "counts",
    "local_day", "reason"}`; refused calls (`reason: "daily_limit"`) store nothing. Reserves for
    one user run one at a time (advisory lock), so two reads at 2 of 3 cannot both get the last
    slot.
  - `ai_log_finish(user_id, attempt_id, succeeded, failure_reason)`: `failure_reason` is
    `vendor_error`, `timeout`, `invalid_response`, `not_food`, `connection_lost` or `cancelled`.
    Final: a second call changes nothing, so a success cannot be refunded later.
  - `ai_log_quota(user_id, time_zone)`: `{"plan", "local_day", "daily_limit", "remaining"}`
    (`null` limit and remaining for unlimited plans) for the `quota` function, so the phone shows
    the limit sheet before the camera opens.
  - `set_entitlement(user_id, plan, valid_until)`: for `revenuecat-webhook` and the family group
    functions.
- **What `ai-extract` must do:** verify the session token and take the user id from it; call
  `ai_log_reserve`; if refused, answer "limit reached" (the phone shows the limit sheet, not an
  error); call the vendor; validate the response; call `ai_log_finish` **before** returning the
  result (failed, with the reason, on any error or `notFood`; succeeded otherwise); if the phone
  disconnects before the result, finish as `cancelled`. Choose the prompt and schema from `kind`:
  `lab_report` takes OCR text only (no image) and returns only lab fields, so labelling a meal
  photo as a lab report gives a modified app nothing.
- **Slots:** an attempt holds a slot when it succeeded, or while it is reserved and under
  2 minutes old (in flight). An older reservation means the function died and the phone got no
  result, so it stops counting.
- **Time zones:** the local day comes from the time-zone name the phone sends (travelling uses
  the local date). To stop a client from reaching extra days by switching time zones, Free users
  also have a ceiling of 6 counted reads in any 24 hours. Someone who stays in one time zone can
  never reach it.
- **Tests:** `supabase/tests/07_ai_log_quota.test.sql` (snap-confirm test cases 1, 3, 4, 4a, 4b
  and 5, paywall 11, Plus, family, expired Plus, time-zone boundaries, refunds) and
  `scripts/test-ai-quota-concurrency.sh` (two real sessions reserving the last slot at once; run
  by `pnpm test`).

## Run locally

Needs Docker (Docker Desktop, OrbStack or Colima) and the
[Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). No
Supabase account is needed.

```sh
cd apps/backend
supabase db start      # Postgres only: enough for migrations and tests
# or: supabase start   # full stack (API, Auth, Studio) on ports 55421-55429
supabase db reset      # re-create the database from supabase/migrations
pnpm test              # pgTAP tests + rollback check
supabase stop          # stop the containers (add --no-backup to drop the volume)
```

`pnpm test` (also run by `pnpm test` at the repo root):

1. Skips with exit 0 and a printed reason when the Supabase CLI, Docker or this project's local
   database is not available. This is what happens in the "Typecheck and test" CI job, which has
   no database. With `REQUIRE_DATABASE=1` a missing database is a failure instead.
2. Fails if the local database's applied migrations differ from `supabase/migrations` (run
   `supabase db reset`), or if a migration has no rollback script.
3. Runs each pgTAP file through `psql` inside the database container (no extra pg_prove image to pull) and fails on any `not ok`, error or unmet plan.
4. Runs every rollback script in reverse order, checks that nothing is left in `public` or
   `private`, re-applies every migration, then rolls the whole transaction back. The local
   database is unchanged afterwards.

## In CI

The "Database tests" job in `.github/workflows/ci.yml` installs the Supabase CLI (pinned
version), runs `supabase db start` (Postgres only; it applies every migration), then
`supabase test db` (pgTAP through pg_prove) and `bash scripts/test.sh` with `REQUIRE_DATABASE=1`
(migration match and rollback check). It needs no secrets and no hosted project.

## Rolling back a migration

Rollback scripts are run by hand, newest first, against the target database:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f supabase/rollbacks/<version>_<name>.down.sql
```

Each script also removes its row from `supabase_migrations.schema_migrations`. Scripts that drop
tables say so at the top: they **destroy the server copy** of that data. Synced records can be
pushed again by the phones, but consent history cannot, so dump `consents` first on any
environment with real users.

## Not yet verified or built

- **Not tested against a hosted project** (staging or production). No cloud project exists.
- **Not tested with real Auth sign-ins.** Tests set the JWT claims and the `authenticated` role
  directly, which is how PostgREST applies them, but no request went through the API gateway.
- **Rollbacks not tested on a copy of staging data** (PR checklist L), because there is no
  staging yet.
- **Edge functions** (`ai-extract`, `quota`, `invite`, `export-data`, `delete-account`,
  `revenuecat-webhook`) are not written. `delete-account` must also delete the auth user and the
  RevenueCat subscriber link.
- **Not modelled yet:** the `subscriptions` history and family groups (F14; only the resulting
  plan is in `private.entitlements`), quit-mode event history, display names for buddies, and
  the 5-buddy limit (to be enforced by `invite`).
- **Scheduled jobs** not built: purge of soft-deleted rows after 30 days, events older than
  13 months, purge of `private.ai_log_attempts` (proposed: after 35 days; only today and the last
  24 hours are needed for the limit). No quota reset job is needed: the limit is counted per
  local day.
- **Day boundaries.** `shared_status` uses the database's `current_date` (UTC), not the
  owner's local date.
- **Sync:** the RPCs rely on Supabase's 8-second statement timeout for API roles for the pull
  settle window; if that timeout is raised, raise the window with it. Two phones that create a
  record for the same day offline get a `conflict` for the second one; how the app resolves that
  is open. Tables with one row per user or week (`profile`, `tobacco`, `weekly_answers`,
  `focus`, `score_snapshots`) still count tombstones in their unique constraints. A phone whose
  cursor is older than the 30-day tombstone purge can miss deletes; a full re-pull rule is not
  built.
