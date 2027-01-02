# F15 technical plan: app lock, export, health-data deletion and account deletion

| | |
|---|---|
| Owner | Hirao (tech lead) |
| Date | 1 Dec 2026 (the founder approved the plan) |
| Builds | Sulaman (screens, flows, app lock, export), Gunduz (server, and the two delete functions the screens call; section 2.1) |
| Sources | [PRD F15](../product/prd.md#f15-privacy-and-account-p0), decision 48 (F15 after F8), decision 51 (turning health off keeps the data; deleting it is a separate two-step action), decision 52 (app lock re-locks after 60 seconds away), decision 53 (no re-import of past Health days after deleting health information), [Dr. Fatima's ruling, section 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody), [Me tab](../design/other-screens.md#me-tab), [compliance 3.3 and 3.5](../compliance/compliance.md), [architecture 5.3.3 (sign-out wipe) and 5.4](architecture.md#54-account-deletion-health-data-deletion-and-export) |

## 1. What ships when

| Part | Internal beta (phone only, decision 30) | Before the first hosted project |
|---|---|---|
| App lock | Yes | Same |
| Export my data | Yes: the phone's data | The server's copy is added (`export-data`) |
| Delete my health information | Yes: on the phone | Also on the server, and on the user's other phones (health epoch, section 6) |
| Delete my account | Yes: the phone wipe (there is no server account yet) | Server first (`delete-account`), then the wipe |

**Gate (Dr. Fatima, compliance 3.3 ruling of 1 Dec 2026, item 2; compliance checklist 7):** "Delete my health information" and "Delete my account" ship **together**, and the health-off dialog switches to `bodyWithDelete` in the same release. No build reaches anyone outside the team before that. Until then the dialog ends "You can turn this back on in Me." (internal builds only).

Decision 48 puts deletion before notifications because it is needed even for the internal beta, so the phone parts come first. The server parts are built and tested against local Supabase. They aren't used until a hosted project exists. Gunduz starts them after the consent-version work (architecture 13.4: server merged in #105; he is building its phone part now).

## 2. Components

| Piece | Where | Owner |
|---|---|---|
| App lock logic: settings, when to lock, authenticate, privacy cover state | New `packages/platform-app-lock` (`expo-local-authentication`, `expo-screen-capture`, `AppState`). Exports `createAppLock`, `useAppLock`, `AppLockSettings` from `index.ts` | Sulaman |
| Lock overlay, privacy cover, Me row, onboarding 9a toggle (`RhythmStep` TODO) | `apps/mobile` (root `_layout.tsx` overlay, `components/AppLock/`) | Sulaman |
| Local export builder | `packages/platform-storage`: `exportLocalData(db)` | Sulaman |
| Local health erase | `packages/platform-storage`: `eraseHealthData(db, { reason })` and the table classification (section 5.1) | Gunduz (below the seam, 2.1) |
| Erase and epoch in sync | `packages/platform-sync`: `health_erased` handling, `erasePending` pass | Gunduz |
| The two delete functions | `apps/mobile/src/privacy/`: `createDeleteHealthData`, `createDeleteAccount` (real implementations of the types in 2.1) | Gunduz |
| Flows and screens | `apps/mobile`: `exportFlow.ts`, `deleteHealthFlow.ts`, `deleteAccountFlow.ts` (same shape as `signOutFlow.ts`, calling the injected functions), routes `delete-health.tsx`, `delete-account.tsx` | Sulaman |
| Server export | Edge function `export-data` (calls `export_user_data`) | Gunduz |
| Server health erase | Migration: registry column, `private.health_epochs`, `erase_my_health_data()`, epoch on `sync_push` and `sync_pull` | Gunduz |
| Server account deletion | Edge function `delete-account`, `private.account_deletions`, retry job | Gunduz |
| Copy | Lock screen, export sheet, both deletion flows, health-off dialog's last sentence | Halimat writes, Seima translates, Dr. Fatima checks the deletion wording (HW) |

No `feature-*` package: the app keeps screens in `apps/mobile` today, and these flows share the wipe code there. Logic that touches the database stays in `platform-storage`, as for sign-out.

### 2.1 Who builds what: Gunduz and Sulaman (1 Dec 2026)

Gunduz builds the phone part of the consent versions (architecture 13.4) and the server deletes; Sulaman builds the F15 screens. They meet at two injected functions, so the screens can be built and tested with fakes now, before the data side exists.

```ts
// apps/mobile/src/privacy/types.ts
export type DeleteHealthDataResult = { server: 'erased' | 'pending' | 'noAccount' }
export type DeleteHealthData = () => Promise<DeleteHealthDataResult>

export type DeleteAccountResult =
  | { status: 'deleted' }
  | { status: 'offline' }
  | { status: 'cancelled' } // the user closed the Sign in with Apple sheet
  | { status: 'failed' }
export type DeleteAccount = () => Promise<DeleteAccountResult>

export type PrivacyActions = { deleteHealthData: DeleteHealthData; deleteAccount: DeleteAccount }
```

- **Injection.** A `PrivacyActionsProvider` in the root layout supplies the real functions; `usePrivacyActions()` reads them. Screen and flow tests pass fakes. The screens import nothing from `platform-storage` or `platform-sync` for these actions.
- **Above the seam (Sulaman).** Me rows, both two-step screens and their copy keys, device authentication before step 2 when app lock is on, closing open sheets first (E5), the "Deleting…" state, and every result state: `pending` shows that the server copy goes when the phone is online; `offline`, `cancelled` and `failed` change nothing and offer "Try again". After a resolved `deleteHealthData`, the flow resets the in-memory stores, reschedules notifications and shows Home's "no data yet". After `deleted`, it goes to onboarding screen 1. Also app lock and export, as before.
- **Below the seam (Gunduz).** `deleteHealthData`: the local erase transaction (5.2), `healthImportSince`, the pending and vacuum flags, the server erase through the sync pass, the epoch (5.3). It resolves once the phone's data is gone; it rejects only when the local transaction rolled back, so nothing was deleted. What fails after that (compacting, storing the server's answer) never makes it reject; the server part is then still `pending` (RF-184). `deleteAccount`: the online check, the Apple sign-in sheet, `delete-account`, then the wipe (section 6). It returns `failed` only when nothing on the phone was deleted.
- **Why this seam.** The erase transaction, the pending flag and the epoch have to be ordered exactly (a pull between them brings deleted rows back), and they sit next to Gunduz's sync work. One owner for that order is safer than splitting it across a package boundary. Trade-off: Gunduz carries about 2.5 days more than in the first split, on top of the phone part of the consent versions (section 9), so the server delete lands later; the screens are not blocked because they run on fakes.

