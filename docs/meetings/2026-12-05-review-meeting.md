# Review sprint meeting, round 2 (5 Dec 2026)

| | |
|---|---|
| Chair | Kataoka (Product Manager) |
| Attendees | Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (UX/UI), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation), Kataoka. Founder: not present; answers the questions in section 6 |
| Input | The eight round 1 reports on `main` at dc41bf4: [docs/meetings/2026-12-05-review/](2026-12-05-review/) |
| Output | The [findings register](../process/review-findings-2026-12-05.md) (RF-01 to RF-81), these minutes, a decisions-log entry for team decisions, and a status update |
| Founder's brief | "Catch problems so far and handle findings properly." |

## 1. Result in one line

There are **4 P0, 47 P1 and 29 P2** after merging (81 rows, one closed as not a problem). The P0s are two safety holes in the app, one founder decision that never reached the code, and one launch blocker nobody was tracking. None of them is large.

## 2. What went well

- **The core is solid.** `core-self-harm-check` has 100% line coverage and `core-health-numbers` 100% line and branch coverage. Scoring keeps its property tests. All 14 test tasks pass, and CI ran pgTAP green on #211.
- **Privacy hygiene holds.** There are no third-party SDKs, no secrets in the repo, RLS is on every table, there is no audio path to the AI, and the crisis lines and self-harm lists fail release builds while unverified.
- **The architecture holds where it exists.** Package boundaries are enforced by lint, the server runs off one registry, migrations have rollbacks, and phone and server schemas match.
- **Decisions travel fast.** Decision 67 reached the PRD, stories, spec and code on the same day.
- **Hard flows match their specs line by line**: sign-out, delete account, the quit plan and focus detail.

What went badly, in one line: the **seams between work** (app vs package, spec vs code, signed copy vs `en.ts`, PRs vs checklist), not the work itself.

## 3. P0: fix first

| ID | Problem | Owner |
|---|---|---|
| RF-01 | The app still uses its own English-only self-harm matcher, so AZ, JA and RU self-harm text never opens the help sheet, and the release gate checks English only. | Sulaman |
| RF-02 | The weekly review can suggest Body food or walking ideas to someone with a low BMI (eating-disorder guard missing on 3 paths). | Sulaman |
| RF-03 | The onboarding "Why we ask" tobacco and alcohol lines are the old drafts, not decision 35. The alcohol line can read as "some drinking is good for you". | Seima |
| RF-04 | No one tracks the physician advisor (budget never decided). F7 bands and 10 scoring values need a physician before any external beta. | Kataoka (founder decides) |

## 4. P1, grouped by owner

- **Sulaman (12):** RF-06 "Audio deleted" line; RF-07 onboarding help-sheet wording; RF-08 signed-in health-delete copy; RF-11 Snap rename not checked; RF-29 sign-in outside onboarding; RF-30 "not built" dead ends plus release check; RF-31 support-email release check; RF-32 sync retry and tests; RF-33 screen 8 focus saves only an area; RF-34 screen 8 without consent (T8); RF-35 VoiceOver on health delete; RF-37 focus-detail edge tests.
- **Gunduz (11):** RF-15 direct writes skip consent; RF-16 no AI call ceiling; RF-17 buddy sees an unfinished check-in as done; RF-18 events retention and allow-list; RF-19 deletion retry not scheduled; RF-20 health numbers half wired into sync; RF-21 profile never syncs; RF-22 no product events; RF-23 snapshots and F6 types; RF-24 self-harm 7.5 §10; RF-25 integration tests in CI.
- **Hirao (5):** RF-13 scoring spec still says "diabetes"; RF-26 day boundary into `core-scoring`; RF-27 latest-reading rule for F7; RF-28 amend architecture decision 4; RF-45 PR checklist (and required checks with the founder).
- **Halimat (5):** RF-09 AZ data-location line; RF-10 "1 reminder a day" promise; RF-36 NT7 spec; RF-39 F7 source values; RF-40 Areas to add build spec.
- **Seima (6):** RF-05 AI consent text; RF-12 close-people wording; RF-14 AZ/JA alcohol safety note; RF-46 apply batch 8; RF-47 batch 9 (focus ideas, dish list); RF-48 batch register.
- **Malik (4):** RF-41 un-pend built Maestro flows; RF-42 full suite run and journey flow; RF-43 notification text check; RF-44 crisis-flow run record.
- **Kataoka (4):** RF-38 F7 scope; RF-49 founder list; RF-50 Version 1 cut; RF-51 scoring sign-off.

Total: 47 P1 (12 + 11 + 5 + 5 + 6 + 4 + 4).

## 5. P2 summary

29 items. None blocks a build. Most are doc and spec drift (RF-63, RF-73 to RF-80), small screen polish (RF-52 to RF-57), test and check gaps (RF-61, RF-62, RF-68 to RF-70) and backend tidying (RF-64 to RF-67, RF-71, RF-72). They are fixed when the area is next touched, and all before public launch. A P2 may ride in a P0/P1 PR only when it touches the same lines (for example RF-58 with RF-46, RF-71 with RF-26).

