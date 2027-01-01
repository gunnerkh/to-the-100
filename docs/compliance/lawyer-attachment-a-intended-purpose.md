# Attachment A: what To-the-100 is for (intended-purpose memo)

| | |
|---|---|
| Status | Draft, 1 January 2027. It replaces the drafts of 27 and 23 December 2026. For counsel in all markets |
| Goes with | The question lists for Azerbaijan, Japan, and the EU, UK and US |
| Name | The app shows the name Hale today. It is a working name and can still change. To-the-100 is our project name |

**Changed on 1 January 2027**
- **A mistake is corrected (section 4, "Health numbers").** The old text said that people with diabetes are not scored on blood sugar. That is wrong. The app never asks about diabetes. Anyone can leave blood sugar out of the score, and we ask for no reason.
- **New: our own three questions about alcohol** (section 4, after the table). The old text didn't mention them.
- **The alcohol safety note shows in more places** than the old text said. The new text has the full list.
- **New: two rules about what counts in the score,** for people who use a wheelchair and for food in a break.
- **New: blood pressure from the phone's health app.** It is planned and switched off.
- **Small corrections:** what the app keeps from a photo or text (only food and drinks), the label on AI results, where "Need help?" is, what the app says about its own role, and the quit plan, which shows no recovery timeline.
- **New questions 7 to 10** in section 6. Questions 1 to 6 are the same.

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
| **Health numbers** | The user enters blood pressure, blood sugar or cholesterol, and answers "Is this in the target range your doctor gave you?" Only the latest reading of each counts, if it was measured in the last 12 months and the answer is "Yes". It then gives all its points. With "No", "Not sure" or no answer, the reading stays saved but is left out of the score: it is "not measured", never 0. If an earlier "Yes" gave points, a newer "No" or "Not sure" takes them away, and the score can go down. **Today this rule runs only in versions for our own team.** A physician must approve it before anyone else gets the app | The score never compares the number with a clinical threshold, and the app never labels it. The judgement comes from the user's own clinician. The area never shows a low result because a reading is outside the target: it has all its points or isn't measured. One exception is described under "Unusual readings" below | No ranges shown. Never "high", "low" or "abnormal". No colours on values. "Not sure" leads to "Ask your doctor what your target is". Medication is not penalised. Everyone is offered "Leave blood sugar out of my score". The app asks for no reason, never asks about diabetes, and never suggests this choice because of a reading. We save only the choice and its date. The readings stay, and "Count it again" undoes it. A physician must approve this too |
| **Body area** | Up to 6 of 100 points from weight compared with height (BMI) and waist compared with height. The ranges are wider from age 65 (not final) | General information about healthy weight, used only for the habits score. The app doesn't name a condition or give a diagnosis or a treatment | No labels such as "overweight" or "obese". People with a low BMI get no Body ideas. A physician must approve the ranges |
| **Lab report import** (planned; it may come after the launch) | AI reads values, units and dates from a photo or file. The user confirms or corrects them | Data capture only, like typing the numbers in. No interpretation, flag, explanation or advice. MDCG 2019-11 treats software that only stores or transfers data as not a medical device **(verify the current wording)** | Called "import", never "interpret". The AI returns fixed fields only. The user must confirm. Units are shown as read. We don't keep the photo or file. No reference ranges are copied from the report into the score |
| **WHO-5 trend** (built, switched off until we have the licence; it may come after the launch) | Monthly 5-question wellbeing questionnaire, shown as a trend line; 2 of 100 score points | Used as a continuous wellbeing measure, not a screener. No cut-off (50 or 28) is applied or shown, so there is no screening result | No thresholds, labels or alerts. It never opens the help screen. Sharing with family and friends ("buddies") isn't in the first version. When it comes, this is never shared by default |
| **Quit-smoking plan** | Quit date, smoke-free days, supportive messages; slips are not punished | General behaviour support for a healthy choice, like the FDA's general wellness category 2 **(verify for the EU and Japan)**. No dosing, no drug advice, no clinical programme. German cessation apps that claim to treat addiction are CE-marked; we avoid that claim | "Quit plan", never "treatment". No medication guidance: for nicotine replacement, it refers people to a pharmacist or doctor. The app shows no recovery timeline today. If we add one, it will come only from WHO or national health services |
| **Photo and voice logging with AI** (activities and time with people come later) | Picks out food groups, drinks, activities and time with people from a photo, or from text the user says or types. Today the app keeps only food and drinks. It leaves out activities and time with people | A logging tool: the result is a diary entry. No nutrition prescription, no calorie counts, no clinical advice | Fixed output fields. The label "AI read this. Check it looks right." (EU AI Act Art. 50). No emotion recognition. See "How voice works" below |
| **"Need help?"** | A button with emergency and help lines. Today it is in Me, in the daily check-in, on the Mood page, on the app-lock screen, and on some screens that show when the app or the account can't be opened. The help screen opens by itself only when the user's text has explicit self-harm language. The check for these words runs on the phone. It covers the text of a meal log, and the user's own words when setup asks what they want to stay healthy for | It points to public services. It is not a risk assessment, diagnosis or monitoring service, and it gives no risk score **(verify that opening the screen because of certain words isn't treated as triage in the EU or Japan)** | Never opened by WHO-5 or mood answers. The help screen says: "Hale is not a medical or emergency service." The result of the check isn't sent to us, and nobody on our team is told. The app doesn't say this to the user today. When sharing with buddies comes, they are never told either. A mental-health advisor will check the lines before anyone outside our team uses the app, and we plan to review them every 3 months |