## 3. App lock

**Behaviour.**
- Off by default. Turned on in onboarding 9a or Me → Privacy and data. Turning it on or off asks for the device's own authentication once, so it can't be turned on where it can't be unlocked.
- Uses the device's own methods: Face ID, Touch ID, fingerprint, face unlock, with the device passcode or PIN as fallback (`disableDeviceFallback: false`). No app-specific PIN, no own lock-out counter: the OS handles failed attempts.
- Locks on a cold start, and on return to the foreground after **60 seconds** away (in the background) (`appLockGraceSeconds = 60`, one constant; decision 52, 1 Dec 2026). Back within 60 seconds: no lock. The privacy cover still shows whenever the app leaves the foreground.
- **Privacy cover:** while app lock is on, a blank cover with the app name is shown whenever the app goes inactive or to the background, so the iOS app-switcher snapshot has no content (score display rules H17). On Android, `preventScreenCaptureAsync()` (FLAG_SECURE) runs while app lock is on: it is the only reliable way to hide the recent-apps thumbnail. Trade-off: screenshots are blocked too while app lock is on.
- **The lock is an overlay** above the navigation stack, not a route. The screen under it and any deep link (notification tap, area detail link) wait and open after unlock (area detail 2.1).
- **Not locked:** Need help (link under the Unlock button, need-help spec 2) and the Health Connect rationale screen (permissions spec: bundled text, no personal data). Both are on an allowlist in `platform-app-lock`.
- If the phone no longer has any screen lock (`getEnrolledLevelAsync()` returns `NONE`), the app turns app lock off and shows a one-time notice. Without a device screen lock there is nothing to unlock with.

**Storage.** The setting is local only (5.2: not synced) in secure storage, key `tothe100.app-lock.v1`. The sign-out wipe (5.3.3) and account deletion remove it.

