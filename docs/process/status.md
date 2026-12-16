# Project status and handoff

Last updated: 16 December 2026 (evening): #335-#343 merged; #344-#346 open (dependency updates, RF-108, F7 rerun); Dependabot plan. Before that, 16 December 2026 (morning): founder items 15 (Docker on) and 7 (AZ and JA native reviewers contracted) done; Docker baseline green on `main` after #334; first F7 simulator run with a backend (#335). Before that, 14 December 2026, evening: #320 to #325 merged; the F7 release gate blocks preview builds until Seima's F7 AZ/JA batch lands; the Thu 17 plan runs today. Before that, 14 December 2026, later: freeze ended (decision 87), held PRs merging, RF-100 story and first readout draft (beta blockers only). Before that, 14 December 2026, go/no-go for the internal test: no-go, waiting for 2 Android phones (founder: "Yes, run the go/no-go"). Before that, 12 December 2026, status check and 3-day plan for 14-16 Dec (founder: "check current status of project with team and write down next work plan for 3 work days"; [minutes](../meetings/2026-12-12-status-check.md); everything merged up to #286; team decisions T-SC1 to T-SC10). Before that, 10 Dec: sprint planning meeting for 11-24 Dec (founder: "start new meeting to catch up current status of project and plan next sprint properly"; [minutes](../meetings/2026-12-10-sprint-planning.md); everything merged up to #263; register corrected and RF-100 added; team decisions T-SP1 to T-SP10). Before that, 6 Dec: review sprint next round (founder: "Yes, start next round"; founder decisions 70-73). Before that, 6 Dec: review sprint step 2 started (P0s RF-01, RF-02 and RF-03 merged and verified; founder decisions 68 and 69). Before that, 5 Dec: review sprint (see "Review sprint 5 Dec" below; round 27 work is held until the fixes it waits on are merged). Before that, 5 Dec: round 27 start (founder: "Start round 27"; focus: health numbers, F7; founder decision 67 the same day). Before that, 4 Dec: round 26 start (founder: "Start round 26", after merging #181-#190, the round 25 work). Before that, earlier on 4 Dec: round 25 start (founder: "Start round 25", after merging #178, #179 and #180; PRs #173-#180 merged since the round 24 start; founder decision 64 and the Version 1 gap check). Before that, earlier on 4 Dec: round 24 start (round 23 merged, PRs #152-#172; founder decision 63 on 3 Dec; the round 24 team plan agreed by the founder, "Agree, start team"). Before that, 3 Dec: round 23 start (PRs up to #153 merged; the round 23 team plan agreed by the founder, "Agree, start team"; the team added two sequencing refinements: Sulaman's three mobile PRs in order, and Seima drafts AZ/JA but edits translation files only after Dr. Fatima's English sign-off). Before that, 2 Dec: round 22 merged (PRs #141-#151; round 23 proposed). Before that, round 22 start (PRs up to #140 merged; founder decisions 61-62 and the round 22 team plan agreed, "Agree, start team"; PRD 0.10). Before that, earlier on 2 Dec: PRs up to #131, decisions 59-60, round 21, PRD 0.9, F15 stories 0.3. Before that, 1 Dec late evening: PRs up to #121, decisions 56-58, round 20. Before that, 1 Dec evening: PRs #106-#113, round 19, F15 stories. Before that, later on 1 Dec: PRs #100-#105, founder decisions 52-55, round 18. Before that, same day: PRs #91-#99, decisions 48-51. Earlier: 30 Nov, PRs #60-#66, decisions 37-40, weekly review K1-K7. **A new Claude Code session should read this file first**, then `docs/README.md`.

## Now (16 Dec 2026, evening)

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

**Founder, open (actions only you can take; current list).** "Sent" dates go here when done (T-SP10).

