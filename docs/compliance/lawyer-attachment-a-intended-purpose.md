# Attachment A: what To-the-100 is for (intended-purpose memo)

| | |
|---|---|
| Status | Draft, 27 December 2026. It replaces the draft of 23 December: how health numbers count in the score has changed (section 4, and question 2 in section 6). For counsel in all markets |
| Goes with | The question lists for Azerbaijan, Japan, and the EU, UK and US |

**This is not legal advice.** It says how we intend the app to be used, and why we believe it is not a medical device. Please review it before our launch. Items marked **(verify)** are our current understanding and may be wrong.

## 1. Why this memo exists

Whether software is a medical device depends on its **intended purpose**: what the maker says it is for, in the app, store listing, website and ads. Under EU MDR 2017/745 Art. 2(1) and MDCG 2019-11 Rev.1 (June 2025), software is a medical device when it is intended to diagnose, prevent, monitor, predict, give a prognosis for, treat or alleviate disease in an individual. Rule 11 then usually places it in Class IIa or higher. Japan's PMD Act and MHLW guidance on program medical devices follow a similar logic: programs for diagnosis, treatment or prevention of disease, including individual disease-risk assessment, are in scope; general health management for healthy people is not **(verify the current MHLW guideline and its examples)**.

This memo fixes our intended purpose, so that the product, its texts and our marketing stay consistent with it.

## 2. Intended purpose

**Statement:** To-the-100 helps adults build and keep everyday habits that research links to a longer, healthier life. It turns self-reported and phone-recorded lifestyle information into one habits score out of 100 and suggests one small habit action each week.

**Intended users:** adults 18 and over, general population, using their own phone. Main target age 40-70. Not intended for use by or on behalf of patients for managing a condition, and not for use by clinicians.

**Not intended for:** diagnosing, screening for, predicting, monitoring or treating any disease or condition; assessing an individual's disease risk; estimating lifespan or "biological age"; interpreting lab results or vital signs; guiding medication or treatment decisions; mental-health assessment or crisis management; use during pregnancy (not supported in Version 1).

## 3. Claims: our wording list

| We say | We never say |
|---|---|
| "A habits score, not a medical test" | "Predicts how long you'll live", "+X years", "heart age", "biological age" |
| "Habits linked to a longer, healthier life" | "Reduces your risk of heart disease / diabetes / cancer" |
| "Based on published research", with a method page in the app | "Clinically proven", "medical grade", "clinically validated" |
| "In the target range your doctor gave you" (the user's own answer) | "Your blood pressure is high / normal / abnormal" |
| "Lower mood this week" | "You may be depressed", "anxiety risk" |
| "Quit plan", "smoke-free days" | "Treat nicotine addiction", "therapy", "cure" |
| "Talk to your doctor if you have questions" | "You need to see a doctor about this result" |

The same rules apply in Azerbaijani and Japanese.

## 4. The features, one by one

| Feature | What it does | Why we think it stays outside medical-device scope | What keeps it there |
|---|---|---|---|
| **Habits score** | Weighted sum of 11 lifestyle areas; three level words (Getting started, Good, Great) | It rewards behaviour (steps, sleep, food groups, not smoking). It is not calibrated or presented as an individual disease or mortality prediction. The weights come from population research and are published | No risk percentages, lifespan or "years added". Fixed weights with a version number. Mortality data is used only to set the weights, never as a claim. The score and the method page say it is not a lifespan estimate |
| **Health numbers** | The user enters blood pressure, blood sugar or cholesterol, and answers "Is this in the target range your doctor gave you?" Only the latest reading of each counts, if it was measured in the last 12 months and the answer is "Yes". It then gives all its points. With "No", "Not sure" or no answer, the reading stays saved but is left out of the score: it is "not measured", never 0. If an earlier "Yes" gave points, a newer "No" or "Not sure" takes them away, and the score can go down. **Today this rule runs only in versions for our own team.** A physician must approve it before anyone else gets the app | The score never compares the number with a clinical threshold, and the app never labels it. The judgement comes from the user's own clinician. The area never shows a low result because a reading is outside the target: it has all its points or isn't measured. One exception is described under "Unusual readings" below | No ranges shown. Never "high", "low" or "abnormal". No colours on values. "Not sure" leads to "Ask your doctor what your target is". Medication is not penalised. People with diabetes are not scored on blood sugar in Version 1 (not final) |
| **Body area** | Up to 6 of 100 points from weight compared with height (BMI) and waist compared with height. The ranges are wider from age 65 (not final) | General information about healthy weight, used only for the habits score. The app doesn't name a condition or give a diagnosis or a treatment | No labels such as "overweight" or "obese". People with a low BMI get no Body ideas. A physician must approve the ranges |
| **Lab report import** (planned; it may come after the launch) | AI reads values, units and dates from a photo or file. The user confirms or corrects them | Data capture only, like typing the numbers in. No interpretation, flag, explanation or advice. MDCG 2019-11 treats software that only stores or transfers data as not a medical device **(verify the current wording)** | Called "import", never "interpret". The AI returns fixed fields only. The user must confirm. Units are shown as read. We don't keep the photo or file. No reference ranges are copied from the report into the score |
| **WHO-5 trend** (built, switched off until we have the licence; it may come after the launch) | Monthly 5-question wellbeing questionnaire, shown as a trend line; 2 of 100 score points | Used as a continuous wellbeing measure, not a screener. No cut-off (50 or 28) is applied or shown, so there is no screening result | No thresholds, labels or alerts. It never opens the help screen. It is never shared with buddies by default |
| **Quit-smoking plan** | Quit date, smoke-free days, supportive messages; slips are not punished | General behaviour support for a healthy choice, like the FDA's general wellness category 2 **(verify for the EU and Japan)**. No dosing, no drug advice, no clinical programme. German cessation apps that claim to treat addiction are CE-marked; we avoid that claim | "Quit plan", never "treatment". No medication guidance: for nicotine replacement, it refers people to a pharmacist or doctor. Recovery timelines only from WHO or national health services |
| **Photo and voice logging with AI** (activities and time with people come later) | Picks out food groups, drinks, activities and time with people from a photo, or from text the user says or types. Activities and time with people are shown but not saved yet | A logging tool: the result is a diary entry. No nutrition prescription, no calorie counts, no clinical advice | Fixed output fields. The label "AI read this. Please check." (EU AI Act Art. 50). No emotion recognition. See "How voice works" below |
| **"Need help?"** | A button with emergency and help lines. Today it is in Me, in the daily check-in, on the Mood page and on the app-lock screen. The help screen opens by itself only when the user's text has explicit self-harm language. The check for these words runs on the phone | It points to public services. It is not a risk assessment, diagnosis or monitoring service, and it gives no risk score **(verify that opening the screen because of certain words isn't treated as triage in the EU or Japan)** | Never opened by WHO-5 or mood answers. The app says that nobody monitors messages. Buddies are never told. A mental-health advisor will check the lines before anyone outside our team uses the app, and we plan to review them every 3 months |

