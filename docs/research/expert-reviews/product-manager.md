# Product review: To-the-100 (product strategy and scope)

## Verdict

The evidence work is strong, but the product is specified as a research model, not as something a solo founder can ship: 11 pillars, 7 Extras, two scores, five check-in cadences and AI capture for six pillars amount to a 12-18 month team build, and the Phase 1 roadmap does not match the pillar designs it is meant to deliver. The design also rests on automation that the stated target user (40-70, no wearable, non-US, Android-first) mostly cannot get: on a phone-only Android device, Health Connect reliably supplies steps and little else, so most of the "automatic" inputs become manual. Ship a v1 built around a single loop: a believable score, one action a week, a 20-second daily tap and a weekly review. Keep the 11-pillar model as the published methodology, but don't make users navigate it.

## Findings (ranked)

### 1. The automation premise does not hold for the target user (critical)
**What's wrong:** Most "automated" inputs need iOS or a wearable: VO2 max, HRV, State of Mind, UV, daylight, HealthKit alcohol, Sleep Focus, DOB/sex pre-fill (screen 5). Health Connect has no mood, alcohol, smoking or UV type. Steps reach it only if the OEM health app writes them, and older mid-range phones may lack Health Connect.
**Reasoning:** For a phone-only Android user, only steps are automatic. Everything else is manual, estimated or quarterly, so the log-burden problem the report diagnoses comes back.
**Recommendation:** Before design, measure on 20-30 real target-user phones how often steps and sleep reach Health Connect. Design every screen for the "steps only" case first and treat richer data as a bonus. Fix the iOS-only onboarding copy (Sign in with Apple, HealthKit pre-fill).

### 2. Scope and roadmap are inconsistent and unrealistic for one person (critical)
**What's wrong:** Phase 1 (months 1-3) lists "3-5 onboarding questions", but the onboarding spec has 14 screens and about 12 questions, AUDIT-C included. The pillar designs rely on photo/voice AI, the circles feed into Moai, lab OCR, quit mode, quarterly tests and the calendar, yet the roadmap puts circles, lab PDF and calendar in Phase 2 and never schedules AI capture or quit mode. Phase 0 asks a solo founder to finish a DPIA, counsel sign-off and a clinician review in 4 weeks.
**Reasoning:** Two specs will fight each other in design, and both platforms plus AI pipelines, consent and a paywall take far more than 3 months for one person.
**Recommendation:** Accept the v1 list below as the single source of truth and re-date the roadmap: v1 in about 4-5 months, iterations every 4-6 weeks after that, gated on retention.

### 3. 11 pillars, 2 scores and Extras will overwhelm users (critical)
**What's wrong:** Users would see a slow score, a daily score shown as "74 +2", a completeness %, 11 pillars (three of them worth 3-6 points), 7 Extras with bonuses, quit-mode bonuses and badges. The daily score's scale and formula are never defined. It is unclear whether "74" sits on the same 0-100 scale as the To-the-100 score, and whether quit-mode bonuses count toward the +3 cap.
**Reasoning:** Users aged 40-70 want clarity. Two numbers moving differently read as "the app is broken", and a 3-point Ikigai tab will never earn its screen space.
**Recommendation:** Show one number (the To-the-100 score) and a "Today" checklist ("3 of 4 done") in place of a second score. Group the 11 pillars into 5 visible areas: Move & Strength (Move, Power); Food & Drink (Fuel, Clear Mind); Sleep & Mind (Recharge, Calm, Ikigai); People (Moai); Health Numbers (Vital Signs, Balance, Clean Air). Keep all 11 on the methodology page. Remove Extras bonus points from v1.

### 4. Missing-data scoring is undefined, and the rules contradict each other (critical)
**What's wrong:** The report says missing values "lower completeness, not the score", but Vital Signs awards 1 point for each value that exists, so unknown in practice counts as zero. The report never says whether the score is renormalised over known pillars. If it is, a new user with only Clean Air and Clear Mind could reach 100 at 19% completeness. If it isn't, "unknown is not a zero" is false.
**Reasoning:** This rule decides the first-score "aha" and whether anyone trusts the number.
**Recommendation:** Every pillar always has a value. Onboarding baseline answers produce an *estimate* for each one, marked as "estimated", and measured data replaces the estimates over time. Completeness shows confidence, not missing points. State the rule once and apply it to every pillar.

