# Team review: 28 November 2026
**Chair:** Kataoka (PM) · **Attendees:** Hirao, Sulaman, Gunduz, Halimat, Malik, Dr. Fatima, Seima · **Format:** written reports, then chair synthesis

## Where we stand (3-5 sentences)
Our paper work is strong: the PRD, scoring spec, design specs, architecture and compliance docs are good enough to build from. Only core-scoring has code (23 of 23 tests pass), and Malik found two real bugs in it. Mobile, backend, visual design, the glossary and legal answers are all at zero. Our biggest unknowns are outside the code: phone-only Android data, Azerbaijan hosting law and AI accuracy on local dishes. For the next two weeks we lay foundations and start the spikes. We build no real screens yet.

## What each teammate reported (2-3 short bullets each)
- **Hirao:** Many thresholds are still hard-coded in `pillars.ts`, so each advisor change needs a code change. Typing is weak and CI has no lint. A solo developer needs about 26 weeks.
- **Sulaman:** Mobile is about 20% ready, with no app, EAS project or bundle ID. Phone-only Android is the biggest product risk. Huawei has no Health Connect. He wants 10-20 phones, not 3-5.
- **Gunduz:** There is no backend yet. "85% accuracy" is not defined, and edge functions may run outside the EU. RLS on views can leak data. Family entitlements have edge cases.
- **Halimat:** The specs are about 7/10 and nothing is drawn. Home may not fit on the first screen at 17 pt. The score rules conflict across specs. The paywall, the Need help trigger and several screens have no spec.
- **Malik:** He found two bugs: inputs are not clamped, and the strength "2 weeks" rule is skipped. Four pillars and many boundaries have no tests. The PR checklist is out of date.
- **Dr. Fatima:** Azerbaijan hosting law blocks the backend design. The WHO-5 and AUDIT-C licences may not allow commercial use. There is no verified adult crisis line in Azerbaijan. Japan's alcohol guidance is looser than ours.
- **Seima:** There is no glossary or string inventory yet. "Body" is used for both a pillar and a group. "Buddy" and "Snap or say" will translate badly. Moai and Ikigai may feel exoticising in Japan.

## Themes across the team (the 4-6 issues raised by more than one person)
1. **Health data on real phones** (Sulaman, Hirao, Malik, Halimat). We need real devices in Azerbaijan and Japan, soon.
2. **Legal answers block hosting** (Fatima, Gunduz, Hirao). We create no production backend until the Azerbaijani lawyer answers.
3. **The AI accuracy bar and photos** (Gunduz, Hirao, Fatima). The metric, set size, consent and vendor are all undecided.
4. **Missing guardrails in code and CI** (Hirao, Malik, Sulaman). We have no lint, no property tests and no config-driven thresholds.
5. **Words before screens** (Seima, Halimat, Fatima). The glossary, wording table and source-copy fixes must come before any copy freeze.
6. **Paywall and family rules are unclear** (Halimat, Gunduz). Both need founder input.

## Conflicts and how I resolved them
- **Phone count (Hirao 5+, Sulaman 6+, PRD 10-20).** We get 6-8 phones by 13 Dec to make an early go/no-go call on phone-only Android. We reach the full 10-20, including Azerbaijan and Japan, by 31 Jan, before beta. The PRD target stays.
- **Design before build.** The PRD order is wireframes, then visual design, then build. Work with no UI can run now: scoring config, lint, the app shell, the health adapter and local Supabase. Real screens and base components wait until the Home and onboarding wireframes pass review on 13 Dec.
- **Body naming clash.** The pillar keeps "Body". The group gets a new name. Halimat and Seima will propose one in glossary v1. This is a team-level label change, and the founder can veto it.
- **Japan alcohol limits.** The team position is to keep our stricter default limits for every market and use Japanese drink pictures with grams shown. We do not copy MHLW's 40/20 g. This changes scoring, so it goes to the founder (decision 6) and then to advisors.
- **Accuracy metric.** "85% per label" looks better than it really is. I back Gunduz: micro-F1 ≥ 0.85 per cuisine, with recall reported per group. This changes PRD F4, so it needs founder approval (decision 2).
- **Eval set size (doc 200 per language, founder 100-200 total, Hirao 50 in 10 days).** We start the vendor comparison with a first batch of 50 photos. The launch bar test then uses 100 per cuisine plus 50 international, which can grow to 200.

