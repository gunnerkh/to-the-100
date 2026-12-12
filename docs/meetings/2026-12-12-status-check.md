# Status check, round 2 (Sat 12 Dec 2026)

| | |
|---|---|
| Chair | Kataoka (Product Manager) |
| Attendees | Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (UX/UI), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation), Kataoka. Founder: not present; answers section 5 |
| Input | The eight round 1 reports: [docs/meetings/2026-12-12-status-check/](2026-12-12-status-check/). Also the [10 Dec minutes](2026-12-10-sprint-planning.md), the [14 Dec test plan](../qa/internal-test-2026-12-14.md), the [11 Dec manual run](../qa/manual-run-2026-12-11.md), the [decisions log](../product/decisions-log.md) and [status](../process/status.md) |
| Output | These minutes; team decisions T-SC1 to T-SC10 in the decisions log; a status update |
| Plan window | Mon 14 to Wed 16 Dec 2026 (inside the 11-24 Dec sprint) |
| Founder's brief | "check current status of project with team and write down next work plan for 3 work days" |

## 1. Where we are

**In one line:** the code for the 14 Dec test is on `main`, but **4 of the 6 go items are not met today**. Two need a founder answer (G1, Docker); two are Monday-morning jobs (APK on 2 phones, Maestro counts).

**Numbers**
- **35 PRs merged since 10 Dec (#244-#286).** Only open PR: #255 (RF-35, RF-88, Sulaman), untouched since 6 Dec.
- Main areas: test prep (#265 notice, #266 plan, #268 build steps, #270 checklist, #271 script); RF-89 profile sync (#272, #273, #274); RF-24 collision report (#269); RF-97 Deno job (#267); 125-case catalogue (#275, #278); 11 Dec run (#279); every MF fix (#280-#286).
- Register: **3 verified, 38 fixed and waiting** (Malik). Verification has not moved since 10 Dec.
- **GitHub Actions is paused** and the required checks are removed (founder). Review is still required. The 39 local checks run before every merge. **The three Docker jobs (Database, Edge function, Sync/AI) have not run on anything merged since 10 Dec**, including RF-89 sync.

**What the 11 Dec run proved** (Malik, #279; release APK at `8c0be03`, Pixel_7 emulator, English)
- 55 P0 cases: **44 pass, 4 fail, 2 blocked, 5 not run** (backend cases, out of scope).
- MF-15 to MF-22 raised; **all fixed and merged** (#280, #281, #283, #284, #285, #286), each rechecked on a fresh, bundle-verified APK. MF-23 withdrawn (stale APK, #282).
- Safety: MT-SAFE-01 and MT-SAFE-03 pass, nothing was sent or called. **MT-SAFE-02 (AZ, JA, RU rows) and MT-SAFE-04 are blocked.**
- What it does not prove: it is not a written G1 record; no Maestro run since 1 Dec; emulator only; English only; no TalkBack; no backend.

**The 14 Dec go/no-go list (#266), as of Sat 12 Dec**

| # | Go item | State | What closes it |
|---|---|---|---|
| 1 | Written G1 result, no new P0 | **Not met** | Founder decision 1 (section 5), then Malik's G1 record Mon 09:30 |
| 2 | Release APK on 2+ team Android phones (SM1) | **Not met** (emulator only) | Sulaman, Mon 09:30 |
| 3 | Every tester replied "read" to the notice | **Unknown** | Kataoka collects by Sun 13; see T-SC3 |
| 4 | Device checklist, test script and notes form ready | **Met** (#270, #271) | — |
| 5 | Maestro suite from the build commit, counts written | **Not met** | Malik, Sun 13 or Mon 09:30 |
| 6 | Build from `main`, all CI jobs green | **Cannot be met as written** (Actions paused) | Reworded by T-SC1 |

Go/no-go is at **Mon 14 Dec, 10:00**. No-go moves the test one working day; Kataoka tells the founder the same day.

## 2. Sprint items by person

| Person | On track or done | Late or at risk | Blocked |
|---|---|---|---|
| Kataoka | Test plan (#266) done; Android line done; RF-30, RF-100 | F7 stories (waits on Dr. Fatima); shortlists; tester "read" replies unconfirmed | Revised iPhone date (Apple) |
| Hirao | RF-97 code (#267); reviews in safety order | 12:00 Undo cap (15 Dec, not started); checklist (15 Dec); RF-82 (17 Dec) | `eas init` (bundle ID, EAS org); RF-97 proof (Actions paused) |
| Sulaman | Build steps (#268); RF-89 phone half (#273); all MF fixes; RF-10/09 | #255 (late); F7 part 1 and 2 (at risk) | iPhone build (Apple, bundle ID) |
| Gunduz | RF-97 (#267); RF-89 package half (#272); RF-93 | RF-24 (late to start); RF-23 (at risk) | Staging (password); Vertex (account) |
| Halimat | RF-29 English; script and form (#271); spec PR; wording PR; usability plan | F7 design reviews (no F7 PR yet) | — |
| Malik | Checklist (#270); catalogue (#275); 11 Dec run (#279); smoke run | G1, Maestro, RF-44 (late); F7 plan; ~18 rows verified (late); RF-25 (needs Docker) | TalkBack on #255 (until Sulaman updates it) |
| Dr. Fatima | Tester notice (#265); rolling checks; RF-100 ruling; compliance PR | **F7 "H" strings (late)**; RF-92 (late); shortlists (at risk) | — |
| Seima | RF-24 report (#269, draft); RF-29 AZ/JA; RF-05 | RF-14 (needs D4 English); F7 AZ/JA (needs Dr. Fatima); batches 1-4 (late) | Batches going out (no reviewers) |

## 3. Top risks

| # | Risk | Owner | Fix |
|---|---|---|---|
| 1 | **Backend and sync changes merge untested.** Actions paused, Docker off; RF-89 is already in | Gunduz, Hirao | T-SC2: Docker jobs locally before every backend merge, counts in the PR; baseline on `main` Mon. Founder decision 2 |
| 2 | **14 Dec is a no-go** (G1, Maestro, phones, "read" replies) | Kataoka, Malik, Sulaman | Founder decision 1; Maestro Sun or Mon 09:30; SM1 Mon 09:30; T-SC3 for "read" |
| 3 | **Dr. Fatima is the bottleneck.** F7 "H" strings, RF-92, shortlists and four checks this week; Seima, Sulaman and Kataoka wait on her | Dr. Fatima | T-SC4: F7 "H" strings by Mon 12:00, before anything except a live safety note; T-SC6 moves her docs reviews to Kataoka |
| 4 | **Advisors, native reviewers and lawyer: status unknown.** Advisors are due 18 Dec; no advisors means no external beta on 18 Jan | Founder; Kataoka and Dr. Fatima | Shortlists to the founder Tue 15; founder confirms the list in section 5 |
| 5 | **Verification backlog** (38 waiting, 3 verified) in a test week | Malik | Safety and deletion batch Wed; authors name the rerunnable test (T-SP2); Gunduz takes the Docker baseline off Malik (T-SC2) |

## 4. Team decisions

Recorded in the decisions log as T-SC1 to T-SC10. The founder may overrule any of them. **T-SP3 (at most two open PRs each) and T-SP7 (never rebase or force-push; merge `origin/main` in) stand.**

| # | Decision |
|---|---|
| T-SC1 | **Go item 6 means local checks while Actions is paused:** the 39 local checks are green on the build commit, run by Hirao and written in the test plan. The Docker jobs are not part of go item 6, because the take-home APK has no backend. Kataoka changes the plan on Mon. |
| T-SC2 | **Backend PRs run the three Docker jobs locally before merge.** Any PR touching `apps/backend`, migrations, edge functions or `packages/sync` runs Database, Edge function and Sync/AI locally; the author pastes pass/fail counts in the PR; the reviewer does not approve without them. Gunduz runs a baseline on `main` (7cb96c3) on Mon, which covers RF-89 merged without them. Malik's Wed Docker run is dropped. If the founder says no to Docker (decision 2), backend and sync merges pause. |
| T-SC3 | **Build commit and the go check.** The APK is built from `main` at **7cb96c3**. No app code merges to `main` until the go/no-go is done (Mon 10:00). Malik runs Maestro from the same commit. A tester who has not replied "read" gets no APK until they do; go item 3 is met when every tester given an APK on Mon has replied. |
| T-SC4 | **Order of dependencies.** Dr. Fatima signs the F7 "H" strings and the "Show details" helper line by **Mon 12:00**; Kataoka reviews it the same day. Then: Kataoka's F7 stories (Tue), Seima's F7 AZ/JA drafts (from Tue), Sulaman's F7 part 1 branch (Wed). Dr. Fatima signs the D4 alcohol English by **Tue 12:00**; Seima's RF-14 drafts follow Wed. Seima translates nothing before the English is signed. |
| T-SC5 | **#255 timing (clash: Hirao "Mon noon", Sulaman "Tue").** Sulaman merges `origin/main` into #255 at **Tue 09:00** (Monday is install day). TalkBack with Malik Tue afternoon; Hirao reviews Tue; merge Wed. If it is not merged by Wed, Sulaman writes the reason and a date on the PR. |
| T-SC6 | **Reviewers this week.** Gunduz reviews Hirao's code PRs. Kataoka reviews docs-only PRs with no code: Dr. Fatima's (F7 "H" strings, RF-92), Hirao's checklist, Gunduz's RF-93 note, Malik's run records and plans. Dr. Fatima reviews Kataoka's F7 stories. |
| T-SC7 | **MT-SAFE-02 is run by the team, not a founder ask.** Seima types the AZ and JA rows and Malik types the RU rows from the source file, on a team phone not in daily use, Tue 15 morning, with Dr. Fatima on call. App data is wiped afterwards. Same safety rules as the 11 Dec run. |
| T-SC8 | **PR slots this week (T-SP3).** Hirao's checklist PR opens only after his PR A merges. Malik's verification PR opens after his smoke-result PR merges. Seima's batches PR opens after her PR 1 merges; F7 AZ/JA stays on a branch until a slot frees. Sulaman's F7 part 1 opens only after #255 merges. Work continues on branches meanwhile. |
| T-SC9 | **F7 part 1 date rule.** If the F7 "H" strings are signed Mon and Malik's F7 plan is open Tue, F7 part 1 keeps 21 Dec, in 2-3 small PRs (Halimat's ask). If either slips past Tue, Kataoka tells the founder on Wed that part 1 moves to January. |
| T-SC10 | **Check-in "Clear" link (~168 px shift): Halimat's ruling is adopted.** "Clear" sits in the Food card header row, right-aligned, always in the layout (hidden means invisible, not removed). Not a 14 Dec blocker; Sulaman fixes it in the next check-in PR; Malik adds a "chips do not move" check. |

**Other clashes settled:** the RF-59 AZ thousands rule goes to Halimat as a written note Tue (she needs it before her Wed PR), and into the glossary with Seima's batches PR. Hirao's PR A includes the `useWeeklyReview` first-load fix. Gunduz drops `focus.progress_days` inside the RF-23 migration, not in its own PR. The Docker counts go in the PR body and Kataoka copies the `main` baseline into status.

## 5. Founder decisions needed (5, ranked)

1. **Answered, decision 81 (founder, 12 Dec: "Yes to both"): yes.** **G1 for the 14 Dec team-only test.** May Malik's 11 Dec manual run (55 P0 cases, every finding fixed and rechecked), plus a Maestro run on the Pixel_7 emulator from the build commit on Sun 13 or Mon 14 morning with the counts written down, count as the G1 result for this team-only test? The full quiet-evening G1 run (decision 50) still happens before any build leaves the team.
   **Recommendation: yes.** The 11 Dec run tested more P0 cases on the take-home APK than G1 would. Without it, the test moves day by day while we wait for an evening "go". **By Mon 14 Dec, 09:00.**
2. **Answered, decision 82 (founder, 12 Dec: "Yes to both"): yes.** **Docker Desktop on during work hours** on the team machine, so the Database, Edge function and Sync/AI jobs run locally before backend merges (T-SC2) while Actions is paused.
   **Recommendation: yes.** It is free and is the only way backend changes get tested now. If no, backend and sync merges pause until Actions is back. **By Mon 14 Dec, 09:00.**
3. **Record the Actions pause as decision 83.** Proposed wording: "GitHub Actions is paused and the required checks on `main` are removed (amends decision 69). PR review is still required. Before every merge the 39 local checks run; backend and sync PRs also run the three Docker jobs locally, with counts in the PR. Actions comes back before beta build work starts, by Mon 4 Jan."
   **Recommendation: yes, with the 4 Jan date**, so the pause has an end and the beta builds get CI back. **By Wed 16 Dec.**
4. **Usability thank-you amount (decision 77).** Halimat sends the amount, form and recruiting channels on Tue 15.
   **Recommendation: approve her proposal, a small fixed voucher, the same in every country.** Recruiting for 18 Jan has to start before the holidays. **By Fri 18 Dec.**
5. **EU staging fallback.** If the staging database password has not reached Gunduz by Fri 18 Dec, staging moves to the first week of January and RF-23 score snapshots keep 23 Dec.
   **Recommendation: yes.** Otherwise both slip together into the holidays. Better still, send the password outside chat by Tue 15. **By Fri 18 Dec.**

**Founder actions, status unknown, please confirm** (a "sent" date for each in status, T-SP10):
- **Bundle ID and EAS organisation** (item 1; was due 11 Dec, 12:00): every EAS build and the iPhone build wait on it.
- **Apple developer account** (item 3): iPhone and VoiceOver follow 2 working days after it is active.
- **Azerbaijani lawyer and lawyer pack** (item 4; was due 12 Dec).
- **WHO-5 and AUDIT-C licence emails** (item 5).
- **Russian reviewer message** (item 6).
- **AZ and JA native reviewers** (item 7; contracts by 18 Dec).
- **Mental-health and physician advisors** (item 8; hire by 18 Dec from Tue's shortlists).
- **Staging database password** (item 13; see decision 5).
- **Thank-you amount** (decision 77; see decision 4).
- Unchanged: Vertex (9) and support email (10) by 18 Dec; Hale name checks (11); RF-49 answers (12); Google Play (14) by 4 Jan.

## 6. The 3-day work plan

Rules: safety first; the 14 Dec test on Monday; Dr. Fatima signs before Seima translates; nobody above two open PRs (T-SP3); merge `origin/main` in, never rebase (T-SP7); every fix PR names its test and updates its register row (T-SP2, T-SP4).

### Mon 14 Dec: test day

| Person | Task | Done means | Depends on |
|---|---|---|---|
| Sulaman | 08:00 fresh release APK from 7cb96c3, md5 checked; SM1 on 2 phones by 09:30. After "go": remove the old app, cable installs for every tester who replied "read". 15:00 Metro debug session | SM1 PASS on 2 phones (Malik records); every "read" tester's phone opens onboarding; session rows in the notes form | Two team Android phones; Kataoka's "read" list |
| Malik | Maestro on Pixel_7 from 7cb96c3 (Sun 13 if possible, else by 09:30); G1 record; SM1 records; smoke run with Halimat; 15:00 debug session. PR 1: G1 record and smoke result | G1 record (11 Dec run, MF rechecks, Maestro counts, no new P0); smoke result in `docs/qa/` by end of day | Founder decision 1; Sulaman's APK |
| Hirao | By 09:30: 39 local checks green on 7cb96c3 (go item 6). 10:00 go/no-go. PR A (safety): delete harness, onboarding-focus-after-delete test, `useWeeklyReview` first-load fix. Evening: triage notes | Go item 6 ticked; PR A open, tests fail on old code and pass now; every note has an owner or "not a blocker" | — |
| Kataoka | 10:00 go/no-go with Hirao and Malik; founder told by 11:00. PR 1 (docs): go item 6 per T-SC1, "read" list, build commit, Docker baseline. Review Dr. Fatima's PR 1 and PR 2 | Six boxes recorded in the test plan; founder told; PR 1 merged (Hirao reviews) | Founder decisions 1-2; Malik; Sulaman |
| Dr. Fatima | **First, by 12:00:** PR 1, F7 "H" strings and "Show details" helper line signed. On call for safety notes. PR 2: RF-92 advisor brief item 8 | PR 1 merged; Kataoka, Sulaman, Seima told; each safety note has a severity and owner the same day; PR 2 open | — |
| Gunduz | Docker on; Database, Edge function, Sync/AI on `main` 7cb96c3. Morning §6 tool session with Seima. PR 1: RF-24 §10 (1)-(3) | Counts written, any failure has an owner; RF-24 PR open: 18 AZ phrases match, `methodしたい` cases fail correctly, masks marked provisional, register row updated | Founder decision 2; Seima |
| Seima | §6 tool session with Gunduz. PR 1: RF-29 sign-in and `erasePending` AZ/JA | Every mask in #269 has a tool result; PR 1 open, both `TODO(Seima)` gone, batch register row added, Dr. Fatima asked | Gunduz; English already signed |
| Halimat | Notes with Malik (Need help and self-harm path first). Written "Clear" answer to Sulaman (T-SC10). RF-05 spec lines to Seima | All notes in one form; safety notes to Dr. Fatima the same day; both answers sent | Go |

### Tue 15 Dec: safety checks and sign-offs

| Person | Task | Done means | Depends on |
|---|---|---|---|
| Dr. Fatima | Morning: shortlists with Kataoka. By 12:00: sign D4 alcohol English (RF-14). On call for MT-SAFE-02. Check Gunduz's RF-24 cases | Shortlists sent; D4 signed in the RF-14 row; written approve or change on RF-24 | RF-92 merged (Kataoka reviews Tue 09:00); RF-24 PR (Mon) |
| Kataoka | RF-04 shortlists with Dr. Fatima, 2-3 names per role with cost and availability. PR 2: F7 stories 0.5, Open 1, 2, 5 and notifications Open 3. Review Malik's PR 1 | Shortlists sent to the founder, RF-04 row updated; PR 2 open | Dr. Fatima's F7 sign-off (Mon) |
| Malik | Merge PR 1. Morning: RF-44 crisis-flow run and MT-SAFE-02 with Seima (T-SC7). PR 2: F7 test plan. PR 3: RF-44 and MT-SAFE-02 records. Afternoon: TalkBack on #255 | Run records open for review; F7 plan open, Sulaman and Dr. Fatima have read it; TalkBack noted on #255 | Kataoka reviews PR 1; Sulaman updates #255 |
| Sulaman | 09:00 merge `origin/main` into #255, local checks, TalkBack with Malik. PR 2: RF-10/09 English (primer line, per-market storage line) | #255 updated, TalkBack noted; RF-10/09 PR open with a market-variant test and register rows | Malik; Hirao reviews |
| Hirao | Review RF-24 first, then #255. Merge PR A. Open PR B: 12:00 cap in `undoableFocusDays` with 11:59 and 12:00 tests. Open checklist PR: T-SP2/3/4, T-SC1/2, "CI paused, run locally" | RF-24 reviewed; PR A merged; PR B open, RF-74 code row updated; checklist PR open | Gunduz reviews PR A |
| Gunduz | Answer RF-24 reviews; merge when Hirao and Dr. Fatima approve. Review Hirao's PR A. PR 2: RF-93 note (docs) | RF-24 merged with Dr. Fatima's check noted; RF-93 PR open; Malik has the paragraph | Hirao; Dr. Fatima |
| Seima | MT-SAFE-02 AZ and JA rows with Malik. PR 2: RF-05 consent keys EN/AZ/JA, version 0.2. F7 AZ/JA drafts on a branch. RF-59 rule note to Halimat | PR 2 open, string checks pass; F7 drafts started; Halimat has the rule | Halimat's lines (Mon); Dr. Fatima's F7 sign-off (Mon) |
| Halimat | PR 1: spec PR (RF-74 per T-SP1 with the 12:00 case, RF-56(c), MF-15 to 22 outcomes, quit-day line). Thank-you proposal to the founder | Spec PR open, RF-74 and RF-56 rows updated; proposal sent to Kataoka for status | — (merges after Hirao's PR B) |

### Wed 16 Dec: merge and verify

| Person | Task | Done means | Depends on |
|---|---|---|---|
| Dr. Fatima | By 12:00: check RF-10/09 English and Seima's RF-29 AZ/JA. Read the RF-44 and MT-SAFE-02 records and safety notes. Review Kataoka's F7 stories. Compliance PR if the queue is empty | Written approve or change on each; written yes/no on the self-harm sheet; new P0s raised the same day | Sulaman, Seima, Malik (Tue) |
| Sulaman | Merge #255. Merge RF-10/09 after Dr. Fatima's check; tell Seima. F7 part 1 branch: number-pad entry and tests. Owner notes for beta blockers from the test notes | #255 and RF-10/09 merged; F7 branch started; each blocker has a PR or note | Malik's "verified on Android"; Hirao; Dr. Fatima; F7 plan |
| Malik | Merge the records PR. Verify RF-19, 26, 34, 90, 99 in one PR. Rerun case 8 on PR B; 200% check of the status-bar fix | 5 rows verified with tests, or back to open; case 8 noted on PR B | Kataoka reviews; Hirao's PR B |
| Hirao | Merge PR B after case 8; merge checklist (Kataoka reviews). Review RF-10/09. RF-82 branch with pgTAP case (Docker). Time-zone case for Malik. 30 min RF-23 design with Gunduz | PR B and checklist merged; RF-82 pgTAP passes locally; case in the catalogue | Malik; Kataoka; Docker |
| Gunduz | Merge RF-93. RF-23 plan with Hirao (table, sync, erase, export, T-RS5 guard, drop `progress_days`). Staging steps 1-4 only if the password arrived | RF-93 merged; plan in the RF-23 row; branch started; staging written down or flagged | Kataoka reviews RF-93; Hirao; founder password |
| Seima | Merge PR 1. PR 3: batches 3 and 4 re-checked, RF-59 rule in the glossary. RF-14 AZ/JA drafts with back-translations to Dr. Fatima. RF-10/09 AZ/JA into PR 2 once English merges | PR 1 merged; batches 3-4 "ready"; RF-14 drafts sent; PR 2 has all three RFs or Thu | Dr. Fatima's checks; D4 (Tue); Sulaman |
| Halimat | Merge spec PR after PR B. PR 2: wording PR (RF-84, RF-75, RF-59 specs). Design review of any F7 PR | Specs match code and Dr. Fatima's wording; register rows updated | Hirao's PR B; Dr. Fatima confirms RF-84 English (Tue); Seima's rule |
| Kataoka | RF-100 story to Dr. Fatima. First readout draft from days 1-3 (beta blockers only, T-SP8). Merge PR 2. Run the end-of-Wed check; send the founder a short summary | Story sent; readout draft in status; founder told what is done and what rolls | Notes form; Dr. Fatima's review |

## 7. End of Wed 16 check

**Done means, by Wed 16 Dec evening:**
- [ ] The 14 Dec test ran (or moved, with the reason sent the same day); every "read" tester has the APK; G1 record and smoke result merged.
- [ ] Founder decisions 1 and 2 answered; Docker baseline counts in status; every backend PR since then shows its counts.
- [ ] F7 "H" strings signed (Mon), RF-92 merged, shortlists sent to the founder (Tue), D4 English signed.
- [ ] RF-24 merged with provisional masks; RF-44 and MT-SAFE-02 records read by Dr. Fatima.
- [ ] #255 merged and verified on Android; RF-10/09 English and RF-29 AZ/JA merged.
- [ ] PR A, PR B (12:00 cap) and the checklist merged; case 8 passes.
- [ ] F7 test plan merged or in review; F7 stories open; F7 part 1 branch started (or the founder told it moves, T-SC9).
- [ ] At least 5 rows verified (RF-19, 26, 34, 90, 99).
- [ ] Nobody above two open PRs.

**Rolls to Thu 17 onwards:** RF-82 PR (17 Dec); RF-100 ruling (17 Dec); readout (Fri 18); RF-05/10/09 PR merge and batches 1-2 (18 Dec); RF-30 list (18 Dec); RF-14 AZ/JA into the files; F7 AZ/JA PR; F7 part 1 PRs (21 Dec); compliance PR (22 Dec); RF-23 PR (23 Dec); deletion verification batch (RF-06, 07, 08, 11) and the rest of the ~18 rows; RF-25 two-device cases; staging if the password arrives; iPhone build 2 working days after the Apple account.