**How voice works:**
- The app doesn't use the microphone, and it never records or sends audio.
- To "say" a meal, the user taps the dictation key on their phone's own keyboard. The keyboard turns the speech into text. The keyboard's maker (for example Apple or Google) may use its own servers for that. This is outside our app.
- Our app gets only the text. After the user has agreed to AI reading, we send the text to the AI service, like typed text.
- If the text has explicit self-harm language, we don't send it, and the help screen opens instead. If the user goes back and sends the same text again, it is sent.

**Unusual readings:**
- When a typed reading is far outside the usual range, the app asks: "Please check this reading. You entered {value} {unit}. Is that right?" The limits are kept in the app and never shown. A physician must approve them.
- The same sheet adds: "If you have questions about this reading, talk to your doctor."
- For blood pressure or fasting blood sugar measured the same day, it also adds: "If you feel unwell now, call {emergency number}." For blood pressure measured that day, it adds: "If you measured it just now, rest for 5 minutes and measure again."
- The sheet looks the same for very high and very low readings. It names no condition and doesn't say whether the reading is high or low. The user can save the reading unchanged. The check itself has no effect on the score.
- A value that is almost certainly a typing mistake can't be saved. The app says: "This doesn't look like a {number} reading. Check the number and the unit."
- These checks are the only place where a blood pressure, blood sugar or cholesterol value itself changes what the app shows. We see them as a safety net, not an interpretation.
- A typed weight, height or waist can also bring up a question, "Is this right?", to catch typing mistakes. It has no health text.

**Blood pressure from the phone's health app (planned, switched off):**
- The app can't read blood pressure from Apple Health or Health Connect today. It doesn't ask for that permission.
- When this is switched on, the app asks the user the same question about the doctor's target range. A reading without an answer never counts. Until the user answers, their last answered reading keeps counting, for at most 12 months after it was measured.
- The app won't react to the number. The page of every such reading whose numbers are on the phone shows the same lines, whatever the number is: "The app doesn't check these numbers or warn you about them." and "If you have questions about this reading, talk to your doctor." On the day of the reading it also says: "If you feel unwell now, call {emergency number}."
- So a very high reading from a device gets no special warning, but the same number typed by hand does. A physician must approve this before we switch it on.

**Our three questions about alcohol. Today they are only in versions for our own team.** We don't use the published questionnaire AUDIT-C. We wrote three questions of our own, for users who say that they drink alcohol:

