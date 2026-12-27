## What and why

<!-- What changed and why. Link the issue, PRD feature (e.g. F3) or decision. -->

## How it was tested

<!-- Devices (one iPhone, one mid-range Android), states checked, test notes. -->

## Screenshots or recordings

<!-- For UI changes: light and dark, default and 200% text, each language. -->

---

Full explanations: [docs/process/pr-checklist.md](../docs/process/pr-checklist.md)

### Every PR

- [ ] Small and focused; description, links and screenshots added
- [ ] Self-review pass 1: correctness against the spec and edge cases
- [ ] Self-review pass 2: code quality and project conventions
- [ ] Self-review pass 3: user impact, privacy, accessibility, performance
- [ ] Fourth pass in the GitHub diff view
- [ ] Tests added or updated; no new skipped tests
- [ ] Local checks green on Node 22 (see `.nvmrc`): at the root, `CI=true pnpm -s turbo run lint typecheck test --force` (39 tasks: lint, typecheck and test); result line and commit pasted above
- [ ] The four jobs on GitHub have finished on the last commit and were read before merging (pr-checklist "Checks and sprint rules")
- [ ] Tested on a real iPhone and a mid-range Android phone
- [ ] States checked: loading, empty, error, offline, permission denied, first-time user
- [ ] Main flows still work (onboarding, check-in, home, weekly review)
- [ ] Reviewed (while solo: fresh-eyes review plus AI review) and all conversations resolved; branch up to date with `main`

### Only if affected (tick "Not affected" otherwise)

**Language and localisation**
- [ ] Not affected
- [ ] No hard-coded strings; EN, AZ and JA all added
- [ ] Native-speaker review: correct, natural and human; right register (AZ "Siz", JA です/ます)
- [ ] Glossary terms used; fits at 200% text; dates and units follow the region

**Health wording and compliance**
- [ ] Not affected
- [ ] Checked against the wording table; no diagnosis, ranges or predictions
- [ ] Clinical advisor reviewed (new health statements or crisis flow)
- [ ] Notifications use neutral lock-screen text

**Privacy and data**
- [ ] Not affected
- [ ] Data inventory and privacy policy updated for any new data leaving the phone
- [ ] Consent checked; no third-party SDK gets health data; neutral event names; no secrets
- [ ] Export and deletion cover new data

**Accessibility and design**
- [ ] Not affected
- [ ] 48 pt targets, 200% text, screen-reader labels, no colour-only meaning, reduced motion
- [ ] Matches Figma and the screen spec; light and dark; small and large phones

**Scoring**
- [ ] Not affected
- [ ] Spec updated; config version bumped; test cases updated; advisor sign-off if provisional values changed; decisions log updated

**AI**
- [ ] Not affected
- [ ] Evaluation set re-run (accuracy, latency, cost in the PR); schema strict; media still deleted

**Backend and data**
- [ ] Not affected
- [ ] Migration tested with rollback plan; RLS tests pass; older app versions still work
- [ ] Docker jobs run locally, pass and fail counts in the PR: Database (pgTAP, `REQUIRE_DATABASE=1 bash scripts/test.sh`), Edge function, Sync/AI (T-SC2)

**Dependencies and release**
- [ ] Not affected
- [ ] New dependencies justified (licence, size); performance checked; feature flag if risky; store declarations noted; docs updated