**Decision: the database key is not bound to biometrics.** The SQLCipher key (#77) stays in the Keychain and Keystore without `requireAuthentication`.
- Reason: background sync, scheduled notification planning and the health-off cascade need the database while the app is locked. A biometric-bound key is also invalidated by the OS when the user adds a fingerprint or face, which would make the database unreadable, with no recovery for unsynced data.
- Trade-off: app lock protects against someone using the unlocked phone, not against someone who already has the phone's passcode. That is the threat the PRD names ("optional app lock"). The data at rest is still encrypted, the files have iOS's default protection (until the first unlock after a restart), and they are excluded from backups (section 11; corrected 25 Dec 2026, RF-191).

**Platform setup.** iOS `NSFaceIDUsageDescription` (localised in the InfoPlist strings, Seima). Android `USE_BIOMETRIC` through the config plugin. Both are added to the release-safety test, so a build without them fails.

## 4. Export my data

**Format.** One JSON file, `tothe100-export-YYYY-MM-DD.json`:

```json
{
  "format": "tothe100-export",
  "formatVersion": 2,
  "exportedAt": "2026-12-01T09:00:00.000Z",
  "appVersion": "1.0.0 (42)",
  "notes": ["sleep_sync: …"],
  "phone": { "tables": { "checkins": [], "consents": [] }, "settings": { "appLock": false, "needHelpCountry": "AZ", "checkInTime": "20:00", "language": "az" } },
  "server": null
}
```

- `notes` (RF-224, 1 Jan 2027; format version 2): at the top, explains what nobody could guess from a column's name. One text today, `sleep_sync` in `checkins`, in the app's language at the time of the export (`me.privacy.export.sleepSyncNote`). Only when the file has that column: without a check-in there is no row, so no `sleep_sync` and no `notes`. The server's section never has the column.
- `phone.tables`: every user-data table in the local database, by the classification in 5.1 (health data, settings, consents). It leaves out the sync internals (`sync_outbox`, `sync_state`) and the database key. Column names and units are as stored (kg, cm, ISO dates), so the file is machine-readable (GDPR Art. 20, compliance 3.5).
  - In `checkins` (signed by Dr. Fatima, 1 Jan 2027; also in the file, `notes`): "sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet."
- **Consent decisions (`consents`; RF-226, architecture 5.3.13; Dr. Fatima, 27 Dec 2026).** What the columns mean. The server's rows have all five (migration `20270112100000`). The phone's rows get `phone_decided_at`, `made_after` and `order_unknown_with` with the phone migration `consents_order`; there `decided_at` is called `recorded_at`.
  - `decided_at`: "The place in the order. Not a proven time."
  - `phone_decided_at`: "The time on the phone's clock, moved if needed to stay after this phone's earlier answers." Empty: "not known".
  - `made_after`: "The phone had received every decision stored up to this time." Empty: "Not known, and treated as none received."
  - `order_unknown_with`: "The order against this other decision is not known, so the 'no' counts." The value is the `id` of the other decision.
  - `sharing_stopped` (server only): "The sharing this 'no' switched off, at the time it arrived." A list of link id and item, without names; the time is the row's `updated_at`. Only on a health "no" whose order against a health "yes" is not known; `[]` when nothing was on, empty on every other decision.
- `phone.settings`: local-only settings (architecture 5.4.2 section 8a, EF4). `appLock` (true or false, secure storage `tothe100.app-lock.v1`); `needHelpCountry` (ISO 3166-1 alpha-2 code, or `null` for "use my phone's region"; secure storage `tothe100.need-help-country.v1`, need-help.md 11.1); `checkInTime` (`"HH:MM"`, or `null` when never set; read from the onboarding answers, `rhythm.checkInTime`, so a person finds it without opening the `onboarding_state` row); `language` (`en`, `az` or `ja`, or `null` when none was chosen; secure storage `tothe100.language.v1`, architecture 5.4.2 section 8b); `weightUnit` (`kg` or `lb`) and `lengthUnit` (`cm` or `ftIn`), each `null` when none was chosen (secure storage `tothe100.weight-unit.v1` and `tothe100.length-unit.v1`, same section); `extrasEveryDay` (true or false; secure storage `tothe100.extras-every-day.v1`, same section). The app reads all seven and passes them to `buildExportDocument`, which stays pure.
- `phone.firstScoreSeen` (RF-100, first-score-seen.md; Dr. Fatima's sign-off, 17 Dec 2026): present only while the phone keeps the "first score seen" mark (`sync_state` key `firstScore.seenDay`, class `health`), absent otherwise. Exactly `{ "checkInDay": "YYYY-MM-DD", "description": "First score seen on YYYY-MM-DD, waiting to be counted; deleted after 7 days or if you say no." }`. The description is fixed English, like the key names; only `notes` is translated. The mark's `sync_state` row itself stays out of `phone.tables` (a sync internal). Checked by `export:check` (EX23c).
- `server`: the result of `export-data` (`export_user_data(uid)`: every registered table) when signed in and online, otherwise `null` with `"serverIncluded": false`. Kept as a separate section, not merged: merging would need sync logic in the export, and two copies of the same row are easy to read.
- **Deleted items are not included** (Dr. Fatima, Export privacy check R2, 2 Dec 2026), in either section. A deleted check-in, answer or focus stays as a tombstone for up to 30 days so other phones learn about the delete; the export leaves every row with `deleted` set out (server: migration `20261213100000_export_without_deleted`; phone: `exportLocalData` filters `deleted = 0` on every table that has the column, Gunduz, branch `gunduz-export-skip-deleted`; `onboarding_state` and `weekly_review_state` have no `deleted` column and export in full). Tombstones on the phone also keep no content (local migration 9).
- **Family (planned with F10, not built; Dr. Fatima, 22 Dec 2026).** If someone says no to an invite, the export doesn't show it. Links that have ended aren't listed. Your sharing choices for them stay in your consent history, without a name. The fields: [F10 plan 4.4](f10-family-plan.md#44-what-happens-when-something-ends).
- No raw Health samples (we never store them), no photos, no audio (we never keep them).

**What the phone keeps from Health (checked in the code, 1 Dec 2026).** No raw samples, on the phone or the server. `platform-health` reads samples from Apple Health or Health Connect when needed and reduces them in memory to day values (`dailySteps.ts`, `sleepNights.ts`); no local table holds samples (the migrations in `platform-storage/src/consts/migrations.ts` have none, and there is no local `health_daily` table yet). The only Health-derived values we will store are the day totals in `health_daily`, once built. The night the user **confirmed** in the check-in (`checkins.sleep_start`, `sleep_end`; synced since RF-210 part S, 27 Dec 2026) is their own answer, not a Health value. So compliance 3.4's row "Raw Health samples ... Phone only (encrypted database)" and the privacy policy's "detailed records are kept on the phone" are wrong: the samples stay in Apple Health or Health Connect, and we keep only day totals and confirmed sleep times. Dr. Fatima corrects both to match. A test in `platform-storage` keeps it true: no local table has a column for a sample id, a sample time series or a heart-rate value.

**Flow.** Me → Privacy and data → Export my data → device authentication when app lock is on → "Preparing…" → the system share sheet. Allowed with the health consent off: the right of access doesn't depend on that consent, and building the file isn't scoring.

**File handling.** Written to `cacheDirectory/export/` (not backed up on iOS; Android backups are off), with iOS's default file protection, not `complete` (corrected 25 Dec 2026, RF-191). Deleted when the share sheet closes, and the folder is emptied on every app start, in case the app was killed in between, in every wipe (E15) and after every health erase (E24). The sheet says once that the file isn't encrypted once it leaves the app (Halimat's copy).

**Server.** `export-data`: user JWT only, calls `export_user_data(auth.uid())` with the service role, answers `application/json`. Gunduz: about 1 day with tests.

## 5. Delete my health information (decision 51)

Turning the health consent off keeps the data (decision 51). Deleting it is this separate action in Me → Privacy and data, also offered from the health-off dialog ("You can delete it, or turn this back on, in Me"). It works whether the health consent is on or off.

**Two steps** (like account deletion): step 1 lists what goes and what stays, naming the kept profile fields; step 2 confirms with the button **"Delete"** (Dr. Fatima, item 4; copy `me.privacy.deleteHealth.*`). Device authentication first when app lock is on.

### 5.1 What is deleted, and the table classification

| Deleted (health data) | Kept |
|---|---|
| Check-ins, meal logs (`food_days`), activities, Health daily totals (`health_daily`), health numbers and **lab reports** (values and any kept lab file), weekly and periodic answers (typed weight and waist included), tobacco status and quit dates, extras, focus history, score snapshots, the weekly review's local state | The account, sign-in and paid plan |
| **Wheelchair use** (`profile.wheelchair`): set back to unanswered (`NULL`), never "No", so Activity asks again before it scores steps | `profile`: birth year, sex, height, typical day, hide-weight flag |
| **Onboarding main focus** (`mainFocus`) and the **"stay healthy for"** answers (`reasons` and `reasonOther`, including any text or voice) | `user_settings`, every `consents` row (purpose, version, language, times, decision, and for two phones that disagreed the order note and the sharing a "no" switched off: proof of consent and withdrawal, Art. 7(1) and 17(3)(e)) |
| Product events that reveal a health fact (none today: the names are neutral; the test below keeps it that way) | Local settings (app lock, check-in time, review day), neutral product events |

Dr. Fatima ruled the list on 1 Dec 2026 (compliance 3.3, item 3).

**Where these live today (checked in the code, 1 Dec 2026):**
- **Main focus and "stay healthy for":** only in the phone's `onboarding_state.answers` JSON (`OnboardingAnswers.mainFocus`, `reasons`, `reasonOther`; `apps/mobile/src/onboardingAnswers.ts`). That row is local only, never synced, and is kept after onboarding completes. There is no server column. There is no voice answer in the build yet; if one is added, its transcript goes in the same JSON and is covered.
- **Wheelchair:** `profile.wheelchair` on the phone and on the server (`public.profile.wheelchair`).
- **Lab reports:** not built yet (F7). Values will be `health_numbers` rows (source `lab`). A lab file is kept only if the user chooses encrypted storage (compliance 3.4); if F7 adds one, it lives outside SQLite and is deleted after commit with a retry flag (5.2).
- **Weekly focus** (the week's action, distinct from the onboarding main focus): the `focus` table, deleted as a health table.

- **Phone:** one list in `platform-storage`, `localTableClasses: Record<string, 'health' | 'setting' | 'consent' | 'syncInternal'>`. A test reads `sqlite_master` after all migrations and fails when a table has no class, so a new table can't be missed by the erase or the export.
- **Server:** `private.user_data_tables` gains `erase_with_health boolean not null default false`, set to true for `checkins`, `food_days`, `activities`, `health_daily`, `health_numbers`, `weekly_answers`, `periodic_answers`, `tobacco`, `extras`, `focus`, `score_snapshots`. `erase_my_health_data()` also sets `profile.wheelchair = null` (a column, not a table). A pgTAP case lists the expected value for every registry row, so a new table can't join the registry without someone deciding.
- **Apple Health and Health Connect** keep their own data: we only read it. Anything the app wrote back (alcohol, State of Mind, if decision 4 in section 16 goes ahead) stays there; the step 1 text says where to delete it.

### 5.2 On the phone

`eraseHealthData(db)`, in **one transaction** on the keyed connection (#77):
1. Delete every row of every `health` table (live rows and tombstones).
2. Delete the `sync_outbox` entries of those tables, parked ones included. Consent and setting entries stay queued, so a withdrawal still reaches the server.
3. Reset the pull cursors of those tables.
4. `UPDATE profile SET wheelchair = NULL` and, in `onboarding_state.answers`, set `mainFocus` to `null` and `reasons` and `reasonOther` to empty.
   - **The profile is not queued (RF-89, `platform-storage` `healthErase.ts:117-119`).** The erase only removes `wheelchair` from a profile change already waiting in `sync_outbox`, and queues nothing new. The server's erase (`erase_my_health_data`) sets the answer to null and stamps `updated_at`, so every phone pulls the result. A new update from this phone would carry its other profile fields with a fresh server `updated_at` and could overwrite newer edits made on another phone (last write wins). A phone that has not seen the erase cannot bring the answer back: the server's `keep_erased_wheelchair` trigger keeps it null (#249, pgTAP 29).
5. Set `sync_state` `healthImportSince` = now (see below) and, when the database is bound to an account (5.3.3), `healthErasePending` = the request time and `healthEraseRequestId` = a new UUID (RF-129, 5.3). When F7 keeps lab files, also `labFilesErasePending`.

After commit: lab files deleted (the flag is cleared only when every file is gone, retried on each start), then `PRAGMA wal_checkpoint(TRUNCATE)` and `VACUUM` outside the transaction queue, so deleted pages don't stay in the file. If the app is killed before that, or it fails (a full disk), a `vacuumPending` flag runs it on the next start; the erase has succeeded all the same and goes on to the server (RF-184). Until then deleted rows can remain in free pages of the encrypted database file; the app can't read them back, and they can't be read without the key in this phone's secure storage. The app then ends a running export (E24), resets its in-memory stores (check-in, meal log, weekly review, Home), reschedules notifications (focus nudges point at a deleted focus), and Home shows its "no data yet" state.

The transaction makes a crash safe: either nothing was deleted (the user sees the data and can try again) or all of it was, with the pending flag set.

**Health import after deletion (decision 53, 1 Dec 2026).** Past Health days are never imported again after "Delete my health information". If the health consent is on, the next Health read would copy the past 30 days back from Apple Health or Health Connect; `healthImportSince` (the time of the deletion) stops that: `platform-health` reads only from that time on, on every later read. New days still come in while health is on, and if health is off at the time of deletion and turned on later, only days after the deletion are read. The user's score builds again from new data ("from today on"; Dr. Fatima supports no re-import, item 4). `healthImportSince` is cleared only by the sign-out or account-deletion wipe. Test: delete, then a Health read with 30 days of fake samples imports only samples after the deletion time.

**The erase time also lives on the server (Dr. Fatima, 1 Dec 2026).** A phone-only `healthImportSince` is lost on a new phone, a reinstall or a sign-out and sign-in, and the first Health read would then bring the deleted days back. So:
- **Server (Gunduz, with the epoch migration, 5.3).** `private.health_epochs.erased_at` is the record (already planned; no new column, the allow-list stays `user_id`, `epoch`, `erased_at`). New **`public.health_import_since() returns timestamptz`**: `security definer`, `stable`, `search_path = ''`, executable by `authenticated`, returns the caller's `erased_at` or null. It needs no health consent (it is what makes a later Health read safe). `erase_my_health_data()` keeps `erased_at` at the latest erase.
- **Phone (Gunduz, below the seam).** On every signed-in start where this database has not yet confirmed it (a new binding: first sign-in, a reinstall, sign-in after the sign-out wipe), the app calls `health_import_since()` and stores `healthImportSince = max(local, server)` in `sync_state`, with `healthImportSinceCheckedFor = <user id>`. **No Health read runs before that check succeeds** on a signed-in install: offline, Health waits (Home shows the "no data yet" state, nothing is imported); it fails closed. After the check, later reads use the stored value with no network call. A local erase that is still `healthErasePending` already has the newer local time, so `max` keeps it.
- **Phone-only beta (no account).** There is no server copy, so a reinstall or a new phone loses the time and re-imports up to 30 past days. Acceptable for internal builds only; it ends with the first hosted project, which is also the F15 gate for anyone outside the team (section 1). Dr. Fatima to confirm.
- **Account deletion** removes the epoch row with the account (cascade), so a new account starts with no erase time, which is right: it has no deleted data.

### 5.3 On the server, and the user's other phones (before a hosted project)

Gunduz, one migration (about 2 days with pgTAP):
- **`private.health_epochs`**: `user_id uuid primary key references auth.users on delete cascade`, `epoch integer not null default 0`, `erased_at timestamptz`. No other columns (a pgTAP column allow-list).
- **`public.erase_my_health_data(p_request_id uuid, p_known_epoch integer, p_age_ms bigint) returns integer`** (the parameters since RF-129 and RF-132, below; at first without any): `security definer`, `search_path = ''`, executable by `authenticated`, acts only on `auth.uid()`. In one transaction: `delete` (hard, not tombstones) from every registry table with `erase_with_health` for the caller, then increment the epoch and set `erased_at`. Returns the new epoch. Hard delete because tombstones keep the row's data for 30 days, and other phones learn through the epoch, not through tombstones. Dr. Fatima confirmed hard delete at once, whatever counsel says on Q28 (item 7), on these conditions, all part of this work:
  - **Backups** expire within 30 days, and **a restore replays erasures** before any restored data is used: `private.health_epochs` (with `erased_at`) is restored too, and the restore runbook re-runs `erase_my_health_data` for every user whose `erased_at` is after the backup time. Gunduz writes that runbook step and tests it once on a local restore.
  - **The epoch row holds no content**: only `user_id`, `epoch`, `erased_at`. It goes with the account (cascade).
  - **Buddies stop seeing it at once**: the shared view reads the deleted tables, so it is empty in the same transaction (pgTAP case).
  - **Nothing health-related sits with processors**: Sentry breadcrumbs carry no health values (section 4 of the architecture), and the AI vendor keeps nothing per its DPA.
  - **Offline**: `healthErasePending` blocks every sync pass until the server erase succeeds (E2, below). Since RF-136 (Dr. Fatima, 22 Dec) the waiting consent answers and the country (`user_settings`, which holds nothing else) are still sent, in the order given, after the erase was tried. No health or profile answer is sent and nothing is fetched.
- **One request deletes once (RF-129, Dr. Fatima and Hirao, 22 Dec; pgTAP 39, `scripts/test-health-erase-locks.sh`).** The phone may send an erase again when the answer was lost.
  - **Server:** `private.health_erase_requests` (`user_id`, `request_id`, `epoch`, `erased_at`) keeps every id that ran. The function locks the caller's `health_epochs` row, then looks the id up. A known id deletes nothing, changes neither the epoch nor `erased_at`, and returns **the epoch that request made**, so the phone still follows another phone's later erase. Not exported (`healthErase.erasedAt` already is), not removed by the erase, removed with the account.
  - **Phone:** each tap makes a new id; only retries send the same one. A pending erase from before RF-129 gets an id before its next try. The erase carried over a sign-out keeps its id and has no time limit. One erase is on its way at a time. Only the answer to the saved id ends "pending", and the stored epoch never goes down.
  - **A phone's own pending erase goes first**, before it follows another phone's erase and before a Health read (`readHealthImportFloor` answers "can't read Health yet" until then).
  - **A late erase** deletes all health data on the server, also what another phone added after the tap. What the asking phone added after the tap stays, so putting a carried erase back deletes nothing on the phone. The health consent is not touched, and a later "yes" does not cancel the erase. This holds when no later erase ran.
- **A request older than another erase deletes nothing (RF-132, Dr. Fatima and Hirao, 22 Dec).** Phone 1 asks and can't reach the server; phone 2 deletes later and adds new data; then phone 1's request arrives.
  - **What the phone sends:** the epoch it knew at the tap and how long ago the tap was (its clock now minus its clock then), never a time of day, because a phone's clock can be wrong. The epoch does not move while an erase waits.
  - **The server skips only when both are true:** its epoch is higher than the known one, and that erase ran after the tap (`erased_at > now() - age`). A missing value, a negative age (the clock was moved back) or any other case deletes.
  - **On a skip** it saves the id with the known epoch and answers that, now and on every repeat. The request is over, the next sync gets `health_erased`, and phone 1 follows phone 2's erase like any phone. Its own entries go, also those from after phone 2's erase: a phone can't show safely which those are.
  - **Carried over a sign-out:** the entry has the tap time and the known epoch too (`at` is the import floor and can be later). The database is newer than the request, so the phone takes the current epoch with the answer and is not erased; without the current epoch (`health_erase_status` fails) the request stays pending. An old entry without the fields deletes.
  - **Known limit, accepted:** a clock moved forward while the request waits makes it look older than it is, so an erase from before the tap can count as a later one. A clock moved back by less than the waiting time makes it look newer, so it deletes.
- **`sync_push` and `sync_pull` take `p_health_epoch integer default null`.** Drop the old signatures in the same migration (an added default parameter makes a second overload, and PostgREST can't pick between them). For a table with `erase_with_health`, when the caller's epoch is higher than `coalesce(p_health_epoch, 0)`: `raise exception 'health_erased' using errcode = 'PT409', detail = <current epoch>`.
- **Phone side (Sulaman):** `healthEpoch` in `sync_state`, sent with every push and pull. On `health_erased`: run `eraseHealthData` without the pending flag (this phone didn't ask; it follows the other one), store the new epoch, and start the pass again. While `healthErasePending` is set, a sync pass first calls `erase_my_health_data` with the saved id, stores the returned epoch and clears the flag, and syncs nothing else until that succeeds. Without this, a pull would bring the deleted rows back before the server had deleted them.

- **An erase while a pass runs (RF-131, 22 Dec).** A pass holds records in memory, so it must not write or send them after an erase.
  - **Start:** each run reads the phone's erase count and the epoch in one transaction (`createHealthEraseGuard`, `begin`). It doesn't start while an erase waits for the server. The saved epoch goes with every request of the run, so the server refuses what was read before the erase.
  - **Writes:** all writes of the pass (records, cursors, full-pull state, queue, settling the onboarding copies) go through the guarded handle. It checks the count in the same transaction, and after an erase it writes nothing and stops the pass. The pass then runs again, at most twice. The erase, the account binding and the screens keep the plain handle; the full pass and the consents-only pass have a guard each.
  - **Following another phone:** the new epoch is stored in the erase's transaction, and nothing is erased when the phone has that epoch already. So a pass and a Health read that find the same erase, or an app closed while the file is compacted, never erase twice and never delete what was added since. The server's erase time (the import limit) is stored after the status call; if that is missed, it is asked for again before every Health read.
  - **Consent:** asked before every try of every call, except for `user_settings` and `consents`. A "no" ends the pass; queued records stay on the phone.
  - **Health reads:** nothing raw is stored. Score rows and automatic focus days are worked out from them, so they take the erase count from before the read and are not stored after an erase.

- **A phone new to the account takes an earlier erase over (RF-134, Dr. Fatima and Hirao, 22 Dec).** Its database starts at epoch 0, so following the erase would delete what the person entered before signing in.
  - **The mark:** `bindAccount` sets `healthTakeOverPending` in the transaction that gives the database its owner. A database that already had an owner never gets it, so a phone that missed the delete follows it as above. A delete on another phone after this phone's sign-in, but before its first answer from `health_erase_status`, is also taken over: the entries here stay.
  - **When:** after any erase of this phone that still waits, and before the first sync (full or consents-only) or Health read, the phone reads `health_erase_status`. If that fails, nothing syncs, Health is not read and the entries stay; only with health information off, a waiting answer or country is still sent (RF-161). It is asked again on the next try.
  - **One transaction (`takeOverHealthErase`):** stores the epoch and the import floor, clears the mark, and removes with their queue entries: automatic focus days up to the erase day, and daily scores up to 29 days after it (a score reads up to 30 days of Health and the row doesn't say whether it did). Days are the phone's local days. Everything the person entered or marked stays, whatever its date. It raises the phone's erase count, so a score being worked out is not stored. With no erase on the account only the mark goes.
  - **After it** Home reads Health again under the floor and rebuilds the last 7 days. Older removed scores stay missing: no row, so "no data", never zero.
- **A phone with health information off follows too (RF-161, Dr. Fatima and Hirao, 23 Dec).** The server reports an erase only on the health tables, and such a phone (off, paused, or an app too old for the text) syncs only `user_settings` and `consents`.
  - **The question:** before each consents-only pass, after this phone's own waiting erase and the takeover above, the phone reads `health_erase_status` and follows a higher epoch (`createHealthEraseAwareSync` with `sendOnly`). No health information is sent or fetched, Health isn't read, no answer changes and health isn't turned on. A full pass makes no extra call.
  - **No answer to it:** waiting answers are sent, nothing is fetched or removed, and the pass is tried again with back-off. So a newer "yes" can't turn health on while the old copy is still there.
  - **Turned off, then deleted, on the other phone:** the "no" stops this phone's full pass before a health table, so it asks for one more pass, now consents-only, which finds the erase.
  - **When:** at the phone's next pass. There is no background sync, so the copy goes when the app is next open there, signed in and online.
- **Screen 8's mood and drinks (RF-134).** Writing them as day 1's check-in and clearing the onboarding copy take the erase count read with the onboarding answers. After an erase neither is stored. After a takeover, which keeps the copy, the check-in loads again once the answers are read again, so they are not lost.
- **Answers during setup (RF-160, 23 Dec).** The onboarding answers are saved as one object from memory, so every save, and the profile at "finish", takes the erase count of the answers in memory. After an erase the save is refused (`healthErased`). The phone reads the stored answers, makes only the new change on them and saves once more; "finish" runs once more the same way. A second refusal is a normal save error, and setup is never marked finished by a refused save. A change made by the app, not the person, is dropped. So a change to these answers takes everything but the new answer from its argument, and a list tap uses `toggleChange`.
- **Answers after setup (RF-165, 23 Dec).** The check-in and the weekly review follow the same rule through one hook, `useStoredAnswers`. Dr. Fatima's rule: "After a delete, save only what the person has just tapped or typed, never the old list or draft from memory. Exception: an answer that is shown only under another answer is not saved when that other answer is gone, unless the tap itself gives that answer."
  - **Refused:** `checkins`, `weekly_answers`, `periodic_answers`, `focus` and `weekly_review_state` throw `healthErased` when the erase count of the answers in memory is too old. The phone then reads the count and the stored answers, in that order, and makes only the new change on them.
  - **Dropped, not repeated:** "Done" in the check-in, "Save my week" with its focus, "Done today" and "I did it yesterday" on the weekly focus (`useFocusDays`), and what the app saves itself. No product event is sent.
  - **"Save my week"** also takes the erase count the review opened with, because its focus comes from the answers of that time. So it saves nothing until the review has opened again, also when a newer answer has been saved since.
  - **Shown only under another answer:** a mood tag needs its mood (`toggleMoodTag`), "In person or by phone" needs its social days (`weekChangeFor`). A limit food gives its own "Yes".
  - **A changed bedtime or wake-up time** takes the app's standard time for the other one.
  - **WHO-5 and purpose:** the draft and the full answer come from the same stored draft (`withItemAnswer`). After a delete the old draft is gone, so nothing is completed; after a takeover it is still there and completes as usual.
  - **A confirmed meal** is kept. The drinks answer counts the grams of the stored day, not of the day in memory. Known limit: if a new phone's first sign-in lands at that moment, the meal stays but its check-in answers are missing.
  - **A new save on these screens** goes through `commit` of `useStoredAnswers`, and builds a list from the argument of `apply`, never from the screen.

Why an epoch, not only tombstones: a second phone that was offline can hold new, unpushed health rows from before the deletion (new ids). Tombstones don't stop those; the epoch does. Deletion is a privacy action and has to stick (5.3.1, decision 3).

## 6. Delete my account

**Two steps** as in the Me spec ("Delete everything?" then confirm), device authentication first when app lock is on. Step 1 includes the store subscription notice and the link to the store's subscription settings: deleting the account doesn't cancel a store subscription.

**Order: server first, then the phone.**
1. Online check. Signed in but offline: "Connect to the internet to delete your account"; nothing changes. Phone-only beta (no account): skip to step 4.
2. Sign in with Apple users: the app runs the Apple sign-in sheet once more to get a fresh authorization code (Apple requires the token to be revoked on account deletion; Supabase doesn't keep Apple's refresh token).
3. `delete-account` (Gunduz), with the user's JWT and the Apple code if there is one. Steps, each recorded in **`private.account_deletions`** (`user_id uuid primary key` with no foreign key, `requested_at`, `data_deleted_at`, `revenuecat_deleted_at`, `apple_revoked_at`, `auth_deleted_at`, `attempts`, `last_error_code`):
   1. `delete_user_data(uid)` (every registered table);
   2. RevenueCat `DELETE /v1/subscribers/{app_user_id}`;
   3. Apple: exchange the code at `appleid.apple.com/auth/token` and call `/auth/revoke` (the signing key is a Supabase secret);
   4. `auth.admin.deleteUser(uid)`.
   Each step is idempotent and skipped when already done. The function answers 200 once step 1 is done, because the user's data is gone at that point. A scheduled job retries unfinished rows every hour, and a row is removed 30 days after `auth_deleted_at`. The row holds only the id and times.
4. The phone runs the existing wipe (`AppSync.wipe`, 5.3.3: marker, stop the scheduler, close and delete the database and key, the session, notifications), also removes the app lock setting, the export folder and the meal photo files, and starts again at onboarding screen 1.

**Meal photo files (RF-158, Dr. Fatima, 23 Dec) and the app's copy of an export file (RF-183, 25 Dec).** Every wipe and "Delete my health information" delete the export folder (two tries) and the photo files in the app's cache ([architecture 7.1](architecture.md#71-food-photos)). A file that can't be deleted doesn't stop them: the wipe finishes and clears its marker, because a marker that stayed could delete new information at a later start. The app never says that everything is gone while one of these files may still be there:
- **Account deletion, sign-out, mismatch delete:** the screen checks after the wipe (`wipeWithFiles`), and the root layout shows the one failed screen (RF-145). "Try again" then only tries the files.
- **A wipe finished at the app start or by the check at the front:** onboarding screen 1 shows `me.privacy.deleteHealth.doneExportLeft` and `donePhotoLeft`, with the notice that is shown there. It replaces "The earlier account's information is deleted from this phone.", which would not be true.
- **"Delete my health information":** the same lines, right after the title. If the server part still waits, its line is `doneServerPendingFileLeft`, without "deleted from this phone".
- **"Deleting the app also removes…" is left out while a health erase may still have to be sent from this phone (RF-183, Dr. Fatima, 25 Dec),** in these lines and in the three wipe-failed texts, because deleting the app can lose that erase. It may wait when secure storage holds a carried erase of any account (`mayCarryHealthErase`), when the open database has one pending, or when the app can't tell: storage that can't be read, a damaged entry, or a wipe that couldn't read the database before it (only in that run of the app).
  - A wipe answers this right after it has carried the erase, before any step that can fail (`onEraseChecked`), so the failed screen never changes its text, and "Try again" keeps the first answer. A failed start asks secure storage only; no database is opened for it.
  - A deleted account has nothing left to erase, so its own pending erase doesn't count. A damaged entry does count, although the deletion then removes it: it is checked before that.

If the server call fails, nothing on the phone is deleted, and the user can try again. If the wipe is interrupted, the wipe marker finishes it on the next start (already built).

**Deletion receipt (added 1 Dec 2026, [architecture 5.4.1](architecture.md#541-account-delete-retry-after-the-token-expires-1-dec-2026-hirao-founder-approved-the-round)).** Before step 3 the phone saves a random receipt in secure storage and sends only its SHA-256 (`receiptHash`); `account_deletion_start` records the hash in `private.account_deletion_receipts` in the same transaction as `delete_user_data`. When the answer was lost (`unknown`), "Try again" and the next app start ask the read-only, JWT-free `account-deletion-status` with the receipt: `deleted` goes straight to step 4, `not_found` sends step 3 again with the same receipt. This keeps the retry working after the access token expires (about 1 hour) and the auth user is gone. Gunduz: about 2.5 days more (5.4.1).

**Family and buddies.** Rows that point at the user go with `delete_user_data` (buddy links, family membership). If a family payer deletes the account, the group ends and members return to Free, as when a payer leaves (decision 27). Their own data is untouched.

Gunduz: about 2.5 days (function, deletion log, retry job, RevenueCat and Apple calls with fakes in tests).

## 7. Edge cases

| # | Case | What happens |
|---|---|---|
| E1 | Delete health information while the health consent is on | Data deleted; scoring continues from new data only; past Health days are never re-imported, new days come in (`healthImportSince`, decision 53) |
| E2 | Delete health information offline, signed in | Phone erase now, `healthErasePending` set, no sync until the server erase succeeds |
| E3 | App killed during the health erase | Transaction: all or nothing. Killed before `VACUUM`, or `VACUUM` fails: the erase stands, and `vacuumPending` runs it on the next start. If it fails there too, the app opens all the same (RF-184) |
| E4 | Second phone, offline, with unpushed health rows | Its next push or pull gets `health_erased`; it erases locally, its outbox entries for health tables go, and nothing comes back. With health information off or paused it asks `health_erase_status` before its small pass and does the same (RF-161) |
| E5 | Health erase while the check-in, a meal confirm or the weekly review is open | The flow closes open sheets first (unsaved answers are dropped, which is what the user asked for); stores are reset after commit |
| E6 | Unsynced consent rows at the time of an erase | Kept in the outbox and pushed: the withdrawal must reach the server |
| E7 | Account deletion with an active store subscription | Step 1 shows the notice and the store link; deletion goes ahead; the RevenueCat subscriber is deleted |
| E8 | Account deletion: RevenueCat or Apple call fails | User data is already deleted; the retry job finishes; the user sees success |
| E9 | Account deletion offline | Refused with a message; nothing changes |
| E10 | App lock on, and the device's screen lock is removed | App lock turns off with a one-time notice |
| E11 | App lock on, notification tapped | Lock overlay first; the target screen opens after unlock |
| E12 | App lock on, background sync or the health-off cascade | Runs as normal: the database key isn't bound to biometrics |
| E13 | Export with the health consent off, or below the version floor | Allowed |
| E14 | Export file left behind (app killed during sharing) | Export folder emptied on the next start |
| E15 | Sign-out or account mismatch wipe | Also removes the app lock setting and the export folder (add both to the wipe list in 5.3.3), and the meal photo files (RF-158) |
| E16 | Health erase on a phone-only beta install | Phone erase only; no pending flag (no account) |
| E17 | Health off at the time of deletion, turned on a week later | Only the days after the deletion are read (decision 53) |
| E18 | App lock on, user switches away for 30 seconds, then 90 seconds | 30 s: no lock, cover only; 90 s: locked (decision 52) |
| E19 | Health deleted on phone A; user signs in on a new phone B (or reinstalls on A) | B fetches `health_import_since()` before its first Health read; only days after the erase are imported (decision 53). What was entered on B before sign-in stays (RF-134) |
| E20 | Same as E19, but B is offline at first start | No Health read until the check succeeds; Home shows "no data yet" |
| E21 | Account deletion: the answer is lost, "Try again" more than an hour later (token expired, auth user gone) | The stored receipt is checked with `account-deletion-status`: `deleted`, so the phone wipes and shows Welcome. No sign-in needed (architecture 5.4.1) |
| E22 | Account deletion: the answer is lost, the app is force-quit, reopened later | The start check finds the receipt; online and `deleted`: wipe, then Welcome. Offline or `not_found`: the app starts as normal and nothing is deleted without a tap |
| E23 | Account deletion: the session was dropped (refresh refused) but the database belongs to an account | Never treated as "no account". With a receipt, the status check decides; without one, `failed` (true: nothing was sent). A receipt for a different account is dropped without a call |
| E24 | Health erase while an export runs, its share sheet is open, or its file was left behind (RF-178) | Ended as in a wipe: no file is written, the export folder is emptied, then the sheet is closed (iPhone; Android RF-166). The same for an erase followed from another phone and one taken over by a new phone (RF-134). Not when the erase changed nothing on the phone. A file that can't be removed doesn't make the erase fail; the next start tries again. **Until the server has deleted its copy (RF-181):** an export first sends a waiting erase, also one carried over a sign-out, for at most 5 seconds, and reads nothing before that. When the server confirms this phone's own erase, an export ends again if it can hold a server copy, because that copy can be from before: it is still reading one, or its file has one. An export that has read nothing yet, or whose file has no server part (made offline, for example), goes on, and its sheet stays open. If the erase can't be sent, the server part is still included as before; what should happen then waits for counsel (L16 b) |

## 8. Test strategy

| Level | What | Owner |
|---|---|---|
| Unit (Vitest) | `platform-app-lock`: lock after 60 seconds away, not at 59 (decision 52); cold start locks; allowlisted routes; no screen lock → turns off; turning on needs a successful authentication (fake `LocalAuthentication`) | Sulaman |
| Unit (Vitest) | `platform-storage`: every local table has a class; `eraseHealthData` deletes health tables and their outbox entries and keeps consents, settings and consent outbox entries; `profile.wheelchair` becomes `NULL` (never 0) and the other profile fields are unchanged; `mainFocus`, `reasons` and `reasonOther` are cleared in `onboarding_state`; atomic on a thrown error; `healthImportSince` set (decision 53); no product event name in `consts` matches a health word list | Gunduz |
| Unit (Vitest) | `platform-storage`: export contains every non-internal table and no outbox | Sulaman |
| Unit (Vitest) | `platform-sync`: `health_erased` runs the erase, stores the epoch, retries; a pending erase blocks pull and push until the RPC succeeds; epoch sent on every call; on a new binding, no Health read before `health_import_since()` succeeds, and the stored value is the later of local and server | Gunduz |
| Component (RNTL) | Two-step flows with fake `PrivacyActions` (cancel at each step calls nothing; every result state of 2.1 shown); export share and cleanup; lock overlay with the Need help link; Home "no data yet" after an erase | Sulaman |
| pgTAP | `erase_my_health_data` removes only `erase_with_health` tables, only the caller's rows, sets `profile.wheelchair` to null and leaves the other profile columns, raises the epoch; `buddy_shared_status()` returns nothing for the erased days in the same transaction; `health_epochs` columns are exactly `user_id`, `epoch`, `erased_at`; `health_import_since()` returns only the caller's `erased_at` (null for another user's data, null before any erase) and works without the health consent; push and pull with an old epoch answer `health_erased`; the registry guard; `account_deletions` steps idempotent; `export_user_data` unchanged | Gunduz |
| Integration (local Supabase) | Two phones: A erases, B (offline with a new check-in) syncs and ends empty with nothing pushed; a third, freshly signed-in phone gets A's erase time before its first Health read; account deletion end to end with fake RevenueCat and Apple endpoints | Gunduz |
| End to end (Maestro) | Export opens the share sheet; delete health information then Home shows "no data yet"; delete account returns to onboarding; app lock on an iOS simulator with enrolled Face ID (`simctl`), Android with the lock off | Malik |
| Device run | Malik's quiet-window run (decision 50): app switcher shows the cover on both platforms; Android screenshot blocked with the lock on; deletion and export on a real phone | Malik |

## 9. Estimate and split

| Work | Sulaman | Gunduz |
|---|---|---|
| App lock (package, overlay, cover, Me and onboarding wiring, platform setup) | 2.5 days | — |
| Export (local builder, share, cleanup, flow) | 1.5 days | 1 day (`export-data`) |
| Delete my health information | 1.5 days (screens, flow, result states, store resets) | 4 days (classification, local erase, pending and vacuum flags, import floor; epoch, `erase_my_health_data`, `health_import_since` and its check on a new binding, sync signatures, pgTAP; `createDeleteHealthData`) |
| Delete my account | 1 day (screens, flow, result states) | 3 days (`delete-account`, deletion log, retry job; Apple re-sign-in, wipe additions, `createDeleteAccount`) |
| Tests across the above | 1.5 days | 1.5 days (two-phone and deletion integration, the phone erase) |
| **Total** | **about 8 days** | **about 9.5 days**, after the phone part of the consent versions (architecture 13.4, about 3 days) |

Added 1 Dec 2026: the deletion receipt (architecture 5.4.1, E21-E23): Gunduz about 2.5 days, Sulaman 0.5 day (review and device run), Malik 0.5 day (DA11-DA13).

Plus Malik about 2 days (test cases, Maestro flows, device run), and copy from Halimat, Seima and Dr. Fatima before the screens merge.

Split changed on 1 Dec 2026 (section 2.1): the phone erase and the Apple re-sign-in moved from Sulaman to Gunduz: about 2 days less for Sulaman, 2.5 more for Gunduz; the server-side erase time (Dr. Fatima, decision 53) adds 0.5 day.

**Order.** Sulaman: app lock and the delete screens first, against fake `PrivacyActions` (the beta needs them), then export. Gunduz: the phone part of the consent versions (architecture 13.4) first, then the phone erase and `createDeleteHealthData` (the beta needs it), then the health epoch (it changes the sync RPCs), then `delete-account` with `createDeleteAccount`, then `export-data`. The real functions replace the fakes in `PrivacyActionsProvider` as each lands. One PR per row of the table, each with its tests.

## 10. Open questions

**Dr. Fatima: answered 1 Dec 2026** (compliance 3.3, items 3-7): wheelchair, main focus, "stay healthy for" and lab reports are deleted, other profile fields kept (5.1); server copies are hard-deleted at once on the conditions in 5.3; the step 2 button is "Delete"; both delete rows ship together before any external build (section 1).

**Kataoka: answered, founder approved 1 Dec 2026**
1. **App lock grace time (decision 52):** the app re-locks after 60 seconds away (section 3).
2. **Re-import after deleting health information (decision 53):** past Health days are never re-imported; new days still come in while health is on (section 5.2, E1, E17). The erase time is kept on the server too, so it holds on a new phone, a reinstall or a re-sign-in (5.2, E19, E20).

**Dr. Fatima: open**
1. The phone-only beta can't keep the erase time across a reinstall (5.2). OK for internal builds only?
2. Compliance 3.4 and the privacy policy say raw Health samples ("detailed records") are kept on the phone; the code keeps none (section 4). Please correct both.
