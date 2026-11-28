# Clinical and regulatory review: To-the-100

*Lens: clinical validity, safety, regulation. This is a review, not legal advice. Get EU regulatory and data-protection counsel to sign off before launch.*

## Verdict

The re-weighted score is a reasonable, honestly framed lifestyle index, and most of its headline citations check out. Four features as written drift toward EU medical-device software: biomarker "in range" scoring, lab report "interpretation", WHO-5 thresholds used as triggers, and a planned mortality-calibration claim. Safety design is thin for 40-70 year olds on medication, pregnant users, dependent drinkers and people at eating-disorder risk, and all of it is cheap to fix now.

## Findings (ranked)

### 1. Vital Signs range scoring and lab reading put the app close to MDR — critical
- **Problem:** The app compares an individual's BP, HbA1c/glucose and LDL/non-HDL with LE8 cut-offs and awards points. Premium sells "lab-PDF interpretation". The report contradicts itself: the compliance section says to score only what *the user says* is in range.
- **Reasoning:** MDR Art. 2(1) lists "prediction, prognosis... prevention of disease" as medical purposes. Under MDCG 2019-11 Rev.1, interpreting individual data for those purposes is medical device software (MDSW), and Rule 11 makes it Class IIa or higher, which needs a notified body. LE8 cut-offs are clinical thresholds: 130/80 is stage 1 hypertension and 100-125 mg/dL is prediabetes. FDA's 2026 wellness notice also bans thresholds. OCR unit errors (mmol/L vs mg/dL) can give false reassurance.
- **Recommendation:** Score "measured in last 12 months" plus self-report ("my clinician says it's in my target range: yes / no / not sure"). Show values neutrally, with no colours or cut-offs. Call the lab feature "import", not "interpret". Exclude diagnosed diabetes from glucose scoring. Write an intended-purpose and MDR qualification memo before building.

### 2. Crisis protocol and mental-health measurement — critical
- **Problem:** A "very low WHO-5" triggers crisis lines, and AI scans voice and chat for self-harm language. The report says WHO-5 "keeps the app in the wellness lane".
- **Reasoning:** WHO-5 is widely used as a **depression screener** with cut-offs (≤50, ≤28), so applying them is screening. It has no suicidality item, so a low score is not a crisis signal. AI detection will miss cases, and users may believe someone is monitoring them. Inferring mood from *vocal features* is emotion recognition under the AI Act (Art. 50(3) disclosure), and it is **prohibited in workplaces** (Art. 5(1)(f)), which affects the corporate-wellness plan. SB 243 is Californian and covers companion chatbots, so it is not a legal driver for the EU or Caucasus.
- **Recommendation:** Use WHO-5 as a continuous input with no cut-off shown. A sustained low score gets a supportive "a doctor can help" message, not crisis lines. Add an always-visible "Get help now" button. Show crisis content only on explicit self-harm language, and say "we don't monitor messages". Never notify circles. Process voice as transcribed text only. Follow safe-messaging guidelines. Keep a verified crisis-line list per country with 112 as the fallback, since Caucasus coverage is patchy. Have a mental-health clinician sign off the protocol.

### 3. Mortality calibration and lifespan framing invite a prognostic claim — high
- **Problem:** Phase 3 calibrates against NHANES mortality to win "a claim almost no competitor can make", under the brand "To the 100".
- **Reasoning:** A score marketed as predicting individual mortality is prognosis, which makes it MDSW, and intended purpose is read from marketing too. "Every point is backed by research" is also false. The 1-point "measured" awards are attendance points, the very thing dropped for check-ups (Krogsbøll RR 1.00). "Feeling rested" and "practice consistency" have no mortality data.
- **Recommendation:** Use calibration internally to set the weights. Never claim the score "predicts lifespan/mortality". Say "every pillar is linked to research". Add a standing "not a lifespan estimate" line.

### 4. Fitness tests and estimates — high
- **Problem:** The chair stand is compared with CDC STEADI norms, a GPS walk test with "age norms", and the HUNT VO2max estimate is worth 5 points.
- **Reasoning:** STEADI is a **fall-risk** tool, and its Rikli-Jones norms cover ages 60-94 only, so "below average" is a clinical label and ages 40-59 have no norms. The walk test has no named validated protocol. HUNT (Nes, MSSE 2011) is built from waist, resting HR and activity, which are already scored elsewhere, so it double-counts. Beta-blockers invalidate its resting-HR input. There is no pre-exertion screening.
- **Recommendation:** Screen with PAR-Q+ (free with attribution) before tests and before raising targets. Track the chair stand against the user's own baseline, show norms only for 60+, and use no fall wording. Add set-up safety (chair against a wall, skip it if you can't stand without your arms). Drop the walk test for now. Leave an estimate-only VO2max unscored, or cap it at 2 points.

### 5. Alcohol scoring is inconsistent and can harm dependent drinkers — high
- **Problem:** The summary table (2/day men, 1/day women) conflicts with the pillar table (14/7 a week). The drink pictures assume about 14 g a drink while AUDIT uses 10 g. Binge is 5+/4+ while AUDIT-C asks about 6+.
- **Reasoning:** Zhao 2023 found risk rising from **25 g/day in women** and 45 g/day in men, but the report cites 45 g only. Pushing sober challenges on physically dependent drinkers risks withdrawal seizures.
- **Recommendation:** Use one locale-specific standard drink and one table, with lower thresholds for women. If AUDIT-C is high, show "if you drink daily, talk to a doctor before stopping suddenly" and don't auto-enrol challenges. Give no partial alcohol points in pregnancy.

