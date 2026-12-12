# Status check 12 Dec 2026: Malik (QA)

## 1. Done since 10 Dec
- RF-85 device checklist and DA51 support-email check (#270).
- Manual test case catalogue, 125 cases (#275); update after #277 (#278).
- Manual run 11 Dec, 55 P0 cases on the take-home release APK at 8c0be03: 44 pass, 4 fail, 2 blocked, 5 not run; MF-15 to MF-22 raised (#279).
- MF-23 withdrawn (stale APK) with Sulaman's smoker delete regression test (#282). All MF fixes (#280, #281, #283, #284, #285, #286) checked on Pixel_7 with a freshly built, bundle-verified release APK.

## 2. Sprint items (minutes section 8)
1. Device checklist (11 Dec): done, #270.
2. G1 run, full Maestro suite, RF-44 crisis-flow record (12 Dec): **late.** The 11 Dec manual run is written, but no G1 record, no Maestro run since 1 Dec, no RF-44 record. Founder "go" (action 2): unknown.
3. 14 Dec smoke run with Halimat: on track (local release APK by cable, decision 74).
4. F7 test plan (15 Dec): **at risk**, not started.
5. TalkBack check on #255 (15 Dec): **blocked**, #255 untouched since 6 Dec.
6. About 18 rows verified by 24 Dec: **late**, register still shows 3 verified, 38 fixed waiting.
7. RF-25 two-device cases and DA51 (22 Dec): **at risk**, needs Docker for the `REQUIRE_STACK=1` job; DA51 part done in #270.

## 3. Risks
1. **Go items 1 and 5 for 14 Dec are not met** (no written G1, no Maestro counts). Fix: Kataoka and the founder accept the 11 Dec manual run plus a Maestro run on Sun 13 as G1 for this test, or the test moves a day.
2. **Backend jobs are not run anywhere** (CI paused, Docker off): sync, edge function and database regressions merge unseen. Fix: Docker on for every backend PR and the three jobs run locally before merge; I add their counts to each verification note.
3. **Verification backlog** (38 fixed, 3 a day). Fix: verify by area, safety and deletion first (T-SP8); PR authors name the rerunnable test (T-SP2) so I don't hunt for it.

## 4. Plan (at most 2 open PRs; safety first)
**Mon 14 Dec**
- Morning: Maestro suite on Pixel_7 from the build commit, counts written. Done means: counts in a run record, go item 5 ticked or a no-go reason given.
- Smoke run on team phones (SM1) with Halimat, after uninstalling the old app. Done means: result in `docs/qa/` by end of day; new findings as MF rows (PR 1).
- RF-44 by-hand crisis-flow run (S01, I01, Need help on the mood card). Done means: run record from the template, Dr. Fatima told.
**Tue 15 Dec**
- F7 test plan. Done means: plan in `docs/qa/` (PR 2), Sulaman and Dr. Fatima have read it.
- Verify safety rows RF-19, 26, 34. Done means: each "verified" with its test, or back to "open".
- TalkBack on #255 if Sulaman has merged main in. Done means: noted on the PR.
**Wed 16 Dec**
- Verify RF-90, 99, 06, 07, 08, 11 (deletion and privacy). Done means: register rows updated in one PR (T-SP4).
- With Docker on: run the Database, Edge function and Sync/AI jobs once on main. Done means: counts written; failures raised to Gunduz and Hirao.
- P1 manual cases on the APK, 200% text check of the status-bar fix. Done means: run record; AZ/JA runs wait for Seima's strings after Dr. Fatima signs the English.

## 5. What I need
- **Sulaman:** two phones with the APK by Mon morning; #255 rebased by merging main (T-SP7) by Tue.
- **Halimat:** notes form and 14 Dec note-taking; view on the 168 px "Clear" link shift.
- **Hirao:** build commit for 14 Dec; his test tidy-up PR named so I can rerun it.
- **Gunduz:** confirm which backend PRs need the Docker jobs; test data for RF-25.
- **Dr. Fatima:** be on call for the RF-44 run.
- **Kataoka:** decide by Sun whether the 11 Dec run counts as G1.
- **Founder:** (1) G1 "go" status unknown; recommend accepting the 11 Dec run as G1 for this team-only test. (2) Docker Desktop on for my Wed window; recommend yes. (3) A real person for MT-SAFE-02 and a real phone for exports; recommend a team member by 16 Dec. (4) iPhone checks wait for the Apple account (unknown); recommend sending it this week.
