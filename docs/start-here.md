# Start here

For someone new to the code. It covers set-up, commands, the packages, the five modules to know first, and how to add a synced table.

Hale (working name; the project is called To-the-100) is an Expo app for iPhone and Android. A person answers a few questions a day, and the phone calculates a score out of 100. Everything is saved on the phone first, encrypted. With an account and a yes to storing health information, it also syncs to a Supabase backend.

## Set-up

You need:

- Node 22.18 or newer in version 22, or 23.6 and newer. GitHub uses 22.
- pnpm 10.
- For the app on a simulator: Xcode (iOS) or Android Studio (Android).
- For the backend: Docker and the Supabase CLI. GitHub uses CLI 3.4.0.
- For the edge function tests: Deno. For the end-to-end flows: Maestro and Java.

```sh
pnpm install          # from the repo root
cd apps/mobile
pnpm ios              # or: pnpm android
```

The first build takes a while. Expo Go doesn't work, because the encrypted database needs a build of our own. Without a `.env` file the app runs on the phone only, with no sign-in. To connect it to a local backend, see [the app README](../apps/mobile/README.md#run-it-against-local-supabase).

## Commands

Run them from the repo root, unless a folder is named. "Tried" means: ran without errors on a Mac on 1 January 2027, with Docker off.

| Command | What it does | Tried |
|---|---|---|
| `pnpm --filter @tothe100/core-scoring test` | Tests of one package. `lint` and `typecheck` work the same way | Yes |
| `pnpm turbo run lint typecheck test --filter=@tothe100/core-scoring` | All three for one package | Yes |
| `pnpm --filter @tothe100/mobile exec jest src/sync/syncTableLists.test.ts` | One test file of the app | Yes |
| `pnpm --filter @tothe100/mobile release:check` | The checks a store build must pass | Yes |
| `pnpm todo-owners:check`, `pnpm same-basename:check` | Small checks of the code; `test` and `typecheck` run them too | Yes |
| `bash apps/backend/scripts/check-naming.sh` | Names and order of the migrations, and a rollback for each | Yes |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Everything except the app's integration tests, which are always skipped here and have their own commands (`test:sync-integration` and the others below). Database tests are skipped too, with a message, when Docker is off | Not in full, only per package |
| `pnpm install` | Installs the packages | No: downloads |
| `pnpm ios`, `pnpm android`, `pnpm start` in `apps/mobile` | Builds and opens the app; `start` only serves the code to a build you already have | No |
| `pnpm --filter @tothe100/backend test:functions` | Edge function tests | No: may download |
| `supabase start`, then `pnpm test`, in `apps/backend` | Local backend and the database tests | No: needs Docker |
| `pnpm test:sync-integration`, `test:export-integration`, `test:ai-integration` in `apps/mobile` | The app's code against the local backend | No: needs Docker |
| `pnpm e2e:check`, `pnpm e2e --platform ios` | Checks the end-to-end flows, or runs them on a simulator | No: needs Java, which this Mac doesn't have |

Before a merge, follow the [pull request checklist](process/pr-checklist.md).

## Packages

Imports go one way: apps, then `platform-*`, then `core-*`. Lint checks it. Each package has a README.

| Folder | What it is |
|---|---|
| `apps/mobile` | The app: screens, and the code that joins the packages |
| `apps/backend` | The Supabase project: SQL migrations, access rules, edge functions |
| `apps/e2e` | End-to-end flows (Maestro) |
| `packages/core-scoring` | The score. No clock, network or storage |
| `packages/core-health-numbers` | Units and checks for blood pressure, blood sugar and cholesterol |
| `packages/core-i18n` | All texts, in English, Azerbaijani and Japanese |
| `packages/core-ai-extraction` | What the AI is asked and what it may answer, for photos and typed meals |
| `packages/core-self-harm-check` | The check on the phone for words about self-harm |
| `packages/platform-storage` | The encrypted database on the phone |
| `packages/platform-sync` | The rules of sync, and the client that sends and fetches |
| `packages/platform-auth` | Sign-in and calls to the backend |
| `packages/platform-health` | Apple Health and Health Connect |
| `packages/platform-notifications` | Reminders on the phone |
| `packages/platform-crash-reports` | Crash reports without health data |
| `tools/ai-eval` | Measures how well the AI reads meals. Not part of the app |

## Five modules to know first