## Team decisions (decisions within the team's authority, made now)
1. Version 1 scope is frozen to the decisions log. New ideas go to "Coming soon".
2. Minimum OS is iOS 16 and Android 9 (API 28). Background health reads are not used in v1. (Owner: Hirao)
3. Scoring thresholds live in `scoringConfigV1` and nowhere else. Changes from advisors become config edits. (Owner: Hirao)
4. `health_daily` is added to the synced list. Lab files stay on the phone only. The server sets `updated_at`. (Owner: Gunduz)
5. Failed or rejected AI logs do not count toward the free limit of 3 a day. This clarifies decision 20 and does not change it. The founder can overrule.
6. One score-display decision table settles which rule wins when: the baseline period, "X of 11" and the onboarding reveal. (Owner: Halimat)
7. English copy fix: "AI read this. Check it looks right." Strings are written as whole sentences with placeholders. (Owner: Seima)
8. In Japanese, Moai and Ikigai are kept as stories, without the "Okinawan secret" framing. (Owner: Seima)
9. Diabetes: we use "Skip blood sugar scoring" and store no disease label. Advisors will review this. (Owner: Dr. Fatima)
10. Halimat's older review is marked as superseded, because it mentions Russian and Arabic.

## Decisions only the founder can make
1. **Azerbaijani lawyer and hosting.** Options: hire now, or launch Azerbaijan later. *Recommendation:* hire by 12 Dec using Dr. Fatima's question list. Until then, use local Supabase only. *Blocks:* the production Supabase project, planned for January.
2. **AI accuracy metric.** Options: keep "85% per label", or use micro-F1 ≥ 0.85 per cuisine. *Recommendation:* micro-F1. *Blocks:* freezing the eval runner on 7 Dec.
3. **Huawei.** Options: unsupported in v1, or build an adapter. *Recommendation:* unsupported in v1, with a clear message, and the adapter goes to "Coming soon". *Blocks:* Malik's device test plan on 4 Dec.
4. **Trial mechanics.** Options: a store-managed one-month free trial, or a free month granted in the app with no card. *Recommendation:* the store trial. Stores handle the trial-ending notice and grace period, and trial-to-paid becomes measurable. *Blocks:* the paywall spec on 11 Dec.
5. **Family plan rules.** *Recommendation:* turn Apple Family Sharing off. The purchaser manages the plan. A member who leaves keeps their own data and drops back to free. *Blocks:* Gunduz's entitlement prototype in week 3.
6. **Japan alcohol limits.** *Recommendation:* keep the stricter defaults in every market. *Blocks:* the advisor brief on 11 Dec.
7. **Clinical advisors.** *Recommendation:* approve Dr. Fatima's brief and budget by 11 Dec and contract two advisors by 31 Dec. *Blocks:* sign-off on the provisional values before beta.
8. **Questionnaire licences.** *Recommendation:* sign the WHO-5 and AUDIT-C permission requests by 11 Dec. If WHO says no, we use questions we write ourselves. *Blocks:* the mood screens in February.
9. **Budget for people.** *Recommendation:* 2 paid native reviewers (AZ and JA, about 4 hours a week each, one aged 50+), plus usability test incentives. *Blocks:* glossary approval and the usability round in late December.
10. **Brand direction.** This covers the name treatment, mood words and 2-3 reference apps, plus how "To-the-100" is written in AZ and JA without promising a lifespan. *Blocks:* visual design in January.

## 2-week plan
### Week 1 (30 Nov - 6 Dec)
| Task | Owner | Depends on | Done when |
|---|---|---|---|
| Make core-scoring config-driven and fix bugs 1-2 | Hirao | none | Every section 6 number is in `scoringConfigV1`, IDs are typed, the weights-sum test passes, both bugs are fixed, CI is green |
| Harden core-scoring tests | Malik | Hirao's PR | Every section 6 rule and boundary is tested, fast-check properties pass, CI enforces 95% coverage |
| Build the app shell | Sulaman | Founder: accounts and bundle ID | Expo Router tabs, i18next with EN/AZ/JA, encrypted SQLite and EAS profiles launch on both platforms |
| Write the eval labelling guide and runner | Gunduz | none | The runner reports micro-F1 with confidence intervals, latency and cost on a sample set |
| Write the lawyer question lists and intended-purpose memo | Dr. Fatima | none | A PR with about 15 AZ and 12 JP questions and a 2-page memo, ready for the founder by 3 Dec |
| Draw Home and onboarding wireframes | Halimat | none | Figma frames at 390x844 and 360x800, default and 200% text, with a verdict on Home first-screen fit |
| Write glossary v1 | Seima | Halimat (for the clashes) | About 60 terms with a status, and the Body and buddy clashes resolved |
| Write the device test sheet and fix the checklist in a docs PR | Malik | decision 3 | The sheet covers the phone mix, and the checklist PR is opened |
| Record founder decisions and update the PRD | Kataoka | founder answers | The decisions log and PRD F4 and F14 are updated through a PR |

