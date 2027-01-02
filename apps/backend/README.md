# @tothe100/backend

Supabase project files for To-the-100: Postgres schema, row-level security, the buddy shared
view, and export and deletion. There is no linked cloud project yet; everything here runs on a
local Supabase stack. See [architecture sections 5 and 8](../../docs/architecture/architecture.md)
and the [compliance doc](../../docs/compliance/compliance.md).

## Layout

| Path | What it is |
|---|---|
| `supabase/templates/sign-in-code.html` | The sign-in email (RF-107): shows the 6-digit code the app asks for. `config.toml` uses it for both `magic_link` (existing users) and `confirmation` (new users); `scripts/check-release-config.sh` fails if either loses `{{ .Token }}`. **Hosted projects** (staging, production, every region) need the same subject and body in Dashboard > Authentication > Emails for Magic Link and Confirm signup, checked when the project is set up and at each launch checklist review; `scripts/check-launch.sh` refuses a project where either lost the code. English only for now. |
| `supabase/config.toml` | Local stack config. Ports are 5542x (not the CLI default 5432x) so it can run next to another local Supabase project. Storage and Realtime are off. |
| `supabase/migrations/` | Up migrations, applied in order by the Supabase CLI |
| `supabase/rollbacks/` | One `<migration>.down.sql` per migration. Not applied by the CLI; run by hand to roll back, and checked by `pnpm test` |
| `supabase/tests/` | pgTAP tests, run by `pnpm test` (or `supabase test db`) |
| `supabase/functions/` | Edge functions `ai-extract` and `quota` (Deno), shared code in `_shared/`, one `deno.json` for both |
| `scripts/save-restored-stamps.sql`, `scripts/check-restore.sql` | Used only when a backup is restored (see "Restoring a backup") |
| `scripts/rehearse-restore.sh` | Rehearses "Restoring a backup" on the local stack, in two databases of its own, without phones. Run by hand |
| `scripts/test-server-restore.sh` | The same with two phones that come back, in two runs at the same time: with the whole old database, and with none of its tables with answers. Each run starts, empties and removes a stack of its own (`pnpm --filter @tothe100/backend test:restore`; CI job `restore-rehearsal`). `scripts/test-server-restore-refusals.sh` proves it refuses any other stack |
| `scripts/test-pgtap-run.sh` | What `scripts/test.sh` counts as a failed pgTAP file (RF-297): any psql error, a lost connection included. Needs no Docker; `scripts/test.sh` runs it first |
| `scripts/test-long-input-checks.sh` | `check-naming.sh` and `check-release-config.sh` give the right answer on lists and files longer than a pipe holds (RF-331). Needs no Docker; `scripts/test.sh` runs it first |
| `scripts/test.sh` | Database tests, run by the package `test` script (see below) |
| `scripts/test-functions.sh` | Deno check, lint and tests of the edge functions, run by the package `test` script |

## What the schema does