### 6. BMI, eating disorders, pregnancy — high
- **Reasoning:** Full points for BMI 20-25 penalise healthy older users, whose mortality is lowest at about BMI 24-30 (Winter, AJCN 2014). Meal-by-meal photos with "limit" flags are a known eating-disorder trigger. Weight, alcohol, sleep and fitness targets are invalid in pregnancy, and no pregnancy mode exists.
- **Recommendation:** Use age-adjusted BMI bands or waist-to-height only, and never reward a low BMI. Add a "don't track food/weight" mode, and switch AI meal photos off when weight is hidden. Add a pregnancy/postpartum toggle that pauses Balance and the tests.

### 7. Medication handling undefined — high
- Copying LE8's subtraction for treated BP and lipids penalises adherence. Beta-blockers distort HR, VO2max and HRV, and insulin or sulfonylurea users face hypoglycaemia risk from exercise nudges. **Recommendation:** never penalise treatment. Ask one optional question about heart-rate-lowering medication, used only to suppress HR-based estimates. Add a standard "don't change medication without your doctor" line.

### 8. GDPR consent granularity — high
- Art. 9 explicit consent is right, but the plan leaves out four things: AI vendors as processors (non-EU transfers, a no-training clause, SCCs), per-share consent for circles, separate consent for research or calibration use, and local law. Georgia's 2023 law is GDPR-like. Armenia is in the EAEU, so EAEU device rules may apply. Azerbaijan restricts transfers. Verify all three. A DPIA is mandatory, and so is an Art. 27 representative. **Recommendation:** build a consent matrix (core, AI, religion, circles, research) where each item can be revoked separately, and keep raw media ephemeral.

### 9. Questionnaire licensing — medium
- WHO-5 and AUDIT/AUDIT-C are free with attribution. **UCLA-3** (Russell) and **LSNS-6** (Lubben/Boston College) need written commercial permission. MEDAS reworded as "how many days" is no longer the validated instrument. Validated Azerbaijani, Georgian and Armenian versions may not exist.

### 10. Smoking pillar — medium
- LE8 scores vaping at 25/100, not 0, so call your stricter rule a deliberate deviation. "Help you quit" is fine, but "treat nicotine addiction" is a disease claim; German cessation DiGAs are CE-marked devices for that reason. Take recovery timelines from WHO or a national health service only, and send people to a pharmacist for NRT.

### 11. Advisors and validation — medium
- Bring on one paid physician advisor and one mental-health clinician with a written scope (methodology, wording, crisis protocol, test screens) before Phase 0 exits. A full board can wait. No clinical study is legally required. Run a 6-8 week pilot of about 100 users on test-retest reliability and agreement with the full instruments.

## Claims to fix or verify

- LE8 rules (Lloyd-Jones 2022): vaping 25, second-hand smoke −20, BMI <25 = 100, diet via MEPA, treated BP/lipid penalties.
- Huang 2026: check against the primary text. Wang 2023 "+6.9-9.4 years" is disease-free years, not lifespan.
- Zhao 2023: add the 25 g/day threshold for women.
- HUNT: cite Nes 2011, state the error (about ±5 mL/kg/min), and don't use NTNU "fitness age" branding.
- Chair-stand norms: 60+ only, and they come from a fall-risk tool.
- Sleep regularity: supported (Windred, *SLEEP* 2024), but phone schedules measure alarms, so score regularity only from wearables.
- Physical activity paradox (Holtermann 2018): contested. Use it for design only, not as a claim.
- "WHO-5 is not a screener" and "SB 243 requires…": wrong or overstated.
- "Every point backed by research": false as designed.
- MVP "+24 years": not peer reviewed, so keep it out of marketing.
- AI Act Art. 50 timing and any Digital Omnibus delay. FDA 2026 wellness guidance: read the primary text.

## Decisions the founder must make

1. **Biomarkers:** *recommend* measured-recently plus user self-report, with no app-computed range.
2. **Lab reports:** *recommend* "import and confirm" only, and no premium "interpretation".
3. **WHO-5:** *recommend* continuous, no thresholds, never a crisis trigger; an always-on help button instead.
4. **Mortality calibration:** *recommend* internal use for the weights only, with no predictive claim.
5. **Weighting:** *recommend* the LE8-aligned 8×10 + 20 variant, the most defensible in public.
6. **Estimate-only VO2max:** *recommend* unscored or capped at 2 points, with PAR-Q+ before tests.
7. **BMI:** *recommend* age-adjusted bands or waist-to-height only.
8. **Corporate wellness:** *recommend* no emotion inference and aggregate-only data, or drop the channel.
9. **Advisors:** *recommend* two paid clinicians now and a reliability pilot in Phase 1.
10. **First market:** *recommend* one EU country plus Georgia after a local-law check. Defer Armenia until the EAEU device position is clear.
