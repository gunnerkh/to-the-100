# To-the-100: technical architecture (Version 1)

| | |
|---|---|
| Status | Draft 0.2 |
| Last updated | 1 December 2026 (Node pin 13.1; consent release checks 13.2; health-consent version proposal 13.3). 30 November 2026 (sign-out and account switch 5.3.3; weekly review data decisions 5.3.4) |
| Related | [PRD](../product/prd.md), [scoring spec](../scoring/scoring-spec.md), [compliance](../compliance/compliance.md), [tech-lead review](../research/expert-reviews/tech-lead.md) |

## 1. Goals and constraints

- iOS and Android from one codebase; English, Azerbaijani, Japanese.
- **Privacy by design:** raw health data stays on the phone; only daily totals and user answers sync; photos and audio are never stored.
- **Works offline** for everything except AI logging, sign-in and purchases.
- **Deterministic, versioned scoring** that runs on the phone and is fully unit-tested.
- Small team: prefer managed services and few moving parts.
- Hosting region must follow the legal checks (EU by default; Azerbaijan pending the data-localisation answer).

## 2. System overview

```mermaid
flowchart LR
  subgraph Phone
    UI[Mobile app<br/>Expo / React Native]
    DB[(Encrypted SQLite)]
    SC[core-scoring]
    HK[Apple Health / Health Connect]
    OCR[On-device OCR and speech]
    NT[Local notifications]
  end
  subgraph EU backend
    AUTH[Supabase Auth]
    PG[(Postgres with row-level security)]
    FN[Edge functions<br/>AI proxy, quotas, webhooks, deletion]
  end
  AI[AI vendor<br/>EU region, no retention]
  RC[RevenueCat]
  UI --> DB --> SC --> UI
  HK --> UI
  OCR --> UI
  UI --> NT
  UI <-->|sync totals and answers| PG
  UI --> AUTH
  UI -->|photo or text| FN --> AI
  RC -->|webhooks| FN --> PG
```

## 3. Repository layout

A Turborepo monorepo with pnpm workspaces. Dependencies only point downward: `apps → feature → platform → core`. Every package is reached through its `index.ts`; named exports only.

Built so far: `apps/mobile`, `apps/backend`, `apps/e2e` (first Maestro flows), `packages/core-scoring`, `packages/core-i18n`, `packages/platform-storage`, `packages/platform-health`, `packages/platform-sync` (types, merge and outbox only) and `tools/ai-eval`. Everything else in the tree below is planned.

```
apps/
  mobile/                  Expo app: navigation, wiring, app config
  backend/                 Supabase project: SQL migrations, RLS policies, edge functions
  e2e/                     Maestro end-to-end flows
tools/
  ai-eval/                 AI evaluation harness (gold sets, metrics, cost); not shipped in the app
packages/
  core-scoring/            Score engine + versioned config (pure TypeScript)
  core-types/              Shared domain types (pillars, inputs, records)
  core-content/            Actions, crisis lines, food and drink catalogues per language
  core-i18n/               Translations and formatting helpers
  platform-health/         HealthKit and Health Connect adapters
  platform-storage/        Encrypted SQLite, migrations, repositories
  platform-sync/           Sync record types, merge rules (delete wins), outbox; later the push/pull client
  platform-notifications/  Local scheduling and the 1-a-day budget
  platform-capture/        Camera, on-device OCR, on-device speech-to-text
  platform-ui/             React Native UI kit (cards, chips, steppers, score ring)
  feature-onboarding/
  feature-check-in/
  feature-capture/         Snap or say flow and confirm sheet
  feature-home/
  feature-pillars/         Pillar detail, How your score works, Areas to add
  feature-weekly-review/
  feature-progress/
  feature-family/
  feature-quit/
  feature-paywall/
  feature-settings/        Me tab, privacy, consents, export and deletion, Need help
docs/                      Product, scoring, design, compliance, architecture, research
```

Workspace scope: `@tothe100/*`.

### 3.1 How the rules are enforced

One ESLint flat config at the repo root (`eslint.config.mjs`); each package runs `eslint .` through `turbo run lint` (`pnpm lint` at the root).

| Rule | Enforced by |
|---|---|
| Dependency direction `apps/tools → feature → platform → core`; `core` may use other `core` packages | `eslint-plugin-boundaries` (`boundaries/dependencies`, default disallow) |
| Another package only through its `index.ts` (no deep imports) | `boundaries/dependencies` (only `index.ts` is an allowed target) plus `no-restricted-imports` for `@tothe100/<name>/...` paths |
| Named exports only | `no-restricted-syntax`; exceptions: Expo Router route files in `apps/mobile/src/app/` and tool config files (`*.config.*`), which need a default export |
| `type` over `interface` | `@typescript-eslint/consistent-type-definitions` (module augmentation that needs declaration merging uses an inline disable with a reason) |
| Arrow functions | `func-style: expression` |
| No `any` | `@typescript-eslint/no-explicit-any` |

Lint is not type-aware yet (no `parserOptions.project`), to keep it fast; `pnpm typecheck` covers types.

## 4. Mobile app

| Concern | Choice | Notes |
|---|---|---|
| Framework | Expo (latest SDK), React Native New Architecture, TypeScript strict | EAS Build, Submit and Update |
| Navigation | Expo Router | Tabs: Home, Progress, Family, Me; check-in as a modal |
| State | TanStack Query for server data; small local stores for UI state | The local database is the source of truth for health data |
| Local database | SQLite with SQLCipher encryption (for example op-sqlite) | Key in Keychain / Keystore via expo-secure-store |
| Health data | iOS: `@kingstinct/react-native-healthkit`; Android: `react-native-health-connect` | Read-only in v1, except alcohol and State of Mind written back on iOS if the user agrees |
| Camera and photos | expo-camera, expo-image-picker, expo-image-manipulator | Resize to about 1024 px and strip metadata before upload |
| On-device OCR | Apple Vision / Google ML Kit text recognition | Lab reports: text extracted on the phone; only text is sent for structuring |
| Speech-to-text | iOS Speech and Android SpeechRecognizer, on-device where the language supports it | Fallback to an EU cloud speech service if Azerbaijani on-device is unavailable (spike) |
| Notifications | expo-notifications, local scheduling only | Neutral text; budget enforced in `platform-notifications` |
| Purchases | RevenueCat (`react-native-purchases`) | Individual and family entitlements |
| Auth | Supabase Auth: Apple, Google, email magic link | Session tokens in secure storage |
| App lock | expo-local-authentication | Blur app-switcher snapshot when lock is on |
| i18n | i18next with ICU plurals; `Intl` for dates and numbers | Start/end layout props only |
| Crash reporting | Sentry (EU region) with screenshots off and input scrubbing | No health values in breadcrumbs |
| Product metrics | Own `events` table, pseudonymous IDs, neutral names | No third-party analytics SDK |

### Step-only devices
Version 1 targets phones and wearables that record steps into Apple Health or Health Connect. The app does not run its own background step counter. If no steps arrive for 4 days, the app shows the "No step data" help screen (see the [scoring spec](../scoring/scoring-spec.md) edge cases).

### Health permission states
- iOS cannot tell "denied" from "no data". The app shows one neutral message and a "How to connect" help sheet.
- Android: detect Health Connect availability (`getSdkStatus`), prompt install where needed, request history and background permissions only if used.

## 5. Data architecture

### 5.1 On-device tables (encrypted SQLite)

