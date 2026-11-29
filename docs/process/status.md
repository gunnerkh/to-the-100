# Project status and handoff

Last updated: 29 November 2026 (founder decisions 26-33 recorded; week plan for 30 Nov - 6 Dec). **A new Claude Code session should read this file first**, then `docs/README.md`.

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
  - **No open pull requests.**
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

## Week plan, 30 Nov - 6 Dec (Kataoka)

Last week's tasks all have a first delivery merged (#30–#38). Still to do from it: run onboarding and the Maestro flows on a real iPhone and Android phone (needs the developer accounts for iOS).

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Build the daily check-in screens | Check-in screens from Halimat's spec in a PR, with test IDs; answers saved on the phone and the score updates the same day (PRD F3); every card needs an answer or skip; Hirao approves; local checks pass |
| **Halimat** | Final check-in screens and states, then the Home-with-score screens | Check-in frames and states final in `docs/design/daily-check-in.md` and the wireframes, early in the week so Sulaman can build; then Home-with-score frames in `docs/design/home-and-pillars.md`, following the score display rules |
| **Gunduz** | Sync check-in answers; build the daily limit on free AI logs | Check-in answers push and pull against local Supabase with pgTAP and unit tests; the `quota` function counts a read when the server returns a result (discards count; errors, `notFood` and lab photos don't; snap-confirm 6), refuses the 4th for Free users, resets at local midnight, with tests for snap-confirm cases 1, 3, 4, 4a, 4b and 5 |
| **Hirao** | Answer Gunduz's 7 sync questions; review the check-in PR | Written answers on #36 (or a follow-up decisions note); check-in PR reviewed and approved or changes requested |
| **Malik** | Check-in Maestro flows; a local check for missing translations and banned health words | Flows for the check-in happy path, skip, and drinkers vs non-drinkers run locally with a written result; one script fails when an EN key is missing in AZ or JA, or when a banned word (glossary 15, compliance 2.3) appears in a string, and runs in the local pre-merge checks |
| **Dr. Fatima** | Azerbaijan 112 fallback; Health Connect privacy text; counsel questions for Japan, EU and California | The 112 fallback written into `docs/design/need-help.md`; Health Connect privacy policy text drafted (Google Play requirement); paywall and privacy questions for Japanese, EU and California counsel in one list, ready for the founder |
| **Seima** | Check-in AZ and JA text; with Dr. Fatima, the tobacco and alcohol "Why we ask" text | Check-in strings in AZ and JA, `seima-reviewed`, ready for the native reviewers; "Why we ask" text for tobacco and alcohol in all three languages, signed off by Dr. Fatima (alcohol text follows decision 31: no MHLW 40/20 g) |
| **Kataoka** | Keep v1 scope; record decisions; next task list | Decisions log, PRD and status current; next task list ready for the 14 Dec meeting |

**Founder this week:**
1. Apply for the Apple Developer and Google Play developer accounts (Apple enrolment as an organisation can take days, so start first).
2. Send the Azerbaijani lawyer question list to 2-3 lawyers (decision 30; hire one by 12 Dec).

**Small follow-ups:**
- Code comments in `tools/ai-eval/src/config.ts` still call the micro-F1 bar "founder-pending"; update with the next ai-eval change: decided, point estimate (Gunduz).
- `docs/design/daily-check-in.md` (AI rules, "Free plan" bullet) still says "Only saved photo and voice logs count". Halimat updates it with this week's check-in edits to the new rule (discards count, errors don't); until then snap-confirm 6 wins, as that page already says (Halimat).
- `docs/qa/e2e.md` says there is no in-app language setting yet; add the language-switch flow once Sulaman builds onboarding T7 (Malik).
- Old agent worktrees in `.claude/worktrees/` belong to merged PRs and can be removed with `git worktree remove` after a quick check that none has uncommitted work.

**Still open (team):**
- "I already have an account" when the account has no saved onboarding answers yet (Hirao, Sulaman).
- Open questions from Halimat (#33), Dr. Fatima (#32) and Seima (#34) not covered by the second-round team decisions above (Kataoka).

## Waiting on the founder
**Decisions** (recommendations in the 28 Nov minutes):
1. Clinical advisors: approve `docs/compliance/advisor-brief.md` and budget, contract two.
2. Sign the WHO-5 and AUDIT-C licence emails (`docs/compliance/licence-requests.md`).
3. Budget for usability test incentives (the native reviewers are approved, decision 33).
4. Brand direction, including how "To-the-100" reads in AZ and JA.
5. Hosting: decided after the Azerbaijani lawyer's advice (decision 30). Lawyer hired by 12 Dec.

**Set-up tasks:** Apple and Google developer accounts (this week); send the Azerbaijani lawyer question list to 2-3 lawyers (this week); EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); open the approved AI vendor accounts (decision 32) with Gunduz; contract the two native reviewers (decision 33) with Seima; first 50 meal photos with consent and no faces.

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