1. "In a usual week, on how many days do you drink alcohol?" Less than 1 · 1 · 2 · 3 · 4 · 5 · 6 · 7 · Not sure
2. "On a day with alcohol, about how much do you have?" 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure
3. "In the last 4 weeks, what was the most you had in one day?" No alcohol · 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure

- The app says: "These answers don't change your score. They help us leave out ideas that may not suit you. You can skip any question."
- The app gives no result, no label and no comparison.
- The app uses the answers for two things only: to hold back the idea "An alcohol-free day", and to decide where the alcohol safety note shows. The answers can only block the idea. They never lead to it.
- To do this, the app compares the answers with a limit that it never shows: 6 or 7 days a week, or a day with 6 or more drinks for men and 4 or more for everyone else. A physician must approve these limits.
- The answers are saved on the phone and, for users who are signed in and agreed to the health agreement, in their account on our server. They are in the export. "Delete my health information" removes them. If the user later says "No or rarely" to "Do you drink alcohol?", the three answers are deleted.
- They are never used for sharing, notifications or AI.

**Alcohol safety note:** "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." It is plain text, not an alert. It shows:
- on each of the three question pages, to everyone who sees them, before they answer;
- on the Alcohol page, and with the question "Do you drink alcohol?" outside setup: when the user had drinks on 6 or 7 of the last 7 days, or when one of the three answers reaches the limits above. On the Alcohol page it also shows while health information is off;
- on the page of the idea "An alcohol-free day", if the user already chose it and the app wouldn't suggest it now.

The app suggests "An alcohol-free day" only to users who say that they drink, when all three questions are answered without "Not sure" and stay under the limits, and when it knows about each of the last 7 days and fewer than 6 had drinks. A physician must approve all of this.

**Two rules about what counts in the score.** They run only in versions for our own team. A physician must approve them before anyone else gets the app.
- **Wheelchair:** steps count only for users who answered "No" to "Do you use a wheelchair?". After "Yes", or without an answer, the Activity area is not measured. It is never 0. We never score wheelchair pushes, because we know of no tested target for them.
- **Food in a break:** when a user logs food on fewer than 3 of the last 7 days, the last Food result keeps counting for up to 14 days after the last logged day behind it. After that, Food is not measured. It is never 0.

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

**Added on 1 January 2027.** Please answer questions 7 to 9 before anyone outside our team gets a version with the alcohol questions, and question 10 before we switch on blood pressure from the health app.

7. Are our three alcohol questions different enough from AUDIT-C that we need no licence from the World Health Organization?
8. Is each of the three answers necessary for what we use them for? (Attachment D, question D1, asks if the health agreement covers that use.)
9. Do these questions, or the way the app uses the answers, change your view on whether the app is a medical device? The app compares them with a limit that it doesn't show, and then leaves out an idea and shows a general safety note.
10. Blood pressure from the health app: do the same fixed lines on every reading keep us outside the medical-device rules? Is it a problem that the app checks a typed reading but not one from a device?

---

## Not for sending (delete this part first)

Source: `docs/compliance/intended-purpose.md`, version of 28 November 2026. Changed for this copy: voice (no audio), lab files are never kept, and what isn't built yet. Added 23 December 2026: the Body area, unusual readings, the alcohol safety note, questions 5 and 6 (Dr. Fatima; facts checked by Hirao). Changed 27 December 2026: health numbers and question 2 (RF-193), in the original too. Later that day, one sentence in the health numbers row changed: the rule now runs in team versions (2h).

**Changed 1 January 2027 (Dr. Fatima):** blood sugar (advisor item 8), the alcohol questions and the note (part 3 of the later addition; [the rules](alcohol-questions-2026-12-27.md)), blood pressure from the health app ([rulings 8.1](rulings-2026-12-27.md)), the wheelchair and food rules (decisions 102 and 103), and the small corrections named at the top. **A lawyer with an older copy needs this one:** the sentence about diabetes was wrong. The original was corrected the same day, but the alcohol questions, blood pressure from the health app, the two score rules and questions 5 to 10 are only here. If the original changes, change this copy too.