1. **The score:** `packages/core-scoring/src/calculateScore.ts`. Same answers, same score, always. The numbers are in `src/consts/scoringConfig.ts`, and the rules in the [scoring spec](scoring/scoring-spec.md).
2. **The phone's database:** `packages/platform-storage/src`. Tables are made in `consts/migrations.ts`. Each kind of record has its own repository file. A save and its place in the queue for sync are one transaction, so neither can be lost alone.
3. **Sync:** `apps/mobile/src/sync/appSync.ts` decides when and what may sync. `packages/platform-sync/src/syncClient.ts` does one pass. A delete always wins.
4. **Where the app is put together:** `apps/mobile/src/onboardingServices.ts`. It opens the database, sign-in, sync and the stores that the screens use. `accountGate.ts` keeps one person's data away from another account.
5. **The server's side of sync:** the SQL functions `sync_push` and `sync_pull` in `apps/backend/supabase/migrations`. The newest migration that defines a function counts. App users write to synced tables only through `sync_push`.

## Add a synced table

The change that added `setup_answers` and `review_days` is a good example: #574 for the server, #575 for the phone. The server part goes live first.

**Server, `apps/backend/supabase`**

1. A migration in `migrations/`, and its rollback in `rollbacks/`:
   - the table, with `id`, `user_id`, `updated_at`, `deleted` and `device_id`;
   - `select private.secure_user_table('<table>')`. It sets the access rules, and puts the table in the export and in account deletion;
   - the triggers `tombstone_wins` and `tombstone_clear`, and, if a person may have only one live row per day, week or question, a unique index on `user_id` plus that key, with `where not deleted`. For one row per person it is on `user_id` alone. Without the condition a deleted row blocks the new one;
   - nothing for the health agreement: every new table syncs only when the person has given it. An exception needs a review;
   - for health data: `erase_with_health = true` in `private.user_data_tables`;
   - new versions of `sync_table_mode`, `sync_natural_key` and `private.tombstone_content_columns`, copied from the newest migration that has each one.
2. Tests in `tests/`: a new file for the table, and a line for it in `02_owner_isolation`, `14_health_erase_and_account_deletion`, `19_tombstone_content` and `34_sync_round_two`.

**Shared rules, `packages/platform-sync/src`**

3. The name in `consts/syncTables.ts`. The order matters, and the comments there say why.
4. A file that turns a saved row into what is sent, with a test. `reviewDays.ts` is a short example. Export it from `index.ts`. For health data, also add the table to the list in `twoPhoneHealthErase.test.ts`.

**Phone, `packages/platform-storage`**

5. A migration in `src/consts/migrations.ts`, a repository with a test, and its export in `src/index.ts`.
6. The table in `localTableClasses` (`src/healthErase.ts`), in `src/consts/tombstoneContent.ts` and in `editTables` (`src/serverRestore.ts`), so its rows are sent again after a server restore.
7. The table in `src/runMigrations.test.ts` and in `testing/sqlcipher/inventedRows.ts` and `nothingLost.ts`.

**App, `apps/mobile/src`**

8. The table in `sync/syncAdapters.ts`, and in `appPullTables` in `sync/appSync.ts`.
9. A row for it in `exportData.integration.test.ts`.
10. Two tests fail while a list is incomplete: `sync/syncTableLists.test.ts` compares `syncTables`, `localTableClasses` and `appPullTables`, and `serverRestore.test.ts` in `packages/platform-storage` checks `editTables`. No test notices a table that is missing in `tombstoneContent`, so check that one yourself. If the phone has no copy of the table yet, name it in `syncTableLists.test.ts` with the reason.

**Documents**

11. Sections 5.1 and 5.2 of the [architecture](architecture/architecture.md), the table list in the [backend README](../apps/backend/README.md), and the data list in the [compliance document](compliance/compliance.md).

## The longer documents

| Question | Where |
|---|---|
| What does the app do, and why? | [PRD](product/prd.md), [decisions log](product/decisions-log.md) |
| Where does the project stand? | [Status](process/status.md) |
| How is it built? | [Architecture](architecture/architecture.md). Long: search it for the section number that a code comment names |
| How is the score calculated? | [Scoring spec](scoring/scoring-spec.md) |
| What does "RF-123" in a comment mean? | [Findings register](process/review-findings-2026-12-05.md) |
| What must a screen look like? | [Design](design/README.md) |
| Privacy, health wording and safety | [Compliance](compliance/compliance.md) |
| How do we test? | [Test strategy](qa/test-strategy.md), [end-to-end tests](qa/e2e.md) |
| Everything else | [List of all documents](README.md) |
