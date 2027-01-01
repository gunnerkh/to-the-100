# Export my data test plan (story PD4)

| | |
|---|---|
| Owner | Malik (QA), 2 Dec 2026, round 22. Written next to Sulaman's build: #147 ("Export my data button and export link on both deletes") was read for this plan |
| Feature | PRD F15; story [PD4](../product/stories/privacy-and-account.md#pd4-export-my-data); [Hirao's F15 plan 4](../architecture/f15-privacy-and-account-plan.md#4-export-my-data) (format, file handling, server) and 7 (E13, E14, E15); other-screens `exportLine` on step 1 of both deletes (W8) |
| Decisions | **56:** Export must work before public launch; not part of the first test build's gate (G1). **60:** build order app lock, then Export, then the quit-plan screen |
| Compliance | Dr. Fatima's F15 checklist **W8** (a link, not a step), **B3/A12** (device authentication first, also for export, PD5), **A5/E15** (the export folder goes with the account wipe and sign-out); her Export privacy check (#147 review): **R1** the "not protected once it leaves the app" line, **R4** the Android delete timing |
| Automation | Pending Maestro flows `apps/e2e/flows/export-*.yaml` (tags `export`, `seed`, `pending`), IDs in `apps/e2e/src/exportTestIds.ts`, checks in `apps/e2e/src/exportFlows.test.ts`; the file checker `apps/e2e/src/exportFile.ts` (`pnpm --filter @tothe100/e2e export:check <file>`, tests in `exportFile.test.ts`), all in `pnpm test` |

## 1. Findings and asks (please read first)

Blocking first.

| # | Finding or ask | Where | Owner | Status |
|---|---|---|---|---|
| EF1 | **No "Export my data" row in Me → Privacy and data yet.** #147 adds the export link on step 1 of both deletes, but PD4's entry point is the row ("Me → Privacy and data → Export my data"; other-screens Me 5). The flows use `me.privacy.export`, `.preparing` and `.tryAgain`, on the same pattern as #147's `ExportLine` (proposal; Halimat to put the row's IDs and copy in other-screens). Halimat's copy is also missing for "Preparing…" (the link shows the shared "Loading…") and for the R1 line (EX7). **Public launch is blocked until the row exists** (decision 56) | `PrivacySection.tsx`; other-screens Me | Sulaman, Halimat | **Open, blocking public launch** |
| EF2 | **Android: the file is deleted as soon as the share sheet returns** (`createExportMyData`, `finally { removeFile }` in #147's `exportFlow.ts`). On Android the share call can resolve before Gmail or Drive has read the file, so the person may send an empty or cut file (Dr. Fatima R4). EX12 tests it; if it fails, the fix is to keep the file until the next app start (the folder is already emptied on every start, E14) | `exportFlow.ts` | Sulaman | **Test on device first (EX12)** |
| EF3 | **`me.privacy.deleteHealth.exportLine` is missing from `en.ts`, `az.ts` and `ja.ts`** (string inventory row 593; other-screens line 15). #147 shows `me.privacy.deleteAccount.exportLine` on both screens instead (same English, TODO(Seima) in `DeleteHealthScreen.tsx`). Same words today, but the two can diverge in AZ or JA. `exportKeysAwaitingI18n` holds it; the test fails once the key exists, so the check moves to `exportCopyKeys` | `core-i18n` | Seima | Open (not blocking, same text) |
| EF4 | **`phone.settings` is exactly `{ appLock, needHelpCountry, checkInTime, language, weightUnit, lengthUnit, checkInReminderOn, weeklyReviewReminderOn, weeklyReviewTime, notificationDetails }`** (`language` since 26 Dec 2026: `en`, `az`, `ja`, or `null` when none was chosen; `weightUnit` (`kg`, `lb`) and `lengthUnit` (`cm`, `ftIn`) since the units, 1e-1, 26 Dec 2026, `null` when none was chosen; the last four since the reminder settings, 26 Dec 2026) (architecture 5.4.2 section 8a, EF4; decision 63). Was `{ appLock }` only in #147. Fixed by #171 (Sulaman: the country is saved under `tothe100.need-help-country.v1` and both keys are in the export) and #168 (Gunduz: the checker accepts `checkInTime: null`). **Checked in every export test (round 24):** `exportFileProblems` in `apps/e2e/src/exportFile.ts` fails a file whose `appLock` is not true or false, whose `needHelpCountry` is not a two-letter capital code (`ZZ` = "Another country") or `null` (a name, lower case, three letters, a locale all fail), whose `checkInTime` is not `HH:MM` (00:00-23:59) or `null`, or that has any other key under `phone.settings`. `export:check` prints these as `FAIL` lines (no more `PENDING EF4`). `exportFile.test.ts` "EF4: phone.settings in every export" names each rule and checks the app's `ExportDocument` settings type has exactly the checked keys | `exportFlow.ts`; `exportFile.ts` | Sulaman (#171), Gunduz (#168), Malik (checker) | **Done** |
| EF5 | **The authentication prompt's reason line is the export link's text** (`confirmIdentity(t('me.privacy.deleteAccount.exportLine'))` in #147's `delete-health.tsx` and `delete-account.tsx`): the system prompt would say "To keep a copy, export your data first." A reason such as "Export your data" (Halimat's copy) reads right in the prompt | `app/delete-*.tsx` | Halimat, Sulaman | Suggestion |
| EF6 | **Ask: a development-only `export-fake` link** to make the file build fail (`tothe100://debug/export-fake?build=failOnce\|fail`), gated like the seed link, so the failed state can run on a device. Without it EX10-EX11 stay R (Sulaman's `exportFlow.test.ts` covers the phases with fakes) | `apps/mobile/src/app/debug/` | Sulaman | Ask |
| EF7 | **When #147 and this PR are both merged,** the six delete-link entries (`me.deleteHealth.exportLine`, `me.deleteAccount.exportLine` and their `.preparing`, `.tryAgain`) must leave `exportIdsAwaitingApp`: the test "still missing from the app" fails until they do (checked against #147's source). Whichever merges second does it; I'll do it if mine is second | `exportTestIds.ts` | Malik | Noted |
| EF9 | **Maestro can't target the nested link words** (`.exportLink` is a span inside the `.exportLine` text, #157). The flow taps `.exportLine` (the middle of the line); in AZ and JA the link words may sit elsewhere, so the tap can miss. Record a miss as **Flow**, not App, and check EX31-EX32 by hand in AZ and JA (EX33b). Rewritten flow: `export-links-on-deletes.yaml` (H6) | flows | Malik | Noted |
| EF10 | **Tombstones in an export now fail the checker** (Dr. Fatima, receipt check 5 item 3; #151, #153, server `20261213100000`): `exportFileProblems` reports any row with `deleted` 1 or true in `phone.tables` or `server.tables`. Two-phone run: [tombstone plan](tombstone-two-phone-test-plan.md) TS7-TS9 | `exportFile.ts` | Malik | Done in this PR |
| EF8 | The share sheet is the system's. `export-share-and-close.yaml` asserts the file name in Android's preview and closes it with Back; if a system image doesn't show the name, record the step as **Flow** (not App) and check EX5 by hand | flows | Malik | Noted |

## 2. Scope and levels

**In scope:** the row and both delete links, device authentication first, Preparing, the share sheet, cancel, failure, the file's name, contents and lifetime, health off, signed in vs phone only, 200% text, screen readers.
**Out of scope:** what the receiving app does with the file; the server's `export-data` function itself (Gunduz's Deno tests, #120).

| Level | Tool | What it proves | Who |
|---|---|---|---|
| U | Vitest | `exportLocalData` (every non-internal table, no outbox; #147), `buildExportDocument`, `exportFileName`, the phases of `createExportMyData` (prompt first, file removed, a second tap ignored) | Sulaman (#147) |
| R | Jest + RNTL | `ExportLine` and the row: Preparing, Try again, nothing left after a failure; step 1 stays | Sulaman (#147) |
| S | Vitest, `apps/e2e` | The flows' IDs, links, privacy rules and copy; the file checker's own rules | Malik (runs now) |
| M | Maestro, `export-*.yaml` | The same on a device build | Malik |
| H | Pixel 7 emulator (and a real phone for Gmail and Drive), iPhone simulator | The share sheet, the receiving apps, the file's lifetime, the contents check | Malik |

## 3. Test data

| Setup | How |
|---|---|
| D1 `sixAreas` | Seed link (development build, `EXPO_PUBLIC_E2E_SEED=1`): check-ins, food days, consents: the file has rows to check |
| App lock fake | `tothe100://debug/app-lock-fake?auth=succeed\|cancel&screenLock=set` (on main since #137) |
| Signed in | Local Supabase with Docker (as F14) for EX20 only |
| Google account on the emulator | For EX12 (Gmail, Drive). Use a test account, never the founder's |

## 4. Test cases

Levels: **U**, **R**, **S**, **M** (file), **H**.

### 4.1 The way in and device authentication

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| EX1 | Me → Privacy and data | "Export my data" row after the consents and app lock, before "Delete my health information" | PD4 | M `export-share` (EF1) |
| EX2 | App lock **off** → tap the row | No prompt; "Preparing…", then the share sheet | PD4 | M `export-share` |
| EX3 | App lock **on** → tap → **cancel** the prompt | Nothing prepared (no Preparing, no file, no sheet), no message, still on Privacy and data | PD4, PD5, AL23 | M `export-lock-auth`, U (#147) |
| EX4 | App lock on → tap → authenticate | Preparing, then the share sheet | PD4, PD5 | M `export-lock-auth`, H (real Face ID, fingerprint) |

### 4.2 Success, cancel, failure

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| EX5 | The share sheet | One file `tothe100-export-YYYY-MM-DD.json` (today's local date), type JSON. iPhone: the sheet shows "Hale" and a plain icon, no file name and no picture of the text (RF-138); the name shows after "Save to Files" | PD4, RF-138 | M (Android name), H (iOS) |
| EX6 | Close the sheet without choosing (Back, swipe down, ✕) | Back where the person was (row or step 1), no message, no failed state; Home keeps its number | PD4 | M `export-share` |
| EX7 | **R1:** in a build that leaves the team | Before the share sheet, once, the line that the file isn't protected once it leaves the app (Halimat's copy); in a team build: as Halimat decides | R1 | H, M once the copy and its ID exist (EF1) |
| EX8 | Export twice in a row | Works the same; the first file is gone (cache folder holds one file at most) | E14 | M `export-share`, H (`run-as ls`) |
| EX9 | A second tap while Preparing | Ignored; one sheet, one file | — | U (#147), H |
| EX10 | File build fails once (`export-fake?build=failOnce`) | Try again under the row; nothing shared, no file left; no word "error"; Try again → Preparing → sheet | W9 | M `export-failure`, R |
| EX11 | Build fails every time | Try again fails again calmly; leaving changes nothing | W9 | M `export-failure`, R |

### 4.3 The file's lifetime (F15 plan 4, "File handling"; R4)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| EX12 | **R4, Android, a real phone or the Play emulator with a test Google account.** Export → share to **Gmail** (attach, then send to yourself); again → share to **Google Drive** (upload) | The received attachment and the Drive file are **complete**: the same size as a copy pulled while the sheet is open (`adb exec-out run-as com.tothe100.app cat cache/export/<name>`), and `export:check` passes on the downloaded file. If either is empty, cut or missing: App bug for Sulaman, fix = delete on the next start instead of when the sheet returns (EF2) | R4 | H |
| EX13 | iOS: share to Mail and to Files | Complete file, as EX12 | R4 | H |
| EX14 | After the sheet closes | `adb shell run-as com.tothe100.app ls cache/export` is empty (iOS: the app container's Caches/export, simulator) | E14 | H |
| EX15 | Kill the app while the sheet is open (`adb shell am force-stop com.tothe100.app`), open it again | The export folder is emptied on the start | E14 | H, U |
| EX16 | The folder is not backed up | iOS: in Caches, with iOS's default file protection (RF-191); Android: `allowBackup` off in the merged manifest (DH31) | F15 plan 4 | H |
| EX17 | Delete my account (and sign-out, when it exists) with a file left behind | The export folder goes with the wipe (A5, E15; F12) | A5, E15 | U, H |

### 4.4 Contents (checked against F15 plan 4 and PD4)

Pull a copy while the sheet is open, then run the checker (section 5). It checks the rules below; the person checks the last two rows by eye.

| ID | Rule | Level |
|---|---|---|
| EX18 | Name `tothe100-export-YYYY-MM-DD.json`, its date within a day of `exportedAt`; `format` "tothe100-export", `formatVersion` 2, `exportedAt` ISO, `appVersion` set | S (checker), H |
| EX19 | `phone.tables` has **every** user-data table on the phone (class health, setting or consent in platform-storage's `localTableClasses`, read from its source, so a new table is expected at once), empty ones included; **never** `sync_outbox` or `sync_state`; no unclassified table | S, U (#147) |
| EX20 | `server`: null with `serverIncluded: false` (and `serverNotIncludedReason` `noAccount` on the phone-only beta); signed in and online: the `export-data` document (`format` "tothe100-server-export"), unmerged | S; H on the local stack for signed in |
| EX21 | No database key, password, token (no JWT-looking value), outbox, raw Health sample id, heart rate, photo, image or recording, under any key | S |
| EX22 | Stored units as stored: `*_at` ISO times, `day`/`date` as `YYYY-MM-DD`, `*_kg`/`*_cm` numbers | S |
| EX23 | `phone.settings` is exactly `appLock` (true or false), `needHelpCountry` (two capital letters, `ZZ`, or null), `checkInTime` (`HH:MM` or null), `language` (`en`, `az`, `ja` or null), `weightUnit` (`kg`, `lb` or null), `lengthUnit` (`cm`, `ftIn` or null), `checkInReminderOn`, `weeklyReviewReminderOn` and `notificationDetails` (true or false) and `weeklyReviewTime` (`HH:MM`, 08:00 to 21:29, never null), no other key (EF4; checked by `export:check`) | S, H |
| EX23b | No deleted row in either section, after deleting a check-in and a food day first (EF10) | checker; [tombstone plan](tombstone-two-phone-test-plan.md) TS8 |
| EX23c | `phone.firstScoreSeen` (RF-100): absent unless the first-score mark exists; when present, exactly `checkInDay` (`YYYY-MM-DD`) and a non-empty `description`, no other key (checked by `export:check`). On a device: finish onboarding to screen 8 without signing in, export, the entry is there with today's check-in day; sign in with both consents, sync, export again, the entry is gone | S, H |
| EX23d | `notes` (RF-224): when a check-in in the file has `sleep_sync`, it is a list with a text that starts with `sleep_sync`, in the app's language; otherwise it is absent (checked by `export:check`; the language by `exportSettings.test.ts`) | S, U |
| EX24 | By eye: the seeded data is there (D1: 4 sleep confirmations, 3 food days, the consents with their versions), nothing about another person | H |
| EX25 | By eye: a quit plan, once built, is in the file with status and date only (no "auto-finished" or "relapsed" field; quit-plan test plan Q61-13) | H |

### 4.5 Allowed in every state

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| EX26 | Health information **off** (Me → health off → Turn off) → Export | Works; the file still has the stored health tables (unused, not deleted, decision 51) | E13 | R, H |
| EX27 | Below the consent version floor (an old consent version stored) | Export still works; no consent screen first | E13 | R, H |
| EX28 | Airplane mode, phone only | Works (all local) | — | H |
| EX29 | Airplane mode, signed in | The phone-only file with `serverNotIncludedReason` `offline`; whether "Try again" is offered first is Halimat's call (`serverExportSection` allows it) | — | H |

### 4.6 The link on step 1 of both deletes (W8)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| EX30 | Delete my health information, step 1 | "To keep a copy, export your data first." near the end, as a link (role link), not a button or a step | W8 | M `export-links-on-deletes`, R (#147) |
| EX31 | Tap it | **Changed for H6 (as built in #157):** the delete closes and Me → Privacy and data shows with the "Export my data" row scrolled into view and screen-reader focus on it. **Nothing starts**: no prompt, no preparing line, no share sheet; nothing deleted. (Old expectation, retired: export ran on step 1) | W8, H6 | M (row shown, nothing started), H (focus) |
| EX32 | Delete my account, step 1: the same | As EX30-EX31 | W8, H6 | M |
| EX33 | Screen reader on step 1 | Order: …lists, export line, undo line, Continue, Cancel (other-screens 3); the link announced as a link; after the tap, focus lands on the Export row | W8 | H |
| EX33b | AZ and JA, default and 200% text | The tap on the link words reaches the link (EF9) | W8 | H |
| EX34 | `privacy-delete-health-on.yaml` | Asserts `me.deleteHealth.exportLine` without tapping it; with #147 the step passes; the flow stays `pending` until one device pass (#147), then loses the tag | G1.6 | M |

### 4.7 Text size and languages

| ID | Steps | Expected | Level |
|---|---|---|---|
| EX35 | 200% text, AZ and JA, 360 x 800: the row, the delete step 1 links, Preparing, Try again | Nothing cut off; the link wraps; AZ "məlumatlarınızı ixrac edin", JA 「データを書き出して」 | H |

## 5. The contents check, step by step

1. Development build with the seed (D1). Export from the row (or a delete's link) and **leave the share sheet open**.
2. `adb shell run-as com.tothe100.app ls cache/export` → the one file name.
3. `adb exec-out run-as com.tothe100.app cat cache/export/tothe100-export-YYYY-MM-DD.json > "$TMPDIR/tothe100-export-YYYY-MM-DD.json"` (keep the file name: the checker checks it).
4. `pnpm --filter @tothe100/e2e export:check "$TMPDIR/tothe100-export-YYYY-MM-DD.json"` → `PASS …` or one `FAIL` line per problem (EX18-EX23, EX23b).
5. By eye: EX24-EX25, and that `phone.settings` holds the values set on the phone (the lock, the Need help country, the check-in time, the language, the reminders). Then delete the copy (`rm`), close the sheet, and check EX14.

The pulled file is the tester's own seeded data; it never goes into the repo or a PR.

## 6. Automation map

| Flow (`apps/e2e/flows/`) | Tags | Cases |
|---|---|---|
| `export-share.yaml` | export, seed, pending | EX1, EX2, EX5, EX6, EX8 |
| `export-lock-auth.yaml` | export, seed, pending | EX3, EX4 (ends with the lock off) |
| `export-failure.yaml` | export, seed, pending | EX10, EX11 (needs EF6) |
| `export-links-on-deletes.yaml` | export, seed, pending | EX30-EX32 |
| subflows `open-export.yaml`, `export-share-and-close.yaml` | — | Shared steps |

`exportFlows.test.ts` (in `pnpm test`): the four flows exist and are `pending` + `seed`; every proposed and delete-link ID is valid, unique and used; the export IDs are only the proposed ones; every ID is in the app or in `exportIdsAwaitingApp`, and each waiting one is still missing (EF7); only known debug links; with app lock on, the row is tapped first under `cancel`, then under `succeed`, and the flow ends with the lock off; the delete links never lead to Continue, Delete or the store link and check that no done state shows; the failure flow checks for "error" twice; each flow ends with Home's number or the lock off; the asserted English equals core-i18n (EF3 holds the missing key).

## 7. From pending to running

1. #147 merged; EF7 done (the six delete-link entries leave `exportIdsAwaitingApp`). `export-links-on-deletes.yaml` can run then.
2. The row (EF1) and `export-fake` (EF6): their entries leave the awaiting lists in that PR.
3. Device: `r --include-pending --flow export-` (Android, `--dev-server`), then iOS. Record in the dated run file.
4. By hand: EX7, EX12-EX17, EX20, EX23-EX29, EX33, EX35, with the contents check (section 5).
5. Remove `pending` from each flow that passed. **Public launch** needs EX1-EX6, EX12, EX18-EX22 and EX30-EX32 passing (decision 56).
