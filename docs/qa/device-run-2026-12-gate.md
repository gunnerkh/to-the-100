# Device run script: the build gate evening (December 2026)

| | |
|---|---|
| Owner | Malik (QA), written 2 Dec 2026 for the first quiet evening after Docker is back |
| Goal | Decide the build gate: may testers outside the team get the first internal build? Pass only when every blocking row of [F15 test plan 10](f15-test-plan.md#10-build-gate-checklist-g1-f6-f16-what-i-check-after-sulamans-last-pr) passes, and Dr. Fatima's condition on the decision 58 wording (three night-time deletes, section 5) holds |
| Build under test | `main` at the evening's commit (at least 3c928a6: #131 the gate screens and `account-delete-fake`, #125 F14, #130 the receipt). Android development build, `EXPO_PUBLIC_E2E_SEED=1`, phone only (**no** `EXPO_PUBLIC_SUPABASE_URL`). iOS only if time and disk allow |
| Based on | [Quiet-window plan](device-run-plan-quiet-window.md) sections 1, 2 and 6 (founder preparation, build, clean-up); [e2e.md 7, quiet-machine checklist](e2e.md#before-a-device-run-quiet-machine-checklist) |
| Not in this gate | Export my data (decision 56), app lock (its [own plan](app-lock-test-plan.md); section 8 below only if it merged), the hosted-only rows (DA10, DA22), Apple sign-in |

**Length:** about 30 minutes of founder preparation, then about 3 hours 30 minutes: build 20 min, checks without a device 15 min, privacy flows 45 min, manual checks 30 min, night-time deletes 1 h 30 min, rest of the suite 45 min (can be cut if the window ends). Ordered so the gate's blocking rows are done first.

**Rules for the evening.** I don't remove a check, a step or a `pending` tag to make something pass. A failure gets its flow step, screenshot and the App, Flow or Env class in the record (section 10). If a flow fails half-way, I reinstall the app before the next flow (`adb uninstall com.tothe100.app`, then step 2.4).

## 1. Founder, before the evening (about 30 minutes)

As in [quiet-window plan 1](device-run-plan-quiet-window.md#1-what-the-founder-does-first-about-30-minutes): pick the window and tell the team (no other builds, tests or Metro); Docker restarted and its disk reclaimed (Gunduz ran the full local stack on 2 Dec in #135 and stopped it, so Docker answers); **quit Docker Desktop for the device part** unless you want section 7; more than 20 GB free (`df -h /System/Volumes/Data`); heavy apps closed; `memory_pressure | tail -1` 30% free or more; only the Pixel 7 emulator. Then tell me "go".

## 2. Build and setup (about 20 minutes)

From a fresh worktree of `main`, in `apps/mobile`, exactly [quiet-window plan 2](device-run-plan-quiet-window.md#2-build-and-setup-about-20-minutes) steps 1-7 (prebuild, `assembleDebug`, emulator with `-no-snapshot-load`, clean install, Metro with `EXPO_PUBLIC_E2E_SEED=1` and `adb reverse`, the `r()` shortcut, `r --flow smoke-launch`). Write down `git rev-parse --short HEAD` for the record.

Also, once: the emulator's **Health Connect Toolbox** (test data D2 in the F15 plan) is installed and opens, and the emulator has a fixed time zone you note (Settings → System → Date & time; e.g. Asia/Baku).

## 3. Gate checks that need no device (about 15 minutes)

From the repo root. Paste the last lines of each into the record.

| # | Command or check | Pass when | Gate row |
|---|---|---|---|
| 3.1 | `pnpm test`, `pnpm lint`, `pnpm typecheck` | Green, locally and in the four jobs on GitHub | E.1 |
| 3.2 | `pnpm --filter @tothe100/mobile test` | Green; includes `deleteFlows.test.ts` (unknown never becomes offline or failed) and `deleteScreens.test.tsx` | G1.1, F16.2 |
| 3.3 | `grep -rn "healthOff.body'" apps/mobile/src` and `grep -rn "bodyWithDelete" apps/mobile/src/components/PrivacySection` | No use of the old `body` key; the dialog renders `bodyWithDelete`; no TODO(Seima) left there | G1.2 |
| 3.4 | `grep -n "bodyWithDelete\|unknownTitle\|unknownBody\|doneTitle" packages/core-i18n/src/consts/{en,az,ja}.ts` | All present in all three; Seima's review recorded in #131 | G1.3, F16.1 |
| 3.5 | `pnpm --filter @tothe100/e2e test` | Green; `privacyIdsAwaitingApp` empty if #147 (export link) is in the evening's commit, otherwise it holds only `me.deleteHealth.exportLine`; the phase, text and debug-link waiting lists are empty | G1.4, F16.1, D.1 |
| 3.6 | Dr. Fatima's written sign-off on the wired deletes, `bodyWithDelete` AZ/JA and the decision 58 wording | Linked in the record (the PR comments of #126 and #131) | E.6 |

## 4. The privacy flows on the device (about 45 minutes)

All seven are `pending` and `seed`, so each needs `--include-pending` and the development server (the `r()` shortcut has it). Run one at a time, in this order:

| # | Command | Expected | Gate row |
|---|---|---|---|
| 4.1 | `r --include-pending --flow privacy-delete-health-cancel` | PASS: Cancel, back arrow, "Keep it" change nothing; Home keeps its number | G1.6 |
| 4.2 | `r --include-pending --flow privacy-health-off-dialog` | PASS: the dialog says `bodyWithDelete` (never the interim body), Keep on, the delete row is there, turning off deleted nothing | G1.5 |
| 4.3 | `r --flow health-off-promise` | PASS (not pending; asserts `bodyWithDelete` since #131) | G1.5 |
| 4.4 | `r --include-pending --flow privacy-delete-health-off` | PASS, including "Turn it on" → consent → building, not the old number | G1.5 |
| 4.5 | `r --include-pending --flow privacy-delete-health-on` | With #147 in the evening's commit: **PASS**, including `me.deleteHealth.exportLine` (asserted, not tapped). Without #147: **"PASS except exportLine"**, every step up to that one; record it in those words. Never remove the step. The `restartLine` assertion is the decision 58 wording (G1.7) | G1.6, G1.7 |
| 4.6 | `r --include-pending --flow privacy-delete-account` | PASS: two steps, cancel at both, then done → Done → Welcome; a restart stays on Welcome | G1.6, D.2 |
| 4.7 | `r --include-pending --flow privacy-delete-account-done` | PASS: part 1 no plan line; part 2 (`account-delete-fake?scenario=noAccount&storePlan=active`) plan line and store link, never tapped | D.2 |
| 4.8 | `r --include-pending --flow privacy-delete-account-unknown` | PASS: `noAnswer` → unknown, Try again → unknown again (never offline or failed), Not now keeps the number; `noAnswerThenDeleted` → unknown → Try again → done → Welcome | F16.3 |

**The `account-delete-fake` link (F20, #131)** is what makes 4.7 and 4.8 possible on a phone-only build. It lasts until the app restarts, so it is opened after the seed and before the delete, never before a restart. By hand: `adb shell am start -W -a android.intent.action.VIEW -d "tothe100://debug/account-delete-fake?scenario=noAnswer" com.tothe100.app` (scenarios: `noAnswerThenDeleted`, `noAnswer`, `deleted`, `noAccount`; add `&storePlan=active` for the plan line). It goes to Home; then Me → Delete my account.

## 5. Three night-time deletes (Dr. Fatima's condition on decision 58; about 1 h 30 min)

**Why:** after "Delete my health information" the app drops **every step total for the delete's calendar date and earlier** (`createFlooredHealthAdapter`, `toLocalDateKey`, midnight), and steps come back from the next calendar day. Between 00:00 and 03:59 the app's own "today" (the check-in day, which turns at 04:00) is still the day before. Dr. Fatima approved "steps from the next full day, starting at midnight" on the condition that a delete at **23:30, 00:30 and 03:30** imports **no step total for the delete date or earlier**, and the delete date counts as **missing, never 0** ([F15 checklist 9.5 item 2](../compliance/f15-consent-checklist.md)).

**How the time is set:** the emulator's own clock, so nobody stays up. The Pixel 7 image is a Google Play image (no `adb root`), so set it by hand: `adb shell am start -a android.settings.DATE_SETTINGS` → "Set time automatically" **off** → set the date and time. Keep the time zone fixed for the whole section and write it down. Afterwards, section 5.5 puts it back.

**Dates:** each run uses its own day D, so Health Connect records from one run can't touch another. Suggested: run A, D = 10 Dec (delete at 23:30); run B, D = 13 Dec (00:30); run C, D = 16 Dec (03:30): three days apart, so no run's D+1 or D+2 holds records of the next run (each run checks up to D+2). The steps goal on Home depends on the age given in onboarding (`stepGoalFor`); only the step count matters here.

### 5.1 Setup for each run (about 8 minutes)

1. Set the clock to **D-1 12:00**. `adb shell pm clear com.tothe100.app`, then `r --flow onboarding-happy-path` (health consent given, Health Connect allowed). Ends on Home.
2. In Health Connect Toolbox, insert Steps records (start-end, count), all for this run's dates.
   - **D-1** 12:00-12:30: **4,321**
   - **D** 00:05-00:15: **111** (before the delete in all three runs)
   - run A only, **D** 12:00-12:30: **6,543**
3. Set the clock to **10 minutes before the delete** (A: D 23:20; B: D 00:20; C: D 03:20). Force-stop and open the app.

### 5.2 Before the delete: the control (C1)

| Check | Run A (23:20 on D) | Runs B and C (00:20 or 03:20 on D: the check-in day is still D-1) |
|---|---|---|
| Home → Today → Steps row | A number: **6,654** of the goal (111 + 6,543) | A number: **4,321** of the goal (D-1) |
| `tothe100://debug/health` (development only; reads steps and sleep from Health Connect directly, **without** the app's floor; only the list of apps uses it) | D-1 4,321; D 6,654 | D-1 4,321; D 111 |

If C1 shows no number, Health Connect isn't feeding the app: stop and record Env, the rest of the run would prove nothing.

### 5.3 The delete and the checks (C2-C6)

At the delete time (A 23:30, B 00:30, C 03:30; set the clock if the setup took longer): Me → Privacy and data → Delete my health information → Continue → Delete → done → Done. **Note the exact time.** Screenshot each check.

| # | When and what | Pass | Fail if |
|---|---|---|---|
| C2 | At once: Home | Building state, no number; Today's Steps row reads "Not in yet" or "No step data" | Any step number, **"0 / <goal>"** or any 0 for steps |
| C3 | Insert **D**, (delete + 5 min) to (delete + 10 min): **222** steps. Force-stop, open, wait 1 minute, open the check-in and close it | Same as C2. `debug/health` shows the 222 (it is in Health Connect; the app ignores it) | The Steps row shows 222, 333, 111 or any number |
| C4 | Runs B and C only: clock to **D 04:10** (the check-in day becomes D). Force-stop, open | Today's Steps row still no number: D itself is dropped | Any number, or 0 |
| C5 | Clock to **D+1 00:01**; insert **D+1** 00:05-00:15: **333**; clock to **D+1 04:10**; force-stop, open | Today's Steps row: **333** of the goal (the next calendar day comes back from midnight) | Not 333 (for example 555 = 222 + 333, or 444 = 111 + 333), or no number at all |
| C6 | The average leaves today out (`activityFromDailySteps`, `lastDayIsToday`), so first at D+1 04:10 and then with the clock at **D+2 04:10** (no new records): Area Activity (Home → Your areas or Areas to add → Activity) | At D+1: no step average (D+1 is today, D and earlier are missing): "—" or "Not added yet". At D+2: **"333 steps a day on average"** (one complete day with data), or still "—" while the score builds | Any average below 333 (for example 166 = 333 over 2 days, D counted as 0), a "0 steps" average, or an average at D+1 |

**Run A, also:** C3's 222 at 23:35-23:40 is after the delete but on D, so it must never show; C5 at D+1 04:10 is the first time steps come back.

### 5.4 Record per run

| Run | D | Time zone | Delete at (exact) | C1 | C2 | C3 | C4 | C5 | C6 | Screenshots |
|---|---|---|---|---|---|---|---|---|---|---|
| A | | | 23:30 | | | | n/a | | | `apps/e2e/output/night-delete-A/` |
| B | | | 00:30 | | | | | | | `…/night-delete-B/` |
| C | | | 03:30 | | | | | | | `…/night-delete-C/` |

Each cell: Pass, or Fail with what was shown. **The section passes only if all three runs pass every row.** A failure is an App bug for Sulaman (the floor in `healthImportFloor.ts`, or the Today row or the area average counting a null day as 0) and blocks the gate; Dr. Fatima is told, because her sign-off of the `restartLine` wording rests on it.

### 5.5 After the night runs

`adb shell am start -a android.settings.DATE_SETTINGS` → "Set time automatically" **on**; check the status bar shows the real time. `adb shell pm clear com.tothe100.app`. Leave the Health Connect test records (they are dated in the future of today's real date and harmless; or delete them in the Toolbox).

## 6. Manual checks on the same build (about 30 minutes)

| # | Check | Expected | Gate row |
|---|---|---|---|
| 6.1 | DA13: TalkBack on (`adb shell settings put secure enabled_accessibility_services com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService`), the unknown state twice (fake `noAnswer`) | The title is focused and announced on show, and again after the second unknown | F16.4 |
| 6.2 | DA20 (store link opens the Play Store's subscriptions page; nothing deleted), DA21 (Back on done = Done → Welcome), DA6 (force-stop during the wipe → next start finishes it, Welcome, `deletedNotice` once) | As in [F15 plan 4.6](f15-test-plan.md#46-delete-my-account-phone-only-beta) | D.3 |
| 6.3 | DH12, DH13 (tap outside the dialog), DH26-DH28, DH31 (`allowBackup` off in the merged manifest) | As in [F15 plan 4.2-4.5](f15-test-plan.md#42-leaving-at-each-step) | G1.6 |
| 6.4 | HO6 and the account screens at 200%, AZ and JA, 360 x 800 (`adb shell wm size 1080x2400`, `wm density 480`, `adb shell settings put system font_scale 2.0`, app language with `adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ`); reset afterwards | Nothing cut off; `{healthApp}` without an AZ suffix | G1.5 |
| 6.5 | E.4: no reminder notifications exist yet; the lock screen shows nothing health-related | Confirmed | E.4 |

## 7. Optional, if Docker is running and time allows: the local server parts

Gunduz ran the whole local stack on 2 Dec (#135: `supabase test db`, 508 tests pass) and stopped it. These are the QA re-runs from [F15 plan 9](f15-test-plan.md#9-what-runs-where-local-supabase-once-docker-is-back-vs-device-only); they need Docker but no phone, so they can also run on another evening. **Stop every container I start** (`supabase stop`), and never prune volumes.

| # | Command (from `apps/backend` unless said) | Pass when |
|---|---|---|
| 7.1 | `supabase start && supabase db reset`, then `pnpm --filter @tothe100/backend test` | pgTAP (including 14 health erase and account deletion, 16 two-phone erase, 17 receipts), the release-config check and the Deno functions all pass |
| 7.2 | `supabase functions serve delete-account` and `account-deletion-status`; call `delete-account` with a signed-in local user's JWT and body `{}` | 200 `deleted`, `pending: ["revenuecat"]`; the user's rows gone in every registry table (SQL counts before and after); a repeat call is idempotent; no JWT → 401; `account-deletion-status` with the receipt hash says yes |
| 7.3 | From the root: `pnpm --filter @tothe100/mobile test:sync-integration` | The two-phone and erase cases pass (F14, H-S3, R3, R4) |
| 7.4 | Offline erase while signed in (the same harness with the network cut, then back) | Phone erase at once; no sync pass until the server erase succeeds (DH32, H-S5) |
| 7.5 | `supabase stop`; `docker ps` | No container left running |

These rows are recorded but don't block the phone-only gate (F15 plan 10, "Not part of this gate").

## 8. Optional: app lock, only if Sulaman's app lock PR merged before the evening

`r --include-pending --flow lock-` (eight flows, about 25 minutes with the two waits in `lock-background`), then the manual rows of [app-lock test plan 6](app-lock-test-plan.md#6-from-pending-to-running-after-sulamans-app-lock-pr) step 4. Not part of this gate.

## 9. The rest of the build (about 45 minutes; cut first if the window ends)

| # | Command | Pass when | Gate row |
|---|---|---|---|
| 9.1 | `r --flow needhelp-` (all four plus large text) | PASS. The crisis flow is never skipped for a gate | E.3 |
| 9.2 | `r` (every non-pending flow) | No new failure against [the 1 Dec record](e2e-run-2026-12-01.md) and the quiet-window run, if it happened | E.2 |

## 10. Recording the gate result

**The record:** `docs/qa/e2e-run-<date>.md` (the evening's date), in the usual format: commit, build, devices, time zone, then:

1. **Per-flow table** (section 4 and 9): flow, PASS / FAIL / NOT RUN, class (App, Flow, Env), the failing step and screenshot path.
2. **The gate table**, one row per F15 plan 10 row plus section 5:

| Row | Blocking | Result | Evidence |
|---|---|---|---|
| G1.1-G1.7 | Yes | Pass / Fail / Not run | Command output, flow results, screenshots |
| F16.1, F16.2 | Yes | | |
| F16.3, F16.4 | Blocks the first **signed-in** build only | | |
| D.1-D.3 | Yes | | |
| E.1-E.6 | Yes | | |
| N (night deletes, section 5: runs A, B, C) | Yes (Dr. Fatima's condition) | | Section 5.4 table |

3. **The verdict**, one line: "**Gate: PASS** at `<commit>`: the first internal build may go to testers." or "**Gate: FAIL** at `<commit>`: rows `<…>`; owners `<…>`." A "Not run" on a blocking row is a fail for the gate.

**Then, in one follow-up PR of mine (same evening or next morning):**
- **Un-pend** each privacy flow that passed in section 4: delete its `  - pending` line under `tags:`. Expected to leave `pending`: `privacy-delete-health-cancel`, `privacy-health-off-dialog`, `privacy-delete-health-off`, `privacy-delete-account`, `privacy-delete-account-done`, `privacy-delete-account-unknown`. `privacy-delete-health-on` also leaves `pending` if it passed fully (needs #147 in the commit, which kept the tag until one device pass); otherwise it **stays pending**.
- In `apps/e2e/src/privacyFlows.test.ts`, replace the "is pending until F15 lands" case with an explicit list (`['privacy-delete-health-on.yaml']` plus any flow that failed), checked both ways, so a flow can't lose `pending` by mistake and a passing one can't stay pending silently (F15 plan 8, step 8).
- Update [e2e.md section 1](e2e.md#1-what-is-there) (privacy row) and section 7 (the run summary), [F15 plan 10](f15-test-plan.md#10-build-gate-checklist-g1-f6-f16-what-i-check-after-sulamans-last-pr) (results), and tell Kataoka the verdict for `docs/process/status.md`.
- Each failure gets an issue-style entry in the record: steps to reproduce, expected, actual, screenshot, owner.

**Clean-up:** [quiet-window plan 6](device-run-plan-quiet-window.md#6-after-the-run): emulator off, Metro stopped, `apps/mobile/tsconfig.json` and `expo-env.d.ts` restored if Metro changed them, the emulator's clock back on automatic (5.5), `wm size reset`, `wm density reset`, font scale 1.0, TalkBack off.
