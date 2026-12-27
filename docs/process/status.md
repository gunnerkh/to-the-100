# Project status and handoff

Last updated: 27 December 2026: step 1 of the feature plan is finished (#587) and step 2 has started; decisions 96 to 99; new dates for steps 2 to 4; GitHub Actions runs again; founder list items 10, 16 and 25 and the register counts updated. Earlier on 26 December: the new look is finished (part 5, #562); [plan with dates for the remaining features](feature-plan-2026-12-26.md) added; "Now", "Next order", the February plan, the register counts and the lawyer lines updated. Earlier on 25 December: #514-#541 merged; the known faults that blocked a team build are fixed (RF-166, Android, is still to check); RF-170 and RF-171 added (187 rows, 134 fixed, 20 open); beta checklist, days left, team notes and founder list updated. Earlier on 23 December (night): #509-#513 merged; RF-127, RF-140, RF-144, RF-146 and RF-148 fixed; RF-145, RF-147, RF-149 to RF-155 added, open (155 rows, 102 fixed, 21 open); next order, team notes and the launch range updated. Earlier on 23 December (late): launch scope, estimates and a launch date proposal for the founder (#510); founder items 26-28 added, items a and 22 moved to before the beta; February plan and next order updated; RF-145 and two team notes added. Earlier on 23 December: #502-#508 merged: RF-126 part 2, RF-129, RF-131, RF-132, RF-133 and RF-137 fixed; RF-130, RF-134, RF-135, RF-136, RF-138 to RF-143 added, open; RF-144 added and fixed (144 rows, 98 fixed, 14 open); new lists of what must be done before any build, and before anyone outside the team; team notes about deleting health information; founder items 24 and 25; F10 is now about 35.75 days and doesn't fit before the 15 Feb store submission ([February plan](#february-plan-18-jan-to-12-feb)); the 2 March launch date is at risk; follow-ups from the two simulator runs for #508. Earlier on 22 December (night): #497-#501 merged: F10 server PR 1 (#498), the Family build spec (#499), the RF-126 gate design (#500) and RF-126 part 1 of 2 (#501); RF-127 and RF-129 added, open; RF-128 added and fixed (129 rows, 91 fixed, 6 open); RF-126 part 2 and RF-129 block every build; F10 is now about 34.5 days; follow-ups updated. Earlier on 22 December (later): #493 merged; #494 (F10 stories), #495 (F10 design) and #496 (RF-125) merged; RF-126 (P1) added in #496, next to fix (126 rows, 90 fixed, 4 open); follow-ups updated. Earlier on 22 December: #491 merged; #492 (RF-124) merged (124 rows, 89 fixed, 3 open); RF-110 waits for F10; follow-ups updated. Earlier on 21 December (late night, later): #487 merged; #488-#490 merged; RF-123 added and fixed in #490 (123 rows, 88 fixed, 3 open); follow-ups updated. Earlier on 21 December (late night): #484-#486 merged; RF-121 and RF-122 added and fixed (122 rows, 87 fixed, 3 open); follow-ups updated. Earlier on 21 December (night): #475-#482 merged; RF-118, RF-119 and RF-120 fixed (120 rows, 85 fixed, 3 open); follow-ups updated. Earlier on 21 December (late): #473-#474 added; RF-115 fixed; RF-116 (#475) and RF-117 (#476) added and fixed (117 rows, 3 open); iPhone simulator check run (one bug found, RF-117). Earlier on 21 December (evening): #470-#472 added; RF-115 added; RF-113 item 8 done. Earlier on 21 December: #464-#469 added; RF-114 added and fixed; score card height follow-up done. Earlier on 21 December: #457-#463 added; follow-ups updated; then #464-#466 merged; RF-113 moved to partly fixed, only item 8 open (14 partly fixed, 3 open). Earlier: 20 December (night): #450-#456 added; turbo now 41 tasks. Earlier on 20 December: #444-#448 added, RF-113 items 7-11 given owners; #440-#443 added; "Now" rewritten for #414-#439; founder list rebuilt. Earlier update notes: [archive](status-archive.md#old-last-updated-entries-statusmd-line-3-moved-20-dec). **A new Claude Code session should read this file first**, then `docs/README.md`.

## Now (27 Dec 2026)

**Start here:** **[the plan for the remaining features](feature-plan-2026-12-26.md)**, [what blocks a build](#before-any-build-leaves-the-team), [beta checklist](#before-anyone-outside-the-team), [team notes](#team-notes-deleting-health-information), [next order](#next-order-25-dec), [founder list](#founder-list-20-dec-2026).

**Where we are.** The new look, Morning Garden, is finished: part 5 was merged on 26 December (#562). The founder decided on 25 December: "No, finish first" (decision 88). So all 16 features come first, where possible, and real phones after that.

**Step 1 is finished (27 December):** Areas to add, language choice, reminder settings, help and contact, profile, and setup answers and sleep times that are kept in the account (RF-210). The last piece was #587.

**Now: step 2,** workouts, weight, blood pressure, health numbers and our own alcohol questions. The founder has started it and answered its two questions (decisions 96 and 97). The pictures for Connected data and the alcohol questions are approved for building (decision 98), and those for All readings, change and delete (2c) too (decision 99); the founder sees the real screens before they are merged. **State on 27 December:** the rule for readings (2g) is merged. Readings that count in the score (2h) are built and approved by Sulaman. All readings (2c) is pull request 596. Connected data (2e) is built and in its last review; Sulaman's alcohol screens (2f) come next. Storage for the saved weight (2i) is built and in review, and waits for the restore fix. The blood pressure reader (2b) is approved. The server parts of 2i, 2f and 2b are written; their tests wait for Docker. New: Hirao builds the page that Health Connect opens on Android (2j), 2.5 days. Likely done Sat 2 January, right on the edge of Sun 3 January, late Fri 8 January. If the step gets too full, our alcohol questions (2f) move out first, then 2j. Steps 2 to 4 are likely done by Thu 7 January, late Sat 16 January. Hirao checked the dates on 27 December. The dates for Family and real phones are not recalculated yet: likely Thu 28 January for real phones, late Tue 23 February.

**In a separate session:**
- The fix for a server restore, likely merged on Mon 28 December. It has phone migration 22, so the next one for the feature plan is 23, for the saved weight (2i). If the restore fix is late, 2i takes the next free number and goes first.
- After that: sign-up, RF-226 and the score history fix (RF-223), without a date yet. **Step 2 doesn't wait for them**, also not Connected data (2e), whose text about past scores changed on 27 December. The score history fix changes no code in `core-scoring`, so active minutes and strength start after 2h, which follows 2g. We tell that session when the saved weight (2i) is merged, and both sides ask first before changing a shared file ([list](feature-plan-2026-12-26.md#step-2-health-data-and-health-numbers-started-27-december)).

**Workouts in the score (Kataoka and Dr. Fatima, 27 Dec; team builds only):** recorded workouts from the last 7 days can add to the Activity score, and having few or none doesn't count against anyone. This replaces the 28-day rule. A strength day needs 10 minutes, and everyone gets the weekly strength question. The scoring part is built in the branch `active-minutes` and is being changed to this. Halimat designs the strength line and the Activity page; the founder sees the pictures before we build them. The physician confirms the rules before anyone outside the team gets them ([plan, step 2](feature-plan-2026-12-26.md#step-2-health-data-and-health-numbers-started-27-december)).

**1 February for the beta and 2 March for the launch are no longer possible** ([why](feature-plan-2026-12-26.md#6-what-this-does-to-the-beta-and-the-launch)). The dates in decision 72 stay on record until the founder answers decision D. Dates for a 1 February beta further down this page are kept only as the order of what to do first.

**The most urgent things for the founder:**
- By **Mon 28 Dec:** send the native-review batches and the message to the Russian reviewer (items 7 and 6).
- By **Tue 29 Dec:** are the pictures of the page that Health Connect opens right, and may we use an Android emulator or phone for a half-day trial of it ([plan, 2j](feature-plan-2026-12-26.md#step-2-health-data-and-health-numbers-started-27-december))?
- By **Wed 30 Dec:** may we remove three setup questions that nothing uses?
- **As soon as they are ready:** look at the pictures of the strength line and the Activity page, before we build them; and at the real step 2 screens, before we merge them.
- By **Mon 4 Jan:** do we drop the old beta and launch dates ([plan, question 4](feature-plan-2026-12-26.md#5-what-only-you-can-decide))? Sign both advisors (item 8); hire the lawyers and send them the files (items 4 and g). **The lawyer files are ready.**

**Background for the plan:** [launch date proposal](launch-date-proposal-2026-12-23.md) (its dates are out of date), [what the launch needs](launch-scope-2026-12-23.md), [estimates](launch-estimates-2026-12-23.md).

**Merged 18 Dec (late) to 20 Dec: #414-#439** (all but #415), each after the local checks (GitHub Actions was paused then). #411-#413 are under 18 Dec below. By finding:

- **RF-23, score trend and Why your score moved:**
  - Data and rules: PR C, the phone saves a daily score snapshot and backfills up to 7 missed days (#420, Gunduz, 19 Dec); scoring spec 8 and 10 describe daily snapshots (#421, RF-113 item 4); architecture describes them (#422, Hirao); `scoreMoves` in `core-scoring` and spec 8's line examples (#428).
  - Home trend (#423); "What changed this week" on How your score works (#424, Dr. Fatima's wording).
  - Why your score moved: spec 0.2 with Dr. Fatima's compliance 6.4 rulings (no Smoke-free line for a smoker or someone in a quit plan; no Body line with weight numbers hidden) and Seima's AZ/JA drafts (#425); the screen (#431): "See why" opens it on a normal fall, and What changed when an area was added or paused.
  - Follow-ups: `retry()` reads the new check-in day (#427) and shows loading after a load error on a new day (#430); naming cleanup and spec 8 rounding to hundredths (#432, Hirao); the score stays with its label at 200% (#434: EN/AZ no-break space, JA word joiner, back arrow grows with text); the review-day date may break after its comma (#439).
  - Malik's dev-only trend seeds and Maestro flows (#426, #429, #433); not yet run on a device.
- **RF-96 (#418, Hirao):** every Vitest package declares `@types/node` `^22.20.8`.
- **Dependabot:** #414 (dev-dependencies group, 4 updates; replaces #390, closed without merging); 19 Dec: #416 `@formatjs/intl-pluralrules` 7.1.0 → 7.2.1, #417 `expo-status-bar` 58.0.5 → 58.0.6, #419 `expo-dev-client` 58.0.22 → 58.0.23; 20 Dec: #435 (dev-dependencies group, 3 updates), #436 `expo-secure-store` 58.0.3 → 58.0.4, #437 `expo-sqlite` 58.0.18 → 58.0.19, #438 `@formatjs/intl-locale` 5.5.0 → 5.6.0.

**Merged 20 Dec (later): #440-#448.**
- **RF-96 (#440, Sulaman):** `core-i18n` pins `@formatjs/intl-getcanonicallocales` 4.0.1, so only one copy ships.
- **RF-23 (#441, Sulaman, Seima):** the AZ score change keeps the count, "bal" and "az/çox" on one line at 200%; checked on the simulator.
- **RF-26 (#442, Hirao):** one `currentScoringConfig` export.
- **#443 (Kataoka):** the 20 Dec status rewrite.
- **RF-23 (#444, Sulaman):** an en-GB review-day date breaks after the weekday, so the score never sits alone at 200%; checked on the simulator in en-GB, en-US and AZ ([#444 simulator note](https://github.com/gunnerkh/to-the-100/pull/444#issuecomment-7881600767)).
- **#445 (Kataoka):** status adds #440-#443 and Hirao's #443 notes.
- **RF-23 (#446, Sulaman, Seima):** AZ keeps a number with its unit (gün, xal, saat, dəq, sm, kq, ml) at 200%; the register's ~65 stale "this PR" labels now name their PRs.
- **RF-23 (#447, Sulaman):** weekly review step 1 shows Home's trend line and "See why", shared with Home; waits at most 3 s for last week's score; tested in Jest (no simulator seed yet).
- **RF-23 (#448, Sulaman, Seima):** the no-break rule for the rest of the AZ status lines, plus EN and JA units (cm, kg, h, min, points, ml).

**Merged 20 Dec (night): #450-#456.**
- **RF-23 (#450, Sulaman):** the weekly review test file is renamed so tsc checks it; its two hidden type errors fixed; `scripts/same-basename.sh` guards this in every typecheck (turbo now 41 tasks).
- **RF-23 (#451, Malik):** `noBreakFlows.test.ts` fails a Maestro flow with a plain space before a no-break unit; 4 sleep `assertNotVisible` patterns that could never fail are fixed.
- **RF-23 (#452, Malik):** seeds `reviewDayTrendDown` and `reviewDayAreaAdded`; two Maestro flows reach weekly review step 1's trend on the simulator (not yet run with Maestro).
- **RF-23 (#453, Sulaman):** at large text, step 1 puts the ring above the text (Home's rule and ring block).
- **RF-23 (#454, Seima):** the glossary's no-break section is one rule; "# aktiv dəqiqə"; the English rule covers short units only.
- **RF-23 (#455, Sulaman):** AZ push-ups line keeps number and unit together; JA word joiner (U+2060) keeps day counts with 日/晩.
- **RF-23 (#456, Sulaman, Halimat):** below 150% text, "out of 100" sits under the score ring, on Home and step 1.

**Merged 21 Dec: #457-#463.**
- **#457 (Kataoka):** status adds #450-#456 and Hirao's owner nits.
- **Japanese line breaks (#458, Hirao, Kataoka, Seima):** architecture 4.1 "Japanese line breaks: no BudouX in Version 1".
- **RF-113 items 1-3 (#459, Gunduz):** changed weekly review answers rescore the days that count them; past days wait until the phone has finished its first full pull (`hasFinishedFirstPull`) and while Health is connected but returned nothing.
- **RF-113 items 7, 9, 11 (#460, Sulaman):** the row 7 recalculation is cached; Home's baseline reads the earliest stored row; the last weekly score is a tagged union.
- **Japanese line breaks (#461, Halimat):** the design specs no longer promise JA phrase breaks.
- **RF-113 items 13 and 14 (#462, Sulaman; reviewed by Hirao, Halimat, Gunduz):** baseline day 1 is the onboarding day, or the day after an erase; an extra sync pass finishes a fresh install's first pull about 12 s later, not at the next foreground.
- **RF-23 (#463, Malik):** the `trendWaiting` seed stops with an error on a used install. The wrong line on the simulator came from data left by the seed opened before it, not from Sundays. `docs/qa/e2e.md` now says to use a fresh install.

**Merged 21 Dec (later): #464-#469.**
- **#464 (Kataoka):** status adds #457-#463.
- **RF-113 item 10 (#465, Halimat, Sulaman):** "Same as last week" shows a level arrow, not a minus sign; one helper (`trendIconFor`) picks the trend icon for Home, weekly review step 1 and Why your score moved.
- **RF-113 item 12 (#466, Gunduz):** past days are written after 3 empty Health loads over at least 2 days; one count shared across loads. The count holds nothing read from Health; it is removed by "Delete my health information" and, per Dr. Fatima, not exported (sync bookkeeping, like `tobacco.copyPending`).
- **#467 (register):** RF-113 open → partly fixed.
- **RF-113 follow-up (#468, Sulaman):** Home's score card keeps its height while the status line loads; Halimat chose a one-time shrink over growing. Why your score moved uses the shared trend line.
- **RF-114 (#469, Gunduz, Dr. Fatima):** new P1, fixed: "Delete my health information" also deletes carried sync values (`carry.*`); compliance 3.4 Sync internals row updated; stale First score seen rows fixed.

**Merged 21 Dec (evening): #470-#472.**
- **#470 (Kataoka):** status adds #464-#469 (Hirao).
- **RF-114 follow-up (#471, Gunduz):** a sync rekey keeps sleep times, alcohol grams and meal-log counts typed on the removed row; they wait in `carry.<table>.<day>` until that day's record is written or revived, and fill only empty fields.
  - Dr. Fatima updated compliance 3.4 "Sync internals": the carry is never synced, logged or exported, and is erased by Delete my health information and a full re-pull.
  - Hirao's review found RF-115 (P2, Gunduz): a rekey onto a pending local delete can lose a re-entered day, on the phone and the server. Rare, no privacy impact; fixed in #474.
  - Reviews: Hirao, Sulaman, Dr. Fatima.
- **RF-113 item 8 (#472, Sulaman):** "Scoring updated" (score display rule row 6) shows for 7 days from a new scoring config's release date, only when it moved today's score by 1 point or more. It is worked out in memory by re-deriving the inputs under the previous config, never stored.
  - Shown on Home, Why your score moved, and weekly review step 1 ("See what changed").
  - Halimat's fix: while waiting, the card reserves room for the longer text, so its height holds.
  - Users won't see it until a v2 config ships (steps under follow-ups).
  - RF-113 stays partly fixed: every item is done except 5 (no change now) and 6 (watch only).
  - Reviews: Hirao, Halimat.

**Merged 21 Dec (late): #473-#474.**
- **#473 (Kataoka):** status adds #470-#472 (Hirao).
- **RF-115 (#474, Gunduz):** fixed. When a day's delete hasn't reached the server and the user enters the day again, the new entry wins: the waiting delete is dropped and the new content is pushed as an update to the server's record. Local-only values move through the existing carry.
  - Dr. Fatima: no privacy concern. Hirao confirmed the server overwrites every check-in field, and a delete in flight still deletes.
  - Reviews: Hirao, Sulaman, Dr. Fatima.

**Merged 21 Dec (night): #475-#480.**
- **RF-116 (#475, Gunduz):** fixed. The rekey uses ordered writes (the outbox first), so a crash at any point recovers and no day is hidden on the phone.
  - Reviews: Hirao, Sulaman.
- **RF-117 (#476, Sulaman):** fixed. Home's score card waits for the baseline start before deciding whether to keep the "See why" room; onboarding day > 7 decides. Halimat accepted the rare reinstall-within-7-days gap.
  - Reviews: Hirao, Halimat.
- **#477 (Kataoka):** status adds #473-#474.
- **Architecture 5.3.2 (#478, Hirao):** describes the rekey order on the phone after #475.
  - Review: Gunduz.
- **RF-118 (#479, Malik):** fixed. On iOS the Maestro dev-server link carries the dev client's own flags, so the dev menu, its Tools button and the intro never show; checked on the iPhone simulator (trend flows pass from a fresh install through onboarding).
  - Reviews: Hirao, Sulaman.
- **RF-119 (#480, Sulaman, P1):** fixed. The score card keeps its height from the first loading frame (the loading card has the waiting card's geometry and may only shrink), and a stored score shows at once on a cold start. Checked on the iPhone at AZ 200%.
  - Reviews: Hirao, Halimat.

**Also merged 21 Dec (night):**
- **#481 (Halimat):** Home 3.4 and wireframe HS16, the loading card spec. Hirao requested changes; fixed, then approved. Merged (f5e6cf1).
- **#482 (Malik, RF-120, P2):** a flaky mobile test under turbo load. Two whole-app tests crossed jest's 5 s limit; fixed with 30 s per test, a sql.js warm-up and `maxWorkers: '50%'`. Turbo passed 41/41 four times in a row. Reviews: Hirao, Sulaman. Merged (c397df5).
- **#483 (Kataoka):** status adds #475-#482. Merged (b3234e3).

**Merged 21 Dec (late night): #484-#486.**
- **#484 (Malik, RF-120 follow-up):** one `testTimeout: 30_000` in the mobile jest config; the 14 per-test values are removed.
  - Reviews: Hirao, Sulaman. Merged (2857bb1).
- **RF-121 (#485, Sulaman, P2):** Hirao's three #480 nits.
  - `latestRow` is one query.
  - Home now hears an erase that happens while it loads; before, the old stored score stayed on screen.
  - A stored score shows only when it is from the current scoring config; after a scoring update, Home shows the loading card instead.
  - Both bugs have tests that fail on main. Halimat added a line to Home 3.4 for the scoring-update case.
  - Reviews: Hirao, Halimat. Merged (3f35cb2).
- **RF-122 (#486, Malik, P2):** iOS 26 Maestro flows.
  - On iOS the consent checkbox state shows only as the accessibility value "checkbox, checked/unchecked", so `checked:` always failed on true and always passed on false: the "never pre-ticked" check proved nothing on iOS. A new subflow checks the value text on iOS and still uses `checked:` on Android.
  - The Apple Health sheet and its new iOS 26 "OK" alert are drawn by a separate system process, so Maestro's text taps miss them; they now use point-tap retries.
  - Checked on the iPhone 17 simulator: `home-building` and `onboarding-consent-declined` pass, and a negative check fails as expected.
  - Reviews: Hirao, Sulaman. Merged (3dbfc5b).
- **#487 (Kataoka):** status after #484-#486. Merged (afa1672).

**Merged 22 Dec: #488-#491.**
- **#488 (coordinator, RF-122 follow-up):** `onboarding-happy-path` passed on the iPhone 17 simulator (iOS 26.4), which checks the Health sheet allow-path points: Turn On All 50%,51% and Allow 50%,86%. Comments and docs only. The e2e.md note now says why the sheet appears on every run: `launchApp clearState: true` reinstalls the app.
  - Review: Hirao (two nits, applied). Merged (b69ba9c).
- **#489 (Malik, RF-121 follow-up):** new test `quitPlanReloadHome.test.tsx`: Home doesn't blank or flash while the quit plan reloads mid-session. One sentence added to RF-121; no new row.
  - Reviews: Hirao, Sulaman. Merged (06703ec).
- **RF-123 (#490, Sulaman, new P2):** fixed.
  - The bug: when the quit plan read failed, Home scored the user from the onboarding tobacco answer, so someone on a quit plan was scored as a smoker. The snapshot writer saved that number too, including the 7-day backfill.
  - The fix: a failed re-read keeps the last good plan. No number until the plan has been read. A failed first read shows the score card's failed state with "Try again". The writer pauses while the plan is in error. The plan is read again on foreground and on sync pull after a failure.
  - 6 tests, all failing on main. Spec: a "Failed" bullet in home-and-pillars.md 3.4.
  - Reviews: Halimat approved. Hirao requested changes (no re-read after a mid-session failure); fixed, then approved. Merged (1e875ca).
- **#491 (Kataoka):** status after #488-#490. Merged (4d5573c).

**Merged 22 Dec: #492-#497.**
- **RF-124 (#492, Malik, new P2):** fixed.
  - The problem: `nodeWebStreams.test.ts` started a real HTTP server on 127.0.0.1. Where a local port is blocked (`listen EPERM`, as in the agents' sandbox), it hung silently until the 30 s limit.
  - The fix: it now uses a fake undici Dispatcher, with no port. The test still catches the RF-25 regressions. The fake fails clearly if undici's handler API changes. The RF-96 row now says the undici upgrade must recheck this.
  - Results: inside the sandbox, 0 failures in 100 runs idle and 0 in 60 under load.
  - Not explained: the one 40/41 turbo run before #490 merged ran outside the sandbox, so its cause is unknown. If a full run fails again, the log is kept.
  - Reviews: Sulaman approved. Hirao approved with two follow-ups, which were applied; re-review at 355f4f2 approved. Merged (6270bab).
- **#493 (Kataoka):** status after #491-#492. Merged (6525292).
- **#494 (Kataoka):** F10 (Family tab) user stories, FB1-FB13, and PRD 0.15.
  - Reviews: Halimat, Dr. Fatima and Hirao approved. Merged (c9b4dfb).
- **#495 (Hirao):** F10 design, `docs/architecture/f10-family-plan.md`. Part 1 was about 27.5 working days (now 34.5, see #499). It gives RF-110 its design.
  - Reviews: Gunduz and Dr. Fatima approved. Merged (363e636).
- **RF-125 (#496, Malik, new P2):** fixed. A phone with another account's data could stay on Home by 3 rare routes; 11 tests. Also adds RF-126 (below).
  - Reviews: Sulaman and Hirao approved. Merged (b29cfd0).
- **#497 (Kataoka):** status after #493-#496. Merged (f388a7d).

**Merged 22 Dec (night): #498-#501.**
- **F10 server PR 1 (#498, Gunduz):** sharing consent per buddy and item, both directions of a link end together, health information off turns all sharing off, and `buddies` no longer syncs. 951 database assertions pass; turbo 41/41.
  - Reviews: Hirao, Dr. Fatima. Merged (76f202a).
- **Family tab build spec (#499, Halimat):** `docs/design/family.md`, with the stories and Hirao's plan matched to it. Dr. Fatima signed the English; the rows marked "for counsel" stay inside the team until counsel answers. Adds RF-127.
  - F10 Part 1 is now about 34.5 days, not 27.5 (Gunduz 17.5, Sulaman 14.5, Malik 2.5). New: PR H (agreement versions), PR 8 in two parts, and a server list of the markets where Family is open. With PR 1 done, about 30.5 days are left.
  - Reviews: Kataoka, Dr. Fatima, Hirao. Merged (0eb2713).
- **RF-126 gate design (#500, Hirao):** architecture 5.3.3 "the account gate", in two PRs, with Halimat's screens and Dr. Fatima's texts.
  - Reviews: Gunduz, Dr. Fatima. Merged (3326c7f).
- **RF-128 fixed, and RF-126 part 1 of 2 (#501, Sulaman).**
  - RF-128 (new P1): when another account signed in at the wrong moment, one person's changes could go out with the other's sign-in. Hirao found it; Gunduz reproduced it in a test. Now the token that is checked is the token that is sent.
  - RF-126 part 1: running saves, Health reads, sync and exports finish or are cut off before another account's sign-in, and the app's stores stay closed while the phone's data belongs to someone else.
  - Merged before part 2 on Hirao's advice. Until part 2, four states are worse than before when testing with two accounts on one phone; they are listed in #501.
  - Also adds RF-129 (below).
  - Reviews: Gunduz, Hirao and Malik approved after changes; Malik added 16 tests. Merged (bbe7c95).
- **#502 (Kataoka):** status after #498-#501. Merged (6467621).

**Merged 23 Dec: #503-#508.**
- **#503 (Seima):** the texts for the RF-126 and RF-129 screens, in EN, AZ and JA. Reviewed by Dr. Fatima. Merged (9e39c80).
- **#504 (Halimat):** the design of "Your country" (RF-130) and of Family in a country where it isn't open. Adds RF-130. Reviewed by Dr. Fatima, Hirao. Merged (0caaab6).
- **#505 (Seima):** the texts for #504 and the Family tab, in EN, AZ and JA, without the ones that wait for counsel. Reviewed by Dr. Fatima. Merged (1425670).
- **RF-129 and RF-132 (#506, Gunduz):** fixed. "Delete my health information" runs once on the server, and an old waiting deletion can't delete data added after a later one. Also a 60 s limit for `export-data` and `delete-account`. Reviewed by Hirao, Malik, Dr. Fatima. Merged (d235467).
- **RF-131 (#507, Gunduz):** fixed. A sync that is running during a deletion can't bring deleted records back. Adds RF-134 and RF-136. Reviewed by Hirao, Malik. Merged (d42eba4).
- **RF-126 part 2, RF-133 and RF-137 (#508, Sulaman):** fixed. Malik ran it twice on the iPhone simulator: nothing blocks it (results under Open follow-ups). Reviewed by Hirao, Halimat, Malik, Dr. Fatima. Merged (39dee40).
  - RF-126: on a phone with another person's data, only the "other account" screen, sign-in and Need help open.
  - RF-133: on iPhone, app lock now covers an open check-in or dialog.
  - RF-137: no more black screen when the account was deleted on another phone.
  - Adds RF-135, RF-138 and RF-139.
  - One of its tests failed every morning from 04:00 to 11:59. The app was right; the test is fixed in #509 (RF-144).

**Merged 23 Dec (later): #509-#513.**
- **RF-144 (#509, Sulaman):** fixed. The test that failed every morning now gives the same result at any hour.
- **#510 (Kataoka, Hirao, Dr. Fatima):** the launch date proposal, the scope and the estimates.
- **RF-146 (#511, Sulaman):** fixed. The app offers "An alcohol-free day" only after 7 days of drinks answers, with drinks on fewer than 6 of them. RF-147 closes a gap that is left: drinks logged in "Snap or say".
- **RF-140 and RF-148 (#512, Sulaman):** fixed. After a deletion or sign-out starts, links and reminder taps can't open the old data. While "Keep my account" waits, "Try again" can't delete the account.
- **RF-127, PR H (#513, Gunduz):** fixed. A new install saves its country and the version of the health agreement, so its health data can sync. A hosted server still refuses it until the 1.0 texts are signed.

**Merged 23 to 25 Dec: #514-#541.** By finding; details are in the [register](review-findings-2026-12-05.md). #536 is the design for small screens (RF-174 to RF-176), #537 the results of simulator run 1 with the test switches (RF-142 verified), #541 the lawyer question L16 (RF-181).

- **Deleting and signing out:**
  - "Try again" works after a failed delete on the phone (RF-139, #514), and the person always sees the failed screen (RF-145, #535).
  - An old "deleted" flag can't change the sign-out text (RF-143, #535), and cancelling the unlock goes back to the right step (RF-150, #535).
  - Signing in on a new phone keeps the entries made before sign-in (RF-134, #520).
  - A delete reaches phones with health information off or paused (RF-161, #523; texts RF-162, #522). A "no" gets through while a delete waits (RF-136, #532).
  - An old answer can't come back after a delete (RF-160, #525; RF-165, #528).
- **Agreements:** change your country (RF-130, #521); "your score is paused" (RF-156, #526); fixed copies of every agreement text, release checks and the `team` build (RF-149, #534); the server refuses an AI "yes" given before a health "no" (RF-164, #525); a later "yes" from another phone arrives (RF-152, #523).
- **Meal photos:** no copy stays on the phone, and place, time and phone model are removed before sending (RF-158, #524).
- **Alcohol idea:** logged drinks count (RF-147, #518), also from another phone (RF-157, #529).
- **Health apps:** connect after setup (RF-154, #527); steps only or sleep only works on Android (RF-155, #527).
- **Large text and layout:** RF-141, RF-142 and RF-167 (#531); RF-168 and RF-169 (#533); RF-173, RF-174 and RF-177 (#538); RF-179 and RF-180 (#540). "Need help?" shows sooner on a slow start (RF-135, #530).
- **Export:** the iPhone share sheet closes when the account changes (RF-138, #539), and an open export ends when another phone deletes the health information (RF-178, #539).
- **Malik's four iPhone SE simulator runs (24 Dec):** all checks of the app passed in the [last one](../qa/manual-run-2026-12-24-run-4.md). Not run: a real iPhone, Android, VoiceOver, TalkBack, and two phones with a real server.

### Before any build leaves the team

| What | Who | Time |
|---|---|---|
| ~~#508 merged~~ | Sulaman, Malik | Done |
| ~~RF-127, PR H (#513)~~ | Gunduz | Done |
| ~~RF-140 (#512)~~ | Sulaman, Malik | Done |
| ~~RF-130 (#521)~~ | Sulaman | Done |
| ~~RF-138 (#539)~~, in the simulator. The real iPhone is RF-185 | Sulaman, Malik | Done |
| **RF-166:** can Android's share sheet still give out the export after the account changes? If yes, it becomes P1 and is fixed before any Android team build with real personal data | Malik checks, Sulaman | Check 0.25 day. A fix, only if the fault is real: Sulaman 2 days (worst case 4), Malik 0.75. Needs an Android phone or emulator; Android testing is on hold (item 18) |
| **On a real iPhone:** call buttons show and work while the app is locked; Messages opens; VoiceOver; the oldest iPhone we support | Malik | Waits for founder items 1 and 3 |
| **Full G1 run** | Malik | Waits for the founder's "go", item 2 |

**Preview and production builds are refused until all of these are done:**

| | What | Who | Waits for |
|---|---|---|---|
| a | **All 4 self-harm phrase lists signed** (EN, AZ, JA, RU). All are still drafts; AZ, JA and RU also need a native reviewer | Advisors, reviewers, Dr. Fatima | Founder items 6, 7 and 8 |
| b | **8 `healthNumbers.*` texts per language** checked | Physician, Dr. Fatima | Founder item 8 |
| c | **A real support email address** | Founder | Founder item 10 |
| d | ~~**3 links that opened "not built yet"**~~ | Sulaman | Done: all are hidden (RF-192). They come back with their screens |
| e | **G3 passed** (server delete, backups, restore). Only for builds with sign-in | Gunduz, Malik, Dr. Fatima | Founder item 13 first |
| f | **Every health agreement at 1.0**, for all six countries in the app (RF-149). With a server, the AI agreement too, with the real AI company's name | Counsel, Dr. Fatima, Seima, Gunduz | The lawyers (items 4 and g); the AI company (item 9). Fewer countries needs "closing countries" built first |

**Builds for the team only** use the `team` profile: not TestFlight or Google Play, but iPhones registered one by one and an APK for Android ([how](first-testflight.md)). It isn't stopped by a missing 1.0 text. A "yes" given in it is a test and isn't consent. Decision 42 spoke of TestFlight, so **the founder's yes to a team build without it is still needed** (item 30).

**Every EAS build, the team one too, needs the company bundle ID** (founder item 1).

**The 3 links (Kataoka, 23 Dec; history since 26 Dec).** All three are hidden now (RF-192), and the [feature plan](feature-plan-2026-12-26.md) says when each screen is built. None goes on the allowed list: a "not built yet" screen must not reach a tester. When a link is hidden, its entry in `notBuiltTarget.ts` goes too, or the release check still refuses the build. Days are Hirao's rough estimates; Sulaman confirms the dates.

| Link | Decision | Why | Who, by when |
|---|---|---|---|
| **See Plus** (the AI limit sheet, and the Plus line in the weekly review) | **Hide both** until the paywall (F14) is built. The limit text also loses "or get up to {paidCount} AI logs a day with Plus". The free limit stays, and people can still choose the foods | We can't offer something nobody can buy. Decision 42: no paywall in the first beta. Decision 60: subscriptions wait for the developer accounts | Text signed and translated by about Tue 5 Jan: Halimat, Dr. Fatima, Seima. Hide: Sulaman, 0.5 day, Fri 8 Jan |
| **Connected data** ("Check settings" on Home and in Activity) | **Hide the link now, build the screen before launch.** Until then the test guide says how to check step access | The screen is Version 1 (F6), but it needn't hold up the first builds | Hide: Sulaman, 0.5 day, Fri 8 Jan. Test guide: Malik. Build spec: Halimat, about 1 day, Fri 15 Jan. Build: Sulaman, about 3.5 days, right after Areas to add. Check: Malik, 1 day |
| **Areas to add** ("Add now", and Home's card while the score is building) | **Build it.** Until Connected data is built, Activity is left out of the card, the list and the count, because without "Check settings" it has no button. Its area page says in text how steps arrive | Someone with fewer than 6 areas has no score, and this is how they get one. The build spec is ready (RF-40); Halimat confirms the Activity change | Sulaman, about 5.5 days, two PRs (entry screens first), after the safety and privacy work. Malik, 1 day. It likely fits before a 1 February beta; Kataoka decides on 15 January. If it doesn't fit, or the beta stays on 18 January, it comes in an update during the beta, and the invitation asks testers to answer every setup question. Dr. Fatima and Seima: the new texts first |

### Before anyone outside the team

**This is the beta checklist (25 Dec).** Every line must be true before the first person outside the team gets the app. The code for RF-134 to RF-136, RF-139, RF-141 to RF-143, RF-145 to RF-149, RF-154, RF-155, RF-157, RF-158, RF-161, RF-162, RF-164, RF-165, RF-167 to RF-169, RF-174 and RF-177 to RF-180 is done. What is left:

**1. Before the first outside build: checks on real phones.** They need the Apple account, the bundle ID and an iPhone, and two Android phones (founder items 3, 1 and 18).

| | What | Who | Needs |
|---|---|---|---|
| [ ] | **MT-BE-13 (P0): no photo file stays, and no place is sent.** On a real Android phone and a real iPhone. Watch step 5 (RF-163) | Malik | A local test server, and `mitmproxy` and `exiftool`, which aren't installed: the founder's OK first (item 31) |
| [ ] | **RF-185, part 1 (P1):** the export share sheet on a real iPhone (AirDrop, Mail, Messages, "Copy", a slow share) | Malik | An iPhone, two accounts and a server |
| [ ] | **RF-166:** Android's export share sheet | Malik, Sulaman | An Android phone |
| [ ] | **MT-PRIV-10 and MT-PRIV-11, and the failed-delete screen (RF-145):** at a cold start, with app lock on, and with Need help over the check-in. Again whenever the delete code changes | Malik | Both phones |
| [ ] | **Deletion test:** delete while offline, sign out, delete the app, install it again, sign in. **Expected:** on iPhone the waiting deletion is sent after signing in again. On Android it is lost and the server's copy comes back, as the sign-out text says. If iPhone doesn't do this, the result goes to Dr. Fatima | Malik | Both phones and a server |
| [ ] | **RF-151:** on Android, with Need help open over another screen, press Back. Need help stays open with its phone numbers, and its arrow closes it. If not, RF-151 becomes P1 | Malik | An Android phone |
| [ ] | **RF-155:** connect Health Connect with steps only and sleep only. Watch for a crash when its own screen opens | Malik | An Android phone |
| [ ] | **RF-88 and the call buttons:** VoiceOver and TalkBack on the self-harm help sheet | Malik | Both phones |

**2. Before the beta: build and test**

| | What | Who | Time |
|---|---|---|---|
| [ ] | **RF-186 (P1):** VoiceOver reads short messages such as "wasn't saved". Also TalkBack, and the kept space on the agreements (RF-179). **Built** | Malik on real phones | 0.5 day |
| [ ] | **RF-172 (P1):** the AI agreement's version names the country. Before the AI text becomes 1.0 | Gunduz | 1.5 days |
| [ ] | **Closing countries:** if the beta has fewer than six countries, the app must be able to close the others. Without it the release check refuses the build | Halimat and Dr. Fatima (design and words by Fri 8 Jan), Gunduz by Fri 22 Jan, then Malik | Gunduz 2 days (worst case 3.5), Malik 0.5, Halimat 0.5, plus texts from Dr. Fatima and Seima |
| [ ] | **RF-159 (P1):** two-step sign-in and the member lists checked, with a written record | Founder first, then Gunduz | 0.5 day |
| [ ] | **MT-BE-14 (P1):** no small picture in an image cache, no copy in the gallery | Malik | Real phones, two Android brands |
| [ ] | **RF-185, part 2:** a health deletion from another phone, with a real server. Before outside testers use accounts | Malik | Two phones, the hosted server |
| [ ] | **Two real accounts on one phone** (RF-126) | Malik | A real phone, the hosted server |
| [ ] | **The privacy policy inside the app:** the page that Health Connect opens on Android ("How Hale uses your health data"), the full policy text, and a link to it above the tick box of the health agreement on both phones. Preview and production builds must refuse while the text is missing; that check isn't built yet | Hirao (the page), Gunduz (the rest), Malik. Full policy text: the lawyers, Dr. Fatima, Seima | Hirao 2.5 days, Gunduz 1.5, Malik 1 ([feature plan, 2j](feature-plan-2026-12-26.md#step-2-health-data-and-health-numbers-started-27-december)) |
| [ ] | **The other work before the beta:** language choice, "hide weight" and "do you drink", kg and cm, "Email us" and the privacy policy, hiding what doesn't work yet, correcting a record by email, the hosted server, G1 and G3 | Sulaman, Gunduz, Malik | What is a feature is in the [feature plan](feature-plan-2026-12-26.md); the rest follows it ([next order](#next-order-25-dec)). Days are in the [estimates, section 6](launch-estimates-2026-12-23.md#6-all-the-work-and-how-the-totals-add-up) |

**3. Before the beta: texts, contracts and people**

| | What | Who |
|---|---|---|
| [ ] | **Every health agreement text is 1.0** for each open country and language, cleared by that country's lawyer. This also holds for testers without an account | Counsel, Dr. Fatima, Seima |
| [ ] | **The AI agreement is 1.0 and names the real AI company,** if AI reading is in the build. No `{AI_VENDOR_NAME}` on any screen | Founder (item 9), counsel, Dr. Fatima, Gunduz |
| [ ] | **No outside tester starts with an old agreement,** on the phone or in the account: no `0.x` answer, and no old answer ending in `-default`. They start with a new install and a new account | Malik, Gunduz |
| [ ] | **The invitation tells testers: log on one phone only.** With two phones the app can still wrongly offer "An alcohol-free day" (RF-157, accepted by Dr. Fatima for the beta only) | Kataoka |
| [ ] | **The physician knows the RF-157 limits** and decides on them with D4 | Dr. Fatima |
| [ ] | **Advisors and native reviewers have signed** the self-harm lists, the scoring values and the texts | Items 8, 7 and 6 |
| [ ] | **Contracts and privacy paperwork** are signed, and the support mailbox has a backup person | Items 26, 22 and 27 |

**Accepted for the beta (Dr. Fatima):** RF-181 to RF-184 and RF-187. They must be fixed before the public launch.

The other launch needs (advisors, lawyers, licences) are in the [founder list](#founder-list-20-dec-2026).

### Small fixes before launch

These don't hold up the beta (Kataoka, 23 Dec). Dr. Fatima agrees for RF-151, if Malik's next Android run, before anyone outside the team gets the Android app, shows that Need help stays open with its phone numbers and that the arrow closes it. If Back hides Need help or someone gets stuck there, it becomes P1 and is fixed before the beta.

| What | Who | Time |
|---|---|---|
| **RF-151 (P2):** on Android, Back can act on the screen under Need help. The arrow on Need help works | Sulaman | 0.5 day |
| ~~RF-150 (#535) and RF-152 (#523)~~ | Sulaman, Gunduz | Done |
| **RF-153 (P2):** a reminder already showing stays after a deletion or sign-out. Also before the quit plan or cheer notification is built | Sulaman | 0.25 day |
| **RF-163 (P2):** "Take a photo" can stop working until the app restarts. MT-BE-13 step 5 shows if it is real | Sulaman | 0.25 day for the double tap; worst case 2 with the camera fault |
| **RF-170 (P2):** Me shows "Off" for AI reading while it is only paused | Sulaman, after RF-172, then Malik | 0.5 + 0.25 days |
| **RF-171 (P2):** long dialog titles break at large text, and nothing shows that a dialog scrolls | Sulaman, then Malik | 0.75 + 0.5 days |
| **RF-175 (P2):** Continue in the weekly review can pass a question the person never saw. **Built** | Malik, simulator check | |
| **RF-176 (P2):** the field being typed in can be out of view. **Built** | Malik, simulator check | |
| **RF-181 to RF-184 (P2):** export and deletion details; RF-183 with its texts on the screens. **Built, apart from the part of RF-181 that waits for counsel.** RF-183 also gets a shorter "still on this phone" text without its last sentence, for when a health deletion may still be waiting (Hirao, 25 Dec) | Gunduz | The short text: 0.5 day (worst case 0.75). The part of RF-181 that waits for counsel: 0.25 (worst case 1.5), Malik 0.25. The rest: no estimates |
| **RF-187 (P2):** leave "Copy" out of the iPhone share sheet. Needs a new native build and the export cases again | Sulaman, then Malik | 0.25 + 0.5 days |
| **RF-157, the known gaps:** close them, or decide again with the physician (D4) | Dr. Fatima, Hirao | After the beta starts |
| **RF-165, the quit plan check** | Gunduz | 0.1 day |

### Team notes: deleting health information

- **After you sign out or delete your account** (Dr. Fatima): "After you sign out or delete your account, close the app fully and open it again. If you still see your information, tell Malik."
- **Alcohol, until your build has the RF-147 and RF-157 fixes (#518 and #529)** (Dr. Fatima): "If you drink every day, don't choose 'An alcohol-free day' in the app. Talk to a doctor before stopping or cutting down suddenly, even for a day." Also with those fixes: log on one phone only.
- **Meal photos, until your build has #524 (RF-158)** (Dr. Fatima): "Copies of the photos you use for AI reading stay on your phone for now, in the app's temporary storage. "Delete my health information", deleting your account and signing out don't remove them. Only deleting the app does. Until the fix, please photograph only food and drinks: no people, documents or lab reports." Deleting the app also removes entries that haven't synced yet.
- **Before you give your phone to someone else** (Dr. Fatima, 25 Dec): "Delete the app before you give your phone to someone else. If you used Delete my health information, first open the app, signed in and with an internet connection, and sign out there. If the app says your health information is still in your account, tap Try again until that message is gone. Then finish signing out and delete the app." The part after the first sentence only matters in builds with accounts.
- **On a phone connected to a hosted server, health information turns off with #513.** This is expected: the app still has the test version of the health agreement (0.1), and the server accepts only 1.0.
- **Don't install an older build over one that has #513.**
- **If you used "Delete my health information" before the RF-131 fix (#507)** (Dr. Fatima): deleted records may be back on your phone, on your other phones or on the server.
  1. Update the app on all your phones first.
  2. On one phone that is online, use Delete my health information again.
  3. Open the app on your other phones and let them sync.
  4. Check that the old records are gone on all of them. Reinstalling alone doesn't fix this.
- **Until your build has #520 (RF-134)** (Dr. Fatima): "If you ever used Delete my health information, sign in before you add anything on a new phone."
- **Builds from before #506 can't delete health information on the new server.** Update the app first.
- For a hosted project with invented data only, resetting that data is enough.

<a id="next-order-23-dec"></a>

<a id="next-order-25-dec"></a>

### Next order (27 Dec)

**The order, owners and dates are in the [feature plan](feature-plan-2026-12-26.md).** It replaces the 25 Dec order, which put the beta and real phones before most features. In short:

| Step | Likely | Late |
|---|---|---|
| ~~1. Areas to add, language choice, RF-210, reminder settings, profile~~ | Done 27 Dec | |
| 2. Workouts, weight, blood pressure, health numbers, alcohol questions, blood pressure rule | Sat 2 Jan | Fri 8 Jan |
| 3. Progress and Extras | Tue 5 Jan | Tue 12 Jan |
| 4. Subscriptions with a stand-in store | Thu 7 Jan | Sat 16 Jan |
| 5. Family (from here not recalculated yet) | Mon 25 Jan | Tue 16 Feb |
| 6. Lab photos | Tue 26 Jan | Wed 17 Feb |
| Full check, then real phones | Thu 28 Jan | Tue 23 Feb |

**The founder said yes to both open parts of step 2 (27 Dec):** our own alcohol questions (decision 97) and the rule for readings (decision 96). Both are for team builds only. Preview and production builds refuse until the outside signatures are there.

**After the features, before outsiders:** the hosted server and restore test (G3), closing countries, correcting a record by email, G1, and the [beta checklist](#before-anyone-outside-the-team). The server can start as soon as the staging password arrives (item 13).

**Never dropped to save time:** the health, safety and privacy lines of the beta checklist.

**Gunduz in `apps/mobile`:** only for the list in the [scope page, section 6](launch-scope-2026-12-23.md#6-hiraos-other-three-questions), plus his PRs in the feature plan (Kataoka, 26 Dec). Sulaman reviews, and they never work in the same file at the same time.

<a id="february-plan-18-jan-to-12-feb"></a>

### February plan (replaced)

Replaced on 26 December by the [feature plan](feature-plan-2026-12-26.md). There is no 15 February store submission any more.

### Register, environment and follow-ups

**RF-110 (Family tab dot) waits for the F10 build.** The spec says it ships with the Family tab, which is still a placeholder on main. Coordinator's decision: no partial build. #495 gives it its design; it stays open until it is built.

**Simulator finding (21 Dec, iPhone 17, AZ 200%):** a fresh user's building card is about 140 px shorter than the loading card. The card only shrinks, so no fix is needed (recorded in #481).

**Open:** #415 (Dependabot, Health Connect), on hold until Android testing resumes; the founder said to test only on the iPhone simulator for now.

**Register (27 Dec, after #587):** 230 rows: 11 verified, **158 fixed, 16 partly fixed**, 4 done by founder decision, 3 in progress (RF-04, RF-23, RF-85), 0 in PR, **37 open**, 1 closed (line 9 of the [findings register](review-findings-2026-12-05.md)). When each open row is fixed: [feature plan, section 4](feature-plan-2026-12-26.md#4-open-findings).

**Register, 21 to 23 Dec (up to #513, history):** RF-113 moved to partly fixed; RF-114 (#469), RF-116 (#475), RF-117 (#476), RF-118 (#479), RF-119 (#480), RF-120 (#482), RF-121 (#485), RF-122 (#486), RF-123 (#490), RF-124 (#492), RF-125 (#496) and RF-128 (#501) added and fixed; RF-115 added (#471) and fixed (#474); RF-126 added (#496) and fixed (#501, #508); RF-129 added (#501) and fixed (#506); RF-131 (#507), RF-132 (#506), RF-133 and RF-137 (#508) added and fixed; RF-127 added (#499) and fixed (#513); RF-140 added and fixed (#512); RF-141 to RF-143 added, open; RF-144 (#509), RF-146 (#511) and RF-148 (#512) added and fixed; RF-145, RF-147 and RF-149 to RF-154 added, open; RF-139 moved from P2 to P1.

**Three open rows that wait for something else:**
- RF-59 (AZ number format): AZ reviewer's answer, then Sulaman's `{steps}` placeholder, then a device check.
- RF-96 (package upgrades): Hirao, one upgrade per PR after the sprint (ends 24 Dec). The undici upgrade must recheck #492's fake Dispatcher.
- RF-110 (Family tab dot): waits for the F10 build (above). Sulaman builds it with the Family tab, from the design in #495.

RF-113 (snapshot writer follow-ups) stays partly fixed: done 1-4 and 7-14 (#421, #459, #460, #462, #465, #466, #472); the score card height follow-up is done (#468). Item 5 no change now; item 6 is watch only.

**Environment:**
- **GitHub Actions runs again since 27 Dec:** four jobs for every pull request. Read their results before every merge, and still run the local checks (see "How to work" below).
- Xcode updated to 27.3 on 20 Dec. The licence had to be accepted with `sudo`, and the simulator service restarted once.
- The iOS dev client was rebuilt after `expo-secure-store` 58.0.4 and `expo-sqlite` 58.0.19; an existing encrypted install opened with no reset.

**Open follow-ups:**
- **New, 25 Dec:**
  - Lawyer files (attachments A to D and the three question lists): **ready (26 Dec).** The founder sends them by Mon 4 Jan, with the short note about the name Hale. RF-189 follows later as an addition: Kataoka, Dr. Fatima.
  - Batch 22 with the new photo and export-file lines (RF-183): Seima, after Halimat's and Dr. Fatima's check.
  - Two Maestro flows (`snap-voice-confirm-edits`, `snap-voice-not-understood`) fail because of the flows, not the app. The plain "hide keyboard" step is also in `weeklyreview-questions`, `snap-fake-scenarios` and `subflows/snap-say`: Malik, running.
  - Japanese words that break at 200% (`me.connectHealth.title`, `me.connectHealth.next`, `onboarding.consent.connectAppleHealth`, `onboarding.consent.connectHealthConnect`) go on Seima's 200% review list. No joiners before Malik's VoiceOver check. Doesn't block the beta.
  - With a screen reader on real phones: focus lands on the title after a cancelled unlock (RF-150), and the "Tick the box" message is read out (RF-169; if so, Halimat corrects snap-confirm 15.2): Malik.
  - When purchases are built: the line about the store plan must also show on the welcome screen after a deletion that failed first and finished later (Hirao, RF-145): Sulaman.
- **From Malik's two iPhone simulator runs for #508 (23 Dec).** Both are done, and nothing blocks #508. Passed: sign-out and account deletion with a real wipe, "Delete my health information", and the busy states. New rows: RF-140 to RF-143 (above). Smaller points:
  - Development builds showed "POP_TO_TOP was not handled" when Need help closed during a restart. Home still opened. It didn't come back in run 2, but stays on the list: Sulaman.
  - At 200%, "Loading…" pushes "Need help?" below the edge on "can't open right now". Check it with RF-135: Halimat.
  - Japanese line breaks: "To-the-100" and "スマートフォン" at 200%, and a lone "ん" in the "can't open" title at the default size: Seima, Halimat.
  - Maestro now works on the iOS simulator. Correct the E1 note in `docs/qa/e2e.md`: Malik.
  - **Still not tested:** a real server session, two real accounts, a deletion from another phone, and a real iPhone: Malik.
- On the next Android run: Back on Need help closes only Need help, also over the delete and sign-out screens (RF-148, seen only in Jest): Malik.
- Run the two #452 trend flows with Maestro on a device once Java and Maestro are available: Hirao.
- The sleep `assertNotVisible` patterns fixed in #451 are English-only (Hirao's #451 note): AZ/JA equivalents when those flows get localised asserts: Malik.
- When Android testing resumes: Malik measures Home on a 360×800 Android phone, with the review day outside the baseline week, to see whether the focus card title stays above the fold after #456. Halimat's written fallback: 2 pt gap, line height 1.3.
- Native JA check on a device at 200%: the word-joined day counts (stepsDays with a 5-digit count, quitPlan.freeDays, with VoiceOver) and the JA counters left alone (home.focus chip, food and alcohol status lines); JA "170 cm" or "170cm" (Seima's #448 review): Seima.
- Native AZ check at 200%: alcohol, active-minutes and push-ups status lines: Seima.
- Japanese phrase breaking: decided 20 Dec, no BudouX in Version 1; hand-placed word joiners stay ([architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao)). Follow-ups: ~~Halimat corrects the design specs that promise phrase breaks from `lineBreakStrategyIOS="standard"`~~ done (Halimat, #461); Sulaman adds Android `wordBreak="auto-phrase"` after the RN upgrade that brings it (Hirao tracks under RF-96); Seima's 200% review lists split words (key, screen, text size, where it broke) and a native Japanese reviewer confirms which read badly before joiners are added; Malik's joiner check (below); Hirao spikes a build-time BudouX script only if more than about 10 bad splits are confirmed.
- Malik checks that JA VoiceOver reads the word joiners correctly (TalkBack when Android resumes): about 0.25 day.
- The order of the next work is under [Next order](#next-order-25-dec).
- AZ and JA for Family and "Your country" are drafts in the app (#505). They still need native review: batch 18 (with batch 17 rows 111-113) first, because "Your country" ships before Family, then batch 17. Both are in the [send list](../localisation/batch-register.md#what-the-founder-can-send-now) (founder item 7). The Family texts marked "for counsel", the sharing consent included, are not translated until counsel answers. Owner: Seima.
- **Delete my health information, first line for signed-out people** (`me.privacy.deleteHealth.intro`): "Your account stays" isn't true for someone who never had one. Dr. Fatima's new line: "If you have an account, it stays. You can keep using the app." Halimat agrees. Seima checks AZ and JA; one small PR, with `other-screens.md`. For counsel, like the other deletion lines.
- Export: when the server part times out, the screen doesn't say that part is missing. Later. Owner: Halimat (text).
- Phone check: press Cancel during an AI read on a slow connection (Malik, from #501).
- ~~RF-126 part 2: Sulaman~~ done (#508). ~~RF-129: Gunduz~~ done (#506).
- ~~The RF-126 texts and the RF-129 sentence in AZ and JA: Seima~~ done (#503).
- ~~A time limit for `export-data` and `delete-account`: Gunduz~~ done (#506).
- ~~F10: the text for "Family isn't open in your market": Halimat, Dr. Fatima~~ done (#504, #505).
- F10, Dr. Fatima: a compliance PR, still to do (not part of #499).
- RF-128: if a team phone has switched accounts against a hosted project, its test data may be mixed and must be reset (Dr. Fatima's ruling, in the RF-128 row). Gunduz checks before staging is used.
- **For counsel, before F10 leaves the team** (Dr. Fatima prepares): the sharing consent text (version 0.1 until cleared), the health consent 1.0 text with optional buddy sharing, the new line on Delete my account, and the questions in section 9 of the [F10 plan](../architecture/f10-family-plan.md#9-privacy-ruled-and-for-counsel). Family stays off in any market counsel hasn't cleared.
- **For counsel, the delete wording** (Dr. Fatima): entries made on a phone that wasn't signed in when the deletion ran elsewhere stay there. Can "your other phones" be read as covering them too?
- F10: the founder picks the web address for invite links ([founder list](#founder-list-20-dec-2026), item 23). Not urgent; building can start without it.
- RF-96 upgrades start after the sprint ends on 24 Dec. Owner: Hirao.
- ~~RF-126: the architecture 5.3.3 note: Hirao~~ done (#500).
- ~~F10 PR 1, the first server part: Gunduz~~ done (#498).
- ~~F10: the build spec and the spec edits from the #494 review: Halimat; Dr. Fatima signs the English~~ done (#499).
- ~~F10: check that a database owned by another account (`otherAccount`) never leaves a user on Home: Malik~~ done (RF-125, #496).
- ~~F10: the cheers-call design and a local buddy-status signal: Hirao~~ done (#495).
- ~~Architecture 5.3.2 still describes the old rekey order: Hirao~~ done (#478).
- ~~Set `testTimeout: 30_000` once in the mobile jest config: Malik~~ done (#484).
- ~~iOS 26 Maestro: the consent checkbox `checked: true/false` fails on iOS: Malik~~ done (RF-122, #486).
- ~~Check the allow-path points with `onboarding-happy-path` on the iPhone simulator: Malik~~ done (#488).
- ~~Quit-plan reload after `ready`: Malik confirms Home doesn't blank or flash~~ done (#489, a test; no new row).
- Run `onboarding-happy-path` on Android when an emulator run is next. Owner: Malik.
- Watch: Hirao's #474 nit, the second Don't Allow retry has a tiny window where it could hit our consent button. It can only make a run fail, never pass falsely. Stays on watch. Owner: Malik.
- On his next device run: one AZ 200% frame on a 360 dp phone of the score card's failed state with "Try again" (RF-123, Halimat's #490 note). Owner: Malik.
- Optional, later: separate screen-reader labels for the two "Try again" links ("Try again, score" / "Try again, today") for when both cards fail at once (Halimat's #490 note). Owner: Seima.
- On the next React Native upgrade, re-check that the checkbox accessibility words are still English-only (Sulaman's note on `WITH_FBI18N`, #486). Owner: Sulaman.
- Android could take the same `__expo_*` dev-client flags as iOS (#479) when Android testing resumes (Sulaman's note). Owner: Sulaman.
- ~~Hirao's #480 nits (`latestRow` query, erase listener, stored total after a scoring update): Sulaman~~ done (RF-121, #485).
- iPhone simulator check, 21 Dec (iPhone 17, main 7ebde55): the waiting line ("First comparison after your review on Saturday") is whole in EN, JA and AZ at 100% and about 200%. EN 100% on a cold start found RF-117 (above); the fix was checked with the same burst. Still to do on main after #476: JA and AZ at 100% and 200%, VoiceOver, dark mode and Reduce Motion (Malik).
- ~~Maestro on iOS: the Expo developer menu covers onboarding's Skip buttons: Malik~~ done (RF-118, #479).
- When a v2 scoring config ships: add it to `scoringConfigHistory` in the same PR (owner of that PR); Seima writes the scoring-update items for What changed on How your score works and Why your score moved (`scoreInfo.change.updated`, `progress.why.change.updated`, "Scoring updated on {date}.") and the release notes (`scoreChanges.<version>.<n>`).
- #468 leftover: in AZ at 200% the real status line can wrap to one more line than the invisible copy (the card grows by one line, never clips). Seima gives the longest real line per language for the copy.
- Halimat's optional idea (use the last known status to decide whether to keep the "See why" room): **Kataoka: later.** The card already never grows; guessing from an old status adds a wrong-guess case for a small gain. Revisit after Malik's #476 run.
- `profile.copyEdited` holds profile answers until the first full pull: open exception in compliance 3.4; Hirao.
- Native review of every AZ/JA string marked NEEDS NATIVE REVIEW (the #424 and #425 drafts included).
- VoiceOver three-finger scroll check.
- #415 (Dependabot) on hold (above).

**Founder items:** see the [Founder list (20 Dec 2026)](#founder-list-20-dec-2026) below.

<a id="founder-list-18-dec-2026"></a>

## Founder list (20 Dec 2026)

**Actions only the founder can take.** Rebuilt on Sun 20 Dec from the 18 Dec list ([archived](status-archive.md#founder-list-18-dec-2026-replaced-20-dec)), the decisions log (no founder decision since 87) and the batch register. Nothing new is recorded as done since 18 Dec, so every date up to 18 Dec is now **overdue**; nothing is dropped. An item we can't tell about is under "Still live?". When you do one, write the date in the last column (T-SP10). Item numbers stay the same, because register rows and minutes use them.

**What to do next (26 Dec).** The 1 February beta is no longer possible, but these dates stay: advisors and lawyers need weeks, and that can run beside our building. Still open in the [feature plan, section 5](feature-plan-2026-12-26.md#5-what-only-you-can-decide): the three setup questions (Wed 30 Dec) and the new dates (Mon 4 Jan). First, by **Mon 28 Dec**: items 7 and 6. Then, by **Mon 4 Jan**: item 8, the two advisors, matters most; then the lawyers (4 and g), the beta countries (29), the support address and the two web pages (10), company details (a), the bundle ID and accounts (1, 3, 14, 9, 13), and two-step sign-in (32). By **Fri 8 Jan**: the contracts (26) and the meal photos (b). By **Fri 15 Jan**: two Android phones (18), the "go" for G1 (2) and the backup person (27). **The lawyer files are ready:** send them by Mon 4 Jan. **Decision 88 already answers A and B** (Kataoka's reading): Family and lab photos stay in Version 1. **C is answered** (decision 97). Only D, the new dates, is still open.

*25 Dec: items 29 to 32 are new. Nothing new is recorded as done.*

### 1. Dated, soonest first

| Item | What | Why it matters | By | Sent / done |
|---|---|---|---|---|
| 3 | **Apple developer account**; tell Kataoka when active | No iPhone build on a real phone, no VoiceOver on a device, no TestFlight | Thu 10 Dec, **overdue** | |
| 1 | **Company bundle ID and EAS organisation** (decision 43); add Hirao and Sulaman | No EAS build on any phone; `eas init` waits | Fri 11 Dec, **overdue** | |
| 5 | **Later: send the WHO-5 licence email** ([licence requests](../compliance/licence-requests.md)) | The monthly wellbeing questions stay off in every build until we have the written permission. The AUDIT-C email is no longer needed (decision 97, Dr. Fatima, 27 Dec) | At least 3 months before we want the wellbeing questions on | |
| 6 | **Send the Russian reviewer message** (#205, decision 66) | The Russian self-harm list can't be checked without a reviewer | Fri 11 Dec, **overdue** | |
| 4 | **Hire the Azerbaijani lawyer** (decisions 30, 49). Hire now and send the lawyer pack; **it is ready (26 Dec)** | Hosting, the real backend, the 1.0 texts and the beta wait on the lawyer's advice | Sat 12 Dec, **overdue**. For a 1 February beta: Mon 4 Jan | |
| 8 | **Sign the mental-health and physician advisors** (decisions 38, 70, 86) | No advisors means no outside tester and no 18 Jan beta | Fri 18 Dec, **overdue** | |
| 7 | **Send AZ/JA native-review batches 5-7, 10 and 12-21**, with the reviewer brief (batch 1, section 1 only) and the glossary. **Everything to send, and what to leave out, is in one [send list](../localisation/batch-register.md#send-now-by-mon-28-dec).** Batch 18 first; batch 21 row 18 matters most. **Left out:** batch 6 section 9; 7 row 18 and question S3; 13 rows 23-30 and section 6; 16 row 6; 17 rows 110 and 115; 21 row 13 and question 3; batch 4 completely | AZ/JA text and self-harm lists must be signed by about 15 Jan | **Mon 28 Dec** (was Fri 18 Dec) | Reviewers contracted 16 Dec |
| 9 | **The AI model and the Google Cloud account** (Vertex AI, decision 46). Which company and model do we use? | AI meal reading has never run on the real service. The AI agreement must name the real company before anyone outside the team can say yes | Fri 18 Dec, **overdue**. For the beta: Mon 4 Jan | |
| 10 | **A real support email address** (RF-31; decision 78 mailbox) **and two web pages: the privacy policy and the terms of use** | Help and contact in the app opens all three. Preview and production builds refuse while one of them is missing or a placeholder; email deletion needs the address. The final page texts come from the lawyers | Fri 18 Dec, **overdue** | |
| 13 | **Staging database password** to Gunduz, outside chat (decision 75) | Blocks the RF-19 hosted run, G3 restore, RF-107 staging email and the RF-98 key switch | Fri 18 Dec, **overdue** (see 17b below) | Project created 10 Dec |
| 14 | **Google Play developer account** | Closed test and store products (subscriptions) wait on it | Mon 4 Jan | |
| 20 | **Ask Japanese counsel for a quote** (decision 79), using Dr. Fatima's brief | The Japan launch decision on 15 Feb needs the cost and advice | Fri 8 Jan | |
| 21 | **Decide if Japan launches on 2 Mar** (decision 79) | Japan's store listing and strings depend on it | Mon 15 Feb | |
| 22 | **Launch paperwork:** DPIA, record of processing, DPO, EU/UK representatives, breach plan (compliance 11, items 4 and 16). Only appointing a DPO, if counsel says we need one, can wait for launch | The beta has real people's health data (Dr. Fatima, 23 Dec) | **Before the beta:** Fri 22 Jan | |
| 26 | **Contracts with the hosting and AI companies:** no training on our data, and the AI company keeps nothing (compliance 11, item 5). Hirao helps | No real person's data may go to them without one | **Before the beta:** start by Fri 8 Jan, signed by Fri 22 Jan | |
| 27 | **Name a backup person for the support mailbox** (decision 78) | Testers can ask us by email to delete or correct their data, and someone must always answer | **Before the beta:** Fri 15 Jan | |
| 28 | **If the beta includes Japan: ask Japanese counsel to clear the privacy policy and consent texts.** Item 20 asks only for a quote | No testers in Japan until the texts are cleared | **Before the beta:** ask by Fri 8 Jan, with item 20 | |
| 32 | **Turn on two-step sign-in** for Supabase, Google Cloud, GitHub, Expo, both stores and the support mailbox, **and choose the Supabase plan** (RF-159). Kataoka recommends Pro, which lets us require two-step sign-in | Our privacy text promises it. Gunduz checks it before testers' data arrives | Mon 4 Jan; each account as soon as it exists | |

### 2. 10-minute answers (only you can decide)

| Item | What | Why it matters | By | Answer |
|---|---|---|---|---|
| 29 | **Which countries are in the beta, and where do the first testers live?** Kataoka and Hirao recommend Azerbaijan and the UK, each only if its lawyer clears the texts by Fri 22 Jan. The EU comes next, the US and Japan later | It decides which lawyers must answer first, and which countries we must close in the app before the beta | Mon 4 Jan | |
| 30 | **Is a team build without TestFlight fine?** Decision 42 spoke of TestFlight. Kataoka recommends yes: iPhones are registered one by one, Android gets an APK | TestFlight and Google Play can't be used before the agreement texts are 1.0. The team can test weeks earlier this way | Mon 4 Jan | |
| 31 | **May Malik install two free test tools, `mitmproxy` and `exiftool`?** Kataoka recommends yes | They show that a meal photo leaves the phone without its place. That test (MT-BE-13) must pass before the first outside build | Fri 8 Jan | |
| 16 | **Should GitHub block a merge while one of the four checks is red or still running?** The pause this item was about ended on 27 Dec, so decision 83 isn't needed any more. Today GitHub shows the results but doesn't block. This is a GitHub setting | You removed this block on 12 Dec, when the checks were paused | Not urgent | |
| 17 | **Approve the usability thank-you**: about EUR 15 each, EUR 300 at most ([proposal](../design/usability-thank-you.md), decision 77). Kataoka recommends yes | Recruiting for 18 Jan must start before the holidays | Fri 18 Dec, **overdue** | |
| 2 | **"Go" for Malik's full quiet-evening G1 run** (decisions 50, 81) | Needed before any build leaves the team | Before the 18 Jan beta | |
| 23 | **Web address for Family invite links** (F10). Kataoka recommends the company's neutral domain, the same as the bundle ID (decision 43) | Invite links need an address; building can start without it | Not urgent | |
| 24 | **Confirm the draft agreements (version 0.1) on the staging server.** Dr. Fatima approves, on conditions: team members only, invented data only, no health app connected on a phone with real data, no real AI vendor, everything deleted when version 1.0 arrives. Ends then, or on 31 March 2027. Kataoka recommends yes | Without it, nobody can test health sync or sharing on staging. Production keeps refusing 0.1 | Not urgent; before the first staging test (after item 13) | |
| 25 | **Only D, the new dates, is still open** (27 Dec): [feature plan, question 4](feature-plan-2026-12-26.md#5-what-only-you-can-decide). Decision 88 answers A and B in Kataoka's reading, and decision 97 answers C. **The rest of this row is the old text.** Answer decisions A, B, C and D in the [launch date proposal](launch-date-proposal-2026-12-23.md). Family is part of A, so one answer is enough. The background: **can Family come in an update after launch?** You put it in Version 1 (decision 10) and chose the Family tab (decision 24). Kataoka recommends yes: launch without Family, hide its tab until it is ready (today it is an empty page), and sell only the individual plan at first, because people join the family plan through a Family invite. **What we gain:** time for beta bugs, subscriptions and health data, which the launch needs. **What we lose:** at launch nobody can invite family, and there is no $8 family plan. **If you say yes:** Sulaman hides the tab by Fri 15 Jan (about 0.25 day). **If you say no:** the launch moves to between mid-May and late July | There isn't time for everything before the 15 Feb store submission ([February plan](#february-plan-18-jan-to-12-feb)) | D: Mon 4 Jan | C: yes, 27 Dec (decision 97) |

### 3. External, waiting on someone else

| Item | Waiting on | Then you | Why it matters |
|---|---|---|---|
| 7 | Seima's re-check (batches 1-4) and Dr. Fatima's check (batch 8) | Send those batches | All AZ/JA text needs a native check before release |
| 8 | Advisor candidates' replies and Dr. Fatima's calls (decision 86) | Sign one advisor per role | Feeds item 8 above |
| 4 | The lawyer's advice, after hiring | Decide hosting (decision 30) | Production backend and launch date |
| 5 | WHO's reply, after the WHO-5 email | Forward the reply to Dr. Fatima | WHO-5 stays unlicensed and off until then |
| — | Seima's native legal readers (RF-05) and counsel on the dictation line | Send the text to the readers | Consent text in AZ/JA is not final until read |

### Still live? (we can't tell; please say which)

| | Item | Why it matters | Date it had |
|---|---|---|---|
| 17b | **Staging fallback:** no password is recorded by 18 Dec. Does staging move to the first week of January (status check decision 5)? Kataoka recommends yes | Staging still blocks the RF-19 hosted run, the G3 restore, RF-107's staging sign-in email and the RF-98 key switch; a January date gives them a plan | Fri 18 Dec |
| 18 | **2 Android test phones.** You said to test only on the iPhone simulator for now. Still wanted, and by when? | No take-home test (RF-85), SM1, TalkBack, Android half of RF-44, or Health Connect (#415) | Not set |
| 19 | **Rename one key in your own `apps/mobile/.env.local`** (or `.env`): `EXPO_PUBLIC_SUPABASE_ANON_KEY` → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, value `sb_publishable_...` from `supabase status` (RF-98). Done already? | Without it, a local build can't sign in or sync | Next time you build |
| a | **Data controller details** for the privacy policy (company, address, contact) | The policy has placeholders; counsel needs them (compliance 11, item 1). Testers must know who is responsible for their data | **Before the beta:** Mon 4 Jan |
| b | **First 50 meal photos** (with consent, no faces) | The AI accuracy test (bar 85%) can't run without them | Fri 8 Jan (decision 72) |
| c | **6-8 test phones**, incl. phones in Azerbaijan and Japan | Real-phone checks per market; item 18 asks for only 2 | Not set |
| d | **Hale name checks** (decision 45): AZ/JA native check, domain and handles, Malik's 5-second test | Hale stays a working name until they pass | Mon 7 Dec, **overdue** |
| e | **Trademark lawyer: 2-3 quotes, then hire** (decision 45) | A late name clash means new strings and store listings | Not set |
| f | **Google Cloud project** (Google sign-in, Android set-up) | Google sign-in on Android needs it | Not set |
| g | **EU, UK and US counsel:** hire them, then send Dr. Fatima's drafted questions; **the files are ready (26 Dec)** ([EU, UK and US list](../compliance/lawyer-questions-eu-uk-us.md); decision 49; compliance 11, item 2). **New, 23 Dec: question 34, Switzerland.** Is the EU health agreement enough there, what must the privacy policy add, and do we need a representative? | Consent, MHMDA and erasure wording for those markets need a lawyer. No testers in Switzerland until question 34 is answered | Week of 1 Dec, **overdue**. For a 1 February beta: Mon 4 Jan |

**Done (kept out of the list):** Docker on (item 15, 16 Dec); AZ/JA reviewers contracted (item 7, 16 Dec); Dependabot #313/#316/#317/#356 closed, and #390 closed (replaced by #414); oral nicotine is Coming soon (decision 76); brand: Hale is the working name (decision 41); required checks, physician budget, V1 cut and dates, scoring sign-off (decisions 69-73).

## Earlier (18 Dec 2026, evening)

**Merged 17-18 Dec: #374-#410** (all but #390), each after the local checks (GitHub Actions was paused then). By finding:

- RF-95 (#374): reminders use `core-scoring`'s 04:00 check-in day; the copy is deleted.
- RF-63 (#375): sign-off records in code and docs corrected.
- RF-76 (#376, #406): status trimmed and archived; the TODO owners table is generated and checked in `pnpm test`.
- RF-72 (#377): a live health reading must have a save time, on phone and server.
- RF-80 (#378): QA and PR docs say Actions is paused and list the local checks.
- RF-78 (#379): PRD 0.13.
- RF-104 (#380): the buddy view's 7 days follow the owner's check-in day.
- RF-53 follow-ups (#381, #382): Home, Day N and the review day count 04:00 check-in days.
- RF-67 (#383, #386): a buddy can leave a link; an ended link stays ended.
- RF-57 (#384): area detail shows the level pill and "What counts" with the score off.
- RF-71 (#385, #393, #398): one focus-week maximum in `core-scoring`, checked against the server; test caching fixed.
- RF-66 (#387): `mapLabValues` maps lab readings to stored readings (not wired to the lab card yet).
- RF-69 (#388): pgTAP files renumbered; `check-naming.sh` guards migration and test names.
- RF-55 (#389, #391): "Copy number" on phones that can't call, back arrow when pushed, "Police: {number}" label.
- RF-49 and RF-83 (#392, #395): founder list rebuilt; oral nicotine closed by decision 76 (PRD 0.14).
- RF-109 and RF-110 (#394, #396): tab labels capped at 1.2x so they are never cut; Family tab dot specified.
- RF-25 (#397): fixed; its review found RF-111.
- RF-84 (#399): AZ/JA `pillar.smokeFree.why` in the files; native review (batch 13) still due.
- RF-77 (#400, #403): all four story files closed; decision 59 note.
- RF-111 (#401, #404, #409): `sync_pull` reports held-back rows, so phone B's onboarding copy no longer overwrites A's quit plan.
- RF-56 (#402): focus detail loading skeleton, focus moves after Done/Undo, the save error takes focus.
- RF-112 (#405, #407, #408, #410): "Tell someone" focus idea dropped; `cravingPlan` only for vape-only and former users; an area with no fitting idea is never suggested.

**Also merged 18 Dec:** #412 (RF-96: Dependabot holds `*-expo` and `@expo/*` majors for the hand-planned Expo SDK upgrade), #413 (one shared screen-reader focus helper; T14 e2e pointers), #411 (this refresh). **Open:** #390 (Dependabot), being rebuilt with only its four patch bumps; its Expo 59 pair waits for the SDK upgrade (RF-96). No register row is in PR. In progress: RF-04 (advisors, founder item 8), RF-23 (PR C to come), RF-85 (blocked on 2 Android phones, founder item 18). Malik's device check for RF-109 is a follow-up.

**Register:** 78 fixed, 13 partly fixed, 3 open of 112 rows (line 9 of the [findings register](review-findings-2026-12-05.md)). The 3 open:
- RF-59 (AZ number format): the AZ reviewer's answer (batch 8 F4), then Sulaman's `{steps}` placeholder and content test, then a device check (Malik or Sulaman).
- RF-96 (package upgrades): Hirao, one upgrade per PR after the sprint (ends 24 Dec).
- RF-110 (Family tab dot): specified; Sulaman builds it with the Family tab (F10).

**Founder items due today:** see [Founder list (18 Dec 2026)](#founder-list-18-dec-2026) below.

The 18 Dec founder list was replaced on 20 Dec by the [current list](#founder-list-20-dec-2026); the old one is [archived word for word](status-archive.md#founder-list-18-dec-2026-replaced-20-dec).

## Earlier (16 Dec 2026, evening)

- **Merged 16 Dec:** #335-#343. RF-19 verified (pgTAP 28); G3's pgTAP half passes; RF-107 sign-in email shows the code (local; staging still to check); RF-82 buddy focus never shares smoke-free or alcohol; RF-105 dates by region; RF-23 PR A (score snapshot shape, `focus.progress_days` dropped); RF-106 value box fixed. Docker on main: 33 files, 824 pgTAP tests, edge 80, sync 8 of 8, AI 8 of 8.
- **Open for the founder:** #344 safe dependency updates (Hirao, approved by Gunduz), #345 RF-108 clock times by region (Sulaman, approved by Hirao), #346 F7 evening rerun (Malik), and this PR.
- **Dependabot:** take the minor updates (#344). #314 and #315 (Expo 59) wait for a planned SDK 59 upgrade; #313 bundles six major upgrades (TypeScript 7, vitest 5 and others) and should be closed once #344 is merged. #316 and #317 are covered by #344. The founder decides on closing.
- **F7 simulator rerun:** NF-07 LDL passes; RF-106 "Next field" and "Done" work on the simulator (no device). NF-12 and NH-03/NH-04 can't run: change reading and the Me → Notifications screen aren't built yet.
- **Register:** 108 rows, 33 open once #345 merges.
- **Still blocked:** staging password (13: RF-19 hosted run, G3 restore, RF-107 staging template), Android phones (18), Apple account (3), bundle ID and EAS (1), advisors (8, Fri 18 Dec). No preview build until the 8 F7 lines waiting for the physician are cleared.
- **Next:** Sulaman picks up Hirao's three RF-108 follow-ups; Malik builds the design case 37 fixture for the LN-* cases; Kataoka's final readout Fri 18 Dec.

## Earlier (16 Dec 2026, morning)

- **Founder, done 16 Dec:** Docker Desktop is on (item 15) and the AZ and JA native reviewers are contracted (item 7). The founder sends batches 5-7 now, 1-4 after Seima's re-check, and 8 after Dr. Fatima's check.
- **Docker baseline on `main` (16 Dec, first since 10 Dec):** pgTAP 31 files, 784 tests, pass (pgTAP 28 included, so RF-19 can now be verified); migration and rollback checks pass; edge functions 80 passed; AI integration 8 of 8; sync integration 7 of 8 on c394445, 8 of 8 after #334 (the two-phone test still expected `progressDays` to sync after #332). T-SC2 applies again: backend and sync PRs run the three Docker jobs before merging.
- **Merged 14-16 Dec:** #326-#333 (the Thu 17 plan, run early) and #334. Open: #335 (F7 simulator run).
- **F7 simulator run (16 Dec, #335):** NF-03 to NF-07, NF-10, NF-11, the confirm sheet, save and sync pass against the local stack. New: RF-106 (P2: value box clipped, Sulaman) and RF-107 (P1: the local sign-in email has no code; staging unchecked, Gunduz).
- **Still blocked:** 2 Android phones (item 18), Apple account (3), bundle ID and EAS organisation (1), advisors (8, Fri 18 Dec). No preview build until the 8 F7 lines waiting for the physician are cleared (#333 gate).
- **Next:** Malik verifies RF-19 (pgTAP 28) and runs G3; Hirao picks up RF-82; Gunduz RF-107 and RF-23 PR A (PR A must handle the buddy shared-status functions that read `focus.progress_days`; Hirao on #334); Sulaman RF-106 and RF-105; Kataoka's final readout Fri 18 Dec.

## Earlier (12 Dec 2026): 3-day plan 14-16 Dec

**Read first: the [status check minutes](../meetings/2026-12-12-status-check.md)** (day tables in section 6). The eight round 1 reports are in [docs/meetings/2026-12-12-status-check/](../meetings/2026-12-12-status-check/). The sprint plan below (10 Dec) still holds; this plan is its next three days.

- **14 Dec evening: six more merged.** #324 (Malik verified 4 rows), #322 (RF-23 snapshot plan agreed, RF-104 added), #321 (FS1 story approved), #325 (RF-14 AZ/JA checked; batch 12 may be sent), #323 (RF-75 and RF-84 spec half; RF-84 English signed), #320 (F7 part 1). **Watch for the next internal build:** the F7 untranslated-strings release gate (from #320) now refuses every preview build until Seima's F7 AZ/JA batch is merged (her PR today). No preview build is possible before that. Scoring spec 8 now says the daily snapshot uses the check-in day (RF-23 Q2); RF-05 is partly fixed (#302).
- **Today (the Thu 17 plan, run early on 14 Dec):** Seima: F7 AZ/JA batch (unblocks the release gate). Sulaman: the signed lines and RF-103. Gunduz: RF-23 PR B. Malik: deletion verification batch and the F7 simulator run. Dr. Fatima: compliance PR. Halimat: F7 spec as built. Hirao: reviews (RF-82 waits for Docker). Kataoka: scoring spec 8, RF-05 row and this status (one PR).
- **14 Dec, after the no-go: freeze ended (decision 87).** Merged today, one at a time (review, 39 local checks, `origin/main` merged in first): #318, #319, #255, #296, #297, #302, #307, #311. Open: #320 (F7 part 1, Sulaman). RF-100 story approved by Dr. Fatima 14 Dec, ruling in the story ([first-score-seen.md](../product/stories/first-score-seen.md)); build in January; first readout draft below.
- **14 Dec go/no-go (Mon 10:00): no-go** for the take-home Android test ([results](../qa/internal-test-2026-12-14.md#results-filled-in-mon-14-dec-1000)). C2 not met: no Android phone exists (decision 85). C3 and C5 met, C4 met by the founder's acceptance (12 Dec); C1 unknown; 4b79e4f was still valid at 10:00 (no app code merged after it up to #318). The test does not move day by day: it waits for 2 Android phones (founder item 18), then Sulaman rebuilds from `main` and C2-C4 run again. **Freeze ended (decision 87, founder 14 Dec: "Yes, end the freeze"):** #255, #296, #297, #302, #307 and #311 merge one at a time under the normal rules; F7 part 1 opens after #255.
- **Where we are:** 35 PRs merged since 10 Dec (#244-#286); every finding from Malik's 11 Dec run (MF-15 to MF-22) is fixed; MF-23 withdrawn. Open PRs (14 Dec evening): none from earlier today; #320 to #325 are merged. Today's new PRs (Seima's F7 AZ/JA first, then the rest of today's plan) open as they are ready. Register (14 Dec): 7 verified, 40 fixed and waiting, 14 partly fixed, 37 open.
- **CI:** GitHub Actions is paused and the required checks are removed (founder); review is still required. The 39 local checks run before every merge. The three Docker jobs (Database, Edge function, Sync/AI) have not run since 10 Dec.
- **Go/no-go held Sat 12 Dec: conditional go** ([test plan, "Go/no-go, 12 Dec"](../qa/internal-test-2026-12-14.md#gono-go-12-dec)). Build commit is now `main` at **4b79e4f** (rebuilt at the founder's request after #288-#292). Items 1, 4, 5 and 6 met (1 subject to C5; 5 by decision 85); 2 not met; 3 unknown. Go on Mon 14 Dec only if by 10:00: every APK tester has replied "read" (Kataoka), SM1 passes on 2 real phones 08:00-09:30 (Sulaman, Malik), the 4b79e4f emulator smoke passes (Malik), the Maestro counts are written (Malik), and there is no new P0 (Hirao). Otherwise no-go, and the test moves to Tue 15.
- **12 Dec, after the go/no-go (decision 85; founder: "lets test only iphone simulator for now"):** C3 passed on the iPhone 16e simulator (release build of 4b79e4f; two notes, no P0). C4: the founder accepted the 2c4e0e3 Android emulator counts (15 pass, 21 fail, 39 skipped, no app bug) plus the passed C3 for item 5 ("Yes, accept"); Maestro does not run on the iOS simulator yet. **Still open:** C1 ('read' replies, Kataoka), C2 (SM1 on 2 real Android phones; the take-home build is an Android APK and no Android phone is at hand) and C5 (no new P0, Hirao). Mon 14 is a no-go unless all three close by 09:30.
- **14 Dec go/no-go (Mon 10:00), as of the morning of 12 Dec:** item 4 met; items 1 (G1), 2 (APK on 2 phones) and 5 (Maestro) not met yet; item 3 ("read" replies) unknown; item 6 reworded to local checks (T-SC1). Build commit: `main` at 7cb96c3 (T-SC3).
- **Mon 14:** Sulaman's SM1 on 2 real Android phones by 09:30; the test; Dr. Fatima signs the F7 "H" strings by 12:00; Gunduz runs the Docker baseline and opens RF-24.
- **Tue 15:** advisor shortlists to the founder (Kataoka, Dr. Fatima); D4 English signed; RF-44 and MT-SAFE-02 run by the team (T-SC7); #255 updated and TalkBack checked (T-SC5); Hirao's 12:00 Undo cap and checklist PRs.
- **Wed 16:** #255, RF-24, RF-10/09 English, RF-29 AZ/JA and the Undo cap merged; 5 safety and deletion rows verified; RF-23 plan agreed; F7 part 1 branch started.
- **Team decisions T-SC1 to T-SC10** are in the [decisions log](../product/decisions-log.md#status-check-team-decisions-12-dec-2026). Main ones: go item 6 means local checks (T-SC1); backend PRs run the three Docker jobs locally with counts in the PR (T-SC2); Dr. Fatima signs before anyone translates (T-SC4). T-SP3 (two open PRs each) and T-SP7 (never rebase) stand.
- **Founder decisions needed (5, minutes section 5):** (1) **answered, decision 81: yes, the 11 Dec run plus a Sun/Mon Maestro run counts as G1 for this team-only test**; (2) **answered, decision 82: yes, Docker Desktop on during work hours**; (3) record the Actions pause as decision 83, Actions back by 4 Jan, by Wed 16; (4) the usability thank-you amount, by Fri 18; (5) staging moves to January if no password by Fri 18. Kataoka recommends yes to each.
- **Founder, please confirm the "sent" state** of items 1, 3-8 and 13 in the table below (minutes section 5).
- **End of Wed 16 check and what rolls to Thu 17:** minutes section 7.

### Readout draft: beta blockers from days 1-3 (Kataoka, 14 Dec; final readout Fri 18 Dec)

**What this covers.** The take-home test did not run (no-go, T-GN1: no Android phones). So "days 1-3" are the team's own runs: the 12 Dec C3 smoke on the iPhone 16e simulator ([results](../qa/internal-test-2026-12-14.md#results-filled-in-mon-14-dec-1000)), the 13 Dec RF-44 / MT-SAFE-02 simulator run ([record](../qa/self-harm-run-2026-12-13.md), #312) and Dr. Fatima's conditions on it. **Only what blocks the 18 Jan beta is listed (T-SP8).**

**From the runs: no new beta blocker.** No P0 or P1 found (Hirao, C5; Dr. Fatima, 13 Dec). The three notes are P2 and go to their owners' next PR: consent "Not now" wording (RF-102, Halimat and Sulaman), the old "At most 1 gentle reminder a day" line (#296), the check-in date format (RF-103, Sulaman).

**What blocks the 18 Jan beta**

| # | Blocker | Why it blocks | Owner | Date |
|---|---|---|---|---|
| 1 | **2 Android phones** (founder item 18) | No take-home test, no SM1, no TalkBack, no Android half of RF-44, no typed real-phone MT-SAFE-02 | Founder | Not set. Kataoka asks for Fri 18 Dec, so the test runs before the holidays |
| 2 | **Apple developer account** (item 3) | No iPhone build, no VoiceOver, no TestFlight. iPhone build follows 2 working days after | Founder, then Sulaman | Was due 10 Dec |
| 3 | **Bundle ID and EAS organisation** (item 1) | No EAS build on either platform; `eas init` waits (Hirao) | Founder, then Hirao | Was due 11 Dec |
| 4 | **Mental-health and physician advisors** (item 8, decision 86) | Self-harm lists stay drafts and the release gate stays failed (decision 80); F7 bands and scoring values unsigned; crisis lines and 112 are still unverified (mental-health advisor) | Founder (signs), Dr. Fatima (calls Wed 16-Thu 17) | Fri 18 Dec |
| 5 | **AZ and JA native reviewers** (item 7) | AZ/JA text and the AZ/JA self-harm lists are unreviewed; lists must be signed by about 15 Jan or the beta cannot start ([sprint planning 10 Dec, risk 2](../meetings/2026-12-10-sprint-planning.md#9-risks-to-the-2-mar-launch)) | Founder (contracts), Seima (batches) | Contracts Fri 18 Dec |
| 6 | **Docker not yet on** (founder item 15, decision 82) | Backend and sync PRs cannot run the three Docker jobs, so they do not merge (T-SC2); RF-23, RF-82 and staging wait | Founder (turns it on), Gunduz (baseline on main, then runs the jobs) | Was due Mon 14 Dec, 09:00 |
| 7 | **RF-88 (and RF-35) real-device screen-reader run** | #255 is checked in code only; no TalkBack or VoiceOver on a real phone | Malik, with Sulaman | 2 working days after blocker 1 (TalkBack) and blocker 2 (VoiceOver) |
| 8 | **Dr. Fatima's 13 Dec conditions on the self-harm sheet** | "No for any outside tester" until: (a) typed run on a real phone ("can't make calls" line absent, 999/112 open the dialler, nothing dialled), with SH-W6 and MT-CHK-08 step 2; (b) the Android half and SH-S1 (no record kept) | Malik (runs), Seima (AZ/JA rows), Dr. Fatima (reads) | (a) and (b) wait for blocker 1 (Android) or blocker 2 (iPhone); the typed run is 1 working day after a real phone exists. Until then: no outside tester (Dr. Fatima, 13 Dec). |

**Next:** Kataoka turns this into the final readout on Fri 18 Dec, and every unfixed P1 (RF-101, RF-100 and the rest) goes on the beta blocker board on 23 Dec.

## Now (10 Dec 2026): sprint 11-24 Dec

**Read first: the [sprint planning minutes](../meetings/2026-12-10-sprint-planning.md)** and the [findings register](review-findings-2026-12-05.md). The eight round 1 reports are in [docs/meetings/2026-12-10-sprint-planning/](../meetings/2026-12-10-sprint-planning/).

- **Where we are:** 33 PRs merged 6-10 Dec (up to #263). CI runs three jobs on every PR, two of them required, all green today. Register: **4 P0, 59 P1, 36 P2, 1 closed (100 rows)**; 3 verified, 36 fixed and waiting for Malik, 2 in PR (#255), 45 open. F7 is ready to build.
- **The main blocker:** no EAS build can start, Android included, until the founder sends the **company bundle ID** and creates the **EAS organisation** (T-SP5). iPhone also needs the Apple account.
- **14 Dec internal test** (minutes section 4): development builds on team phones only, after Dr. Fatima's tester notice. **Go** needs: Malik's written G1 result with no new P0; the build on 2+ Android phones; every tester has read the notice; the device checklist and test script are ready; the Maestro suite ran on the emulator; CI green. **Fallback:** a local Android development build installed by cable (founder question 1). **iPhone:** two working days after the Apple account is active.
- **Sprint plan by person** (full tables: minutes section 8). Safety PRs first; at most two open PRs each (T-SP3).
  - **Dr. Fatima:** tester notice (11 Dec); F7 "H" strings (14 Dec); RF-92 and advisor shortlists (15 Dec); safety checks within a day; compliance PR (22 Dec).
  - **Kataoka:** 14 Dec test plan and go/no-go (11 Dec); F7 stories 0.5; dates plan fix; RF-30 allowed list; RF-100 story; beta blocker board (23 Dec).
  - **Hirao:** dev build profiles and `eas init`; RF-97 with Gunduz; the Undo cap (T-SP1); checklist rules; RF-82; reviews in safety order.
  - **Sulaman:** Android dev build (14 Dec); #255 (RF-35, RF-88); RF-10 and RF-09 keys; F7 part 1 (21 Dec); RF-89 phone half; F7 part 2 opened (24 Dec).
  - **Gunduz:** RF-97; RF-24 (17 Dec); RF-89 package half; RF-93; EU staging with test data (22 Dec); RF-23 snapshots (23 Dec); Vertex live run if the account arrives.
  - **Halimat:** test script (13 Dec); Undo and spec fixes (RF-74, RF-56c); wording PR (RF-84, 75, 05, 59); F7 design reviews; usability plan (23 Dec).
  - **Seima:** RF-24 collision report (14 Dec); RF-29 and `erasePending` AZ/JA; RF-14; RF-05, 10, 09 in three languages (18 Dec); F7 AZ/JA; batches 1-4 ready (16 Dec).
  - **Malik:** device checklist (11 Dec); G1 and full Maestro run (12 Dec); 14 Dec smoke run; F7 test plan (15 Dec); about 18 rows verified by 24 Dec; RF-25 cases and DA51.
- **Team decisions T-SP1 to T-SP10** are in the [decisions log](../product/decisions-log.md#sprint-planning-team-decisions-10-dec-2026). Main ones: Undo only on the day of the tap (T-SP1); "fixed" needs a rerunnable test (T-SP2); two open PRs each (T-SP3); register rows updated in the same PR (T-SP4); never rebase or force-push (T-SP7).
- **Founder decisions needed (6, ranked, minutes section 6):** (1) **answered, decision 74: yes, local Android build if EAS is not ready by 11 Dec 12:00**; (2) **answered, decision 75: yes, EU staging now, test data only; project `to-the-100-staging` (ref `fdugnjyfvdgstblalbag`, Frankfurt) created empty on 10 Dec, Gunduz sets it up**; an EU staging project now, test data only; (3) **answered, decision 76: oral nicotine is Coming soon**; oral nicotine (RF-83) to Coming soon; (4) **answered, decision 77: yes, a small thank-you (amount by 15 Dec)**; usability test incentives; (5) **answered, decision 78: email deletion process adopted, founder owns the mailbox**; approve the account-deletion support process (#155); (6) **answered, decision 79: Japanese counsel quote by 8 Jan, Japan launch decision by 15 Feb**; an owner and date for Japan's legal check. Kataoka recommends yes / (a) to each.

**Founder, open:** replaced by the [Founder list (20 Dec 2026)](#founder-list-20-dec-2026) at the top (RF-49; first replaced on 18 Dec, rebuilt 20 Dec). Item numbers 1-18 are kept there; items 11 and 12 are now the "Still live?" block.

## Review sprint 5-6 Dec (pointer)

The review sprint's plan, P0s and founder answers (decisions 68-73) are in the [5 Dec minutes](../meetings/2026-12-05-review-meeting.md), the [findings register](review-findings-2026-12-05.md) and the [decisions log](../product/decisions-log.md#review-sprint-founder-decisions-6-dec-2026). Team decisions T-RS1 to T-RS12: [decisions log](../product/decisions-log.md#review-sprint-team-decisions-5-dec-2026). Its open founder items are carried into the [founder list](#founder-list-18-dec-2026).

## Earlier history (archive)

Rounds 17-27 (1-5 Dec), the merged PR lists up to #211, the 1 Dec Android run, the founder decisions of 29-30 Nov, the 1-7 Dec week plan and the 28 Nov founder list are in [status-archive.md](status-archive.md), word for word. Its first section lists the lines that were already out of date when moved.

## TODO owners

Every `TODO(Name)`, `TODO:` and `FIXME` in `apps/`, `packages/` and `tools/`, with file:line, owner ("none" when the TODO names nobody) and text: [todo-owners.md](todo-owners.md), generated from the code (RF-76, Sulaman risk 4). Regenerate it with `bash scripts/todo-owners.sh --write` and commit it with the change that adds, moves or removes a TODO. `pnpm test` runs `bash scripts/todo-owners.sh --check` (the root task `//#todo-owners:check` in `turbo.json`), which fails when a TODO is added, removed or reworded or its owner or file changes. Line numbers are not compared, so they may be stale after an edit above a TODO; `--write` refreshes them. On a merge conflict in todo-owners.md, take either side and rerun `--write`.

## How to work in this repo
- Every change goes through a branch and a pull request; never push to `main`. The founder merges by saying "merge PR #N". Merge one at a time.
- **Checks before every merge:** GitHub Actions runs four jobs again for every pull request (since 27 Dec): Typecheck and test, Database tests, Edge function tests, Sync and AI integration tests. Read all four results before merging. GitHub doesn't block a merge on them; that setting is the founder's decision. The local checks and a review are still needed. Merge `origin/main` into the branch, then at the root run the local checks: `CI=true pnpm -s turbo run lint typecheck test --force` (lint, typecheck and test, plus the TODO owners check and, since #450, the same-basename guard), and paste the result line in the PR. If the PR touches `apps/backend` or sync, also run the three Docker jobs (T-SC2; Docker Desktop must be running): Database (in `apps/backend`, `supabase db start && supabase test db && REQUIRE_DATABASE=1 bash scripts/test.sh`, then `supabase stop --no-backup`), Edge function and Sync/AI; commands in the [PR checklist](pr-checklist.md#checks-and-sprint-rules). Post the results as a PR comment, then squash-merge.
- Stacked PRs: merging and deleting a base branch closes every PR built on it. Retarget those PRs to `main` before merging the base.
- If two PRs both change `pnpm-lock.yaml`, the second one: merge `main`, take main's lock file, run `CI=true pnpm install --no-frozen-lockfile`, commit, push.
- Pushing and `gh` commands need the gunnerkh login. The shell's `GH_TOKEN` is kamil01tech, so use:
  `export GH_TOKEN="$(env -u GH_TOKEN gh auth token --user gunnerkh)"` and push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
  Changes to `.github/workflows/` must be pushed with the kamil01tech token (gunnerkh lacks the `workflow` scope); kamil01tech is a collaborator with write access.
- `git`, `gh` and some `pnpm install` steps need to run outside the Claude Code sandbox (keychain and `.git` access).
- For parallel teammate work, run agents with worktree isolation; each commits on its own branch and the main session pushes and opens the PRs. A branch checked out in an agent worktree can't be checked out elsewhere: work inside that worktree or remove it first.
- Node 22 (`.nvmrc`); `pnpm lint`, `pnpm typecheck` and `pnpm test` at the root must pass.