| Table | Contents |
|---|---|
| `profile` | Birth year, sex, height, wheelchair, typical day, region, language, hide-weight flag |
| `consents` | Purpose, version, granted/withdrawn, timestamp |
| `health_daily` | Per day, from Apple Health or Health Connect only: steps, active minutes, sleep start/end, weight, VO2 max, mindful minutes (no stand data: sitting and TV are weekly answers for everyone, see scoring spec 6.1) |
| `checkins` | Per day: the user's own answers: mood, mood tags, drinks, smoke-free answer, rested face, and the food answers (`good_groups`, `limit_answer`, `limit_groups`); the done time (synced, 5.3.4 decision 9) |
| `food_days` | Per day: food groups from confirmed AI meal logs (photo, voice). When the day also has a check-in food answer, scoring uses the check-in answer (team decision, Kataoka, 29 Nov 2026; [snap-confirm 14](../design/snap-confirm.md#14-team-decisions)) |
| `activities` | Logged activities with MET and minutes |
| `health_numbers` | Type, value, unit, measured date, target-range answer, source |
| `weekly_answers` | Week, social days, call share, strength days, sitting, TV, cigarettes, completed at (5.3.4) |
| `periodic_answers` | WHO-5, purpose, close people, groups, waist, typed weight (5.3.4 decision 4), with dates |
| `tobacco` | Status, quit date, products, smoking at home, quit-mode events |
| `extras` | Day, extra type (non-food Extras only) |
| `focus` | Week, pillar, action, progress days, dismissed pillars |
| `score_snapshots` | Day, score, measured count, config version, per-pillar fractions |
| `events` | Pseudonymous product events (neutral names) |

Raw Health samples are not copied into the database; the app stores only daily totals it needs.

### 5.2 What syncs to the server

| Synced | Not synced |
|---|---|
| Profile, consents, check-ins, food days, activities, health numbers, weekly and periodic answers, tobacco status, extras, focus, score snapshots, buddy relationships and sharing settings, subscription status | Raw Health samples, photos, audio, OCR text, transcripts (only the confirmed result is kept), app-lock settings |

### 5.3 Sync model
- Every record has `id` (UUID), `user_id`, `updated_at`, `deleted` and `device_id`.
- Push local changes, then pull changes since the last cursor; last-write-wins per record, except that a delete always wins (5.3.1). Safe because each record has one owner (the user).
- "Last write" means last to reach the server: the server sets `updated_at` on every write, so only server times are compared, never phone clocks (a phone with a wrong clock cannot win or lose a conflict). A local change not yet pushed wins over a pulled copy, because it reaches the server later, unless the pulled copy is a delete. Deletes are tombstones (`deleted = true`) that sync like any change and are final: a deleted record is never brought back. Implemented in `platform-sync` (`mergeRecord`) and the `sync_push` and `sync_pull` RPCs; follow-up rules for same-day records, old cursors, rejected changes and dropped updates are in 5.3.2.
- Runs on app open, after a check-in, and when connectivity returns. Background sync is best-effort.
- Server tables mirror the synced tables. Row-level security: users can read and write only their own rows; buddies can read only the `shared_status` view (score, steps, check-in done, focus progress) for items the owner has turned on.

### 5.3.1 Sync decisions (29 Nov 2026, Hirao)

Answers to Gunduz's questions from the start of `platform-sync`.

**1. Tombstone field: boolean `deleted`, no `deletedAt`.** Keep `deleted` as it is in the server migrations, `platform-storage` and `SyncRecord`.
- Reason: deletes are final (decision 3), so the tombstone's own `updated_at`, stamped by the server, is the delete time. The 30-day purge selects `deleted and updated_at < now() - interval '30 days'`. A `deleted_at` column would hold the same value and could drift from it.
- Trade-off: "when was this deleted" is only readable from `updated_at`. That is enough for the purge and for support.

**2. No `core-sync` package for now. The merge rules stay in `platform-sync`.** The `core-sync` line is removed from the tree in section 3.
- Reason: the rules have one consumer (`platform-sync`'s own pull path), and feature packages may already depend on `platform-*`. The server does not merge: it stamps `updated_at` and enforces decision 3 in SQL. A separate package would add a `package.json`, a build and lint entry, and a boundary with nothing on the other side.
- Condition: `mergeRecord`, `mergePulledRecords` and the types stay pure TypeScript with no React Native, Expo or Supabase imports, so they can move out unchanged. Split them into `core-sync` when a second consumer appears that is not allowed to use `platform-*`, for example a `core-*` package or `tools/`.
- Trade-off: pure logic sits in a platform package for a while. Moving it later takes an hour, and the files do not change.

**3. Delete wins.** An edit that reaches the server after a delete does **not** bring the record back. This replaces plain last-write-wins for deletes.
- Users: someone who deletes a meal log, a drink or a weight entry on their phone and then sees it come back from their tablet (or from the same phone after an offline edit) reads that as a bug, and the score is wrong until they delete it again. Deleting health data is also a privacy action: it has to stick.
- Family plan and buddies: every record has one owner, so the only real conflict is the same user's two devices. A family organiser never edits a member's records. The sharing case matters most: if a user removes a buddy share and an old offline edit brings it back, data is shared again without consent. Delete wins rules that out.
- Undo: "Undo" right after a delete works locally, because it replaces the outbox entry before the push. After the delete has reached the server, restoring creates a new record with a new id.
- Trade-off: an edit made offline on a second device after a delete on the first is lost. That is rare, and it is the outcome that matches what the user did last on purpose.

New merge order (`mergeRecord`):
1. No local copy: take the remote one (including a tombstone).
2. Either copy is deleted: the deleted copy wins. A pulled tombstone beats an unpushed local edit, and that local edit is dropped from the outbox. A local unpushed delete beats a pulled edit. If both are deleted, take the remote one.
3. The local copy has an unpushed change: keep it.
4. Otherwise the later `updatedAt` wins. On equal times the server copy wins.

The server enforces the same rule, so a client that skips it cannot bring a row back. An update to a row with `deleted = true` is ignored and the push returns the tombstone. A tombstone purged after 30 days cannot come back either: the push client updates (never upserts) records the server already has, so an update that matches 0 rows is dropped. Only records created on the phone and never pushed are inserted. Per-day tables (`checkins`, `food_days`, `health_daily`, `extras`) need their `unique (user_id, day…)` constraints to cover live rows only, so a user can redo a deleted check-in for the same day as a new record.

Two things are unchanged: append-only tables (`consents`, `events`) never update or delete over sync, and account deletion (5.4) removes rows rather than writing tombstones.

**4. Move onboarding out of `apps/mobile` before the check-in screens start.** That move is now the first task of the next mobile feature, not "later".
- Trigger: the second feature that needs the same parts. Check-in will reuse `AnswerButton`, `ChoiceGroup`, `Stepper`, `Toggles`, `AppText`, `Disclosure` and the theme tokens. `feature-check-in` cannot import from `apps/mobile` (dependency direction), so these parts have to be in a package before check-in is built. Otherwise they get copied.
- Order, each step a pure move with no behaviour change, in its own PR, after Sulaman's in-flight onboarding changes are merged:
  1. `platform-ui` (about 1 day): `components/OnboardingParts/*` with generic names, plus `consts/theme.ts`, `useThemeColors` and `useReducedMotion`. No i18n keys and no domain types inside.
  2. `feature-onboarding` (about 2 days): the steps, `onboardingFlow`, `onboardingAnswers`, `onboardingStore`, the hooks, the provider and the test harness. It exports the step screens, `OnboardingProvider`, `useOnboarding`, `stepPaths` and the `OnboardingServices` type. Jest moves with the RNTL tests (`jest-expo` preset in the package).
  3. `apps/mobile` keeps the route files under `src/app/onboarding/`, the tab redirect, and the wiring in `onboardingServices.ts` (real adapters, `openEncryptedDatabase`, `expo-crypto`).
- Scoring rules move to `core-scoring`, not to `feature-onboarding`. The rules in `firstScore.ts` (the default age when the birth year is skipped, the quit-year lower bounds, vape-only detection, the 7-day window) are scoring logic, so they go into the versioned config. The feature keeps only the mapping from its answer types.
- Feature packages may list `expo-router` as a peer dependency for `useRouter`. Route files stay in the app. Trade-off: features are tied to Expo Router, which is acceptable because we ship one app.

### 5.3.2 Sync decisions, round 2 (29 Nov 2026, Hirao)

Answers to Gunduz's seven questions from PR #36 (`sync_push`, `sync_pull`, delete wins, sync client). The changes for Gunduz are listed under each decision; together they come to about 5 days.

**1. Two phones create the same day offline: the server adopts the second record into the live row for that day.** No deterministic ids, no field-level merge.
- Rule: an `insert` that hits a live natural-key conflict (same user and same day, week or extra type, or the one-per-user `profile` and `tobacco` row) is applied as an **update of the existing live row**. The whole record is written, so the last copy to reach the server wins. That is the rule we already use for one record on two devices (5.3). The server answers with the stored row and the id the phone sent; the phone drops its own id and keeps the server's.
- Why not deterministic ids (for example a UUIDv5 of user, table and day): with delete wins, a deleted day would keep its tombstone under the only id that day can ever have, so the user could never redo a deleted check-in (5.3.1 requires that). Every app version would also have to derive ids the same way forever.
- Why not a field merge on the server: merging drinks, food groups or mood is domain logic, and it would sit in SQL, away from `core-scoring` and `platform-sync`. A user who fills in today's check-in on two phones expects one check-in, not the sum of both.
- Trade-off: the first phone's values for that day are replaced, not combined. That only happens when the same person fills in the same day on two offline devices, and the result matches what they entered last.
- `conflict` stays for the cases that cannot be adopted: an update that moves a record onto a day that already has a live row, and an insert whose id belongs to another user. Decision 5 handles those.

Changes for Gunduz (about 1.5 days):
- Migration: `private.sync_natural_key(p_table text) returns text[]`, the natural-key columns per table: `checkins`, `food_days`, `health_daily`, `score_snapshots` → `{day}`; `extras` → `{day,extra_type}`; `weekly_answers`, `focus` → `{week_start}`; `profile`, `tobacco` → `{}` (one live row per user); every other table → `null`. A pgTAP guard checks it against the partial unique indexes from decision 2.
- `sync_push`: in the `insert` branch of edit tables, on `unique_violation`, if the table has a natural key, find the caller's live row with the same key values and run the existing update against that row's id (all pushed columns except `id`). Return it in a new list `rekeyed: [{"from_id": <pushed id>, "record": <stored row>}]`. Every other unique violation stays `conflict`. If the live row is gone by the time of the update (deleted in between), return `conflict`; the next push tries again and inserts.
- `platform-sync` types: `PushResult.rekeyed: readonly { fromId: string; record: SyncRecord }[]`; `SyncRunSummary.rekeyed: readonly OutboxKey[]`.
- `SyncStore`: add `removeRecords(table, ids)`, a hard delete of local rows that never reached the server (not a tombstone: no other device knows that id).
- `syncClient.applyPushResult`: for each rekeyed entry, acknowledge the outbox entry, remove the local row `fromId` and store `record`. If the outbox still holds a newer edit of `fromId` (made during the push), re-enqueue it as an `update` of `record.id` and discard `fromId`.
- Tests: two inserts for the same day in two pushes; a rekey with an edit in flight; an insert for a day whose only row is a tombstone (inserted as a new live row, no rekey); pgTAP for all eight natural-key tables.

**2. Yes: every natural-key unique constraint becomes live-only (`where not deleted`).** That covers `profile (user_id)`, `tobacco (user_id)`, `weekly_answers (user_id, week_start)`, `focus (user_id, week_start)`, `score_snapshots (user_id, day)`, and also `buddies (user_id, buddy_user_id)`.
- Reason: with delete wins a tombstone stays for 30 days. A table that keeps its plain constraint cannot get a new record for the same key in that time: a reset profile, a new focus for a week whose focus was deleted, a re-invited buddy. One rule for every table is also easier to guard than a list of exceptions.
- Trade-off: lookups by natural key must now add `and not deleted`. Decision 1 needs that anyway.

Changes for Gunduz (about 0.5 day):
- Migration: drop `profile_user_id_key`, `tobacco_user_id_key`, `weekly_answers_user_id_week_start_key`, `focus_user_id_week_start_key`, `score_snapshots_user_id_day_key` and `buddies_user_id_buddy_user_id_key`; create the matching `..._live_key` unique indexes `where not deleted`. Rollback script as for `20261129100000`.
- pgTAP guard: no public table has a unique constraint or unique index, other than its primary key, that is not partial on `not deleted`.
- The `invite` edge function, when it is built, looks for an existing link with `and not deleted`.

**3. Yes: after a dropped update the phone writes a local tombstone.** Not a hard delete.
- Reason: `dropped` means the server has no row for that id (deleted and purged). Without a tombstone the local copy stays live forever: it counts in the score on this phone only, and no pull will ever correct it, because the server's tombstone is gone. A tombstone rather than a hard delete keeps one rule on the phone: deleted rows are left out of every query, are never brought back, and are purged locally after 30 days, as on the server.
- The tombstone keeps the record's last server `updatedAt`; the phone does not invent a time. It is not pushed.
- Trade-off: the user's last offline edit of that record is lost. It was an edit of something already deleted on another device, so delete wins applies.

Changes for Gunduz (about 0.5 day):
- `SyncStore`: add `markDeleted(table, ids)` (sets `deleted = true`, keeps `updatedAt`).
- `syncClient.applyPushResult`: after `outbox.discard(dropped)`, call `store.markDeleted(table, droppedIds)`.
- Test: a dropped update leaves a local tombstone and an empty outbox. Remove the matching line from the README's "Not built yet".

**4. Old cursors: the server flags them, and the phone re-pulls that table in full and then tombstones what it did not see.**
- Rule: `sync_pull` answers `cursor_expired: true` with no records when the cursor's time is more than **29 days** old. Tombstones are purged at 30 days, so a newer cursor cannot have missed one; the extra day is margin for the daily purge job. The phone then pulls the table from `null`. When that full pull is complete, every local record of the table that it did not return and that is not a pending `insert` gets a local tombstone (as in decision 3), and pending updates of those ids are discarded.
- Why the server decides: the cursor is opaque to the phone (5.3 keeps it so), and the server owns the purge window. Why a flag and not an error: an error is retried four times by `withRetry` and then stops the whole pass.
- Trade-off: a phone that was away for a month downloads its full history for that table once. That is a few thousand small rows at most.

Changes for Gunduz (about 1 day):
- `sync_pull`: if `p_cursor` is given and its time is older than `now() - interval '29 days'`, return `{"records": [], "next_cursor": null, "has_more": false, "cursor_expired": true}`; every other answer carries `cursor_expired: false`. Keep the 29 and 30 days in one place (`private.tombstone_retention()` and the cursor limit next to it), with a pgTAP guard that the cursor limit is shorter than the purge.
- `platform-sync` types: `PullPage.cursorExpired: boolean`; `SyncStore.listIds(table)` (all local ids, tombstones included).
- `syncClient.pullTable`: on `cursorExpired`, restart the table from `null`, collect the ids seen across all pages, and at the end tombstone the local ids not seen (skipping pending inserts) and discard their pending updates. The cursor is still saved page by page, so a pass that fails half way would resume from a valid cursor and skip the reconcile step: keep a per-table "reconcile pending" flag and the seen ids in the store until a full pull completes. Add `reconciled: readonly OutboxKey[]` to the summary.
- Tests: an expired cursor; a full re-pull that tombstones a purged record; a re-pull that fails half way and completes on the next pass.

**5. Yes: a change the server rejects 3 times is parked, not pushed again every pass.**
- Count only answers from the server (`conflict`, `invalid`, `forbidden`). Network failures and timeouts say nothing about the change and are not counted. `unanswered` counts against a higher limit of 10, since it points to a server bug rather than a bad record.
- Parked: the entry stays in the outbox with `parked: true` and `peek` skips it. The local record keeps the user's value, so nothing they entered is lost on the phone. Parked entries are unparked once when the app version changes, because a new version (a schema or validation fix) is the usual way out.
- `events`: a rejected event is discarded at once, not parked. Product events have no value to the user, and `forbidden` there means no consent.
- Each parked change records the neutral product event `sync_change_parked` with the table and reason only, never values or ids, so we see it in aggregate without reading anyone's data.
- Trade-off: a parked record differs between this phone and the server until a new version fixes it. Pushing it forever would not fix it either, and costs battery and a server call on every pass.

Changes for Gunduz (about 0.5 day):
- `OutboxEntry`: replace `attempts` with `rejections` (server answers only) and add `parked: boolean`. Rename `Outbox.recordFailure` to `recordRejection`, and stop calling it from the transport-failure path in `pushAll`.
- `Outbox`: `peek` and `size` skip parked entries; add `park(keys)` and `unparkAll()` (the app calls it once after an app update).
- `syncClient`: after `recordRejection`, park entries that reached 3 rejections (10 for `unanswered`); discard rejected `events` at once. Add `parked: readonly PushRejection[]` to the summary; the app turns it into the neutral event.
- Constants `maxRejections = 3` and `maxUnanswered = 10` in `src/consts`. A test for each path.

**6. Buddy links on the buddy's side: yes, pull returns only the links the caller owns. That is intended.**
- Sync carries records the caller owns and can change. The buddy cannot change the owner's link (row-level security lets only the owner update it), so there is nothing for the buddy to push, and a synced copy could only go stale.
- Consent: a synced copy of someone else's sharing switches would stay on the buddy's phone after the owner turns sharing off, until the next pull. What a buddy sees of another person is read live through `buddy_shared_status()` (security definer; checks the switch and the latest consent on every call) and is not stored in the encrypted database.
- When F10 is built, the buddy's list of incoming links comes from the same kind of live call, and ending a link from the buddy's side goes through the `invite` edge function, not through sync.

Changes for Gunduz (about 15 minutes): a comment in `sync_pull` and a line in the `platform-sync` README saying that buddy-side links are deliberately not pulled, pointing here.

**7. The 10-second settle window is acceptable for Version 1, but the 8-second timeout must be pinned and guarded, not assumed.**
- Why it works: every app write is one RPC, so one statement in one transaction, and the `authenticated` role's statement timeout ends it within 8 seconds. A row whose `updated_at` is more than 10 seconds old belongs to a transaction that has already committed or rolled back.
- Why it is not enough as it stands: the 8 seconds is a Supabase default we do not set, so a dashboard or platform change would break pulls without any test failing. And the `service_role` has no statement timeout, while the `invite` edge function and scheduled jobs write synced tables (`buddies`) with it.
- Alternative considered: a commit-order cursor (transaction ids and `pg_snapshot_xmin`). It is exact, but needs an extra column on every table and is harder to reason about. Not worth it while every writer is short.
- Trade-off: other devices see a change up to 10 seconds late. The device that made it has it at once.

Changes for Gunduz (about 0.5 day):
- Migration: `alter role authenticated set statement_timeout = '8s'`, so the value is ours and in version control. Move the window into `private.sync_settle_window()` and use it in `sync_pull`.
- pgTAP guard: the `authenticated` role's `statement_timeout` is set and at least 2 seconds shorter than the settle window.
- Rule for service-role writers to synced tables (`invite`, scheduled jobs): one statement per transaction, or `set local statement_timeout = '5s'` at the start. Add it to the backend part of `docs/process/pr-checklist.md`.
- Account deletion and the purge are `DELETE`s, which pull does not report, so the window does not affect them.

**Implementation status (1 Dec 2026, Hirao, branch `sync-followups`):** all seven are coded and tested (migrations `20261202100000` to `20261202100300` with rollbacks, pgTAP in `01_schema_guards` and `08_sync_round_two`, `platform-sync` tests). One change from the text above: `sync_settle_window()`, `sync_cursor_max_age()` and `sync_natural_key()` are in `public`, not `private`. `sync_push` and `sync_pull` run as the caller, and app users have no usage on the `private` schema, so a call from them to a `private` function fails. They are immutable, read-only and executable by `authenticated` only. `private.tombstone_retention()` stays private: only the purge job (service role) reads it. Still open: the Supabase transport must map `rekeyed` and `cursor_expired`, the app must record `sync_change_parked` and call `unparkAll()` after an app update, and the purge job is not built (see the `platform-sync` README).

### 5.3.3 Sign-out and account switch on one phone (30 Nov 2026, Hirao)

Answers Gunduz's TODO in `apps/mobile/src/sync/appSync.ts`: the previous account's local records must never be pushed to a new account.

**Decision: the local database belongs to one account. Signing out wipes it. Losing the session without signing out keeps it, locked to that account.**

| Case | What happens on the phone |
|---|---|
| Before the first sign-in (onboarding, "data stays on the device until sign-in") | The database has no owner. The first account that signs in **adopts** it: everything queued is pushed to that account. This is the onboarding path and also "I already have an account" on a phone with pre-sign-in data |
| Signed in | The database is bound to that user id (`sync_state.syncedUserId`). Every sync pass and every RPC checks it |
| Explicit sign-out (Me) | One last sync pass, a warning if anything has not reached the server, then the database, its key, the session, the outbox, the cursors and the scheduled notifications are deleted. The app starts again at onboarding screen 1 |
| Session lost without sign-out (refresh token expired or revoked, sign-out on the web) | Nothing is deleted. Sync stops; the app keeps working offline. Signing in again **as the same account** resumes sync with the cursors and outbox as they were |
| A **different** account signs in while the database is bound | Sync never runs: no push, no pull, no cursor reset. The app shows "This phone has data from another account" with two choices: sign in with the earlier account, or delete the data on this phone (the sign-out wipe, with the same unsynced warning) and continue with the new account, which then pulls its own data |
| Account deletion (5.4) | The same wipe, after the server deletion |

**Why wipe on sign-out, not "keep it locked" and not "one database per account":**
- **Apple Health and Health Connect belong to the phone, not to our account.** A second account on the same phone would read the same person's Health data into its own score. One person per phone is the only model that keeps health data with the right person, so a per-account database would still mix two people's data where it matters most. Family plans are one person per phone, several phones.
- **Sign-out means "I am leaving this phone".** People sign out before handing a phone on, selling it or lending it. Health data is special-category data (compliance 3.1); keeping it at rest after the user asked to leave goes against storage limitation and against what the user expects. Everything that matters is on the server and comes back with a pull.
- **Consents are per person.** A kept database would carry the first person's consent records into the second person's session (`hasHealthConsent` reads the local `consents` table). A wipe makes the next person give their own consent, as onboarding already requires.
- **Keep-locked** needs a locked mode on every screen, a way out for the next person, and still a wipe for them. That is more code for a worse privacy story. We keep it only for the involuntary case, where deleting data the user did not ask to delete would be wrong.
- **Per-account databases** multiply migrations, export, deletion and key handling by the number of accounts, for a case (two people sharing one phone) that Health integration does not support anyway.
- **Trade-off:** a sign-out while offline, or with parked changes, loses those changes. The warning names how many and offers "Try again". Local-only fields (sleep times from Health, the Need help country, app lock, onboarding progress) are gone too; sleep and Health totals are read again from Health, the rest are settings the user sets once. The check-in done time is no longer local-only (5.3.4, decision 9).

**Guard, independent of the UI:** the binding is checked before every pass (`canSync`) **and** inside the RPC caller before every `sync_push` and `sync_pull`, so a session that changes during a pass cannot push one account's records to another. The check in the RPC caller answers like an auth error (`status: 401`, code `account_mismatch`), which the transport already treats as not retryable.

**Changes for Gunduz (about 3 days):**

1. `apps/mobile/src/sync/appSync.ts`: replace `resetCursorsOnAccountChange` (and its TODO) with an account binding. Keep the key name `syncedUserId`: installs from #57 already store it.
   ```ts
   export type AccountBinding = 'adopted' | 'bound' | 'otherAccount'

   /** The local database belongs to one account (architecture 5.3.3). Never resets cursors, never re-binds. */
   export const bindAccount = async (state: SyncStateRepository, userId: string): Promise<AccountBinding> => {
     const owner = await state.get(syncedUserKey)
     if (owner === userId) return 'bound'
     if (owner !== null) return 'otherAccount'
     await state.set(syncedUserKey, userId)
     return 'adopted'
   }
   ```
   `canSync` returns `false` for `'otherAccount'` and notifies a new `onAccountMismatch(listener)` on `AppSync` (same pattern as `onCheckInsChanged`), so the app can show the screen. Remove the cursor reset entirely: a bound database never changes owner.
2. Same file: wrap `backend.rpc` before passing it to `createSupabaseTransport`:
   ```ts
   const boundRpc = (rpc: RpcCaller, auth: AuthService, state: SyncStateRepository): RpcCaller => async (fn, args) => {
     const [{ userId }, owner] = await Promise.all([auth.current(), state.get(syncedUserKey)])
     if (userId === null || userId !== owner) {
       return { data: null, error: { code: 'account_mismatch' }, status: 401 }
     }
     return rpc(fn, args)
   }
   ```
3. `AppSync.signOut(): Promise<SignOutCheck>` and `AppSync.wipe(): Promise<void>`, split so the screen can show the warning in between:
   - `signOut` runs `syncNow()` with a 15-second limit (no error if offline), then returns `{ unsynced: number }`: outbox entries **including parked ones** and excluding `events`, plus live rows in local tables that do not sync yet (today `food_days`; the list is `appPullTables`' complement, kept next to it).
   - `wipe`, in this order: write the marker `tothe100.wipe-pending.v1` to secure storage; `scheduler.stop()` and `await scheduler.settled()`; `auth.signOut()`; close the database; delete the database file; delete the database key; cancel scheduled local notifications; clear the marker. On app start, if the marker is there, finish the wipe before opening the database (a crash half way must not leave a bound database without a session, or a key without its file).
4. `packages/platform-auth/src/authService.ts`: `signOut` calls `auth.signOut({ scope: 'local' })`. The supabase-js default is `global`, which would sign the user out of their other phones too.
5. `packages/platform-storage`:
   - `SecureKeyStore` gains `removeItem`; `expoSecureKeyStore` maps it to `SecureStore.deleteItemAsync` with the same options.
   - New `deleteEncryptedDatabase({ name, keyStore })`: closes the connection, `deleteDatabaseAsync(name)` (removes the `-wal` and `-shm` files as well), then removes `databaseKeyStorageKey`. Export it from `index.ts`.
   - `SyncOutboxRepository.unsyncedCount()`: `SELECT count(*) FROM sync_outbox WHERE table_name <> 'events'` (parked included, unlike `size`).
6. `apps/mobile/src/onboardingServices.ts`: a `resetAppServices()` that clears `openingDatabase` and `openingSync` after a wipe, so the next screen opens a fresh database (new key, new device id, no owner). Delete account (5.4) uses the same wipe.
7. Tests: adoption on first sign-in pushes the pre-sign-in check-ins; a second account gets `'otherAccount'`, no push and no pull (the two-device integration test, with account B on phone A); the RPC guard refuses a call after the session changed mid-pass; the unsynced count includes parked entries and `food_days`; an interrupted wipe completes on the next start; `signOut` uses `scope: 'local'`.
8. Remove the sign-out line from "Not built yet" in `packages/platform-auth/README.md` and point to this section.

**Changes for Sulaman (about 1 day) and Halimat (copy):** a "Sign out" row in Me (section 10, under Help and contact); the confirm sheet ("Sign out? Your data stays in your account and is removed from this phone.") and the unsynced variant ("{count} answers haven't reached your account yet. If you sign out now, they are deleted from this phone." with "Try again" and "Sign out anyway"); the "This phone has data from another account" screen. Halimat writes the final text, Seima translates, Dr. Fatima checks the wording on deletion.

### 5.3.4 Weekly review data decisions (H1-H8) and the check-in done time (30 Nov 2026, Hirao)

Answers to Halimat's H1-H8 in [weekly review 1.0](../design/weekly-review.md#open-questions), plus the done-time issue from PR #57. Every scoring rule below goes into `core-scoring` and the versioned config (`scoringConfigV1`), not into the review screens or the score input builder in the app; the app maps its rows and calls the helpers.

**1 (H1). `call_share`: three answers (0, 0.5, 1). A skipped follow-up stays `null` in storage and scores as 0.5.**
- Reason: the stepper answer is the part that matters (how many days with real contact). Treating a skipped follow-up as "all in person" (0) overcounts by up to half; leaving the week unmeasured throws away an answer the user did give. 0.5 is the middle: the error is at most a quarter of `social_days`.
- Storage never gets the default: `null` means "not answered" (rule 9 of the review). The 0.5 lives in config as `familyFriends.callShareWhenUnanswered`, next to `familyFriends.callWeight: 0.5` (calls count as half a day).
- Trade-off: a user who only calls is scored slightly high until they answer the follow-up once.
- Changes (Sulaman, about 0.5 day): `core-scoring` gets `familyFriendsFromWeeks(weeks, config)` that turns the last 4 `{ socialDays, callShare }` weeks into `familyFriends.weeksAnswered` and `socialDaysAvg` (effective days = `socialDays × (1 − callWeight × (callShare ?? callShareWhenUnanswered))`); spec tests for null, 0, 0.5 and 1; the scoring spec 6.7 and the config table in scoring spec section 11 get the two values. No migration (`numeric(3,2)` 0-1 already fits).

**2 (H2). Yes: the onboarding strength answer counts as one answered week.** It is stored as a `weekly_answers` row with only `strength_days` set (0, 1 or 2 for "2+"; nothing for "Not sure"), for the week **before** the review week that contains the onboarding day (`week_start` = that week's start − 7).
- Reason: the question is the same question about a normal week, and `firstScore.ts` already passes it as `weeksAnswered: 1`. Counting it means the first review (day 3 to 9) measures strength days, instead of the user waiting two more weeks for an area they already answered. Storing it as a real weekly row means it syncs, survives sign-out, and ages out of the 4-week window by itself: no special case in the input builder.
- Why the week before: the first review writes the review week's row. If the onboarding answer sat in that row, the review answer would replace it and the user would still have one week.
- Trade-off: a habit answer ("a normal week") counts like a "this week" answer for at most 4 weeks.
- Changes (Sulaman, about 0.5 day): `feature-onboarding` writes the row when onboarding completes (with health consent only, as for every answer). The mapping 0 · 1 · 2+ → 0, 1, 2 moves from `firstScore.ts` into `core-scoring` (5.3.1, decision 4). Not written for users with automatic strength workouts (decision 3).

**3 (H3). Strength days per week follow one rule, per review week, worked out in `core-scoring`:**
1. The weekly answer, if not null. **The answer wins** over logged sessions and over workouts.
2. Otherwise, the number of distinct local days in that week with a strength-type Health workout **or** a strength session logged by voice or chip (`activities`), counted once per day.
3. Otherwise, if the user had a strength-type Health workout in the 28 days before the week's end (an "automatic" user, so the question was hidden): 0.
4. Otherwise `null` (not answered). `fitness.weeksAnswered` counts the non-null weeks among the last 4.
- Reason: the user's own answer is the most deliberate source; logged days fill a skipped question; an automatic user whose watch recorded nothing that week did no tracked strength exercise, and leaving them unmeasured would hide the area exactly when it drops.
- The 28 days move from the review config into `core-scoring` (`fitness.automaticWindowDays: 28`); the review reads the same value to decide whether to show the question, so the two can never disagree.
- Trade-off: an automatic user who also does untracked exercise at home is scored on tracked workouts only. The question comes back after 28 days without a tracked workout.
- Changes (Sulaman, about 1 day): `core-scoring` helper `fitnessFromWeeks(weeks, config)` taking `{ answer, loggedDays, automatic }` per week; spec tests for each of the four steps; scoring spec 6.4 text.

**4 (H4). Typed weight goes in `periodic_answers` with `answer_type 'weight'`, not in `health_daily`.**
- Reason: `health_daily` stays a pure copy of what Apple Health or Health Connect reported, one row per day, which the import can overwrite and rebuild at any time. A `weight_source` column would make the import column-aware ("do not overwrite a typed weight") and still allow only one weight per day. Typed weight is a user answer with a date, exactly like typed waist, which already lives in `periodic_answers`.
- Scoring: the latest weight from either table by date wins; on the same day the typed weight wins (the user's explicit answer).
- Trade-off: the weight input builder reads two tables. That is one query each.
- Changes for Gunduz (about 0.5 day): migration that replaces the `answer_type` check on `periodic_answers` with one that adds `'weight'`, plus `check (answer_type <> 'weight' or value between 20 and 400)`; rollback script; pgTAP for the new type and the range; export already includes the table.
- Changes for Sulaman: the local `periodic_answers` table (with the same check); the review saves weight there in kg (converted from lb in app code); the weight input in `core-scoring` takes both sources.

**5 (H5). Yes: `weekly_answers.completed_at timestamptz null`, synced.**
- It is set once, from the phone clock, when "Save my week" is tapped, and the app never clears it (changing answers after done keeps it). It is information, not a sync time: conflicts are still decided by the server's `updated_at`.
- Trade-off: with whole-row writes (decision 7), an offline edit on a second phone that had not yet pulled the done row could write `null` back. The other phone would then show the review card again, with every answer in place. Rare, harmless, and fixed by the next "Save my week".
- Changes for Gunduz (about 0.5 day, same migration as decision 4): add the column; `sync_push` and `sync_pull` already copy every column of the table; transport mapping `completedAt`; pgTAP that the column syncs.

**6 (H6). Row creation as specified is fine:** a row at the first saved answer, or an all-`null` row with only `completed_at` when the review is saved empty. Every answer column is nullable, so the server accepts it; two phones creating the same week use the rekey path (5.3.2, decision 1). Clearing every answer never deletes the row (it keeps `completed_at`). The input builder counts answered weeks per question (non-null values), never rows.
- Changes for Gunduz: a pgTAP case for an all-null row with `completed_at`, and its rekey from a second insert for the same week.

**7 (H7). `edit` sync is last write wins per row, not per question.** The design's "per question, as for check-ins" is a misreading: check-ins are per row too (5.3, 5.3.2 decision 1).
- Reason: per-column merging needs either domain logic in SQL (rejected in 5.3.2) or a patch-based push for every edit table. One person answering the same week on two phones while both are offline is rare; the weekly review is one sitting on one phone.
- What the user sees: the later save of that week's row wins as a whole. An answer given only on the phone that lost can disappear.
- Upgrade path if Malik's two-phone tests show it matters: the outbox stores the changed fields, and `sync_push` updates only those columns (about 3 days, all edit tables at once).
- Changes: Halimat changes weekly review section 13 ("the later save of the week wins"); Malik's two-phone case expects that.

**8 (H8). The buddy's focus is the owner's latest live focus row that started on or before the day, at most 10 days back.** The current join (`f.week_start > d.day - 7 and f.week_start <= d.day`) loses the focus for the last days of an 8-10 day focus week, and returns **two** rows per day when a 4-6 day week overlaps the previous focus.
- The same rule is Home's "this week's focus": the latest live `focus` row with `week_start` on or before today. The 10 days is the longest focus week (review-day change, section 2 of the review) and lives in one function.
- `progress_days` is checked `between 0 and 7`, which a 10-day focus week can exceed. Widen it to the same 10.
- Changes for Gunduz (about 0.5 day): migration with `public.focus_week_max_days()` (immutable, returns 10); `buddy_shared_status()` uses a `left join lateral (select ... from public.focus f where f.user_id = l.owner_id and not f.deleted and f.week_start <= d.day and f.week_start > d.day - public.focus_week_max_days() order by f.week_start desc limit 1)`; `focus.progress_days` check becomes `between 0 and 10`; rollback; pgTAP for a 4-day and a 10-day focus week (one row per day, focus shown on every day).
- Changes for Sulaman: Home's focus card and the review's "this week's focus" read the latest live row as above.

**9. The check-in done time syncs: `checkins.done_at timestamptz null`.**
- Problem (#57): `done_at` is local only, so a second phone shows a day as done only when every card is answered, and a sign-out (5.3.3) loses it. Home, the "1 question left" line and the reminder then disagree between phones.
- Reason: "done" is the user's own action and drives what they see on every phone. It reveals nothing beyond what the row's `updated_at` already does.
- Rules: Done sets it; it is cleared only when every answer is cleared (as today). Closing the sheet with every card answered also sets it, so the synced state matches the "Same as Done" rule in the daily check-in spec.
- Buddies: `buddy_shared_status()` keeps `checkin_done` as "a live check-in exists" for now. Switching it to `done_at is not null` changes what buddies see; Kataoka decides, it is a one-line change.
- Trade-off: as in decision 5, an offline edit on another phone can write `null` back. Same rarity, same harmless result.
- Changes for Gunduz (about 1 day): migration adding the column, rollback, pgTAP; `doneAt` in the check-in wire format (`apps/backend` README) and in `toCheckInSyncRecord`; `checkInRepository.setDoneAt` queues the record and restamps `updated_at` like any answer (today it does neither); `putSyncRecords` writes the pulled `done_at` instead of carrying the local one; a local migration that queues an update for live check-ins of the last 7 days with `done_at` set, so existing installs publish their done state once; tests in `checkInSync.test.ts` replace "does not queue or restamp a change of local-only fields" for the done time (sleep times stay local).

**Summary of migrations (Gunduz, one PR):** `periodic_answers` weight type and range (4), `weekly_answers.completed_at` (5), `focus_week_max_days()`, the lateral focus join and `progress_days` 0-10 (8), `checkins.done_at` (9). About 2.5 days with pgTAP and rollbacks. Sulaman's local tables (`weekly_answers` with `completed_at`, `periodic_answers` with weight, `focus`) follow the same columns.

**Docs to update:** Halimat marks H1-H8 as decided in the weekly review and changes the build notes (weight in `periodic_answers`, `completed_at` no longer a proposal, section 13 "per row"); Dr. Fatima and Kataoka sign off the scoring spec text for decisions 1-3.

### 5.4 Account deletion and export
- Export: an edge function builds a JSON file of all server data; the app adds local-only data and shares the file.
- Deletion: the app wipes the local database and key (the same wipe as sign-out, 5.3.3); an edge function deletes all rows, auth user and RevenueCat subscriber link; backups expire within 30 days.

## 6. Scoring engine (`core-scoring`)

- Pure TypeScript, no platform or network code; runs on the phone and can run on the server for checks.
- Input: a `ScoringInput` snapshot built from the local database for a given date (rolling windows already aggregated). Output: score, measured count, per-pillar earned/available/fraction/level, per-component detail, and the config version.
- Weights, thresholds and tables live in a versioned config object (`scoringConfigV1`). The public method page is generated from the same config.
- Recalculation: on app open, after each input, and at local midnight (snapshot).
- Tested with the scoring spec's test cases plus property tests (score always 0-100, missing data never lowers the score).
- Rounding: each pillar fraction is rounded to 2 decimals first, and both the level and the score use that rounded value. The score is summed in integer hundredths and rounded half up, so an exact .5 (for example 55.5) always becomes the next whole number instead of being lost to floating-point error.

See [scoring spec](../scoring/scoring-spec.md) for the rules.

## 7. AI pipeline

### 7.1 Food photos
1. Phone resizes the photo, strips metadata, sends it over TLS to the `ai-extract` edge function with the user's session token.
2. The function checks consent and the daily quota (3 for free users), then calls the AI vendor with a fixed prompt and a strict JSON schema: food groups, limit groups, drinks (with standard-drink estimate), confidence.
3. The response is validated (schema plus allowed values). Anything else is rejected with a friendly error.
4. The image is held only in memory and never written to storage. The vendor must offer EU processing and zero data retention.
5. The phone shows the confirm sheet; only the confirmed result is saved.

### 7.2 Voice
1. Speech is transcribed on the phone where possible; otherwise audio goes to an EU speech-to-text service and is discarded after transcription.
2. The transcript (text only) goes to `ai-extract` with a schema for food groups, drinks, activities (with MET), social moments and sleep times.
3. No emotion or mood fields exist in the schema.

### 7.3 Lab reports
1. Text is extracted on the phone (Vision / ML Kit OCR). The image never leaves the phone.
2. Text goes to `ai-extract` with a schema for blood pressure, HbA1c, fasting glucose, LDL and non-HDL cholesterol, units and test date.
3. The phone converts units deterministically (not the model) and asks the user to confirm each value.

### 7.4 Safety and quality
- Inputs are treated as data, never as instructions; the model has no tools.
- Self-harm language in transcripts or typed text is detected on the phone with a keyword and phrase list per language (reviewed by the mental-health advisor) and opens the Need help screen; the AI is not relied on for this.
- AI evaluation set: at least 200 local meal photos and 100 voice samples per language, run on every model or prompt change. Launch bar: 85% food-group accuracy.
- Vendor chosen after the accuracy and cost spike; candidates must support EU (or Japan) regions, no training on inputs and a signed DPA.

## 8. Backend (Supabase, EU region)

| Part | Purpose |
|---|---|
| Postgres | Synced tables, buddy relationships, quotas, consent records, events |
| Row-level security | Every table locked to `auth.uid()`; buddy view via a security-definer function honouring sharing settings |
| Auth | Apple, Google, email; account linking |
| Edge functions | `ai-extract`, `quota`, `revenuecat-webhook`, `export-data`, `delete-account`, `invite` |
| Storage | Not used for user media in v1 |
| Scheduled jobs | Quota reset, deletion of soft-deleted rows after 30 days |

Region: EU (Frankfurt) by default. The data layer reads the backend URL from the user's region so that a second project (for example in Azerbaijan, if the law requires local storage) can be added without app changes. Japan stays on the EU project (EU-Japan mutual adequacy), subject to the APPI review.

## 9. Subscriptions
- RevenueCat products: individual monthly and yearly, family monthly and yearly, all in one subscription group; each carries the store's 1-month free introductory offer (founder decision 26). No app-granted free month.
- Entitlement `plus` unlocks AI logging up to the fair-use cap (30 counted reads a local day and 60 in any 24 hours; one counter per local day across plan changes, so Free reads counted earlier that day count toward the 30: founder decisions 36 and 37) and insights. Lab report extractions do not count toward the free daily quota (team decision, [paywall 11](../design/paywall.md#11-team-decisions)). `quota` counts a meal or voice read when `ai-extract` returns a successful result, not when the user saves it; errors, time-outs and `notFood` don't count (team decision, 29 Nov 2026, [snap-confirm 6](../design/snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day)).
- Family plan (founder decision 27): up to 5 people including the payer; Apple Family Sharing is off on every product; a member who leaves or is removed keeps their data and returns to Free. The payer creates a family group in our backend; members accept an invite and receive the entitlement through our backend (RevenueCat entitlements are per purchaser, so family membership is handled server-side and checked by `quota`). Health data is never shared through the family group.
- Webhooks keep `subscriptions` up to date; the app trusts the server entitlement for quotas.

## 10. Notifications
- All scheduled on the phone by `platform-notifications`.
- Candidates (focus, move, area to add) are scored by expected impact; one per day at most; suppressed if the action is done; quiet hours 21:30-08:00; back-off after ignored nudges.
- Copy comes from `core-i18n` neutral strings; sensitive details only if the user turns them on.

## 11. Security
- TLS everywhere; certificate pinning is not used (operational risk), but HSTS and modern TLS on the backend.
- Database encryption key in Keychain / Keystore; iOS file protection `complete`; local data excluded from iCloud and Android backups (`allowBackup=false`, backup rules).
- Secrets only in edge functions; the app holds only the public Supabase anon key.
- Admin access with two-factor authentication; audit logs on.
- Dependency scanning in CI; penetration test before launch.

## 12. Testing and quality

| Level | Tooling | Scope |
|---|---|---|
| Unit | Vitest | `core-*` packages, especially `core-scoring` (spec cases, property tests) |
| Component | React Native Testing Library | Check-in cards, confirm sheet, home states |
| Integration | Vitest against local Supabase | RLS policies, sync, quota, deletion |
| End-to-end | Maestro (`apps/e2e`, see [docs/qa/e2e.md](../qa/e2e.md)) | Onboarding, check-in, snap/say (mocked AI), weekly review, paywall |
| AI evaluation | Script with the evaluation set | Accuracy, latency, cost per log |
| Accessibility | Manual and automated checks | 200% text, screen readers, contrast |

CI (GitHub Actions, `.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`, in two jobs:
- **"Typecheck and test":** install, typecheck, lint (ESLint, including the dependency-direction rules in 3.1) and unit tests (with `core-scoring` coverage thresholds). It must pass before a PR merges.
- **"Database tests":** starts a local Supabase database with the pinned Supabase CLI (`supabase db start`, which applies every migration), runs the pgTAP tests (`supabase test db`: row-level security, buddy sharing, export and deletion, schema guards), then checks that the applied migrations match the folder and that every rollback script undoes its migration. It uses no secrets and no hosted project.

Both "Typecheck and test" and "Database tests" are required status checks in branch protection on `main`.

EAS build profiles are set up (13.1); builds run by hand, not from CI.

## 13. Environments and release
- Environments: local (Supabase CLI), staging (EU), production (EU, plus any regional project).
- EAS Build for store builds; EAS Update for JavaScript-only fixes. A scoring config change ships as a new config version with release notes in Progress.
- Feature flags for snap/say, quit mode and family, so they can be switched off per market.

### 13.1 Release builds (30 Nov 2026, Hirao)

Runbook: [first internal build](../process/first-testflight.md).

- **Profiles** (`apps/mobile/eas.json`): `development` (development client, internal), `development-simulator`, `preview` (release build, internal distribution) and `production` (release build for TestFlight and Play internal testing, then the stores). Each sets `APP_VARIANT` and its EAS environment; build numbers are kept on EAS and raised by `autoIncrement` on preview and production.
- **Bundle ID** (founder decision 43): one value, `APP_BUNDLE_ID` in `eas.json` (`build.base.env`), used for both the iOS bundle ID and the Android package; `development` adds `.dev`. `apps/mobile/release/appIdentity.ts` refuses any EAS build whose ID is missing, the placeholder, not a lower-case reverse-domain ID, or contains "tothe100" or "hale". Local builds (no `APP_VARIANT`) keep `com.tothe100.app`, which is never registered, so the Maestro flows' `appId` stays as it is (we chose this over making the flows read the ID: the flows run only on local builds, and it keeps e2e files untouched).
- **Release safety** (`apps/mobile/release/releaseSafety.test.ts`, part of `pnpm test`, alone with `pnpm --filter @tothe100/mobile release:check`, and run by EAS after install): preview and production must be release builds without debug flags (`EXPO_PUBLIC_E2E_SEED`, `EXPO_PUBLIC_PSEUDO_LOCALE`) or secrets in `eas.json`; every route under `src/app/debug` must redirect home unless `__DEV__` (or the seed check); the fake AI client is imported only by the chooser and chosen only with `__DEV__`; Need help? shows unverified crisis lines only with `__DEV__`, and while no line is verified every country shows the emergency number and the directory (decision 42).
- **Secrets** live in EAS only: signing credentials (managed by EAS), the App Store Connect API key and the Play service account key. The two `EXPO_PUBLIC_SUPABASE_*` values are EAS environment variables once a hosted project exists; the first beta has none (decision 30), so it runs on the phone only.
- **Node version** (1 Dec 2026): `app.config.ts` imports `./release/appIdentity.ts` (since #77), which Node loads by stripping types, on by default only from Node 22.18 and 23.6. Pinned to **22.18.0** in `eas.json` (`build.base.node`, so EAS installs exactly that on top of its build image) and `.nvmrc`; `apps/mobile` `engines` is `>=22.18.0 <23 || >=23.6.0`. The release-safety test checks all three agree and that the version can load the config. CI's `node-version: 22` resolves to the newest 22.x, which is above the floor.

### 13.2 Consent release checks (1 Dec 2026, Hirao)

From Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md), required change 2. Test builds record AI consent as major 0 (`0.1-{lang}`); three things must never reach real users:

| Rule | App side (every EAS build) | Server side |
|---|---|---|
| (a) `AI_ALLOW_FAKE_VENDOR` never on a hosted project | `eas.json` carries no server AI setting (`AI_VENDOR`, `AI_ALLOW_FAKE_VENDOR`, `AI_CONSENT_REQUIRED_MAJOR`) | `apps/backend/scripts/check-release-config.sh` (in `pnpm test`): no tracked file sets it, `.env.example` leaves it empty, `config.toml` names no AI setting. `check-launch.sh --project-ref`: the hosted secrets don't include it |
| (b) zero `consents` rows with major 0 before real users | - | `check-launch-consents.sql` (run by `check-launch.sh`, tested in `scripts/test.sh`) |
| (c) required major at least 1 wherever a real vendor runs | The consent text is major 0 only while `{AI_VENDOR_NAME}` is unfilled; no shipped code lowers the gate's major below the text's | `ai-extract` start-up refuses `AI_CONSENT_REQUIRED_MAJOR=0` unless `AI_VENDOR=fake` **and** `AI_ALLOW_FAKE_VENDOR=1` (tightened: the flag alone with a real vendor now fails) |

The real secrets are set only with `supabase secrets set` on the hosted project and are never in git. `supabase secrets list` shows names, not values, which is why (c) on the server is enforced at start-up instead of read by the launch script. Runbook: [first internal build, section 6](../process/first-testflight.md#6-before-real-users-launch-check).

### 13.3 Health-data consent versions (proposal, 1 Dec 2026, Hirao; Dr. Fatima to confirm)

**Problem.** Health-data consent versions are dated (`2026-11-29-eu`), so the server checks only "latest decision is a grant" (`satisfiesHealthConsent`) and nothing can force re-consent. Dr. Fatima's requirement ([F8 and consent answers](../compliance/f8-and-consent-answers-2026-12-01.md)): re-consent is forced before any further health processing or sync after a new kind of data, purpose or use; a new or replaced processor, or a new storage or transfer country; longer retention or a new controller; counsel ruling that an old way of asking no longer counts in a market; or a test-build grant reaching production. Wording, typo and translation fixes that keep the meaning never force it. The floor is set per market on the server without an app release, each version is marked forcing or not, and declining counts as withdrawing.

**Recommendation: move health to the same `{major}.{minor}-{market}` scheme as AI reading** (for example `1.0-eu`, `1.1-jp`). A **major** is a forcing version, a **minor** isn't, so "forcing or not" is in the version itself and compliance 3.3's rule ("`{major}.{minor}`, all purposes") needs no amendment, except to say the suffix is the market for health and the language for AI. Test builds use major 0, so the launch check in 13.2 covers the "test grant reaches production" case with no extra code.

- **Floor per market, on the server.** A small table `private.consent_floors (purpose, market, required_major)`, changed by a migration or by the service role (no app release). `ai-extract` and `sync_push` read it; a grant counts only when its major is at least the floor for its market. The AI floor can move into the same table later and replace `AI_CONSENT_REQUIRED_MAJOR`.
- **Old rows.** Existing `YYYY-MM-DD-{market}` grants are read as major 1 (they were given to the first real text), so nobody is asked again by the switch itself. The first forcing change after launch is 2.0.
- **What "forced" does.** Below the floor, the server answers `consent_required` to `ai-extract` and refuses health tables in `sync_push` (consent rows still go through, like decision 44). The app shows the health consent again with a "changed" line; declining stores `granted = false` and runs the existing withdrawal cascade.
- **Trade-off.** It costs one migration, a parser change in the app and server (the market suffix is two letters, same pattern as today) and a mapping rule for old dated rows. Keeping dates would need a separate "forcing" list kept in sync on phone and server and an amendment to 3.3; the major/minor split carries that information with no list.

Not built: waiting for Dr. Fatima's confirmation. Estimate once confirmed: Gunduz 1.5 days (table, `ai-extract` and `sync_push` checks, pgTAP), Sulaman 1 day (version scheme, "changed" state on the health screen).

## 14. Effort estimate (rough)

For one senior full-stack mobile developer, after design is ready:

| Block | Weeks |
|---|---|
| Monorepo, CI, Supabase, auth, encrypted storage, sync | 3 |
| Health import (iOS and Android) and permission states | 2 |
| Scoring engine integration and score snapshots | 1 |
| Onboarding, home, pillar detail, Areas to add, progress | 4 |
| Daily check-in and weekly review | 2 |
| AI snap/say and lab import (with evaluation set) | 4 |
| Quit mode, family/buddy, extras | 3 |
| Paywall, RevenueCat, family plan | 2 |
| Notifications, settings, export and deletion, Need help | 2 |
| Localisation (3 languages), accessibility pass, QA, store submission | 3 |
| **Total** | **about 26 weeks** (about 14-16 with two developers) |

## 15. Spikes before build

1. **AI accuracy and cost:** 200 Azerbaijani and Japanese meal photos through 2-3 EU-capable models.
2. **On-device speech:** Azerbaijani and Japanese recognition quality on iOS and Android; decide on the cloud fallback.
3. **Health data reality:** 10-20 real phones in Azerbaijan and Japan; steps, sleep and history availability.
4. **Azerbaijan data localisation:** the Azerbaijani lawyer (hired by 12 Dec 2026, founder decision 30) decides the hosting setup. Until then, local Supabase only.
5. **Family entitlement:** prototype the server-side family group with RevenueCat in sandbox.

## 16. Open decisions

| # | Decision | Recommendation |
|---|---|---|
| 1 | AI vendor | Decide after spike 1 |
| 2 | Cloud speech fallback vendor | Decide after spike 2 |
| 3 | Hosting for Azerbaijani users | The Azerbaijani lawyer's advice decides (founder decision 30); data layer already supports a second region |
| 4 | Write back to Apple Health (alcohol, State of Mind) | Yes, with an explicit toggle |
| 5 | End-to-end test tool | Maestro (simpler for a small team) |