| # | Action | By | Sent / done |
|---|---|---|---|
| 1 | **Company bundle ID** (reverse domain, decision 43) **and the EAS organisation**, adding Hirao and Sulaman | **Fri 11 Dec, 12:00** | |
| 2 | **G1 quiet evening "go"** for Malik (decision 50); Docker and disk are ready. **12 Dec:** for the 14 Dec team-only test, see founder decision 1 of the [status check](../meetings/2026-12-12-status-check.md) (11 Dec run plus Maestro as G1); the full G1 run still comes before any build leaves the team | **Fri 11 Dec evening**; decision 1 by Mon 14 Dec, 09:00 | |
| 3 | **Apple developer account** (was due 10 Dec); tell Kataoka when active | Now | |
| 4 | **Hire the Azerbaijani lawyer and send the lawyer pack** (decisions 30 and 49; L12 included) | **Sat 12 Dec** | |
| 5 | **Send the WHO-5 and AUDIT-C licence emails** (`docs/compliance/licence-requests.md`) | Fri 11 Dec | |
| 6 | **Send the Russian reviewer message** (#205, decision 66) | Fri 11 Dec | |
| 7 | **Contract the AZ and JA native reviewers**; send batches 5-7 now, 1-4 after Seima's re-check (16 Dec), 8 after Dr. Fatima's check | Fri 18 Dec | Contracted 16 Dec (founder); batches still to send |
| 8 | **Hire the mental-health and physician advisors** (decisions 38 and 70) from the shortlists arriving 15 Dec | **Fri 18 Dec** | |
| 9 | **Vertex AI account** (decision 46) | Fri 18 Dec | |
| 10 | **A real support email address** (RF-31 gate) | Fri 18 Dec | |
| 11 | **Hale name checks** (decision 45, due 7 Dec): where are they? | Fri 11 Dec | |
| 12 | **RF-49 answers:** controller details; the first 50 meal photos (needed by 8 Jan); team test phones | Tue 15 Dec | |
| 13 | **Staging database password**: the project exists (decision 75). Reset it in the Supabase dashboard (Project Settings, Database) and send it to Gunduz outside chat. **12 Dec:** if it has not arrived by Fri 18 Dec, staging moves to January (founder decision 5 of the status check, pending) | Tue 15 Dec recommended; Fri 18 Dec at the latest | Project created 10 Dec |
| 14 | **Google Play developer account** (closed test and store products) | Mon 4 Jan | |
| 15 | **Docker Desktop on during work hours** (status check decision 2): the three backend jobs run locally before backend merges (T-SC2) | **Mon 14 Dec, 09:00** | Done 16 Dec (founder); baseline green on `main` after #334 |
| 16 | **Record the Actions pause as decision 83** (status check decision 3): required checks removed, review still required, local checks and Docker jobs before merge, Actions back by 4 Jan | Wed 16 Dec | |
| 17 | **Approve the usability thank-you amount** (decision 77; status check decision 4): Halimat's proposal arrives Tue 15 Dec | Fri 18 Dec | |
| 18 | **Two Android test phones (or the team's own)** for the at-home test: SM1 needs 2 real phones (go item 2). 14 Dec go/no-go was a no-go for this reason | TBD by founder | |
| — | Done: required checks on `main` (decision 69); physician budget (70); V1 cut and dates (71, 72); scoring sign-off (73) | 6 Dec | done |

## Review sprint 5-6 Dec (pointer)

The review sprint's plan, P0s and founder answers (decisions 68-73) are in the [5 Dec minutes](../meetings/2026-12-05-review-meeting.md), the [findings register](review-findings-2026-12-05.md) and the [decisions log](../product/decisions-log.md#review-sprint-founder-decisions-6-dec-2026). Team decisions T-RS1 to T-RS12: [decisions log](../product/decisions-log.md#review-sprint-team-decisions-5-dec-2026). Its open founder items are carried into the list above.

## Round 27 (5 Dec 2026, health numbers; held for the review sprint, kept for reference)

**Focus: F7 health numbers (P0, decision 64).** Entering blood pressure, blood sugar and cholesterol with a number pad, storing the readings, and the lab photo flow on the **fake AI vendor** (the real one waits for the Vertex AI signup, decision 46). Stories HN1-HN8: `docs/product/stories/health-numbers.md`.

**Merged from round 26 so far** (see `git log`): #191 round 26 status, WR11 and WR12 (Kataoka); #192 SF1 and SF3 rulings (Dr. Fatima); #193 the AZ/JA self-harm check design, architecture 7.5 (Hirao); #194 reminder copy, focus targets and the step idea, SF2 (Halimat); #201 native-review batch 8 (Seima). The rest of the round 26 work (Sulaman, Gunduz, Malik, and the Russian reviewer brief, #205) is still in review.

**Round 27 team plan:**

| Who | Task | Done means |
|---|---|---|
| **Kataoka** | F7 stories | Stories HN1-HN8 with acceptance criteria, Version 1 vs Coming soon, analytics events and open questions with owners (this change); this status; decision 67 recorded, PRD 0.11 |
| **Dr. Fatima** | Which numbers, their limits, their wording | Written ruling on stories Open 1, 2 and 5: which blood sugar and cholesterol tests we offer, units per language, input limits that only catch typing mistakes (never shown as a range), the neutral "check this number" line, "Leave blood sugar out of my score", whether the lab read needs the AI reading consent and drops non-value lines; sign-off of the F7 health words |
| **Halimat** | F7 build spec | `docs/design/health-numbers.md`: number-pad entry for the three numbers, date, target question, change and delete, lab photo and confirm, every error state, test IDs and test cases; rules W1-W10; follows Dr. Fatima's ruling; answers Open 6 (voice) |
| **Hirao** | Health readings storage and rule | Written design (architecture) and the phone migration for a local `health_numbers` table; the pure rule that picks the latest reading per number and counts it for 12 months from the check-in day; sync, export, erase and tombstones; units (Open 3) and on-phone text recognition (Open 4, with Gunduz); event names. Reviews |
| **Gunduz** | Self-harm check package; block the audio path | Builds `packages/core-self-harm-check` from architecture 7.5 with the AZ, JA and RU lists (decision 66), every list still marked draft, the release check failing until the advisor signs. Then blocks the unused `audio` path in `ai-extract` (SF1 item 2). No `apps/mobile` edits; Hirao reviews; local checks pass |
| **Seima** | Translation batch 8 into the files | After the round 26 merges: applies batch 8 (#201) to `az.ts` and `ja.ts`; string checks pass |
| **Sulaman** | Phrase checker, then F7 screens | After the round 26 merges: wires `core-self-harm-check` into the app (when Gunduz's package lands), then the F7 screens from Halimat's spec and Hirao's storage. Sole editor of `apps/mobile`; Hirao reviews; local checks pass |
| **Malik** | F7 and phrase-checker test plans | After the round 26 merges: F7 test plan (HN1-HN8, the 12-month edge at 03:59 and 04:00, no-interpretation string check, lab reads not counted, two phones after a delete) and the phrase-checker test plan (AZ, JA, RU cases from 7.5) |

**Open items (owners):**
- **Halimat and Hirao:** next-morning Undo on focus detail.
- ~~**Halimat and Dr. Fatima:** what "Show details in notifications" shows (decision 65; notifications stories Open 3). Hirao joins on how it is built.~~ **Answered 12 Dec 2026:** nothing in Version 1; the switch is stored only and the lock screen is the same either way (Dr. Fatima, #288; notifications stories 0.3).
- **Gunduz and Hirao:** about 60 reminder cancels per sync, and a rollback for phone migration 13.
- **Halimat:** add RU to need-help 4.2 (decision 66).
- **Russian reviewer (decision 66):** Seima owns finding one and writes the message (#205); the founder sends it.
- Carried: verify 112 from official sources (mental-health advisor); the self-harm lists (EN, AZ, JA, RU) stay drafts until the advisor signs, and release builds are blocked until then; SIM-country fallback not built; Maestro flows not yet run on an emulator; Hirao's saved-country timing on a real phone.

**Not in round 27:** RevenueCat (decision 60); Buddy (F10) and Progress (F12) build work; F6 health import of blood pressure; lab PDFs and voice entry of numbers (later in Version 1); the real AI vendor for lab photos (Vertex signup); keeping lab photos (Coming soon, decision 67).

**CI:** GitHub Actions runs real jobs. Required checks on `main` are not restored yet; that is the founder's call (item 6 below).

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). Malik's written gate result still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Founder decision, round 27:**
- **(a) Answered (decision 67, 5 Dec): "Yes, move it".** Keeping the lab report photo, encrypted, on the phone moves to Coming soon. In Version 1 the photo is used only to read the values, then discarded, never stored or synced; the extracted values are kept only after the user confirms them (Dr. Fatima's ruling, PR #207). PRD 0.11 (F7, section 8) and stories HN6, HN7 and Open 8 updated. No lab file storage is built.

**Founder, open (5-6 Dec list, kept for reference; the current list is under "Now (10 Dec 2026)" above):**
1. **Apple and Google developer accounts** — the main blocker (the first test build and RevenueCat). Also **the company domain** (bundle ID, decision 43) **and the Vertex AI signup** (decision 46; real AI for meal and lab photos).
2. **Restart Docker, free disk to over 20 GB, then a quiet evening "go" for Malik's G1 gate run** (decision 50).
3. **Hire the Azerbaijani lawyer by 12 Dec** (decision 30; 7 days left) and **send the lawyer pack** (decision 49).
4. **Send native-review batches 1-7 to the native reviewers now** (decision 33). **Batch 8 follows after Dr. Fatima's AZ/JA check** (rulings 5.1 condition 3; review sprint RF-48). Send the AZ/JA self-harm drafts (#188) once the mental-health advisor is hired.
5. **A real support email address** (needed before the hosted version).
6. **Done (decision 69, 6 Dec):** "Typecheck and test" and "Database tests" are required on `main`.
7. **Approve the "we'll delete your account for you" support process** (draft in #155).
8. **Hire the mental-health advisor by 18 Dec** (decision 38). Needed to sign the self-harm lists (EN, AZ, JA, RU), which unblock release builds, and to verify the crisis lines and 112.
9. **Russian reviewer (decision 66):** send Seima's prepared message (#205) to a candidate or agency.
10. **Sign the WHO-5 and AUDIT-C licence emails** (`docs/compliance/licence-requests.md`; AUDIT-C in onboarding waits for it, gap check section 2).
11. **Physician (clinical) advisor: decide the budget and hire, ideally by 18 Dec with the mental-health advisor** (decision 38 left the budget open; review sprint RF-04). F7 bands, the 10 provisional scoring values and the F7 ruling's open items need a physician's signature before any external beta. Dr. Fatima and Kataoka will send a shortlist from `docs/compliance/advisor-brief.md`.
12. **Quick answers (review sprint RF-49):** has the lawyer pack been sent? Where are the Hale name checks (target 7 Dec, decision 45)? Which of the dropped 28-30 Nov items are still live (usability test incentives, controller details for the privacy policy, the first 50 meal photos, the 6-8 test phones)?

### Round 26 (4-5 Dec, kept for reference)

**Round 25 merged (#181-#190), by person:**
- **Kataoka:** #181 round 25 status and the F16 notifications stories NT1-NT7.
- **Dr. Fatima:** #182 English self-harm draft phrase and idiom list (need-help 4.2), marked "draft until the mental-health advisor reviews".
- **Malik:** #183 tests: `smoking_at_home` null cases, self-harm sheet test plan, focus-day test plan, VoiceOver/TalkBack focus checklist.
- **Halimat:** #184 focus detail build spec (`docs/design/focus-detail.md`, K6, story WR11).
- **Gunduz:** #185 `countUnsyncedChanges` for the sign-out warning; #186 `packages/platform-notifications` (local check-in and weekly review reminders, quiet hours, cancel all).
- **Hirao:** #187 focus days: counted days stored per day (H9), pure rule in `core-scoring`.
- **Seima:** #188 AZ/JA self-harm phrase drafts for the native reviewers (no translation-file edits).
- **Sulaman:** #189 sign-out and account-mismatch screens on the final copy, with the two unsynced counts; #190 the automatic Need help sheet on explicit self-harm language. The launch-blocker code is removed; **release builds stay blocked until the mental-health advisor signs the phrase list.**

**Round 26 team plan (running):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Reminders on the phone, then focus detail and the Home card | Sole editor of `apps/mobile`. First #186 wired: onboarding screen 9, check-in done, weekly review saved, language change, sign-out and wipe, Me → Notifications (stories NT1-NT7). Then focus detail from #184 and the Home focus card reading the same counted days (#187). Hirao reviews; local checks pass |
| **Gunduz** | Focus days storage and sync, then the sign-in method | Phone storage and sync for #187's counted days (migration, sync, export, erase); then saving the sign-in method. No `apps/mobile` screen edits. Hirao reviews; local and database tests pass |
| **Halimat** | Reminder copy; focus targets and the step idea; SF2 | Me → Notifications spec and reminder copy (states, test IDs); the focus library targets (K-b) and the step idea (K-a) settled with Kataoka (stories WR12); the SF2 wording (the sheet's line and button on onboarding "Something else") |
| **Dr. Fatima** | SF1, SF3; reminder copy sign-off | Written rulings: SF1 (does voice text reach the AI provider before the self-harm check?) and SF3 (is the onboarding "why" saved when it matched?); written sign-off on the reminder copy; check of the focus targets and the step idea wording and number (WR12) |
| **Hirao** | AZ/JA matcher design | How the on-phone matcher handles AZ and JA (letter folding, word endings, no spaces in JA) from #188; reviews |
| **Malik** | Two-phone Undo test; notification tests | The two-phone Undo pgTAP test for focus days; extra notification tests (quiet-hours boundaries, time-zone and daylight-saving change, empty pending list after sign-out) |
| **Seima** | Reminder copy AZ/JA | AZ/JA for the reminder copy after Dr. Fatima's sign-off; string checks pass |
| **Kataoka** | Status, stories, founder questions | This status; stories WR11 and WR12 (focus library view, below); decisions 65 and 66 recorded (5 Dec); F7 health numbers stories ready for after round 26 |

**After round 26:** F7 health numbers entry (decision 64).

**Founder decisions, round 26:**
- **(a) Answered (decision 65, 5 Dec): "No, keep it".** "Show details in notifications" stays in Version 1; PRD, design rule 3 and string 357 unchanged. What the setting changes in Version 1: nothing the user can see (answered 12 Dec 2026, Dr. Fatima #288; notifications stories Open 3 closed in 0.3).
- **(b) Answered (decision 66, 5 Dec): "Yes, add it".** A short Russian list of explicit self-harm phrases goes into the on-phone check only; the app's interface language stays EN, AZ and JA. Same release gate as the AZ/JA lists: a draft until a native Russian reviewer and the mental-health advisor check it, and the release check keeps failing until then. Owners:
  - **Dr. Fatima:** drafts the phrases in `docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md`, marked draft.
  - **Native Russian reviewer:** checks them before release. Not named yet. **Seima owns finding one** (founder, 5 Dec: "Ask Seima to"): she writes the reviewer brief and the message to send (`docs/localisation/russian-reviewer-brief.md`, PR #205); the founder or an agency makes the contact. The mental-health advisor has the final word.
  - **Hirao:** adds `ru` to the matcher design (architecture 7.5, PR #193).
  - **Sulaman:** wires the Russian list into the matcher after Hirao's design.
  - **Malik:** adds Russian cases to the self-harm sheet test plan and tests it.

**Focus targets and the step idea (Kataoka with Halimat, focus detail 14 K-a to K-d):** agreed with Halimat's direction; written as story WR12 in `docs/product/stories/weekly-review.md`. Short version: add the automatic step idea (7,000 steps, 5 days, never for wheelchair users or with health information off); one-offs only where the action is done once (book a check, tell someone, a craving plan, try a club, plan something to look forward to, talk about smoking outside); "Meet a friend or relative" and the alcohol-free day become 2-day habits; the two blood pressure and test-result ideas wait for F7. Dr. Fatima checks the wording and numbers. No founder decision needed.

**Not in round 26:** RevenueCat (decision 60); Buddy (F10) and Progress (F12) build work; the one-nudge-a-day candidates, quit-plan reminder and free-month reminder.

**Open items carried:**
- Verify the 112 number from official sources before release (owner: mental-health advisor).
- The self-harm phrase lists (EN, AZ, JA, and RU from decision 66) stay drafts until the mental-health advisor signs them; release builds are blocked until then.
- SIM-country fallback is in the spec but not built (no Expo API for it).
- The Maestro flows have not yet run on an emulator.
- Hirao's saved-country timing measurement runs when a real phone or the first internal build exists.

**CI:** GitHub Actions runs real jobs. Required checks on `main` are not restored yet; that is the founder's call (open item 6).

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). Malik's written gate result still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Founder, open (round 26 list; current list under "Now" above):**
1. **Apple and Google developer accounts** — the main blocker (the first test build and RevenueCat). Also **the company domain** (bundle ID, decision 43) **and the Vertex AI signup** (decision 46).
2. **Restart Docker, free disk to over 20 GB, then a quiet evening "go" for Malik's G1 gate run** (decision 50).
3. **Hire the Azerbaijani lawyer by 12 Dec** (decision 30; 8 days left) and **send the lawyer pack** (decision 49).
4. **Send native-review batches 1-7 to the native reviewers** (decision 33), and the AZ/JA self-harm drafts (#188) once the mental-health advisor is hired.
5. **A real support email address** (needed before the hosted version).
6. **Decide whether to make CI checks required on `main` again.**
7. **Approve the "we'll delete your account for you" support process** (draft in #155).
8. **Hire the mental-health advisor by 18 Dec** (decision 38). Now also needed to sign the self-harm phrase lists, which unblock release builds.
9. **Russian reviewer (decision 66):** Seima owns finding one (founder, 5 Dec); the founder sends her prepared message to a candidate or agency. (a) and (b) are answered (decisions 65 and 66).

### Round 25 (4 Dec, kept for reference)

**Merged since the round 24 start (#173-#180):**
- **Round 24 work (#173-#177):** the round 24 status (Kataoka, #173); how to time the start-up read of the saved country, architecture 5.4.2 8a (Hirao, #174); Seima's delete-account AZ/JA in `az.ts` and `ja.ts` and native-review batch 7 (#175), with Dr. Fatima's AZ/JA check (pass, `docs/compliance/delete-account-azja-check-2026-12-04.md`); Malik's EF4 checks run on every export in `exportFileProblems` (#176); Sulaman's Need help follow-ups: screen-reader focus hold, unreadable saved value, dev-only read timing (#177).
- **Dr. Fatima, #178:** ruling: a skipped `smoking_at_home` answer scores like "No" and stays null in storage. Closes the open item from round 24.
- **Kataoka, #179:** Version 1 gap check (`docs/product/v1-gap-check-2026-12-04.md`) and decision 64.
- **Halimat, #180:** sign-out and account-mismatch screen copy (other-screens.md; Hirao's answers in architecture 5.3.3).

**Founder decision 64 (4 Dec, "Yes, that order"):** focus days (F5), the automatic self-harm sheet (F13) and notifications (F16) next, in parallel; health numbers (F7) after. Replaces the order in decision 48 for the remaining features.

**Round 25 team plan (running, from the gap check section 3):**

| Who | Task | Done means |
|---|---|---|
| **Hirao** | Focus days storage and counting | Counted dates stored, not just a count (H9); a pure rule in a package: once per check-in day, automatic when steps meet the action, "Done today" otherwise, counted days stay counted, never changes the score; migration and tests. Reviews |
| **Gunduz** | `countUnsyncedChanges`, then notifications package | First the platform-sync `countUnsyncedChanges` for the sign-out warning (pending and stuck changes). Then new `packages/platform-notifications` (local only, `expo-notifications` behind an adapter): schedule and cancel the user-set check-in and weekly review reminders, quiet hours 21:30-08:00, cancel all on sign-out and wipe, neutral text keys only; unit tests for stories NT1-NT5. No `apps/mobile` edits. Hirao reviews |
| **Sulaman** | Sign-out screens, then the self-harm sheet | Sole editor of `apps/mobile`. First the sign-out and account-mismatch screens wired with Halimat's #180 copy. Then the automatic sheet from need-help 4.3 on "Type it", the voice transcript and onboarding "Something else"; on-phone matcher with Dr. Fatima's draft EN list; "Back to my log" keeps the log; nothing stored; release check fails while the list is still a draft. Hirao reviews; local checks pass |
| **Dr. Fatima** | English self-harm draft list | An English draft phrase list and idiom list for need-help 4.2, marked "draft until the mental-health advisor reviews", for Sulaman's matcher and Malik's tests |
| **Seima** | AZ/JA idiom and near-miss drafts | After Dr. Fatima's list: AZ/JA idiom and near-miss drafts for the self-harm test set, for the native reviewers. **No file edits** |
| **Halimat** | Focus detail build spec | Focus detail (K6, story WR11): "Done today", yesterday until 12:00, Undo, "Change focus", one-off ideas, states, test IDs and test cases |
| **Malik** | Tests | `smoking_at_home` null tests (#178 ruling); test cases for the self-harm sheet (need-help 4.3-4.4: match, idiom no-match, log kept, nothing stored) and for Hirao's focus-day rule; a VoiceOver/TalkBack focus checklist. The G1 gate run if the founder says "go" |
| **Kataoka** | F16 stories, status | F16 notifications stories NT1-NT7 (`docs/product/stories/notifications.md`, local only in Version 1); this status; WR11 updated when Halimat's focus detail spec lands |

**Not in round 25:** RevenueCat (decision 60); Buddy (F10) and Progress (F12) build work; the one-nudge-a-day candidates, quit-plan reminder and free-month reminder (later F16 stories).

**Next (round 26, planned):** Sulaman wires focus detail and the reminders (Me → Notifications from a Halimat spec); then F7 entry.

**Open items carried:**
- Verify the 112 number from official sources before release (owner: mental-health advisor).
- SIM-country fallback is in the spec but not built (no Expo API for it).
- The Maestro flows have not yet run on an emulator.
- Hirao's saved-country timing measurement runs when a real phone or the first internal build exists.

**CI:** GitHub Actions runs real jobs. Required checks on `main` are not restored yet; that is the founder's call (open item 6).

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). Malik's written gate result still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Founder, open:**
1. **Apple and Google developer accounts** — the main blocker (the first test build and RevenueCat). Also **the company domain** (bundle ID, decision 43) **and the Vertex AI signup** (decision 46).
2. **Restart Docker, free disk to over 20 GB, then a quiet evening "go" for Malik's G1 gate run** (decision 50).
3. **Hire the Azerbaijani lawyer by 12 Dec** (decision 30; 8 days left) and **send the lawyer pack** (decision 49).
4. **Send native-review batches 1-7 to the native reviewers** (decision 33).
5. **A real support email address** (needed before the hosted version).
6. **Decide whether to make CI checks required on `main` again.**
7. **Approve the "we'll delete your account for you" support process** (draft in #155).
8. **Hire the mental-health advisor by 18 Dec** (decision 38; added 4 Dec, founder "Yes, add it"). Needed to finish the self-harm phrase lists and to verify the crisis lines and 112 before release.

### Round 24 (4 Dec, kept for reference)

**Merged in round 23 (#152-#172):**
- **Kataoka:** #152 round 22 status and round 23 proposals.
- **Dr. Fatima:** #155 English sign-off on the delete-account strings, lawyer questions L8-L11, draft support process for "we'll delete your account for you".
- **Seima:** #156 glossary G109-G110, native-review batch 6, AZ/JA drafts for the delete-account strings.
- **Sulaman:** #157 Me "Export my data" row; #163 receipt wiring; #166 quit-plan screen; #167 quit plan syncs, weekly focus, anniversary check; #171 Need help country saved (including ZZ), and export `phone.settings` gains `needHelpCountry` and `checkInTime`.
- **Gunduz:** #153 phone export leaves deleted rows out; #158 tombstones steps 1-2; #162 receipt cap reason; #165 tobacco `answered_on` / `stopped_ago`; #168 export `phone.settings` checker.
- **Hirao:** #159, #161, #164; #169 architecture 6.3 (tobacco pull-first copy, score base from the row); #172 "Another country" is ZZ in 5.4.2 8a.
- **Malik:** #160 delete, tombstone and EF4 test cases; #170 tobacco cursor-expiry test (a held onboarding copy survives a full re-pull).

**Founder decision 63 (3 Dec):** "Another country" in Need help is remembered as ZZ (decisions log row 63).

**Round 24 team plan (agreed 4 Dec, "Agree, start team"):**

| Who | Task | Done means |
|---|---|---|
| **Seima** | Delete-account AZ/JA into the files; batch 7 | The delete-account AZ/JA text put into `az.ts` and `ja.ts` (still English today: `keptToast`, `signInAgainBody`, `capBodyWeb` and the rest of the delete-account section), from the #156 drafts and Dr. Fatima's #155 sign-off; string checks pass. Native-review batch 7 (round 23-24 strings, including Need help `otherShowing` / `useRegion`) |
| **Dr. Fatima** | AZ/JA check | Written AZ/JA check of Seima's delete-account text |
| **Sulaman** | Need help follow-ups | Sole editor of `apps/mobile`. Need help screen-reader focus hold (up to 300 ms, need-help.md); a screen-level test for an unreadable saved country; a development-only timing log for the saved-country read at start (`readSecureItemNow`). Hirao reviews; local checks pass |
| **Malik** | EF4 into the checker; Maestro | EF4 checks moved into `exportFileProblems` (`apps/e2e`), now that #168 and #171 are merged; the T14 Maestro flows run on an emulator when a machine with Java is available |
| **Hirao** | Reviews; timing step | Reviews; a written measurement step for the saved-country read on a low-end Android and an older iPhone (move the preload to module load if over 30 ms), run when a real phone or the first internal build exists |
| **Gunduz** | Reviews | No new task this round; free for reviews |
| **Kataoka** | Status | This status |

**Not in round 24:** RevenueCat (waits for the developer accounts, decision 60).

**Open items carried:**
- Verify the 112 number from official sources before release (owner: mental-health advisor).
- SIM-country fallback is in the spec but not built (no Expo API for it).
- Dr. Fatima to confirm that a null `smoking_at_home` counts as "no".
- The Maestro flows have not yet run on an emulator.

**CI:** GitHub Actions runs real jobs. Required checks on `main` are not restored yet; that is the founder's call (open item 6).

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). Malik's written gate result still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Founder, open (round 24 list):** the same eight items as under "Now" above (item 8 was added on 4 Dec).

### Round 23 (3 Dec, kept for reference)

**Merged since the round 22 status (#152-#153):** the round 22 status and round 23 proposals (Kataoka, #152); the phone export leaves deleted rows out (Gunduz, #153). Round 22 itself (#141-#151) is listed under "Round 22" below.

**Round 23 team plan (agreed 3 Dec, "Agree, start team", with two team refinements (sequencing only): Sulaman's work goes in three separate PRs in the order below; Seima drafts AZ/JA for the delete-account strings while Dr. Fatima signs off the English, and edits translation files only after that sign-off):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Three PRs, in order: Export row; receipt wiring; quit-plan screen | Sole editor of `apps/mobile`. **PR 1 (its own PR, first):** the Me "Export my data" row with the #148/#149 copy (PD4 notice on the row, states), and the dev-only gate on the export link in both deletes removed. **PR 2 (after PR 1):** the receipt wired with the #142 API: `finishAccountDeletionOnStart` with `refreshSession`, `keepAccount`, `deleteAccountOnServerResult` / `signInToFinish`, and the once-a-day reminder. **PR 3 (after PR 2):** the quit-plan screen (quit-plan.md 1.1, vaper points visible, Malik's QF4; vaper lines only with Hirao's `core-scoring` vaper change, note under decision 59). Each PR: Hirao reviews; local checks pass |
| **Gunduz** | Tombstone migrations | Phone export skips deleted rows (done, #153). Tombstone step 1 server migration and step 2 phone migration 10 (architecture 5.3.5); dev phones updated or reinstalled. Hirao reviews; local and database tests pass |
| **Seima** | Delete-account drafts; G110; batch 6 | AZ/JA **drafts** for #148's new delete-account strings (`signInAgainBody`, `signIn`, `keepAccount`, `keptToast`, `capBody`, `capBodyWeb`, `emailUs`, `emailSubject`, `openWebDelete`) prepared through the glossary workflow while Dr. Fatima signs off the English; **translation files edited only after that sign-off**, string checks pass. Glossary G110 "export"; native-review batch 6 |
| **Dr. Fatima** | Sign-offs; counsel items | Written sign-off on the English delete-account strings above first (so Seima can commit), then the AZ/JA check; counsel items: the privacy-policy line for the receipt code, deleted rows left out of the export, C6 |
| **Malik** | Gate evening; tombstone and export tests | Gate evening on the founder's "go" (Android share test R4/EX12), with a **written G1 gate result**; two-phone tombstone test; EF4 (export settings: Need help country, check-in time) |
| **Hirao** | Reviews; iOS file protection | Reviews of Sulaman's three PRs and Gunduz's migrations; the iOS file-protection entitlement PR once the Apple account exists |
| **Kataoka** | Status, stories | This status; stories for round 23; with Dr. Fatima, a draft support process for "we'll delete your account for you" for the founder to approve |

**Not in round 23:** RevenueCat (waits for the developer accounts, decision 60).

**CI:** GitHub Actions runs real jobs. Required checks on `main` are not restored yet; that is the founder's call (open item 6).

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). Malik's written gate result still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Founder, open (round 23 list; current list under "Now" above):**
1. **Restart Docker, free disk to over 20 GB, then a quiet evening "go" for Malik** (decision 50).
2. **Send the lawyer pack** (decision 49). The Azerbaijani lawyer must be hired by **12 Dec** (decision 30).
3. **Apple and Google developer accounts** (blocking the first internal build and RevenueCat), **the company domain** (bundle ID, decision 43) **and the Vertex AI signup** (decision 46).
4. **Send native-review batches 1-5 to the native reviewers** (decision 33).
5. **A real support email address** (needed before the hosted version).
6. **Decide whether to make CI checks required on `main` again.**
7. **A written support process for "we'll delete your account for you"** (Kataoka and Dr. Fatima draft it for you to approve).

### Round 22 (2 Dec, kept for reference)

**Merged since round 21 (#132-#140):** app lock (Sulaman, #137); account-delete receipt round trip proven on a running local Supabase, 508 database tests pass (Gunduz, #135); quit-plan screen spec for smokers and vapers, health wording signed off (Halimat, Dr. Fatima, #138); app-lock test cases and the gate device-run script (Malik, #139); quit-plan text in EN/AZ/JA (Seima, #140). Also: decisions 59-60 and PRD 0.9 (Kataoka, #132); the vape quit-plan ruling (Dr. Fatima, #133, `docs/compliance/vape-quit-plan-ruling-2026-12-02.md`); the receipt-in-the-app plan with the vaper scoring note (Hirao, #134); native review pack batch 4 and the vaper rule in scoring spec 6.3 (Seima, #136).

**Founder decisions 61-62 (agreed with "Agree, start team"):**
- **61:** the quit plan ends by itself, quietly, at the first anniversary of the quit date, with no message: on the first check-in day (from 04:00) a full year after the quit date. It finishes as "Yes, keep my quit date", or as "No, not right now" if slips were reported on 3 or more of the last 7 days then (Dr. Fatima's guard, ruling section 7, #144).
- **62:** "Tell a buddy you're quitting?" is removed from the quit plan for good, not "Coming soon" (smoking and vaping are never shareable).
- **Note under 59 (Dr. Fatima's condition):** the vaper quit-plan text ships only together with Hirao's `core-scoring` vaper change. No build shows the vaper lines without it.

PRD 0.10 (F9 and 6.3) and scoring spec 7, 9 and 12 (vaper level exception, focus excludes anyone with an active quit plan, tests 13-18) updated. Quit-plan spec Q2 and Q4 are closed by decisions 61 and 62 (Halimat, #143).

**Merged in round 22 (#141-#151, merged 2 Dec):**
- **#141** (Kataoka): decisions 61-62, PRD 0.10, scoring spec.
- **#142** (Gunduz): account-delete receipt, phone client part, reworked per Dr. Fatima 7.4 E: the receipt is registered with the account before the delete; status deleted / pending / not_found; a 20-per-user cap that never drops live rows, with a refusal counter; Keep my account (`cancel_account_deletion`, `keepAccount`); session refresh before any wipe; `signInToFinish`.
- **#143** (Halimat): quit-plan follow-ups: anniversary end with the slip guard (7 check-in days before the anniversary; the anniversary day itself is not counted); `answered_on` rules; a "Yes" can lift the score.
- **#144** (Dr. Fatima): AZ/JA quit-plan sign-off; ruling 7.1-7.4; Export privacy check (R1-R4, H1-H6); receipt registration check.
- **#145** (Seima): native-review batch 5 (73 rows).
- **#146** (Hirao): vaper rule in `core-scoring`; quit-plan storage in a local `tobacco` table; architecture 5.3.5, 5.4.1, 5.4.2.
- **#147** (Sulaman): Export my data flow, and the export link on both deletes. The link opens Privacy and data and shows only in development builds until the Me row ships.
- **#148** (Halimat): Export copy (Me row, PD4 notice on the row, states); Delete my account sign-in-needed, Keep my account and 20-cap states.
- **#149** (Seima): Export strings in EN/AZ/JA.
- **#150** (Malik): test cases for the vaper rule, Export and decisions 61-62.
- **#151** (Gunduz): deleted entries keep no content on the phone; the server export leaves out deleted rows.

**CI:** GitHub Actions runs real jobs again (it caught pgTAP guard failures on #142). Required checks on `main` are not restored yet; that is the founder's call.

**Build gate (G1):** the gate items are merged; Malik's gate script is ready (#139). **Malik's written gate result** still needs the quiet evening (founder "go"). The build itself is blocked on the Apple and Google developer accounts (founder).

**Round 23 proposals (written 2 Dec; agreed 3 Dec with two refinements; superseded by "Now" above):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Export row, receipt wiring, then quit-plan screen | Sole editor of `apps/mobile`. First the Me "Export my data" row with the #148/#149 copy, then remove the dev-only gate on the delete link. Then wire the receipt with the #142 API: `finishAccountDeletionOnStart` with `refreshSession`, `keepAccount`, `deleteAccountOnServerResult` / `signInToFinish`, and the once-a-day reminder. Then the quit-plan screen (quit-plan.md 1.1, vaper points visible, Malik's QF4). Hirao reviews; local checks pass |
| **Gunduz** | Phone export; tombstone migrations | Phone export skips deleted rows (in progress). Tombstone step 1 server migration and step 2 phone migration 10 (architecture 5.3.5); dev phones updated or reinstalled. Hirao reviews; local and database tests pass |
| **Seima** | Delete-account strings; G110; batch 6 | AZ/JA for #148's new delete-account strings (`signInAgainBody`, `signIn`, `keepAccount`, `keptToast`, `capBody`, `capBodyWeb`, `emailUs`, `emailSubject`, `openWebDelete`) after Dr. Fatima signs them off; glossary G110 "export"; native-review batch 6 |
| **Dr. Fatima** | Sign-offs; counsel items | Sign-off on the strings above; counsel items: the privacy-policy line for the receipt code, deleted rows left out of the export, C6 |
| **Malik** | Gate evening; tombstone and export tests | Gate evening on the founder's "go" (Android share test R4/EX12); two-phone tombstone test; EF4 (export settings: Need help country, check-in time) |
| **Hirao** | Reviews; iOS file protection | Reviews; the iOS file-protection entitlement PR once the Apple account exists |
| **Kataoka** | Status, stories | This status; stories for round 23; with Dr. Fatima, a draft support process for "we'll delete your account for you" |

**Not next round:** RevenueCat (waits for the developer accounts, decision 60).

**Founder, open (round 22 list):** unchanged on 3 Dec; the current list is under "Now" above.

### Round 21 (2 Dec, kept for reference)

**Merged in round 20:** up to #131, including the pending gate flows for the health-off message and the account-delete "unknown" and "done" states (Malik, #128); account-delete text in EN/AZ/JA (Seima, #129); health-off message with delete, account-delete lists and the "unknown" and "done" states (Sulaman, #131); account-delete receipt and status check, the "already deleted" fix (Gunduz, #130); the two-phone health erase test F14 (#125). See `git log` for the rest.

**Founder decisions 59-60 (agreed with "Agree, start team"):**
- **59:** the quit plan covers vapers too, with the same date flow as smokers; Dr. Fatima sets how a vaper's points work (her ruling is due this round).
- **60:** mobile build order: app lock, then the Export my data button, then the quit-plan screen and the receipt wiring in the app; RevenueCat waits for the developer accounts.

PRD 0.9 (F9, F14, F15, flow 5) and F15 stories 0.3 (PD6 for vapers) updated.

**Build gate (G1):** the gate items are merged (#128-#131). **Malik's written gate result is still needed** before the first internal build, and his device run needs Docker. The build itself is blocked on the Apple and Google developer accounts (founder).

**Docker was down at the start of round 21** (back since; Gunduz's receipt proof ran in #135).

**Round 21 team plan (agreed 2 Dec; done in #132-#140 except the receipt client part and Malik's gate result; superseded by "Team now" above):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | App lock, then the Export button | Sole editor of `apps/mobile`. First app lock (PD5, decision 52: cold start and 60 seconds away; lock screen with "Need help?"; app switcher cover; Android screenshot block; device authentication before both deletes and export). Then the Export my data button (PD4) and the export link on step 1 of both deletes (W8). Order per decision 60; the quit-plan screen and receipt wiring come after. Hirao reviews; local checks pass |
| **Gunduz** | Receipt proof; client part | Account-delete receipt proven end to end on a running local Supabase (waits for Docker), result in the PR; the phone client part of the receipt ready for Sulaman to wire (no `apps/mobile` screen edits). Hirao reviews; local and database tests pass |
| **Halimat** | Quit-plan spec | Quit-plan screen spec for smokers and vapers (decision 59): date flow ("Today", "Tomorrow", a date), Day 1, daily smoke-free tap, slips, states and test IDs, rules W1-W10 where they apply; vaper lines follow Dr. Fatima's rule. Then hands copy to Dr. Fatima |
| **Dr. Fatima** | Vaper rule; quit-plan copy sign-off | Written ruling on how a vaper's Smoke-free points work in the quit plan (day 1, then after; decision 59), for Hirao's `core-scoring` change; then written sign-off on Halimat's quit-plan copy before Seima translates |
| **Seima** | Quit-plan strings; native-review pack | AZ and JA for the quit-plan copy after Dr. Fatima's sign-off, through the glossary workflow; string checks pass. Native-review pack for the reviewers (decision 33) covering the round 20-21 strings |
| **Malik** | Device run; deletes; app lock; gate result | Device run in a quiet window when Docker is back (decision 50); the three night delete cases; app-lock test cases (PD5, 60 vs 59 seconds); a **written G1 gate result** in the PR: pass or what's missing |
| **Hirao** | Reviews; receipt app plan | Reviews Sulaman's and Gunduz's PRs; a short written plan for the receipt in the app (where it is stored, when it is checked, what the user sees) so Sulaman can wire it after the Export button; the vaper rule in `core-scoring` once Dr. Fatima rules |
| **Kataoka** | Decisions and status | Decisions 59-60, PRD 0.9, stories 0.3 and this status (this change) |

**Not in round 21:** RevenueCat (waits for the developer accounts, decision 60).

**Founder, open (round 21 list; current list above):**
1. **Send the lawyer pack** (decision 49). The Azerbaijani lawyer must be hired by 12 Dec (decision 30).
2. **Restart Docker and clean up disk (97% full)**, then a quiet evening for Malik's device run (decision 50). Gunduz's receipt proof also needs Docker.
3. **Apple and Google developer accounts** (blocking the first internal build and RevenueCat), **the company domain** (bundle ID, decision 43) **and the Vertex AI signup** (decision 46).

### Round 20 (1 Dec, kept for reference)

**Merged in round 19:** up to #121: Day 1, app lock and approved Smoke-free text in EN/AZ/JA (Seima, #117); quit date scores 0 until the next check-in day, `releasedOn`, sync order recorded (Hirao, #118); "Delete my health information" and "Delete my account" wired to the real functions (Sulaman, #119); local `user_settings` table and Export my data builder (Gunduz, #120); QA docs after the A5 fix and the F15 test plan updated for the wiring (Malik, #121).

**Founder decisions 56-58 (agreed with "Agree, start team"):**
- **56:** Export my data is required before public launch, not before the first test build.
- **57:** the account-delete server retry stays off in test builds until a hosted project exists.
- **58:** on the day of "Delete my health information", that whole day's steps are dropped (Health gives one daily total); Halimat rewords "from now on" to match (Malik's F17).

PRD 0.8 (F15) and F15 stories 0.2 (PD1-PD4) updated.

**Build gate (G1):** both deletes are wired (#119). Still needed before the first internal build: the health-off dialog switched to `bodyWithDelete`, the account-delete "unknown" and "done" states, and the fix for "already deleted" after the sign-in token expires. **First internal build after this round if Malik confirms the gate**; it is blocked on the Apple and Google developer accounts (founder).

**Round 20 team plan (agreed 1 Dec; done up to #131; superseded by "Team now" above):**

| Who | Task | Done means |
|---|---|---|
| **Halimat** | Gate copy, first in the chain | Copy and test IDs for the `bodyWithDelete` health-off dialog, the account-delete "unknown" and "done" states, and the reworded "from now on" line (decision 58: today's steps don't count, steps come back from tomorrow), in other-screens; rules W1-W10. Then hands to Dr. Fatima |
| **Dr. Fatima** | Sign-off, second in the chain | Written sign-off on Halimat's EN copy against her checklist (W, B, A items) before Seima translates; then the AZ/JA check after Seima |
| **Seima** | AZ and JA, third in the chain | Sole translation-file editor this round: AZ and JA for the signed-off copy through the glossary workflow; string checks pass. Then hands to Sulaman |
| **Sulaman** | Wiring first; gate screens last in the chain | Sole editor of `apps/mobile`. First: quit-date scoring wired into the app (from #118), the `user_settings` pull (from #120), and F12 (account wipe removes the app lock setting and the export folder). Then, when Seima's strings land: health-off dialog on `bodyWithDelete` and the account-delete "unknown" and "done" states (G1, PD1, PD3). Hirao reviews; local checks and CI pass |
| **Hirao** | Fix for "already deleted" | Picks how the app handles "Delete my account" when the account is already deleted on the server after the ~1 hour sign-in token has expired (written in the F15 plan); reviews Gunduz's and Sulaman's PRs |
| **Gunduz** | Build the "already deleted" fix; F14 | Builds Hirao's fix (server and phone client parts, no screen edits; hands screen wiring to Sulaman) with tests; writes F14, the two-phone erase integration test, run on the local stack. Hirao reviews; local and database tests pass |
| **Malik** | Test the new states; re-check the gate | Test cases for the `bodyWithDelete` dialog, the account-delete "unknown" and "done" states, "already deleted", and decision 58 (the deletion day's steps dropped); F14 run when Docker allows; a written gate check (G1) in the PR: pass or what's missing |
| **Kataoka** | Decisions and status | Decisions 56-58, PRD 0.8, stories 0.2 and this status (this change) |

**Next round (planned in round 20):** app lock (PD5) and the Export my data button (PD4, Sulaman); now in round 21.

### Round 19 (1 Dec, kept for reference)

**Merged since round 18:** up to #113: A5 fix and the F15 privacy and account screens on fakes (Sulaman, #112); phone side of C1-C7 and the server delete for F15 (Gunduz, #113); F15 test plan, pending delete flows and A5 re-run plan (Malik, #111); answers for Sulaman, quit day 1 copy, "Turn it on", app lock and the `restartLine` fix (Halimat, #110); architecture and F15 plan updated for decisions 52-53 (Hirao, #109). See `git log` for #106-#108.

**F15 stories:** `docs/product/stories/privacy-and-account.md` (PD1-PD6: delete health information, deleted days stay deleted and "Turn it on", delete account, export, app lock, quit day 1), each criterion mapped to Dr. Fatima's checklist IDs.

**External builds stay blocked until both deletes work** ("Delete my health information" and "Delete my account", wired to real functions and passing Malik's cases; checklist G1).

**Round 19 team plan (done in #117-#121; superseded by "Team now" above):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Wire the two deletes; then app lock | Sole editor of `apps/mobile` this round. The real `deleteHealthData` and `deleteAccount` replace the fakes in `PrivacyActionsProvider`; every result state works on a device; health-off dialog switches to `bodyWithDelete` in the same change (G1); stories PD1-PD3. **App lock starts only after this PR merges** (PD5). Hirao reviews; local checks and CI pass |
| **Gunduz** | Local settings table; Export my data | Local-only settings in one local table (app lock, Need help country, check-in time and the rest), classified so erase, wipe and export see them; then the export builder and `export-data` (PD4, F15 plan 4) with tests. No `apps/mobile` edits: hand screen wiring to Sulaman. Hirao reviews; local and database tests pass |
| **Hirao** | Quit-date scoring; `releasedOn`; sync order | Quit day 1 in `core-scoring` (day 1 counts 0, from the next check-in day scores as quit under 1 year; decision 54, PD6) with tests; `releasedOn` in the scoring config (pillar detail S3); the erase and sync order (erase transaction, pending flag, epoch, import floor) recorded in `architecture.md`; Sulaman's and Gunduz's PRs reviewed |
| **Halimat** | Account-delete copy | Final "Delete my account" copy and test IDs in other-screens (Malik's F2), from Dr. Fatima's suggested table, rules W1-W10; then Seima, then Dr. Fatima |
| **Seima** | Sole translation-file editor | Only Seima edits `packages/core-i18n` translation files this round. AZ and JA for the new #110 keys (quit day 1, "Turn it on", app lock, `restartLine` "from now on") and the account-delete copy when it lands; AZ/JA checks through the glossary workflow; string checks pass |
| **Dr. Fatima** | Sign-offs | Written sign-off in the PRs: quit day 1 lines and the proposed `pointsFromQuit` and `scoreInfo.smokeFreeQuit` changes (HW); account-delete copy and its AZ/JA; the wired deletes against her checklist (section 8) |
| **Malik** | QA docs after A5; F15 test plan update | A5 re-run recorded (e2e run record, e2e.md section 1, quiet-window plan); F15 test plan updated for #112-#113 (real IDs, account IDs from Halimat, export cases, mapping to stories PD1-PD6) |
| **Kataoka** | Stories and status | F15 stories (this change); founder's answers to the two open questions recorded when given |

The round 19 founder questions (export timing, account-delete retry) were answered as decisions 56 and 57.

### Round 18 (1 Dec, kept for reference)

**Founder decisions 52-55 (round 18), agreed with "Agree, start team":**
- **52:** the app locks again after 60 seconds away (and on every cold start).
- **53:** after "Delete my health information", past Health days are never re-imported; new days still come in if health information is on (Dr. Fatima agrees).
- **54:** with quit date "Today", Smoke-free shows no points on day one; a "Day 1" message instead, points from the first full smoke-free day.
- **55:** "Turn it on" opens the health consent screen; nothing switches on without the user's agreement.

PRD 0.7 (F15, 6.3 and section 12) updated.

**External builds stay blocked until F15 ships both deletion rows** ("Delete my health information" and "Delete account").

**Round 18 team plan (done in #106-#113; superseded by "Team now" above):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | A5 fix, then F15 screens | A5 fixed with a test and Malik's re-run passing; then F15 screens per Hirao's plan (app lock with the 60-second grace, decision 52; export; "Delete my health information" and "Delete account", two steps each). Delete calls are injected and stubbed until Gunduz's server side lands. Test IDs as specified; Hirao reviews; local checks and CI pass |
| **Gunduz** | Phone side of C1-C7, then server health-data and account delete | Phone side of the consent-version scheme (C1-C7) matching #105; then server deletes for health data (keeps account, settings, `consents` rows) and for the account, with pgTAP tests; Hirao reviews; database tests pass |
| **Hirao** | `architecture.md` mirror of #105; F15 plan update; reviews | Architecture doc matches the merged C1-C7 server code; F15 plan updated for decisions 52-55 (`appLockGraceSeconds` = 60, `healthImportSince`, "Turn it on" → consent screen); Sulaman's and Gunduz's PRs reviewed |
| **Halimat** | Answer Sulaman's three questions; Day 1 copy | Written answers in the F8/F15 specs; Smoke-free "Day 1" message for quit date "Today" (decision 54), then Seima's AZ/JA, then Dr. Fatima's check |
| **Seima** | AZ/JA checks for F8 and `focusIdea.smokeFree.smokeFreeHome` | F8 strings and that key checked through the glossary workflow; string checks pass; Day 1 copy when Halimat's lands |
| **Malik** | F15 test plan and pending delete flows; A5 re-run | F15 test cases (incl. E1 no re-import, 60-second lock, "Turn it on" needs agreement) and pending Maestro flows for both delete rows; A5 re-run after Sulaman's fix, result in the PR |
| **Dr. Fatima** | Privacy policy for decisions 51 and 53; F15 consent checklist | Privacy-policy text: health off keeps answers unused (51), deletion and no re-import of past Health days (53); a consent checklist for F15 that Malik's tests and Hirao's review use; Day 1 copy check |
| **Kataoka** | Decisions and stories | Decisions 52-55 recorded, PRD 0.7; F15 stories once Hirao's updated plan lands (done in round 19) |

### Earlier on 1 Dec (round 17, kept for reference)

**Merged today, #91-#99:**
- Decisions 48-50 (Kataoka): build order F8 → F15 → F16 → F7, lawyer questions sent this week, device runs in a quiet window.
- AZ and JA consent strings and plurals (Seima).
- 1-day focus target and HS9 (Halimat).
- Version-scheme ruling, K5 wording, the health-off dialog and the lawyer pack (Dr. Fatima, `docs/compliance/version-scheme-and-lawyer-pack-2026-12-01.md`).
- Per-area progress count (Hirao), so F8 can start.
- Fix **A2**: plural strings on Hermes (Android showed raw ICU text).
- Fix **A4**: Home now turns off at once when health information is turned off in Me (no restart needed).
- Sign-out, account mismatch and Supabase CLI 3.4 (Gunduz).
- A4 test (Malik), now passing.

**GitHub CI works again.** "Typecheck and test" and "Database tests" run on PRs. Make them required status checks on `main` again (strict) if not done yet (Hirao). Keep running the local checks for changes to `apps/backend` until the `test.sh` Docker timeout is fixed (Gunduz).

**Founder decision 51 (round 17), health information off:** turning health information off in Me keeps the health answers on the phone, unused (not scored, not synced). A separate two-step "Delete my health information" in Me → Privacy and data is built as part of F15. Until then the health-off dialog uses Dr. Fatima's fuller wording and points to "Delete account". Declining the consent in onboarding still clears the answers (no history yet). PRD F1, F15 and section 12 updated.

**Round 17 team plan (done in #100-#105; superseded by "Team now" above):**

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Build F8 (area detail and How your score works) | Screens per `docs/design/pillar-detail.md` with K1-K6 (decision 47) and the per-area progress count; health-off dialog switched to Dr. Fatima's interim wording (decision 51); test IDs as specified; Hirao reviews; local checks and CI pass |
| **Halimat** | F8 Smoke-free line; "Delete my health information" copy | Smoke-free line in the F8 spec and the two-step deletion copy (Me → Privacy and data), then Seima's AZ/JA, then Dr. Fatima's check |
| **Hirao** | Consent-version changes C1-C7, then the F15 technical plan | C1-C7 written into `docs/architecture/architecture.md`; F15 plan covering app lock, export, account deletion and "Delete my health information" (what is deleted, what stays: account, settings, `consents` rows) |
| **Gunduz** | Server part of C1-C7; `test.sh` Docker timeout | Migrations, RPCs and pgTAP tests for C1-C7, Hirao reviews; `scripts/test.sh` no longer times out on Docker; database tests pass |
| **Malik** | F8 test cases; quiet-window device run plan | F8 test cases incl. K1-K6; a run plan for the quiet window covering A2, A3, A4 and Dr. Fatima's health-off checks (no new Health reads, Steps and Sleep hidden, score hidden for buddies, `ai_logging` off, saved data unchanged, turning back on leaves AI off) |
| **Seima** | AZ and JA for Halimat's new copy | When Halimat's copy lands, through the glossary workflow |
| **Dr. Fatima** | Check the deletion copy and its AZ/JA | Written sign-off in the PR |
| **Kataoka** | Decisions and stories | Decision 51 recorded, PRD updated (this change); F15 stories once Hirao's plan lands |

**Founder, open (round 17 list; current list above):**
1. **Send the lawyer pack** (decision 49; Dr. Fatima's pack and cover note). The Azerbaijani lawyer must be hired by 12 Dec (decision 30).
2. **A quiet evening for the device run** (decision 50): restart Docker and free disk to over 20 GB first, close simulators and other apps; Malik runs the plan.
3. **Apple and Google developer accounts, the company domain** (for the bundle ID, decision 43) **and the Vertex AI signup** (decision 46).

## Where we are
- Specs are done: PRD, decisions log, scoring spec, design specs and wireframes (Home, onboarding, check-in, weekly review, paywall, Need help, permissions), compliance (with lawyer question lists, intended-purpose memo, advisor brief, licence requests), architecture, PR checklist, glossary, string inventory, native review batch 1, test strategy, device test sheet, e2e guide, AI labelling guide, team.
- Code on `main`:
  - `packages/core-scoring`: config-driven score engine with property tests. Malik's two bugs (half-up rounding, level from the unrounded score) are fixed.
  - `packages/core-i18n` (EN, AZ, JA, pseudo-locale), `packages/platform-storage` (encrypted SQLite), `packages/platform-health` (Apple Health and Health Connect, step data).
  - `apps/mobile` (Expo app shell), `apps/backend` (Supabase migrations, row-level security, pgTAP tests, local only; platform-sync started), `apps/e2e` (Maestro flows), `tools/ai-eval` (micro-F1 evaluation runner).
- CI workflow (`.github/workflows/ci.yml`): "Typecheck and test" (typecheck, ESLint with dependency-direction rules, Vitest) and "Database tests" (pgTAP against a local Supabase). GitHub Actions was paused 29 Nov-1 Dec 2026 (billing); **it works again since 1 Dec**.
- GitHub: private repo `gunnerkh/to-the-100`. Branch protection on `main`: PR required, conversations resolved, admins included, 0 approvals. Make "Typecheck and test" and "Database tests" required status checks again (strict) now that CI is back. Dependabot on.
- **Pull requests:**
  - Merged: **#24–#29** (spec settlements, database tests in CI and platform-sync, native review batch 1, paywall/Need help/permission specs, Maestro setup, onboarding flow) and **#30–#38**: #30 Hirao's sync decisions (delete wins), #31 founder decisions 26–30, #32 crisis wording and paywall price rules (Dr. Fatima), #33 Home state priority table and Snap or say confirm screen (Halimat), #34 native review batch 2, #36 sync push/pull RPCs and sync client (Gunduz), #37 onboarding fixes (consent rulings, Hirao's review, test IDs, text fixes), #38 onboarding Maestro flows (Malik; replaces auto-closed #35). PRs #1–#22 were merged or closed earlier.
  - Merged since: up to **#47**, including #43 check-in strings in EN/AZ/JA and the reviewer hiring guide (Seima), #44 check-in answers on the `checkins` table and the server-side free AI log limit (Gunduz), #45 string checks (translations, health words, AZ endings) and check-in e2e flows (Malik), #46 check-in spec 1.0 and the Home-with-score build spec (Halimat), #47 daily check-in sheet and Home Today card (Sulaman).
  - Merged since: **#48–#53**, #48 final AZ and JA for the "Why we ask" texts (Seima), #49 founder decisions 34-36 and the third-round team decisions (Kataoka), #50 sync follow-ups with all seven 5.3.2 decisions in code (Hirao), #51 Home with a score and the Need help screen (Sulaman), #52 `ai-extract` and `quota` edge functions, the Plus fair-use cap and the vendor check (Gunduz), #53 Home and Need help Maestro flows (Malik).
  - Merged since: **#54–#59**, including #55 Need help country choice persists, release builds hide unverified lines, weekly review stories and status update (Kataoka's 30 Nov team decisions), #56 weekly review build spec 1.0 with wireframes (Halimat), #57 end-to-end sync: sign-in, Supabase transport, outbox, purge job (Gunduz), #58 Snap or say: capture, reading, confirm screen and saving (Sulaman), #59 dev seed link, iOS test-ID fix, first simulator run attempt (Malik).
  - Merged since: **#60–#66**, #60 sign-out/account switch and weekly review data decisions H1-H8 (Hirao), #61 founder decisions 37-39, weekly review K1-K7 and stories 0.2 (Kataoka), #62 native review batch 3 (Snap or say, sign-in, Need help and Home strings; Seima), #63 AI reading consent spec and weekly review rulings F1-F8 (Dr. Fatima), #64 weekly review screens, storage, scoring and Home (Sulaman), #65 real AI client, `food_days` sync, weekly sync adapters and the consent version check (Gunduz), #66 Snap or say Maestro flows (Malik).
  - Merged since: **#67-#90** (decisions 40-47, consent rulings and screens, F8 spec, device run records; see `git log`), then **#91-#99** and **#100-#105** (decision 51, consent-version design and server side C1-C7, F8 screens and test plan, smoke-free and health-delete copy; see "Now" above).
  - Merged since: **#106-#113** (decisions 52-55 recorded, architecture and F15 plan updates, Halimat's answers and quit day 1 copy, Malik's F15 test plan, Sulaman's A5 fix and F15 screens, Gunduz's phone C1-C7 and server delete; see "Now" above).
  - Merged since: **#114-#121** (round 19 work, #117-#121 listed in "Now" above; see `git log` for #114-#116).
  - Merged since: **#122-#131** (round 20 work; see "Now" above and `git log`).
  - Merged since: **#132-#140** (round 21 work; see "Now" above and `git log`).
  - Merged since: **#141-#153** (round 22 work and the round 23 proposals; see "Now" and "Round 22" above and `git log`).
  - Merged since: **#154-#172** (round 23 work; see "Round 24" above) and **#173-#180** (round 24 work, the `smoking_at_home` ruling, the Version 1 gap check and decision 64, the sign-out copy; see "Round 25" above) and **#181-#190** (round 25 work; see "Now" above).
- The team is eight Claude Code agents in `.claude/agents/` (see `docs/process/team.md`): Kataoka (PM), Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (design), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation). Address them by name.
- Last meeting minutes: `docs/meetings/2026-11-28-team-review.md`. Next team meeting: Monday 14 December 2026.

## Android device run, 1 Dec 2026 (Malik)
**Update (later 1 Dec):** A2 and A4 are fixed on `main` (#91-#99). A3 and Dr. Fatima's health-off checks go into Malik's quiet-window run plan (decision 50).

First full Maestro run since A1 was fixed: fresh development build of `main` at #83, Pixel_7 emulator (API 37).
Full record: `docs/qa/e2e-run-2026-12-01.md`.
- **14 of 37 flows pass.** A1 is confirmed fixed: a fresh install opens onboarding (migration 7 included). Passing: smoke, the three language flows, four onboarding flows, home-consent-off, -large-text, -score-number, needhelp-large-text, -not-covered, weeklyreview-focus-picker.
- **New app bugs (Sulaman):** **A2**, blocking: on Android every plural string shows its raw ICU text ("add {missing, plural, …}"); likely Hermes has no `Intl.PluralRules`, and i18next-icu hides the error. **A3**, blocking Snap or say: without the health-data consent, Me → AI reading → "Agree" only says "Your choice wasn't saved" (decision 44 from #83, no UI for it yet), and there is no way to give the health-data consent after onboarding.
- **Flow bugs fixed on branch `malik-android-run-2`:** dev launcher link on a cold start (F3, in part), the 110 button label (F4), `open-check-in.yaml` running both branches (F5).
- **Not finished:** the emulator was shut down from outside at about 23:27, so the weekly review `reviewDay` flows and a rerun with the fixes did not happen. The 8 newly runnable flows: focus-picker passes; the four `reviewDay` flows stopped on the environment, the four snap seed flows on A3. Pending flows (`checkin-*`, consent-declined) were not run. The snap flows' setup user must give the health-data consent once Sulaman's consent screens land (Malik).

## Founder decisions, 29 Nov 2026 (done)
The founder agreed to all five recommendations. Recorded as decisions 26-30 in `docs/product/decisions-log.md`; the PRD and specs are updated.
1. **Free month** (26): the app store's own 1-month trial, also on the family plan; no extra free-month offer after sign-in. Paywall option S chosen, option G removed.
2. **Family plan** (27): up to 5 people including the payer; Apple Family Sharing off; a member who leaves keeps their data and returns to Free.
3. **Huawei** (28): not supported in v1; clear message; Huawei support listed under "Coming soon".
4. **AI accuracy** (29): food-group micro-F1 ≥ 0.85 per cuisine.
5. **Azerbaijani lawyer** (30): send Dr. Fatima's question list to 2-3 lawyers this week, hire one by 12 Dec; that lawyer's advice decides hosting. Until then, local Supabase only.

## Founder decisions, 29 Nov 2026, round 8 (done)
The founder said "agree with all 3". Recorded as decisions 31-33 in `docs/product/decisions-log.md`; the PRD and specs are updated.
1. **Japan alcohol limits** (31): keep our stricter default limits in every market, Japan included (10 g drink; 14/7 drinks a week; heavy day 6/4). MHLW's 40/20 g a day is not used. Japanese drink pictures with grams. Advisors still review the values (scoring spec 6.8, 13).
2. **AI vendor accounts** (32): approved now, about $50, for 2-3 vendors (EU or Japan region, no retention) so meal photo and voice logging can be tested. Consented evaluation photos and test clips only.
3. **Native reviewers** (33): budget approved for two paid native reviewers, AZ and JA (about 4 hours a week each). Usability test incentives are not covered yet.

**Team decisions by Kataoka (29 Nov),** written into the specs:
- Home: the focus card starts on the first screen with its title visible (reading of decision 22), on 390 x 844 and 360 x 800 (`docs/design/home-and-pillars.md`).
- Family tab: AZ "Yaxınlar", JA 「家族」 (glossary G37 updated).
- Onboarding (`docs/design/onboarding.md`, "Team decisions"): if health-data consent is declined, tobacco, alcohol and baseline are not asked until after consent; ticked box + "Not now" is not consent (only the agree action gives consent); skipped birth year means no guessed age, general adult ranges (also in scoring spec 10); "I already have an account" goes to sign-in.
- Paywall: a lab report photo does not count toward the 3 free AI logs a day (`docs/design/paywall.md` section 11).
- **Second round (29 Nov):**
  - Food: yes/no per food group only in v1; portion sizes go to "Coming soon" (`docs/design/snap-confirm.md` 14, PRD F3 and section 8).
  - **AI log counting reversed:** a free AI read that returns a result counts toward the 3 even if the user discards it; a read that fails because of an error (or finds no food, or is cancelled before the result) does not. Replaces team decision 5 of 28 Nov. The founder was told. (`docs/design/snap-confirm.md` 6 and 14, `docs/design/paywall.md` 1 and 11, PRD F4, architecture 9.)
  - A buddy sees only the score number (`docs/design/score-display-rules.md` H15 confirmed; PRD F10).
  - The in-app language choice comes first, before the phone's language, offered on onboarding screen 1 (iOS has no Azerbaijani system language) (onboarding T7, PRD F1).
  - No consent: onboarding screen 8 skips the mood (and drinks) question and shows "Add your data to see your score" (onboarding T8).
  - AI accuracy (decision 29) is judged on the point estimate; the 95% interval is reported too (`docs/ai/labelling-guide.md` 1 and 12).

## Founder decisions, 29 Nov 2026, round 9 (done)
The founder said "agree with all 3". Recorded as decisions 34-36 in `docs/product/decisions-log.md`; the PRD and specs are updated.
1. **Home buttons** (34): "Start check-in" and "Snap or say a meal" side by side at default text, half width each (Halimat's spec, Home 4.2); stacked at 150% and up.
2. **"Why we ask"** (35): Dr. Fatima's English for tobacco and alcohol ("Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. …" / "Drinking little or no alcohol is one of the habits linked to a longer, healthier life. …"); then Seima localises AZ and JA and Dr. Fatima re-checks (onboarding screens 5 and 6).
3. **Plus fair use** (36): 30 AI reads a day on paid plans, kind message when reached, reviewed after launch (snap-confirm 6, paywall 1 and 11). The "Unlimited" wording question (paywall F9) was settled by decision 39.

**Team decisions by Kataoka, third round (29 Nov),** written into the specs:
- Free AI limit: also a ceiling of 6 counted reads in any 24 hours; a read across midnight counts on the day it started (snap-confirm 6 and 14, paywall 1 and 11, PRD F4).
- A drink found in a photo or voice log fills that day's Alcohol answer only after the user confirms (snap-confirm 5.4 and 14, daily check-in team decisions).
- `private.ai_log_attempts` kept 35 days, then deleted (snap-confirm 6, compliance data table). **Dr. Fatima: add this to the privacy policy.**
- Onboarding screen 8 answers count as day 1's check-in (onboarding T9).
- One answered food question counts for its half (daily check-in team decisions). Hirao to confirm the scoring spec 4 reading (each half scored when measured).
- The morning rule applies per card (daily check-in 4.3).
- The 7-day window is today plus the 6 days before, in local time (scoring spec 2).
- **Food storage, Gunduz's model recorded as built:** `checkins` = the user's answers (food answers `good_groups`, `limit_answer`, `limit_groups`, PRs #44 and #47); `food_days` = AI meal results; scoring prefers the check-in answer; `extras` only for non-food Extras. This corrects my earlier note ("food groups saved only in `food_days`"). No product reason to change merged code (architecture table updated).

**Team decisions by Kataoka (30 Nov),** written into the specs:
- Need help, "Change country": the chosen country is saved on the phone and used every time the screen opens until the user changes it (or picks "Use my phone's region"); local only, not synced, no event (`docs/design/need-help.md` 3.1 and 11, test T14). Sulaman changes the screen (today the choice lasts only while it is open).
- Need help: unverified crisis lines stay hidden in production builds, with no flag, setting or remote switch to show them; development builds only, under the banner (`docs/design/need-help.md` rule 6 and 11, test T15).
- Malik's three test asks accepted (`docs/qa/e2e.md` section 3): the development-only seed link (handler registered only in `__DEV__`, **never in a production build**, unit test for the release path); `home.notBuilt` shows its target; the iOS test-ID fix in `subflows/check-in-done.yaml` (assert the row label).

## Founder decisions, 30 Nov 2026, round 10 (done)
The founder agreed with all three recommendations. Recorded as decisions 37-39 in `docs/product/decisions-log.md`; the PRD, paywall, snap-confirm, architecture and compliance docs are updated.
1. **Paid AI limits** (37): paid plans also have a ceiling of 60 counted AI reads in any 24 hours; Free reads counted earlier the same day count toward the 30 after upgrading (one counter, no reset). Gunduz updates `ai_log_reserve`; Malik adds snap-confirm tests 6d and 6e.
2. **Mental-health advisor** (38): budget approved for one mental-health advisor plus a few paid hours for the Azerbaijani line calls. Until a line is verified, production shows only the emergency number, "Talk to someone you trust" and the directory. The physician advisor's budget is still open.
3. **Paywall wording** (39): "Up to 30 AI logs a day" instead of "Unlimited" (paywall F9 closed). The follow-up wording question was answered by decision 40 below.

## Founder decision, 30 Nov 2026, round 11 (done)
Recorded as decision 40 in `docs/product/decisions-log.md`; the PRD, paywall and snap-confirm are updated.
1. **"AI logs", not "AI reads"** (40): every user-facing string says "AI logs" ("Up to 30 AI logs a day"), matching glossary G49. Internal and server words (`ai_log_attempts`, "counted read" in the counting rules, code comments) stay. The G48 label "AI read this. Check it looks right." is not a count and stays. Key `paywall.cell.upToReadsPerDay` renamed `paywall.cell.upToLogsPerDay` (not built yet).
   - **Code to change (Sulaman, with Seima for AZ and JA):** `ai.limit.freeReached` in `packages/core-i18n/src/consts/en.ts`, `az.ts` and `ja.ts` still says "unlimited logs" (decision 39 not applied in code yet). New EN: "You've used today's 3 AI logs. Choose the foods instead, or get up to 30 AI logs a day with Plus." with both numbers from config; update the expected text in `apps/mobile/src/snap.test.tsx` (line 104) and in `apps/e2e/flows/snap-free-limit.yaml` (line 107, Malik). Native review batch 3 row 130 (AZ "limitsiz", JA 「無制限」) is superseded the same way as batch 1 row 118 (Seima). No code string says "AI reads" today.

**Founder set-up, 30 Nov (late):** Mac developer mode is on (`DevToolsSecurity`), so iOS simulator tests can run (Malik). The founder will apply for the Apple Developer and Google Play accounts and will find the mental-health advisor (decision 38).

**Team decisions by Kataoka (30 Nov, evening): Halimat's weekly review K1-K7,** written into `docs/design/weekly-review.md` (Team decisions), the stories (0.2) and the linked specs:
- K1: Home's review card stays on review day until "Save my week" ("Finish your weekly review" once opened). Score display rules H8 and rule 9 and Home test 4 updated.
- K2: the Plus teaser stays; v1 insights are three templates (sleep on alcohol-free nights, sleep after active days, most active weekday) under the 4.2 rules. Closes paywall F7; Dr. Fatima checks wording (F2).
- K3: steppers stay for sitting and TV; range buttons are tested in the usability round.
- K4: the focus picker lists only areas with data.
- K5: "Starts tomorrow" yes.
- K6: focus-day rule: once per check-in day; automatic where the phone can measure the action, plus a "Done today" tap in focus detail for every action; yesterday until 12:00; counted days stay counted; never changes the score. Closes Home open question 2. New H9 for Hirao: store counted dates, not just a count. Halimat specs focus detail.
- K7: the skipped-review extra card is now listed in `docs/design/daily-check-in.md` section 2.

## Week plan, 1-7 Dec (Kataoka, written 30 Nov)

Superseded for current assignments by "Team now" at the top of this file.

Delivered last week: #43–#59 (check-in, Home with a score, Need help, AI edge functions and fair-use cap, sync end to end with sign-in and the purge job, Snap or say screens, weekly review spec 1.0, dev seed link and first simulator run). Still to do: run onboarding, the check-in and the Maestro flows on a real iPhone and Android phone (needs the developer accounts).

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Build the weekly review | Steps 1-5 from `docs/design/weekly-review.md` 1.0 and stories WR1-WR10 (0.2): Home card incl. "Finish your weekly review" (K1), questions with the stepper rules, monthly (weight; WHO-5 behind its flag, off) and quarterly blocks, focus picker with only areas with data, "Starts tomorrow", the skipped-week extra card in the check-in, edit after done; answers saved on the phone (new local tables); test IDs under `weeklyReview.*`; spec interim rules where H1-H9 are open; Hirao approves; local checks pass. Insights (K2) and focus detail (WR11) come next week |
| **Gunduz** | Real `ai-extract` transport in the app; sync for weekly answers and focus | The app calls the real `ai-extract` and `quota` functions on local Supabase instead of Sulaman's fake vendor (fake kept for tests), including the decision 37 rules in `ai_log_reserve` (60 in 24 hours for paid plans, one counter per local day across upgrades) with pgTAP tests; `weekly_answers`, `periodic_answers` and `focus` in the sync client and local SQLite, with `completed_at` if Hirao agrees (H5); **Hirao reviews**; database tests pass locally |
| **Hirao** | Sign-out and account switch; Halimat's H1-H8 (and new H9) | Written decisions on sign-out (what stays on the phone, what is wiped, unsynced outbox) and switching accounts on one phone, in the architecture doc; answers to weekly review H1-H9 in that doc's open questions, so Sulaman and Gunduz can drop the interim rules; Gunduz's and Sulaman's PRs reviewed |
| **Malik** | Maestro flows for Snap or say | Flows (tag `snap`) for photo, voice and "Type it" against the fake vendor: confirm and save, discard counts, error doesn't count, Free limit sheet, fair-use sheet, tests 6d/6e where the fake allows; run on an iOS simulator and an Android emulator, results in the PR |
| **Seima** | Review the new AZ and JA strings | AZ and JA for the Snap or say, sign-in and Need help strings that landed in #55, #57 and #58, through the glossary workflow, plus the four keys changed by decisions 39 and 40 (limit sheet, paywall cell, benefit line, success line; G49 term "AI logs", not a word for "read"); string checks pass |
| **Dr. Fatima** | AI-logging consent text; weekly review F1-F8 | The AI-logging consent screen text (permissions 4.1) checked against compliance and the EU AI Act label, with her changes written in; answers to weekly review F1-F8 (WHO-5 order and AZ version, insight wording incl. the three K2 templates, quit offer, "in a crisis", purpose answers, strength helper, other tobacco, alcohol-free line); shortlist of mental-health advisor candidates with Kataoka (decision 38) |
| **Halimat** | Focus detail spec | Focus detail screen (behind the Home focus card): "Done today" incl. yesterday until 12:00, undo, "Change focus", states and test IDs, per K6; paywall wireframes updated for decisions 39 and 40 ("Up to 30 AI logs a day") |
| **Kataoka** | Decisions, stories, next task list | Founder's answers recorded; WR11 refined with Halimat's focus detail; next task list ready for the 14 Dec meeting |

**Founder this week:**
1. **Developer accounts** (Apple Developer and Google Play). **The founder is applying (30 Nov).** Still the top blocker until approved: real-phone tests, the paywall (store products and the trial), Sign in with Apple, push notifications and store listings. Apple enrolment as an organisation can take days.
2. ~~**`sudo DevToolsSecurity -enable`** on the Mac~~ **Done (30 Nov):** developer mode is on; Malik's simulator runs can go ahead.
3. **Google Cloud project** (for Google sign-in and Android set-up).
4. **Lawyer lists:** send the Azerbaijan questions to 2-3 lawyers (decision 30; hire one by 12 Dec), then Dr. Fatima's Japan, EU and California counsel list.
5. **Advisor hiring** (decision 38): **the founder is finding the mental-health advisor (30 Nov)**; pick them from Dr. Fatima's and Kataoka's shortlist after 2-3 quotes; also decide on the physician advisor's budget (still open).
6. **Controller details** for the privacy policy, and the **native reviewers** (decision 33) if not hired yet.
7. ~~One small answer: "AI logs" or "AI reads"~~ **Answered (decision 40): "AI logs".**

**Small follow-ups:**
- **Privacy policy:** add the 35-day retention of `private.ai_log_attempts` (AI read counts, no content) (Dr. Fatima; team decision above).
- `en.ts` still has the old "Why we ask" English ("Being smoke-free is…", "How much you drink is…"); Seima replaces it with the decision 35 wording in her AZ/JA PR.
- `apps/backend/README.md` called the 35-day purge "proposed"; check it was updated in #57 (Gunduz).
- Decision 39 and 40 leftovers: the string inventory (rows 205 and 340), native review batch 1 rows 118 and 134, batch 2 rows 159 and 188 and batch 3 row 130 still carry the "unlimited" English (Seima, with her AZ/JA PR); the paywall wireframes still show "Unlimited" (Halimat). The specs win until then.
- `docs/qa/e2e.md` says there is no in-app language setting yet; add the language-switch flow once Sulaman builds onboarding T7 (Malik).
- Old agent worktrees in `.claude/worktrees/` belong to merged PRs and can be removed with `git worktree remove` after a quick check that none has uncommitted work.

**Still open (team):**
- "I already have an account" when the account has no saved onboarding answers yet (Hirao, Sulaman).
- Open questions from Halimat (#33), Dr. Fatima (#32) and Seima (#34) not covered by the team decisions above (Kataoka).
- Does a confirmed logged drink change an onboarding non-drinker's Alcohol status? (snap-confirm open question 6; Dr. Fatima, Hirao).
- Weekly review H1-H9 (Hirao, this week) and F1-F8 (Dr. Fatima, this week).
- Need help: the automatic sheet for explicit self-harm language is not built yet; it is a launch blocker, including for the onboarding "Something else" text field (Sulaman, TODO in `NeedHelpScreen.tsx`).

## Waiting on the founder (28 Nov list, kept for reference)
**The current founder list is under "Now" at the top.** Items 1-4 and the set-up tasks below have not been re-checked since 28 Nov; Kataoka confirms with the founder at the next weekly review which are still open before adding them back.

**Decisions** (recommendations in the 28 Nov minutes):
1. Clinical advisors: the mental-health advisor is approved (decision 38); still to decide the physician advisor's budget, then contract both.
2. Sign the WHO-5 and AUDIT-C licence emails (`docs/compliance/licence-requests.md`).
3. Budget for usability test incentives (the native reviewers are approved, decision 33).
4. Brand direction, including how "To-the-100" reads in AZ and JA.
5. Hosting: decided after the Azerbaijani lawyer's advice (decision 30). Lawyer hired by 12 Dec.

**Set-up tasks:** Apple and Google developer accounts (founder applying, 30 Nov; blocking real-phone tests, paywall, Sign in with Apple, notifications, store listings); Google Cloud project (this week); mental-health advisor hiring (decision 38; founder finding candidates); AI vendor accounts with Gunduz (decision 32); lawyer question lists (this week); privacy-policy controller details (this week); hire the two native reviewers with Seima (decision 33, this week); EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); first 50 meal photos with consent and no faces.

When the founder decides, Kataoka records it in `docs/product/decisions-log.md` and updates the PRD through a PR.

## How to work in this repo
- Every change goes through a branch and a pull request; never push to `main`. The founder merges by saying "merge PR #N". Merge one at a time.
- **Checks before every merge:** GitHub CI runs again since 1 Dec; wait for it to pass. Also run the local checks when the PR touches `apps/backend` (until the `test.sh` Docker timeout is fixed) or when CI is unavailable: merge `origin/main` into the branch, then at the root run `pnpm -s turbo run lint typecheck test --force`. If the PR touches `apps/backend`, also run the database tests (Docker Desktop must be running): in `apps/backend`, `supabase db start && supabase test db && REQUIRE_DATABASE=1 bash scripts/test.sh`, then `supabase stop --no-backup`. Post the results as a PR comment, then squash-merge.
- Stacked PRs: merging and deleting a base branch closes every PR built on it. Retarget those PRs to `main` before merging the base.
- If two PRs both change `pnpm-lock.yaml`, the second one: merge `main`, take main's lock file, run `CI=true pnpm install --no-frozen-lockfile`, commit, push.
- Pushing and `gh` commands need the gunnerkh login. The shell's `GH_TOKEN` is kamil01tech, so use:
  `export GH_TOKEN="$(env -u GH_TOKEN gh auth token --user gunnerkh)"` and push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
  Changes to `.github/workflows/` must be pushed with the kamil01tech token (gunnerkh lacks the `workflow` scope); kamil01tech is a collaborator with write access.
- `git`, `gh` and some `pnpm install` steps need to run outside the Claude Code sandbox (keychain and `.git` access).
- For parallel teammate work, run agents with worktree isolation; each commits on its own branch and the main session pushes and opens the PRs. A branch checked out in an agent worktree can't be checked out elsewhere: work inside that worktree or remove it first.
- Node 22 (`.nvmrc`); `pnpm lint`, `pnpm typecheck` and `pnpm test` at the root must pass.