## 6. Founder decisions (5, ranked)

1. **Approve the fix plan in section 8?** P0s first, then the safety and consent P1s, before any held round 27 work restarts. The other P1s come before the first build for anyone outside the team.
   **Recommendation: yes.** Two of the P0s are live safety holes, and building F7 screens before sync is wired (RF-20) would lose readings.
   **Answered: yes (founder decision 68).** The fix plan is approved as written.
2. **Make "Typecheck and test" and "Database tests" required checks on `main` again?**
   **Recommendation: yes, today.** The consent fix (RF-15) and the sync fixes are SQL that only pgTAP proves, and local runs skip pgTAP silently when Docker is down. A red database job can merge unnoticed today.
   **Answered: yes (founder decision 69, 6 Dec, "Yes, require them").** Both checks are required on `main`, and a branch must be up to date with `main` before it merges. Set in branch protection on 6 Dec (RF-45 done).
3. **Approve a budget for the physician (clinical) advisor and hire by 18 Dec, with the mental-health advisor?**
   **Recommendation: yes.** F7 bands, 10 scoring values and the F7 ruling items can't ship to any outside tester without a physician's signature. Dr. Fatima and I will send a shortlist of 2-3 names from the existing advisor brief.
4. **Version 1 cut: set two target dates (first internal build, public launch), and move lab PDF import, the "one nudge a day" engine and the extra Health data types (mindful minutes, State of Mind, VO2 max) to Coming soon?**
   **Recommendation: yes to the three moves.** User-set reminders, photo lab import, and steps, sleep, workouts and weight stay. There are no dates today, so nobody can tell what is on the critical path. I will bring a one-page note with proposed dates this week.
5. **Sign off the scoring rules already built (show the score at 6 of 11 areas, levels at 45 and 80, the food, alcohol and BMI rules, vaping at 3), with clinical values staying provisional until the physician signs?**
   **Recommendation: yes.** The app already runs on these rules. Signing them lets the PRD and scoring spec leave "Draft", and the physician still has the final word on the clinical numbers.

**Not decisions, but answers we need (in status):** has the lawyer pack been sent (12 Dec hire)? Where are the Hale name checks (due 7 Dec)? Which dropped items are still live: usability incentives, controller details, the first 50 meal photos, test phones (RF-49)?

## 7. Team decisions made today

Recorded in the decisions log as T-RS1 to T-RS12. These are not founder decisions, and the founder may overrule any of them.

| # | Decision | Register |
|---|---|---|
| T-RS1 | **Register process.** Severity: P0 = safety, or a broken founder or clinical decision; P1 = before any outside build; P2 = before launch. Status goes open → in PR → fixed → verified. Malik verifies every fix against its ID and writes the check he used in the register. Dr. Fatima checks every fix that touches health wording, consent or the self-harm path. | all |
| T-RS2 | **Server writes go only through the sync RPCs.** Direct insert, update and delete are revoked from signed-in users on every registry table, chosen over adding the consent check to each policy. The app never writes directly, so nothing breaks, and new tables are covered by the same loop test. | RF-15 |
| T-RS3 | **Architecture decision 4 is amended for Version 1.** Features stay as folders in `apps/mobile` with a lint rule that blocks imports between feature folders, and pure rules move to `core-*` as they are touched. No big move before launch. | RF-28 |
| T-RS4 | **Maestro flows are real.** A flow whose screen exists is not `pending`. Every PR that adds a screen adds or un-pends its flow. Malik reports flows actually run and cases covered, not test counts. | RF-41, RF-42 |
| T-RS5 | **Storage and sync merge before screens.** No screen writes a new table until the table is in every sync, erase, export and unsynced-count list. A guard test checks the lists (no more hand-kept copies drifting). | RF-20, RF-21 |
| T-RS6 | **F7 scope:** drop the Me → Health numbers row from Version 1, and keep "See all readings" so people can see and delete every reading they stored. Stories HN1 and HN4 follow the spec on this one point. | RF-38 |
| T-RS7 | **Reminder promise:** change the onboarding line to Dr. Fatima's approved "Only the reminders you choose…" instead of changing the scheduling. | RF-10 |
| T-RS8 | **Data location line:** per market. The Azerbaijan line names no location until counsel answers. | RF-09 |
| T-RS9 | **AI hard ceiling:** 20 attempts an hour and 60 per 24 hours per user, every kind and every outcome, hidden from the user count. Above the paid limit (30 a day) with room for failures, and well below abuse. | RF-16 |
| T-RS10 | **Deletion retry:** scheduled with pg_cron plus pg_net inside each regional Supabase project. No external scheduler. | RF-19 |
| T-RS11 | **Pre-device PR rules** (until test phones exist): (a) the template sections are filled in, and "How it was tested" says plainly "no device yet" plus what ran (unit, simulator, emulator); (b) the PR title starts with its register ID during the fix sprint; (c) one review comment before merge, from Hirao for code or Dr. Fatima for health wording, or an AI code review when both are the author; (d) over about 400 changed lines (excluding tests, translations and data lists) only with a one-line reason; (e) local checks pass, and the PR body says whether pgTAP ran locally or only in CI. Hirao writes this into `pr-checklist.md`. | RF-45 |
| T-RS12 | **Every free-text field goes through the self-harm check**, including edits. This is added to the PR checklist (need-help 4.1 already says so). | RF-11 |

