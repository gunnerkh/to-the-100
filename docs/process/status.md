# Project status and handoff

Last updated: 28 November 2026. **A new Claude Code session should read this file first**, then `docs/README.md`.

## Where we are
- Specs are done: PRD, decisions log, scoring spec, design specs, compliance, architecture, PR checklist, glossary, team.
- Code on `main`: `packages/core-scoring` (config-driven score engine, 59 tests).
- GitHub: private repo `gunnerkh/to-the-100`. CI "Typecheck and test" on every PR. Branch protection on `main`: PR required, CI green and branch up to date, conversations resolved, admins included, 0 approvals. Dependabot on.
- The team is eight Claude Code agents in `.claude/agents/` (see `docs/process/team.md`): Kataoka (PM), Hirao (tech lead), Sulaman (mobile), Gunduz (backend and AI), Halimat (design), Malik (QA), Dr. Fatima (clinical and compliance), Seima (localisation). Address them by name.
- Week 1 plan (30 Nov - 6 Dec) is in `docs/meetings/2026-11-28-team-review.md`. Next team meeting: Monday 14 December 2026.

## Open pull requests
| PR | What | Notes before merging |
|---|---|---|
| #11 | AI evaluation labelling guide and runner (Gunduz) | Changes `pnpm-workspace.yaml` and `pnpm-lock.yaml` |
| #12 | Mobile app shell, core-i18n, platform-storage (Sulaman) | Also changes the lock file: whichever of #11/#12 merges second must be updated with `main`, then run `pnpm install` to regenerate `pnpm-lock.yaml`, commit, wait for CI. Hirao to approve deviations: iOS 16.4 minimum, expo-sqlite instead of op-sqlite, Node 22.13+ |
| #13 | Home and onboarding wireframes, score-display rules (Halimat) | Fit verdict: 200% text fails the current Home spec; her recommended large-text layout needs Kataoka's agreement before the spec changes |
| #1-#4 | Dependabot updates (actions, vitest) | Check CI; vitest 5 is a major version |

The founder merges by saying "merge PR #N". Merge one at a time: after each merge, update the next PR with `main` and wait for CI.

## Work still running or unfinished
- **Malik: hardening core-scoring tests.** Worktree `.claude/worktrees/agent-ac51ef1fd338e9b13`, branch `scoring-tests-hardening`, started from the old `scoring-config-driven` branch (PR #9, since squash-merged). When it is committed: rebase onto `origin/main` (`git rebase --onto origin/main origin/scoring-config-driven`), run `pnpm --filter @tothe100/core-scoring test`, push, open a PR. Any bugs he found are marked `it.fails` for Hirao.
- **Follow-ups raised by the team** (not started):
  - Design docs still say "AI read this. Please check.", use old mood labels and the old "Body" group name (Halimat, using the glossary).
  - Japanese standard-drink examples overcount alcohol (a 350 ml beer is about 14 g); Dr. Fatima to fix.
  - `docs/architecture/architecture.md` says CI runs lint; it does not yet (Hirao).
  - Lint (ESLint with dependency-direction rules), missing-translation and forbidden-health-word checks in CI (Hirao and Malik).
  - Old agent worktrees in `.claude/worktrees/` can be removed once their PRs are merged (`git worktree remove`).

## Waiting on the founder
**Decisions** (from the 28 Nov meeting; recommendations in the minutes):
1. Azerbaijani lawyer: send `docs/compliance/lawyer-questions-azerbaijan.md`, hire. Decides where the production backend is hosted. **The founder will decide hosting after speaking to the lawyer.** Until then, only a local Supabase is used.
2. AI accuracy metric (recommended: micro-F1 ≥ 0.85 per cuisine).
3. Huawei phones (recommended: not supported in v1).
4. Free month as a store-managed trial (recommended).
5. Family plan rules (recommended: Apple Family Sharing off; members who leave keep their data and return to free).
6. Japan alcohol limits (recommended: keep our stricter limits).
7. Clinical advisors: approve brief and budget, contract two.
8. Sign WHO-5 and AUDIT-C licence requests.
9. Budget for two native reviewers (AZ, JA) and usability tests.
10. Brand direction, including how "To-the-100" reads in AZ and JA.

**Set-up tasks:** Apple and Google developer accounts, EAS organisation, bundle ID (placeholder `com.tothe100.app`), legal entity; 6-8 test phones (incl. Azerbaijan and Japan); AI vendor accounts (about $50); first 50 meal photos with consent and no faces.

When the founder decides, Kataoka records it in `docs/product/decisions-log.md` and updates the PRD through a PR.

## How to work in this repo
- Every change goes through a branch and a pull request; never push to `main`.
- Pushing and `gh` commands need the gunnerkh login. The shell's `GH_TOKEN` is kamil01tech, so use:
  `export GH_TOKEN="$(env -u GH_TOKEN gh auth token --user gunnerkh)"` and push with
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push ...`.
  Changes to `.github/workflows/` must be pushed with the kamil01tech token (gunnerkh lacks the `workflow` scope); kamil01tech is a collaborator with write access.
- `git`, `gh` and some `pnpm install` steps need to run outside the Claude Code sandbox (keychain and `.git` access).
- For parallel teammate work, run agents with worktree isolation; each commits on its own branch and the main session pushes and opens the PRs.
- Node 22 (`.nvmrc`); `pnpm typecheck` and `pnpm test` at the root must pass.