### 5. The core loop and return triggers are thin after Day 1 (high)
**What's wrong:** The slow score barely moves, and for phone-only users most daily variation comes from steps alone. The Day 7 hook is the weekly review. Day 30 brings WHO-5 and a trend line. Circles, the one mechanic with RCT-backed staying power (STEP UP), are deferred to Phase 2.
**Reasoning:** Without a self-chosen weekly goal and someone to feel accountable to, there is little reason to return at Day 7 and Day 30.
**Recommendation:** Define the loop explicitly. Daily: check in, see progress on this week's action. Weekly: "Your week" review, pick next week's single action. Monthly: score-change story ("+4 since you started, mainly sleep"). Bring a minimal "buddy" (one family member who sees your weekly action and can cheer) into v1 and validate it with the concierge experiment below. Build full circles only once that shows signal.

### 6. The value proposition is a score, not a job (high)
**What's wrong:** The welcome screen sells "a score out of 100". The score is the instrument. The job users hire the app for, which screen 2 already captures, is "stay independent and be there for my family, and know which change matters most for me".
**Recommendation:** Position the product as "your most valuable next habit, backed by research", with the score as proof. The "one action" engine becomes the product. It needs a ranked, explainable priority logic (largest attainable point gain × ease), which the report does not specify.

### 7. Monetisation assumptions don't fit the market (high)
**What's wrong:** Prices are US-anchored ($49.99-69.99/yr) for a non-US, Android, 40-70 launch, and the paywall benchmarks lean on iOS data. Lab-PDF reading and unlimited AI logging are premium, yet they raise score completeness. That contradicts "charge for the plan, not the score". Per-meal LLM costs can wipe out margin at low ARPU.
**Recommendation:** Run a price test in the chosen market before building billing. Keep every input method that affects the score free. Charge for the plan, history, home routines, challenges and family features.

### 8. AI capture everywhere is premature (high)
**What's wrong:** Photo/voice AI is specified for seven pillars plus lab OCR. Each brings AI Act disclosure, crisis-language handling, local-cuisine accuracy, deletion pipelines and cost.
**Recommendation:** Tap-first v1. Add voice to Fuel only, as a v1.1 experiment, and measure whether it lifts the share of days with Fuel logged.

### 9. Smaller contradictions to fix before design (medium)
- "Under 30 s / 3 taps" daily check-in, yet Fuel's primary input is a photo per meal.
- Onboarding promises "about 90 seconds" across 14 screens that include consent, a permission, AUDIT-C and sign-in. That is realistically 3-4 minutes.
- "Quit <1 year" gives 6 points the next day, which is easy to game. Time-gate it.
- The non-exercise VO2 estimate double-counts Move and Balance for phone-only users.
- Vital Signs "in range" scoring uses clinical cut-offs, against the "what the user says, not red/green" rule. Decide which applies.
- A stray reference to "the Notion table" appears in the Vital Signs section.
- The name "To-the-100" implies a lifespan promise the compliance section forbids. Keep it, but never pair it with years or ages in copy.

### 10. No success metrics beyond retention gates (medium)
**What's wrong:** The report has exit gates but no north star, no activation definition and no guardrails.
**Recommendation:** North star: **Weekly Acted Users**, users who completed their chosen weekly action that week. Activation: first score plus first weekly action chosen within 24 h. Inputs: D1/D7/D30 retention (targets 30/15/8%), check-in completion of 4+ days a week, weekly review completion, median completeness. Guardrails: notification opt-out rate, median check-in time under 30 s, onboarding completion rate, uninstall within 48 h.

## Prioritisation (RICE: reach % users/quarter, impact 0.25-3, confidence %, effort person-weeks)

