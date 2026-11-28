# To-the-100: expert review summary and decisions

Five senior reviewers read the full research report independently: a business analyst, a product manager, a UX/UI designer, a tech lead and a clinical and regulatory advisor. Their full reviews are in this folder:

- [business-analyst.md](business-analyst.md)
- [product-manager.md](product-manager.md)
- [ux-ui-designer.md](ux-ui-designer.md)
- [tech-lead.md](tech-lead.md)
- [clinical-regulatory.md](clinical-regulatory.md)

This page combines them: what they agree on, where they disagree, the decisions to make before design starts, and the facts in the report that need correcting. The clinical and regulatory review is not legal advice.

## Combined verdict

All five reviewers think the core idea holds up: an evidence-based, transparent habits score with passive data first and one action a day. All five also say the current design is too big, too complex on screen, and built on assumptions about automatic data that don't hold for the target user (Android, no wearable, 40-70). A few scoring features would push the app toward being a regulated medical device. Everything here is cheap to fix now and expensive to fix after design and build.

## Where the reviewers agree

| # | Finding | Who raised it | Severity |
|---|---|---|---|
| 1 | **"Automatic" mostly means steps only for the target user.** Health Connect has no mood, alcohol, smoking, UV or daylight types, VO2 max is rare, phone sleep is unconfirmed, and some phones record no steps without another app. Huawei without Google services has no Health Connect. Design for "Android, no watch" first. | PM, tech lead, BA | Critical |
| 2 | **The v1 scope is far too big.** The full spec is about 8-11 months for two people (tech lead) or 9-12 months solo (BA). A cut MVP is about 14-18 weeks for one senior developer. The roadmap also contradicts the spec (3-5 onboarding questions vs 14 screens). | PM, tech lead, BA | Critical |
| 3 | **Too many numbers and concepts on screen.** Main score, daily score "74 +2", completeness %, pillar points out of 13/15/6 and Extras compete. Keep one 0-100 score, show daily progress as a checklist, and show Extras as badges, not numbers. | UX, PM | Critical |
| 4 | **The missing-data rule is undefined and contradicts itself.** Unknown is "not a zero", yet Vital Signs gives a point for having a reading, and it's unclear whether the score is rescaled over known pillars. A developer can't build it as written. | PM, tech lead, clinical | Critical |
| 5 | **Vital Signs "in range" scoring and lab-report "interpretation" are close to medical-device software** (EU MDR Rule 11, likely Class IIa). Score "measured recently" plus the user's own "in my target range" answer; call the lab feature "import", not interpretation. | Clinical | Critical |
| 6 | **The mental-health safety design is wrong in places.** WHO-5 is used as a depression screener with cut-offs, it has no suicide item, so it must not trigger crisis lines. Inferring mood from voice counts as emotion recognition under the EU AI Act (banned at work). Add an always-visible help button; show crisis content only on explicit self-harm language. | Clinical | Critical |
| 7 | **No AI photo or voice logging in v1.** Ship tap-based input first; add AI as the first add-on after an accuracy test on local dishes. | BA, PM, tech lead | High |
| 8 | **Pick one launch market and language now.** Food icons, alcohol limits, prices, legal checks and phone mix all depend on it. The report's $49.99-69.99/year prices are US prices and contradict its own regional pricing notes. | BA, PM, tech lead, clinical, UX | High |
| 9 | **The pillar names don't work for 40-70-year-olds or in translation.** "Clear Mind" sounds like mental health, "Balance" like falls, "Clean Air" like pollution, "Power" is vague, "Moai" means the statues to most people. Use plain labels with icons; keep Moai and Ikigai for storytelling. | UX | High |
| 10 | **11 pillars is too many to navigate.** Group them into 4-5 areas in the app; keep all 11 in the methodology. | UX, PM | High |
| 11 | **Privacy by design.** Raw health data stays on the phone; only daily totals sync to an EU server. No third-party analytics SDK (even event names can reveal smoking or drinking). Neutral notification text and an optional app lock for shared phones. | Tech lead, UX | High |
| 12 | **Safety gaps for older users.** Add PAR-Q+ before fitness tests, a pregnancy mode, medication-friendly scoring (don't penalise people on BP or cholesterol medication), and eating-disorder protection (photographing every meal with "limit" flags is a known trigger). | Clinical, UX | High |

## Where the reviewers disagree

| Topic | Positions | Suggested resolution |
|---|---|---|
| Circles / social in v1 | BA and PM: yes, a minimal family "buddy", since it is the growth loop and the one mechanic with lasting evidence. Tech lead: no, Phase 2 with fixed interactions only. | Test it by hand first (WhatsApp concierge test). Build a minimal buddy invite in v1 only if the test shows a lift; full circles later. |
| Daily score | UX and PM: drop it, use a "Today" checklist. Tech lead: keep it with a defined formula. | Drop the separate daily number; a "Today" checklist does the same job with less confusion. This reverses the earlier "option A" bonus decision. |
| Weights | Clinical: switch to the LE8-aligned variant (8 areas x 10 points + 20) as most defensible in public. PM: keep the current effect-size weights but lock and version them. | A real choice for you. Clinical's option is easier to defend publicly; the current weights match the evidence on effect sizes better. |
| First market | BA: home market to learn, plus a named EU revenue market (Germany or Poland). Tech lead: an EU country dominated by Samsung and Pixel phones. Clinical: one EU country plus Georgia after a local-law check; defer Armenia. UX: launch in Azerbaijani and Russian. | Home market as the learning market, one EU country named as the revenue market, with legal checks for both. |
| Who pays | BA: lead with a family plan bought by the adult child (30-50). Others don't address it. | Test it in interviews and the landing page before deciding. |
| Platform | BA and PM: one cross-platform codebase, launch on Android. | Agreed: React Native / Expo, Android store first. |

## Decisions to make before design

Each has the combined recommendation. Reviewers who raised it are in brackets.

1. **Positioning: score or coach?** Recommended: a next-habit coach, with the score as proof of progress. [PM]
2. **One score or two?** Recommended: one 0-100 score plus a "Today" checklist; Extras become badges with no numeric bonus. [UX, PM]
3. **Missing-data rule.** Recommended: every pillar starts from an estimate based on onboarding answers, replaced by measured data as it arrives; absolute points, with confidence shown as "8 of 11 areas measured", not a percentage. [PM, tech lead, UX]
4. **Pillar names and grouping.** Recommended: plain labels (Activity, Food, Smoke-free, Fitness and strength, Health numbers, Body, Sleep, Alcohol, Family and friends, Mood, Purpose) in 4-5 groups; card-sort them in each launch language. [UX, PM]
5. **Weights.** Choose between the current effect-size weights (locked and versioned) and the LE8-aligned 8x10+20 variant. [Clinical, PM]
6. **Vital Signs scoring.** Recommended: "measured in the last 12 months" plus the user's own "in my target range" answer; no app-computed ranges; lab reports are import-and-confirm only. [Clinical]
7. **Mental-health safety.** Recommended: WHO-5 as a continuous score with no thresholds, an always-visible help button, crisis content only on explicit self-harm language, a verified crisis-line list per country, no mood inference from voice. [Clinical]
8. **v1 scope.** Recommended: the cut MVP below. [PM, tech lead, BA]
9. **AI logging.** Recommended: none in v1; first add-on after an accuracy spike on local dishes. [BA, PM, tech lead]
10. **Circles.** Recommended: concierge test first; minimal buddy invite in v1 only if it shows lift. [BA, PM, tech lead]
11. **Launch market and language.** Recommended: home market to learn, one named EU revenue market, local-law checks for both. [All]
12. **Pricing and who pays.** Recommended: free beta with fake-door pricing; test a family plan; regional prices; no paywall on score inputs. [BA, PM]
13. **Prayer and religion data.** Recommended: leave it out at launch (a second GDPR sensitive category). [Tech lead, clinical]
14. **Corporate wellness.** Recommended: discovery conversations now, no build until a letter of intent; never emotion inference or individual data for employers. [BA, clinical]
15. **Clinical advisors.** Recommended: two paid advisors now (a physician and a mental-health clinician) and a reliability pilot in Phase 1. [Clinical]

## Proposed v1 (combined)

**In:** Android launch on a cross-platform stack; about 8-9 onboarding screens; one score with confidence shown; tap-only daily check-in with explicit "none" answers; weekly review with one action; step and sleep import plus a native step-sensor fallback and a morning sleep tap; manual Vital Signs entry plus the pharmacy action; quit mode; one on-phone nudge a day; methodology page; sign-in, EU sync and in-app account deletion; neutral notifications and app lock.

**Out (later):** AI photo/voice logging, lab PDF import, full circles, calendar integration, Extras bonuses, quarterly fitness tests, the AI coach, corporate dashboard.

## Facts in the report to correct or verify

- **Vaping:** LE8 scores current vaping at 25/100, not 0 as the report says.
- **Alcohol:** the two scoring tables in the report disagree; the drink size doesn't match AUDIT's 10 g standard drink; Zhao 2023 shows risk rising from about 25 g/day in women.
- **BMI:** full points for 20-25 penalise healthy older adults, whose lowest mortality is around 24-30; use age-adjusted bands or waist-to-height.
- **Chair stand norms** (CDC STEADI) come from a fall-risk tool for ages 60-94 only; track against the user's own baseline instead.
- **HUNT VO2max estimate** double-counts waist and activity and is unreliable on beta-blockers; leave it unscored or cap it at 2 points.
- **Questionnaire licensing:** UCLA-3 and LSNS-6 need written commercial permission; MEDAS reworded as "how many days" is no longer the validated tool.
- **California SB 243** doesn't apply to a non-US launch; local crisis rules do.
- **Sleep regularity:** supported by Windred 2024, but on phones without a watch the data mostly reflects the alarm schedule.
- **Still unverified:** LE8 details, the physical activity paradox, Huang 2026, and the non-peer-reviewed "+24 years" figure.
- **HealthKit** doesn't reveal whether read access was denied, so "denied" and "no data" look the same.
- **Pricing:** replace US prices with regional prices.

## Validate before design (4-6 weeks, under about $1.5k)

1. **Device audit:** 20-30 real target-user Android phones; check Android version, Health Connect, and whether steps and sleep actually arrive.
2. **Interviews:** 15 people aged 40-70 and 15 adult children: what they'd pay, how, and for whom.
3. **Landing page with ads:** home market and one EU market, two value propositions, prices shown.
4. **Concierge test:** 30 people in WhatsApp groups for 4 weeks (half solo, half with a buddy), a Google Form check-in and a hand-calculated weekly score.
5. **AI accuracy spike:** 100-200 photos of local dishes through 2-3 EU-hosted models.
6. **Legal checks:** local data-protection law in the home market; GDPR applicability; Armenia's EAEU device rules if relevant.
7. **B2B pulse:** five HR and two insurer conversations.
8. **Tech spikes:** background-read reliability, scoring-engine prototype, and an early store-review build.
