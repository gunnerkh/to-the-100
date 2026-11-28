## Hirao (tech lead)

### Done and how good it is
- **Architecture doc: a good paper design.** It covers privacy boundaries, sync, a backend per region (ready for Azerbaijan) and five named spikes. No schema, RLS policy or sync contract exists yet.
- **core-scoring: solid start.** Strict TypeScript, named exports, no `any`. All 12 spec test cases pass (23 tests in total). Missing data is handled correctly.
- **Repo and CI: right shape, thin.** Fine for one package, not ten.

### Risks and gaps
1. **Many scoring numbers are hard-coded.** The spec promises threshold changes need no code changes. Today, many thresholds that advisors will tune live in `pillars.ts`: VO2 range, food groups, waist, sleep regularity, social points, smoke-free years, the age 60/65 cut-offs, and alcohol's 4/2 points. Each advisor sign-off would mean a code change and could drift from the public method page.
2. **Weak typing.** Component IDs are plain strings, so a typo makes a pillar silently unmeasured. No test checks that component points add up to the pillar weight, and inputs are not validated.
3. **Property tests are missing.** "0-100" and "missing data never lowers the score" each have one fixed example only.
4. **Public API too wide.** It exports internals such as `lerp` and `buildPillarResult`.
5. **CI is short of the doc.** No ESLint, so nothing enforces the dependency direction. No dependency or secret scanning. The actions still target Node 20.
6. **Schedule.** The estimate is about 26 weeks for one developer, and design, glossary, backend and app are all at zero. The biggest unknowns (Azerbaijani speech, AI accuracy, Health data, hosting law) are outside the code.
7. **Required CI check is matched by job name.** Renaming the job would block all merges.

### My top 3 priorities for the next 2 weeks
1. **Make core-scoring fully config-driven.** *Why:* advisor sign-offs become config edits. *Done:*
   - every section 6 number is in `scoringConfigV1`
   - component IDs are typed
   - integrity tests check that components add up to weights and weights to 100
   - fast-check property tests cover the 0-100 range and missing data
   - inputs are validated and exports trimmed

   *Effort:* 3-4 days (me, Malik on tests).
2. **Repo foundations before app code.** *Why:* boundaries are cheapest to enforce on day one. *Done:*
   - ESLint enforces the downward dependency rule and no deep imports, and a PR that breaks a rule fails CI
   - the actions are bumped and audit scanning is added
   - `core-types` and `core-i18n` skeletons exist
   - an Expo shell in `apps/mobile` builds on EAS

   *Effort:* 4-5 days (me 2, Sulaman 3).
3. **Spike 1 (AI accuracy) and spike 3 (Health data reality).** *Why:* they decide the vendor, the launch bar and whether steps and sleep can carry the score. *Done:*
   - Gunduz's evaluation script compares 2-3 EU models on 50+ photos for accuracy, latency and cost per log
   - Sulaman's dev build reads 30 days of steps and sleep on 5+ real Azerbaijani and Japanese phones
   - each spike ends with a one-page result

   *Effort:* 5 days each, run in parallel.

### What I need
- **Founder:**
  - the first 50 meal photos within 10 days, with consent for evaluation use
  - 5-10 volunteer phones in Azerbaijan and Japan
  - the lawyer's localisation answer before we create the production Supabase project
- **Dr. Fatima:** which section 6 thresholds are provisional.
- **Halimat:** onboarding and home wireframes by the end of week 2.
- **Kataoka:** a frozen Version 1 scope, so the estimate holds.
- **Malik:** ownership of the property tests, and a Maestro smoke test once the shell exists.