| # | Feature | R | I | C | E | Score |
|---|---|---|---|---|---|---|
| 1 | Lean onboarding + estimated first score | 100 | 3 | 80 | 3 | 80 |
| 2 | Daily check-in (mood, drinks, food-group taps) | 100 | 2 | 70 | 2 | 70 |
| 3 | Score engine (11 pillars, estimates, completeness) | 100 | 3 | 80 | 4 | 60 |
| 4 | Health Connect steps/sleep import | 80 | 3 | 70 | 3 | 56 |
| 5 | "One action this week" engine | 100 | 3 | 50 | 3 | 50 |
| 6 | Vital Signs manual entry + "get measured" action | 60 | 2 | 60 | 1.5 | 48 |
| 7 | Weekly review ("Your week" + pick next action) | 70 | 2 | 60 | 2 | 42 |
| 8 | Paywall/subscription | 100 | 1 | 80 | 2 | 40 |
| 9 | Methodology page | 30 | 1 | 80 | 1 | 24 |
| 10 | Context nudge (1/day) | 80 | 1 | 50 | 2 | 20 |
| 11 | Buddy / circles (minimal) | 40 | 2 | 50 | 6 | 6.7 |
| 12 | Quarterly tests (chair stand, fitness estimate) | 30 | 1 | 50 | 3 | 5 |
| 13 | Quit mode | 10 | 3 | 60 | 4 | 4.5 |
| 14 | AI photo/voice Fuel logging | 50 | 1 | 40 | 5 | 4 |
| 15 | Extras with daily bonus | 40 | 0.5 | 50 | 3 | 3.3 |
| 16 | Lab-report OCR | 15 | 1 | 50 | 4 | 1.9 |

## Experiments to run (before or alongside build)
1. **Data reality check:** measure Health Connect coverage on 20-30 target-user phones in the launch market.
2. **Concierge loop:** for 4 weeks, run 30 users through a paper or Sheets score, a WhatsApp daily check-in and a weekly action, half solo and half with a family buddy. Measure week-4 retention by arm.
3. **Fake-door pricing:** a landing page with local-currency prices, measuring trial-intent conversion.
4. **Post-launch A/B tests:** permission placement; 2 versus 4 baseline questions; voice versus tap for Fuel (v1.1).

## Proposed MVP v1

**In:** onboarding of about 8 screens (why, focus, consent + Health Connect, profile, tobacco, alcohol (frequency only), 2 baseline taps, first score); one score with estimates and completeness; 5 visible areas; daily check-in (mood, drinks for drinkers, food-group taps, sleep confirm if no data); weekly review with one chosen action; Vital Signs manual entry plus pharmacy action; 1 context nudge a day; methodology page; buddy invite (view + cheer); account deletion; privacy-safe analytics; Android only (built cross-platform).

**Out (later, gated on data):** iOS build (v1.2), circles with challenges, AI photo/voice for any pillar, lab OCR, quit mode (v1.1, small but high-impact; first add-on), Extras and bonuses, the daily score, quarterly tests and scales (start with the onboarding estimate), monthly WHO-5 (use the mood trend), calendar integration, cut-down counter, home routines, AI coach, prayer/religion inputs, corporate wellness.

## Decisions the founder must make
1. **Score or next-habit coach?** Recommend the coach, with the score as proof.
2. **Pillars visible to users:** 5 areas in the UI, 11 in the methodology.
3. **Daily score:** drop it for a "Today" checklist, and drop Extras bonuses from v1.
4. **Missing data:** onboarding estimates replaced by measured data, with completeness shown as confidence.
5. **Platform:** Android-only v1 on a cross-platform stack; iOS once D30 reaches 8%.
6. **Launch market:** pick one country and language now. Food icons, alcohol limits and pricing depend on it.
7. **Circles:** a minimal buddy in v1; full circles only if the concierge test shows lift.
8. **AI capture:** none in v1; test voice for Fuel in v1.1.
9. **Monetisation:** free beta with fake-door pricing, paywall after D30 data, and no paywall on any score input.
10. **Weights:** keep the effect-size weights, but lock and version them before launch.