### Week 2 (7 - 13 Dec)
| Task | Owner | Depends on | Done when |
|---|---|---|---|
| Build the health data test app (`platform-health` and a debug screen) | Sulaman | the app shell and testers | Builds are on 6-8 testers' phones, with a first coverage table |
| Run the AI spike on the first 50 photos | Gunduz | photos and vendor accounts | 2-3 EU vendors compared, with a one-page result |
| Build the local Supabase foundation | Gunduz | Hirao (repo layout) | Migrations, RLS on every table and the buddy view, and CI tests proving cross-user reads are denied |
| Add ESLint boundary rules, update Node, add `.nvmrc` and audit scanning | Hirao | none | A PR that breaks a dependency rule fails CI |
| Draw check-in, snap confirm and weekly review wireframes, plus a prototype | Halimat | the week 1 frames | A clickable prototype and a list of spec fixes |
| Write the paywall and Need help gap specs | Halimat | decision 4 and Dr. Fatima | Specs with states and acceptance criteria, reviewed |
| Write the advisor brief, the draft answers sheet and the licence requests | Dr. Fatima | none | Ready for founder signature by 11 Dec |
| Run the English source-copy pass and string inventory | Seima | Sulaman (key naming convention) | Every design string has a key, a maximum length and flags |
| Write the test plan for the health test app, onboarding and check-in | Malik | Sulaman's build | Cases written and run on the first phones |

## Founder's to-do list (concrete actions, ordered by urgency, with dates)
1. **30 Nov:** review and merge PR #5.
2. **1 Dec:** enrol in the Apple Developer and Google Play programs, create the EAS organisation, choose the bundle ID and name the legal entity. Apple enrolment as an organisation can take days, so start first.
3. **2 Dec:** answer decisions 2 and 3 (metric and Huawei).
4. **4 Dec:** recruit 6-8 testers: an iPhone with a watch, an iPhone without one, a Samsung, a Xiaomi on Android 12-13, an Android 14+ phone, and at least one in Azerbaijan and one in Japan.
5. **4 Dec:** send Dr. Fatima's question list to 2-3 Azerbaijani lawyers, and hire one by 12 Dec.
6. **6 Dec:** open 2-3 AI vendor accounts from Hirao's shortlist, with about $50 for the spike.
7. **8 Dec:** deliver the first 50 meal photos, with no faces and with consent for evaluation use.
8. **11 Dec:** answer decisions 4-8. Approve the advisor brief and sign the licence requests.
9. **13 Dec:** answer decisions 9-10 (reviewers, budget and brand direction).

## Risks and blockers
| Risk | Impact | Owner | Mitigation |
|---|---|---|---|
| Phone-only Android sends no steps | Core score is empty for users like Leyla | Sulaman | Early go/no-go on 13 Dec; clear "no data" states; quick manual input |
| Azerbaijan requires local hosting | Backend redesign | Dr. Fatima | Lawyer by 12 Dec; a backend design that can add a region |
| AI misreads local dishes | F4 launch bar missed | Gunduz | Early spike; one-tap correction; tap fallback |
| Founder bandwidth | Every task waits on the founder | Kataoka | One dated to-do list; batch decisions twice a week |
| Schedule (about 26 dev-weeks) | Late launch | Hirao | Scope freeze; cut P1 first |
| WHO-5 / AUDIT-C licence refused | Mood and alcohol screens change | Dr. Fatima | Request now; questions we write ourselves as a fallback |
| No verified AZ adult crisis line | F13 blocked | Dr. Fatima | 112 fallback; advisor verification |
| Health Connect library has one maintainer | Rework | Sulaman | Own Expo module as a fallback (about 1 week) |
| Edge functions run outside the EU | Privacy breach | Gunduz | Pin the region and verify in the spike |

## Bugs found
| # | Bug | Owner |
|---|---|---|
| 1 | Inputs are not clamped: `purpose.avgAnswer: 0` gives -0.33, `avgMood: 0` gives -0.25, `who5Raw: 40` gives 3.2 of 2 points | Hirao |
| 2 | Strength days skip the "2 weeks answered" rule (`fitness` has no `weeksAnswered`) | Hirao |
| 3 | Case 7 uses 7 pillars, not 8, and rounds before combining, so the total can be off by one | Malik (test), Hirao (rounding) |
| 4 | Case 11 does not test the 90-day weight expiry | Malik, after Hirao's input builder |
| 5 | The checklist claims a lint step that does not exist, lists finished automation and has no `.nvmrc` | Malik |
| 6 | The required CI check is matched by job name, so renaming the job blocks all merges | Hirao |

## Next meeting
**Monday 14 December 2026**, written reports again.
Agenda:
1. Health data go/no-go for phone-only Android
2. AI spike results and vendor shortlist
3. Wireframe review: does Home fit on the first screen?
4. Lawyer status and the hosting decision
5. Founder decisions still open
6. Plan for 14-27 Dec, including the first usability round

---

Individual reports: [Hirao](2026-11-28-reports/hirao.md) · [Sulaman](2026-11-28-reports/sulaman.md) · [Gunduz](2026-11-28-reports/gunduz.md) · [Halimat](2026-11-28-reports/halimat.md) · [Malik](2026-11-28-reports/malik.md) · [Dr. Fatima](2026-11-28-reports/fatima.md) · [Seima](2026-11-28-reports/seima.md)
