# To-the-100 docs

To-the-100 is a mobile app for adults who want a longer, healthier and happier life. It turns the habits most strongly linked to a longer, healthier life into one score out of 100, with one small action a week to improve it.

These docs are the single source of truth for the product. Start with the PRD.

**New to the code:** [start-here.md](start-here.md) (set-up, commands, packages, how to add a synced table).

**Current status and handoff:** [process/status.md](process/status.md) (read this first in a new session).

## Product
- [Product requirements (PRD)](product/prd.md): what Version 1 does and why
- [Decisions log](product/decisions-log.md): every founder decision, newest at the bottom
- [Version 1 dates proposal](product/v1-dates-proposal.md): first internal test build and public launch, with the critical path (proposal, not decided)
- User stories with acceptance criteria: [Weekly review and focus](product/stories/weekly-review.md) (F5; behaviour level, aligned with Halimat's build spec); [Privacy and account](product/stories/privacy-and-account.md) (F15 and quit day 1; mapped to Dr. Fatima's F15 checklist IDs); [Notifications](product/stories/notifications.md) (F16, local reminders only, NT1-NT7); [Health numbers](product/stories/health-numbers.md) (F7, number pad and lab photo on the fake AI vendor, HN1-HN8); [First score counted after sign-in](product/stories/first-score-seen.md) (RF-100, FS1, draft for Dr. Fatima); [Family tab and buddies](product/stories/family.md) (F10, FB1-FB13, approved 22 Dec 2026)

## Scoring
- [Scoring spec](scoring/scoring-spec.md): exact formula per pillar, missing-data rule, rolling windows, levels, trends, config and test cases (draft, needs advisor sign-off)
- Public methodology: to be written, based on the scoring spec.

## Design
- [Design foundations](design/README.md): principles, navigation, components, tone, accessibility, localisation, standard states
- [Onboarding](design/onboarding.md) · [Daily check-in and snap/say](design/daily-check-in.md) · [Snap or say confirm screen](design/snap-confirm.md) · [Score display rules](design/score-display-rules.md) · [Home, pillars and Progress](design/home-and-pillars.md) · [Weekly review](design/weekly-review.md) · [Family tab](design/family.md) · [Family tab dot, quit mode and Me](design/other-screens.md) · [Paywall and plans](design/paywall.md) · [Need help?](design/need-help.md) · [Permission screens](design/permissions.md) · [Notifications](design/notifications.md)

## Architecture
- [Technical architecture](architecture/architecture.md): stack, monorepo layout, data on the phone vs server, sync, AI pipeline, backend, security, testing, effort estimate and spikes
- [F15 technical plan](architecture/f15-privacy-and-account-plan.md): app lock, data export, "Delete my health information" and account deletion, with the Sulaman and Gunduz split
- [F10 Family plan](architecture/f10-family-plan.md): cheers, invites, sharing per buddy, the phone's copy, the tab dot and the build plan
- Scoring engine code: `packages/core-scoring` (implements the scoring spec, with tests)

## Compliance
- [Privacy, legal and safety requirements](compliance/compliance.md): wellness vs medical-device rules, data protection per market, consent matrix, data inventory, app store, AI and safety rules, licensing, launch checklist (draft, needs local counsel review)
- [Crisis lines, paywall and Health Connect review](compliance/crisis-and-paywall-review.md): crisis-line desk check per country (29 Nov 2026), Need help decisions, paywall price-display rules (Japan, EU, Apple, Google), the Health Connect rationale screen check, and the 29 Nov follow-up (Azerbaijan fallback, "Why we ask" wording)
- [Rulings of 23 December 2026](compliance/rulings-2026-12-23.md): when people agree to the AI text again, and who is offered "An alcohol-free day"
- [Privacy policy: Health Connect section](compliance/privacy-policy-health-connect.md): draft policy text shown word for word on the Health Connect rationale screen, and the exact Health Connect permissions we request (and never request)
- Questions for counsel: [Azerbaijan](compliance/lawyer-questions-azerbaijan.md) (data localisation, hosting) · [Japan](compliance/lawyer-questions-japan.md) (APPI, PMD Act, subscriptions and 特定商取引法) · [EU, UK and US](compliance/lawyer-questions-eu-uk-us.md) (who the trader is, withdrawal and the withdrawal function, DMCC Act subscriptions, California automatic renewal) · Attachments to send with them: [A, intended purpose](compliance/lawyer-attachment-a-intended-purpose.md) · [B, Health Connect privacy text](compliance/lawyer-attachment-b-health-connect-privacy-text.md) · [C, paywall](compliance/lawyer-attachment-c-paywall.md) (not for Azerbaijan) · [D, consent and deletion texts](compliance/lawyer-attachment-d-consent-and-deletion-texts.md)
- [Intended-purpose memo](compliance/intended-purpose.md) (our own version) · [Advisor brief](compliance/advisor-brief.md) · [Licence requests](compliance/licence-requests.md) (WHO-5, AUDIT-C)

