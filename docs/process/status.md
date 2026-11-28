# Project status and handoff

Last updated: 28 November 2026 (after weeks 1 and 2). **A new Claude Code session should read this file first**, then `docs/README.md`.

## Where we are
- Specs are done: PRD, decisions log, scoring spec, design specs and wireframes, compliance (with lawyer question lists, intended-purpose memo, advisor brief, licence requests), architecture, PR checklist, glossary, string inventory, test strategy, device test sheet, AI labelling guide, team.
- Code on `main`:
  - `packages/core-scoring`: config-driven score engine with property tests. Malik's two bugs (half-up rounding, level from the unrounded score) are fixed.
  - `packages/core-i18n` (EN, AZ, JA, pseudo-locale), `packages/platform-storage` (encrypted SQLite), `packages/platform-health` (Apple Health and Health Connect, step data).
  - `apps/mobile` (Expo app shell), `apps/backend` (Supabase migrations, row-level security, pgTAP tests, local only), `tools/ai-eval` (micro-F1 evaluation runner).
- CI on every PR: "Typecheck and test" plus Lint (ESLint with dependency-direction rules). Vitest 5 across the workspace.
- GitHub: private repo `gunnerkh/to-the-100`. Branch protection on `main`: PR required, CI green and branch up to date, conversations resolved, admins included, 0 approvals. Dependabot on.
- **No open pull requests.** PRs #1-#22 are merged or closed.
- The team is eight Claude Code agents in `.claude/agents/` (see `docs/process/team.md`): Kataoka (PM), Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (design), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation). Address them by name.
- Last meeting minutes: `docs/meetings/2026-11-28-team-review.md`. Next team meeting: Monday 14 December 2026.

## Next plan (Kataoka)
**Team sprint:**
- **Kataoka:** settle three open questions and update the specs: (1) sitting/TV time sync vs the PRD's "phone-only" rule, (2) whether the weekly review runs on baseline days, (3) the large-text (200%) Home layout from Halimat's fit check.
- **Hirao and Gunduz:** run the database (pgTAP) tests in CI; start the sync layer between the phone and the backend.
- **Sulaman:** build the onboarding screens (about 9 screens, see `docs/design/onboarding.md`).
- **Halimat:** specs for the paywall, Need help and permission screens, including the Android 13-and-older rationale screen for Health Connect.
- **Seima:** choose the priority strings for native review, including the new AZ and JA text from platform-health.
- **Malik:** set up end-to-end tests (Maestro).

**Small follow-ups:**
- `docs/architecture/architecture.md` should say CI now runs lint (Hirao).
- Missing-translation and forbidden-health-word checks in CI (Hirao and Malik).
- Old agent worktrees in `.claude/worktrees/` all belong to merged PRs and can be removed with `git worktree remove` after a quick check that none has uncommitted work.

## Waiting on the founder
**Decisions** (recommendations in the 28 Nov minutes):
1. Azerbaijani lawyer: send `docs/compliance/lawyer-questions-azerbaijan.md`, hire. Decides where the production backend is hosted. **The founder will decide hosting after speaking to the lawyer.** Until then, only a local Supabase is used.
2. AI accuracy metric (recommended: micro-F1 ≥ 0.85 per cuisine).
3. Huawei phones (recommended: not supported in v1).
4. Free month as a store-managed trial (recommended).
5. Family plan rules (recommended: Apple Family Sharing off; members who leave keep their data and return to free).
6. Japan alcohol limits (recommended: keep our stricter limits).
7. Clinical advisors: approve `docs/compliance/advisor-brief.md` and budget, contract two.
8. Sign the WHO-5 and AUDIT-C licence emails (`docs/compliance/licence-requests.md`).
9. Budget for two native reviewers (AZ, JA) and usability tests.
10. Brand direction, including how "To-the-100" reads in AZ and JA.

**Set-up tasks:** Apple and Google developer accounts, EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); AI vendor accounts (about $50); first 50 meal photos with consent and no faces.

When the founder decides, Kataoka records it in `docs/product/decisions-log.md` and updates the PRD through a PR.

## How to work in this repo
- Every change goes through a branch and a pull request; never push to `main`. The founder merges by saying "merge PR #N". Merge one at a time: after each merge, update the next PR with `main` and wait for CI.
- If two PRs both change `pnpm-lock.yaml`, the second one: merge `main`, take main's lock file, run `CI=true pnpm install --no-frozen-lockfile`, commit, push.
- Pushing and `gh` commands need the gunnerkh login. The shell's `GH_TOKEN` is kamil01tech, so use:
  `export GH_TOKEN="$(env -u GH_TOKEN gh auth token --user gunnerkh)"` and push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
  Changes to `.github/workflows/` must be pushed with the kamil01tech token (gunnerkh lacks the `workflow` scope); kamil01tech is a collaborator with write access.
- `git`, `gh` and some `pnpm install` steps need to run outside the Claude Code sandbox (keychain and `.git` access).
- For parallel teammate work, run agents with worktree isolation; each commits on its own branch and the main session pushes and opens the PRs. A branch checked out in an agent worktree can't be checked out elsewhere: work inside that worktree or remove it first.
- Node 22 (`.nvmrc`); `pnpm lint`, `pnpm typecheck` and `pnpm test` at the root must pass.