**How voice works:**
- The app doesn't use the microphone, and it never records or sends audio.
- To "say" a meal, the user taps the dictation key on their phone's own keyboard. The keyboard turns the speech into text. The keyboard's maker (for example Apple or Google) may use its own servers for that. This is outside our app.
- Our app gets only the text. After the user has agreed to AI reading, we send the text to the AI service, like typed text.
- If the text has explicit self-harm language, we don't send it, and the help screen opens instead. If the user goes back and sends the same text again, it is sent.

**Unusual readings:**
- When a typed reading is far outside the usual range, the app asks: "Please check this reading. You entered {value} {unit}. Is that right?" The limits are kept in the app and never shown. A physician must approve them.
- The same sheet adds: "If you have questions about this reading, talk to your doctor."
- For blood pressure or fasting blood sugar measured the same day, it also adds: "If you feel unwell now, call {emergency number}." For blood pressure measured that day, it adds: "If you measured it just now, rest for 5 minutes and measure again."
- The sheet looks the same for very high and very low readings. It names no condition and doesn't say whether the reading is high or low. The user can save the reading unchanged, and the score doesn't change.
- A value that is almost certainly a typing mistake can't be saved. The app says: "This doesn't look like a {number} reading. Check the number and the unit."
- These checks are the only place where the reading itself changes what the app shows. We see them as a safety net, not an interpretation.

**Alcohol safety note:** if the user recorded drinks on 6 or 7 of the last 7 days, the Alcohol page says: "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." The app then doesn't suggest an alcohol-free day. A physician must approve this too.

## 5. How we keep the app a wellness product

1. **Text check:** we check every screen, notification, store text and ad against the wording list before release.
2. **Changes:** a new feature that touches health numbers, lab data, mood, risk or treatment needs an update to this memo and a review by counsel before we build it.
3. **Marketing:** ads, partner briefs and the website follow the same list.
4. **AI limits:** the AI can return fixed fields only. We reject anything else, and we test the accuracy again after each change of the AI model.
5. **Tests:** we keep tests for the rules above, for example no range labels and no WHO-5 alerts.
6. **Clinical approval:** two paid clinical advisors, a physician and a mental-health clinician, must approve the scoring values, the health wording and the help screen before the launch. They aren't hired yet.
7. **Not in Version 1, on purpose:** AI coach chat, fitness tests with norms, scoring based on a diagnosis, and corporate wellness.

## 6. Open questions for counsel

1. Does showing help lines because of certain words raise any medical-device or triage concern (EU, Japan)?
2. Does scoring the user's own "in my doctor's target range" answer count as monitoring a condition, for users who are on treatment? Only a "Yes" gives points, and measuring alone gives none. With "No" or "Not sure", the reading is left out, and the app says that it isn't counted. Does this change your answer?
3. Is the quit plan acceptable as wellness in the EU and Japan without a disease claim?
4. Do any Japanese or Azerbaijani rules treat a lifestyle score as a health-risk assessment **(verify)**?
5. Do the safety lines for unusual readings, or the alcohol safety note, make the app a medical device?
6. Does giving points for BMI and waist, compared with general ranges, raise any medical-device concern?

---

## Not for sending (delete this part first)

Source: `docs/compliance/intended-purpose.md`, version of 28 November 2026. Changed for this copy: voice (no audio), lab files are never kept, and what isn't built yet. Added 23 December 2026: the Body area, unusual readings, the alcohol safety note, questions 5 and 6 (Dr. Fatima; facts checked by Hirao). Changed 27 December 2026: health numbers and question 2 (RF-193), in the original too. Later that day, one sentence in the health numbers row changed: the rule now runs in team versions (2h). **A copy that still says "Today, saved readings don't count in the score yet" is good enough for counsel and doesn't have to be sent again:** the rule and the questions are the same. Dr. Fatima makes the other changes in the original later. If the original changes, change this copy too.
