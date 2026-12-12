# Status check 12 Dec 2026: Gunduz (backend and AI), round 1

## 1. Done since 10 Dec
- RF-89 profile sync, package half: #272 (pull-first, migration 15, erase removes `wheelchair` from a waiting change). Sulaman's phone half #273 is merged too, so the register row is "fixed".
- RF-97 edge-function tests in CI: #267 (Hirao led, I paired). The job exists, but GitHub Actions is paused, so it does not run right now.
- 10 Dec, just before the minutes: RF-19 retry uses a retry-only secret (#262).
- MF-19 (field ownership): #284 counts focus days like Home, so `focus.progress_days` is now unused.

## 2. My sprint items (11-24 Dec)
- 1 RF-97 Deno tests in CI (14 Dec): done (#267). It needs paid CI or a local Docker run to stay useful.
- 2 RF-24 self-harm §10 rulings (17 Dec): late to start. Seima's draft report (#269) is in. Building it is my first job on Monday.
- 3 RF-89 package half (17 Dec): done (#272).
- 4 RF-93 note on old builds and buddy status (17 Dec): not started; small. On track.
- 5 EU staging with test data (22 Dec): blocked on the database password (founder action 13; status unknown).
- 6 RF-23 score snapshots (23 Dec): not started. At risk if staging and RF-24 slip.
- 7 Vertex stretch (24 Dec): blocked on the Vertex account (founder action 9; status unknown).

## 3. Risks (top 3)
1. **Backend checks are not running.** The Database (pgTAP), Edge function and Sync/AI integration jobs need Docker and are off. A broken migration or handler could merge with every local check passing. Fix: I run all three locally with Docker before any backend merge and paste the result in the PR. The founder keeps Docker Desktop on (or approves paid CI later).
2. **RF-24 masks are unchecked.** The collision report was done by reading, not run with the §6 tool, and the AZ native reviewer has not confirmed it. Fix: run the §6 tool on Monday, mark the masks as provisional in the PR, and send AM23 to the advisor. The reviewer confirms once contracted (founder action 7).
3. **RF-23 is the biggest item and comes last.** Staging, RF-24 and RF-23 all land in the same week. Fix: start RF-23 on Wed 16. If there is no staging password by 18 Dec, move staging to January and keep RF-23 on time.

## 4. Plan (T-SP3: at most 2 open PRs; safety first)
**Mon 14**
- Turn on Docker locally and run the Database, Edge function and Sync/AI integration jobs on `main` (7cb96c3). Done means: pass/fail counts are written in status under "local backend checks"; any failure gets an owner.
- RF-24 §10 (1)-(3) in `core-self-harm-check`: the 18 AZ held phrases, the masks from #269, and the `methodしたい` JA path. Done means: PR 1 is open; the 18 AZ phrases match; the `methodしたい` cases fail correctly; the two weak ruling tests can now fail; the register row is updated with the test names (T-SP2, T-SP4).
- Stay on call for the 14 Dec test. It runs with no backend, so I expect nothing.
**Tue 15**
- RF-24: answer Hirao's and Dr. Fatima's reviews and merge once both approve. Done means: merged; Dr. Fatima's check is noted in the PR. No new user strings, so Seima has nothing to translate.
- RF-93 note in `apps/backend/README.md`. Done means: PR 2 is open (docs only, no health wording, so Kataoka reviews it); Malik has the paragraph for the test plan.
**Wed 16**
- RF-93: merge it. RF-23: write the snapshot plan (table, sync mode, erase, export, the T-RS5 guard test) and agree it with Hirao. Done means: plan is agreed in the RF-23 row; the branch is started; it opens as a PR only when an open slot is free.
- Drop the unused `focus.progress_days` in the RF-23 migration, not in its own PR. Done means: it is listed in the RF-23 plan.
- If the password has arrived: EU staging steps 1-4 with test data only. Done means: the steps are written down. If not, I flag it in status.

## 5. What I need
- **Hirao:** review RF-24 first (safety order), on Mon or Tue; 30 minutes on Wed for the RF-23 design.
- **Dr. Fatima:** check the RF-24 test cases within a day (Tue).
- **Seima:** stay with me on Monday while I run the §6 tool on the AZ rows and confirm the masks match your report.
- **Malik:** add the RF-93 note to the test plan; rerun the RF-89 tests when you verify that area.
- **Kataoka:** review the RF-93 docs PR on Tue or Wed.
- **Founder, staging password** (action 13; status unknown): recommend you send it outside chat by Tue 15. If it misses 18 Dec, staging moves to January.
- **Founder, Docker/CI:** recommend keeping Docker Desktop on for backend checks until paid CI is back; tell me if that is not OK.
- **Founder, Vertex account** (action 9; unknown): recommend you decide by 18 Dec. If not, the live AI eval moves to January.
- **Founder, AZ/JA native reviewers** (action 7; unknown): needed to confirm the RF-24 masks; recommend contracting them by 18 Dec as planned.