## Process
- [Team](process/team.md): the eight named Claude Code agents (PM, tech lead, mobile, backend and AI, design, QA, clinical and compliance, localisation) and how to talk to them
- [Test strategy](qa/test-strategy.md): test levels, edge cases and what each PR needs · [Device test sheet](qa/device-test-sheet.md) · [End-to-end tests (Maestro)](qa/e2e.md): running the flows locally, the test ID convention and the CI proposal · [Running the iOS suite from Terminal](qa/ios-maestro-from-terminal.md) (for the founder) · Round 25: [Self-harm sheet test plan](qa/self-harm-sheet-test-plan.md) · [Focus days test plan](qa/focus-days-test-plan.md) · [Need help screen-reader checklist](qa/need-help-screen-reader-checklist.md)
- [Pull request checklist](process/pr-checklist.md): what every PR must pass before merging (three self-review passes, testing, language, health wording, privacy, accessibility, scoring, AI, backend, release). Short version: `.github/pull_request_template.md`

## Localisation
- Launch plan (23 Dec 2026): [date proposal](process/launch-date-proposal-2026-12-23.md) (the founder's four decisions) · [what the launch needs](process/launch-scope-2026-12-23.md) · [estimates](process/launch-estimates-2026-12-23.md)
- [Glossary](process/glossary.md): the approved word for each key term in English, Azerbaijani and Japanese
- [String inventory](localisation/string-inventory.md): every user-facing string with its key, context and English fixes
- [Native review, batch 1](localisation/native-review-batch-1.md): the first 158 strings for the Azerbaijani and Japanese native reviewers, with the reviewer brief
- [Native review, batch 2](localisation/native-review-batch-2.md): 311 strings (onboarding as built, paywall and plans, permission screens, glossary G78-G83), plus the locale-file fixes for Sulaman
- [Native review, batch 3](localisation/native-review-batch-3.md): 226 strings already in the app (Snap or say and AI messages, sign-in and the email code, four new Need help lines, Home), with exact replacement values for Sulaman and new glossary terms G91-G93
- [Daily check-in strings](localisation/check-in-strings.md): every check-in string in EN, AZ and JA with suggested `checkIn.*` keys, lengths and 200% text risk, plus the onboarding tobacco and alcohol "Why we ask" texts
- [Hiring and briefing the native reviewers](localisation/reviewer-hiring.md): what to look for, the paid 20-string test, hours for batches 1 and 2, and how comments come back

## Research
- [Research report](research/research-report.md): evidence, competitors, retention, compliance, monetization and pillar-by-pillar input design
- [Research notes](research/notes/): source notes behind the report
- [Expert reviews](research/expert-reviews/): five senior reviews, the [combined summary](research/expert-reviews/00-summary-and-decisions.md) and the [home-screen review](research/expert-reviews/ux-home-screen-review.md)

## How to update these docs
- Decisions go in the decisions log first, then into the PRD or spec they affect.
- When the PRD and the research report disagree, the PRD and decisions log win.
- Keep one topic per file and link between files instead of copying text.

## Meetings
- [28 November 2026: team review](meetings/2026-11-28-team-review.md): minutes, founder decisions needed and the 2-week plan (30 Nov - 13 Dec)
- [30 November 2026: naming review](meetings/2026-11-30-naming-review.md): should we rename "To-the-100"? Shortlist (Hale, Ippo, Tend, Yuzu), checks to run, and founder decision 41
