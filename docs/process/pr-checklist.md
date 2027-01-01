# Pull request checklist

Every pull request must pass this checklist before it is merged into `main`. The short version is in the PR template (`.github/pull_request_template.md`); this page explains each item.

Sections A to D apply to **every** PR, and so do the [pre-device section](#until-test-phones-exist-t-rs11) while it is in force, and the [checks and sprint rules](#checks-and-sprint-rules). Sections E to M apply only when the PR touches that area; tick "Not affected" when it doesn't.

## Until test phones exist (T-RS11)

Team decision T-RS11 (review sprint, 5 Dec 2026; RF-45). These rules apply until the team has an iPhone and a mid-range Android test phone, and they replace the device items in C until then.

1. **Template filled in.** Every section of the PR template has content, or says "Not affected". "How it was tested" says plainly **"no device yet"**, then lists what ran: unit tests, simulator, emulator, Maestro flows, pgTAP.
2. **Register ID first.** During the fix sprint the PR title starts with its register ID, for example "RF-28: ...", from the [findings register](review-findings-2026-12-05.md).
3. **One review comment before merge.** Hirao reviews code, and Dr. Fatima reviews health wording. When the only reviewer is also the author, an AI code review counts instead. The comment has to be on the PR, not in chat.
4. **Size.** Over about 400 changed lines, not counting tests, translations and data lists, the PR body gives a one-line reason.
5. **Checks.** Local checks pass (`CI=true pnpm -s turbo run lint typecheck test --force`). For backend or sync PRs, the body gives the counts of the three Docker jobs run locally (see the rules below). Every job on GitHub is read before the merge.

<a id="sprint-rules-while-github-actions-is-paused"></a>

## Checks and sprint rules

**GitHub Actions runs again since 27 Dec 2026:** every job in `ci.yml` for every pull request (six since 31 Dec, one of them runs twice). It was paused before that. The rules below come from team decisions T-SP2 to T-SP4 ([sprint planning, 10 Dec](../meetings/2026-12-10-sprint-planning.md)) and T-SC1, T-SC2 ([status check, 12 Dec](../meetings/2026-12-12-status-check.md)), and founder decision 82, all in the [decisions log](../product/decisions-log.md). They apply to every PR.

1. **Before every merge: run the local checks and, for backend or sync changes, the three Docker jobs, and read every job on GitHub.**
   - **On GitHub, every PR:** every job in `.github/workflows/ci.yml`. Wait until all have finished on the PR's last commit. If one is red, find out why before merging, and write the reason in the PR. GitHub doesn't block the merge by itself (see [branch protection](#what-branch-protection-on-main-enforces-now)).
   - **Local checks, every PR.** From the worktree root: `CI=true TURBO_TELEMETRY_DISABLED=1 pnpm -s turbo run lint typecheck test --force`. Paste the result line (tasks successful, cached and total) and the commit it ran on in the PR body.
   - **Docker jobs (T-SC2).** A PR that touches `apps/backend` (migrations, edge functions, SQL), `packages/platform-sync`, the sync code in `packages/platform-storage` or `apps/mobile/src/sync` also runs the Database, Edge function and Sync/AI jobs locally with Docker Desktop on (decision 82). The author pastes pass and fail counts for all three; the reviewer does not approve without them. The commands, as in `.github/workflows/ci.yml`:
     - Database: in `apps/backend`, `supabase db start`, `supabase test db`, `REQUIRE_DATABASE=1 bash scripts/test.sh`, then `supabase stop --no-backup`.
     - Edge functions: from the repo root, `REQUIRE_DENO=1 bash apps/backend/scripts/test-functions.sh`.
     - Sync/AI: in `apps/backend`, `supabase start -x studio,imgproxy,realtime,storage-api,logflare,vector,supavisor,postgres-meta`; `REQUIRE_DATABASE=1 bash scripts/test-receipt-roundtrip.sh`; then in `apps/mobile`, `REQUIRE_STACK=1 pnpm test:export-integration --ci`, `REQUIRE_STACK=1 pnpm test:sync-integration --ci` and `REQUIRE_STACK=1 pnpm test:ai-integration --ci`; then in `apps/backend`, `supabase stop --no-backup`.
   - **Build commit (T-SC1).** For a test build, go item 6 means every job on GitHub is green on the build commit, and all local checks too, run by Hirao, with the result line in the test plan. Only while GitHub Actions is paused are the local checks enough; then the Docker jobs are not part of go item 6. A store build has its own steps: [first-testflight.md, section 4](first-testflight.md#4-commands-hirao-or-sulaman-on-a-mac).
2. **Fixed means rerunnable (T-SP2).** A register row moves to "fixed" only when its PR is merged **and** names a test or check Malik can rerun: test file and test name, a script, or file and line for a docs fix. Otherwise it stays "in PR". A code fix adds a test that fails on the old code and passes with the fix; say in the PR that you ran it both ways. A boundary test that the old code already passed (for example the minute before a cut-off) is named as a guard, not as the failing test.
3. **Two open PRs each, and review order (T-SP3).** At most two open PRs per person; open a new one only when a slot is free (T-SC8). Hirao reviews in this order: safety (self-harm, consent, deletion, privacy), CI, build blockers, features, docs. A docs-only PR with no health wording and no code may be reviewed by Kataoka instead.
4. **Every fix PR updates its own register row (T-SP4)** in the [findings register](review-findings-2026-12-05.md), in the same PR: status, PR number and the rerunnable test. If two open PRs touch the register, the later one merges `origin/main` in (never rebase or force-push, T-SP7). Kataoka checks the rows after each merge.

## A. Before opening the PR

- **Small and focused.** One change per PR. Aim for under about 400 changed lines (excluding tests, lock files and translations). Split larger work.
- **Clear description:** what changed, why, how it was tested, screenshots or screen recordings for any UI change (light and dark, default and large text).
- **Linked:** the issue, PRD feature (for example F3) or decision it implements.
- **Branch up to date** with `main`; no merge conflicts.

## B. Three self-review passes

Read your own diff three times, each time with a different question. Do them separately; one combined pass misses things.

| Pass | Question | Look for |
|---|---|---|
| 1. Correctness | Does it do what the spec says, in every case? | Logic against the PRD, scoring spec or design spec; edge cases (no data, permission denied, offline, first day, large numbers, time zones, other languages); error handling; nothing left half-done (TODOs, debug logs, commented-out code) |
| 2. Code quality | Would a new developer understand and safely change it? | Project conventions (dependency direction `apps → feature → platform → core`, imports only through package `index.ts`, named exports, `type` over `interface`, arrow functions); clear names; small functions; no duplication; no `any` or unchecked casts; no dead code |
| 3. User and risk | What could this do to a real user, their data or their trust? | Copy and tone; health wording; privacy (what data goes where); every free-text field goes through the self-harm check, edits included (T-RS12, section F); accessibility; performance on a cheap Android phone; what happens if this fails in production; can it be switched off (feature flag) |

After the PR is open, do a **fourth pass in the GitHub diff view**: reviewing in a different tool catches things the editor hid.

## C. Testing

- **Automated tests added or updated** for the change; the local checks and all jobs on GitHub are green (see [checks and sprint rules](#checks-and-sprint-rules)). The job "Typecheck and test" runs typecheck, lint and unit tests. Lint enforces dependency direction, entry-point-only imports, named exports, `type` over `interface`, arrow functions and no `any`; clear names, small functions and no duplication in pass 2 still need a human.
- **Run the checks locally first** with Node 22.18 or later (`.nvmrc` pins 22.18.0, so `nvm use` picks it up; `app.config.ts` needs it) and pnpm: `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- **Core logic is unit-tested** (`core-*` packages). Scoring changes must add or update spec test cases.
- **Manual test on real devices:** at least one iPhone and one mid-range Android phone, with notes in the PR. Until test phones exist, follow [T-RS11](#until-test-phones-exist-t-rs11) instead.
- **States checked:** loading, empty, error, offline, permission denied, first-time user, returning user (see [design foundations](../design/README.md#7-standard-states)).
- **Regression check:** the main flows still work: onboarding, daily check-in, home, weekly review.
- **No flaky or skipped tests** added. Any `skip` must have an issue link and an owner.

## D. Reviewer

- **At least one other reviewer** approves (or, while working solo, a fresh-eyes review after at least a few hours away, plus an AI code review). Branch protection does not enforce approvals yet (see below), so this is on the author.
- **CodeRabbit** comments on every PR to `main` that isn't a draft or from Dependabot (settings: `.coderabbit.yaml`). If it hasn't started, or has paused after several pushes, comment `@coderabbitai review`. It is an extra pair of eyes: it never approves, changes code or merges, and it does not count as any review required on this page, including the "AI code review" above and in T-RS11. Check each finding against the code before acting on it. Answer its threads one by one; don't use `@coderabbitai resolve` to close them all, and don't put `@coderabbitai summary` in a PR description, because it is replaced with CodeRabbit's text.
- **Review comments answered:** each fixed, or replied to with a reason. No unresolved threads (branch protection blocks the merge until every conversation is resolved).

## What branch protection on `main` enforces now

| Rule | Setting |
|---|---|
| Pull request required | Yes; no direct pushes to `main` |
| Required status checks | None. The founder removed the required checks on 12 Dec 2026 (amends decision 69; [status check](../meetings/2026-12-12-status-check.md)). The jobs run again since 27 Dec, but GitHub doesn't block a merge on them; whether it should is the founder's decision. The [checks](#checks-and-sprint-rules) are the team's own rule |
| Branch up to date | Yes; the PR must be up to date with `main` before merging |
| Conversations resolved | Yes; all review threads must be resolved |
| Force pushes and branch deletion | Blocked |
| Applies to admins | Yes; admins follow the same rules |
| Required approvals | 0 while working solo; raise to 1 when a second developer joins |

Everything else on this page (self-review passes, device tests, language and clinical review) is checked by people, not by GitHub.

## E. Language and localisation (any user-facing text)

Applies to English, Azerbaijani and Japanese, and any future language.

- **No hard-coded strings.** All text goes through `core-i18n` keys; plurals use ICU plural rules.
- **All three languages added** in the same PR (or the PR is behind a feature flag until they are).
- **Human-written, natural language.** Machine translation may be a first draft only. A native speaker reviews every new or changed string for:
  - correct grammar and spelling;
  - natural, warm, human wording (reads like a person talking, not a translated manual);
  - the right register: Azerbaijani uses the respectful "Siz" form; Japanese uses polite です/ます style; English is plain and friendly;
  - consistent terms from the glossary (pillar names, "score", "check-in", "weekly review", "buddy");
  - culturally fitting examples (local foods, drinks, names, holidays, weekends).
- **Fits on screen:** checked at default and 200% text size; Azerbaijani can be about 40% longer than English; Japanese line breaks look right.
- **Formats:** dates, times, numbers and units follow the region (kg or lb, mmol/L or mg/dL, 24-hour clock).
- **Tone rules** from the [design foundations](../design/README.md#4-tone-and-copy): no guilt, no exclamation marks in system copy, no "please" or "simply".
- **Glossary updated** if a new term is introduced.
- **Self-harm check in every language.** Free text the person types or says is checked against every language list in `@tothe100/core-self-harm-check`, whatever the app language (RF-01, RF-11). A new app language needs its own list first.

## F. Health wording and compliance (any health-related text, store text or notification)

- Checked against the wording table in the [compliance doc](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads): no diagnosis, no "high/low/abnormal", no disease names attached to the user, no lifespan predictions, no treatment claims.
- **Clinical advisor review** for new health statements, crisis-related screens, or changes to safety notes.
- **Notifications** use neutral lock-screen text (no alcohol, smoking, weight, mood or health-number words).
- **Need help? / crisis flow** unchanged, or re-tested with the crisis test cases if touched.
- **Every free-text field is checked by the self-harm check (T-RS12).** This applies to every PR that adds or changes a text field, whatever its area, and to edits of text already saved as well as new text. Any new or changed `TextInput` that takes the person's own words (item names, renames, notes, transcripts, "Something else") calls the automatic Need help check (`useAutoHelpSheet().check`, or `onTypedText` in Snap) once the text is final, before it is sent to the AI or stored (RF-11).
  - Exempt only fields that cannot hold sentences: numbers and amounts, email addresses, and one-time codes or PINs. Every other text field is checked by default, including names, nicknames and search boxes. To exempt one, name it in the PR and get Dr. Fatima's OK.
  - Name each checked field in the PR description.
  - Add a test: an explicit phrase opens the sheet; an idiom from the test set does not open it.
  - Check final text only. On a match, nothing is sent, counted or recorded (SF1, 4.4). At most once per log or answer. Use `kind: 'answer'` for fields that are not logs (4.3.1).

## G. Privacy and data

- **No new data leaves the phone** unless it is listed in the [data inventory](../compliance/compliance.md#34-data-inventory-and-retention); if it does, the inventory and privacy policy are updated in the same PR.
- **Consent respected:** the feature checks the right consent before reading or sending data.
- **No third-party SDK** that receives health data; any new dependency that sends data anywhere is called out in the description.
- **Event names are neutral** (no health status in names or properties).
- **No secrets** in code, logs or screenshots; logs contain no health values.
- **Export and deletion** include any new stored data.

## H. Accessibility

- Text at least 17-18 pt body; tap targets at least 48 pt.
- Works at 200% text size without hiding the main action.
- Every control has a screen-reader label; tested with VoiceOver or TalkBack for new screens.
- No meaning carried by colour alone; contrast at least 4.5:1.
- Reduced motion respected.

## I. Design fidelity (UI changes)

- Matches the Figma frame and the screen spec; differences explained in the PR.
- One primary button per screen; no red for scores or trends.
- Light and dark mode checked; iPhone SE-size and large-phone layouts checked.

## J. Scoring changes (anything in `core-scoring` or its config)

- Matches the [scoring spec](../scoring/scoring-spec.md); the spec is updated in the same PR.
- Config `version` bumped when any weight, threshold or table changes; release note drafted for the Progress tab ("Scoring updated").
- Spec test cases added or updated; all pass.
- Clinical advisor sign-off for changes to provisional values.
- Decision recorded in the [decisions log](../product/decisions-log.md).

## K. AI changes (prompts, models, schemas, vendors)

- AI evaluation set re-run; accuracy, latency and cost per log reported in the PR (launch bar: 85% food-group accuracy).
- Output schema still strict; no free-text medical advice possible.
- Vendor still meets region, no-retention and no-training requirements.
- Photos and audio still deleted after extraction (tested).

## L. Backend and data changes (migrations, RLS, edge functions)

- Migrations are reversible or have a written rollback plan; tested on a copy of staging data.
- Row-level security tests updated and passing; a user can never read another user's data.
- Older app versions keep working (backward-compatible API and sync).
- New tables included in export and deletion.
- Unique keys on synced tables are live-only (`where not deleted`), and lookups by natural key add `and not deleted` (architecture 5.3.2, decision 2; a pgTAP guard checks the indexes).
- Service-role code that writes synced tables (the `invite` edge function, scheduled jobs) keeps each transaction under 5 seconds: one statement per transaction, or `set local statement_timeout = '5s'` first. Pull's 10-second settle window depends on it (architecture 5.3.2, decision 7).
- **Never expose the `net` schema:** not in the Data API exposed schemas, and no view or function over it. Never put a service-role key, or any secret other than the retry-only one, in a pg_net request, and never put personal data (user ids, emails, health or account data) in its URL, headers or body. Any database role can read pg_net's queue (architecture 11.1, RF-99).

## M. Dependencies, performance and release

- **New dependencies:** needed, maintained, licence compatible (MIT, Apache 2.0, BSD), size checked; explained in the PR.
- **Performance:** no noticeable slowdown on a mid-range Android phone; Home still opens in under 2 seconds.
- **Feature flag** for risky or partial features.
- **Store impact:** new permissions, health data types or purchase changes noted (they may need App Store / Play declarations).
- **Docs updated:** PRD, specs, architecture or compliance docs changed in the same PR when behaviour changes.

## Glossary to create

A shared terminology list in `docs/process/glossary.md` with the approved English, Azerbaijani and Japanese term for each pillar, screen and key word. Translators and reviewers use it to keep wording consistent. To be written with native speakers.

## Automation

| Check | How | Status |
|---|---|---|
| Typecheck, lint and unit tests | Local checks before every merge: `CI=true pnpm -s turbo run lint typecheck test --force`, with the result line in the PR. The job "Typecheck and test" in `.github/workflows/ci.yml` runs typecheck, lint and tests again for every PR since 27 Dec 2026 | Done (local and on GitHub) |
| Database, edge function, and sync and AI tests | Three more jobs in `.github/workflows/ci.yml`, for every PR; locally with Docker for backend and sync PRs | Done (local and on GitHub) |
| Branch protection | Rules listed in [What branch protection on `main` enforces now](#what-branch-protection-on-main-enforces-now) | Done (0 approvals while solo; raise to 1 later) |
| Dependency updates | Dependabot: npm weekly (dev dependencies grouped), GitHub Actions monthly (`.github/dependabot.yml`) | Done |
| Lint | ESLint, in the local checks above and in the job "Typecheck and test" | Done |
| Missing translations | Vitest in `pnpm test` (`packages/core-i18n/src/checks/strings.test.ts`): every key in every launch language, no stale keys, no empty strings or plural branches, same placeholders as English | Done |
| Forbidden health words | Same test file: banned words per language (EN, AZ, JA) from the glossary and compliance 2.3, plus the Azerbaijani rule "no ending glued on a placeholder or brand name"; reviewed exceptions with a reason in `packages/core-i18n/src/checks/allowList.ts` | Done |
| Neutral notification text | Same scan over notification strings | To add |
| Secrets | Secret scanning in GitHub | To add |
| Dependency licences and vulnerabilities | Licence check and vulnerability alerts (Dependabot covers version updates only) | To add |
| Approvals | Require 1 approval in branch protection | When a second developer joins |
