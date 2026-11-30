# Project status and handoff

Last updated: 30 November 2026 (PRs #48-#53 merged; Kataoka's 30 Nov team decisions; three founder decisions pending; week plan for 30 Nov - 6 Dec rewritten; weekly review stories added). **A new Claude Code session should read this file first**, then `docs/README.md`.

## Where we are
- Specs are done: PRD, decisions log, scoring spec, design specs and wireframes (Home, onboarding, check-in, weekly review, paywall, Need help, permissions), compliance (with lawyer question lists, intended-purpose memo, advisor brief, licence requests), architecture, PR checklist, glossary, string inventory, native review batch 1, test strategy, device test sheet, e2e guide, AI labelling guide, team.
- Code on `main`:
  - `packages/core-scoring`: config-driven score engine with property tests. Malik's two bugs (half-up rounding, level from the unrounded score) are fixed.
  - `packages/core-i18n` (EN, AZ, JA, pseudo-locale), `packages/platform-storage` (encrypted SQLite), `packages/platform-health` (Apple Health and Health Connect, step data).
  - `apps/mobile` (Expo app shell), `apps/backend` (Supabase migrations, row-level security, pgTAP tests, local only; platform-sync started), `apps/e2e` (Maestro flows), `tools/ai-eval` (micro-F1 evaluation runner).
- CI workflow (`.github/workflows/ci.yml`): "Typecheck and test" (typecheck, ESLint with dependency-direction rules, Vitest) and "Database tests" (pgTAP against a local Supabase). **GitHub Actions is paused since 29 Nov 2026** (the founder is not paying GitHub billing for now; jobs fail at once with a billing message). The same checks are run on the Mac before every merge; see "How to work in this repo".
- GitHub: private repo `gunnerkh/to-the-100`. Branch protection on `main`: PR required, conversations resolved, admins included, 0 approvals. **No required status checks** while Actions is paused. When billing is back, make "Typecheck and test" and "Database tests" required again (strict). Dependabot on.
- **Pull requests:**
  - Merged: **#24–#29** (spec settlements, database tests in CI and platform-sync, native review batch 1, paywall/Need help/permission specs, Maestro setup, onboarding flow) and **#30–#38**: #30 Hirao's sync decisions (delete wins), #31 founder decisions 26–30, #32 crisis wording and paywall price rules (Dr. Fatima), #33 Home state priority table and Snap or say confirm screen (Halimat), #34 native review batch 2, #36 sync push/pull RPCs and sync client (Gunduz), #37 onboarding fixes (consent rulings, Hirao's review, test IDs, text fixes), #38 onboarding Maestro flows (Malik; replaces auto-closed #35). PRs #1–#22 were merged or closed earlier.
  - Merged since: up to **#47**, including #43 check-in strings in EN/AZ/JA and the reviewer hiring guide (Seima), #44 check-in answers on the `checkins` table and the server-side free AI log limit (Gunduz), #45 string checks (translations, health words, AZ endings) and check-in e2e flows (Malik), #46 check-in spec 1.0 and the Home-with-score build spec (Halimat), #47 daily check-in sheet and Home Today card (Sulaman).
  - Merged since: **#48–#53**, #48 final AZ and JA for the "Why we ask" texts (Seima), #49 founder decisions 34-36 and the third-round team decisions (Kataoka), #50 sync follow-ups with all seven 5.3.2 decisions in code (Hirao), #51 Home with a score and the Need help screen (Sulaman), #52 `ai-extract` and `quota` edge functions, the Plus fair-use cap and the vendor check (Gunduz), #53 Home and Need help Maestro flows (Malik).
  - Open: Kataoka's PR for the 30 Nov team decisions, the weekly review stories and this status update (this change).
- The team is eight Claude Code agents in `.claude/agents/` (see `docs/process/team.md`): Kataoka (PM), Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (design), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation). Address them by name.
- Last meeting minutes: `docs/meetings/2026-11-28-team-review.md`. Next team meeting: Monday 14 December 2026.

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
3. **Plus fair use** (36): 30 AI reads a day on paid plans, kind message when reached, reviewed after launch (snap-confirm 6, paywall 1 and 11). Open: may the paywall still say "Unlimited" (paywall F9, Dr. Fatima).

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