## 8. Fix plan

**Sprint rule:** every fix PR names its register ID in the title (for example `RF-02: low-BMI guard on every focus path`). One ID per PR where possible. **Nothing merges without the founder's say.** Malik verifies each merged fix against its ID before it is marked verified.

### Order

**Step 0, today (docs):** Kataoka. Status, the founder list (physician item 11, batch item split) and this register.

**Step 1, P0 (start now, in parallel):**
- Sulaman: **RF-02**, then **RF-01** (Hirao reviews; Dr. Fatima checks; Malik verifies with AZ, JA and RU cases against the app, not just the package).
- Seima: **RF-03** (Dr. Fatima re-checks AZ/JA).
- Kataoka: **RF-04** to the founder (decision 3).

**Step 2, safety and consent P1s, plus the F7 prerequisites:**
- Sulaman: RF-11 → RF-07 (after Dr. Fatima confirms the English) → RF-06 → RF-08.
- Seima: RF-12 → RF-05 (after Dr. Fatima's one-line check) → RF-14.
- Gunduz: **RF-20** first (it unblocks F7) → RF-15 → RF-17 → RF-18 → RF-16.
- Hirao: RF-13 → RF-26 → **RF-27**.
- Halimat with Kataoka: **RF-38** and **RF-39**, then RF-10 and RF-09.
- Malik: RF-41, then verifying as fixes land.

**Step 3, the other P1s (all before the first build for anyone outside the team):**
- Sulaman: RF-33 → RF-34 → RF-35 → RF-31 → RF-30 → RF-32 → RF-29 → RF-37, then NT7 once RF-36's spec exists. The F7 screens are interleaved as below.
- Gunduz: RF-19 → RF-21 → RF-24 → RF-25 → RF-22 (after RF-18) → RF-23 (round 28).
- Hirao: RF-28, RF-45 (checklist).
- Halimat: RF-36 (NT7 spec) → RF-40 (Areas to add spec).
- Seima: RF-46 (with RF-58) → RF-47 → RF-48.
- Malik: RF-44 → RF-43 → RF-42 (needs Docker and disk, founder item 2).
- Kataoka: RF-49, RF-50, RF-51 with the founder.

**Step 4, P2s:** when the area is next touched, and all before public launch.

### When held round 27 work restarts

| Held work | Owner | Restarts after |
|---|---|---|
| Wire `core-self-harm-check` into the app | Sulaman | This is now RF-01. Starts in step 1 |
| F7 screens | Sulaman | Sulaman's step 2 fixes (RF-01, RF-02, RF-11, RF-07, RF-06, RF-08) **and** the prerequisites RF-20 (sync), RF-27 (latest-reading rule), RF-38 (scope) and RF-39 (source values) are merged. Then they interleave with step 3 |
| Health readings rule | Hirao | This is RF-27. After RF-13 and RF-26 |
| Batch 8 into the files | Seima | This is RF-46. After RF-03, RF-12 and RF-05 |
| Phrase-checker test plan | Malik | Now, because it is needed to verify RF-01 |
| F7 test plan | Malik | After RF-38 and RF-39 merge (the spec is then stable) |

### Who verifies

- **Malik verifies every fix** against its register ID: the test, check or device step he used goes in the register, and the status becomes "verified".
- **Dr. Fatima also checks** RF-01, 02, 03, 05, 06, 07, 08, 09, 10, 12, 13 and 14 (health wording, consent and the self-harm path) before the founder merges them.
- **Hirao reviews** all SQL and package changes (RF-01, 15 to 21, 24, 26, 27).
- **Kataoka** updates the register status after each merge and reports progress at the next round start.

## 9. Actions for Dr. Fatima (first, because others wait on her)

1. Confirm in writing the English for `help.auto.lineAnswer` and `backAnswer` (RF-07). The records disagree.
2. A one-line check of the RF-05 consent wording and the RF-09 AZ line.
3. The tie-break for RF-27 (HbA1c vs fasting glucose, LDL vs non-HDL, same-day readings).
4. Rulings on Paxlava and Şəkərbura as "nuts and seeds" (RF-47), and confirmation of 13 months for events (RF-18).
5. A shortlist of 2-3 physician candidates with Kataoka (RF-04).
