# To-the-100: clinical advisor brief (scope of work)

| | |
|---|---|
| Status | Draft 0.1. **Mental-health advisor approved (founder decision 38, 30 Nov 2026):** budget for one mental-health advisor (sections 3.2 and 4) plus a few paid hours for the Azerbaijani crisis-line calls ([need help 5.2](../design/need-help.md#52-verifying-the-two-azerbaijani-candidates)); rate agreed after 2-3 real quotes within section 6.3. **Physician advisor budget approved (founder decision 70, 6 Dec 2026)**; hire by 18 Dec; rate after 2-3 real quotes|
| Owner | Dr. Fatima (clinical and compliance); approval: founder |
| Last updated | 1 January 2027: see "Changed on 1 January 2027" below. 27 December 2026: item 13 added. 23 December 2026: 3.1 item 3, what the physician confirms for the alcohol note (RF-146). 12 December 2026: item 8 rewritten to match F7 ruling 9, RF-13 and story HN8 ("Leave blood sugar out of my score", no diagnosis asked, only the flag stored; RF-92). Before: 28 November 2026 |
| Related | [compliance 10](compliance.md#10-advisors-and-governance), [scoring spec 13](../scoring/scoring-spec.md#13-open-items-for-advisor-sign-off), [intended-purpose memo](intended-purpose.md), [clinical and regulatory review](../research/expert-reviews/clinical-regulatory.md), [decisions log](../product/decisions-log.md) |

**Changed on 1 January 2027**
- **Item 2 (wheelchair) now says what is built:** steps count only after "No" to "Do you use a wheelchair?". After "Yes", or without an answer, Activity isn't measured.
- **Item 14 is new:** in a break, the last Food result counts for up to 14 days. The sheet now has 12 items.
- **Item 5** has one more question, about how long a "Yes" to smoking or vaping counts.
- **AUDIT-C is out.** The app has three alcohol questions of its own (3.1 item 3 and 3.2 item 5).

**This is not legal or medical advice.** It is a working brief. The contract wording (confidentiality, liability, IP, tax status) must be drafted or checked by a qualified lawyer. The budget figures are indicative and marked **(verify)**.

## 1. Why we need advisors

To-the-100 is a habits score (0-100) for adults aged 18+, launching in English (global), Azerbaijani and Japanese. It is positioned as a **wellness app, not a medical device** (compliance 2). The founder has fixed the legal-safety rules (decisions 5 and 15): health numbers are scored on "measured recently" plus the user's own answer about their doctor's target range; lab reports are import and confirm only; WHO-5 has no cut-offs and never triggers alerts; crisis content appears only on explicit self-harm language; no emotion recognition; two paid clinical advisors.

The advisors do **not** change those rules. They check that the numbers, wording and safety flows inside them are clinically sound and safe, and they sign off before beta and before launch.

## 2. The two roles

| | Physician advisor | Mental-health advisor |
|---|---|---|
| Profile | Licensed physician in preventive medicine, cardiology, family medicine or public health; comfortable reading cohort evidence (Life's Essential 8, BMI and fitness meta-analyses) | Licensed clinical psychologist, psychiatrist or psychiatric nurse with crisis-intervention experience; familiar with safe-messaging guidelines |
| Nice to have | Experience with Japanese or Azerbaijani clinical practice, or with digital-health products | Knowledge of crisis services in Japan, Azerbaijan or English-speaking countries; experience with alcohol or eating-disorder risk |
| Not required | Regulatory expertise (that is local counsel's job) | Experience with AI |
| Conflicts to declare | Ties to supplement, lab-test, wearable or insurance companies | Ties to mental-health apps or teletherapy companies |

One person cannot fill both roles. If we can find only one in the first month, the physician comes first (scoring sign-off), and the crisis flow stays blocked for beta until the mental-health advisor signs.

## 3. What they review

### 3.1 Physician advisor
1. **Scoring spec provisional values:** the 12 open items in [section 7](#7-one-sheet-the-10-provisional-scoring-values) below, plus every other number marked (provisional) in the [scoring spec](../scoring/scoring-spec.md).
2. **Health wording:** all copy about health numbers, alcohol, smoking, weight, fitness and sleep, checked against the [wording table](compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) in EN, plus back-translations of AZ and JA from Seima.
3. **Safety notes:**
   - alcohol withdrawal note for heavy drinkers before sober challenges (compliance 6.4), who is offered "An alcohol-free day", and when the note shows ([rulings of 23 Dec, 2](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note): the list at the end), and our own three alcohol questions with their limits ([27 Dec](alcohol-questions-2026-12-27.md); team builds only until you approve them);
   - "don't change medication without your doctor" line;
   - optional heart-rate-lowering-medication question (suppresses watch VO2 max scoring);
   - pregnancy note in Body and Activity (compliance 6.2);
   - low-BMI rule (no weight-loss suggestions) and "hide weight numbers" (compliance 6.3);
   - lab-import confirm screen: units (mmol/L vs mg/dL) and dates shown clearly, no interpretation.
4. **Methodology page:** checks that every claim says "linked to research", never "predicts" (compliance 2.2 rule 3).
5. **Standard drink and drink pictures:** 10 g sizes per language (glossary G52).

### 3.2 Mental-health advisor
1. **Crisis flow:** "Need help?" placement, the screen content, the explicit-self-harm trigger list (voice and text), and the documented test cases (compliance 6.1). Confirms that WHO-5 and mood taps never open it.
2. **Crisis lines:** verifies the line list for Azerbaijan, Japan and the main English-speaking countries (number, hours, language, source, date checked, emergency fallback 112 / 119 / 911 etc.). Re-checks every 3 months.
3. **Mood and wellbeing wording:** mood faces, "Lower mood this week", the supportive message for a sustained low WHO-5 trend ("a doctor can help" style, no crisis lines), Purpose and Family-and-friends questions.
4. **Sensitive-topic tone:** quit plan ("I slipped"), alcohol, weight, eating-disorder triggers in meal photos, buddy sharing (never notify buddies about mood).
5. **WHO-5 presentation** if the licence is granted, or the app-written fallback questions if not ([licence requests](licence-requests.md)). **The wording and tone of our own three alcohol questions** ([27 Dec](alcohol-questions-2026-12-27.md)); we don't use AUDIT-C (decision 97).

### 3.3 Out of scope
- Legal opinions (local counsel), regulatory classification (counsel, using the [intended-purpose memo](intended-purpose.md)).
- Individual users' questions. Advisors never give advice to users and are never named in the app as "your doctor".
- Clinical studies. The 6-8 week reliability pilot (about 100 users) is a later, separately scoped piece of work.

## 4. Hours per month

| Phase | Physician | Mental-health | What happens |
|---|---|---|---|
| A. Onboarding and sign-off (weeks 1-6 after signing) | 20-25 h in total | 15-20 h in total | Read the brief, the spec and the wording table; two 60-minute workshops with the team; written answers |
| B. Pre-launch (beta until launch) | 4-6 h a month | 3-5 h a month | Review new copy and changes; beta feedback on safety issues |
| C. After launch | 3-4 h a month | 3-4 h a month (includes the quarterly crisis-line check) | Change control: any change to scoring, health wording or safety flows (compliance 10) |
| On call | Up to 2 h a month, within 2 working days | Up to 2 h a month, within **1 working day** for a safety issue | A user complaint, store reviewer question or safety incident |

Unused hours do not roll over. Extra hours need written approval from the founder first.

## 5. Deliverables

| # | Deliverable | Who | Due |
|---|---|---|---|
| D1 | Signed one-sheet (section 7): accept or change for each of the 12 items, with a short reason | Physician (items 1-6, 8-10, 13, 14); Mental-health (item 7) | Week 4 |
| D2 | Written review of all (provisional) values in the scoring spec, plus extra test cases for spec section 12 | Physician | Week 6 |
| D3 | Health-wording review: EN strings and AZ/JA back-translations, marked pass / change / remove | Both, split by topic | Week 5, then each release |
| D4 | Safety-note wording (withdrawal, medication, pregnancy, low BMI) approved | Physician | Week 4 |
| D5 | Crisis-flow sign-off: trigger list, screen copy, test cases passed in a build | Mental-health | Week 6, before beta |
| D6 | Verified crisis-line table per launch country | Mental-health | Week 6, then every 3 months |
| D7 | Short sign-off letter for launch: "reviewed the items listed; no open safety objections" (wording checked by counsel) | Both | Before launch |
| D8 | Change reviews after launch (written, within 5 working days) | Both | Ongoing |

Every sign-off is recorded in the [decisions log](../product/decisions-log.md) with the date, the config version and the advisor's role. The name stays in the signed document, which the founder keeps privately: this repository is public.

## 6. Timeline, confidentiality and budget

### 6.1 Timeline (proposed)
| When | Step |
|---|---|
| Week 2-3 (now) | Founder approves this brief and budget; Kataoka and Dr. Fatima shortlist 3 candidates per role |
| Week 4-5 | 30-minute calls; reference check; licence check in the country where the advisor practises (verify the register) |
| Week 6 | Contracts and NDA signed (Phase A starts) |
| Phase A weeks 1-6 | D1-D6 |
| Before beta | D1, D4, D5, D6 done; beta is blocked without D5 and D6 |
| Before launch | D2, D3, D7 done; launch checklist items 10-12 closed ([compliance 11](compliance.md#11-launch-checklist)) |

### 6.2 Confidentiality and independence
- Mutual NDA before any documents are shared; covers the spec, roadmap, pricing and unreleased copy.
- Advisors receive **no user data**. Any example is synthetic or fully anonymised. If this ever changes, a processor agreement and a DPIA update come first (compliance 3).
- Advisors may decline to sign an item; the item then stays open. We never publish an advisor's name or say "doctor approved" in marketing without their written consent and a counsel check (compliance 2.3: no "clinically proven").
- Conflicts of interest declared in writing and updated yearly.
- IP: written reviews belong to To-the-100; advisors keep their general know-how. Liability, indemnity and insurance terms: **counsel to draft (verify)**. Ask whether the advisor's professional indemnity covers advisory work.

### 6.3 Budget range (verify)
Public data on advisory rates is thin. Indicative points found in November 2026 job listings: about USD 110-150 an hour for part-time clinical advisory roles in US digital health, and one fixed initial engagement of USD 900-2,000; guides quote 5-10 hours a month as typical, often with equity at seed stage. Rates in Azerbaijan and Japan may differ widely. **(verify with 2-3 real quotes per role before approval.)**

| Item | Low (USD 120/h) | High (USD 250/h) |
|---|---|---|
| Phase A, both advisors (35-45 h) | 4,200 | 11,250 |
| Monthly retainer, both (6-10 h) | 720 / month | 2,500 / month |
| **First 12 months** (Phase A + about 10.5 months of retainer) | **about 12,000** | **about 38,000** |
| On-call, if used (up to 4 h a month for both) | up to 480 / month | up to 1,000 / month |

Options to lower cost: a fixed fee for Phase A instead of hourly; a smaller post-launch retainer; small equity instead of part of the cash (counsel and tax check needed). Translation of documents for a Japanese or Azerbaijani advisor is not included.

## 7. One-sheet: the 10 provisional scoring values

**Item 13 was added on 27 December 2026 and item 14 on 1 January 2027,** so the sheet now has 12 items. They have the same numbers as in the scoring spec's list of open items, so there is no 11 or 12 here.

For each item: the current spec value, my proposed answer, the evidence, the main risk, and a box for the advisor. All values live in the config, so a change needs no code change, only a new config version and recalculation (spec 10, 11). Evidence marked (verify) has not been checked against the primary text.

**Advisor:** ______________________ **Role:** ______________ **Date:** ____________ **Config version reviewed:** v1

| # | Item (spec section) | Current value | Proposed answer | Evidence | Main risk | Advisor decision |
|---|---|---|---|---|---|---|
| 1 | VO2 max reference table (6.4) | Table to be chosen; full points at the 75th percentile, zero at the 10th | Use the **FRIEND registry** age- and sex-specific percentiles (Kaminsky et al., Mayo Clin Proc 2015; updated 2022) for all users; keep 10th-75th. Only score **watch or ring VO2 max**; suppress it when the user reports heart-rate-lowering medication | Fitness strongly linked to mortality with no upper limit seen (Mandsager, JAMA Netw Open 2018); FRIEND is a large, published treadmill reference. Wearable VO2 max error is about ±5 mL/kg/min (verify) | FRIEND is a US cohort; it may not suit Japanese or Azerbaijani users (verify; consider MHLW reference values for Japan). Beta-blockers distort watch estimates | ☐ Accept ☐ Change: ____________ |
| 2 | Activity and the wheelchair question (6.1, PRD-002) | **Built:** steps count only after "No" to "Do you use a wheelchair?". After "Yes", or without an answer (also when it was skipped), Activity is not measured, never 0. Pushes are never read or scored. Sitting and TV time are asked only after "No". Past days keep their score. Founder yes 31 Dec 2026 (decision 103), **team builds only until you sign** | **Keep the rule, with no push targets.** Later, score these users on active minutes; that isn't built. Please confirm it together with someone who uses a wheelchair, and say if the question works for people who use one only sometimes | No validated push-count targets found. Apple's push counting exists, but no outcome evidence links push counts to health (verify). Steps don't describe the activity of someone who uses a wheelchair | These users get no credit for being active, which may feel unfair. A score can fall, rise or disappear when the answer changes, because at least 6 areas must count. Someone who skipped the question has no Activity until they answer | ☐ Accept ☐ Change: ____________ |
| 3 | BMI bands, especially 65+ (6.9) | Table in 6.9 (full points 18.5-25 under 65; 22-30 at 65+) | **Keep the table.** Never reward a BMI under 18.5. Ask the advisor whether Japan needs lower bands for under-65s (WHO Asian BMI consultation, Lancet 2004, verify) | Lowest mortality at BMI 20-25 in never-smokers (Global BMI Mortality Collaboration, Lancet 2016); in older adults lowest at about 24-30 (Winter, AJCN 2014) | BMI rewards can trigger eating-disorder behaviour; "hide weight numbers" and no weight-loss suggestions at low BMI stay in place (compliance 6.3) | ☐ Accept ☐ Change: ____________ |
| 4 | Alcohol limits for Japan and Azerbaijan (6.8) | Every country: 14 a week men / 7 women; heavy day 6+ / 4+ (10 g drink) | **Keep the stricter defaults in every market.** Do not adopt Japan's MHLW 2024 levels (40 g a day men / 20 g women), which describe where risk rises, not a safe limit (verify primary text). Drink pictures show 10 g sizes (glossary G52) | Zhao 2023 meta-analysis: risk rises from about 25 g a day in women and 45 g in men; AUDIT uses a 10 g drink and asks about 6+ drinks | Users may see the limits as stricter than their national advice; the methodology page must explain why | ☐ Accept ☐ Change: ____________ |
| 5 | Vaping points (6.3) | 3 of 13 | **Keep 3 of 13** (13 × 25% = 3.25, rounded down). State on the methodology page that this follows Life's Essential 8 | Life's Essential 8 scores e-cigarette use at 25 of 100 (Lloyd-Jones, Circulation 2022) | Some clinicians would give 0; others say switching from smoking deserves more. 3 is a published middle point. Also confirm the quit mode for vapers (decision 59, [ruling of 2 Dec 2026](vape-quit-plan-ruling-2026-12-02.md)): 3 until the quit date, then the former-user ladder 6/9/11/13; in LE8, quitting less than a year ago scores the same as vaping. **Question added 1 Jan 2027:** may a "Yes" to smoking or vaping count without a time limit? "Never" and "I used to" count for 13 months | ☐ Accept ☐ Change: ____________ |
| 6 | Food groups and the salt rule with local examples (6.2) | 7 good, 5 limit groups; "very salty foods" as a limit group | **Keep the groups.** Local calls for advisor check: miso soup = soy **and** very salty; dovğa = vegetables (greens and yoghurt); qutab with greens = vegetables, with meat = neutral; sweet tea with added sugar = sugary drink (counted once a day, like every group) | Groups follow broad dietary-pattern evidence (Mediterranean and Japanese diets); Japan's high salt intake is a known issue (verify MHLW salt target) | Counting sweet tea could feel harsh in Azerbaijan, where it is drunk all day; miso double-count could confuse Japanese users | ☐ Accept ☐ Change: ____________ |
| 7 | Purpose statements and social questions (6.7, 6.11) | App-written: two purpose statements (1-4), social days, close people, group belonging | **Keep the app-written items**, never called "validated" and not derived from UCLA-3 or LSNS-6 wording. Mental-health advisor checks the tone (for example "people you could call in a crisis" may upset someone with nobody) | Purpose linked to mortality in one cohort (Alimujiang, JAMA Netw Open 2019; likely inflated). Licensed scales need written commercial permission | Unvalidated items; wording may feel intrusive or sad for isolated users | ☐ Accept ☐ Change: ____________ |
| 8 | "Leave blood sugar out of my score" (6.5, story HN8) | Everyone is offered "Leave blood sugar out of my score" on the blood sugar entry screen and the blood sugar row of area detail, with no reason asked. When it is on, the blood sugar component is **unmeasured, not zero**. The app has no diabetes question. Internal builds use this now ([F7 ruling 9](health-numbers-ruling-2026-12-05.md#9-answers-to-kataokas-story-questions-storieshealth-numbersmd-pr-206); scoring spec 6.5 and test 19, RF-13) | **Keep it as built.** The app never asks whether the person has a condition and never suggests the choice from a reading. Only the flag and its date are stored (`bloodSugarLeftOut`), never a reason or a diagnosis. The flag is health data, so it is in the export and in "Delete my health information". Turning it back on is one tap, and saved readings stay | Avoids collecting a diagnosis and diagnosis-based personalisation (compliance 2.2 rule 7; GDPR Art. 5(1)(c) and Art. 9). A reason field was dropped from the first proposal because it would come close to recording a diagnosis. People on treatment are already scored fairly by their own answer about their doctor's target range (6.5; clinical review: "never penalise treatment") | **Changed 27 Dec 2026 (item 13): leaving it out can no longer raise the score.** With "No" or "Not sure", blood sugar is already left out, so the choice changes nothing. With "Yes", Health numbers keeps all its points while blood pressure or cholesterol still counts. If blood sugar was the only one that counted, Health numbers is no longer measured, so the score can go down a little, or not show if fewer than 6 areas are left. Advisor: accept this, because it is the person's choice | ☐ Accept ☐ Change: ____________ |
| 9 | Sleep regularity for phone-only users (6.6) | Scored only when nights were confirmed in the morning tap | **Score regularity from wearable sleep, or from at least 4 nights confirmed in the morning tap in the last 7.** Never from an unconfirmed alarm schedule | Sleep regularity linked to mortality (Windred, SLEEP 2024, verify); our review says phone schedules measure alarms, not sleep. A confirmed night is close to a sleep diary | Morning confirm may still be approximate; the advisor may prefer wearables only | ☐ Accept ☐ Change: ____________ |
| 10 | Level thresholds (7) | Getting started under 0.45; Good 0.45-0.80; Great 0.80+ | **Keep for beta**; review with the pilot's real distribution (target: no more than about a third of users in "Getting started") | No published evidence; this is a design choice. Levels must stay neutral and never use clinical labels | Too many users in "Getting started" may discourage them | ☐ Accept ☐ Change: ____________ |
| 13 | Health readings with "No" or "Not sure" (6.5, RF-193) | Only a "Yes" to "Is this in the target range your doctor gave you?" counts, for the latest reading from the last 365 days, with full points. "No", "Not sure" or no answer: the reading is left out ("not measured", never 0). Founder yes 27 Dec 2026, **team builds only until you sign** | **Keep the rule.** The reading stays saved, "Ask your doctor what your target is." and all safety lines stay, and the app says that the reading isn't counted, never that it is fine | A design choice, not from a guideline. Before, "No" and "Not sure" gave 1 of 3 or 1 of 4 points, so adding an honest reading could cost someone points and discourage measuring | **Health numbers has all its points or isn't measured.** It can't show that a reading is outside the target, and it can't be suggested as a focus area. Someone whose readings are all outside the target sees a score without this area, and could take a good score as reassurance. **One "Yes" gives the whole area its full points. Example: cholesterol "Yes", blood pressure "No" and blood sugar "No" gives 3 of 3 points, and the area counts with its full weight of 10.** A newer "No" lowers the score only when no other "Yes" is left. Measuring alone no longer gives points. **Please look at this example before you sign.** Your options: **(A)** accept the rule as it is; **(B)** accept it, and the area also says how many readings count, for example "1 of 3 readings counts in your score"; **(C)** the area weighs only as much as the readings with "Yes": in the example 3 of 3 points, and the other 7 are left out of the whole score. In none of them does a "No" count as 0, and the app never reads the value. The rule is the founder's decision, so B or C goes back to the founder | ☐ Accept (A) ☐ B ☐ C ☐ Other change: ____________ |
| 14 | Food in a break (5, SCO-003) | **Built, only for Food:** with fewer than 3 logged days in the last 7, the last measured Food result keeps counting until 14 days after the newest logged day behind it. Example: newest day 1 December, so Food counts on 15 December and is not measured on the 16th, never 0. One or two new days don't change or extend it; 3 logged days within 7 measure Food again. A deleted day never counts. Founder yes 31 Dec 2026 (decision 102), **team builds only until you sign** | **Keep the rule and the 14 days** | A design choice, not from a guideline. Without it, a few days without logging, for example on a holiday, take Food out of the score, and the score can jump or disappear although the person's habits may be the same | For up to two weeks the score can show food habits that have changed. Someone who eats less well in a break, and doesn't log it, keeps the better result until it runs out | ☐ Accept ☐ Change: ____________ |

**Signature:** ______________________ (sign-off covers only the items marked Accept)

## 8. Open questions for the founder
1. Approve the scope and the budget range (after real quotes). **Mental-health advisor: approved (decision 38, 30 Nov 2026).** **Physician advisor: approved (decision 70, 6 Dec 2026).**
2. Cash only, or cash plus equity?
3. Do we look for advisors in Japan and Azerbaijan first (local practice knowledge) or wherever we find the best fit, with Seima's back-translations?
