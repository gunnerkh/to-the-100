# F15 test plan: deleting health information, deleting the account, app lock and "Turn it on"

| | |
|---|---|
| Owner | Malik (QA), 1 Dec 2026; updated after #112 (Sulaman's screens, A5 fix) and #113 (Gunduz's phone and server functions) |
| Feature | PRD F15; [Hirao's F15 plan](../architecture/f15-privacy-and-account-plan.md); [other-screens: Me tab, App lock, Health-off and deleting health information](../design/other-screens.md#me-tab) (Halimat) |
| Decisions covered | **51** (turning health off keeps the data; a separate two-step delete), **52** (app lock locks again after 60 s away), **53** (no re-import of past Health days after a delete; new days still come in while health is on), **54** (quit day 1: no points, "Day 1" message), **55** ("Turn it on" opens the health-data consent) |
| Compliance | Dr. Fatima's [F15 consent and deletion checklist](../compliance/f15-consent-checklist.md). Every case below names the checklist items it proves (G, H, K, B, R, A, W, T). Section 6 maps it back |
| Status | **Screens on main (#112), functions on main (#113); the wiring is Sulaman's PR #119 (open, reviewed by me against section 8: no blockers for the phone-only beta, see section 1).** On main today "Delete my health information" is a stub that always ends in "wasn't deleted" (nothing changes); "Delete my account" already wipes the phone when there is no server account. The Maestro flows are still tagged `privacy` + `pending`; section 8 says how they leave `pending`, section 9 where each case can run now |

## 1. Findings (please read first)

Blocking first. Statuses after my review of Sulaman's wiring PR #119 (branch `sulaman-wire-deletes`, commit 8f7990b, **open, not merged**: "addressed in #119" means fixed on that branch, not yet on main). "Closed" rows stay for the record. F15 is skipped as a finding number so it isn't confused with the feature.

| # | Finding | Where | Owner | Status |
|---|---|---|---|---|
| F6 | **Gate G1, still open.** Both delete rows work in #119, but `me.privacy.healthOff.bodyWithDelete` is not in core-i18n and the health-off dialog still shows the interim `body` (#119 adds a TODO(Seima) in `PrivacySection.tsx`). Acceptable for internal builds only (decision 42; other-screens gate). `privacy-delete-health-off.yaml` asserts `bodyWithDelete`; `health-off-promise.yaml` asserts `body`: the copy PR changes the key and both flows together. | core-i18n; HealthOff dialog; apps/e2e | Seima (key, AZ, JA), Sulaman (switch), Malik (flows, same PR) | **Open.** Blocks external builds and `privacy-delete-health-off` |
| F16 | **NEW in #119: the account "unknown" state has no text.** When `delete-account` was sent and no answer came back (checklist A14), `DeleteAccountScreen` shows `me.deleteAccount.state.unknown` as an **empty view** with only "Try again" and "Not now" (TODO(Seima): `unknownTitle` and body, Halimat's other-screens 3, PR #115). A screen reader announces nothing, and the user isn't told the account may already be deleted. Only reachable while signed in (hosted), not in the phone-only beta. | `DeleteAccountScreen.tsx` (#119, the `unknown` branch) | Seima (keys), Sulaman | **Open.** Blocks a hosted release, not the beta |
| F14 | **No two-phone erase case in the sync integration test.** #119 adds unit cases with a fake server in `privacyDeletionServices.test.ts` (signed in, offline, `health_erased` followed, epoch on push), but `apps/mobile/src/sync/twoDevices.integration.test.ts` is unchanged. Ask: A erases → B syncs → B's health tables empty, B's offline check-in from before the erase is refused, consents still sync; a third "reinstalled" phone gets `erased_at` before its first Health read. | apps/mobile integration test | Sulaman with Gunduz | **Open.** Needed for H-S3, R3, R4 evidence on the local stack (section 9) |
| F12 | **The account wipe doesn't remove the app lock setting or the export folder yet** (`createAppWipePhone`, TODO E15, unchanged in #119), and scheduled notifications are a no-op (no reminders yet). #119's wipe does remove the import floor and erase state with the database. | `privacyDeletionServices.ts` | Sulaman | **Open.** DA5 passes only in part until app lock and Export exist |
| F17 | **NEW in #119, question for Dr. Fatima and Halimat: steps for the day of the deletion are skipped completely.** `createFlooredHealthAdapter` returns no steps for any day up to and including the floor's day, because steps come as one total per day. So steps walked **after** a midday deletion don't count until the next day, but sleep is cut exactly at the floor. This errs on the safe side for R1, but `restartLine` says "…copy steps and sleep … again, from now on". Either accept it (and the privacy policy wording covers it) or add "steps from tomorrow". | `healthImportFloor.ts` `readDailySteps` (#119) | Dr. Fatima (ruling), Halimat (copy if needed) | **Question**, not blocking |
| F8 | **The Health import floor is used on the phone: addressed in #119.** New `apps/mobile/src/healthImportFloor.ts` wraps the Health adapter: every steps, sleep and data-source read goes through `AppSync.healthImportFloor()` → `readHealthImportFloor`. Signed in, nothing is read until the server's erase time is known (fails closed), and the server is asked once per app start. Unit cases: "after a delete, 30 days of Health samples import only what came after the deletion", "a new phone or reinstall … no past day comes back (R3, R4)", "offline … nothing is read". The device check (DH21-DH24, real Health samples) is still mine. | `healthImportFloor.ts`, `onboardingServices.ts`, `appSync.ts` (#119) | Sulaman | **Addressed in #119** (see F17); device proof open |
| F10 | **Home and the stores reload after a health delete: addressed in #119.** The erase fires the listeners of every synced health table and a new `onHealthErased`, which the onboarding store's external-change hook also follows (main focus, reasons, baseline). Unit case: "deletes the phone data, sets the import floor, reloads the screens". No Home-level Jest case (delete → Home building, no number, no restart) as I asked; `privacy-delete-health-on.yaml` is the end-to-end proof. | `appSync.ts`, `onboardingServices.ts` (#119) | Sulaman | **Addressed in #119**; suggestion: the Home-level Jest case |
| F13 | **Sync is epoch-aware: addressed in #119.** `healthEpoch` on every push and pull (the tests now expect `p_health_epoch: 0`), `createHealthEraseAwareSync` around both clients (`HealthErasePendingError` while the server erase is pending), a pending erase syncs even with the health consent off, `runPendingVacuum` on start. | `appSync.ts` (#119) | Sulaman | **Addressed in #119**; local-stack proof waits for F14 and Docker |
| F11 | **Closing the Apple sheet goes back quietly: addressed in #119.** `cancelled` → step 1 with no message (flow and screen tests). #119 also adds `unknown` for a request without an answer (A14), see F16. Apple re-authorization itself is a TODO(Gunduz) until Apple sign-in exists. | `deleteAccountFlow.ts`, `privacyDeletionServices.ts` (#119) | Sulaman | **Addressed in #119** |
| F9 | **Fixed in this PR (#121):** `home-consent-off.yaml` now expects the health-data consent (`snap.healthConsent`) behind "Turn it on", closes it with ✕ and checks the score stays off. New check in `homeAndHelpFlows.test.ts`: reads the links the Home route handles itself and fails if any flow still waits for `home.notBuilt.target.<link>` for one of them (it fails on the old flow, passes on the new one). | apps/e2e | Malik | **Fixed** |
| F2 | **Partly closed.** Sulaman's account screen uses my proposed IDs (#112) and adds `.intro`, `.healthAppLine`, `.undoLine`, the confirm `.title` and `.body`, and the `offline`, `failed`, `wipeFailed` states (#119 adds `unknown`). Step 2 buttons are "Delete account" · "Keep account" (W2). Still open: the IDs are not in the design table and the English is Sulaman's draft (Halimat to replace, Dr. Fatima to check). The flow still asserts only "Delete everything?". | other-screens.md Me tab | Halimat (table and copy), Dr. Fatima (check) | **Open.** Release (W, LEGAL) |
| F3 | **Done on both sides once #119 merges:** the server keeps `erased_at` (#113), and the phone reads it before its first Health read (#119, F8). | — | — | **Addressed in #119** |
| F5 | **Still true:** the seed link can't prove decision 53 (seeded sleep comes from check-ins). Unit: `accountData.test.ts` (#113) and #119's "Health import floor" cases; device: DH21, DH22. | — | Malik (device) | Open (device) |
| F7 | **Unblocked, stays with F8 screens:** `area.detail.pointsFromQuit` is in pillar detail 19 on main. `areaFlows.test.ts` requires every proposed area ID to be used by a flow, so I add the ID and tighten `area-smoke-free.yaml` to "Quit plan · day 1" together, in the F8 flow PR. | apps/e2e | Malik | Open |
| F1 | **Closed** (#110, #112): the design and core-i18n say "from now on"; #121 drops `designTextAwaitingMerge` and checks the design no longer has the "from today on" restart line. AZ and JA are Sulaman's drafts for Seima. | — | Seima (AZ, JA review) | Closed |
| F4 | **Closed:** decisions 52-55 are in the decisions log on main. | — | — | Closed |

## 2. Scope and approach

**In scope:** Me → Privacy and data → "Delete my health information" (both health states), "Delete my account" (phone-only beta), the health-off dialog's `bodyWithDelete`, every "Turn it on" link, app lock (60 s, cold start, cover, allowlist), quit day 1 on Smoke-free.
**Server side (#113):** the server erase, the epoch and `delete-account` are Gunduz's pgTAP and Deno tests; this plan now also lists what QA re-runs and adds on the local Supabase stack (section 9). **Out of scope here:** Export my data (its own flow later; only the export line on step 1 is checked, and it is not in the app yet).

| Level | Tool | What it proves | Who | On main |
|---|---|---|---|---|
| Unit | Vitest (`platform-storage` `healthErase.test.ts`, `platform-sync` `accountData.test.ts`, later `platform-app-lock`, `platform-health`) | Table classes against sqlite_master, the erase transaction, import floor, epoch rules, account order | Gunduz (done, #113); Health floor and app lock to come | Yes, no Docker |
| Component | Jest + RNTL (`deleteScreens.test.tsx`, `deleteFlows.test.ts`, `privacyDeletionServices.test.ts`) | Two-step flows, cancel stores nothing, working, done, failed, offline, wipeFailed; the IDs the flows select | Sulaman (done, #112) | Yes |
| Database | pgTAP `14_health_erase_and_account_deletion.test.sql` (43 checks) and the rollback check | Hard delete, buddies, epoch, PT409, import floor, account deletion log | Gunduz (done) | Needs Docker |
| Edge function | Deno `delete-account/handler.test.ts` (fakes) | Order of steps, 503 when data deletion fails, retries, Apple secret | Gunduz (done) | Needs Deno only |
| Integration | Jest `test:sync-integration` on the local stack | Two phones and an erase (F14: not written yet) | Sulaman with Gunduz | Needs Docker |
| End-to-end | Maestro `apps/e2e/flows/privacy-*.yaml` (tags `privacy`, `seed`, `pending`) | The two delete paths on a device, Home afterwards, Turn it on | Malik | Device |
| Flow checks | Vitest `apps/e2e/src/privacyFlows.test.ts` (in `pnpm test`) | IDs exist in the app (except the named `exportLine`), are in the design, copy equals the design, the two-step rule | Malik (done; app check added in this PR) | Yes |
| Manual | Device, quiet window (decision 50) | Health re-import, app switcher cover, Face ID and fingerprint, 200% AZ and JA | Malik | Device |

**Entry criteria for removing `pending`** (per flow; steps in section 8): the flow's IDs exist in the app (`privacyFlows.test.ts` green); what it needs is on main (wiring, Export, `bodyWithDelete`); `pnpm test` green; the flow passed once on a device, recorded in a dated run file.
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
| DH8 | Database check after DH4 (debug build, `sqlite3` on the pulled file or a debug screen) | Every `health` table empty for the user, tombstones too; outbox has no health entries; `consents` row count unchanged; `profile` birth year, sex, height, typical day unchanged; `onboarding_state.answers` `mainFocus` null, `reasons` empty | H1, H2, H4, K2, K3 | U (Gunduz, `healthErase.test.ts`, #113), H |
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
| DH18 | Home → "Turn it on" | The health-data consent screen (`snap.healthConsent`, the modal Me uses, with ✕), never a toggle or stub. On main since #112 (decision 55): testable by hand now, with health off and no delete | T1, T2 | M, H (now) |
| DH19 | Agree | Home building from nothing (not the old number); AI reading still Off in Me | T3, T5, T6 | M (Home), H (AI row) |
| TO1 | Health off, Home "Turn it on" → Back, and → "Not now" | Health still off; nothing stored on Back; "Not now" stores `granted = false`; no Health permission prompt | T2 | H, R |
| TO2 | Every "Turn it on" entry: Home card, area detail S1, How your score works row 1, Me row | All open the same consent screen and return to where they came from | T1 | M (`area-health-off`, `privacy-delete-health-off`), H |
| TO3 | Health off, data kept (no delete), Turn it on → agree | The same number as before (decision 51) | T6 | M `area-health-off`, Jest (`healthOffPromise.test.tsx`) |
| TO4 | Version floor moved (consent version scheme), Turn it on | The current consent text, not the one the user saw before | T7 | R |
| TO5 | Azerbaijan market, Turn it on | Checkbox form: Agree disabled until ticked | T3 | H (AZ) |

### 4.4 No re-import after a delete (decision 53)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DH20 | Unit: erase at 12:00, then a Health read | Reads only samples from 12:00 on; a 09:00 sample today is not imported | R1 | U: #119's "Health import floor" cases in `apps/mobile/src/privacyDeletionServices.test.ts` (the floor wraps the adapter in the app, not in `platform-health`); the floor itself in `healthErase.test.ts`, `accountData.test.ts` |
| DH21 | D2 on a device, health on. Note the morning's steps. Delete at midday. Open Home and the check-in; wait 5 minutes; restart | No sleep or steps from before the deletion, **including this morning**; Home building | R1, R5 | H |
| DH22 | After DH21: walk (or add a new Health sample after the deletion time); open the app | The new sample comes in; the score starts building from it | R5 | H |
| DH23 | After DH21: turn health off and on again (agree), and revoke and re-grant the Health permission | Still nothing from before the deletion | R2 | H |
| DH24 | Health off at the time of the delete; turn on the next day | Only data from after the deletion moment | R1, R2, R5 | H |
| DH25 | Phone-only beta: uninstall, reinstall, onboard with Health | A fresh start (30 days read back is acceptable here, checklist R4 note); record it | R4 | H |

### 4.5 Edge cases from the F15 plan section 7

| ID | Plan | Steps | Expected | Checklist | Level |
|---|---|---|---|---|---|
| DH26 | E3 | Force-quit during "Deleting…" (slow it with a debug delay) | All data still there, or all gone with `vacuumPending` run on the next start; never half | B2, H6 | H, U |
| DH27 | — | Force a failure (debug flag). **On main today no flag is needed:** the stub always fails, so any Delete shows this state | "Your health information wasn't deleted", "nothing was changed" true; Try again runs at once without step 2; no red, no "error" | B2, W9 | R (done, #112), H (now, until the wiring) |
| DH28 | E5 | Check-in sheet open in the background (tab switch), then delete | Sheet closed, unsaved answers dropped, Home reset | H7 | H |
| DH29 | E6 | Unsynced consent rows at delete time | Consent outbox entries kept | K3 | U (`healthErase.test.ts`) |
| DH30 | E16 | Phone-only beta | No pending flag; nothing tries to reach a server | B1 | U (`accountData.test.ts`, "without an account"); H after the wiring |
| DH31 | B5 | iOS: the database file is excluded from iCloud backup; Android: `allowBackup` off | Confirmed on the build | B5 | H |
| DH32 | E2 | Offline, signed in (hosted only) | Phone erase at once, `healthErasePending`, no sync pass until the server erase | H-S5 | U (`accountData.test.ts`, done); local stack after F13 (section 9) |
| DH33 | — | App lock on, open the row | Device authentication first, then step 1 | B3 | H |

### 4.6 Delete my account (phone-only beta)

| ID | Steps | Expected | Checklist | Level |
|---|---|---|---|---|
| DA1 | D1. Me → Privacy and data → Delete my account | Last row; step 1 "Delete everything?", what goes, "This can't be undone.", the subscription notice with a link to the store's subscription settings | W1, W3, W7 | M `privacy-delete-account` |
| DA2 | Cancel; back arrow; Continue → step 2 → Keep | Nothing changes; Home keeps its number | W1, A7 | M |
| DA3 | Continue → confirm | Onboarding screen 1 (Welcome); no tab bar | A5 | M |
| DA4 | Restart keeping the app's data | Still Welcome | A5 | M |
| DA5 | After DA3: app lock setting, export folder, scheduled notifications, Need help country | All gone (secure storage key `tothe100.app-lock.v1` absent; no pending notifications). In part only until F12 | A5 | U, H |
| DA6 | Force-quit during the wipe | The wipe marker finishes it on the next start: Welcome | A5 | H |
| DA7 | Step 2 button | Says what it does ("Delete account"; on main since #112), never "OK", "Yes", "Continue" | W2 | R (done), H |
| DA8 | Tap the store link (by hand only) | The store's subscription settings open; nothing deleted | W7 | H |
| DA9 | App lock on | Device authentication first | A12 | H |
| DA10 | Hosted, later: offline; server failure; RevenueCat or Apple failing (E7-E9) | Offline refused, nothing changes; server failure deletes nothing on the phone; third-party failure still success, retry job | A1, A2, A7 | Deno (done, fakes); local stack (section 9); H later |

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

`apps/e2e/src/privacyFlows.test.ts` (runs in `pnpm test`): the privacy flows stay `pending`; they use only the IDs in `privacyTestIds.ts`; **every ID they select (subflows included) exists in `apps/mobile/src`, except the ones named in `privacyIdsAwaitingApp`** (today only `me.deleteHealth.exportLine`), and each named one must still be missing from the app (so its entry goes when Export lands); every proposed ID is used, valid, unique, and the delete-health ones are in Halimat's design table; Delete is tapped only right after step 1's Continue, in every flow; the cancel flow never taps Delete; the account flow cancels at both steps before it deletes and never taps the store link; the asserted copy equals the design and avoids "lost", "wiped", "erased forever", "error"; no flow expects "from today on", and the design no longer has that restart line.

**IDs from the design** (other-screens test ID table), all set by Sulaman's screen except `.exportLine`: `me.privacy.deleteHealth`, `me.deleteHealth` and its parts, `me.deleteHealthConfirm` and its parts, `me.deleteHealth.state.done`, `me.deleteHealth.done.*`. **Proposed by me and used by Sulaman** (#111, #112; not in the design table yet, F2): `me.privacy.deleteAccount`, `me.deleteAccount` with `.back`, `.title`, `.storeNotice`, `.storeLink`, `.continue`, `.cancel`, and `me.deleteAccountConfirm` with `.confirm`, `.keep`. Sulaman's further IDs (not used by a flow yet) are listed in [e2e 3](e2e.md#f15-test-ids-malik-1-dec-2026-on-main-since-112). **From the app:** Home's "Turn it on" is the score card button `home.score.state.off`; the consent screen is `snap.healthConsent`. Halimat's `lock.*` IDs stay registered for the app lock work.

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

## 7. A5: fixed in #112; the device re-run

**A5** (found from the code on 1 Dec, [F8 test plan Q4](f8-test-plan.md#1-findings-before-the-build-please-read-first)): with health off, Home's Today showed the Sleep and Steps rows. **Fixed in #112:** `useHomeView` gives Today no Sleep or Steps row without the health consent (`canCalculateScore(healthConsent)`), and `TodayCard` leaves them out. Sulaman turned my `it.failing` case into a plain `it` in the same change, and the flow headers no longer say they fail on A5. Nothing in the docs or flows expects A5 to fail any more.

| # | Run | Result |
|---|---|---|
| 1 | `pnpm --filter @tothe100/mobile test -- healthOffPromise` | **Done (this PR, 1 Dec): passes**, with the F15 screen suites (4 suites, 40 tests) |
| 2 | `pnpm test` at the root | e2e, platform-sync, platform-storage and the Deno functions pass on this branch; the database part waits for Docker |
| 3 | `r --flow health-off-promise` (Android, `--dev-server`) | Next quiet window: passes completely, including "Today keeps the check-in row, hides Sleep and Steps" |
| 4 | `r --flow home-consent-off` | Next quiet window: passes completely (Sleep and Steps checks; "Turn it on" → consent, F9 fixed in #121) |
| 5 | `r --include-pending --flow area-health-off` (once F8 screens are in) | Home part passes (no Sleep or Steps rows) |
| 6 | Dr. Fatima's health-off check 2 ([quiet-window plan 3.4](device-run-plan-quiet-window.md)) | Home → Today: check-in row and Snap or say only |
| 7 | iOS, if the window allows: `health-off-promise` | Same as 3 |
| 8 | The fix must not hide the rows with health **on**: `r --flow home-building`, `r --flow home-check-in-done` | Unchanged (Sleep and Steps rows still there with health on) |

Record the device verdict in the dated `e2e-run-<date>.md`; the quiet-window plan already expects A5 closed.

## 8. From pending to running when Sulaman's wiring PR lands

**Review of #119 (Malik, 1 Dec, from the diff against main; the review is posted on #119):**

| Item | #119 |
|---|---|
| 1 Real delete behind the screen | **Met.** `createAppDeleteHealthData` / `createAppDeleteAccountOnServer` over platform-sync's `createPrivacyDeletionServices`; `server: null` without an account; rejects only when nothing was deleted |
| 2 Home and Today reset (F10) | **Met in the code**, unit case on the listeners; no Home-level Jest case (suggestion) |
| 3 Import floor (F8) | **Met**, with F17 (the deletion day's steps are skipped whole) as a question for Dr. Fatima |
| 4 Vacuum on start, epoch-aware sync (F13) | **Met** |
| 5 The stub test replaced, not dropped | **Met.** `privacyDeletionServices.test.ts` has real cases (phone-only, signed in, offline, followed erase, failed erase, import floor, account) |
| 6 Same IDs | **Met.** No ID removed or renamed; #119 adds `me.deleteAccount.state.unknown`, `.unknown.retry`, `.unknown.notNow` (no flow uses them; F16: the state has no text yet) |

What the wiring PR has to do (my review checklist for it, blocking items first):

1. **Real delete behind the screen.** `appDeleteHealthData` calls platform-sync's `deleteHealthData` (or `createPrivacyDeletionServices`) with platform-storage's `createHealthEraseStore(db)` and `server: null` when not signed in; `appDeleteAccountOnServer` calls `deleteAccountOnServer`. It resolves only when the phone erase is committed (the done state promises the data is gone).
2. **Home and Today reset after the delete (F10)**, with a Jest case: delete → Home building, no number, no Sleep hours, no restart.
3. **The import floor is used (F8)**, or the PR says plainly it is not, with Kataoka's OK to ship the beta without it. Without it DH21 fails.
4. **`runPendingVacuum` on app start** and, signed in, the epoch-aware sync (F13): `healthEpoch` on the transport, `createHealthEraseAwareSync` around the client.
5. **`privacyDeletionServices.test.ts` changes, it doesn't disappear:** the "rejects, so the screen says nothing was changed" case is replaced by cases for the real behaviour (resolves after the erase; rejects and changes nothing when the erase throws; no server call without an account).
6. Same IDs. If an ID is renamed, `privacyFlows.test.ts` fails in `pnpm --filter @tothe100/e2e test` on the PR: rename in `privacyTestIds.ts` and the flows in the same PR (Sulaman or me).

Then, in this order (each step only after the one before is green):

| # | Step | Command or edit | Expected |
|---|---|---|---|
| 1 | ID and copy checks on the PR branch | `pnpm --filter @tothe100/e2e test` | Green. A red "selects only IDs the app sets" names the missing ID |
| 2 | Unit and component tests | `pnpm --filter @tothe100/mobile test`, then `pnpm test` at the root | Green |
| 3 | Build | Quiet-window plan section 2 (development build, `EXPO_PUBLIC_E2E_SEED=1`, **no** `EXPO_PUBLIC_SUPABASE_URL`: phone-only, `server: null`) | Debug APK, Metro with the seed flag |
| 4 | Flows that don't need the wiring first | `r --include-pending --flow privacy-delete-health-cancel`, `r --include-pending --flow privacy-delete-account` | Both PASS (they can pass on main today: cancel never deletes; the account wipe without an account is already real) |
| 5 | Delete with health on | `r --include-pending --flow privacy-delete-health-on` | PASS up to the `me.deleteHealth.exportLine` step, which fails until Export adds the line. Record "PASS except exportLine (waits for Export)". Don't remove the step to make it pass |
| 6 | Delete with health off | `r --include-pending --flow privacy-delete-health-off` | Fails at the dialog body until `bodyWithDelete` lands (F6). With it: PASS, including "Turn it on" → consent → building, not the old number |
| 7 | Manual on the same build | DH12, DH13 (tap outside), DH26-DH28, DH31, DA5 (in part, F12), DA6, DA8, TO1, TO5; screenshots EN, AZ, JA at default and 200% | As in section 4 |
| 8 | Remove `pending`, per flow | In the flow file, delete the `- pending` line under `tags:`. In `privacyFlows.test.ts`, replace the "is pending until F15 lands" case with an explicit list of the flows still pending, so the test still fails if a flow loses `pending` by mistake | Only for flows that passed in 4-6 on a device. `-cancel` and `-account` can go first |
| 9 | When Export lands | Remove `me.deleteHealth.exportLine` from `privacyIdsAwaitingApp` (the test fails until you do); run step 5 again | `privacy-delete-health-on` PASS completely; remove its `pending` |
| 10 | When `bodyWithDelete` lands | The copy PR updates `health-off-promise.yaml` (its body assertion) in the same change; run step 6 and `health-off-promise` | Both PASS; remove `pending` from `-off` |
| 11 | Record | Dated `docs/qa/e2e-run-<date>.md`; e2e.md section 1 tables; this section | — |

## 9. What runs where: local Supabase (once Docker is back) vs device only

Docker is down this round, so nothing here ran against the database yet. What ran on this branch without Docker: platform-sync (157), platform-storage (156), the mobile F15 and A5 suites (40), the Deno edge functions (40, including the 10 `delete-account` cases) and the e2e checks.

**Setup for the local stack** (from `apps/backend`, Gunduz's README): `supabase start && supabase db reset`. Keys come from `supabase status`; never written to a file.

| What | How | Proves | Cases / checklist | Status |
|---|---|---|---|---|
| Database rules | `pnpm --filter @tothe100/backend test` (pgTAP file 14, 43 checks, plus the rollback check) | Hard delete of every `erase_with_health` table and `profile.wheelchair` null; buddy sees nothing in the same transaction; epoch raised, PT409 on a stale push or pull; consents and `user_settings` unaffected; anonymous callers refused; `health_import_since`; `account_deletion_*` log | H-S1, H-S2, K5, R3 (server half), A1, A4 | Written (#113); re-run by me once Docker is back |
| Edge function on the real stack | `supabase functions serve delete-account`, then call it with a signed-in local user's JWT | With body `{}`: 200 `deleted` with `pending: ["revenuecat"]` (`revenuecat_not_configured`, no secrets locally; no Apple step without a code); the user's rows gone in every registry table; `auth.users` row gone; `private.account_deletions` row with times only; a repeat call is idempotent; no JWT answers 401 | A1, A2 (pending path), A4, A7 | To do (QA, by hand, SQL counts before and after) |
| Two phones and an erase | `pnpm --filter @tothe100/mobile test:sync-integration` once F14's case exists | A erases; B gets `health_erased`, erases itself, syncs again; B's offline check-in from before is refused; consents still sync; a third phone gets `erased_at` before any Health read | H-S3, H-S5, R3, R4, E4 | App side ready with #119 (F13); blocked on F14 (case not written) and Docker |
| Offline erase while signed in | Same harness: erase with the network cut, then restore | Phone erase at once; `healthErasePending` blocks every pass until `erase_my_health_data` succeeds | DH32, H-S5 | Unit-tested (#113, and #119's offline case); integration with F14 |
| Retry job | `delete-account` with `{"retryPending": true}` and the service role key | RevenueCat and auth retried; Apple not retried; purge after 30 days (`test-purge-job.sh` pattern) | A2, A4 | To do (Gunduz; hourly schedule needs a hosted project) |
| Backup restore replay | README runbook | Erasures replayed before restored data is used | H-S4, A3 | Not rehearsed (Gunduz; README says so) |

**Device only** (no server can prove these): the screens and their order (DH1-DH7, DH10-DH19, DA1-DA9), Home after the delete (F10), the Health import floor against real Health samples (DH21-DH25, needs F8), force-quit during "Deleting…" and during the wipe (DH26, DA6), the check-in sheet open in the background (DH28), backup flags on the build (DH31), the store link (DA8), app lock (4.7, not built), quit day 1 (4.8, waits for F8 screens), 200% text in AZ and JA, screen readers.

**Not testable until a hosted project** (decision 30): Apple token revoke with a real code, RevenueCat deletion, the hourly retry schedule, processors (H-S6).
