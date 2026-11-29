# Test strategy

Owner: Malik (QA). Short version for the coming app work. The tooling choice matches the [architecture doc](../architecture/architecture.md#12-testing-and-quality); the merge rules are in the [PR checklist](../process/pr-checklist.md).

## 1. Test levels and tools

| Level | Tool | What it covers | Runs |
|---|---|---|---|
| Unit | **Vitest** | `core-*` packages: `core-scoring` spec test cases and property tests (score always 0-100, missing data never lowers the score), `core-i18n` plural rules, date and time-zone helpers | CI on every PR (already in "Typecheck and test") |
| Component | **Jest + React Native Testing Library** (jest-expo preset) | Screens and components in the app: check-in cards, confirm sheet, home states, permission and "No step data" states, "Need help?" button presence | CI on every PR once the app package exists |
| Integration | Vitest against local Supabase | RLS (a user never reads another user's data), sync, AI quota, export and deletion | CI once the backend package exists |
| End-to-end | **Maestro** ([e2e guide](e2e.md): set-up, test ID convention, CI proposal) | Main flows on a simulator or emulator: onboarding, daily check-in, snap/say (mocked AI), home, weekly review, paywall, quit mode, buddy invite, "Need help?" | Before each release and on PRs that touch a main flow (`pnpm e2e`, local); CI later |
| Localisation and layout | Pseudo-locales + 200% text | Every screen in an **AZ pseudo-locale** (about 40% longer, with ə ğ ı İ ş ç ö ü) and a **JA pseudo-locale** (full-width and long kanji/kana strings), at default and 200% text, on SE-size and large phones | Component snapshots in CI; manual screenshots in UI PRs; Maestro screenshot run before release |
| Real devices | Manual, [device test sheet](device-test-sheet.md) | Health permissions, step and sleep coverage, time zones, battery savers | Health spike; then before each release on at least one iPhone and one mid-range Android |
| Accessibility | Manual (VoiceOver, TalkBack) + RNTL accessibility queries | Labels, 48 pt targets, contrast, reduced motion | New screens; before release |
| AI evaluation | Evaluation-set script | Food-group accuracy (launch bar 85%), latency, cost per log | PRs that change prompts, models or vendors |

## 2. Edge cases every feature is tested against

No data; permission denied; Health Connect not installed; offline; first day; returning after missed days ("Welcome back"); time-zone change and midnight crossing; 200% text; long Azerbaijani strings; Japanese line breaks; quit mode on; family buddy present and absent; free user at the 3 AI logs a day limit.

## 3. Required per PR

| Change | Required before merge |
|---|---|
| Any PR | CI "Typecheck and test" green on Node 22; no new skipped or flaky tests (a `skip` needs an issue link and an owner); tests never weakened to make CI pass |
| `core-*` logic | Vitest unit tests for the change; for `core-scoring`, the spec test cases in the [scoring spec](../scoring/scoring-spec.md#12-test-cases) added or updated in the same PR |
| UI component or screen | RNTL tests for its states (loading, empty, error, offline, permission denied, first-time); screenshots at default and 200% text in EN, AZ pseudo and JA pseudo; light and dark |
| Main flow (onboarding, check-in, snap/say, home, weekly review, paywall) | The matching Maestro flow in `apps/e2e` updated and run locally with `pnpm e2e` ([e2e guide](e2e.md)); new elements get test IDs that follow the [convention](e2e.md#3-test-id-convention); result noted in the PR |
| Health import | Device test sheet cases T1-T3, T6, T9, T10 re-run on one iPhone and one Android |
| Notifications, health wording, "Need help?" | Wording checked against the [compliance doc](../compliance/compliance.md); crisis test cases re-run if the crisis flow is touched |
| Backend, RLS | Integration tests updated and passing |
| AI | Evaluation set re-run; numbers in the PR |

Lint is not in CI yet; until it is, reviewers check conventions by hand (pass 2 of the PR checklist).
