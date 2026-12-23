# F10 Family tab: cheers, invites and the phone's copy

Hirao, 22 Dec 2026. **Status: approved in review (#495), with the changes from Gunduz's and Dr. Fatima's reviews. Changed the same day after the [build spec](../design/family.md): sections 5, 8 and 10 (PR H, PR 8 in two parts, sign-out lines, "Not now"). Then for closed and changed countries ([build spec 3.5](../design/family.md#35-family-isnt-open-in-my-country), Dr. Fatima's rulings of 22 Dec): sections 4.3, 4.4, 5 and 10.** Section 4 says what is built.

Behaviour: [Family stories](../product/stories/family.md) (Kataoka, FB1-FB13; written in parallel, may merge just after this). Design: [Family tab and tab dot](../design/other-screens.md#family-tab). This plan unblocks F10 and [RF-110](../process/review-findings-2026-12-05.md).

## 1. The decisions in short

1. **Family does not use sync.** The phone calls one read, `family_overview()`, and replaces its stored copy with the answer. Every change is its own server call.
2. **Shared values stay live.** Score, check-in and focus still come from `buddy_shared_status()` and are held in memory only (architecture 5.3.2, decision 6, unchanged).
3. **A cheer is one of four fixed ids**, at most one per buddy per check-in day, deleted after 7 days or when the link ends.
4. **Ending a link ends both directions**, in one transaction.
5. **Consent is stored per buddy and item.** Today it is per item only, which is a bug for F10 (gap G1).
6. **Turning health information off turns every sharing item off, on the server** (Dr. Fatima, 22 Dec; gap G8). Turning it on again restores nothing.
7. **`buddies` leaves sync** on the server and the phone. Only the Family functions write it.
8. **F10 ships without push.** No push system exists. Cheers show in the app and through the tab dot. The notification is Part 2.

## 2. What exists on `main`

| Piece | State |
|---|---|
| `public.buddies` | One row per direction, four switches, `active` or `ended`. Ended is final (RF-67) |
| `buddy_shared_status()` | Last 7 days per owner, checks switch, item consent and the owner's health consent. Only Smoke-free and Alcohol focus are hidden (gap G7) |
| `leave_buddy_link()` | Ends one direction. No app code calls it |
| Phone | Nothing: Family is a placeholder; `buddies` is in `serverOnlyTables` |
| Not built | Invites, names, the limit of 5, blocking, cheers, push. The `invite` function is only a name in the docs |

## 3. Kataoka's four points, checked in the code

| # | Claim | Result | Answer |
|---|---|---|---|
| 1 | A "no" for one buddy stops the item for all | **True.** `consents` has an `item` and no buddy (`20261128100100_profile_and_consents.sql:39-47`). `private.buddy_item_consented(owner, item)` reads the owner's latest row for that item (`20261128100400_buddies_and_shared_status.sql:66-85`) | Consent gets a link id, and the check uses the owner, the link and the item (section 4.2, PR 1) |
| 2 | `buddies` doesn't sync while health is off | **True**, on both sides. The phone runs no normal pass (`appSync.ts:766`) and the server refuses the table (`20261208100000_health_consent_versions.sql:387`) | Family calls don't go through sync and don't need the health consent, except turning an item **on** (sections 4 and 5) |
| 3 | "Fewer than 6 areas" and "not shared" look the same | **True.** The phone writes no row for a null score (`scoreSnapshotRepository.ts:174`), and the server returns null for "not shared" and for "no row" (`20270101100000_buddy_owner_check_in_day.sql:79`) | Version 1 never shows "Building a score" for a buddy; it shows no score. A flag to tell them apart would share a new fact (few areas measured) for little gain |
| 4 | Invites, names, limit, blocking and cheers don't exist | **True** (backend README, "Not modelled yet") | PRs 2 to 4 |

**Part 1 and Part 2: agreed.** Steps wait because the phone has no `health_daily` table. The notification waits because there is no push. **One cheer per buddy per check-in day: agreed**, and it makes the server simpler: a unique key is both the limit and the protection against sending twice.

## 4. Server

**Built in PR 1** (`20270104100000_buddy_links_end_together`, `20270104100100_buddy_consent_per_link`; pgTAP 37 and 38): everything in 4.2, the last paragraph of 4.3 ("What a buddy gets") and `private.lock_people()`. The rest is planned.

### 4.1 Tables

New tables go in `private`: row-level security on, no policy, no grant to app users; `service_role` gets select and delete. They are reached only through the functions in 4.3. Each has `id`, `created_at`, `updated_at` and the `set_updated_at` trigger. Every user column is `references auth.users on delete cascade` and is in `private.user_data_tables` for deletion, with `erase_with_health = false`.

| Table | Columns | In the export | Kept |
|---|---|---|---|
| `private.family_names` | `user_id` (unique), `name` | Yes | Until the person removes it or the account is deleted |
| `private.buddy_invites` | `user_id` (inviter), `to_name`, `token` (unique, can be null), `status` (`waiting`, `declined`, `accepted`), `accepted_by`, `expires_at` | Yes, without `token`, `status`, `accepted_by` and `updated_at` | Cancelled: deleted at once. Accepted: deleted when it expires. Others: `token` cleared when it expires, row purged 30 days later |
| `private.buddy_blocks` | `user_id` (blocker), `blocked_user_id`, `name` at the time of the block (can be null: the person may have removed their name) | Yes, for the blocker only | Until unblocked, or either account is deleted |
| `private.cheers` | `user_id` (sender), `recipient_id`, `cheer`, `day`, `sent_at` | Yes, for the sender and the recipient | 7 days, or until the link ends |

- **`cheer`** has a check: `well_done`, `keep_going`, `thinking_of_you`, `heart`. The server holds no cheer text; the phone turns the id into words with `core-i18n`.
- **`cheers`** has `unique (user_id, recipient_id, day)` and an index on `(recipient_id, user_id, sent_at desc)`. The 7-day limit is in the query and again on the phone, so a late purge shows nothing old.
- **`public.buddies`** gains, in PR 2a with the first function that fills them, `linked_at timestamptz not null default clock_timestamp()` and `from_my_invite boolean not null default false` (true only on the inviter's own row). `updated_at` can't serve as "accepted at", because a switch change moves it.
- **Names** are the only free text: 1 to 40 characters after trimming, no line break, `/` or `@`, checked on the server. They go through the self-harm check on the phone (T-RS12).
- **The token** is `gen_random_bytes(16)`. It is stored as it is, not hashed, so "Share link again" gives the same link on any of the inviter's phones. It works once, for 7 days, and only starts a link with every item off. It is never logged. In the web link it comes after `#`, so it doesn't reach the web server. It isn't cleared at a decline, because that would show the decline.

### 4.2 Fixes to what exists

**Consent per buddy (G1).**
- `consents` gains `buddy_link_id uuid`, required when `purpose = 'buddy_sharing'`, null otherwise. No foreign key: the record of the decision must outlive the link.
- The check becomes `private.buddy_item_consented(p_owner, p_link_id, p_item)`, with `c.user_id = p_owner and c.buddy_link_id = p_link_id`. pgTAP: the buddy pushes a grant for the owner's link and it has no effect.
- Sharing consent has a required major version. `set_buddy_share` refuses an older version, and `buddy_item_consented` ignores a grant below it. A missing floor means not shared. Major 0 never counts on production.
- **How:** a sharing version ends in the language of its text (`1.0-az`, compliance 3.3), but `consent_major()` expects a market: it reads `1.0-az` and returns null for `1.0-en` and `1.0-ja`. A small `private.buddy_consent_major()` accepts only `en`, `az` and `ja`. The floor is one row in `private.consent_floors` with purpose `buddy_sharing` and market `all`; the table's checks and `set_consent_floor` learn that pair, so the audit trail stays the same. The migration sets it to 1, `seed.sql` lowers it to 0 on local machines only, and the launch check also fails when it is missing or under 1. `consents.language` is filled from the version.
- The phone already skips consent rows that have an item (`packages/platform-storage/src/consents.ts:229`).

**Health information off (G8).** When a health-data "no" reaches the server, whatever phone or path it came from, the same transaction sets every sharing switch of that person to off and writes a "no" consent row for each item that was on. It applies to every "no" that arrives, even one older than the latest decision. Only active links change: an ended link shares nothing, and a change would restart its 30 days. pgTAP: "no" then "yes" in one push leaves every item off; a "no" from a second phone does the same; the buddy gets nothing.
- **Where: an `after insert` trigger on `consents`,** like `delete_events_on_withdrawal` (`20261220100000_events_allow_list.sql:207-213`), but without its "only when it is the latest decision" test. A trigger covers every path; code in `sync_push` would cover one. It is security definer, because `sync_writer` can no longer write `buddies`.
- **Order inside a push (checked):** `sync_push` handles the rows one by one in the order sent, in one transaction, and the phone sends its queue in the order written. The trigger runs per row, so the result is the same in any order. A resent "no" that is already stored inserts nothing, so it can't turn off items chosen later.
- **A raised health-consent floor changes no switch.** The existing health check already pauses sharing. pgTAP: after a raise the buddy gets nothing until a new "yes", then the same items; a "no" instead turns every item off.
- "Delete my health information" writes no consent row, so it changes no switch.

**Both directions end together (G2).** An `after update` trigger on `buddies` that fires only when an **active** row changes to `ended` or `deleted`: the opposite row ends too, and the cheers between the two people are deleted (the cheers part comes in PR 4, with the table). Deleting an old ended row, as inviting again does, leaves a new link between the same people alone. Until PR 2b the only way to end a link is `leave_buddy_link`, which needs the other person's row id. A phone can't read that id any more, and no app code calls it.

**`buddies` leaves sync.** Its sync path could deadlock with the G2 trigger, could turn a switch on with no consent row, and has no user. PR 1 removes it from `sync_table_mode` (start from `20261217100000_health_numbers_entry.sql:88`) and from `packages/platform-sync/src/consts/syncTables.ts:12` and `syncTableLists.test.ts:27`, revokes UPDATE from `sync_writer` and drops `owner_update`.

**A buddy no longer reads the owner's row (G3).** `owner_or_buddy_select` becomes `owner_select_active`, for the caller's own **active** rows only, so an ended link can't be seen through the Data API either. Test 01 requires a policy named `owner_select` to be exactly `user_id = (select auth.uid())`, so this one has its own name and takes the place of `owner_or_buddy_select` in that test's reviewed list.

**Ended links are purged (G4)** 30 days after they end, by a batch of their own in the daily job, because the job's main loop covers only synced tables. Any change to the job starts from `20261220100000_events_allow_list.sql:95`, not from the older purge file, or the 13-month events purge is lost. A partial index on ended and deleted rows keeps the daily search small.

**Focus areas (G7).** Focus progress uses an allow-list: Activity, Food, Fitness, Sleep, Family and friends, Purpose. Any other area gives null, and its focus days don't move the 7-day window. pgTAP covers Smoke-free, Alcohol, Mood, Body and Health numbers.

**Rows that already exist.** The staging project was created empty on 10 December (status.md, item 13); nobody has checked it since, so PR 1 doesn't assume it is empty. The migration ends every existing link (no invite flow has ever created one) and adds the consent check as `not valid`. Old sharing rows without a link id never count.

**Tests that change in PR 1:** 03, 11, 13, 14, 21, 25, 30-33 (consent per link); 01 (policy and function lists) and 19 (kept columns, and the reason "the buddy must see that it ended"); 03, 05, 13, 24, 33 (`buddies` out of sync). The 10 files with sharing consents need `1.0-en` instead of `v1`, and 13:278 expects 7 floors instead of 6. The tests that read `buddy_shared_status()` change once, for the link id and the new shape together. Tests 05 and 24 each get a named exception for `buddies`.

Later: 07:78 and 14 list the private tables, so they change in PRs 2a and 4.

### 4.3 Functions

All are `public`, security definer, `search_path = ''`, executable by `authenticated` only, and act on `auth.uid()`. pgTAP 01's list of definer functions grows with them. They replace the planned `invite` edge function: no outside service and no secret is involved, so SQL in one transaction is simpler and safer.

| Function | What it does |
|---|---|
| `family_overview()` | Section 5 |
| `set_family_name(p_name)` | My name, which my buddies see. Null removes it, only when I have no active buddies and no waiting invites |
| `create_buddy_invite(p_invite_id, p_to_name)` | The phone makes the id. A repeat with the same id returns the same invite and link, and updates the name if it was edited. Needs my name (`name_required`). Refuses at the limit of 5. An id that belongs to someone else gives 42501 |
| `cancel_buddy_invite(p_invite_id)` | Deletes my invite; also "Remove" on an expired one |
| `read_buddy_invite(p_token)` | `{ status, name }`. The first that fits: `closed` or `unknown` (the caller's own market, checked before the link is looked up, so the answer is the same for every link), `own`, `unavailable`, `already`, `full`, `open`. If the inviter's market isn't open: `unavailable` |
| `answer_buddy_invite(p_token, p_accept)` | Same checks and order. Accept also needs my name (`name_required`), creates both rows with every switch off, and marks the invite `accepted`. Decline sets `declined`; the inviter's overview still says waiting |
| `set_buddy_share(p_link_id, p_item, p_on, p_consent_version)` | Writes the switch and the consent row together, with the server's time as `decided_at`. **On** needs an active link, the health consent (`consent_required`) and a current version (`consent_version_old`). Turning `steps` **on** is refused until Part 2. **Off** always works on my own row |
| `end_buddy_link(p_link_id, p_block)` | Remove, or remove and block. Works on my own row, also when it has already ended, so a block made offline isn't lost because the other person left first. Writes a "no" for each item **I** had on. Replaces `leave_buddy_link`, which is dropped |
| `unblock_buddy(p_block_id)` | Deletes the block. The link does not come back |
| `send_buddy_cheer(p_link_id, p_cheer, p_day)` | Below |

- **No probing.** `unavailable` is the one answer for expired, used by someone else, cancelled, declined, unknown and blocked. A link id that isn't the caller's gives 42501.
- **The limit of 5** counts active buddies plus my own waiting invites, for the inviter and for the person accepting. A declined invite counts as waiting until `expires_at`, everywhere, so a decline stays silent. Expired and accepted invites don't count. On accept, the invite being accepted isn't counted against the inviter.
- **Lost replies.** An accepted invite stays until it expires. The same person repeating the accept gets `accepted` again while the link is active; anyone else gets `unavailable`. `read_buddy_invite` answers `already` to the person who accepted, while the link is active. A decline never overwrites an accepted invite. Accepted invites are not in the overview.
- **When a consent row is written.** Only when the switch, the latest decision for that link and item, or the version of a "yes" changes. pgTAP: after the required sharing version is raised, "Share" on the new text stores a new "yes" and sharing starts again. So "Not now" on an item with no decision yet stores a "no", and tapping it again stores nothing more.
- **A "no" is never refused.** That covers an off, a remove, a block and a health "no". Each "no" row copies the `consent_version` of the latest decision for that link and item. If there is none, the switch goes off and no row is written. Off, `end_buddy_link` and the health-off trigger never check a version. pgTAP: a switch that is on with no consent row. "Not now" is the one "no" that names its own version, the text that was shown: the phone sends it in `p_consent_version`, which is null for a plain off.
- **Locks.** `answer_buddy_invite`, `end_buddy_link` and `send_buddy_cheer` take an advisory lock on both people through `private.lock_people()`, in the order of the lock keys. Id order isn't enough: two ids can share a key. `create_buddy_invite`, `set_buddy_share`, `set_family_name` and the health-off trigger lock the one person. After the lock, every check runs again in a separate statement. Accept finds the inviter from the token, locks, then reads the invite again `for update`. `decided_at` (in `set_buddy_share`, `end_buddy_link` and the trigger), `linked_at` and `sent_at` use `clock_timestamp()`, read after the lock: `now()` is the start of the transaction, so a call that waited for the lock would get too early a time. `set_buddy_share` is in the list so that an "on" can't slip in beside a health "no".
- **Account deletion** doesn't take the lock and can rarely deadlock with a remove. Postgres then cancels one of the two, so the deletion must be retried.
- **Releases.** Deploy the server first. Never remove these functions or change their signatures while a released app uses them.
- **Two-session test.** pgTAP runs in one session and can't test races. PR 1 added `scripts/test-buddy-locks.sh` with two database sessions: both people leave at once, two health "no"s at once, and a health "no" that waits for the lock. PR 2a adds: two people accept one link; two accepts reach the limit; PR 2b adds: an accept meets a remove. PR 3 adds "on" against a health "no".
- **Re-inviting.** Accepting first tombstones an old ended pair, because `buddies` is unique among live rows (5.3.2, decision 2).

**Sending a cheer.** `p_link_id` is my own row (me to them). In one transaction the server:
1. checks that both directions are active, else 42501;
2. checks the preset, else 22023;
3. checks that `p_day` is within one day of the server's UTC date, else answers `expired`. The server stores no time zone, so it can't check the day more closely (RF-104). A changed app could send three cheers at once, never more;
4. inserts with `on conflict do nothing` and answers `sent`, or `already` when that day's cheer exists. The first cheer of the day wins.

The sender is never told whether the cheer was seen.

**What a buddy gets.** `buddy_shared_status()` sends only what is shown (PR 1): one row per link instead of seven days, with the caller's own link id, the window's last day, the newest score in the window, and that day's check-in and focus days. No row when there is nothing to show.
- **Both directions must be active,** or there is no row.
- **Check-in is true or null, never false,** and no focus day counted is null too. The buddy is never told "shared, but not done".
- **Steps are Part 2.** They are not in the answer and don't move the 7-day window, even if the switch is on.

### 4.4 What happens when something ends

| Event | Links | Cheers | The other person |
|---|---|---|---|
| Remove | Both ended, purged after 30 days | Deleted at once | The row is gone at the next refresh; no message, no dot |
| Block | Same, plus a block row | Deleted at once | The same as Remove |
| Health information off | Kept, every item off | Kept, and still work | Sees no shared values |
| A new required version of the health consent | Kept, items paused. "Yes": they continue. "No": every item off | Kept, and still work | Sees no shared values until a "yes" |
| A market closes, or a person changes to a closed market | Kept, every item off in both directions; no "no" is written. Nothing restarts when it opens | Kept until their 7 days end, but not shown | Sees no shared values. Never told why |
| A person changes to another open market | Kept; that person's own items go off, no "no" is written | Kept | Sees no shared values until they are turned on again. Never told why |
| Delete my health information | Kept, switches kept | Kept (a cheer is not health data) | Sees none of the deleted data |
| Delete my account | Both deleted | Sent and received deleted | The row is gone at the next refresh; waiting invites stop working |
| Sign out | Kept | Kept | Nothing changes |

**Export.** My name, invites (without the answer), active links with the buddy's name and my switches, blocks with the name, and cheers I sent or received that are still kept, with the other person's name. No token, no other person's account id, and nothing a buddy shared with me.

**How (PR 2a).** Today's export copies whole rows (`20261213100000_export_without_deleted.sql:38`). A list of columns to leave out would fix the token, but it can't add a buddy's name, and the registry allows one exported user column per table, so it can't give cheers to both people. Instead `private.family_export(p_user)` names every field it returns, and its answer goes in `tables` under the same table names. A new registry column, `own_export`, tells the general loop to skip these tables; `include_in_export` stays true, so tests 04 and 15 still list everything. A column added later stays out until someone adds it. Invites are ordered by `created_at`, because the general order (`updated_at`) would show which one was declined. Cheers join the function in PR 4. A table with no rows gives an empty list, and `service_role` gets execute.

## 5. How it reaches the phone

**Decision: a separate read, not the sync pull.** This changes what RF-110 and 5.3.2 decision 6 expected, that a sent invite shows up when the owner's `buddies` row changes on pull. Reasons:
- `sync_pull` doesn't report hard deletes. When a buddy deletes their account, the phone would keep showing them.
- Sync stops when health information is off, except for waiting consent decisions. Remove and Block must work then.
- `buddies` has no waiting state. An accepted invite is a **new** row, not a changed one.

Trade-off: the whole answer is fetched each time. With at most 5 buddies it is one small call.

**`family_overview()` returns:** `asOf` (server time); my name; each buddy (my link id, name, `linkedAt`, `fromMyInvite`, my switches for them, the last day I cheered them, their latest cheer from the last 7 days with its server time); my waiting and expired invites, with their links and `expiresAt`, in the order they were made (`updated_at` would show which one was declined); people I blocked, with the block id. A switch counts as on only when its own sharing consent counts. The health agreement plays no part here: while it is paused, the switches still come back as on, because the agreement screen lists them. It holds no health value and never says what a buddy shares. It also returns `market` (`open`, `closed` or `unknown`, for my own market) and, for each buddy, `canShare`: false when either person's market isn't open, without a reason. A link with `canShare` false comes without cheers.

**When it is called:** the app comes to the front, after each sync pass, when Home or Family opens, and after a Family action. At most once a minute, except when Family opens or after an action. The limit is for the overview only: **shared values are read fresh each time Home or Family opens.** Both go through `boundRpc`, so another account's session gets nothing. A late answer never overwrites a newer one.

**Stored on the phone**, in `sync_state` inside the encrypted database, so no phone migration is needed. All four are class `setting` in `syncStateMarkClasses`.

| Key | Holds |
|---|---|
| `family.overview` | The last answer |
| `family.pending` | Actions waiting for internet: item off, remove, block, cheer. An off, remove or block also keeps the person's name and whether they were getting anything, because the "may still see" lines outlive the row. A health "off" made while something was shared leaves a mark here until the health "no" has been sent |
| `family.lastSeenAt` | "Family last seen", a server time |
| `family.openInvite` | The link code of an invite opened before sign-in or before onboarding is finished, so it shows by itself once. Deleted when the invite has been shown, whatever the person does there, or after 7 days. After ✕, only the link opens it again |

- **Offline.** The list shows from the stored copy with pending actions applied, so a removed buddy doesn't come back. Turning an item on, inviting and accepting need internet. The outbox isn't used: it holds records, and sync stops with health off.
- **An invite that expires while the phone is offline** shows as expired from `expiresAt`, and "Share link again" goes. The server's answer always wins later.
- **"Not now" isn't stored if the call fails.** It isn't put in `family.pending`. The sheet closes, the item stays off, no message shows, and the overview is read again when possible. Nothing was shared, so nothing is at risk; only the record of that one "no" is missing.
- **`consent_required` from `set_buddy_share`** can mean "off" or "agreement below the floor", and the overview doesn't say which. The phone runs a sync pass (`consents` come first) and reads the floors again; then `healthConsentStatus` gives the right text.
- **Order.** Waiting offs, removes and blocks are sent before anything else in every pass, including consent rows. While one is unsent, this phone doesn't push a health-data grant or health rows. Test: health off, item off and buddy removed offline, health on again, reconnect: the buddy never gets a value.
  - A waiting health "no" goes before a later "yes". The queue already keeps that order; PR 5 also holds the "yes" back when the "no" was parked after errors.
  - **In the code:** `canSync` (`appSync.ts:754`) is also true while an off, remove or block waits. `run` sends the Family actions first. While one is unsent, the pass sends only "no" consent rows: an AI-reading "yes" needs the health "yes" on the server and would be refused. A pending "Delete my health information" still runs. The check is made each time the queue is read, so an action added during a pass counts too.
  - **Accepted limits.** An off waiting on a second offline phone reaches the server only when that phone connects. And if the server kept failing an action, health sync would wait with it; so the server never refuses an off, remove or block on the caller's own link (pgTAP).
- **Health off on this phone** also sets every switch in the stored copy to off, at once. While the health "no" is unsent, every item shows as off even after a fresh overview.
- **A failed off, remove or block is tried again by itself**, with the same growing wait as sync (30 seconds up to 15 minutes), also while the phone is online. The "until you're online" line stays until it has gone.
- **Retries are safe.** Repeating an off or a cheer changes nothing. A 42501 drops a waiting action only after a fresh overview confirms the link is gone. `expired` drops a cheer.
- **Sign-out and wipe** delete everything with the database. Sign-out first tries to send `family.pending`. A waiting off, remove or block that can't be sent counts in the unsynced warning, which also says that the buddy can still see what was shared. A waiting health "no" warns: "Your buddies may still see what you shared. If you sign out now, this change won't be made." A waiting cheer doesn't count. The sign-out check returns the names and the health mark with the count, so the screen can show its lines. A new account starts with an empty database.
- **Session lost without signing out:** the stored list stays, shared values are cleared from memory, and waiting actions wait for sign-in.
- **Shared values** stay in memory and go when the app closes. Values read before the 04:00 change of check-in day stop showing. For "today" the phone uses the last day of the window. For an owner west of UTC late in the evening that day is empty, so nothing shows (known limit, RF-104). It never shows anything false.
- **`buddy_invite_sent`** doesn't reveal health. `appSync.test.ts:645` reads one migration file and expects every event to reveal health, so PR 5 changes both. Events don't sync while health is off, so it waits until then.

**Code.** Calls and answer checks in `platform-sync` (`family.ts`); the stored copy and pending actions in `platform-storage`; screens in `apps/mobile/src/features/family`.

## 6. The tab dot (RF-110)

A pure function, `hasFamilyNews(overview, lastSeenAt)`: true when a buddy's latest cheer has `sentAt`, or a buddy with `fromMyInvite` has `linkedAt`, later than `lastSeenAt`.

- **First run:** when `family.lastSeenAt` is missing, it is set to `asOf` of the first answer, so old cheers are not news.
- **Clearing:** when Family is shown, `lastSeenAt` moves to the newest news shown, using the server's time, not the phone's clock. The earlier value is kept in memory for that visit to mark items "New". News that arrives while Family is open shows "New" and moves it again.
- **Someone leaves, is removed or blocked:** they are not in the next answer, so their news and the dot go.
- **Offline:** the stored copy gives the same dot as before.
- Shared values are not in the overview, so they can't set the dot.

This meets checks 1 to 7 of the spec. Check 8 needs the notification (Part 2).

## 7. The cheer notification (Part 2)

**Today there is no push:** no token, server sender or iOS push entitlement, and a release test keeps the entitlement out (`apps/mobile/release/appIdentity.test.ts`). PRD F16 says "no push server, no push token"; the notifications design lists a buddy cheer notification. A phone can't schedule a notification for something it doesn't know yet, so both can't hold. **Chosen: F16 holds for the first F10 release.** The "Buddy cheers" switch stays hidden until delivery works.

When it is built:
- **Needs** the Apple and Google developer accounts, a hosted project, the push entitlement, a PRD F16 change and Dr. Fatima's review.
- **Switch.** Off by default. On stores a row in `private.push_tokens`: user, token, platform, app language, time zone. Off, sign-out and account deletion remove it. No row, no push. A token belongs to one account only.
- **What leaves our server:** the token and one fixed sentence, "You have a new cheer.", in the app's language, plus the type `buddy_cheer`. Never a name, the cheer, a count or an id.
- **Who sends:** an edge function, straight to Apple (APNs) and Google (FCM). Not Expo's push service: it would be one more US processor. Trade-off: about 1 more day.
- **How it starts:** `send_buddy_cheer` pings the function through pg_net with an empty body, because ids must not go in that queue (11.1). The function reads the waiting cheers itself.
- **Limits:** 2 per check-in day and none from 21:30 to 08:00, in the stored time zone. Skipped ones are never sent later; the dot shows them.

## 8. Gaps found, and spec conflicts

**Gaps to fix before F10** (all in PR 1 except G5 and G9):

| # | Gap | Where |
|---|---|---|
| G1 | Sharing consent is per item, so a "no" for one buddy stops it for all, and a "yes" doesn't say for whom | `20261128100400_buddies_and_shared_status.sql:66-85` |
| G2 | Leaving or ending a link ends one direction. The other person's row stays active, so the person who left still sees their data | `20270102100000_buddy_leave_and_ended_final.sql:57-62` |
| G3 | A buddy can read the owner's whole row, with switches that are on but not consented, the owner's `device_id`, and that a link was ended (it should be silent) | `20261128100400_buddies_and_shared_status.sql:53-54` |
| G4 | Ended links are never purged; the job removes only tombstones | `20261203100000_purge_job.sql:36` |
| G5 | The export includes the buddy's account id. Built in PR 2a | `20261213100000_export_without_deleted.sql:38` |
| G6 | `buddies` is labelled F14 in the table lists; it is F10. The line goes when `buddies` leaves sync | `apps/mobile/src/sync/syncTableLists.test.ts:27` |
| G7 | A Mood, Body or Health numbers focus shows its days to a buddy; only Smoke-free and Alcohol are hidden | `20270101100000_buddy_owner_check_in_day.sql` (output and window) |
| G8 | Sharing starts again by itself when health information is turned back on | `buddy_shared_status()` checks only the latest health decision |
| G9 | **The phone's part of the health agreement versions ([architecture 13.4](architecture.md#134-health-consent-versions-build-design-c1-c7-1-dec-2026-hirao)) is mostly not built** ([RF-127](../process/review-findings-2026-12-05.md)). Read in the code on 22 Dec, not run: it stores the old dated version (`2026-11-29-eu`), no language, and a new install never saves its market. Withdrawing and giving the agreement again later record the old version too. `healthConsentStatus` doesn't exist. The code that fetches and compares the floors exists in `platform-sync`, with tests, but the app never calls it and stores no floor. The server counts such a "yes" as no agreement, so it refuses to turn an item on, shares nothing, and refuses all health sync. **Built in PR H (23 Dec)**, see [architecture 13.4](architecture.md#134-health-consent-versions-build-design-c1-c7-1-dec-2026-hirao), "Phone as built" | Before PR H: `apps/mobile/src/consts/onboarding.ts:145-178`; `apps/mobile/src/hooks/useOnboarding.ts:193`; `apps/mobile/src/aiConsent.ts:143,156`; `packages/platform-sync/src/consentVersions.ts`; `setConsentMarket` is called only in tests; `20261208100000_health_consent_versions.sql:317` |

**Conflicts:**

| Specs | Chosen |
|---|---|
| RF-110 and 5.3.2: accepted invites arrive on pull. The code: section 5 | `family_overview()` |
| One "What I share" list (design). Switches per buddy (server, stories) | Per buddy |
| H15: other items stay visible when a buddy's health consent is off. Server: nothing is shared | Nothing: every item comes from health information |
| "Reached her step goal" (design). The server has a count only | The count, in Part 2. The goal depends on age, so it would hint at it |
| pgTAP 19: "the buddy must see that it ended". Design: silent | Silent; the test's reason is updated in PR 1 |

## 9. Privacy: ruled, and for counsel

**Ruled by Dr. Fatima (22 Dec):** the order of waiting actions (5), the export (4.4), the required sharing version, the focus allow-list, and health off turning every item off (4.2). Consent rows gain the link id, so each decision names one link; after the link is purged, the id shows only that each decision was about one separate link, not who the buddy was. Names, invites, blocks and cheers join the data inventory with the times in 4.1. The stored overview keeps buddies' names, cheers and invite links on the phone, encrypted, and no shared value.

**Export format document** ([F15 plan 4](f15-privacy-and-account-plan.md#4-export-my-data)): "If someone says no to an invite, the export doesn't show it. Links that have ended aren't listed. Your sharing choices for them stay in your consent history, without a name."

**For counsel, before F10 leaves the team:**
1. May someone share with a buddy who lives in another country?
2. May we keep the name of a person who doesn't use the app (the invite's `to_name`), and what must we tell that person?
3. May the export leave out that an invite was declined, and that someone else blocked the person?
4. When we ask for the health agreement again, may existing sharing choices continue after a "yes" if we say so beforehand?
5. May the export leave out ended links, including those the person ended?

Also Japan Q4, EU/UK/US Q30 and Azerbaijan Q7.

## 10. Build plan

Server migrations take the next free names when they are built. Each has a rollback and pgTAP. Screens stay behind one build flag, off until PR 11, so no half-built Family tab reaches a build.

| PR | What | Owner | Needs | Days |
|---|---|---|---|---|
| H | Phone, agreement versions (G9, RF-127, architecture 13.4 phone items 1 to 4): version `{major}.{minor}-{market}` with `uk`, `us` and `ww`, in onboarding and in `aiConsent.ts` (give and withdraw); the language on each health decision; the market saved with the first decision; the floors fetched on app open and stored, with the code already in `platform-sync` (`consentVersions.ts`: don't write it again); `healthConsentStatus` on top of its `healthGrantCounts`, and everything that asks "is health on" uses it. Includes the two fixes in `ConsentStep.tsx` (below). Every place that works out the market from the phone's region uses the saved one once it exists. Test against local Supabase: a new install can sync health and turn an item on | Gunduz | None. **Blocks every build**, because RF-130 needs it. Before 8a is tested, and before the first hosted project | 3 |
| 1 | Server fixes G1 to G4, G7 and G8; `buddies` out of sync (server and phone lists); the new `buddy_shared_status()` | Gunduz | This plan merged | 4 |
| 2a | Server: names, invites, accept, the limit of 5, `family_export` (G5), invite purge, two-session test; the `buddy_invite_sent` event name; the list of open markets, turning sharing off when a market closes or a person's market changes; the market on each sharing consent (below) | Gunduz | 1, H (RF-127) | 3.75 |
| 2b | Server: `end_buddy_link` with its "no" rows, block, unblock | Gunduz | 2a | 1.5 |
| 3 | Server: `family_overview()` with `market` and `canShare`, `set_buddy_share()` | Gunduz | 2b | 1.75 |
| 4 | Server: cheers table, `send_buddy_cheer()`, cheers in the overview and export, purge | Gunduz | 3 | 1 |
| 5 | Phone, no screens: calls, stored copy, pending actions and their order, sign-out count, `hasFamilyNews`, the event. Every Family call goes through `boundRpc` and is added to RF-126's token test (4c) | Gunduz | 4 | 3.5 |
| 6 | Family list with all states, shared values, remove, block, unblock (FB5, FB7, FB8). Its dialogs use the scroll view that RF-130 adds to the shared `ConfirmDialog`. Also the closed and unknown states ([build spec 3.5](../design/family.md#35-family-isnt-open-in-my-country)) | Sulaman | 5, RF-130, Halimat's build spec | 3.5 |
| 7 | Invite and accept (FB1-FB3), and removing my name when I have no buddies or invites, with `tothe100://` links for team tests | Sulaman | 6 | 2.5 |
| 8a | What I share, with the consent text (FB4), for health on and health off; the Me row; the F10 lines on the health-off dialog and the delete screen; the **sign-out lines** (`account.signOut.buddiesLine`, `account.unsynced.buddyLine`, `account.unsynced.buddiesLine`); the "sharing isn't available" state and the rows hidden while Family is closed; "Needs internet" and the buddies dialog on the country change (below) | Sulaman | 6, H, RF-130, text signed by Dr. Fatima | 3.25 |
| 8b | An updated agreement: the "changed" line on onboarding screen 3 (architecture 13.4 phone item 5; on the health consent screen it is built in RF-156, and "update the app" in both places in RF-130), the two "paused" texts on What I share, and the box that lists what will be shared again, on that screen **and on onboarding screen 3**, with the read a new phone needs for it (below) | Sulaman | 8a, H. The texts are in the [build spec 12.3](../design/family.md#123-the-updated-health-agreement), signed by Dr. Fatima, except "What's new", which is written with each new major version | 2 |
| 9 | Send and receive cheers (FB6) | Sulaman | 6 | 1.5 |
| 10 | Tab dot, RF-110 (FB10) | Sulaman | 9 | 1 |
| 11 | Home's Family card (FB9); flag on | Sulaman | 7, 8a, 8b, 10 | 1 |
| 12 | Two-phone test plan and run | Malik | Plan after 5, run after 11 | 2.5 |

**Part 1 total: about 35.75 days** (Gunduz 18.5, Sulaman 14.75, Malik 2.5), without RF-130, which takes over 1 day of this work (from PRs 6 and 8b). PRs 7, 8a and 9 can run in any order.

**Conditions (22 Dec, after the review of PR 1):**
- **PR 2b merges before PR 3.** Leaving a link must store the "no" rows before anyone can turn an item on.
- **The export fix (G5, PR 2a) ships in the same release as accepting an invite,** never after.
- **PR 3: `sync_push` refuses `buddy_sharing` consent rows.** Only the Family functions write them. Otherwise a changed app could send a "yes" dated in the future that outranks later "no" rows.
- **PR 3: app users lose direct read of `buddies`** when `family_overview()` replaces it, because the row still shows `buddy_user_id`.
- **The sharing consent stores the market** (Dr. Fatima, 22 Dec), in its own column `consents.market`, from PR 2a, so before text `1.0`. The server fills it from the saved country on a "yes"; a "no" copies it from the decision it follows. It is required for new `buddy_sharing` rows and null for every other purpose.
- **Family stays off in any market counsel hasn't cleared** (next paragraph).

**Family per market: a server list is needed, in PR 2a.** The sharing floor is one for all markets and the build flag is one for all phones, so neither can keep one market off.
- **The list:** `private.family_markets` holds the open markets. The migration opens none; `seed.sql` opens all on local machines only. Opening or closing one records who approved it and when, like the floors.
- **The market** is the person's saved one (`user_settings.consent_market`, PR H). One helper, `private.family_market_state(p_user)`, answers `open`, `closed` or `unknown` (no saved market). Only `open` allows anything. PR H must also send the market after a health "no", or that person could never use Family.
- **Both people** must be in an open market, also when the markets differ. Whether sharing between two countries is allowed at all is counsel's question 1 (section 9).
- **Not open means:** no new name, invite, accept (PR 2a), switch on (PR 3) or cheer (PR 4), and `buddy_shared_status()` returns nothing (PR 2a). The refusal is `closed` or `unknown` for my own market. If only the buddy's market isn't open, it is `not_possible` for a switch or a cheer and `unavailable` for an invite. Off, remove, block, unblock, cancelling an invite and removing my name always work.
- **When a market closes (PR 2a),** the same transaction turns every item off, in both directions, on each active link with a person in that market. It writes no consent row, because nobody said no. The market's change record keeps who closed it and when. When it opens again everything stays off, and each person chooses again.
- **When a person changes their country (PR 2a),** a trigger on `user_settings` turns that person's own items off, and both directions if the new market isn't open. It writes no consent row. This ships together with accepting an invite, never after (Dr. Fatima, 22 Dec; RF-130).
- **Race:** every action that needs an open market reads both people's `user_settings` rows and market rows `for share`, before it touches `buddies`. Closing a market or changing one's own waits for it, and then turns the item off.
- **On the phone:** PR 5 stores `market` and `canShare`. PR 6 shows the closed and unknown states, PR 7 the invite texts, PR 8a "Sharing with {name} isn't available. Nothing you chose to share with {name} is being shared." and the hidden rows, PR 8b "Read the agreement", PR 9 hides Cheer, and PR 11 hides Home's card. If the server says `unknown` but this phone has a saved market, it runs a sync pass and reads again. `closed` or `not_possible` from an action makes it read the overview again.
- **Changing the country** is [RF-130](../process/review-findings-2026-12-05.md), before any build and before F10. PR 6 links to that row from the closed text.
- **Changing the country needs internet when something is shared (PR 8a;** Dr. Fatima, 22 Dec). Otherwise someone could change the country offline and change it back, and the server would never turn the items off, although the dialog said so.
  - It applies when any of my items is on in the stored list, or when the app can't tell (signed in or session lost, with no stored list). Offline, the row says "Needs internet" (existing text). When the app knows nothing is shared, the change works offline.
  - Checking the connection isn't enough. The new country is sent first and saved on the phone only after the server has accepted it. If that fails, nothing changes. Then my switches in the stored copy go off at once.
  - Tests: offline with an item on, and offline with no stored list: no change; online, but the call fails: no change; offline with nothing shared: it works.
  - It must be in the first release with accepting an invite. The build flag keeps accepting off until PR 11, so 8a is in time.
- **The buddies dialog on a country change (PR 8a;** Dr. Fatima, 22 Dec). With F10 a dialog also shows in the two cases that have none in RF-130: health information is off, and going back to a "yes" that still counts. It shows when the person has buddies or the app can't tell. It may be left out only when the new country is known to be open. The phone knows only whether its own saved country is open, so in Part 1 it always shows; its text says "If they aren't available there", which is true either way. Trade-off: sometimes one dialog more than needed, but no list of countries on the phone.
- **Before sign-in** the phone doesn't ask which markets are open. That would need a call open to anyone, and contact with our server before there is an account. The signed-out screen says "Buddies aren't available in every country."
- **Trade-off:** about 3.25 days in total (1 for the list, 2.25 for the closed and changed country). In return a market opens or closes on the server, without an app release.
- **Tests:** closed or unknown refuses each new action; off, remove and block still work; closing turns both directions off and writes no consent row; opening again shares nothing until a new "yes"; a person who moves to a closed market and back gets the same; a change between two open markets turns off only that person's items; an "on" that meets a closing ends off (two sessions); valid, used and invented links all give `closed` to a person in a closed market; the buddy's side never gets a reason.

**Why this changed (22 Dec, build spec question 15).** The total was 27.5. The build spec added 6 days, the market list 1, and the closed and changed country (build spec 3.5) 2.25. RF-130 takes 1 day out of it: the scroll view for `ConfirmDialog` and the "update the app" state are needed there first. That state is also on onboarding screen 3, because "I already have an account" brings a signed-in person there before F10 exists.
- **PR H is its own PR, first (3 days).** It isn't only about the "paused" text: without it nobody can share anything, on any server. It is late work from 13.4 that the first hosted project needs anyway. Trade-off: 3 more days for Gunduz; it comes before his other F10 PRs, because RF-130 needs it before any build leaves the team. PR H uses test text `0.1`, which counts only on a local server (floor 0). On a hosted server (floor 1) sharing also waits for the `1.0` agreement text that counsel checks.
- **PR 8 is split.** 8a is 2.5 days, not 2: the sign-out lines add 0.5 (one new line, two warnings, and the names from the sign-out check); the country rules above make it 3.25. 8b was 2.5 and is now 2 (RF-130 builds "update the app"): 1 for the health consent screen and the paused texts, 0.5 for the box on onboarding screen 3 (its own lines, and a layout without the sticky footer), 0.5 for the read on a new phone.
- **8b is done before the flag goes on (PR 11)**, not only before an agreement version is raised. A raise can be urgent, and phones already in use must be able to show the right text that day. Until 8b, 8a must not show the "health information is off" text for `askAgain` or `updateApp`: the switches just can't be turned on.

**Two fixes in `ConsentStep.tsx` (onboarding screen 3), in PR H.** Both were read in the code on 22 Dec, not run. They go in H, not 8b, because H changes the value this screen reads; left for 8b, a person asked again in between could pass with a box that was already ticked, and their "yes" would not be stored.

| Today | Rule | Test (Malik) |
|---|---|---|
| The box starts ticked when the last answer was "yes" (`useState(healthConsent === 'granted')`) | Ticked only when `healthConsentStatus` is `granted`. If the status changes to anything else while the screen is open, the box empties | The last answer is a "yes" below the floor: the box is empty, "Connect" shows the tick line and stores nothing. A "yes" that still counts: ticked, as today. The status changes to `askAgain` while the screen is open: the box empties |
| Nothing is stored when the answer is the same as the last one (`storeDecision`) | Skip only when the answer **and** the version are the same as the last row, and a "yes" still counts | The last row is "yes" `0.1-eu`, the text is now `1.0-eu`: after ticking and "Connect" there is a second row, "yes" `1.0-eu` with the language, and the status is `granted`. Going back and tapping again stores no third row |

**The box on a new phone needs one more read (PR 8b).** Without it the box would never show there: before a "yes" on this phone nothing is pulled (`canSync`, and the pull list for a pass without health consent is empty), so the phone sees `none`, never `askAgain`.
- After sign-in, before screen 3, the phone reads `user_settings`, `consents`, the floors and `family_overview()`. The server allows these without the health agreement.
- The first two are **kept in memory only**, and used only to decide whether the "changed" line and the box show. They start no sync, tick nothing and store no "yes".
- **If the read fails** or the phone is offline: Dr. Fatima rules, see [family.md 12.3](../design/family.md#123-the-updated-health-agreement).
- Tests: a new phone with a "yes" below the floor and an item on shows the box; with a "yes" that still counts, a "no", or no earlier answer, no box; offline, what Dr. Fatima rules. Nothing is stored in any of them.

**Later:**

| Item | Owner | Needs | Days |
|---|---|---|---|
| Web invite links: universal and app links, and the "get the app" page | Sulaman | The web address, store accounts | 1.5 |
| Steps (FB12): `health_daily` on the phone and in sync, then the switch | Gunduz, Sulaman | F6 | 3 |
| Cheer notification (FB13) | Gunduz 3, Sulaman 2 | Section 7 | 5 |

## 11. Question for the founder

1. **Which web address do invite links use?** The same question as in the stories. **Recommendation:** the company's own neutral domain, the same as the bundle ID (decision 43). Building and team tests can start without it. Invites can't go outside the team until it exists.
