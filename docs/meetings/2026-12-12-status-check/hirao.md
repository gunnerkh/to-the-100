# Status check 12 Dec 2026: Hirao (tech lead)

## 1. Done since 10 Dec
- My PRs: #267 (RF-97, Deno edge-function tests job; a missing Deno now fails), #263 (RF-99, landed 10 Dec).
- Reviewed and merged in safety order: #269 (RF-24 report), #272/#273/#274 (RF-89 profile sync), #265/#266/#268/#270/#271 (RF-85 test prep), #275, #279, then every 11 Dec fix: #280, #281, #282, #283, #284, #285, #286. Only open PR: #255 (Sulaman, RF-35/RF-88), untouched since 6 Dec.

## 2. My 11-24 Dec sprint items
1. Dev build profiles and `eas init` (RF-85): **blocked**. `eas.json` still has `TODO_FOUNDER_COMPANY_REVERSE_DOMAIN`; needs bundle ID and EAS org. Local APK (decision 74) covers 14 Dec.
2. RF-97 Deno in CI: **code merged (#267), proof blocked**. Actions is paused, so no CI log can show it ran.
3. Reviews in safety order: **on track**. No safety PR waited over a day this week.
4. 12:00 cap in `undoableFocusDays` (T-SP1, RF-74): **late risk, not started** (due 15 Dec). Today a tap made this morning for yesterday stays undoable after 12:00.
5. `pr-checklist.md` T-SP2/3/4, drop "Lint: To add" (RF-80): **not started**, due 15 Dec; also must say "CI paused, local checks" now.
6. RF-82 buddy view hides smoke-free/alcohol counts: **not started**, due 17 Dec; needs Docker for pgTAP.
7. RF-39 note (21 Dec) and RF-73 doc drift (23 Dec): **on track** (not due).

## 3. Top 3 risks
1. **Backend changes merge without DB, edge-function and sync/AI tests** (Actions paused, Docker off). Fix: Docker on before any `apps/backend` or `packages/sync` merge; the reviewer pastes the local `db:test` and `test-functions.sh` output into the PR. No backend merge without it.
2. **No EAS, no iPhone path.** The 14 Dec test is Android-by-cable only and every new build is a manual rebuild. Fix: founder sends bundle ID and EAS org (action 1); I run `eas init` the same day.
3. **Small erase gaps around focus** (useWeeklyReview first load; onboarding focus after delete) found by tests, not users. Fix: my tests and the hook fix on Tue/Wed, before the next APK.

## 4. Plan (max 2 open PRs at once; safety first)
**Mon 14**
- Support the 14 Dec test: go/no-go check with Kataoka and Malik in the morning; triage tester notes into MF rows by evening. Done means: every note has an owner or "not a blocker" (T-SP8).
- Review #255 (RF-35/RF-88, accessibility) as soon as Sulaman merges `origin/main` in. Done means: reviewed within one working day.
- PR A (safety, delete): shared harness for `deleteHealthSmoker`; test that the onboarding focus does not come back after delete. Done means: test fails on the old code, passes now; local 39 tasks green.
**Tue 15**
- PR B: 12:00 cap in `undoableFocusDays` plus clock-edge tests (11:59, 12:00) (T-SP1). Done means: Malik's case 8 passes; RF-74 code row updated (T-SP4).
- useWeeklyReview first-load erase gap: fix inside PR A (same harness). Done means: a test deletes during the first load and the focus stays gone.
- Then `pr-checklist.md` (docs, Kataoka may review). Done means: T-SP2/3/4 rules in; "CI paused, run locally" line; RF-80 row updated.
**Wed 16**
- PR C after A merges: RF-82 buddy view filter. Done means: `focus_progress_days` null for smoke-free and alcohol; pgTAP case passes locally with Docker on.
- statusBarInset test tidy-up (stop at wrapper, check background colour, comment wording) into PR B or a small PR. Done means: test asserts the colour.
- Time-zone-change manual case written for Malik. Done means: case in the catalogue with steps and expected result.
- Reviews: Gunduz's RF-24 build (due 17 Dec) first, then F7 screens. Seima's AZ/JA only after Dr. Fatima signs the English.

## 5. What I need
- **Sulaman:** merge `origin/main` into #255 by Mon noon so it can close.
- **Gunduz:** RF-24 build PR by Tue so review fits before 17 Dec; drop unused `progress_days` in a small PR.
- **Malik:** rerun case 8 on Wed and the status-bar fix at 200% text.
- **Halimat:** ruling on the check-in "Clear" link pushing the food chips down (~168 px) by Tue.
- **Kataoka:** review my checklist PR (docs only, T-SP3).
- **Founder, bundle ID and EAS org:** status unknown. Recommend sending today; it unblocks iPhone and repeatable builds.
- **Founder, Docker Desktop on this machine during work hours:** recommend yes. It is free and lets us run DB and edge tests while Actions is paused.
- **Founder, Apple account and other open actions (lawyer, licences, advisors by 18 Dec, Vertex, support email):** status unknown. Recommend a 5-minute "sent/not sent" update in status.md.
