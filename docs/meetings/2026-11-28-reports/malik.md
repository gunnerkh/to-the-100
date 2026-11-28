## Malik (QA)

### Done and how good it is
- I ran `pnpm --filter @tothe100/core-scoring test`: 23 of 23 pass in 0.6 s. All 12 spec cases have a test, with expected values worked out by hand. No skips, no flaky tests.
- CI and branch protection work; the checklist is thorough.

### Risks and gaps
- **No tests at all for Family and friends, Fitness, Body values or Purpose.** Also untested: wheelchair pushes, sitting/TV, vaping, quit-year bands, male and "prefer not to say" alcohol limits, BMI for age 65+, and the boundaries (age 60, levels 0.45/0.80, heavy day, 3 smoking days).
- **Bug: inputs are not clamped** (scratchpad probe, repo untouched): `purpose.avgAnswer: 0` gives fraction -0.33, `avgMood: 0` gives -0.25, and `who5Raw: 40` gives 3.2 of 2 points.
- **Bug: strength days skip the "2 weeks answered" rule** (spec section 5). `fitness` has no `weeksAnswered` field, so a single answer counts as measured.
- **Case 7 skips the full path.** It calls `combinePillars` with 7 pillars (the spec says 8). Fractions are rounded before they are combined, so the total can be off by one. No half-up rounding test.
- **Case 11 does not test the 90-day weight expiry**; it just passes `bmi: null`. Freshness, trends and time zones (sections 5, 8, 10) need the input builder first.
- **No coverage report**, and no check that the weights add up to 100.

**Outdated items in the checklist:**
- "Automation to add later" still lists CI, Dependabot and branch protection, which are done.
- The checklist and PR template say CI runs "lint", but no linter or lint step exists.
- Branch protection says "one approval": confirm what is enforced while working solo.
- No `.nvmrc`: CI uses Node 22, my local is Node 20.

### My top 3 priorities for the next 2 weeks
1. **Harden core-scoring tests.**
   - Why: the score is what users trust.
   - Done means: a test for every section 6 rule and boundary; invalid-input tests; property tests (score 0-100, fraction 0-1, an unmeasured pillar never lowers the score); a weights-sum check; 95% or more coverage enforced in CI; both bugs filed with repro steps.
   - Effort: 3-4 days.
2. **Test plan for the Health-data test app, onboarding and check-in.**
   - Why: the cases should exist before the code does.
   - Done means a written plan covering:
     - devices: iPhone SE and Pro, mid-range Android with and without Health Connect, AZ and JP phones from spike 3;
     - health data: denied versus no data, 30-day import, no phone-and-watch double count, time zones, first day;
     - onboarding: skipped items become "Areas to add", never zero; nothing leaves the phone before sign-in;
     - check-in: an untapped chip is never "no"; under 30 s;
     - AZ and JP at 200% text; quit mode; "Need help?";
     - tools: Jest with React Native Testing Library, Maestro for end-to-end.
   - Effort: 3 days.
3. **CI guard scripts.**
   - Why: health wording is too risky to check only by hand.
   - Done means four required checks: ESLint, forbidden health words, neutral notifications and missing translations, each proven with failing test files.
   - Effort: 3 days, with Hirao.

### What I need
- **Hirao:** the fix for both bugs, the input-builder interface (for freshness tests), and coverage and lint settings.
- **Dr. Fatima and Seima:** the forbidden-word lists in EN, AZ and JP.
- **Sulaman:** the spike-3 test phones, plus one Android without Health Connect.
- **Kataoka:** confirm the F1, F3 and F6 acceptance criteria are final.
- **Founder:** approval for a docs PR that fixes the outdated checklist items.
