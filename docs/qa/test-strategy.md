# Test strategy

Owner: Malik (QA). Short version for the coming app work. The tooling choice matches the [architecture doc](../architecture/architecture.md#12-testing-and-quality); the merge rules are in the [PR checklist](../process/pr-checklist.md).

## 1. Test levels and tools

| Level | Tool | What it covers | Runs |
|---|---|---|---|
| Unit | **Vitest** | `core-*` packages: `core-scoring` spec test cases and property tests (score always 0-100, missing data never lowers the score), `core-i18n` plural rules, date and time-zone helpers | Local checks before every merge (`turbo run lint typecheck test --force`) |
| Component | **Jest + React Native Testing Library** (jest-expo preset) | Screens and components in the app: check-in cards, confirm sheet, home states, permission and "No step data" states, "Need help?" button presence | Local checks before every merge (`apps/mobile` test task) |
| Integration | Vitest against local Supabase | RLS (a user never reads another user's data), sync, AI quota, export and deletion | Docker jobs before every backend or sync merge (Database, Edge function, Sync/AI) |
| End-to-end | **Maestro** ([e2e guide](e2e.md): set-up, test ID convention, CI proposal) | Main flows on a simulator or emulator: onboarding, daily check-in, snap/say (mocked AI), home, weekly review, paywall, quit mode, buddy invite, "Need help?" | Before each release and on PRs that touch a main flow (`pnpm e2e`, local); CI later |
| Localisation and layout | Pseudo-locales + 200% text | Every screen in an **AZ pseudo-locale** (about 40% longer, with ə ğ ı İ ş ç ö ü) and a **JA pseudo-locale** (full-width and long kanji/kana strings), at default and 200% text, on SE-size and large phones | Component snapshots in the local checks; manual screenshots in UI PRs; Maestro screenshot run before release |
| Real devices | Manual, [device test sheet](device-test-sheet.md) | Health permissions, step and sleep coverage, time zones, battery savers | Health spike; then before each release on at least one iPhone and one mid-range Android |
| Accessibility | Manual (VoiceOver, TalkBack) + RNTL accessibility queries | Labels, 48 pt targets, contrast, reduced motion | New screens; before release |
| AI evaluation | Evaluation-set script | Food-group accuracy (launch bar 85%), latency, cost per log | PRs that change prompts, models or vendors |

**On GitHub:** since 27 Dec 2026 the four jobs in `.github/workflows/ci.yml` run again for every pull request: Typecheck and test, Database tests, Edge function tests, Sync and AI integration tests. Read their results before merging. GitHub doesn't block a merge on them; that setting is the founder's decision.

**Locally** (decision 82 and T-SC1, T-SC2 in the [decisions log](../product/decisions-log.md); [status "How to work"](../process/status.md#how-to-work-in-this-repo)): before every merge, at the repo root, `CI=true pnpm -s turbo run lint typecheck test --force` runs every task (lint, typecheck and test, plus the TODO owners check), and its result line goes in the PR; a backend or sync PR also runs the three Docker jobs (pgTAP and `REQUIRE_DATABASE=1 bash scripts/test.sh`, the Deno edge tests, sync and AI integration). Commands and the paste-in-the-PR rule: [PR checklist](../process/pr-checklist.md#checks-and-sprint-rules).

## 2. Edge cases every feature is tested against

No data; permission denied; Health Connect not installed; offline; first day; returning after missed days ("Welcome back"); time-zone change and midnight crossing; 200% text; long Azerbaijani strings; Japanese line breaks; quit mode on; family buddy present and absent; free user at the 3 AI logs a day limit.

## 3. Required per PR

| Change | Required before merge |
|---|---|
| Any PR | Local checks green on Node 22 (`CI=true pnpm -s turbo run lint typecheck test --force`, result line in the PR); no new skipped or flaky tests (a `skip` needs an issue link and an owner); tests never weakened to make CI pass |
| `core-*` logic | Vitest unit tests for the change; for `core-scoring`, the spec test cases in the [scoring spec](../scoring/scoring-spec.md#12-test-cases) added or updated in the same PR |
| UI component or screen | RNTL tests for its states (loading, empty, error, offline, permission denied, first-time); screenshots at default and 200% text in EN, AZ pseudo and JA pseudo; light and dark |
| Main flow (onboarding, check-in, snap/say, home, weekly review, paywall) | The matching Maestro flow in `apps/e2e` updated and run locally with `pnpm e2e` ([e2e guide](e2e.md)); new elements get test IDs that follow the [convention](e2e.md#3-test-id-convention); result noted in the PR |
| Health import | Device test sheet cases T1-T3, T6, T9, T10 re-run on one iPhone and one Android |
| Notifications, health wording, "Need help?" | Wording checked against the [compliance doc](../compliance/compliance.md); crisis test cases re-run if the crisis flow is touched |
| Backend, RLS, sync | Integration tests updated; the three Docker jobs (Database, Edge function, Sync/AI) pass locally, counts in the PR (T-SC2) |
| AI | Evaluation set re-run; numbers in the PR |

Lint (ESLint) runs in the local checks with typecheck and test. It enforces the import and code-style conventions; reviewers still check names, function size and duplication by hand (pass 2 of the PR checklist).
