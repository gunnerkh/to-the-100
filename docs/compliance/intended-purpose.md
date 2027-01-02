# Intended-purpose memo: To-the-100

| | |
|---|---|
| Status | Draft 0.1, for review by EU and Japanese regulatory counsel and the two clinical advisors |
| Prepared by | Dr. Fatima (clinical and compliance advisor) |
| Last updated | 1 January 2027 (section 4, facts corrected: blood sugar, lab photos, quit plan, photo and voice logging, "Need help?"). 27 December 2026 (section 4, meal photos and health numbers; section 6, question 2) |
| Copy for lawyers | [Attachment A](lawyer-attachment-a-intended-purpose.md), 1 January 2027. Send that one, not this page. It also has what isn't here: our three alcohol questions, unusual readings, blood pressure from the health app, the wheelchair and food rules, and questions 5 to 10 |
| Related | [Privacy, legal and safety requirements](compliance.md), [scoring spec](../scoring/scoring-spec.md), [clinical and regulatory review](../research/expert-reviews/clinical-regulatory.md), [decisions log](../product/decisions-log.md) |

**This is not legal advice.** It records how we intend the app to be used and why we believe it is not a medical device. Counsel must review it before launch. Items marked **(verify)** are unconfirmed.

## 1. Why this memo exists

Whether software is a medical device depends on its **intended purpose**: what the maker says it is for, in the app, store listing, website and ads. Under EU MDR 2017/745 Art. 2(1) and MDCG 2019-11 Rev.1 (June 2025), software is a medical device when it is intended to diagnose, prevent, monitor, predict, give a prognosis for, treat or alleviate disease in an individual. Rule 11 then usually places it in Class IIa or higher. Japan's PMD Act and MHLW guidance on program medical devices follow a similar logic: programs for diagnosis, treatment or prevention of disease, including individual disease-risk assessment, are in scope; general health management for healthy people is not **(verify the current MHLW guideline and its examples)**.

This memo fixes our intended purpose so that product, copy and marketing stay consistent with it. It follows founder decisions 5, 15 and 21 in the decisions log.

## 2. Intended purpose

**Statement:** To-the-100 helps adults build and keep everyday habits that research links to a longer, healthier life. It turns self-reported and phone-recorded lifestyle information into one habits score out of 100 and suggests one small habit action each week.

**Intended users:** adults 18 and over, general population, using their own phone. Main target age 40-70. Not intended for use by or on behalf of patients for managing a condition, and not for use by clinicians.

**Not intended for:** diagnosing, screening for, predicting, monitoring or treating any disease or condition; assessing an individual's disease risk; estimating lifespan or "biological age"; interpreting lab results or vital signs; guiding medication or treatment decisions; mental-health assessment or crisis management; use during pregnancy (not supported in Version 1).

## 3. Claims

