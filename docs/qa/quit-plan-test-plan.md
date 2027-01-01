# Quit plan test plan: vapers, the first anniversary and no buddy prompt (decisions 59, 61, 62)

| | |
|---|---|
| Owner | Malik (QA), 2 Dec 2026, round 22. Written before the build: the quit-plan screen comes after app lock and Export (decision 60) |
| Feature | PRD F9; [quit-plan.md](../design/quit-plan.md) (Halimat, 1.0 on main; 1.1 in #143 adds 6.3 and tests 20-22); [pillar detail 11, 14.3, 22b-22d, 25](../design/pillar-detail.md); story [PD6](../product/stories/privacy-and-account.md#pd6-quit-day-1) |
| Rulings | Dr. Fatima's [vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md): section 2 (vaper points), section 3 tests 13-18, section 4 (wording), section 6 (HW sign-off), section 7 (decisions 61 and 62; in #144) and 7.4 (two-phone and guard window; in #144) |
| Decisions | **59:** vapers get the quit plan with the same date flow. **61:** the plan ends quietly at the first anniversary. **62:** no buddy prompt, for good. (61 and 62: founder, 2 Dec 2026; Kataoka logs them in the decisions log) |
| Split | Hirao writes the `core-scoring` unit tests for ruling tests 13-18 and the anniversary maths. This plan is the acceptance side: what the person sees on Home, area detail, the plan screen and the check-in, in EN, AZ and JA |
| Automation | Pending Maestro flows `apps/e2e/flows/quitplan-*.yaml` (tag `quitPlan`, `pending`; `seed` where they open a debug link), checks in `apps/e2e/src/quitPlanFlows.test.ts` and IDs, patterns and the anniversary oracle in `apps/e2e/src/quitPlanTestIds.ts` (all in `pnpm test`) |

## 1. Findings and asks (please read first)

Blocking first.

| # | Finding or ask | Where | Owner | Status |
|---|---|---|---|---|
| QF1 | **Ask: a development-only `seed-quit-plan` link.** Phases after day 1, slips and the anniversary can't be reached from a fresh install. `tothe100://debug/seed-quit-plan?tobacco=vape\|cigarettes\|vapeAndCigarettes\|heatedTobacco&quitDate=YYYY-MM-DD&today=YYYY-MM-DD&slips=…&yes=…` writes the tobacco answer (`heatedTobacco` = vape and heated tobacco), score consent on, an `active` plan, check-in Smoke-free answers on the listed days (days before `today`), moves the dev clock to the check-in day `today` keeping the time of day (`devClock.ts`, as the `reviewDay` seed), recalculates, goes Home. `?today=YYYY-MM-DD` alone moves the clock only and keeps the data, so the anniversary is met the way the app really meets it: on the next read after a restart. Gated like the seed link; a release build never reads it. `quitPlanDebugLinksAwaitingApp` fails when the route file exists and the entry is still listed | `apps/mobile/src/app/debug/` | Sulaman | **Ask.** Without it three of the four flows can't run; their cases fall back to H with the emulator clock |
| QF2 | **The anniversary slip guard: Halimat's 6.3 (#143) and Dr. Fatima's 7.1 row 3 (#144) disagree.** Quit-plan 6.3 says the plan always finishes "exactly as 'Yes, keep my quit date'" (status `finished`, 9 points). Ruling 7.1 row 3: with slips on 3 or more of the 7 check-in days **before** the anniversary, it ends as **"No, not right now"** (plan removed, smoker 0, vaper 3, "Start a quit plan" again). Otherwise someone reporting smoking most days jumps from 0 or 3 to 9 overnight. **My tests follow the ruling** (Q61-5 to Q61-7, `quitplan-anniversary.yaml` parts 3 and 4). Halimat: add the guard to 6.3 and test 20 | quit-plan.md 6.3 | Halimat, Hirao | **Open, blocking the anniversary build** |
| QF3 | **The guard window is the 7 check-in days before the anniversary;** a slip reported on the anniversary day itself doesn't count (Dr. Fatima 7.4). This differs from the daily 3-of-7 rule, which includes today. Hirao's unit test should cover the edge: slips on days -1, -2 and the anniversary day give `finished` (9), not "No, not right now" | `core-scoring` | Hirao | Ask (Q61-7) |
| QF4 | **Today `PointsSection` hides every points line when `level = quitPlan`** (`PointsSection.tsx` line 39: `isMeasured` is false for `quitPlan`). That is right for smokers (K5) but a vaper ahead, on day 1 or after 3 slip days must see "3 of 13 points" (quit-plan 4.1; pillar detail 22b). Expected to change in Sulaman's quit-plan build; QV13, QV15 and QV1 fail until it does | `PointsSection.tsx` | Sulaman | Noted for the build |
| QF5 | **Q7 is open:** the 13-month re-check date for a plan that finished by itself (no "Yes" from the person). Not tested until Hirao and Dr. Fatima answer; Q61-11 is a placeholder | quit-plan 15 | Hirao, Dr. Fatima | Open |
| QF6 | **The old quit-mode subflow used the sketch's IDs** (`quit.setup.stopDate.today`, `quit.setup.continue`, `quit.setup.skip`, `quit.plan`). Moved to quit-plan 10 (`quit.setup.option.today`, `quit.setup.confirm`, `quit.screen`) in this PR; `checkin-quit-mode.yaml` and `area-smoke-free.yaml` use the new ones | `subflows/start-quit-plan.yaml` | Malik | **Done here** |
| QF7 | The area points total ("3 of 13 points") has no test ID, so the flows assert it by English text. Suggestion: `area.detail.points.total` on that line so AZ and JA runs can check it too | `PointsSection.tsx` | Sulaman, Halimat | Suggestion |
| QF8 | The `scoreInfo.smokeFreeQuit` method line now carries the 3-of-7 sentence (Halimat 14.3, #143); `areaRulingCopy.smokeFreeQuitMethod` and `area-smoke-free.yaml` expect it. `scoreInfo.screen.smokeFreeQuit` is for unit tests only (iOS reads the row as one element), so no flow selects it | `areaTestIds.ts` | Malik | **Done here** |

## 2. Scope and levels

**In scope:** vaper points on screen (ruling tests 13-18), vaper wording everywhere a vaper can look, the day-1 lines at any hour, the anniversary finish and its guard, no buddy prompt, plus a map of Halimat's spec tests (section 4.7).
**Out of scope:** the scoring numbers themselves (Hirao's unit tests prove them), notifications (none in this build), the Family tab (not built).

| Level | Tool | What it proves | Who |
|---|---|---|---|
| U | Vitest, `core-scoring` | Ruling tests 13-18; `yearsSinceQuit` anniversary maths incl. 29 February; the guard window; the phase from the plan, not the points | Hirao |
| R | Jest + RNTL | `PointsSection` by `product` (vaper lines, never `pointsPaused` for a vaper), the plan screen phases, the stop sheet versions | Sulaman |
| S | Vitest, `apps/e2e` (`quitPlanFlows.test.ts`) | No vaper string in EN, AZ or JA says "smoke-free days"; no quit-plan string announces an anniversary or asks to tell a buddy; `quitPlan.screen.tellBuddy` is in no translation file; the flows' IDs, dates and copy | Malik (runs in `pnpm test` now) |
| M | Maestro, `quitplan-*.yaml` | The same on a device build | Malik |
| H | By hand, Pixel 7 emulator with the clock set (as the night deletes), iPhone simulator | The 04:00 boundary, TalkBack and VoiceOver, 200% text, two phones | Malik |

## 3. Test data and setup

| Setup | How |
|---|---|
| Vaper from onboarding | `subflows/setup-check-in-user.yaml` with `SMOKER: vape` (Yes → Vape only) or `vapeAndCigarettes` |
| A plan in any phase | `subflows/seed-quit-plan.yaml` (QF1) with `TOBACCO`, `QUIT_DATE`, `TODAY`, `SLIPS`, `YES` |
| The 04:00 boundary | Emulator clock by hand (`adb shell am start -a android.settings.DATE_SETTINGS`, automatic time off), as [gate script 5](device-run-2026-12-gate.md#5-three-night-time-deletes-dr-fatimas-condition-on-decision-58-about-1-h-30-min); put it back afterwards |
| Two phones | Two emulators signed in to the same local Supabase account (needs Docker and the local stack, as F14) |

## 4. Test cases

Levels: **U** unit, **R** RNTL, **S** string or flow scan in `pnpm test`, **M** Maestro (file), **H** by hand.

### 4.1 Vaper points: Dr. Fatima's tests 13-18 on screen

Each row is the ruling's test as the person sees it on Smoke-free area detail. `quitplan-vaper-scores.yaml` seeds with today = Wed 10 Mar 2027; `quitPlanFlows.test.ts` checks every row is in the ruling's table and asserted in the flow.

| ID | Ruling test | Situation (seed) | Expected on area detail | Level |
|---|---|---|---|---|
| QV13 | 13 | Vape only, quit date tomorrow | "3 of 13 points" (never 0), state `quitPlan`, pill "Quit plan", `pointsFromQuit` = "Your Smoke-free points stay as they are until your quit date. From the next day, they go up." | U, M |
| QV14 | 14 | Vape only, quit date yesterday (today is day 2) | "6 of 13 points", pill "Quit plan · day 2" | U, M |
| QV15 | 15 | Vape only, quit date 10 days ago, slips 1, 3 and 5 days ago | "3 of 13 points", never "0 of 13"; `pointsFromQuit` = `pointsPausedVape`; never "Points are paused for now" (that says "smoke-free days"); pill "Quit plan · day 11" | U, M |
| QV16 | 16 | Vape only, quit date 2 years ago | The plan finished at the first anniversary (decision 61): "9 of 13 points", "Quit 2 years ago", no "Open your quit plan", no quit-mode line | U, M |
| QV17 | 17 | Vape **and** cigarettes, quit date tomorrow | Smoker rules: no points lines at all (K5), the smoker line "Points start the day after your quit date…" | U, M |
| QV18 | 18 | Vape only, quit date 4 days ago, slips on the quit date and 1 and 2 days ago | "6 of 13 points" (the quit-date slip doesn't count), no "back where they started" line | U, M |
| QV9 | — (ruling 1) | Vape and heated tobacco, quit date tomorrow | Smoker rules, as QV17 (heated tobacco is tobacco) | U, M |

### 4.2 Vaper path through the screens

`quitplan-vaper-setup.yaml` (no seed).

| ID | Steps | Expected | Level |
|---|---|---|---|
| QV1 | Vaper, no plan → Smoke-free | "3 of 13 points", "Start a quit plan" | M |
| QV2 | Start a quit plan | Title "When do you want to stop vaping?", the vaper points note, nothing pre-selected | M, R |
| QV3 | Set my quit date with nothing chosen | "Choose a day first." shows and gets focus; nothing saved | M, R |
| QV4 | Tomorrow → Set my quit date | Toast "Your quit plan is set."; area detail ahead: pill "Quit plan", "3 of 13 points", the vaper "stay as they are" line (= QV13 from the screens) | M |
| QV5 | Open your quit plan (ahead) | `phase.ahead`, "Starts {date}", no days block, check-in line "Vape-free today?", support line, no buddy prompt | M |
| QV6 | Change quit date → Today | No restart or points note while ahead; toast "Quit date changed."; `phase.dayOne`, "Day 1", the vaper day-1 line | M |
| QV7 | Area detail and Home on day 1 | Pill "Quit plan · day 1"; "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00."; still "3 of 13 points"; `pointsUpTomorrowVape` | M |
| QV8 | Stop the quit plan (day 1) → Keep my plan, then Stop the plan | Keep: nothing changes, no question version of the sheet. Stop: toast "Quit plan stopped.", "Start a quit plan" again, "3 of 13 points" | M |
| QV10 | Stop on day 40 (vaper) | The question version: "Are you vape-free and smoke-free now?"; "Yes" keeps the quit date (finished, 6 of 13); "No, not right now" removes it (3 of 13) | R, H |
| QV11 | Change the date on day 40 (vaper) | Restart note with "vape-free days"; points note "Your Smoke-free points go back to where they started until the day after your new quit date."; after saving, 3 of 13 until the day after | R, H |

### 4.3 No "smoke-free days" for a vaper (ruling 4; pillar detail 22c)

| ID | Check | Expected | Level |
|---|---|---|---|
| QW1 | Every vaper string in `en.ts`, `az.ts`, `ja.ts` (keys ending `Vape`/`VapeYesterday`, `weeklyReview.week.vapeFreeDays`, and the `vape` branch of every `{product, select}`) | Matches none of the smoker patterns: **EN** `smoke-free days?`, `Smoke-free (today\|yesterday)?`; **AZ** `tütünsüz (gün\|keçən)`, `tüstüsüz gün`, `Bu günü tütünsüz\|Dünəni tütünsüz`; **JA** `(?<!電子)たばこを吸わ(なかった\|ない)日`, `禁煙日数`, `(?<!電子)たばこを吸わずに過ごせましたか` (Seima's patterns, round 22). No vaper string mentions 加熱式たばこ or "heated tobacco". The area name alone ("Smoke-free", "Tütünsüz", 「たばこなし」, G11) is allowed. The vaper stop question 「電子たばこもたばこも吸わずに」 asks about both on purpose and is not matched | S (runs now: pass) |
| QW2 | The same patterns against the smoker versions | Each smoker counterpart is caught, so the patterns are live (a renamed term can't make QW1 pass silently) | S |
| QW3 | Vaper on Home, area detail, the plan screen and the check-in (day 12, 8 "Yes" days, 2 slips) | "8 vape-free days so far", the vaper slips line, "Vape-free today?" or "…yesterday?", slip reply "That's okay. Every vape-free day still counts."; `subflows/assert-no-smoker-days.yaml` on every screen; no slip count | M `quitplan-vaper-wording` |
| QW4 | Area detail in every vaper quit state (ahead, day 1, day N, 3 slip days) | "vape-free days" appears only in `pointsPausedVape`; never `pointsPaused` | M (QV13-QV15), R |
| QW5 | Weekly review on the review day, vaper in quit mode | "6 vape-free days this week", never "smoke-free days" | H (needs the `reviewDay` seed with a vaper plan) |
| QW6 | AZ and JA on device, vaper day 12 (`adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ`, then ja-JP) | Plan screen, area detail and check-in show the AZ "elektron siqaretsiz" and JA 電子たばこ wording; nothing from QW1's AZ or JA lists | H |
| QW7 | String scan over `quitPlan.*`, `pillar.smokeFree.quit*`, `checkIn.smokeFree.*Vape*` (Halimat's test 14) | No "addiction", "treatment", "therapy", "cure", "relapse", "fail", "clean", "!", "please", "stay strong", "safer", "less harmful", "harm reduction"; AZ no "Müalicə", "Uğursuz"; JA no 「治療」「依存」「失敗」「再発」「クリーン」 | H now; S to add with the screen PR |

### 4.4 Day 1 at any hour (ruling 6, item 6, Dr. Fatima's condition)

| ID | Steps | Expected | Level |
|---|---|---|---|
| QT1 | Smoker and vaper: set "Today" at 10:00, at 23:30 and at 02:00 (emulator clock) | The same day-1 line each time, naming day 2 and "04:00" (locale format), never "tomorrow" | H |
| QT2 | Then move the clock to 03:59 and to 04:00 on the next day | 03:59: still day 1 (smoker no points lines; vaper 3 of 13). 04:00: day 2, the points lines (smoker 6, vaper 6) | H |
| QT3 | "Today" chosen at 03:58, saved at 04:01 | Stored date is the new check-in day; never a past date (quit-plan 3.2) | U, H |

### 4.5 Decision 61: the plan ends quietly at the first anniversary (ruling 7.1, 7.4; quit-plan 6.3, test 20-21; pillar detail 22d)

The anniversary is a **date**, not "day 365 + 1": the same day and month a year later, 1 March for a 29 February quit date (`firstAnniversary` in `quitPlanTestIds.ts` is the flows' oracle; `yearsSinceQuit` is the app's).

| ID | Steps | Expected | Level |
|---|---|---|---|
| Q61-1 | Vaper, quit date Mon 1 Mar 2027. Seed today = Tue 29 Feb 2028 (the morning after day 365) | Still active: pill "Quit plan · day 366", "Open your quit plan", 6 of 13 | U, M part 1 |
| Q61-2 | Same, clock to Wed 1 Mar 2028, restart | Finished: "Quit 1 year ago", 9 of 13, level pill, no "Open your quit plan", no "Start a quit plan", no quit-mode line, no card E in the check-in; `tothe100://quit-plan` opens Smoke-free area detail | U, M part 1 |
| Q61-3 | Smoker, quit date Tue 29 Feb 2028: today Wed 28 Feb 2029, then Thu 1 Mar 2029 | Active on 28 Feb; finished from 1 Mar 2029, 9 of 13 | U, M part 2 |
| Q61-4 | Smoker, quit date Wed 2 Dec 2026: 03:59 and 04:00 on Thu 2 Dec 2027 (emulator clock) | 03:59: pill "Quit plan · day {day}", card E. 04:00: finished as Q61-2 (Halimat's test 20) | H |
| Q61-5 | Vaper, quit date 1 Mar 2027, slips 2, 3 and 4 days before the anniversary (seeded 1, 2, 3 days before 29 Feb 2028) → clock to 1 Mar 2028 | Ends as "No, not right now": plan removed, "Start a quit plan" again, **3 of 13**, not 9 (QF2) | U, M part 3 |
| Q61-6 | Smoker, same slips | Plan removed, "Start a quit plan", no points lines (current smoker, 0, K5) | U, M part 4 |
| Q61-7 | Slips 1 and 2 days before the anniversary **and on the anniversary day itself** | Finished as Q61-2 (9 of 13): the anniversary day isn't in the guard window (QF3) | U (Hirao), H |
| Q61-8 | Every finish above | **No message of any kind:** no toast, sheet, banner, badge, notification, weekly-review line or "What changed this week" item; no "congratulations", "one year", "milestone", "well done", "anniversary"; no health-benefit line. "Quit 1 year ago" (the status) is not a message | M (`subflows/assert-no-anniversary-message.yaml` after every finish), S (no quit-plan string in EN, AZ, JA matches), H |
| Q61-9 | App not opened from 1 Dec to 5 Dec 2027 (quit date 2 Dec 2026) | On 5 Dec it opens straight into the finished state, no message | H |
| Q61-10 | Plan screen open across 04:00 on the anniversary | The screen doesn't change while open; "Change quit date" or "Stop the quit plan" closes it to area detail with no toast; nothing saved (Halimat's test 21) | H |
| Q61-11 | Q7 (QF5): the 13-month re-check date after a self-finish | Waits for the answer | — |
| Q61-12 | **Two phones (ruling 7.4 C).** Phone A and phone B, same account, plan active. On the day before the anniversary, phone A records a slip offline (unsynced) that makes 3 slip days in the window. Both phones reach the anniversary (A still offline), then A goes online and both sync | After sync both phones show the **same** plan status and Smoke-free points (here: plan removed, smoker 0 or vaper 3, per QF2), whichever phone read the plan first; neither shows a message at any point. Repeat with the slip that leaves 2 slip days: both end `finished`, 9 | H (two emulators on the local stack); U for the merge rule (Hirao, Gunduz) |
| Q61-13 | Data after a finish (ruling 7.1 row 5) | Only `quitPlanStatus = finished` and the quit date are stored; no "auto-finished", "failed" or "relapsed" field anywhere, including the export file (`export:check` file, grep the plan record) | U, H |
| Q61-14 | "Delete my health information" after a finish | The finished plan goes with the tobacco answer (Q3 condition c); Smoke-free goes back to the tobacco question state | H |
| Q61-15 | A change in Me → tobacco after a finish | Me wins over the finished plan (Q3 condition b) | H |

### 4.6 Decision 62: no buddy prompt (ruling 7.2)

| ID | Check | Expected | Level |
|---|---|---|---|
| Q62-1 | Setup, day 1, plan screen, check-in reply, stop sheet, anniversary (every M flow above) | No element offering to tell, share with or invite anyone; no share button or share sheet; the plan screen checked for "buddy" | M (`quitplan-vaper-setup`, `quitplan-vaper-wording`) |
| Q62-2 | Every `quitPlan.*` and `pillar.smokeFree.quit*`/`points*`/`openQuit`/`vapeQuit` string in EN, AZ, JA | No "buddy", "share", "invite", "tell a"; AZ "sağlamlıq yoldaşı", "dəvət", "paylaş"; JA 「仲間」「共有」「招待」 | S (runs now: pass) |
| Q62-3 | `quitPlan.screen.tellBuddy` (inventory row 336, retired) | In no translation file | S (runs now: pass) |
| Q62-4 | quit-plan.md 10 | No `quit.*buddy*`, `*share*`, `*invite*` or `*tell*` test ID | S (runs now: pass) |
| Q62-5 | Family tab, once built (F10) | Quit date, day count, vape-free or smoke-free days, slips and plan status are never a "What I share" item; the Smoke-free area and its pill are never shared | H, when Family lands |
| Q62-6 | RF-82; focus-detail.md 20 | With "Focus progress" shared, a buddy gets no day count (null) when the latest focus is Smoke-free or Alcohol, even with marked days; Sleep still shows its count; the area is never in the buddy view | S (pgTAP 30, runs now: pass; fails 4 of 8 without the fix) |

### 4.7a The row through sync: pull before copying (architecture 6.3; Hirao, #167 review)

Automated in `apps/mobile/src/sync/tobaccoSync.test.ts`, "pull before copying", against a fake one-row server (cases a-d there: server row wins, no server row sends the copy, migration 12, a real offline write).

| ID | Steps | Expected | Level |
|---|---|---|---|
| QS1 | (e) Onboarding copy held (`tobacco.copyPending`) after an earlier complete pass; the phone is away until the tobacco cursor expires; the server has **no** row. Sync, then read the quit plan, then sync twice | The full re-pull tombstones the held copy (it has no queued insert) and the settle step drops it: no row, no mark, nothing pushed, the quit plan is told to read again. That read finds no row and copies the onboarding answer again (new id, held). The next pass queues it, the one after sends it: exactly one insert, and the server ends with one live row, the person's answer (status, products, smoking at home, answered on). One expired pull only. Also checked by hand once (not committed): with the read happening inside the pass, before the settle step, it still ends with one insert and one live server row | U (passes) |
| QS2 | RF-220: phone A has the account's answer. Phone B finished setup without signing in, changes the tobacco answer, then signs in. Once with a running plan on A, once with one on B, once with none or an ended one | A plan running on B wins; otherwise A's running plan stays whole on both phones; otherwise B's answer wins. Nothing of B's answer is sent before the first complete download, and B's change counts in the sign-out warning until then | U (`tobaccoSync.test.ts`, passes); H on two phones |

### 4.7 Halimat's spec tests, mapped

| Spec test | Here | Level |
|---|---|---|
| quit-plan 13 tests 1-7 (smoker setup, 04:00 save, Tomorrow, Another day, days block, paused line) | `area-smoke-free.yaml`, `checkin-quit-mode.yaml` (smoker path); QT1-QT3 | M (smoker flows pending), H |
| 8, 8a | QV1-QV8, QV13-QV18 | M |
| 8b | QW1-QW7 | S, M, H |
| 9 | QV9 | M |
| 10-12 (change and stop) | QV6, QV8, QV10, QV11 | M, R, H |
| 13 (who can start; the link) | Q61-2 (link after finish); never-user, quit user, consent off: H | H |
| 14 (string scan) | QW7 | H, S later |
| 15-17 (200%, screen reader, offline) | H on the first build with the screen, AZ and JA, 360 x 800 and 390 x 844 | H |
| 18 (delete health with a plan) | Q61-14 | H |
| 19 (two phones) | with Q61-12 | H |
| 20, 21 (#143) | Q61-1 to Q61-10 | U, M, H |
| 22 (#143) | Q62-1 to Q62-4 | M, S |
| pillar detail 22b, 22c, 22d (#143) | QV13-QV18, QW1-QW4, Q61-2 | M, S |
| pillar detail 25 (3-of-7 sentence) | `area-smoke-free.yaml` (QF8); AZ and JA at 200%: H | M, H |

### 4.8 Home answer skipped: `smoking_at_home` null (Dr. Fatima's ruling, 4 Dec 2026)

Source: [smoking-at-home null ruling](../compliance/smoking-at-home-null-ruling-2026-12-04.md) (pointer in scoring spec 6.3). Null means "not answered": it scores like "No" (no minus 2), stays null everywhere it is saved, and shows no home line and no home focus idea.

| # | Case | Expected | Level | Status |
|---|---|---|---|---|
| SH1 | Engine: each tobacco status (never, vape only, current, former in each quit-year band) with the home answer null, against the same with "No" | Same Smoke-free points, level and measured flag; never the 2-point deduction; Smoke-free stays measured. Whole score and pillars equal | U, `packages/core-scoring/src/smokingAtHomeNull.test.ts` | **Written** (Malik, round 25); the main session runs it |
| SH2 | Quit-plan builders (`tobaccoInputForQuitPlan` smoker and vaper, `tobaccoInputForFinishedQuitPlan`) with null | Same points as "No" on the quit date, day 2, a year on; finished plan 6 in the first year | U, same file | **Written** |
| SH3 | Never-smoker who skips "Does anyone smoke inside your home?" in onboarding | First score: Smoke-free 13, Great. `firstScore.test.ts` has the `true` case (line 43) but no null case | R, `apps/mobile/src/firstScore.test.ts` | **Ask, Sulaman** |
| SH4 | Same user opens area detail, Smoke-free | No "Your answer: …" home line (`area.detail.part.smokeFreeHome` absent); no "Talk with the people you live with about smoking outside" idea; no "You may be exposed to smoke" or any nudge about the skip | R, `areaDetailScreen.test.tsx` and `areaDetail.test.ts` (both test only `true` and `false` today) | **Ask, Sulaman** |
| SH5 | Skipped home answer, synced, then a full re-pull (sign out and in, or a second phone) | `smoking_at_home` is still null on the server row and on the phone after the pull; never `false`. Export `tobacco.smoking_at_home` is `null` | R, `sync/tobaccoSync.test.ts` (has a tombstone with null; no live row with null through a re-pull); H on two phones | **Ask, Sulaman** (Gunduz for the server side) |
| SH6 | Me → change the tobacco answer, leave the home question unanswered | Saved as null, not `false`; area detail still shows no home line | H | By hand when the Me edit exists |

If any of SH3-SH5 shows `false` stored or a home line for a skip, that is a **blocking** bug against ruling point 2 or 3.

## 5. Automation map

| Flow (`apps/e2e/flows/`) | Tags | Cases |
|---|---|---|
| `quitplan-vaper-setup.yaml` | quitPlan, pending | QV1-QV8, QW4 (part), Q62-1 |
| `quitplan-vaper-scores.yaml` | quitPlan, seed, pending | QV9, QV13-QV18 |
| `quitplan-vaper-wording.yaml` | quitPlan, seed, pending | QW3, Q62-1 |
| `quitplan-anniversary.yaml` | quitPlan, seed, pending | Q61-1 to Q61-3, Q61-5, Q61-6, Q61-8 |
| subflows `seed-quit-plan.yaml`, `open-smoke-free.yaml`, `assert-no-smoker-days.yaml`, `assert-no-anniversary-message.yaml`; `setup-check-in-user.yaml` gains `SMOKER: vape` and `vapeAndCigarettes`; `start-quit-plan.yaml` on spec 1.0 IDs | — | Shared steps |

`quitPlanFlows.test.ts` (in `pnpm test`): the four flows exist and are `pending`, `seed` exactly when they open a debug link; their `quit.*` IDs are in quit-plan 10; every ID they select is in the app or in `quitPlanIdsAwaitingApp`, and each waiting one is still missing and used; only known debug links and parameters, real dates; each ruling test 13-18 is the ruling's row and the scores flow asserts its points; test 18's slips include the quit date and two more in the window; QW1, QW2 and the area-name guard; every vaper flow runs the screen check; the anniversary flow seeds the day before `firstAnniversary` and moves the clock to it, covers vaper and smoker with and without the guard, and checks for no message after every finish; Q62-2 to Q62-4; and the English the flows assert equals core-i18n.

## 6. From pending to running

1. In Sulaman's quit-plan PR: each `quit.*` ID he adds fails "the IDs named as waiting are still missing" until its entry leaves `quitPlanIdsAwaitingApp`; the `seed-quit-plan` route fails the debug-link check until it leaves `quitPlanDebugLinksAwaitingApp`. Removing the entries is the fix; **don't** remove a flow step.
2. Hirao's `core-scoring` tests for 13-18, the anniversary and the guard window green; QF2 settled in quit-plan 6.3.
3. Device: `r --include-pending --flow quitplan-` (Android, `--dev-server`), then iOS; record in the dated run file.
4. By hand: QT1-QT3, Q61-4, Q61-7, Q61-9, Q61-10, Q61-12 to Q61-15, QV10, QV11, QW5-QW7, 200% and screen readers in EN, AZ, JA.
5. Remove `pending` from each flow that passed; replace "is pending until the quit-plan screen lands" with an explicit list.