- **Server-only tables** in `private`: `entitlements` and `ai_log_attempts` (see "Free AI log
  limit" below). Not synced, not in the Data API.
- **Synced tables** (architecture 5.2): `profile`, `consents`, `checkins`, `food_days`,
  `activities`, `health_daily`, `health_numbers`, `weekly_answers`, `periodic_answers`,
  `tobacco`, `extras`, `focus`, `focus_days`, `score_snapshots`, `setup_answers`, `review_days`,
  `people_time`, `buddies`, `events`,
  `user_settings`. Each has `id`,
  `user_id`, `updated_at`, `deleted` and `device_id` (architecture 5.3).
- **Only daily totals and user answers.** There are no columns for raw Health samples, photos,
  audio, OCR text or transcripts; a pgTAP guard fails if one is added.
- **Row-level security on every table**, locked to `auth.uid()`, for the `authenticated` role
  only. `anon` has no privileges on any table. Most tables get the same policies from one
  helper, `private.secure_user_table()`, so they cannot drift apart. pgTAP guards (RF-68) fail
  when a policy drops the `user_id = auth.uid()` check, when a new hand-written policy appears,
  or when `anon` can execute any function in `public`.
- **`updated_at` is set by the server** on every insert and update (trigger), whatever the
  client sends. Sync pull cursors use the server clock.
- **Consents and events are append-only.** A new consent decision is a new row; events are
  accepted only while the user's latest `product_improvement` consent is a grant.
- **Buddies** (F10, `docs/architecture/f10-family-plan.md`). `buddies` holds one row per direction
  (owner shares with buddy) with one switch per item (score, steps, check-in, focus), all off by
  default. It is not synced: no app role can write it, and a person reads only their own active
  rows, so nobody sees another person's switches or that a link ended. Their own active row still
  shows the other person's account id (`buddy_user_id`); F10 PR 3 removes app users' direct read of
  `buddies` when `family_overview()` replaces it. When an active row ends or is deleted, a trigger ends the opposite row in the same transaction. Ended rows are purged after
  30 days. The functions that create links and change switches come in the next F10 PRs; until
  then the only write path for users is `leave_buddy_link`. Buddies read
  **`shared_status`**, a `security_invoker` view over `buddy_shared_status()`, one of the few
  security-definer functions in `public` (guard test 01 lists them). It returns one row per link
  that has something to show: the caller's **own** link id, the last of the 7 days, the newest
  score in them, and the last day's check-in (true or null, never false) and focus days. An item is
  null when its switch is off **or** the owner's latest `buddy_sharing` consent **for that link and
  item** is not a grant at the required version. Focus days are shown only for the areas in
  `private.shareable_focus_areas()`. Steps are Part 2. Buddies can never read the owner's base
  tables, so mood and other check-in answers stay private.
- **Sharing consent** (migration `20270104100100`). `consents.buddy_link_id` names the owner's own
  link; it is required for `buddy_sharing`, null otherwise, and has no foreign key, so the decision
  outlives the link. After the link is purged, the id shows only that each decision was about one
  separate link, not who the buddy was. Versions end in the language (`1.0-en`, `-az`, `-ja`) and are read by
  `private.buddy_consent_major()`, not `consent_major()`. The required major is one row in
  `private.consent_floors` (`buddy_sharing`, `all`), changed through `set_consent_floor` like the
  health floors; `seed.sql` lowers it to 0 locally. **A stored health "no" turns every sharing
  switch of that person off** and writes a "no" for each item that was on
  (`stop_sharing_on_health_no`), so sharing never starts again by itself (one whose order
  is not known writes none, see below).
- **Which consent decision counts** (RF-226, architecture 5.3.13; migration `20270112100000`, pgTAP 47). The latest
  `decided_at` counts, and `private.limit_decided_at` sets that place when a decision is stored. A "yes" beats another
  phone's "no" only if that phone had already received the "no": its `made_after` (how far it had downloaded `consents`) is
  at or after the arrival (`updated_at`) of the "no". Two
  answers from one phone (`device_id`) are ordered by its `phone_decided_at`. Otherwise the "no" counts, and the row stored
  second names the other one in `order_unknown_with`. A health "no" counts against an AI "yes" as well. No clock decides between two phones. A decision without it (an older app) follows the time rules of
  `20270108100000`. **A health "no" that names a health "yes"** turns the sharing switches off too, but writes no sharing "no"; its
  `sharing_stopped` lists what it switched off (`[{"link_id", "item"}]`, `[]` if nothing was on). Nothing else is deleted or
  ended because of it, except product events after a "no" to product improvement. The server sets `order_unknown_with` and
  `sharing_stopped` and ignores what a phone sends. What a phone sends in a consent record:

  | Field | Value |
  |---|---|
  | `made_after` | The time in the phone's `consents` cursor when the person answered: the part before the comma, **unchanged, with all six decimals**. A JavaScript `Date` drops three of them, and the "yes" then loses. `null` if nothing was downloaded. A value in the future counts as none received |
  | `phone_decided_at` | ISO 8601, the phone's clock at the answer, moved if needed to stay after this phone's earlier answers. Without it the rule isn't applied |

  Both are text columns: an unreadable value (the whole cursor, a word, a date alone) is stored as `null` and never refuses the
  decision. Unreadable means not received, so the "no" counts.
- **Locks.** Anything that changes a link or a switch calls `private.lock_people(...)` first, with
  both people for a link and one for a switch, and reads again after it. Two-session test:
  `scripts/test-buddy-locks.sh`.
- **Health-consent versions and floors** (architecture 13.4; Dr. Fatima's ruling of 1 Dec 2026,
  C1-C7; migration `20261208100000`). Health versions are `{major}.{minor}-{market}`, markets
  `public.consent_markets()` = `eu`, `uk`, `us`, `jp`, `az`, `ww`. `consent_major()` and
  `consent_market()` parse them; dated rows (`2026-11-29-eu`, `-default` = `ww`) are major 0;
  anything else parses to null. `health_consent_ok()` is true only when the caller's latest
  `health_processing` decision is a grant, parses, reaches `private.consent_floors` for its market,
  and that market is the caller's `user_settings.consent_market` (no settings row: false).
  `consents.language` (`en`, `az`, `ja`) is required on health rows of major 1 or more.
  `user_settings` holds the market and the sync columns only (a pgTAP column allow-list keeps it
  that way) and syncs without the health consent. Floors change only through
  `private.set_consent_floor(...)` (service role or a reviewed migration; lowering needs
  `approved_by`), which writes the append-only `private.consent_floor_changes`; direct writes fail
  even for the owner. The migration seeds every floor at 1; `supabase/seed.sql` (local only, loaded
  by `supabase start` and `db reset`) lowers them to 0 so major-0 development texts work.
  `health_consent_floors()` is what the phone fetches.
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
- **Tombstones keep no content** (architecture 5.3.5, Dr. Fatima R2;
  `20261214100000_tombstone_content.sql`, test `19_tombstone_content.test.sql`). A
  `tombstone_clear` trigger (before insert or update, between `set_updated_at` and
  `tombstone_wins`) empties every content column of a row that is or becomes a tombstone, on
  every synced table with content. The column list is `private.tombstone_content_columns(table)`
  (column -> empty value: null, `{}` or 0). A tombstone keeps `id`, `user_id`, its natural key,
  `deleted`, `updated_at` and `device_id`. Content columns with no honest empty value are
  nullable, with `check (deleted or <column> is not null)` so a live row still needs them:
  `food_days.source`, `periodic_answers.answer_type`, `answered_on` and `value`, `focus.pillar`
  and `action`, the day and kind of `activities` and `people_time`, and the NOT NULL content of
  `health_numbers`, `score_snapshots` and `tobacco`. **Pulled tombstones can carry null in those columns.** The guard test
  classifies every column of every public table (sync, natural key, content, or kept with a
  reason), so a new column must be placed before the tests pass.
- **Sync RPCs** (security invoker, for `authenticated` only; architecture 5.3.1):
  - `sync_push(table, changes)`: up to 500 `{"op": "insert" | "update", "record": {...}}` for
    one table. Inserts create records made on the phone; updates change existing ones and never
    create a row (an update that matches nothing is returned as `dropped`). `user_id` is always
    the caller and `updated_at` the server clock, whatever the client sends. Each change runs in
    its own savepoint and is `accepted` (stored row), `rejected` (`conflict`, `invalid`,
    `forbidden`; never the database message) or `dropped`. `consents` and `events` take inserts
    only. `buddies` is not synced and is refused (F10).
  - `sync_pull(table, cursor, limit)`: the caller's rows changed after the cursor, oldest first
    by `(updated_at, id)`, tombstones included, up to 1000 per page, with `next_cursor` and
    `has_more`. Rows younger than 10 seconds are held back (settle window), because
    `updated_at` is the transaction start time and a slower transaction could still commit an
    earlier one; 10 seconds is above the 8-second API statement timeout. `held_back` is true
    when such younger rows exist, so the pull is not the whole table yet (RF-111); the app
    settles an onboarding copy only after a pull with `has_more` and `held_back` both false.
    The cursor is `<updated_at>,<id>,<deletes known up to>` in UTC (RF-261, migration
    `20270120100000_cursor_deletes_known.sql`, test 55). It is expired only when both times are over
    29 days old; a cursor of two parts, from before that migration, is still accepted.
    **Deploy this migration before an app build with the phone part of RF-261**: that build
    downloads every table once more after its update, and the older `sync_pull` can't finish a
    long one.
  - **Limits (RF-278, migration `20270130100000_date_and_row_limits.sql`, test 65):** a day outside 1 January 1969 to
    400 days ahead, and a new row above 50,000 for one person in one table (`private.max_rows_per_table()`; not for
    `consents`), are `rejected` as `invalid`. Why and what still works: architecture 5.3, "Limits on the server".
  - `sync_table_mode(table)`: the list of synced tables and how each accepts pushes. A guard
    test checks it against every public table (except `buddies`) and its grants.
  - Both RPCs refuse every table except `consents`, `user_settings` and `events`
    (`sync_table_needs_health_consent`) with the error `consent_required`, SQLSTATE `PT403`
    (HTTP 403), while `health_consent_ok()` is false. `platform-sync` maps it to the
    non-retryable `consentRequired` (the pass stops, nothing is parked) and pushes and pulls
    `consents` before every other table, so a new grant or a withdrawal always gets through.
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
  "done_at": "2026-11-30T19:04:10.000Z",
  "sleep_start": "2026-11-29T22:10:00.000Z",
  "sleep_end": "2026-11-30T06:30:00.000Z",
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
| `drinks_seen` | integer | only on push, together with `drinks`: the number this phone was showing before the change (RF-267). `-1` = none; `-2` = a row sent again after a restore. Sent since phone migration 32 (RF-312) | always, in every answer; not in the export |
| `drinks_from_log` | boolean | `true` = a confirmed log filled in `drinks` (RF-312, migration `20270201100000`, pgTAP 68). Counts only together with `drinks_seen`. Sent since phone migration 32 | the person's own answer, a number from an older app, or no number |
| `drinks_by` | string | `device_id` of the phone that gave `drinks`. **Set by the server**; ignored on push | no number, or from an unknown phone; not in the export |
| `smoke_free` | boolean | `true` smoke-free, `false` "I slipped" | not answered, or not in quit mode |
| `good_groups` | string array | `vegetables`, `fruit`, `wholeGrains`, `beansLentilsSoy`, `nutsSeeds`, `fishSeafood`, `healthyOils`; `[]` = "None of these" | not answered |
| `limit_answer` | boolean | "Any of these today?" `true` Yes, `false` No | not answered |
| `limit_groups` | string array | `processedMeat`, `sugaryDrinks`, `friedOrFastFood`, `sweetsPastries`, `verySalty`. Only with `limit_answer: true`; `[]` = Yes, no chip yet | no chips |
| `log_good_groups`, `log_limit_groups` | string arrays | only on push: the groups of a **new log only**. Added to `good_groups` and `limit_groups`; a limit group sets `limit_answer: true`, also over `false`. Sent twice: no difference. Sent since phone migration 32 | always, in every answer; not in the export |
| `extras` | string array | up to 12 camelCase ids (`waterGoal`, `sunscreen`, `timeOutdoors`, `sauna`, `mindfulMinutes`, `hobby`); `[]` = row shown, nothing chosen | row not shown or not answered |
| `done_at` | ISO 8601 | when Done was tapped, from the phone (architecture 5.3.4 decision 9; migration `20261207100000`). Not before 2026 | not done (or saved by an app without the column) |
| `sleep_start`, `sleep_end` | ISO 8601 | when the person fell asleep and woke up, **confirmed by them**; never a suggestion or a Health record (migration `20270108200000`, pgTAP 43). Both or neither; end not before start; at most 25 hours; ends within a day of `day` in UTC | not confirmed, or cleared |
| `sleep_only_if_empty` | boolean | only on push: `true` = save the two times only if the account has none for that night (RF-227, times from before they synced). Then send only `id`, the two times and this | always, in every answer; not in the export |
| `sleep_cleared` | boolean | `true` = the person removed the times this night had, so older ones don't come back (RF-227). The server sets it when saved times are emptied. A phone sends `true`, with empty times, for a night that was cleared: after a restore the server may have lost the night (RF-231). `false` is ignored; only new times take the mark away | otherwise; not in the export |
| `deleted` | boolean | tombstone (delete wins) | (never null) |
| `device_id` | string | up to 64 characters | written before device ids existed |
| `updated_at` | ISO 8601 | **set by the server**; ignored on push | (never null on pull) |

Rules:
- **Unanswered is never "no".** Send `null` for a card that was blank or not shown; never `false`,
  `0` or `[]` for it. `[]`, `false` and `0` are real answers.
- **Push only what the person changed**, with `id` and `day` (RF-312; the app does this from the phone part on, older apps send the
  whole record). Left out, the server keeps what it has; an unchanged answer sent along replaces a newer one from another phone.
  A cleared answer goes as `null`. What goes together: `limit_answer` with `limit_groups`, `mood` with `mood_tags`, the three
  drinks fields (below), and the two sleep times, both `null` when cleared (RF-210 part S).
- **A change that comes only from a log never names `good_groups`, `limit_answer` or `limit_groups`.** It sends the new groups in
  `log_good_groups` and `log_limit_groups`. A list that is named first replaces the stored one, and then the log's groups are added.
- **Drinks from two phones** (RF-267, RF-312, pgTAP 54 and 68): a number above 0 from another phone is lowered or cleared only
  when `drinks_seen` is that number, or `-2`. Otherwise the higher number stays, with its mark or none, and the answer to the
  push has it. Leaving `drinks_seen` out means "not seen". A phone can always change its own number.
- **Always push `drinks`, `drinks_seen` and `drinks_from_log` together**, the mark also when it is `null`: a field left out keeps
  its stored value, so the old mark would stay next to the new number. A tap on the number that a log gave is a change too: with the
  mark `null` it also replaces a lower number that another phone's log gave meanwhile. An empty number that showed none replaces nothing.
- **A number from a log never replaces an own answer that is equal or higher.** A lower own answer, also "None", gives way only if
  the phone with that answer, or the one with the log, had not seen the other's number. The server never adds two numbers.
- **Never send `user_id`**; pulled records never contain it. `updated_at` is the server's clock.
- Group ids are those in `tools/ai-eval/src/taxonomy.ts` (scoring spec 6.2). Arrays have no
  duplicates and no `null` elements.
- Invalid values come back as `rejected` with reason `invalid` (for example `drinks: 51`, an
  unknown group, `limit_groups` without `limit_answer: true`).
- One live check-in per user and day. Two phones that create the same day offline: the second
  insert is a `conflict` today; architecture 5.3.2 (PR #40) changes that to adopting it into the
  live row.

## Buddy check-in done and older app builds (RF-93)

Since F10 (`20270104100100`) "not done" below means the buddy gets **nothing** for the check-in (null, or no row), never
an explicit "not done", and only the last day is returned.

Since RF-17 (#237, migration `20261219100000_buddy_checkin_done`) `buddy_shared_status()` reports
a check-in as done only when the owner's row has `done_at` set, that is after the owner taps Done.
Before #237 any live check-in row for the day counted as done, so a buddy saw "done" as soon as
the first answer was saved. The rule runs on the server, so the buddy's app version does not
matter; only the **owner's** app version does.

| Owner's build | What the buddy sees |
|---|---|
| From #83 (30 Nov 2026, `done_at` syncs) onwards. Every internal test build is in this group | Not done while answers are saved; done after Done is tapped and synced; not done again if the owner clears the last answer (which clears `done_at`) |
| Before #83 | **Never done**, even after Done is tapped: these builds never send `done_at`. Not a bug in #237; the fix is to update the app |

Other cases that are expected, not new bugs:
- **Done tapped but not synced yet** (offline, or before the next sync): the buddy sees not done
  until the push lands.
- **An older phone and a newer phone on one account:** a push only writes the columns it sends,
  so an edit from a build before #83 leaves `done_at` as the newer phone set it.
- **Days synced before #83:** they have `done_at = null` on the server and show as not done.
  They are older than the 7-day buddy window, so nobody sees them now.

pgTAP `25_buddy_checkin_done` covers the server side. Rollback
(`supabase/rollbacks/20261219100000_buddy_checkin_done.down.sql`) restores the old "row exists"
rule, which brings back the RF-17 privacy leak; use it only together with a fix.

## Food days over sync

`food_days` (AI meal results the user confirmed) syncs like check-ins: `sync_push('food_days')`
and `sync_pull('food_days')`, one live row per user and day (natural key `{day}`), wire fields
`day`, `good_groups`, `limit_groups`, `source` (`tap`, `photo`, `voice`). The phone queues the
record in the same transaction as each confirmed log (an insert for the day's first log, an
update after that) and pulls `food_days` on every pass.

**`alcohol_grams` and `log_count` stay on the phone** (Hirao's note; decided here, no
migration). They only feed the Drinks card's "From your logs" line on the phone that took the
log, and the Alcohol answer itself syncs in `checkins.drinks` once the user confirms it. Syncing
them would need a sum across phones that a last-write-wins record cannot give. A pulled record
keeps the local values; a pulled record that replaces a local one for the same day takes them
over. The phone also marks a day on which another phone logged (`logged_on_other_phone`, RF-157); that
mark never leaves it either.

**Two phones, one day** (RF-267; migration `20270119100000_several_phones.sql`, test `54_several_phones.test.sql`):

- `several_phones` (boolean, never null): more than one phone logged this day. The server sets it when an update of a live
  day names another `device_id` than the stored row, and never takes it back while the day lives. What a phone sends in it is
  ignored. It is in every answer, every download and the export. A deleted day loses it.
- `good_groups` and `limit_groups` of two versions of a live day are joined, each group once. A new day after a delete starts
  empty. The check-in's food answers, which scoring prefers, are not joined.
- Live days from before the migration start as `true`, without a new `updated_at`.

## Weekly review over sync

`weekly_answers`, `periodic_answers` and `focus` sync like check-ins. The platform-storage
repositories queue every save and delete (a tombstone) in `sync_outbox` in the same transaction,
and implement the sync store functions; `createAppSync` creates them and pulls the three tables
(`apps/mobile/src/sync/weeklySync.ts` has the wire records and pull checks). Every column of the
three local tables syncs; none is local only. `weekly_review_state` (drafts, "WHO-5 skipped this
month" and the like) never leaves the phone (weekly review Build notes, gap 2). Natural keys:
one live `weekly_answers` and one live `focus` row per `week_start` (rekeyed on the server, a
pushed local row replaced on pull); `periodic_answers` has none.

Server side (Hirao's weekly review data decisions, architecture 5.3.4):
- `20261205100000_weekly_answers_completed_at.sql` (decision 5): `weekly_answers.completed_at`,
  when "Save my week" was tapped. Test `10_weekly_answers_completed_at.test.sql`.
- `20261206100000_weekly_review_sync.sql` (decisions 4 and 8): typed weight is a
  `periodic_answers` row with `answer_type 'weight'`, in kg, 20-400 (converted from lb on the
  phone, in code); `focus.progress_days` goes to 10; `public.focus_week_max_days()` (10) and
  `buddy_shared_status()` shows the owner's latest live focus that started on or before the day,
  at most 10 days back (one row per day). Test `11_weekly_review_sync.test.sql` (round trip of
  all three tables, weight range, 10-day focus, an all-null week with `completed_at` and its
  rekey, delete wins, buddy focus for a 4-day and a 10-day week). Rollback deletes the server's
  typed weights and caps progress above 7 at 7 (the old checks cannot hold them); phones keep
  their copies.
- `20261229100000_score_snapshots_shape_and_drop_progress_days.sql` (RF-23): `focus.progress_days`
  is dropped (unused since `20261216100000`, which counts focus days from `focus_days`). An older
  phone that still sends `progress_days` is accepted; `sync_push` ignores keys with no column.
  `buddy_shared_status()` keeps its `focus_progress_days` output. See "Score snapshots" below.

## Score snapshots over sync

`score_snapshots` holds one live row per check-in day with the score the phone calculated
(`score` 0-100, `measured_count` 0-11, `config_version`, `pillar_fractions`). Plan:
[rf-23-score-snapshots-plan.md](../../docs/architecture/rf-23-score-snapshots-plan.md). Edit mode,
natural key `{day}`, so two phones that save the same day end with one row; health data (consent
gate, "Delete my health information", export of live rows only); a tombstone keeps only the day.

`20261229100000_score_snapshots_shape_and_drop_progress_days.sql` (RF-23 PR A):
- `private.pillar_ids()`: the 11 pillar ids in one place. The `focus.pillar` check uses it.
- `private.valid_pillar_fractions(jsonb)` backs `score_snapshots_pillar_fractions_check`: an
  object whose keys are known pillar ids and whose values are JSON numbers from 0 to 1. An
  unmeasured pillar is absent, not 0. `{}` passes (tombstones). Security definer, because the
  writing role has no usage on `private`.
- Drops `focus.progress_days` and its tombstone entry (above).

Test `31_score_snapshots.test.sql` (registry and sync values, sync-only writes, the shape check
and the focus check on one id list, two-phone rekey, tombstone, pull, isolation, export, health
erase, the dropped column and an older phone's push). The rollback re-adds `progress_days` as 0
on every row (every value written since #284 is 0) and puts back the older checks.

## The weight from the health app over sync

`health_daily` syncs only its weight columns for now (architecture 5.3.4, H4): the phone names `weight_kg` and
`weight_deleted`, so the other columns stay as they are. `weight_deleted` = the person deleted that day's weight in the
app. Migration `20270113100000_health_weight_deleted.sql` keeps it true whatever a phone sends, and the day never has a
weight again, also when a phone deletes the whole row; the health erase and the account deletion remove it. Not in the export, not for buddies. The server goes
live before phone migration 24. Test `48_health_weight_deleted.test.sql`.

**Rollback:** it refuses while the server has a mark. Once any phone has phone migration 24, a passed check isn't enough: a
phone that deleted a weight while offline still holds its mark, and after the rollback the weight can return. From then on,
write a new migration instead.

**A weight with a wrong date** (RF-286; migration `20270131100000_weight_date_was_wrong.sql`, test
`66_weight_date_was_wrong.test.sql`): `health_daily.date_was_wrong` and `periodic_answers.date_was_wrong` (typed weights only)
are true when the weight was certainly saved before its own day; otherwise null. The phone sends it. The server sets it too, on
a weight with a number that arrives more than 14 hours before its day begins in UTC. A trigger keeps it true for that row,
whatever a phone sends or leaves out, and empties it on a deleted row, a weight deleted in the app and any other answer. In the
export, not for buddies. The server goes live before the phone part. The rollback doesn't refuse, but run it only before anyone
outside the team uses the app: the low-weight protection needs the mark (see the file).

## The day a reading got its date

`health_numbers.date_set_on` (date, nullable; `20270115100000_health_numbers_date_set_on.sql`, RF-238, architecture 5.3.7)
is the check-in day in which the reading got its `measured_on`. The phone sends it; the server never works it out.

| The record | `measured_on` as stored | `measured_on` changed |
|---|---|---|
| names `date_set_on` with a day | that day is stored | that day is stored, also when it is the same as before |
| names it as null | cleared | cleared |
| doesn't name it (an older app, or a phone without a day) | the stored day stays | the stored day is cleared |

The last row is done by the triggers `reading_day_1_named` and `reading_day_2_clear`; `sync_push` is unchanged. Wire record
and parser: `HealthNumberSyncRecord` and `toHealthNumberSyncRecord` in `platform-sync`. The export and both deletes cover it,
and a tombstone keeps none. The migration changes `private.tombstone_content_columns` where it stands instead of writing the
list out again, so it can't drop another migration's column. Test `50_health_numbers_date_set_on.test.sql`; the exact wire
record is in 35. The rollback refuses while a reading has a day, unless the loss is accepted. Deploy it before the phone part.

## Health number settings: only what changed

`health_number_settings` is one live row per person: "Leave blood sugar out of my score" with its date, and three units. A
phone sends only the fields the person changed (RF-251, architecture 5.3.7), so the last write wins per field: `sync_push`
writes the columns a record names and keeps the others. `20270117200000_health_number_settings_flag_default.sql` gives
`blood_sugar_left_out` the default false, because a first row with only a unit doesn't name it. The flag and its date always
go together; one without the other is refused as `invalid`. After a restore the phone sends the whole row. Test
`52_health_number_settings_flag_default.test.sql`; the rest of the table is in 35. Deploy it before the phone part. The
rollback drops the default and changes no row.

## Blood pressure from the health app over sync

Migration `20270118100000_health_numbers_from_health.sql` (2b, RF-39; architecture 5.3.7). A reading from the health app is
a `health_numbers` row with `source = 'health'` and `measured_at`, the moment it was measured. **Its numbers stay on the
phone that read them:** the table refuses a `value` or `value_secondary` on such a row. The answer about the target range
may come later. Only blood pressure; typed readings keep their checks. `date_set_on` stays empty: the day comes from
`measured_at`.

A deleted row may keep `measured_at` and nothing else: the "deleted here" mark, so no phone imports that reading again. A
reading that was already deleted as "replaced" still takes the mark from a later delete, never the other way round. It
goes with the 30-day purge, "Delete my health information" and the account deletion, and it is never in the export. The
rollback refuses while there is such a reading or a mark (`scripts/test-health-readings-rollback.sh`). The server goes live
before the phone part. Test `53_health_numbers_from_health.test.sql`.

## Tobacco and the quit plan over sync

The tobacco answer and the quit plan are one row of `tobacco` (architecture 6.3): `status`
(`never`, `former`, `current`, `quitting`), `quit_date`, `products`, `smoking_at_home`, and since
`20261215100000_tobacco_quit_plan_columns.sql` `answered_on` (date, the check-in day of the latest
real tobacco answer; the 13-month re-check runs from it) and `stopped_ago` (`under1`, `1to5`,
`5to15`, `over15`; the onboarding "when did you stop" bucket). Both are nullable. One live row per
user (natural key `{}`), `edit` mode, last write wins; health table (consent gate, health epoch,
"Delete my health information"). The server stores what the phone sends: which actions move
`answered_on` is the app's rule (quit-plan 6.2 and 6.3). An update without the two fields keeps the
stored values. Tombstones keep neither. Wire record and parser: `TobaccoSyncRecord` and
`toTobaccoSyncRecord` in `platform-sync`. Test `20_tobacco_quit_plan_columns.test.sql` (push,
pull, consent gate, export, tombstone, both deletes); export test 15 and tombstone test 19 cover
the columns too. Rollback drops both columns (phones keep their copies; push ignores the fields
while they are gone).

## Setup answers and the review day over sync

RF-210 part A ([design](../../docs/architecture/rf210-answers-sync.md)), migration
`20270106100000_setup_answers_and_review_days.sql`, pgTAP 40. No phone uses them until phone
migration 20.

- **`setup_answers`:** `question` (natural key) and `answer`. A check accepts only the app's choices:
  `alcohol` (`noOrRarely`, `yes`) and `main_focus` (`energy`, `sleep`, `stress`, `fitness`, `eating`,
  `quitSmoking`, `drinkLess`, `notSure`). Health data: erased by "Delete my health information", and
  behind the health epoch. A new choice needs a migration before an app offers it.
- **The three alcohol questions** (2f, `20270117100000_alcohol_questions.sql`, pgTAP 51) are rows of the same table:
  `alcohol_days` (`lessThan1`, `1` to `7`, `notSure`), `alcohol_usual` (`upTo1`, `2`, `3`, `4to5`, `6plus`, `notSure`)
  and `alcohol_most` (the same and `none`). The server takes them whatever the `alcohol` answer is, because a phone that
  was offline can send them late; the app deletes them after a complete pull when that answer isn't `yes`. The rollback
  refuses while there is a row of the three, deleted ones included; when the loss is accepted it deletes them.
- **`review_days`:** `from_day` (natural key) and `day` (`sat`, `sun`, `mon`), one row per change. `from_day`
  is at most 14 days ahead (UTC); a later one is refused as `invalid`. Each review week uses the latest `from_day`
  before it; that rule is the app's. A setting: the health
  delete keeps it, account deletion removes it.
- Both sync only under a valid health agreement, in `edit` mode; the last change wins. A tombstone keeps
  the key only. Wire records and parsers: `toSetupAnswerSyncRecord` and `toReviewDaySyncRecord` in
  `platform-sync`, whose tests compare the choices with the migration.

## Activities and time with people over sync

Step 3c, migration `20270202100000_people_time.sql`, pgTAP 69. No app uses them yet.

- **`activities`:** `day`, `activity_type` (`walk`, `cycling`, `housework`, `gardening`, `swimming`, `strength`, `other`)
  and `minutes` (1 to 1440), if given. Don't send `met` and `source`: both are optional, and the server never fills in
  anything.
- **`people_time`:** `day` and `kind` (`family`, `friends`, `call`). No column for a name, a text or minutes.
- Both are health data, in `edit` mode, without a natural key: the same kind twice on one day is two rows.
- **The kinds are fixed lists,** so no name or sentence can be stored. An id pattern would still take a first name. A new kind
  needs a migration before an app offers it. An older app that downloads a kind it doesn't know skips the row, and the row stays
  in the account. A newer app that sends a kind the server doesn't know gets `invalid` for that row only.
- **After a "no"** every save is refused (`PT403`), except a push with only deletes: each change is `"op": "update"` with
  `"deleted": true`. Only for these two tables. Export, "Delete my health information" and account deletion work as always.

## Free AI log limit (server only)

Rule (snap-confirm 6, paywall 11): Free users get 3 AI logs per local day. A read counts when it
returns a result, even if the user discards it; a read that fails (vendor error, time-out,
dropped connection, "no food found", Cancel before the result) is refunded; lab reports never
count; Plus and family plan members have the fair-use cap (next section) instead.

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

## Fair-use cap for Plus and family (server only)

Founder decision 36, details from Kataoka (1 Dec 2026, **pending the founder's check**, so the
numbers are config, not code). Migration `20261201100000_ai_fair_use_cap.sql`.

- Plus (including the store's free month) and family plan members: **30 AI reads per local day**.
  Counted like the Free limit: a read that returned a result counts; errors, time-outs, invalid
  answers, "no food found", dropped connections and Cancel before the result are refunded; lab
  reports never count. Reads made earlier the same day on Free count toward the 30.
- Same anti-time-zone-hop ceiling as Free: at most 2 days' worth (60) in any 24 hours.
- A refusal has its own reason, **`fair_use`** (Free keeps `daily_limit`), so the phone shows the
  kind fair-use sheet with no upsell instead of the Free limit sheet.
- **Limits are one config row**, `private.ai_log_limits` (`free_daily` 3, `free_rolling_24h` 6,
  `paid_daily` 30, `paid_rolling_24h` 60). Change them with an `update` as the service role; no
  code change. Not user data, so not in export or deletion.
- `ai_log_quota` now also answers for paid plans: `{"plan", "local_day", "daily_limit",
  "remaining", "limit_kind"}` with `limit_kind` `free_daily` or `fair_use`.
- Tests: `supabase/tests/08_ai_fair_use_cap.test.sql` (the 30th and 31st read, family, free
  month, refunds and Cancel, lab reports at the cap, yesterday, the 24-hour ceiling, in-flight and
  stale reservations, upgrade during the day, changing the config row, access).
- Rollback: `supabase/rollbacks/20261201100000_ai_fair_use_cap.down.sql` restores the earlier
  `ai_log_reserve` and `ai_log_quota` (Plus and family unlimited) and drops the config row. No
  user data is lost.

## Scheduled jobs

Migration `20261203100000_purge_job.sql`. `private.purge_expired_rows()` hard-deletes:

- tombstones (`deleted = true`) older than `private.tombstone_retention()` (30 days) in every
  synced table (`public.sync_table_mode(table)` is not null),
- `private.ai_log_attempts` rows older than `private.ai_log_attempts_retention()` (35 days;
  decided 29 Nov, only today and the last 24 hours are needed for the limits),
- `events` older than `private.events_retention()` (13 months; `20261220100000`), and
- `buddies` rows that ended or were deleted more than 30 days ago (`20270104100000`; the table is not synced, so it
  has a batch of its own).

After a restore from a backup the tombstones stay longer (RF-231; see "Restoring a backup").

Live rows are never touched. It is a procedure that commits after every batch (1000 rows by
default), so each transaction is one delete statement (PR checklist L); a delete does not write
`updated_at`, so pull cursors and the settle window are not affected. It runs **daily at 03:15 UTC
through pg_cron** (job `purge-expired-rows`), which local Supabase and hosted projects include. If
a project has no pg_cron, the migration only installs the procedure and prints a notice; then run
`call private.purge_expired_rows();` once a day by other means (for example a scheduled edge
function calling it through a service-role SQL connection). Call it at top level, not inside a
transaction block. Tests: `supabase/tests/09_purge_job.test.sql` (batches, cut-offs, access, the
schedule) and `scripts/test-purge-job.sh` (the procedure itself, run by `pnpm test`). Rollback
removes the schedule and functions and keeps the pg_cron extension.

## Delete my health information and account deletion (F15)

Migration `20261209100000_health_erase_and_account_deletion.sql`, tests
`supabase/tests/14_health_erase_and_account_deletion.test.sql` (F15 plan sections 5 and 6) and
`supabase/tests/16_two_phone_health_erase.test.sql` (F14: phone A erases, phone B is refused with PT409 and the epoch
to adopt for every health push and pull, its queued rows never stored, consents still sync; B offline through two
erases). The phone half of the same script is platform-sync's `twoPhoneHealthErase.test.ts`.

- **`erase_my_health_data(p_request_id, p_known_epoch, p_age_ms)`** (signed-in user): hard-deletes the caller's rows in every registry table marked
  `erase_with_health` (checkins, food_days, activities, health_daily, health_numbers, weekly_answers,
  periodic_answers, tobacco, extras, focus, score_snapshots, people_time and others; pgTAP 14 has the whole list), sets `profile.wheelchair` to null, and raises the
  caller's **health epoch** in `private.health_epochs` (user_id, epoch, erased_at; nothing else). Returns the new
  epoch. The account, other profile fields, consents, `user_settings`, buddy links and events stay. Buddies stop
  seeing shared values in the same transaction.
- **One request deletes once (RF-129,** migration `20270105100000`, pgTAP 39, `scripts/test-health-erase-locks.sh`**).**
  `private.health_erase_requests` (user_id, request_id, epoch, erased_at) keeps every id that ran. A repeat deletes
  nothing and returns the epoch that request made. Not exported, not removed by the erase, removed with the account.
  A request that waited while a later erase ran deletes nothing and gets `p_known_epoch` back (RF-132; F15 plan 5.3).
  **Rollback:** only before real users. The ids are lost and the app's call is refused, so phones keep an erase pending
  and don't sync. With real users, fix it forward.
- **Import floor (decision 53).** `erased_at` is kept on the server, so a new phone, a reinstall or a new sign-in reads
  it (`health_erase_status()` returns epoch and erased_at; `health_import_since()` returns erased_at alone) before its
  first Apple Health or Health Connect read and imports nothing earlier.
- **Epoch on sync.** `sync_push` and `sync_pull` take `p_health_epoch` (the old signatures are dropped). For a health
  table, a caller whose epoch is behind gets `health_erased` (SQLSTATE PT409, HTTP 409, `details` = current epoch).
  A push share-locks the epoch row, so a push and an erase never interleave. A caller whose epoch is higher than the
  server's gets `health_epoch_ahead` (PT412, RF-231) and nothing is deleted; see "Restoring a backup".
- **Restore id on sync (RF-231).** Both also take `p_restore_id`. It stays null until the server is restored from a backup;
  then any other id than the latest is refused with `server_restored` (SQLSTATE PT410, HTTP 410, `details` = the current id
  and every restore with its `since`). A row sent again carries `original_stamp` beside its record; the newer one wins.
- **`delete-account`** (edge function): data first (`account_deletion_start`: `delete_user_data` and the log row in
  one transaction), then RevenueCat, Apple token revoke (when the phone sends a fresh authorization code), and the
  auth user. 200 `{"status":"deleted","pending":[...]}` once the data is gone; 503 if not. Each step is recorded in
  `private.account_deletions` (ids, times, attempts and a short error code only; no foreign key, outside the export
  and deletion registry on purpose: it is the record that the deletion ran). `{"retryPending": true}` with the
  retry-only secret (the hourly job) or the secret key (an operator by hand); see Account deletion retry below.
  It retries RevenueCat and auth for unfinished rows; Apple is not retried (the code is single-use),
  so a failed revoke stays visible by its `last_error_code`. Rows are purged 30 days after the auth user is gone
  (pg_cron `purge-account-deletions`, 03:45 UTC). Secrets: `REVENUECAT_SECRET_API_KEY`, `APPLE_TEAM_ID`,
  `APPLE_CLIENT_ID`, `APPLE_SIGN_IN_KEY_ID`, `APPLE_SIGN_IN_PRIVATE_KEY`; without them the step stays pending with
  `*_not_configured`.
  **Already deleted:** when Supabase Auth answers `user_not_found` for the session token (it checked the signature;
  the user no longer exists), `delete-account` answers 200 `{"status":"deleted","pending":[]}` and runs nothing, so a
  phone whose first answer was lost moves on to its wipe on "Try again". Limit: once the access token has expired
  (1 hour by default) the phone cannot refresh it for a deleted user, so Auth answers `bad_jwt`, not
  `user_not_found`, and the function answers 401. The deletion receipt below closes that gap.
  **Receipt (architecture 5.4.1):** optional `"receiptHash": "<64 lowercase hex>"` (the SHA-256 of a random receipt the
  phone stored first; anything else is 400 with `field: "receiptHash"`). `account_deletion_start(uid, apple, hash)`
  inserts it into `private.account_deletion_receipts` after `delete_user_data`, in the same transaction, so a receipt
  row exists only if that user's data is gone. Older phones without it behave as before. `verify_jwt = true` is
  explicit in `config.toml`.
- **`account-deletion-status`** (edge function, `verify_jwt = false`, read-only, architecture 5.4.1): POST
  `{"receipt": "<43 base64url characters>"}` and nothing else (400 otherwise; 405 for other methods; 413 over 256
  bytes). Hashes the receipt and asks `account_deletion_receipt_found(hash)`, then, when that is false,
  `account_deletion_request_found(hash)` (both service role only). 200 `{"status":"deleted"}` (that request deleted the
  data), 200 `{"status":"pending"}` (registered by an account whose data still exists) or 200 `{"status":"not_found"}`
  (neither: the account's data is gone, the receipt purged or the account deleted by another phone): same code and
  keys, no user named; 503 when either lookup fails. No CORS headers. Logs `account_deletion_status` with `found`,
  `pending` or a code, never the receipt or the hash. It works
  with no session, so "Try again" and the app start can finish a deletion after the token expired. Receipts have no
  user id, are not exported, and are purged after 1 year by the daily `purge-account-deletions` job (period to be
  confirmed by Dr. Fatima). Migration `20261211100000_account_deletion_receipts.sql`, pgTAP 17.
  **Registration (Dr. Fatima's ruling 7.4 E):** before it sends `delete-account`, the phone calls the RPC
  `register_account_deletion(p_hash bytea)` with its session (signed-in user only). The same hash again adds nothing
  (a phone keeps one receipt across its retries) and answers `true`; a new hash above 20 per user answers `false`
  (the phone shows "failed", nothing is sent) and is counted in `private.account_deletion_refusals` (a number per day,
  no user id or hash; a `false` answer rather than an exception, so the count isn't rolled back). A live account's
  registrations are never deleted by a cap or by age (Hirao's re-review, Dr. Fatima C3): only the account's deletion,
  or **`cancel_account_deletion(p_hash)`** ("Keep my account": the signed-in user removes their own row by hash,
  nobody else's), removes them. Neither RPC nor any edge function logs the hash with the user id (C4). It writes `private.account_deletion_requests (receipt_hash, user_id, created_at)`, which is in the deletion
  registry (not exported), so `delete_user_data` removes it in the same transaction that records the receipt. That is
  what makes `not_found` mean "the account is gone": without it, a receipt purged after 1 year looked the same as a
  delete that never ran. Migration `20261212100000_account_deletion_requests.sql` (rollback in `rollbacks/`), pgTAP 18.
  **End to end on a running stack:** `pnpm --filter @tothe100/backend test:receipt`
  (`scripts/test-receipt-roundtrip.sh`; also in CI). It starts the local stack if
  needed (Auth, PostgREST, Kong, edge runtime, Postgres; stopped again afterwards unless `KEEP_STACK=1`), creates a
  throwaway user, calls `delete-account` with a receipt hash, then checks: one receipt row whose bytes are that
  SHA-256 (so the `"\\x<hex>"` bytea format through PostgREST works), columns exactly `receipt_hash, created_at`, no
  row mentioning the user id; `account-deletion-status` with no `Authorization` or `apikey` answers `deleted` for the
  receipt and `not_found` for a random one; `delete-account` with an expired token for the deleted user is 401 (the
  original problem); anon cannot call `account_deletion_receipt_found`; the edge runtime logs hold no receipt or
  hash. Keys, tokens, the receipt and the password are never printed.
- **`export-data`** (edge function, F15 4, "Export my data"): POST with the user's session token and an empty body.
  Calls `export_data_document(uid)` with the service role (`export_user_data`, deleted items left out since migration
  `20261213100000`, plus a format header and
  `healthErase.erasedAt`) and adds `account` (email, created and last sign-in times, sign-in methods) from Auth's
  answer. One JSON file, `content-disposition: attachment; filename="tothe100-server-export-YYYY-MM-DD.json"`,
  `cache-control: no-store`. Erased health rows are not in it: the erase hard-deletes them (pgTAP 15). 401 without a
  session (or for a deleted account), 503 when the database fails. Logs: outcome, table count and size only.
  Tested with two accounts on the local stack: `pnpm --filter @tothe100/mobile test:export-integration` (also in CI).
- **Account deletion retry (RF-19, T-RS10):** migrations `20261225100000_account_deletion_retry_schedule.sql` and
  `20261227100000_account_deletion_retry_secret.sql`, pgTAP 28. pg_cron job `retry-account-deletions` (minute 7 of
  every hour) runs `private.call_account_deletion_retry()`, which POSTs `{"retryPending": true}` to this project's own
  `delete-account` through pg_net. It sends **no API key at all** (since `20261230100000`, RF-98), only
  `x-account-deletion-retry-secret: <retry secret>`: `delete-account` has `verify_jwt = false` and authorizes every
  call in code (a session Supabase Auth confirms, the retry secret, or the secret key).
  `delete-account` accepts that secret for the exact body `{"retryPending": true}` and nothing else (any other body is
  403; it is read from the header only, never the query string, compared in constant time and never logged; a
  rejected retry secret logs only `{"event":"account_deletion_retry","ok":false,"code":"retry_secret_rejected"}`).
  The secret key still works for an operator's manual retry (`apikey: <secret key>`; a legacy service-role JWT as
  `Authorization: Bearer` also works while the project still has it). Each regional project calls only itself. Job
  `check-overdue-account-deletions` (minute 37) fails with `account_deletions_overdue: N unfinished after 24 hours`
  (a count, no ids) when any deletion requested more than 24 hours ago is unfinished, including an Apple revoke left
  for a person; set a log or cron-failure alert on that text.
  **Per project, once (launch checklist 19).** Never put any of these in a migration, a file, a ticket or chat.
  1. Make a retry secret of at least 32 characters (for example `openssl rand -hex 32`), one per project. Never reuse
     the service-role key or another project's secret.
  2. Set it on the function: `supabase secrets set ACCOUNT_DELETION_RETRY_SECRET=<retry secret> --project-ref <ref>`.
  3. In the SQL editor, store two Vault secrets:
     `select vault.create_secret('<project URL, no path>', 'account_deletion_retry_url');` and
     `select vault.create_secret('<retry secret>', 'account_deletion_retry_secret');`.
  4. Delete the Vault secrets older versions read, if the project has them: `account_deletion_retry_key` (the
     service-role key, before 20261227100000) and `account_deletion_retry_anon_key` (the gateway key, before
     20261230100000): `delete from vault.secrets where name in ('account_deletion_retry_key',
     'account_deletion_retry_anon_key');`. Deploy `delete-account` (with `verify_jwt = false`) before migration
     20261230100000, or the hourly runs in between answer 401.
  5. **Staging, once, before production:** with the two Vault secrets stored and `delete-account` deployed, run
     `select private.call_account_deletion_retry();` and check `net._http_response` for that request id: it must be
     200. Record the result (date, status; no key values) in launch checklist row 19. If it is 401, the gateway still
     checks a JWT (`verify_jwt` not false on the deployed function): redeploy it, and tell Hirao.
  Until the two Vault secrets exist (and the retry secret is 32 characters or more), each run logs the warning
  `account_deletion_retry_not_configured` and sends nothing. Check with
  `select * from cron.job_run_details order by start_time desc limit 5;` and `select * from net._http_response
  order by created desc limit 5;` (status codes only; the body is `{"status":"ok","due":N,"finished":M}`; 401 means
  the function and Vault secrets differ, 403 means the body changed).
  **Rotating the retry secret** (yearly, when someone who knew it leaves, or if it may have leaked): make a new one,
  set it on the function first (step 2), then in Vault:
  `select vault.update_secret((select id from vault.secrets where name = 'account_deletion_retry_secret'), '<new>');`.
  At most one hourly run between the two steps answers 401; the next run catches up. A leaked retry secret can only
  start the retry the job runs every hour anyway: it can only finish deletions users already asked for; no data can be
  read and no new account deleted. Still treat a leak as a security incident (breach plan, checklist 16). An API key rotation needs nothing here: the job sends no API key.
  **The queue:** pg_net keeps each request, headers included, in `net.http_request_queue` until its worker sends it
  (normally within a second), then removes it. Responses in `net._http_response` do not hold request headers. The
  queue is **not protected by privileges**: pg_net's install script grants all on its tables to PUBLIC, and Supabase
  grants execute on `net.http_post` to `anon` and `authenticated`. Both are owned by `supabase_admin`, so our
  migration (run as `postgres`) cannot revoke them; its revokes only warn. pgTAP 28 keeps the two checks as KNOWN GAP
  assertions (they fail if Supabase ever closes the gap). That is why the job sends only the retry-only secret: never put
  an API key or any other secret in a pg_net request. What limits it today: app users reach the database
  only through the Data API and GraphQL, which expose `public` and `graphql_public` (config.toml), not `net`, and no
  function of ours reads `net`. Never expose the `net` schema, and never add a view or function over it. Do not copy
  rows from it into a ticket. Never give a direct database login to an outside tool or person; any database role can
  read this queue. The accepted risk and its conditions are recorded in compliance.md (launch checklist row 19).
  **Hosted projects:** config.toml covers only the local stack. Each hosted project (staging and production, every
  region) must expose only `public` and `graphql_public` (Dashboard > Project Settings > Data API). Check it when the
  project is set up and at each launch checklist review (row 19).
  **Decision (Hirao, #248):** option 2, in #262 (this retry-only secret). The hourly job must not be on in production
  until #262 merges. Merge order: #248, #249, #262.
  **A failed Apple revoke (operator step):** the retry never retries Apple (the authorization code is single-use and
  no Apple token is stored), so a row with `apple_required` and no `apple_revoked_at` keeps the overdue alert on until
  a person closes it. In the SQL editor:
  1. List them: `select user_id, requested_at, auth_deleted_at, last_error_code from private.account_deletions where
     apple_required and apple_revoked_at is null and apple_handled_at is null and requested_at < now() - interval
     '24 hours';`
  2. Whatever the `last_error_code`, we cannot revoke without the code, which is gone. Record only the error code and
     the date in the operations log. No user id, anywhere: not in the log, a ticket, a chat message or a screenshot
     (crop the query result or retype the code). If `auth_deleted_at` is null, wait: the hourly retry is still working
     on the auth step, and step 3 refuses until the data and the auth user are both deleted. After that our side is
     done, and the user can remove the app at appleid.apple.com (Sign in with Apple).
  3. Close it: `select private.account_deletion_apple_handled('<user_id>');` (true when it was closed; false when
     there is nothing to close or the data or auth step is not finished). This sets `apple_handled_at` only:
     `apple_revoked_at` stays null, and `last_error_code` and `attempts` are kept. The row leaves the alert count and is
     purged as usual 30 days after `auth_deleted_at` (pgTAP 28).
  4. **Watch the rate** (each month, and in the incident review if it jumps): `select date_trunc('week',
     apple_handled_at) as week, last_error_code, count(*) from private.account_deletions where apple_handled_at is not
     null group by 1, 2 order by 1 desc;` Rows are purged after 30 days, so this covers about the last month: copy the
     counts (no ids) into the operations log each month to keep the history. A rising count, or one code taking over,
     means the Apple step is broken (key, client id, or the phone sending a stale code) and needs a look.

### Restoring a backup (RF-231, architecture 5.3.12)

Migration `20270109100000_server_restore.sql`, pgTAP 44. After a restore the server lost rows that phones still have, and
has rows again that were deleted. These steps make sure no newer row is lost, except product events, and
nothing deleted or withdrawn comes back.
**That holds only if the whole old database can be read.** If a table is left out (below), rows can be lost and deleted ones can
be back.
**Known limit until RF-320 is solved:** if a phone with a waiting change, or with sleep times it never sent, comes back before
the person's other phone, newer answers of that day that only the other phone still has can be lost, and answers that the
person removed, for example sleep times or a mood, can come back. The app shows no message. So at opening (step 11), tell everyone with an account: "Some recent
answers may be missing, and an answer you deleted may be back. Please check your last days in the app." Counsel checks the
words first. No health details in an email or a notification.
**Rehearsed on a local stack**, without phones (`scripts/rehearse-restore.sh`) and with them
(`scripts/test-server-restore.sh`): both read the commands below and run them. The points under "Check on staging first" are
open. Changing a command here? Run both.

`restored_to` is the backup's moment with its time zone, for example `2027-01-31 02:00:00+00`. Use the same value every
time. Put both connections in `~/.pg_service.conf` (`old`, `restored`) and the passwords in `~/.pgpass`, never in a
command, a ticket or chat. Use the direct connection, not the pooler. Run the commands in `apps/backend`, in one shell that
starts with this: a hosted project stops a statement after a time limit, and steps 5 to 9 can take longer.

```sh
export PGOPTIONS='-c statement_timeout=0'
```

1. **Start the breach plan** (compliance 3.7): lost health data can be a breach. Note the time. Contact counsel at once, even if everything is recovered.
   **Name one operator.** Only this person gets access to the old database, its copy and `restore_old`. Start a record in the
   operations log: who, the restore's date, and from here on every time someone opens the copy (when, why). No user ids.
2. **Close the server.** Turn the Data API off in the dashboard; phones and edge functions both use it.
   Then the cron jobs. Note in the operations log which ones are on:
   `select array_agg(jobname order by jobname) from cron.job where active;`
   Stop them all: `select cron.alter_job(jobid, active := false) from cron.job;`
   **Turn sign-ins off too,** because Auth doesn't use the Data API: Authentication, "Sign In / Providers", every provider
   that is on (note which), and "Allow new users to sign up". Accounts come from the old database as it is in step 3, not
   from the backup, so an address or an account that changes later is lost.
   **What this doesn't stop:** a phone that is still signed in, and a code or link that was already sent. So, in this order:
   wait one "Email OTP expiration"; end every sign-in: `delete from auth.refresh_tokens; delete from auth.sessions;` Then wait
   one access-token lifetime ("JWT expiry"). Phones keep their answers, also the ones not sent yet.
   Right before step 3 this must be 0: `select count(*) from auth.sessions;` If it isn't, end them and wait once more.
3. **Save the old database** in a new project in the same region: a restore overwrites it. It holds health answers, so: disks
   encrypted by the host, Data API off, no members except the operator, and used for these steps only. Record when it was
   made. **If it can't be read or trusted, stop here.** The server is not opened (architecture 5.3.12, section 12). If only
   some tables with answers can't be read, see "When a table can't be read" below.
4. **Restore.** Check that the Data API and the sign-ins are still off. If one isn't, turn it off and treat every request
   since then as an incident. Stop the cron jobs again: the restore brings back the backup's list, with the jobs that were
   on then. It brings back the sign-ins of that time too, so end them again, as in step 2.
5. **Save the row times, before any migration:**

   ```sh
   psql "service=restored" -v ON_ERROR_STOP=1 -X -v restored_to='<restored_to>' -f scripts/save-restored-stamps.sql
   ```

6. **Apply the migrations the old database had, and no newer ones.** Newer ones wait until the server is open again.
   This lists them, on each side: `select version from supabase_migrations.schema_migrations order by 1;`
   A migration can add a cron job, and that job is on. So stop the cron jobs once more.
   A backup from before `20270130100000` can hold a day outside the limits (RF-278). Run that migration with
   `psql -1`, so that it changes nothing when it stops, and record its version, as the commands in step 9 do. If it stops,
   mark the row as deleted (`deleted = true`) and run it again. No hard delete: phones wouldn't hear of it. Don't correct the
   day either: we don't guess it.
7. **Load the old database** into the closed schema `restore_old`. Nothing is written to a file. Accounts, decisions and the
   like are loaded whole; of the tables with answers only the rows changed since 24 hours before the backup. **So this schema
   holds health answers** until step 9 drops it. If it stops halfway, run `drop table` on the tables it made (not
   `restore_times` or `saved_row_stamps`) and start this step again. `left_out` stays empty unless a table can't be read.

   ```sh
   bash -euo pipefail <<'LOAD'
   left_out=''
   # The time of step 5, read back: a later one typed here would skip rows, and nothing would show it.
   since="'$(psql "service=restored" -v ON_ERROR_STOP=1 -X -At -c "select restored_to - interval '24 hours' from restore_old.restore_times")'"
   [ "$since" != "''" ] || { echo "step 5 saved no time" >&2; exit 1; }
   tables="$(psql "service=restored" -v ON_ERROR_STOP=1 -X -At -c "select table_schema || '.' || table_name || ' where ' ||
     case when is_synced then 'updated_at > ' else 'true' end from private.restored_tables() order by step")"
   while read -r t condition; do
     case " $left_out " in *" ${t#*.} "*) continue ;; esac
     case "$condition" in *'>') condition="$condition $since" ;; esac
     n="restore_old.${t#*.}"
     psql "service=old" -v ON_ERROR_STOP=1 -X -q -c "copy (select * from $t $condition) to stdout with (format csv, header)" |
       psql "service=restored" -v ON_ERROR_STOP=1 -X -c "create table $n (like $t)" \
         -c "alter table $n enable row level security" -c "copy $n from stdin with (format csv, header match)"
   done <<< "$tables"
   psql "service=restored" -v ON_ERROR_STOP=1 -X -c "update restore_old.restore_times set loaded_at = now()"
   LOAD
   ```

8. **Prepare** (one transaction; if it fails, nothing changed and the server stays closed). Not in the SQL editor of the
   dashboard: it has a time limit of its own.

   ```sh
   psql "service=restored" -v ON_ERROR_STOP=1 -X -c "select private.prepare_restored_server('<restored_to>')"
   ```

   It erases again, deletes the data of accounts in the old log of deletions, copies accounts, consents, sharing and the
   answers changed after the backup, ends every sign-in, and records the restore. It never deletes an account only because it
   is missing from the old database. Answers of someone who withdrew the health agreement are copied too: the old server
   still had them. The withdrawal is copied with them, so they stay unused, and the person can still delete them.
   **Note the time: step 11 waits for it.**
9. **Check:**

   ```sh
   psql "service=restored" -v ON_ERROR_STOP=1 -X -f scripts/check-restore.sql
   ```

   It fails unless every line is 0. It also lists accounts, and sign-in methods, that the old database didn't have. A
   person decides about each one before the server opens. **Deleting a row in `auth.users` deletes all data of that person.**
   A line "not in the old database" above 0 is a consent or a buddy link that was gone from the old database: find out why,
   and delete the row if it must not count.
   Then remove the copy: `drop schema restore_old cascade;` and record it. If a table was left out, wait with this and with
   opening until the founder has decided.
   **Then the guard against passwords (architecture 8.1).** If the old database didn't have migration `20270110100000`, the
   restored one doesn't either, and nobody may sign in without it. This adds that one file and records it, and changes nothing
   if it is there. Not earlier: the check above compares with the old database as it was. Not `supabase db push`: that would
   also apply newer migrations, which wait until the server is open. The last line must say "launch check OK".

   ```sh
   if [ "$(psql "service=restored" -v ON_ERROR_STOP=1 -X -At -c "select count(*) from supabase_migrations.schema_migrations where version = '20270110100000'")" = 0 ]; then
     psql "service=restored" -v ON_ERROR_STOP=1 -X -q -1 -f supabase/migrations/20270110100000_no_passwords.sql \
       -c "insert into supabase_migrations.schema_migrations (version, name) values ('20270110100000', 'no_passwords')"
   fi
   psql "service=restored" -v ON_ERROR_STOP=1 -X -f scripts/check-launch-sign-in.sql
   ```

10. **Start the cron jobs that were on before, and no others.** With the list from the operations log (`{...}`):
    `select cron.alter_job(jobid, active := true) from cron.job where jobname = any ('<the list of step 2>');`
    Then the first query of step 2 must give the same list. A job that is missing was made by hand after the backup: make it
    again. Then run
    `select private.call_account_deletion_retry();` until `select count(*) from public.account_deletions_due(500);` is 0.
    An edge function that needs the Data API can only do this after step 11; then do it right after opening.
11. **Open,** but no sooner than one access-token lifetime after step 8 (Auth settings, "JWT expiry", 1 hour by default): a
    token given out before is not ended by step 8, only by its own end. **First check the sign-in settings,** while sign-ins
    are still off: a restore or a new project can have other ones. `SUPABASE_ACCESS_TOKEN` as in "Release and launch checks".

    ```sh
    bash scripts/check-hosted-sign-in.sh <project ref> --sign-ins-off
    ```

    It must pass, and so must the last check of step 9. Then turn the Data API on, then the sign-ins that were on before
    step 2, run the same command without `--sign-ins-off`, and watch the errors. If it fails now, turn the sign-ins off again.
    Everyone has to sign in again; phones keep their answers, also the ones not sent
    yet. **Set a log alert on `health_epoch_ahead` and keep it for as long as `private.server_restores` has a row.** The log
    line has the user id and both epochs (below). Keep the project's log volume on "All": "Errors Only" may drop that line.
12. **Delete the copy of the old database** (the project of step 3) as soon as everything is checked, 30 days after it was
    made at most. Record the date and who did it. It is never used for anything else after opening.

**When two accounts have the same address.** Step 8 stops with "an account of the backup and one of the old database have the
same email address or sign-in method", and two user ids. The first account is in the backup, but neither in the old database
nor in its log of deletions; the second has the address or the sign-in method now. For a sign-in method, both ids can be the
same person. Nothing was changed. A person finds out why the first one is missing and decides. **Never delete that account by
default:** all its data would go. To keep it and its data, take only the address or the method from the first account in the
restored database: `update auth.users set email = null where id = '<first id>';` for an address, and for both
`delete from auth.identities where user_id = '<first id>' and provider = '<provider>';` (an address: provider `email`,
because Auth keeps the address there too). Record the decision, and how the person can
get in again: once the server is open and it is clear who is asking, with an address that no other account has,
`auth.admin.updateUserById('<first id>', { email, email_confirm: true })`. Auth finds the account by its id and makes the `email`
method again. **Before Apple or Google sign-in is turned on,** this repair has to cover those methods too: they can hold the
address as well. Then run step 8 again.

**When a table can't be read.** Only tables with answers can be left out (`checkins`, `weekly_answers` and so on;
`select table_name from private.restored_tables() where is_synced;`). If accounts, erases, deleted accounts or decisions can't
be read, the server stays closed; the preparation refuses too.

1. In step 7, name them: `left_out='checkins extras'`. In step 8:
   `select private.prepare_restored_server('<restored_to>', array['checkins', 'extras']);`
2. If a part can be read, load that part by hand into `restore_old` in a table with the same name before step 8. A table made
   by hand has no row-level security: `alter table restore_old.<table> enable row level security;` right after making it, before
   any row goes in. The part is only counted, not copied. The check of step 9 then shows, for each table, the rows and people that are known, and everyone it
   may concern. Empty means that nothing could be read: then it may concern everyone.
3. **Contact counsel at once, in every such case.** Loss of data can be a breach. Under the GDPR the authority must be told
   within 72 hours after we know of it (Art. 33), and Art. 34 says when people must be told; other markets have their own
   rules (compliance 3.7).
4. **The founder decides whether to open,** before step 11. Keep the old copy until then, within the 30 days.
5. **Tell the people it may concern before or at opening:** which period, what may be missing, that answers they deleted may be
   back, and how to check and delete them again. **No health details in an email or a notification.**

**Delete markers stay longer.** While `private.server_restores` has a row, the daily purge keeps the markers of deleted rows,
so a phone that comes back late can't revive them. They hold no content. `extras`, `profile`, `user_settings`, ended buddy
links, events and AI counts are purged as usual. `markers_end_at` is the limit, 12 months at most. **Nothing happens by
itself on that date:** put it in the calendar. Before it passes, stopping later phones from reviving rows must be built. The same
change empties `private.restored_row_stamps`: it ends on the same date.

**`health_epoch_ahead` (PT412):** a phone knows a health erase the server doesn't. It is refused and nothing is deleted.
Support does this with the person:

1. The person opens every other phone and lets it sync. What still waits there would be lost in step 3.
2. The person may have no row there yet, so this adds one if needed:
   `insert into private.health_epochs as e (user_id, epoch, erased_at) values ('<id>', <the phone's>, now()) on conflict (user_id) do update set epoch = excluded.epoch, erased_at = coalesce(e.erased_at, excluded.erased_at) where excluded.epoch > e.epoch;`
   It can only raise the number. `INSERT 0 0` means that the server's is already as high and nothing changed: read the log line again.
3. The phone syncs. The other phones clear their health data and download it again.
4. Rows from before the lost erase may be visible again. The person can delete them.

**Check on staging first:** whether the Data API and the sign-ins stay off through a restore; that after an address
was changed between the backup and the copy of step 3, only the newest one works; whether `postgres` may delete
from `auth.sessions` and `auth.refresh_tokens` on the old server too (step 2); whether Auth refuses a token whose session
is gone (then the last wait of step 2 can go); whether `postgres` may write to `auth.users` and `auth.identities`, and
delete from `auth.sessions` and `auth.refresh_tokens` (if not, step 8 fails and the server stays closed); that a phone
whose sign-in was ended keeps its answers and goes on after signing in again; and that the host encrypts the disks of the
project of step 3.

**Deletion receipts (Dr. Fatima C5):** the deletions run again before the server opens, so a restored
`private.account_deletion_requests` row never links a hash to a deleted user. The old receipts are copied, so a waiting
phone gets `deleted` rather than `not_found`. Backups may hold the hash and user id link for up to the 30-day backup window.

## Edge functions

Deno, under `supabase/functions`. The extraction logic (request parser, prompts, strict output
schemas, thresholds, vendor adapters) is in
[`packages/core-ai-extraction`](../../packages/core-ai-extraction/README.md), shared with the
evaluation runner in `tools/ai-eval`, and mapped in through `supabase/functions/deno.json`.

### `ai-extract` (POST, session required)

Body (no other keys are accepted, so Health data cannot ride along):

| `kind` | Input | Notes |
|---|---|---|
| `meal_photo` | `image: {mimeType, data}` (base64, at most 4 MB decoded) | resized, metadata stripped on the phone |
| `voice` | `transcript` (at most 2000 characters) **or** `audio: {mimeType, data}` (at most 2 MB) | transcript preferred (architecture 7.2) |
| `lab_report` | `labText` (OCR text from the phone; the image never leaves it) | never counts |

plus `timeZone` (IANA name) and `locale` (`en`, `az`, `ja`; item names come back in it).

Order: parse, verify the session (user id from the token only), check `ai_logging` consent,
`ai_log_reserve`, vendor call (15 s, aborted if the phone disconnects), strict validation,
`ai_log_finish` **before** the response. Answers:

| HTTP | `status` | Counted | Phone shows |
|---|---|---|---|
| 200 | `ok` with `result` (items with `notSure`, or lab `readings`) | yes on Free (not lab) | confirm screen |
| 200 | `not_found` | no (`not_food`; also when every item is under the drop threshold) | "We didn't find food or drinks" |
| 200 | `could_not_read` with `reason` `vendor_error`, `timeout` or `invalid_response` | no | "Couldn't read" |
| 200 | `limit_reached`, `limitKind: free_daily` | no vendor call | Free limit sheet |
| 200 | `fair_use_limit`, `limitKind: fair_use` | no vendor call | fair-use sheet (no upsell) |
| 499 | `cancelled` (phone disconnected before the result) | no | nothing |
| 400 / 401 / 403 / 405 / 413 / 503 | `bad_request` / `unauthorized` / `consent_required` / ... / `too_large` / `ai_unavailable` | nothing reserved | |

**Consent rule** (compliance 3.3, snap-confirm 15; founder decision 44 and Dr. Fatima's consent
rulings of 30 Nov and 1 Dec 2026): `health_consent_ok()` must be true (floor per market, market
setting; called with the user's token), and the caller's latest `ai_logging`
decision (read as the user, so row-level security applies) must be a grant with its `language`, **and** its
`consent_version` (`{major}.{minor}-{country}`, for example `1.0-az`) must name the saved country
(`user_settings.consent_market`, RF-172) and have a major of at least
`AI_CONSENT_REQUIRED_MAJOR` (server config, default 1), with no health-data "no" at or after it: a
later health "yes" doesn't bring AI reading back (RF-164, Dr. Fatima, 23 Dec 2026). If any of these
questions fails, nothing is read (500). Otherwise 403
`{"status": "consent_required", "purpose": "health_processing" | "ai_logging"}`, health first. Code and tests: `functions/_shared/aiConsent.ts`.
Development builds of the app record the consent text with its vendor placeholders as major 0
(`0.3-eu`, snap-confirm 15.2), so they never count on a hosted project; locally, set
`AI_CONSENT_REQUIRED_MAJOR=0`, which start-up accepts only with `AI_VENDOR=fake` and `AI_ALLOW_FAKE_VENDOR=1`.
The app pushes its consent rows through the sync outbox (`sync_push('consents', ...)`) before
the first read, and pulls the other phones' rows as history. The database refuses an `ai_logging`
grant unless `health_consent_ok()` is true (insert policy `owner_insert_health_first`,
migrations `20261207100000` and `20261208100000`; `forbidden` through `sync_push`).
Withdrawing the health-data consent on the phone also records `ai_logging` granted = false
(platform-storage `withdrawHealthConsent`); a phone without the health-data consent still pushes
its waiting consent rows, and nothing else.

**The app** (`apps/mobile/src/supabaseAiExtractClient.ts`) calls both functions with the session
token through `platform-auth` `createEdgeFunctionCaller`, and sends nothing (not even `quota`)
unless its own latest local AI-logging consent is a grant. 401, 403 `consent_required` and 503
`ai_unavailable` map to an "unavailable" state that keeps the camera and microphone closed.

Responses carry `messageKey` values (`ai.limit.freeReached`, `ai.limit.fairUseReached`,
`ai.read.couldNotRead`, `ai.read.nothingFound`); the copy lives in `core-i18n` (Seima). Item
confidence thresholds: "Not sure" under 0.6, hidden under 0.3 (`AI_UNSURE_THRESHOLD`,
`AI_DROP_THRESHOLD`). The photo, audio and text are held only in the request's memory: never
stored, logged or echoed; logs carry kind, outcome, vendor, prompt version, latency and token
counts only.

### `quota` (POST `{"timeZone"}`, session required)

`{"status": "ok", "plan", "localDay", "dailyLimit", "remaining", "limitKind", "canRead"}` from
`ai_log_quota`, so the phone can show the right sheet before the camera or microphone opens.

### Vendor

`AI_VENDOR` picks it: `google-vertex-eu` (Gemini on Vertex AI, regional EU endpoint, default
`europe-west3`; only regions in the EU are accepted) or `fake` (local only, needs
`AI_ALLOW_FAKE_VENDOR=1`). Unset means `ai-extract` answers 503 without reserving anything. A real
vendor is refused until its four compliance items are `verified` in
`packages/core-ai-extraction/src/adapters/registry.ts` (all `toVerify` today). Keys come only
from `supabase secrets set` or a git-ignored `supabase/functions/.env`; see
`supabase/functions/.env.example`.

### Run and test

```sh
pnpm --filter @tothe100/backend test:functions   # deno check, lint and tests (fake vendor, no DB)
supabase start && pnpm --filter @tothe100/backend functions:serve   # needs supabase/functions/.env
```

**Lock file:** `supabase/functions/deno.lock` is lockfile **version 3** and `deno.json` sets
`"lock": { "frozen": true }`. Supabase CLI 2.78's edge runtime cannot read version 5 (what Deno
2.5+ writes): every function fails to boot with "Unsupported lockfile version '5'". A newer local
Deno reads version 3 and, because the lock is frozen, never rewrites it; it still checks the
integrity hashes. To change a dependency, edit `deno.lock` by hand in the version 3 shape
(`packages.specifiers`, `packages.jsr`) or regenerate it with the runtime's Deno, then run
`test:functions` and `supabase start` to confirm both read it. Drop this once the CLI's runtime
reads version 5.

## Run locally

Needs Docker (Docker Desktop, OrbStack or Colima) and the
[Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). No
Supabase account is needed. `pnpm test` also needs `jq` (`brew install jq`), here and at the repo root: it checks the
sign-in settings.

```sh
cd apps/backend
supabase db start      # Postgres only: enough for migrations and tests
# or: supabase start   # full stack (API, Auth, Studio) on ports 55421-55429
supabase db reset      # re-create the database from supabase/migrations
pnpm test              # pgTAP tests + rollback check
supabase stop          # stop the containers (add --no-backup to drop the volume)
```

`pnpm test` (also run by `pnpm test` at the repo root):

0. Runs `scripts/check-naming.sh` first, with or without a database (see "Adding a migration or a test" below).
1. Skips with exit 0 and a printed reason when the Supabase CLI, Docker or this project's local
   database is not available. This is what happens in the "Typecheck and test" CI job, which has
   no database. With `REQUIRE_DATABASE=1` a missing database is a failure instead.
   A Docker that is installed but does not answer is a failure, not a skip: every `docker`
   call has a time limit (`scripts/lib/docker-timeout.sh`; `DOCKER_TIMEOUT_SECONDS`, default
   20, for `docker inspect`, and `DOCKER_PSQL_TIMEOUT_SECONDS`, default 600, for each psql run),
   so a stuck Docker Desktop ends the run with a message instead of hanging it.
2. Fails if the local database's applied migrations differ from `supabase/migrations` (run
   `supabase db reset`). A missing rollback script is caught by step 0.
3. Runs each pgTAP file through `psql` inside the database container (no extra pg_prove image to pull) and fails on any `not ok`, error or unmet plan.
4. Runs every rollback script in reverse order, checks that nothing is left in `public` or
   `private`, re-applies every migration, then rolls the whole transaction back. The local
   database is unchanged afterwards. Before it, `scripts/test-buddy-rollback.sh` rolls back
   `20270104100100` with real buddy rows and checks that nobody is shared with afterwards, and
   `scripts/test-sleep-rollback.sh` checks that `20270108200000` refuses while there are sleep times, and
   that phones download those check-ins again when the loss is accepted. `scripts/test-reading-day-rollback.sh` checks that
   `20270115100000` refuses while a reading has a stored day, runs when none has or the loss is accepted, keeps the
   readings, takes `date_set_on` out of the tombstone content list and removes the migration row. It doesn't check a second
   download. `scripts/test-alcohol-rollback.sh` checks that `20270117100000` refuses while there are answers to the three
   alcohol questions. `scripts/test-health-readings-rollback.sh` checks that `20270118100000` refuses while there is a
   reading from the health app or a "deleted here" mark, and keeps the typed readings.
   `scripts/test-several-phones-rollback.sh` pushes before and after the rollback of `20270119100000`, and checks what
   that migration does with stored rows.
   `scripts/test-cursor-rollback.sh` pulls with a phone's saved cursor before and after the rollback of `20270120100000`.
   `scripts/test-limits-rollback.sh` pushes a far day and a row above the limit before and after the rollback of
   `20270130100000`, and checks that `sync_push` is the same once the migration has run again.
   `scripts/test-log-mark-rollback.sh` checks that `20270201100000` refuses while a number of drinks has the "from a log" mark,
   and pushes after the rollback when the loss is accepted.
   `scripts/test-wrong-date-rollback.sh` pushes before and after the rollback of `20270131100000`, and once more after that
   migration ran again.
   `scripts/test-people-rollback.sh` checks that `20270202100000` refuses while there is time with people, and that activities
   stay when it runs.

## Adding a migration or a test

Migration versions are a sequence, not the real date: versions run ahead of today's date. So
**do not use `supabase migration new`**: it stamps today's date, which sorts before the existing
migrations, and the CLI would apply it out of order on a database that already has the later
ones.

- **Name:** `supabase/migrations/<version>_<snake_case_name>.sql`. Take the latest version in
  the folder and add one day, keeping `100000` as the time: after `20270102100000_...` comes
  `20270103100000_...`. Two migrations in one PR: `20270103100000`, then `20270103100100`.
- **Rollback:** every migration has `supabase/rollbacks/<same name>.down.sql`, which undoes it
  and deletes its row from `supabase_migrations.schema_migrations` (see "Rolling back a
  migration"). The rollback check in `pnpm test` runs it.
- **Rebase before merging.** If another PR merged a migration first, renumber yours after it.
- **pgTAP test:** `supabase/tests/<NN>_<snake_case_name>.test.sql`, with `NN` the next unused
  number (tests run in name order, so two files never share a number). Rebase too: if another PR
  took your number first, take the next one.

`scripts/check-naming.sh` (step 0 of `pnpm test`, no database needed) fails if:

- two pgTAP files share a number, or a migration name does not follow the pattern or repeats a version;
- a migration and its rollback do not pair up;
- compared with `git merge-base HEAD origin/main` (or `main`; `NAMING_BASE_REF` overrides it), a
  migration new on this branch sorts before the latest migration there, or a pgTAP file new on
  this branch uses a number not above the highest there.

Comparing with the merge base catches a `migration new` file, and two PRs that took the same test
number, without a list kept by hand. Without git or a base ref (a shallow checkout) it skips that
last part and says so; the other checks still run. With `REQUIRE_NAMING_BASE=1`, as in the Database job on
GitHub, that is a failure.

## Release and launch checks

Dr. Fatima's consent ruling (30 Nov 2026, required change 2). Where each setting lives and what checks it:

| Setting | Where the real value is set | Checked by |
|---|---|---|
| `AI_ALLOW_FAKE_VENDOR` | Only in a git-ignored `supabase/functions/.env` on a developer's Mac. **Never** with `supabase secrets set` on a hosted project | `scripts/check-release-config.sh` (tracked files, in `pnpm test`); `scripts/check-launch.sh` (the hosted project's secret names) |
| `AI_VENDOR`, `AI_CONSENT_REQUIRED_MAJOR` | `supabase secrets set` on the hosted project; empty in `.env.example` | `check-release-config.sh`; start-up of `ai-extract` refuses `AI_CONSENT_REQUIRED_MAJOR=0` unless `AI_VENDOR=fake` and `AI_ALLOW_FAKE_VENDOR=1` (`_shared/aiConsent.ts`) |
| `consents` rows with major 0 (`0.3-eu`) | Recorded by development builds | `scripts/check-launch-consents.sql`, run by `check-launch.sh` |
| Sign-in settings (SEC-001) | Hosted project: the dashboard, by hand (below). Local stack: `supabase/config.toml` | `scripts/check-hosted-sign-in.sh` (the project's real settings), run by `check-launch.sh`; `scripts/check-sign-in-config.sh` (`config.toml`), run by `check-release-config.sh` |
| No passwords, no email change (SEC-001) | Migration `20270110100000` | `scripts/check-launch-sign-in.sql`, run by `check-launch.sh` |

`supabase/config.toml` holds none of the AI settings, and no CI workflow sets them. The repo has no other deploy config.

- `bash scripts/check-release-config.sh`: part of `pnpm test`. Fails if `.env.example` fills in an AI setting, if
  `config.toml` names one, or if any tracked file (CI workflows included) sets `AI_ALLOW_FAKE_VENDOR=1` or
  `AI_CONSENT_REQUIRED_MAJOR=0`, apart from the local test runs listed in the script.
- `pnpm --filter @tothe100/backend launch:check --project-ref <ref>` with `DATABASE_URL` set (no password; psql
  asks for it, twice) and `SUPABASE_ACCESS_TOKEN`: runs the repo check, fails if `supabase secrets list` shows
  `AI_ALLOW_FAKE_VENDOR`, reads the project's sign-in settings, then runs the password and consents checks. Needs psql
  (`brew install libpq`) and jq. A setting it can't read fails, like a wrong one. It changes nothing. When and how to run
  it: [first internal build, section 6](../../docs/process/first-testflight.md#6-before-real-users-launch-check).
- The consents and password SQL are tested against the local database by `scripts/test-launch-consents-check.sh` and
  `scripts/test-launch-sign-in-check.sh` (part of `scripts/test.sh`), the settings checks with stand-in answers by
  `scripts/test-sign-in-settings-check.sh` (part of `pnpm test`).

### Sign-in settings

Architecture 8.1 says why. **Hosted projects** (staging, production, every region): `config.toml` doesn't reach them by
itself, so set these in the dashboard under Authentication when the project is set up. `check-launch.sh` refuses the
project until every one is right.

| Dashboard setting | Value |
|---|---|
| Confirm email | On. Never off: registering any address would give a session for it |
| Allow new users to sign up, Email provider | On, or new people can't get a code. Passwords are kept out by the migration, not here |
| Secure email change, Secure password change | On |
| Email OTP expiration; length | 600 seconds; 6 |
| Time between two emails to one person | 60 seconds |
| Rate limits: sign-ups and sign-ins; token verifications | 30 in 5 minutes for each network address (the default) |
| Site URL | The project's own address, `https://<project ref>.supabase.co`. A link in an email sends the session there, and the app uses no links |
| Redirect URLs | None |
| Send Email hook | Off: it would replace our emails |
| Anonymous sign-ins, Phone, Web3, SAML, passkeys, custom providers, OAuth server, manual linking, and every provider except Email | Off. When Apple or Google sign-in is built, the check changes with it |
| Emails: Magic Link and Confirm signup | Subject and body of `supabase/templates/sign-in-code.html` |

**The local stack has the same values,** except the two URLs: `config.toml` has an address on this machine as Site URL and
one redirect URL. Never copy those to a hosted project. Two more differences come from the Supabase CLI: without `[auth.email.smtp]` it
ignores `email_sent`, and it doesn't apply the limits for each network address, so the test suites can create many
users. The minute between two emails does apply. A script that needs codes faster asks for them with
`auth.admin.generateLink`, as the integration tests do. After pulling this change, run `supabase stop` and
`supabase start` once: a running stack keeps its old settings.

**Tests:** `pnpm --filter @tothe100/backend test:sign-in` plays every order of events against the running local stack
(CI: "Sync and AI integration tests"). It switches the triggers off for a moment, so don't run it next to another suite on
the same stack.

**If the app ever gets an email change,** `private.refuse_email_change()` must go first, and something must replace it.
The danger: a person puts someone else's address on their own account, that someone opens the link, and their next sign-in
leads into the wrong account. So before it ships:

1. The new address is confirmed with a code typed in the app by the person who is signed in, never with a link. The email
   says which account it is for.
2. Every other session of the account ends when the address changes.
3. A new migration replaces the trigger, and rule 1 and 4 of `scripts/check-launch-sign-in.sql`, pgTAP 45 and the tests in
   `signInTakeover.integration.test.ts` change with it. Architecture 8.1 changes first.

Until then an operator corrects an address by hand, after checking who is asking, and only with Auth's admin API:
`auth.admin.updateUserById(userId, { email, email_confirm: true })` with the secret key. Never with SQL
(only "Restoring a backup" does, on a closed server): Auth keeps the address in `auth.identities` too and searches there, so an update of `auth.users` alone leaves the old address on the
account. Someone who starts an email change outside the app gets an error. The email may still go out, but its links do
nothing.

**Never soft-delete an account** (`deleteUser(userId, true)`). Auth's soft delete writes a scrambled `email_change`, which the
trigger refuses, so it fails. It would also keep the row, and a deleted account must be gone. Our code uses the hard delete
only.

**If an upgrade of Auth changes these columns:** the triggers don't stand in its way, and people can still sign in. If a
column is gone, there is nothing left to refuse, so run `check-launch.sh` again after every upgrade of Auth. pgTAP 45 finds
a missing or switched-off trigger on the local stack and in CI.

**Known and open:**

- A refused email change doesn't count for the minute between two emails, because Auth undoes its own note of the time. So
  a signed-in person can use up the project's emails for the hour, and others then get no code. The database can't stop
  that. The email service must (RF-194), before the first accounts: a limit for each account that also counts refused
  changes.
- Wrong codes are counted for each network address, not for each account. A code of 8 digits would make guessing a hundred
  times harder, but changes what people type. The founder decides before launch; until then it is 6.

**Only a real hosted project can show:**

- that the migration may create the triggers on `auth.users` there (locally the `postgres` role has the same rights);
- that the management API answers with every setting the check reads, and with `false` or an empty text, not `null`, for one
  never touched;
- that the limits for each network address work behind the hosted gateway;
- the takeover orders once by hand on staging, with its Auth version and real emails.

The email service (RF-194) sets how many emails an hour the whole project may send. The check doesn't cover that. A captcha
isn't set up either: without one, someone can keep asking for codes for another person's address, which delays that
person's own code but lets nobody in.

## In CI

The "Database tests" job in `.github/workflows/ci.yml` installs the Supabase CLI (pinned
version), runs `supabase db start` (Postgres only; it applies every migration), then
`supabase test db` (pgTAP through pg_prove) and `bash scripts/test.sh` with `REQUIRE_DATABASE=1`
(migration match and rollback check). It needs no secrets and no hosted project. The "Sync and AI integration tests" job
has the full stack, so the sign-in takeover tests, the receipt round trip and `rehearse-restore.sh` run there. The restore
rehearsal with phones has a job of its own.

## Rolling back a migration

Rollback scripts are run by hand, newest first, against the target database:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f supabase/rollbacks/<version>_<name>.down.sql
```

Each script also removes its row from `supabase_migrations.schema_migrations`. `20270108200000` refuses while
there are confirmed sleep times, and `20270113100000` while there are deleted weights (see the files; once any phone has
phone migration 24, don't run `20270113100000` at all, also when its check passes). `20270119100000` doesn't refuse, but
run it only before accounts open, or with "An alcohol-free day" switched off (see the file). `20270131100000` doesn't refuse
either: only before anyone outside the team uses the app. `20270202100000` refuses while
there is time with people, and is only for before the phone part is out. After `20270120100000`
`sync_pull` still takes the longer cursors phones have saved, but an older version than that refuses them: don't roll back
`20270109100000` or anything before it once phones have synced. Scripts that drop
tables say so at the top: they **destroy the server copy** of that data. Synced records can be
pushed again by the phones, but consent history cannot, so dump `consents` first on any
environment with real users.

## Not yet verified or built

- **Not tested against a hosted project** (staging or production). No cloud project exists.
- **pgTAP tests set the JWT claims** and the `authenticated` role directly, which is how
  PostgREST applies them. Real Auth sign-ins through the API gateway are covered by the app's
  sync integration test (the Sync point below), for check-ins only.
- **Rollbacks not tested on a copy of staging data** (PR checklist L), because there is no
  staging yet.
- **Edge function** `revenuecat-webhook` is not written (F10 needs no `invite` function). `delete-account` and `export-data` run
  against fakes (Deno tests) and the local stack (`scripts/test-receipt-roundtrip.sh`; `apps/mobile`,
  `pnpm test:export-integration`), not against RevenueCat, Apple or a hosted Auth.
- **`ai-extract` and `quota` have not run against a real vendor.** They run in the local edge
  runtime (`supabase start` or `supabase functions serve`) with the fake vendor; the app's
  end-to-end test (`apps/mobile`, `pnpm test:ai-integration`) passes all its cases, but Jest
  still marks the file failed for an undici `markResourceTiming` error raised after the tests
  end (test teardown, not the functions). The first deploy must confirm that the bundler picks up
  `packages/core-ai-extraction` through `supabase/functions/deno.json` (it lives outside
  `supabase/functions`); if not, copy it in a build step.
  The CLI (3.4.0) includes files only inside the nearest folder with `.git`. Run and deploy from a full
  git checkout; in a copy without `.git`, `packages/` is skipped with only a warning.
- **Not modelled yet:** the `subscriptions` history and family groups (F14; only the resulting
  plan is in `private.entitlements`), quit-mode event history, and the rest of F10: names, invites, the
  5-buddy limit, switches, blocks and cheers (`docs/architecture/f10-family-plan.md`, PRs 2a to 4).
- **Scheduled jobs:** no quota reset job is
  needed: the limit is counted per local day. The purge is built (see
  "Scheduled jobs" above).
- **Day boundaries.** The server stores no time zone. Since RF-104 (migration
  `20270101100000_buddy_owner_check_in_day`, pgTAP 32) `shared_status` ends its 7 days on the
  day after the database's `current_date` (UTC) when the owner's phone already wrote a live row
  for that check-in day in an item the buddy is shown, and on `current_date` otherwise. Left as
  is: an owner west of UTC late in the evening gets an empty last day (the UTC date); none of
  their days is hidden.
- **Sync:** tested end to end for check-ins with real Auth sessions through the API gateway
  (`apps/mobile`, `pnpm test:sync-integration`: two phones on one account, a check-in and its
  delete, the same day on both phones, a confirmed meal log as a food day, the weekly review
  (answers with `completed_at`, typed weight, WHO-5, a 10-day focus and its delete), the same
  week on both phones, no consent, and consents: phone B pulls phone A's AI decision and the
  health-off cascade, `done_at` both ways, an AI grant refused by the server after the
  health-data consent was withdrawn).