| We say | We never say |
|---|---|
| "A habits score, not a medical test" | "Predicts how long you'll live", "+X years", "heart age", "biological age" |
| "Habits linked to a longer, healthier life" | "Reduces your risk of heart disease / diabetes / cancer" |
| "Based on published research", with a public method page | "Clinically proven", "medical grade", "clinically validated" |
| "In the target range your doctor gave you" (the user's own answer) | "Your blood pressure is high / normal / abnormal" |
| "Lower mood this week" | "You may be depressed", "anxiety risk" |
| "Quit plan", "smoke-free days" | "Treat nicotine addiction", "therapy", "cure" |
| "Talk to your doctor if you have questions" | "You need to see a doctor about this result" |

Full wording rules: [compliance.md section 2.3](compliance.md). The same rules apply in Azerbaijani and Japanese; Seima checks health wording in translation.

## 4. Features reviewed one by one

| Feature | What it does | Why it stays outside medical-device scope | Controls that keep it there |
|---|---|---|---|
| **Habits score** (scoring spec sections 4-7) | Weighted sum of 11 lifestyle pillars; three level words (Getting started, Good, Great) | Rewards behaviour (steps, sleep, food groups, not smoking). It is not calibrated or presented as an individual disease or mortality prediction. Weights come from population research and are published. | No risk percentages, lifespan or "years added"; weights locked and versioned; mortality data used internally only to set weights, never as a claim; "not a lifespan estimate" line on the score and method page. |
| **Health numbers** (spec 6.5) | User enters blood pressure, blood sugar, cholesterol, and answers "Is this in the target range your doctor gave you?" Only the latest reading of each counts, if it is from the last 12 months and the answer is "Yes"; it then gives full points. "No", "Not sure" or no answer: the reading stays saved but is left out of the score ("not measured", never 0). A newer "No" or "Not sure" takes away the points of an earlier "Yes" (RF-193, 27 Dec 2026; provisional). Since 2h (27 Dec 2026) readings count this way in team builds only; the physician must sign before anyone else gets the app. | The app never compares the number with a clinical threshold. The judgement comes from the user's own clinician, so the app does not interpret clinical values (the MDCG 2019-11 trigger). The area never shows a low result because a reading is outside the target: it has all its points or isn't measured. | No app-computed ranges; never "high", "low", "abnormal"; no colours on values; "Not sure" leads to "Ask your doctor what your target is"; medication not penalised; anyone can choose "Leave blood sugar out of my score", with no reason asked. The app never asks about diabetes and never suggests this choice because of a reading; only the choice and its date are saved (provisional). |
| **Lab report import** (decision 21) | AI reads values, units and dates from a photo; the user confirms or corrects them | Data capture only, like typing the numbers in. No interpretation, flag, explanation or advice. MDCG 2019-11 treats software that only stores or transfers data as not a medical device **(verify current wording)**. | Called "import", never "interpret"; AI returns fixed fields only; user confirmation required; units shown as read; the photo or file is never kept (planned feature, not built yet); no reference ranges copied from the report into the score. |
| **WHO-5 trend** (spec 6.10) | Monthly 5-item wellbeing questionnaire, shown as a trend line; 2 of 100 score points | Used as a continuous wellbeing measure, not a screener. No cut-off (≤50, ≤28) is applied or shown, so there is no screening result. | No thresholds, labels or alerts; never opens the crisis screen; never shared with buddies by default; licence terms to confirm (compliance.md section 7). |
| **Quit-smoking plan** | Quit date, smoke-free days, supportive messages, slips not punished | General behaviour support for a healthy choice, like FDA wellness category 2 **(verify for EU and Japan)**. No dosing, no drug advice, no clinical programme. German cessation apps that claim to treat addiction are CE-marked; we avoid that claim. | "Quit plan", never "treatment"; no medication guidance (refers to a pharmacist or doctor for nicotine replacement); no recovery timeline in the app today; if we add one, only from WHO or national health services. |
| **AI photo and voice logging** | Extracts food groups, drinks, activities and social moments from a photo, or from text the user types or dictates with the phone's own keyboard. The app never records or sends audio. Today it keeps only food and drinks, and leaves out activities and time with people | Logging tool; output is a diary entry. No nutrition prescription, no calorie counts, no clinical advice. | Fixed output fields; "AI read this. Check it looks right." label (EU AI Act Art. 50); no emotion recognition from voice or face; photo and text deleted after processing; a meal photo result never shows calories, portion weights or a judgement about the food, and never mentions body weight. Hiding weight numbers doesn't turn meal photos off ([ruling 5.2](step1-rulings-2026-12-26.md#52-meal-photos-with-weight-hidden-they-stay-on)); the mental-health advisor confirms this before anyone outside the team uses meal photos. |
| **Crisis flow** ("Need help?") | Button with crisis lines per country (where it is today: attachment A); crisis screen opens automatically only on explicit self-harm language in the user's text, checked on the phone | Signposting to public services, not a risk assessment, diagnosis or monitoring service. No risk score is produced **(verify that keyword-triggered signposting is not treated as triage in the EU or Japan)**. | Never triggered by WHO-5 or mood scores; the help screen says "Hale is not a medical or emergency service." (the app has no sentence saying that we don't monitor messages); buddies never notified; crisis lines reviewed every 3 months by the mental-health advisor; documented test cases signed off before launch. |

## 5. Controls that keep the app in the wellness lane

1. **Copy review:** every screen, notification, store text and ad is checked against the wording table before release (owner: Kataoka; health items also checked by Dr. Fatima).
2. **Change control:** any new feature that touches health numbers, lab data, mood, risk or treatment needs an update to this memo and counsel review before build. Changes are recorded in the decisions log.
3. **Marketing alignment:** influencer briefs, ads and the website follow the same claims list. Regulators read intended purpose from marketing too.
4. **AI output limits:** schema-restricted outputs; unexpected outputs rejected; accuracy re-tested after each model change (Gunduz, Hirao).
5. **QA test cases:** Malik keeps tests proving no range labels, no WHO-5 alerts and correct crisis-flow triggers.
6. **Clinical sign-off:** two paid clinical advisors approve provisional scoring values, health wording and the crisis flow before launch.
7. **Out of Version 1 on purpose:** AI coach chat, fitness tests with norms, diagnosis-based scoring, corporate wellness. Each needs its own review before it ships.

## 6. Open questions for counsel

1. Does keyword-triggered display of crisis lines raise any device or triage concern (EU, Japan)?
2. Does scoring a self-reported "in my doctor's target range" answer count as monitoring a condition for users who are on treatment? Only a "Yes" gives points, and measuring alone gives none. With "No" or "Not sure", the reading is left out, and the app says that it isn't counted. Does this change the answer?
3. Is the quit plan acceptable as wellness in the EU and Japan without a disease claim?
4. Do any Japanese or Azerbaijani rules treat a lifestyle score as a health-risk assessment **(verify)**?

Counsel questions by market: [Azerbaijan](lawyer-questions-azerbaijan.md), [Japan](lawyer-questions-japan.md).
