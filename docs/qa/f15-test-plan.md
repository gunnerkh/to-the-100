# F15 test plan: deleting health information, deleting the account, app lock and "Turn it on"

| | |
|---|---|
| Owner | Malik (QA), 1 Dec 2026 |
| Feature | PRD F15; [Hirao's F15 plan](../architecture/f15-privacy-and-account-plan.md); [other-screens: Me tab, App lock, Health-off and deleting health information](../design/other-screens.md#me-tab) (Halimat) |
| Decisions covered | **51** (turning health off keeps the data; a separate two-step delete), **52** (app lock locks again after 60 s away), **53** (no re-import of past Health days after a delete; new days still come in while health is on), **54** (quit day 1: no points, "Day 1" message), **55** ("Turn it on" opens the health-data consent) |
| Compliance | Dr. Fatima's [F15 consent and deletion checklist](../compliance/f15-consent-checklist.md) (branch `fatima-f15-privacy-checklist`). Every case below names the checklist items it proves (G, H, K, B, R, A, W, T). Section 6 maps it back |
| Status | Written before the screens. Sulaman is building F15 (and the A5 fix); the Maestro flows are tagged `privacy` + `pending` |

## 1. Findings before the build (please read first)

| # | Finding | Where | Owner | Blocks |
|---|---|---|---|---|
| F1 | **`restartLine` says "from today on" on main; the ruling is "from now on".** Dr. Fatima's checklist R1 and R6: the import floor is the moment of deletion, not midnight, or the morning's steps come back. Halimat changed it on `halimat-answers-day1`. The flows and `privacyTestIds.ts` use "from now on"; `privacyFlows.test.ts` accepts the old design line only until that branch merges (`designTextAwaitingMerge`, drop it then) and fails if any flow expects "from today on". | other-screens.md; core-i18n `me.privacy.deleteHealth.restartLine` | Halimat (merge), Seima (AZ, JA "from now on"), Sulaman (key) | Release (HW) |
| F2 | **"Delete my account" has no test IDs and no final copy.** I guessed the IDs (section 5) on the delete-health pattern, and the flow asserts only the step 1 title "Delete everything?" (inventory row 363). Dr. Fatima's checklist 4 suggests copy, including the step 2 buttons "Delete account" · "Keep account" (W2). | other-screens.md Me tab | Halimat (IDs and copy), Sulaman | `privacy-delete-account.yaml` leaving `pending` |
| F3 | **Re-import on a new phone or reinstall (checklist R4) is not in the F15 plan.** A new phone or a fresh sign-in reads 30 days of Health before it knows about the erase. Phone-only beta: acceptable (no account to link). Hosted: needs `erased_at` before the first Health read. | F15 plan 5.3 | Hirao, Gunduz | Before a hosted project |
| F4 | **Decisions 52-55 are not in the decisions log on main** (it ends at 51). This plan cites them from the founder's round and from Halimat's and Dr. Fatima's branches. | docs/product/decisions-log.md | Kataoka | — |
| F5 | **The no-re-import rule (decision 53) can't be proved with the seed link:** seeded sleep comes from check-ins, not from Apple Health or Health Connect. Covered by Sulaman's Vitest case on `healthImportSince` and a device check with real Health samples (DH21, DH22). | — | Sulaman (unit), Malik (device) | — |
| F6 | **`health-off-promise.yaml` asserts today's interim dialog body.** Gate G1: `bodyWithDelete` replaces it in the release that ships both delete rows. The copy PR must update that flow in the same change (`privacy-delete-health-off.yaml` already expects `bodyWithDelete`). | apps/e2e | Sulaman, with the copy PR | — |
| F7 | **Quit day 1 is decided (decision 54), so F8 Q3 is closed.** `area-smoke-free.yaml` still accepts "Quit plan" or "Quit plan · day 1"; once `area.detail.pointsFromQuit` is on main (Halimat's branch), I tighten it to day 1 and add the ID to `areaTestIds.ts` (section 4.6). | apps/e2e | Malik | — |

## 2. Scope and approach

**In scope:** Me → Privacy and data → "Delete my health information" (both health states), "Delete my account" (phone-only beta), the health-off dialog's `bodyWithDelete`, every "Turn it on" link, app lock (60 s, cold start, cover, allowlist), quit day 1 on Smoke-free.
**Out of scope here:** server erase, epoch and `delete-account` (Gunduz's pgTAP and integration tests; listed in section 4.7 so nothing is lost), Export my data (its own flow later; only the export line on step 1 is checked).

| Level | Tool | What it proves | Who |
|---|---|---|---|
| Unit | Vitest (`platform-storage`, `platform-sync`, `platform-app-lock`, `platform-health`) | Table classes, the erase transaction, `healthImportSince`, grace time | Sulaman |
| Component | Jest + RNTL | Two-step flows, cancel stores nothing, done and failed states, lock overlay | Sulaman |
| End-to-end | Maestro `apps/e2e/flows/privacy-*.yaml` (tags `privacy`, `seed`, `pending`) | The two delete paths on a device, Home afterwards, Turn it on | Malik |
| Flow checks | Vitest `apps/e2e/src/privacyFlows.test.ts` (in `pnpm test`) | Proposed IDs, design copy, the two-step rule (Delete only right after Continue) | Malik (done) |
| Manual | Device, quiet window (decision 50) | Health re-import, app switcher cover, Face ID and fingerprint, 200% AZ and JA | Malik |

**Entry criteria for removing `pending`:** F15 screens merged; IDs compared with Sulaman's and renamed in one change; account IDs and copy confirmed (F2); `pnpm test` green; one device run.
**Exit criteria for F15:** every M and R case passes; manual cases signed in the PR with screenshots (EN, AZ, JA; default and 200%; 390 x 844 and 360 x 800); Dr. Fatima's later-round review (checklist 8) has the evidence for R1-R4.

## 3. Test data

| Setup | How | Gives |
|---|---|---|
| D1 `sixAreas` | Seed link (development build, `EXPO_PUBLIC_E2E_SEED=1`) | Health consent on, sleep on the last 4 mornings including today, food on 3 days: the number shows |
| D2 Health samples | iOS simulator: Health app → add steps and sleep for the last 7 days and this morning. Android emulator: Health Connect test data (Health Connect Toolbox) | Real Health days for the re-import cases |
| D3 Smoker | `subflows/setup-check-in-user.yaml` with `SMOKER: "true"` | Current smoker, no quit plan |
| D4 App lock | iOS: `xcrun simctl` enrolled Face ID (Features → Face ID → Enrolled); Android: emulator with a PIN and a fingerprint | Device authentication available |
| D5 Wheelchair user | Onboarding with wheelchair "Yes" (no seed has it) | Wheelchair answer to reset |

## 4. Test cases

Levels: **M** Maestro (file), **R** RNTL, **U** unit, **H** manual on a device. "Checklist" = Dr. Fatima's IDs.

### 4.1 Delete my health information, health on

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DH1 | D1. Me → Privacy and data | Rows in order: … Export my data, Delete my health information ("Your account and settings stay."), Delete my account; plain row, no red, no bin icon | W2, W4 | M `privacy-delete-account` (order in part), H |
| DH2 | Tap the row | Step 1 pushed screen: title, intro "from this phone", What's deleted (8 items), What stays (5 items), restart line ("…from now on…"), export line, "This can't be undone.", Continue and Cancel equally visible | W1, W3, W6, W8, R6, K1-K4 | M `privacy-delete-health-on` |
| DH3 | Continue | Step 2 dialog "Delete your health information now?", body, "Delete" and "Keep it"; focus on the title | W1, W2 | M (subflow `delete-health-confirm`) |
| DH4 | Delete | "Deleting…" only after 300 ms; then "Your health information is deleted", body, no "stays off" line, Done | B2 | M |
| DH5 | Done | Privacy and data; health row still **On** (deleting isn't withdrawing) | B4, K3 | M |
| DH6 | Home | Building state, no number, Today's Sleep row without hours; areas with no data "—", never 0 | H1, H7 | M |
| DH7 | Restart the app | Still building, nothing back | H1, B2 | M |
| DH8 | Database check after DH4 (debug build, `sqlite3` on the pulled file or a debug screen) | Every `health` table empty for the user, tombstones too; outbox has no health entries; `consents` row count unchanged; `profile` birth year, sex, height, typical day unchanged; `onboarding_state.answers` `mainFocus` null, `reasons` empty | H1, H2, H4, K2, K3 | U (Sulaman), H |
| DH9 | D5 wheelchair user, delete | `profile.wheelchair` is NULL (not "No"); Activity asks the wheelchair question again before scoring steps | H3 | U, H |

### 4.2 Leaving at each step

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DH10 | Step 1 → Cancel | Privacy and data; nothing changed | W1, B2 | M `privacy-delete-health-cancel` |
| DH11 | Step 1 → back arrow | Same | W1 | M |
| DH12 | Step 1 → Android system Back, iOS edge swipe | Same | W1 | H |
| DH13 | Step 2 → "Keep it", and closing the dialog by tapping outside | Back on step 1 (not Privacy and data); nothing changed | W1 | M (Keep it), H (outside) |
| DH14 | After DH10-DH13: Home, then a restart | Same number as before | B2 | M |

### 4.3 Delete with health off, then "Turn it on" (decisions 51, 55)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DH15 | D1. Me → Health information → read the dialog | `bodyWithDelete`: "…What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me." | G1, B4 | M `privacy-delete-health-off` |
| DH16 | Turn off → Delete my health information | Step 1 **without** the restart line | R6 | M |
| DH17 | Continue → Delete | Done with "Your score stays off. You can turn it back on in Me." | T1 | M |
| DH18 | Home → "Turn it on" | The health-data consent screen (onboarding 3's consent with Back), never a toggle or stub | T1, T2 | M |
| DH19 | Agree | Home building from nothing (not the old number); AI reading still Off in Me | T3, T5, T6 | M (Home), H (AI row) |
| TO1 | Health off, Home "Turn it on" → Back, and → "Not now" | Health still off; nothing stored on Back; "Not now" stores `granted = false`; no Health permission prompt | T2 | H, R |
| TO2 | Every "Turn it on" entry: Home card, area detail S1, How your score works row 1, Me row | All open the same consent screen and return to where they came from | T1 | M (`area-health-off`, `privacy-delete-health-off`), H |
| TO3 | Health off, data kept (no delete), Turn it on → agree | The same number as before (decision 51) | T6 | M `area-health-off`, Jest (`healthOffPromise.test.tsx`) |
| TO4 | Version floor moved (consent version scheme), Turn it on | The current consent text, not the one the user saw before | T7 | R |
| TO5 | Azerbaijan market, Turn it on | Checkbox form: Agree disabled until ticked | T3 | H (AZ) |

### 4.4 No re-import after a delete (decision 53)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DH20 | Unit: erase at 12:00, then a Health read | Reads only samples from 12:00 on; a 09:00 sample today is not imported | R1 | U (Sulaman, `platform-health`) |
| DH21 | D2 on a device, health on. Note the morning's steps. Delete at midday. Open Home and the check-in; wait 5 minutes; restart | No sleep or steps from before the deletion, **including this morning**; Home building | R1, R5 | H |
| DH22 | After DH21: walk (or add a new Health sample after the deletion time); open the app | The new sample comes in; the score starts building from it | R5 | H |
| DH23 | After DH21: turn health off and on again (agree), and revoke and re-grant the Health permission | Still nothing from before the deletion | R2 | H |
| DH24 | Health off at the time of the delete; turn on the next day | Only data from after the deletion moment | R1, R2, R5 | H |
| DH25 | Phone-only beta: uninstall, reinstall, onboard with Health | A fresh start (30 days read back is acceptable here, checklist R4 note); record it | R4 | H |

### 4.5 Edge cases from the F15 plan section 7

| ID | Plan | Steps | Expected | Checklist | Level |
|---|---|---|---|---|---|
| DH26 | E3 | Force-quit during "Deleting…" (slow it with a debug delay) | All data still there, or all gone with `vacuumPending` run on the next start; never half | B2, H6 | H, U |
| DH27 | — | Force a failure (debug flag) | "Your health information wasn't deleted", "nothing was changed" true; Try again runs at once without step 2; no red, no "error" | B2, W9 | R, H |
| DH28 | E5 | Check-in sheet open in the background (tab switch), then delete | Sheet closed, unsaved answers dropped, Home reset | H7 | H |
| DH29 | E6 | Unsynced consent rows at delete time | Consent outbox entries kept | K3 | U |
| DH30 | E16 | Phone-only beta | No pending flag; nothing tries to reach a server | B1 | U |
| DH31 | B5 | iOS: the database file is excluded from iCloud backup; Android: `allowBackup` off | Confirmed on the build | B5 | H |
| DH32 | E2 | Offline, signed in (hosted only) | Phone erase at once, `healthErasePending`, no sync pass until the server erase | H-S5 | U (later) |
| DH33 | — | App lock on, open the row | Device authentication first, then step 1 | B3 | H |

### 4.6 Delete my account (phone-only beta)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DA1 | D1. Me → Privacy and data → Delete my account | Last row; step 1 "Delete everything?", what goes, "This can't be undone.", the subscription notice with a link to the store's subscription settings | W1, W3, W7 | M `privacy-delete-account` |
| DA2 | Cancel; back arrow; Continue → step 2 → Keep | Nothing changes; Home keeps its number | W1, A7 | M |
| DA3 | Continue → confirm | Onboarding screen 1 (Welcome); no tab bar | A5 | M |
| DA4 | Restart keeping the app's data | Still Welcome | A5 | M |
| DA5 | After DA3: app lock setting, export folder, scheduled notifications, Need help country | All gone (secure storage key `tothe100.app-lock.v1` absent; no pending notifications) | A5 | U, H |
| DA6 | Force-quit during the wipe | The wipe marker finishes it on the next start: Welcome | A5 | H |
| DA7 | Step 2 button | Says what it does ("Delete account", suggested), never "OK", "Yes", "Continue" | W2 | H (after F2) |
| DA8 | Tap the store link (by hand only) | The store's subscription settings open; nothing deleted | W7 | H |
| DA9 | App lock on | Device authentication first | A12 | H |
| DA10 | Hosted, later: offline; server failure; RevenueCat or Apple failing (E7-E9) | Offline refused, nothing changes; server failure deletes nothing on the phone; third-party failure still success, retry job | A1, A2, A7 | Gunduz integration; H later |

### 4.7 App lock (decision 52)

IDs from Halimat's "App lock" section (other-screens, branch `halimat-answers-day1`). No Maestro flow yet: Face ID needs `xcrun simctl` enrolment and a matching-face command outside Maestro; I'll add one after a trial on the simulator.

| ID | Steps | Expected | Level |
|---|---|---|---|
| AL1 | Me → App lock on (authenticate) | Row `me.privacy.appLock.on`; helper says "1 minute"; cancelling the prompt leaves it off | H, R |
| AL2 | Phone without a screen lock | Toggle stays off, `me.privacy.appLock.needsScreenLock` shown | H (Android emulator, no PIN) |
| AL3 | Background **59 s**, return | No lock; same screen and scroll | U (fake clock), H |
| AL4 | Background **60 s**, return | `lock.screen`; the system prompt opens by itself once | U, H |
| AL5 | Cold start | Locked | U, H |
| AL6 | Control Centre or notification shade for 2 minutes; incoming-call banner | No lock (app inactive, not background) | H |
| AL7 | Cancel the prompt | "Still locked. Tap Unlock to try again." (`lock.stillLocked`), no red, no count; Unlock works | H, R |
| AL8 | Half-filled check-in, background 2 minutes, unlock | Same sheet, same answers | H |
| AL9 | Locked → `lock.needHelp` | Need help opens without unlocking; Back returns to the lock screen | R, H |
| AL10 | Notification tapped while locked | Lock first, then the target screen (also F8 N9) | H |
| AL11 | App switcher | Cover with the app name only, iOS and Android; Android screenshots blocked while lock is on | H |
| AL12 | Clock moved while in the background | Locks | U |
| AL13 | Screen lock removed in system settings, reopen | App lock off, one-time `lock.turnedOff` dialog, `lock.turnedOff.ok` | H, R |
| AL14 | Background sync and the health-off cascade while locked | Still run (key not bound to biometrics) | U |
| AL15 | 200% text, AZ and JA, 360 x 800 | Title wraps, Unlock on the first screen, nothing cut off | H |

### 4.8 Quit day 1 (decision 54; pillar detail 11, test case 22a)

| ID | Steps | Expected | Level |
|---|---|---|---|
| QD1 | D3 → Smoke-free → Start a quit plan → "Today" → finish | Back on area detail; pill "Quit plan · day 1"; "Day 1 of your quit plan. Your Smoke-free points start tomorrow, after your first full day." with Open your quit plan | M `area-smoke-free` (tightened after F7), R |
| QD2 | Same, Points | No points lines; `area.detail.pointsFromQuit` reads "Points start tomorrow, after your first full smoke-free day." | M (after F7), R |
| QD3 | Home row | "Quit plan · day 1"; screen reader "Smoke-free. Quit plan, day 1." | M, H |
| QD4 | Move the clock past 04:00 the next day | Pill "Quit plan · day 2", "Day 2 of your quit plan.", all points lines | R (fixed clock), H (dev clock) |
| QD5 | Plan with "Tomorrow" | Day 0 shows the quit-date-ahead row; the next morning day 1 | R |
| QD6 | "I slipped" on day 1 | Nothing changes on area detail; day 2 still shows points | R |
| QD7 | Wording | No countdown, "only", praise, "stay strong", or anything about smoking today; AZ "Tütünsüz" without a suffix; JA 「たばこなし」 for the area | H, Seima |

## 5. Automation map and assumed test IDs

| Flow (`apps/e2e/flows/`) | Tags | Data | Cases |
|---|---|---|---|
| `privacy-delete-health-on.yaml` | privacy, seed, pending | D1 | DH2-DH7 |
| `privacy-delete-health-cancel.yaml` | privacy, seed, pending | D1 | DH10, DH11, DH13, DH14 |
| `privacy-delete-health-off.yaml` | privacy, seed, pending | D1 | DH15-DH19, TO2 (Home) |
| `privacy-delete-account.yaml` | privacy, seed, pending | D1 | DA1-DA4, DH1 (order) |
| subflows `open-delete-health.yaml`, `delete-health-confirm.yaml` | — | — | Shared steps |

`apps/e2e/src/privacyFlows.test.ts` (runs in `pnpm test`): the privacy flows stay `pending`; they use only the IDs in `privacyTestIds.ts`; every proposed ID is used, valid, unique, and the delete-health ones are in Halimat's design table; Delete is tapped only right after step 1's Continue, in every flow; the cancel flow never taps Delete; the account flow cancels at both steps before it deletes and never taps the store link; the asserted copy equals the design (F1 aside) and avoids "lost", "wiped", "erased forever", "error"; no flow expects "from today on".

**IDs taken from the design** (other-screens test ID table): `me.privacy.deleteHealth`, `me.deleteHealth` and its parts, `me.deleteHealthConfirm` and its parts, `me.deleteHealth.state.done`, `me.deleteHealth.done.*`. **Guessed** (F2): `me.privacy.deleteAccount`, `me.deleteAccount` with `.back`, `.title`, `.storeNotice`, `.storeLink`, `.continue`, `.cancel`, and `me.deleteAccountConfirm` with `.confirm`, `.keep`. **Assumed from the app today:** Home's "Turn it on" is the score card button `home.score.state.off`; the consent screen is `snap.healthConsent` (as in `area-health-off.yaml`). Registered in [e2e 3](e2e.md#f15-test-ids-proposed-malik-1-dec-2026), with Halimat's `lock.*` IDs and `area.detail.pointsFromQuit`.

## 6. Dr. Fatima's checklist → cases

| Checklist | Cases | Checklist | Cases |
|---|---|---|---|
| G1 | DH15 (dialog), F6; release check that both rows ship together | R1 | DH20, DH21, F1 |
| G2, W6 | DH2 ("from this phone") | R2 | DH23, DH24 |
| H1 | DH6-DH8 | R3, R4 | Gunduz integration; DH25; F3 |
| H2, H4 | DH8 | R5 | DH21, DH22 |
| H3 | DH9 | R6 | DH2, DH16, F1 |
| H5 | — (F7 lab files not built) | A5 | DA3-DA6 |
| H6 | DH26 | A7 | DA2, DA10 |
| H7 | DH6, DH28 | A12, B3 | DA9, DH33 |
| H8 | Sulaman's event-name test | A1-A4, A6, A8-A11 | Gunduz and hosted release; not phone-testable in the beta |
| H-S1 to H-S6 | Gunduz pgTAP and integration (F15 plan 8) | W1 | DH10-DH13, DA2 |
| K1-K4 | DH2 (lists), DH5, DH8 | W2 | DH3, DA7 |
| K5 | Gunduz pgTAP | W3, W4, W5, W9 | `privacyFlows.test.ts` banned words, DH27, H screenshots |
| B1 | DH4, DH17, DH30 | W7 | DA1, DA8 |
| B2 | DH10-DH14, DH26, DH27 | W8 | DH2 (export line) |
| B4 | DH5, DH15, TO3 | T1-T7 | DH18, DH19, TO1-TO5 |
| B5 | DH31 | | |

## 7. A5: being fixed by Sulaman; what to re-run when it lands

**A5** (found from the code on 1 Dec, [F8 test plan Q4](f8-test-plan.md#1-findings-before-the-build-please-read-first)): with health off, Home's Today still shows the Sleep and Steps rows (`TodayCard.tsx`, the `rows` block). Sulaman is fixing it now, in parallel with F15. This branch doesn't touch `apps/mobile`.

When the fix is on main (one pass, about 20 minutes, in a quiet window or attached to the F15 run):

| # | Run | Expected after the fix |
|---|---|---|
| 1 | `pnpm --filter @tothe100/mobile test -- healthOffPromise` | The A5 case **fails as `it.failing`** (the bug is gone): the fix PR must turn `it.failing` into `it` in the same change. If it's still `it.failing` and green, the fix didn't work |
| 2 | `pnpm test` at the root | Green |
| 3 | `r --flow health-off-promise` (Android, `--dev-server`) | Passes completely, including "Today keeps the check-in row, hides Sleep and Steps" |
| 4 | `r --flow home-consent-off` | Passes completely (the Sleep and Steps checks) |
| 5 | `r --include-pending --flow area-health-off` (once F8 screens are in) | Home part passes (no Sleep or Steps rows) |
| 6 | Dr. Fatima's health-off check 2 ([quiet-window plan 3.4](device-run-plan-quiet-window.md)) | Home → Today: check-in row and Snap or say only |
| 7 | iOS, if the window allows: `health-off-promise` | Same as 3 |
| 8 | Also check the fix didn't hide the rows with health **on**: `r --flow home-building`, `r --flow home-check-in-done` | Unchanged (Sleep and Steps rows still there with health on) |

Record the verdict in the dated `e2e-run-<date>.md` and update e2e.md section 1 ("fails on A5" goes) and the A5 line in the quiet-window plan.