## Founder decisions pending (asked 30 Nov, not yet answered)
Not recorded in the decisions log until the founder answers. Kataoka's recommendation for each:
1. **Plus 24-hour ceiling and reads before upgrading.** Recommendation: on paid plans, also a ceiling of 60 counted reads in any 24 hours (the same idea as Free's 6, so changing time zones can't add reads); counted reads made on Free earlier that day count toward the day's 30 (one counter, no reset on upgrade; a user who upgrades after 3 reads has 27 left).
2. **Mental-health advisor budget.** Recommendation: approve the budget in `docs/compliance/advisor-brief.md` for one mental-health advisor now, plus a few hours for the Azerbaijani line calls (need-help 5.2). Without this, no crisis line is verified and production shows only emergency numbers, "someone you trust" and the directory.
3. **Paywall wording: "Up to 30 AI reads a day" instead of "Unlimited".** Recommendation: yes. It is true, matches decision 36 and avoids an "Unlimited" claim with a cap in the terms (paywall F9; Dr. Fatima's view to be added).

## Week plan, 30 Nov - 6 Dec (Kataoka)

Delivered so far this week: #43–#53 (check-in, Home with a score, Need help, AI edge functions and fair-use cap, sync follow-ups, Home and Need help flows). Still to do: run onboarding, the check-in and the Maestro flows on a real iPhone and Android phone (needs the developer accounts).

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Snap or say screens, with a fake AI vendor | Camera, voice and "Type it" capture and the confirm screen from `docs/design/snap-confirm.md`, running against a fake vendor (fixed results, error, nothing found, fair-use and Free-limit replies) so no real vendor or account is needed; counted vs not-counted reads as in snap-confirm 6; test IDs under `snap.*`; also the saved "Change country" (need-help 11) and Malik's two small asks (e2e section 3); Hirao approves; local checks pass |
| **Gunduz** | Supabase transport, sign-in and the purge job | The app talks to local Supabase for sync and the AI functions (no more stubs); email sign-in working end to end on local Supabase with a test account (Apple and Google wait for the developer accounts); the 35-day `ai_log_attempts` purge job with a pgTAP test; `apps/backend/README.md` no longer says "proposed"; **Hirao reviews**; database tests pass locally |
| **Hirao** | Reviews; open sync and scoring readings | Gunduz's transport and sign-in PR reviewed (security and RLS); Sulaman's snap or say PR reviewed; the Food "both halves" reading of scoring spec 4 confirmed in writing |
| **Malik** | Dev seed link, iOS test-ID fix, all flows on simulators | The development-only seed link (never in production, unit test for the release path) so `home-score-number.yaml` runs; the iOS test-ID fix in `subflows/check-in-done.yaml`; **every Maestro flow run on an iOS simulator and an Android emulator**, results written in the PR (pass, fail, fixes) |
| **Halimat** | Weekly review build spec 1.0 | `docs/design/weekly-review.md` at 1.0: every step, state and string key, test IDs under `weeklyReview.*`, 200% text frames; she tells Kataoka of any change to the stories' behaviour |
| **Kataoka** | Weekly review stories; decisions; next task list | `docs/product/stories/weekly-review.md` (done in this PR, then aligned with Halimat's 1.0); the three pending founder decisions recorded when answered; next task list ready for the 14 Dec meeting |
| **Dr. Fatima** | Lifeline link | The Lifeline link on the Need help cards checked against the service's own page and recorded with source and date in need-help 5 and `crisisLines.v1` (still `verified: false` until the advisor signs off); her view on paywall F9 |
| **Seima** | Carry on from last week | "Why we ask" AZ and JA and the fair-use sheet text, if not merged yet; then strings for snap or say as Sulaman builds them |

**Founder this week:**
1. **Developer accounts** (Apple Developer and Google Play). This blocks real-phone tests, the paywall (store products and the trial), Sign in with Apple, notifications (push) and the store listings. Apple enrolment as an organisation can take days, so start first.
2. **Google Cloud project** (for Google sign-in and Android set-up).
3. **Answer the 3 pending decisions** above.
4. **Lawyer lists:** send the Azerbaijan questions to 2-3 lawyers (decision 30; hire one by 12 Dec), then Dr. Fatima's Japan, EU and California counsel list.
5. **Controller details** for the privacy policy (legal entity name, address, contact email).
6. **Native reviewers:** hire the AZ and JA reviewers (decision 33) with Seima's hiring guide (`docs/localisation/reviewer-hiring.md`).

**Small follow-ups:**
- Code comments in `tools/ai-eval/src/config.ts` still call the micro-F1 bar "founder-pending"; update with the next ai-eval change: decided, point estimate (Gunduz).
- **Privacy policy:** add the 35-day retention of `private.ai_log_attempts` (AI read counts, no content) (Dr. Fatima; team decision above).
- `en.ts` still has the old "Why we ask" English ("Being smoke-free is…", "How much you drink is…"); Seima replaces it with the decision 35 wording in her AZ/JA PR.
- `apps/backend/README.md` still calls the 35-day purge "proposed"; Gunduz updates it with the purge-job PR this week.
- `docs/qa/e2e.md` says there is no in-app language setting yet; add the language-switch flow once Sulaman builds onboarding T7 (Malik).
- Old agent worktrees in `.claude/worktrees/` belong to merged PRs and can be removed with `git worktree remove` after a quick check that none has uncommitted work.

**Still open (team):**
- "I already have an account" when the account has no saved onboarding answers yet (Hirao, Sulaman).
- Open questions from Halimat (#33), Dr. Fatima (#32) and Seima (#34) not covered by the team decisions above (Kataoka).
- Does a confirmed logged drink change an onboarding non-drinker's Alcohol status? (snap-confirm open question 6; Dr. Fatima, Hirao).
- Paywall F9: may "Unlimited" stay with the 30-a-day fair-use cap (Dr. Fatima). Now also pending founder decision 3 above ("Up to 30 AI reads a day").
- Need help: the automatic sheet for explicit self-harm language is not built yet; it is a launch blocker, including for the onboarding "Something else" text field (Sulaman, TODO in `NeedHelpScreen.tsx`).

## Waiting on the founder
**Decisions** (recommendations in the 28 Nov minutes):
1. Clinical advisors: approve `docs/compliance/advisor-brief.md` and budget, contract two.
2. Sign the WHO-5 and AUDIT-C licence emails (`docs/compliance/licence-requests.md`).
3. Budget for usability test incentives (the native reviewers are approved, decision 33).
4. Brand direction, including how "To-the-100" reads in AZ and JA.
5. Hosting: decided after the Azerbaijani lawyer's advice (decision 30). Lawyer hired by 12 Dec.

Also the three pending decisions of 30 Nov (section "Founder decisions pending" above); pending decision 2 is part of item 1.

**Set-up tasks:** Apple and Google developer accounts (this week; blocking real-phone tests, paywall, Sign in with Apple, notifications, store listings); Google Cloud project (this week); AI vendor accounts with Gunduz (decision 32); lawyer question lists (this week); privacy-policy controller details (this week); hire the two native reviewers with Seima (decision 33, this week); EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); first 50 meal photos with consent and no faces.

When the founder decides, Kataoka records it in `docs/product/decisions-log.md` and updates the PRD through a PR.

## How to work in this repo
- Every change goes through a branch and a pull request; never push to `main`. The founder merges by saying "merge PR #N". Merge one at a time.
- **Checks before every merge (while GitHub Actions is paused):** merge `origin/main` into the branch, then at the root run `pnpm -s turbo run lint typecheck test --force`. If the PR touches `apps/backend`, also run the database tests (Docker Desktop must be running): in `apps/backend`, `supabase db start && supabase test db && REQUIRE_DATABASE=1 bash scripts/test.sh`, then `supabase stop --no-backup`. Post the results as a PR comment, then squash-merge.
- Stacked PRs: merging and deleting a base branch closes every PR built on it. Retarget those PRs to `main` before merging the base.
- If two PRs both change `pnpm-lock.yaml`, the second one: merge `main`, take main's lock file, run `CI=true pnpm install --no-frozen-lockfile`, commit, push.
- Pushing and `gh` commands need the gunnerkh login. The shell's `GH_TOKEN` is kamil01tech, so use:
  `export GH_TOKEN="$(env -u GH_TOKEN gh auth token --user gunnerkh)"` and push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
  Changes to `.github/workflows/` must be pushed with the kamil01tech token (gunnerkh lacks the `workflow` scope); kamil01tech is a collaborator with write access.
- `git`, `gh` and some `pnpm install` steps need to run outside the Claude Code sandbox (keychain and `.git` access).
- For parallel teammate work, run agents with worktree isolation; each commits on its own branch and the main session pushes and opens the PRs. A branch checked out in an agent worktree can't be checked out elsewhere: work inside that worktree or remove it first.
- Node 22 (`.nvmrc`); `pnpm lint`, `pnpm typecheck` and `pnpm test` at the root must pass.
