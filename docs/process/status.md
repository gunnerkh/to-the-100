# Project status and handoff

Last updated: 29 November 2026 (founder decisions 26-30 recorded). **A new Claude Code session should read this file first**, then `docs/README.md`.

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

**Team decisions by Kataoka (29 Nov, founder did not overrule),** written into the specs:
- Home: the focus card starts on the first screen with its title visible (reading of decision 22), on 390 x 844 and 360 x 800 (`docs/design/home-and-pillars.md`).
- Family tab: AZ "Yaxınlar", JA 「家族」 (glossary G37 updated).
- Onboarding (`docs/design/onboarding.md`, "Team decisions"): if health-data consent is declined, tobacco, alcohol and baseline are not asked until after consent; ticked box + "Not now" is not consent (only the agree action gives consent); skipped birth year means no guessed age, general adult ranges (also in scoring spec 10); "I already have an account" goes to sign-in.
- Paywall: a lab report photo does not count toward the 3 free AI logs a day (`docs/design/paywall.md` section 11).

## Week plan, 30 Nov - 6 Dec (Kataoka)

**Progress, 29 Nov:** every task below has a first delivery merged (#30–#38). Still open: run onboarding and the Maestro flows on a real iPhone and Android phone (needs the developer accounts for iOS); Hirao to answer Gunduz's 7 sync questions in #36; open questions from Halimat (#33), Dr. Fatima (#32) and Seima (#34) for Kataoka.

| Who | Task | Done means |
|---|---|---|
| **Sulaman** | Follow-up PR to #29: apply the onboarding team decisions and Hirao's review fixes; fix the iOS English tab labels; change the JA Family tab to 「家族」 (`ja.ts`, pinned test, Maestro language flow) | Follow-up PR merged, CI green, Hirao approves; consent saved only on ticked box + primary button; screens 5-7 hidden without consent |
| **Malik** | Maestro flows for onboarding | Flows for the happy path, consent declined (screens 5-7 skipped), ticked box + "Not now", skipped birth year and "I already have an account" run in CI or locally with a written result |
| **Hirao** | Review PR #29 (done); answer Gunduz's sync questions (done, PR #30) | Review the onboarding follow-up PR and Gunduz's sync PR |
| **Gunduz** | Sync push and pull between phone and backend | Push and pull work against local Supabase, with pgTAP and unit tests; lab extractions skipped by the quota (paywall 11) noted for the `quota` function |
| **Halimat** | Score-display priority table; meal-photo confirm wireframes; re-check Home frames H3, H4, H6 and L1 against the title-visible focus rule | Table in `docs/design/score-display-rules.md`; confirm-sheet frames added to the wireframes |
| **Dr. Fatima** | Crisis wording; the Azerbaijan adult crisis line; price display rules; send the lawyer question list with the founder | Wording reviewed in `docs/design/need-help.md`; AZ adult line verified or a documented fallback; price display rules added to `docs/design/paywall.md` (open question F6) |
| **Seima** | Native review batch 2 | Batch 2 file with priority strings, including the paywall terms (three cases), `paywall.subscribe` and the new onboarding consent text |
| **Kataoka** | Keep v1 scope; update specs as answers come in | Decisions and PRD current; next task list ready for 14 Dec meeting |

**Small follow-ups:**
- Missing-translation and forbidden-health-word checks in CI (Hirao and Malik).
- Code comments in `tools/ai-eval/src/config.ts` still call the micro-F1 bar "founder-pending"; update with the next ai-eval change (Gunduz).
- Old agent worktrees in `.claude/worktrees/` belong to merged PRs and can be removed with `git worktree remove` after a quick check that none has uncommitted work.

**Still open (team):**
- Onboarding screen 8 without consent: no score can be calculated, so what does the reveal show, and is the mood question asked? (Halimat, Dr. Fatima)
- "I already have an account" when the account has no saved onboarding answers yet (Hirao, Sulaman).
- Micro-F1 judged on the point estimate or the lower end of the 95% interval ([labelling guide 12](../ai/labelling-guide.md#12-open-questions); Kataoka, Gunduz).

## Waiting on the founder
**Decisions** (recommendations in the 28 Nov minutes):
1. Japan alcohol limits (recommended: keep our stricter limits).
2. Clinical advisors: approve `docs/compliance/advisor-brief.md` and budget, contract two.
3. Sign the WHO-5 and AUDIT-C licence emails (`docs/compliance/licence-requests.md`).
4. Budget for two native reviewers (AZ, JA) and usability tests.
5. Brand direction, including how "To-the-100" reads in AZ and JA.
6. Hosting: decided after the Azerbaijani lawyer's advice (decision 30). Lawyer hired by 12 Dec.

**Set-up tasks:** send the Azerbaijani lawyer question list to 2-3 lawyers this week; Apple and Google developer accounts, EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); AI vendor accounts (about $50); first 50 meal photos with consent and no faces.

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
