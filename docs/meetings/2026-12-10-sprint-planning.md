# Sprint planning meeting, round 2 (10 Dec 2026)

| | |
|---|---|
| Chair | Kataoka (Product Manager) |
| Attendees | Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (UX/UI), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation), Kataoka. Founder: not present; answers the questions in section 6 |
| Input | The eight round 1 reports on `main` (everything merged up to #263): [docs/meetings/2026-12-10-sprint-planning/](2026-12-10-sprint-planning/). Also the [5 Dec minutes](2026-12-05-review-meeting.md), the [findings register](../process/review-findings-2026-12-05.md), the [decisions log](../product/decisions-log.md), the [V1 dates](../product/v1-dates-proposal.md) and [status](../process/status.md) |
| Output | These minutes; register corrections and the new row RF-100; team decisions T-SP1 to T-SP10 in the decisions log; a status update |
| Sprint | Fri 11 Dec to Thu 24 Dec 2026 (10 working days) |
| Founder's brief | "Start new meeting to catch up current status of project and plan next sprint properly." |

## 1. Result in one line

The code for the 14 Dec test is ready, but **no build can be made yet: every EAS build, Android included, waits for the company bundle ID and the EAS organisation**. This sprint puts safety PRs first, restarts F7, and clears the verification backlog. The 2 Mar launch still depends on the advisors, the lawyer and the native reviewers, not on the code.

## 2. What went well and badly

**Went well**
- **33 PRs merged in 5 days (6-10 Dec).** All three P0 code fixes are verified. Every mobile step 2 and step 3 P1 is fixed (Sulaman, 8 PRs). The backend P1s RF-15 to RF-22 are fixed, and the deletion retry now runs with its own retry-only secret.
- **CI works and is required.** Every PR merged today ran "Typecheck and test", "Database tests" and "Sync and AI integration tests" green.
- **F7 is unblocked.** Every prerequisite (RF-01, 02, 06, 07, 08, 11, 20, 27, 38, 39) is on `main`, and the build spec 1.1 and Dr. Fatima's rulings exist.
- **Founder decisions 70-73 came in one day** (physician budget, V1 cut, dates, scoring sign-off).

**Went badly**
- **The build blocker was found late.** My dates plan said "Android needs no store account". That is true, but Android still needs the bundle ID and the EAS organisation. Sulaman and Hirao found it 4 days before the test.
- **The register lagged.** Five rows had the wrong status (RF-19, 21, 86, 88, 91), and reports were written from stale checkouts.
- **Verification is far behind:** 3 rows verified, 36 fixed and waiting.
- **The RF-85 test plan (mine) and the G1 result (Malik) are still not written.**
- **External items are stuck.** The lawyer, the licence emails, the Russian reviewer message and the review batches have been ready to send for over a week.
- **The Undo rule has contradicted itself between spec and code since 5 Dec.**

## 3. State of play

| Area | State | Blocks 14 Dec? | Blocks beta (18 Jan)? |
|---|---|---|---|
| P0s | RF-01, 02, 03 verified. RF-04: physician budget approved; hire by 18 Dec | No | **Yes** (RF-04) |
| Builds (EAS) | Every profile refused: `APP_BUNDLE_ID` is a placeholder (`eas.json:11`), `eas init` not run (`app.config.ts:94`). No Apple account | **Yes** (fallback: local Android build, section 4) | **Yes** |
| G1 gate | Machine ready (Docker, Maestro, Deno, Pixel_7, 26 GB). Waits for the founder's "go" | **Yes** | Yes |
| Safety and consent (app) | Fixed, waiting for verification. Open: RF-05 consent text, RF-14 alcohol note AZ/JA, RF-24 self-harm §10 | No (tester notice covers it) | **Yes** |
| Accessibility | RF-35 and RF-88 in #255; need a device check | No | **Yes** |
| Server and sync | RF-15 to 22 fixed. Open: RF-89 profile sync, RF-23 score snapshots, RF-93 note | No (phone-only, decision 57) | **Yes** |
| CI | Three jobs, two required. Edge-function (Deno) tests never run in CI (RF-97) | No | **Yes** |
| Hosting | No hosted project exists. Hosted checks never run | No | **Yes** |
| F7 health numbers | Ready to build; no screen code yet | No | **Yes** (V1 P0) |
| NT7, Areas to add | Specs ready (#245); built after F7 | No | **Yes** |
| AI vendor | Fake vendor only. Vertex account due 18 Dec. No accuracy number | No | **Yes** (accuracy bar) |
| Localisation | All AZ/JA text is AI drafts. No native reviewer contracted, no batch sent | No (team knows) | **Yes** |
| Self-harm lists (EN, AZ, JA, RU) | All drafts. The release gate blocks preview and production builds | No (dev builds) | **Yes** |
| Advisors and lawyer | None hired; no shortlist sent | No | **Yes** (critical path) |
| Verification | 3 verified, 36 fixed and waiting | No | Yes |

## 4. The 14 Dec internal test

**What it is:** development builds on team and founder phones only. No preview build (team decision T-SP6). No paywall (decision 42). No hosted backend: the app runs phone-only (empty `.env`); sync can be tried against a laptop running `supabase start` on the same Wi-Fi. AI runs on the fake vendor.

**Go, if all six are true on the morning of 14 Dec** (Kataoka checks with Hirao and Malik, and tells the founder):
1. Malik's written G1 result shows no new P0.
2. A development build installs and opens on **at least 2 team Android phones**.
3. Every tester has received Dr. Fatima's **tester notice** and replied "read".
4. Malik's device checklist and Halimat's test script and notes form are ready.
5. The Maestro suite has run on the Pixel_7 emulator from the same commit, with the counts written down.
6. The build is from `main` with all CI jobs green.

**No-go:** the test moves one working day at a time. Kataoka tells the founder the same day, with the reason and the new date.

**Android fallback (if the bundle ID and EAS organisation are not ready by 11 Dec, 12:00):** Sulaman makes a **local development build** (`pnpm android`, local ID `com.tothe100.app`) and installs it by cable on team Android phones. Note: the later EAS build has a different ID, so testers uninstall this one first, and anything stored in it is lost. This needs founder decision 1.

**iPhone:** needs the Apple account (HealthKit entitlement) **and** the bundle ID and EAS organisation. It follows **two working days after the account is active**. Until then there is no VoiceOver check for RF-35 and RF-88.

**Tester notice (Dr. Fatima writes, Kataoka sends on 11 Dec), one page:**
- This is a test build for the team only. Do not share it or install it on anyone else's phone.
- The self-harm phrase lists are drafts, and the crisis lines shown under the "unverified" banner are not checked yet.
- **In a crisis, call your local emergency number.** Do not rely on the app.
- AZ and JA text is draft text that no native speaker has reviewed yet.
- Write problems in the shared notes form, not in chat.

## 5. Team decisions

Recorded in the decisions log as T-SP1 to T-SP10. These are not founder decisions; the founder may overrule any of them.

| # | Decision | Register |
|---|---|---|
| T-SP1 | **Undo rule: Hirao's code wins.** Undo works only on the check-in day the tap was made ("You can undo a tap on the day you made it"; story WR11). There is no next-morning Undo for last night's tap. Hirao adds one cap inside `undoableFocusDays`: a day before today is undoable only in the morning window (until 12:00), so the screen holds no time rules. Halimat changes focus-detail 5.2 and case 8 to match her own 13.1 answer and adds the 12:00 case. Malik tests the new case 8. | RF-74 |
| T-SP2 | **"Fixed" means a test Malik can rerun is named.** A row moves to "fixed" only when the PR is merged **and** its body names the test (file and test name) or the check (script, or the file and line for a docs fix). Otherwise it stays "in PR". This applies from 11 Dec. Rows already fixed keep their status, and Malik finds the evidence. | all |
| T-SP3 | **At most two open PRs per person.** Hirao reviews in this order: safety (self-harm, consent, deletion, privacy), then CI, then build blockers, then features, then docs. A docs-only PR with no health wording and no code can be reviewed by Kataoka instead of Hirao. Hirao adds this to `pr-checklist.md`. | RF-45 |
| T-SP4 | **The register is updated in the same PR.** Every fix PR changes its own register row (status, PR number, the rerunnable test). If two PRs touch the register, the later one merges `origin/main` in. Kataoka checks rows after each merge. | all |
| T-SP5 | **Android correction.** Android needs no store account for development builds, but **every EAS build, Android included, needs the company bundle ID and the EAS organisation**. "Android needs no store account" is no longer listed as a fallback. Kataoka corrects the dates plan. | RF-85 |
| T-SP6 | **14 Dec runs on development builds only**, on team phones, after the tester notice. We do not ask for a team-only preview build with the draft lists. | RF-85 |
| T-SP7 | **Never rebase or force-push.** Update a branch by merging `origin/main` into it. #255 is the first case. | all |
| T-SP8 | **Verify by area, and add rows only for beta blockers.** Malik verifies in batches by area, safety and deletion first. A new register row is added only if it blocks the beta; anything else goes into the owner's notes for the area's next PR. | T-RS1 |
| T-SP9 | **RF-23 starts this sprint.** Gunduz builds score snapshots (storage and sync) first; Sulaman's Home trend and the F6 types follow in January. RF-21 is closed as fixed for the server half; RF-89 carries the phone half and the honest sign-out count. | RF-21, RF-23, RF-89 |
| T-SP10 | **Sent dates, not drafts.** Founder items show a "sent" date in status. An AZ/JA string counts as done only when the batch register shows it as sent. | RF-48, RF-49 |

## 6. Founder decisions needed (6, ranked)

1. **The 14 Dec test without EAS.** If the bundle ID and EAS organisation are not ready by 11 Dec 12:00, may we run 14 Dec on hand-installed local Android development builds, with iPhone following later? **Answered: decision 74, "Yes, local Android" (10 Dec).**
   Options: (a) yes, local Android build; (b) wait for EAS and move 14 Dec; (c) a team-only preview build with the draft lists (Dr. Fatima's conditions).
   **Recommendation: (a).** It keeps the date, costs nothing, and testers only lose test data when they switch builds.
2. **Create an EU staging project now, with test data only?** **Answered: decision 75, "Yes, create it now" (10 Dec).**
   Options: (a) yes now, in an EU region, with test data only and no real users; (b) wait for the lawyer's hosting answer.
   **Recommendation: (a).** No personal data goes in, so it does not need the lawyer. It finds hosting problems (keys, exposed schemas, deletion retry, AI calls) in December instead of during the beta. Gunduz needs the database password sent outside chat.
3. **Oral nicotine (RF-83): pouches, snus and chewing tobacco.** **Answered: decision 76, "Yes, Coming soon" (10 Dec).**
   Options: (a) Coming soon, and Dr. Fatima rewords the Smoke-free lines so they do not say these are scored; (b) add an answer in Version 1 (new scoring rule, physician sign-off, strings in three languages).
   **Recommendation: (a).** It adds no work to the critical path, and the copy stays honest.
4. **Usability test incentives and recruiting (RF-49).** The 18 Jan round is 5 people per language (15 in total), 15 minutes each. **Answered: decision 77, "Yes, a thank-you" (10 Dec).**
   Options: (a) a small thank-you per person (Halimat proposes the amount by 15 Dec); (b) no incentive, friends and family only.
   **Recommendation: (a).** Friends and family are too kind, and people aged 40-70 are harder to recruit without a thank-you.
5. **Approve the "we'll delete your account for you" support process** (draft in #155). **Answered: decision 78, "Yes, adopt it" (10 Dec).**
   **Recommendation: yes.** It is needed before any hosted version, and Dr. Fatima has signed the wording.
6. **Japan's legal check (APPI and medical-device rules): owner and date.** **Answered: decision 79, "Yes, get a quote" (10 Dec).**
   Options: (a) get a quote from Japanese counsel by 8 Jan, and decide by 15 Feb whether Japan launches on 2 Mar; (b) decide now that Japan launches later.
   **Recommendation: (a).** It keeps Japan in the launch until we know the cost.

## 7. Founder actions (chores, ranked)

| # | Action | By |
|---|---|---|
| 1 | **Send the company bundle ID** (reverse domain, decision 43) **and create the EAS organisation**, adding Hirao and Sulaman. Without these there is no EAS build on either platform | **Fri 11 Dec, 12:00** |
| 2 | **The G1 quiet evening "go"** for Malik (decision 50) | **Fri 11 Dec evening** (Sat 12 Dec at the latest) |
| 3 | **The Apple developer account** (was due 10 Dec). Tell Kataoka the day it becomes active | As soon as possible; iPhone follows 2 working days later |
| 4 | **Hire the Azerbaijani lawyer and send the lawyer pack** (decisions 30 and 49; L12 included) | **Sat 12 Dec** |
| 5 | **Send the WHO-5 and AUDIT-C licence emails** (`docs/compliance/licence-requests.md`) | Fri 11 Dec |
| 6 | **Send the Russian reviewer message** (#205, decision 66) | Fri 11 Dec |
| 7 | **Contract the AZ and JA native reviewers.** Send batches 5-7 now; 1-4 after Seima's re-check (16 Dec); 8 after Dr. Fatima's check | Contracts by Fri 18 Dec |
| 8 | **Hire the mental-health and physician advisors** from the shortlists (decisions 38 and 70) | Shortlists arrive Tue 15 Dec; contracts by **Fri 18 Dec** |
| 9 | **The Vertex AI account** (decision 46) | Fri 18 Dec |
| 10 | **A real support email address** (gate RF-31) | Fri 18 Dec |
| 11 | **The Hale name checks** (decision 45, due 7 Dec): where are they? | Fri 11 Dec |
| 12 | **RF-49 answers:** controller details for the privacy policy; the first 50 meal photos (needed by 8 Jan); team test phones for device checks | Tue 15 Dec |
| 13 | After decision 2: the staging database password, sent outside chat | The day of decision 2 |
| 14 | **The Google Play developer account** (closed test and store products; V1 dates assumption) | Mon 4 Jan |

## 8. Sprint plan, 11-24 Dec

**Rules for this sprint:** safety PRs first; at most two open PRs per person (T-SP3); every PR names its RF ID, names a rerunnable test, and updates its register row (T-SP2, T-SP4); update branches by merging `origin/main` (T-SP7); nothing merges without the founder's say. Size: S = half a day or less, M = 1-2 days, L = 3 days or more.

**Hirao's review order:** RF-24 → #255 (RF-35, RF-88) → RF-97 → RF-82 → RF-89 → RF-23 → F7 screens → docs. That is about 12 code reviews in 10 days.

**Malik's capacity:** about 3 rows a day, so about **18 rows verified** in this sprint after the G1, smoke and test-plan days. The rest go first in January.

### Dr. Fatima (first, because others wait on her)

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Tester notice for 14 Dec | RF-85 | One page as in section 4; Kataoka sends it | S | — | 11 Dec |
| 2 | Sign the F7 "H" strings and the "Show details" helper line | F7, NT Open 3 | Written sign-off; Seima and Sulaman can start | S | — | 14 Dec |
| 3 | Rewrite advisor-brief item 8 | RF-92 | Matches F7 ruling 9, RF-13 and HN8 | S | — | 14 Dec |
| 4 | Advisor shortlists with Kataoka | RF-04 | 2-3 names per role sent to the founder | M | Item 3 | 15 Dec |
| 5 | Checks as they come: RF-24, the RF-10 and RF-09 keys, RF-05 AZ/JA, RF-14 English (D4), batch 8 HW rows AZ/JA, `erasePending` AZ/JA, RF-84 | several | Each checked within one working day | S each | The PRs | Rolling |
| 6 | Ruling on sending `first_score_seen` after the account exists | RF-100 | One written line | S | Kataoka's story | 17 Dec |
| 7 | Compliance PR | — | Rows 11 and 13 updated; 3.6 has the queue-drop and health-withdrawal rulings; data inventory items added | M | — | 22 Dec |

### Kataoka

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | 14 Dec test plan and go/no-go list, with Hirao and Malik | RF-85 | Plan in `docs/qa/`; section 4 conditions checked on 14 Dec morning; founder told | S | Founder actions 1-2 | 11 Dec |
| 2 | Send the tester notice; collect "read" from every tester | RF-85 | Every tester replied | S | Dr. Fatima 1 | 13 Dec |
| 3 | F7 stories 0.5 point to spec 1.1, close Open 1, 2 and 5; close notifications Open 3 | RF-77 (part) | Stories match spec and ruling | S | Dr. Fatima 2 | 14 Dec |
| 4 | Correct the dates plan's Android line (T-SP5) and send a revised iPhone date if Apple is late | RF-85 | Plan says what the code needs | S | — | 14 Dec |
| 5 | Advisor shortlists with Dr. Fatima | RF-04 | Sent to the founder | M | — | 15 Dec |
| 6 | RF-30 allowed list: which stub links may stay in the first external build | RF-30 | List in the gate file or gap check | S | — | 18 Dec |
| 7 | `first_score_seen` story with acceptance criteria | RF-100 | Story written; Dr. Fatima checked | S | — | 17 Dec |
| 8 | Test readout: 14 Dec notes turned into rows (beta blockers only, T-SP8) | — | Readout in status | S | 14 Dec test | 18 Dec |
| 9 | Beta blocker board: every unfixed P1 with owner and date | — | One table in status | M | — | 23 Dec |

### Hirao

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Development build profiles; run `eas init` the day the EAS organisation exists; help Sulaman's first EAS build | RF-85 | `eas.json` and `app.config.ts` have no placeholders; a development build is made | M | Founder action 1 | 14 Dec |
| 2 | Deno tests in CI, with Gunduz | RF-97 | A CI log shows the edge-function tests ran and passed; a missing Deno fails in CI | S | Workflow-scope token | 14 Dec |
| 3 | Reviews in the order above | — | No safety PR waits more than one working day | — | — | Daily |
| 4 | 12:00 cap in `undoableFocusDays`, plus a test | RF-74 (code) | T-SP1 rule built; Malik's case 8 passes | S | — | 15 Dec |
| 5 | `pr-checklist.md`: T-SP2, T-SP3, T-SP4; remove "lint: To add" | RF-80 (part) | Checklist matches the team rules | S | — | 15 Dec |
| 6 | Buddy view hides smoke-free and alcohol day counts | RF-82 | `focus_progress_days` is null for both; pgTAP case | S | — | 17 Dec |
| 7 | Note on how Health-imported readings will be stored | RF-39 (note) | One section in architecture 5.3.7 | S | — | 21 Dec |
| 8 | Architecture doc drift, only if the review queue is empty | RF-73 | One doc PR | M | — | 23 Dec |

### Sulaman

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Android development build on 2+ team phones (local now; EAS when the IDs exist) | RF-85 | Installed and opened on 2+ phones | S-M | Founder action 1 or decision 1 | 14 Dec |
| 2 | #255: merge `origin/main` in, TalkBack check, merge | RF-35, RF-88 | Malik verifies on Android; VoiceOver later on iPhone | S | Item 1 | 15 Dec |
| 3 | RF-10 and RF-09 English keys in `en.ts`, and the per-market storage line | RF-10, RF-09 | Keys in, market variant built, Dr. Fatima checked | S | — | 16 Dec |
| 4 | iPhone development build | RF-85 | Installed on team iPhones | S | Apple account, founder action 1 | +2 working days |
| 5 | F7 part 1: number-pad entry and save for the three numbers, with tests and flows (T-RS4) | F7 | Spec 1.1 screens for entry; Malik's F7 plan cases pass | L | Malik 4, Dr. Fatima 2 | 21 Dec |
| 6 | Profile sync, phone half, and the profile in the sign-out count | RF-89 | Lists and wiring done; tests pass | S | Gunduz 3 | 22 Dec |
| 7 | F7 part 2: See all readings, change and delete | F7 | PR open by 24 Dec; merges early January | M | Item 5 | 24 Dec (open) |

### Gunduz

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Deno tests in CI, with Hirao | RF-97 | As Hirao 2 | S | Hirao | 14 Dec |
| 2 | Self-harm §10 rulings | RF-24 | The 18 AZ phrases match; `methodしたい` cases fail correctly; Dr. Fatima checked | M | Seima 1 | 17 Dec |
| 3 | Profile sync, package half | RF-89 | Edit-mode sync with the `wheelchair = NULL` erase; tests | S | — | 17 Dec |
| 4 | Note on old builds and buddy status | RF-93 | Note in `apps/backend/README.md`; Malik adds it to the test plan | S | — | 17 Dec |
| 5 | EU staging project with test data; run the hosted checks | — | Staging step 5, exposed-schemas check and the RF-15 staging run pass; written down | M | Founder decision 2 and action 13 | 22 Dec |
| 6 | Score snapshots: storage and sync | RF-23 | Migration, sync, erase, export and the guard test (T-RS5); PR open | M-L | — | 23 Dec |
| 7 | Stretch: Vertex live call and first eval report | — | One real EU `ai-extract` call with no data kept; accuracy, speed and cost written down | M | Vertex account by 18 Dec, item 5 | 24 Dec |

### Halimat

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Confirm the RF-29 sign-in English (for Seima) | RF-29 | Written yes | S | — | 11 Dec |
| 2 | 14 Dec test script and one notes form | RF-85 | First-week path (onboarding → building state → check-in under 20 s → focus Done and Undo → Areas to add → Need help), at 200% text, in AZ and JA | S | — | 13 Dec |
| 3 | Spec PR: Undo (T-SP1), bar colour, answered Hirao questions marked in the F7 and focus-detail specs | RF-74, RF-56(c) | No contradiction between specs and code | S | Hirao 4 | 15 Dec |
| 4 | Wording PR | RF-84, RF-75, RF-05 (specs), RF-59 | Specs match Dr. Fatima's wording and the glossary | S | Dr. Fatima, Seima | 18 Dec |
| 5 | Design review of Sulaman's F7 PRs | F7 | One review comment per PR | — | Sulaman 5, 7 | Rolling |
| 6 | Usability plan for the 18 Jan round | RF-49 | 5 people per language, 15 minutes, health-numbers section 16 tasks | M | Founder decision 4 | 23 Dec |

### Seima

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Collision report on the 18 AZ rows (draft; the AZ reviewer confirms later) | RF-24 | Report for Gunduz | S | — | 14 Dec |
| 2 | AZ/JA for the Profile "Sign in" row and `erasePending` | RF-29 | `TODO(Seima)` gone; Dr. Fatima checked | S | Halimat 1, Dr. Fatima | 16 Dec |
| 3 | Alcohol caution AZ/JA with back-translations | RF-14 | Drafts to Dr. Fatima | S | — | 17 Dec |
| 4 | Consent keys (version 0.2), reminder primer and AZ storage line in all three languages | RF-05, RF-10, RF-09 | Keys in; Dr. Fatima checked AZ/JA | M | Sulaman 3 | 18 Dec |
| 5 | F7 AZ/JA strings | F7 | Keys in for Sulaman's part 1 | M | Dr. Fatima 2 | 21 Dec |
| 6 | Batches ready to send: re-check 3 and 4, then 1 and 2; add the photo-library prompt | RF-48 | Batch register shows each "ready"; 1-4 ready by 16 Dec | M | — | 16 Dec (1-4), 23 Dec (rest) |

### Malik

| Order | Task | RF | Done means | Size | Depends on | By |
|---|---|---|---|---|---|---|
| 1 | Device checklist for the development build | RF-85 | Checklist in `docs/qa/` | S | — | 11 Dec |
| 2 | G1 run and full Maestro suite on Pixel_7; the by-hand crisis-flow run | G1, RF-42, RF-44 | Written G1 result; flows run, passed and failed counted in the register; RF-44 run record | M | Founder action 2 | 12 Dec |
| 3 | 14 Dec smoke run on team phones, notes with Halimat | RF-85 | Result written by end of day | S | Sulaman 1 | 14 Dec |
| 4 | F7 test plan | F7 | Plan in `docs/qa/`; Sulaman builds against it | M | — | 15 Dec |
| 5 | TalkBack check on #255 | RF-35, RF-88 | Verified on Android | S | Sulaman 2 | 15 Dec |
| 6 | Verify fixed rows, about 3 a day: safety and deletion (RF-19, 26, 34, 90, 99, 06, 07, 08, 11), then consent and privacy (RF-15 to 18, 22, 94), then new sprint fixes | many | About 18 rows "verified", each with its test written down, or back to "open" | L | — | 24 Dec |
| 7 | Two-device cases and DA51 | RF-25, RF-31 | 4 cases pass in the `REQUIRE_STACK=1` job; DA51 updated | M | — | 22 Dec |

## 9. Risks to the 2 Mar launch

1. **Advisors hired after 18 Dec:** launch moves day for day. No shortlist has been sent yet. (Kataoka and Dr. Fatima, 15 Dec.)
2. **Native reviewers and the self-harm lists:** the release gate blocks every preview and TestFlight build until all four lists are natively reviewed and signed. No reviewer is contracted and the Russian message is unsent. **If the lists are not signed by about 15 Jan, the 18 Jan beta cannot start.**
3. **Lawyer after 12 Dec, or a hosting answer after 8 Jan:** no hosted backend, so no beta.
4. **Bundle ID, EAS organisation and Apple account:** no iPhone builds and no TestFlight. Google Play is still needed by 4 Jan.
5. **AI accuracy:** Vertex has never been called; no accuracy number; the first 50 meal photos are unconfirmed. A miss costs about 2 weeks.
6. **Review and verification bottleneck:** Hirao reviews everything; Malik verifies about 3 rows a day against 36 waiting.
7. **The holidays:** lawyers, advisors and reviewers answer slowly from 24 Dec to early January.
8. **Japan legal check and the WHO-5 and AUDIT-C licences** have no answer yet.

## 10. Not in this sprint

- NT7 (Me → Notifications) and Areas to add screens: after F7 (January).
- The F7 lab photo flow; F6 workouts, weight and blood pressure; the Home trend (RF-23 app side).
- RevenueCat (decision 60), Buddy (F10) and Progress (F12) build work.
- RF-98 legacy keys (January), RF-96 upgrades, RF-62 and RF-60 banned words, feature folder moves (RF-28), and other P2s unless they touch the same lines.
- Building RF-100 (the story only this sprint; the build is in January).
- An oral-nicotine answer (founder decision 3) and a team-only preview build (T-SP6).
- Anything new for Version 1: it goes to Coming soon.

## 11. Register changes made today

Checked against `main` by Kataoka: RF-19 fixed (#248, #262); RF-21 fixed for the server half (#249), the phone half is RF-89 (`localOnlyRecordTables` is still empty, `appSync.ts:102`); RF-86 fixed (#225, architecture 7.5 §7, lines 1196-1205); RF-91 fixed (both spec lines now only record the removal); RF-35 and RF-88 in PR (#255). New row **RF-100** (P1, `first_score_seen` before sign-in). Counts: **4 P0, 59 P1, 36 P2, 1 closed (100 rows)**.
