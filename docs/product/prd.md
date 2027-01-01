# To-the-100: product requirements (Version 1)

| | |
|---|---|
| Status | Approved by the founder (decision 73, 6 Dec 2026). Clinical values in the scoring spec stay provisional until the advisors sign |
| Version | 0.17 (27 Dec 2026, Kataoka: decision 97: F1 and section 12 now name our own three alcohol questions instead of AUDIT-C, and say that WHO-5 stays off; F6 says what goes from the health app to the account, no scope change. 0.16: 27 Dec 2026: section 1 says that the purpose is a happier life too, decision 95; no scope change. 0.15: F10 stories, 22 Dec 2026, Kataoka: no scope change; F10 says sharing is per item and per buddy, names focus progress, and splits the work into Part 1 and Part 2, both in Version 1. 0.14: RF-83, 18 Dec 2026, Kataoka: decision 76, 10 Dec 2026: asking about and scoring oral nicotine is added to Coming soon (section 8); it was already out of V1, this records it. 0.13: RF-78, 17 Dec 2026, Kataoka: no scope change; stale lines brought up to date with merged work and logged decisions: the scoring spec exists, the AI vendor is chosen (decision 46), "Delete my health information" is built (F15), F13 names the self-harm release gate and the Russian list (decision 66, RF-01), and F16 has draft acceptance criteria. 0.12: decision 71, 6 Dec 2026: lab report PDF import, the "one nudge a day" engine and the extra Health data types (mindful minutes, State of Mind, VO2 max) move to Coming soon; lab photo import, user-set reminders, and steps, sleep, workouts and weight stay. 0.11: decision 67, 5 Dec 2026: a lab report photo is used only to read the values, then discarded; keeping it, encrypted, on the phone moves to Coming soon. 0.10: decisions 61-62, 2 Dec 2026: the quit plan ends quietly at the first anniversary, no message; "Tell a buddy you're quitting?" is removed for good; F9 now follows Dr. Fatima's vaper ruling, and vaper quit-plan text ships only with the `core-scoring` vaper change. 0.9: decisions 59-60, 2 Dec 2026: the quit plan covers vapers too, same date flow as smokers, Dr. Fatima sets how vaper points work; mobile build order app lock, then Export my data, then the quit-plan screen and receipt wiring; RevenueCat waits for the developer accounts. 0.8: decisions 56-58, 1 Dec 2026: Export my data required before public launch, not before the first test build; account-delete retry off in test builds until a hosted project exists; on the day of "Delete my health information" that whole day's steps are dropped. 0.7: decisions 52-55, 1 Dec 2026: app lock after 60 seconds away; no re-import of past Health days after "Delete my health information"; Smoke-free shows "Day 1", not points, on a quit date of today; "Turn it on" opens the health consent screen. 0.6: decision 51, 1 Dec 2026: health information off keeps the answers on the phone, unused; "Delete my health information" added to F15. 0.5: founder decisions 37-40 and the weekly review team decisions K1-K7, 30 Nov 2026; decision 47 adds the public method page to Coming soon) |
| Last updated | 27 December 2026 |
| Sources | [Research report](../research/research-report.md), [expert review summary](../research/expert-reviews/00-summary-and-decisions.md), [decisions log](decisions-log.md) |

This document says **what** Version 1 must do and **why**. The exact score formula is in the [scoring spec](../scoring/scoring-spec.md) (approved by the founder, decision 73; clinical values provisional until the advisors sign), and screen-level detail belongs in the design docs (`../design/`). Where this PRD and the research report disagree, this PRD and the decisions log win.

## 1. Summary

To-the-100 is a mobile app for adults who want a longer, healthier and happier life, and to stay independent for longer (decision 95). Body and mind both count: Mood, Family and friends, and Purpose are three of the 11 areas. It turns the habits most strongly linked to a longer, healthier life into **one score out of 100**, shows which areas need attention, and gives the user **one small action a week** to improve. Most data comes in automatically from the phone; the rest takes about 20 seconds a day through taps, a photo or a voice note.

What makes it different:
- **Transparent:** every point is tied to published research, and the method is public.
- **Low effort:** automatic data first, AI photo and voice logging instead of food diaries.
- **Action, not just a number:** one weekly focus and a short weekly review.
- **Together:** a simple buddy feature for family and friends.

"Happier" is what we aim for, not a result we promise. Texts in the app, the stores and the website still say only what the research shows ([compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads)).

## 2. Problem

- People aged roughly 40-70 know that sleep, movement, food, smoking, alcohol and relationships matter, but don't know **which habits matter most for them** or **what to do next**.
- Existing apps either track one thing (steps, food, sleep), need an expensive wearable or lab subscription, hide how their scores work, or demand daily logging that most people abandon within weeks (fewer than half of users are still logging food after week 10 in trials).
- In the launch markets (Azerbaijan, Japan, English-speaking users worldwide), affordable, localised, evidence-based options are scarce.

## 3. Goals and non-goals

**Goals for Version 1**
1. A user understands their score and their next action within 90 seconds of first opening the app.
2. A user can keep their score up to date in about 20 seconds a day.
3. Users return weekly: the weekly review and focus give a reason to come back.
4. The score is evidence-based, explainable and stays clearly in the wellness category, not medical.
5. The app earns revenue from day one through subscriptions after a free first month.

**Non-goals for Version 1**
- Diagnosing, predicting lifespan or interpreting medical results.
- Replacing doctors, therapists or quit-smoking clinics.
- Calorie counting or detailed nutrition tracking.
- Public social feeds, leaderboards with strangers, or cash rewards.
- Corporate wellness dashboards or insurer integrations.

## 4. Target users

**Primary user:** an adult aged about 40-70 whose phone or device records steps, who cares about healthy ageing, and who will not keep a detailed diary.

**Buyer (family plan):** often an adult child aged 30-50 who wants a parent to stay healthy and buys the plan for the family.

| Persona | Who | Needs | Watch-outs |
|---|---|---|---|
| Leyla, 52, Baku | Office worker, Android phone, no watch, mother of two | A clear picture of her health habits; easy food logging for Azerbaijani meals | Low tolerance for long forms; shared family phone |
| Hiroshi, 63, Osaka | Recently retired, iPhone, walks daily | Stay independent; understand blood pressure; staying in touch with friends | Japanese diet and drink norms; privacy-conscious |
| Murad, 34, Baku | Son of Leyla, buys the family plan | Encourage his parents without nagging | Will pay if the parents actually use it |
| Emma, 47, English-speaking | Busy parent, has a watch | Quick, credible score; one thing to work on | Compares with Oura, Whoop, Apple Health |

## 5. Markets, platforms and languages

- **Platforms:** iOS and Android at launch, one React Native / Expo codebase.
- **Languages:** English (worldwide, no specific country at first), Azerbaijani, Japanese. Layouts must align to start and end so right-to-left languages can be added later.
- **Devices:** phones or wearables that record steps. Phones that record nothing are out of scope; the app shows a clear message if no step data arrives. Android phones that can't run Health Connect (for example Huawei without Google services) are **not supported in v1** (decision 28): they get a clear message and can add steps and sleep by hand; a Huawei adapter is in "Coming soon".
- **Age:** 18+ only.

## 6. Core concepts

### 6.1 The score
- One To-the-100 score out of 100, built from 11 pillars with fixed, versioned weights.
- Shown with a neutral weekly trend and "X of 11 areas measured".
- Areas not added yet **do not lower the score** (see open question 1 for how this is calculated).
- Week 1 shows "Building your baseline" instead of a trend.

### 6.2 Pillars, labels and weights

| On-screen label | Method name | Points | Group |
|---|---|---|---|
| Activity | Move | 15 | Body |
| Fitness and strength | Power | 10 | Body |
| Sleep | Recharge | 8 | Body |
| Body | Balance | 6 | Body |
| Food | Fuel | 15 | Daily habits |
| Smoke-free | Clean Air | 13 | Daily habits |
| Alcohol | Clear Mind | 6 | Daily habits |
| Mood | Calm | 6 | Mind and people |
| Family and friends | Moai | 8 | Mind and people |
| Purpose | Ikigai | 3 | Mind and people |
| Health numbers | Vital Signs | 10 | Health numbers |
| **Total** | | **100** | |

### 6.3 Levels
Each pillar shows one of three words: **Getting started**, **Good**, **Great**. Proposed thresholds (share of the pillar's points): under 45%, 45-79%, 80% and above. Areas not added show "—". A current smoker, or a vape-only user before their quit date, sees "Quit plan" on Smoke-free instead of a level. With a quit date of "Today", Smoke-free shows a "Day 1" message and no points that day; points start from the first full smoke-free day (decision 54). No group-level badges.

### 6.4 Extras
Hydration, Skin care, Nature time, Sauna and spa, Mindful minutes, Hobbies and Adventures earn badges and ticks only. They never add points to the score and never lower it.

### 6.5 Rhythm
| Cadence | What |
|---|---|
| Daily (~20 s) | Mood, drinks (drinkers only), food groups or snap/say; sleep confirm and smoke-free card only when needed |
| Weekly review (~1 min) | "Your week" summary, social days, strength days, sitting and TV time (everyone, self-reported), catch-up for missed days, cigarettes for smokers not in quit mode, one focus for next week |
| Monthly (inside the review) | WHO-5 wellbeing, weight without a smart scale |
| Quarterly (inside the review) | Purpose questions, loneliness and network questions (subject to licensing, see section 12) |
| Yearly | Blood pressure and lab reminders, smoking and alcohol status re-check |

## 7. Version 1 features

Priority: **P0** = launch blocker, **P1** = should ship in v1, can slip a few weeks.

### F1. Onboarding (P0)
About 9 screens: (1) welcome and your why, (2) main focus, (3) health-data consent and Health / Health Connect permission, (4) confirm profile (pre-filled from Health; hide-weight option), (5) tobacco, (6) alcohol (+ our own three questions for people who drink, decision 97), (7) quick baseline (vegetables, people you could call, strength, know your blood pressure), (8) first check-in and first score with one action, (9) check-in time, weekly review day, notifications and sign in.

Acceptance criteria:
- A median user reaches their first score in under 2 minutes.
- Every question can be skipped except consent; skipped items become "Areas to add", never zeros.
- Sign-in comes after the first score; data stays on the device until then.
- Separate, plain-language consent for health data (GDPR Art. 9 and Japan's APPI). No consent bundled into terms.
- Consent is given only by ticking the box **and** tapping the primary (agree and connect) button on screen 3. A ticked box followed by "Not now" is not consent.
- Without health-data consent, the tobacco, alcohol and quick-baseline screens are not shown; they are asked once the user gives consent later.
- The three alcohol questions are asked only after "Yes" to "Do you drink alcohol?". Each can be skipped, and a skipped one is saved as not answered, never as 0. The answers never change the score, and the screen says so. They can only hold back the idea "An alcohol-free day" and show the safety note in more places (decision 97; [words and rules](../compliance/alcohol-questions-2026-12-27.md)).
- Team builds only: preview and production builds refuse the three alcohol questions until the physician, the mental-health advisor and counsel have signed (decision 97).
- Declining the health-data consent in onboarding clears any health answers given so far, because there is no history yet (decision 51). Turning it off later in Me keeps them on the phone, unused (F15).
- "I already have an account" on screen 1 goes straight to sign-in.
- The app language is chosen in the app, from screen 1. The in-app choice always wins over the phone's language (iOS offers no Azerbaijani system language); with no choice made, the app uses the phone's language if it is English, Azerbaijani or Japanese, otherwise English (team decision).
- Without health-data consent, screen 8 asks no mood (or drinks) question and shows "Add your data to see your score" instead of a score (team decision).
- Mood and drinks answered on screen 8 are day 1's check-in answers; they are not asked again that day (team decision).
- The "Why we ask" texts on screens 5 and 6 use Dr. Fatima's wording (decision 35); AZ and JA by Seima, re-checked by Dr. Fatima.

Details and team decisions: [onboarding](../design/onboarding.md).

### F2. Home screen (P0)
As specified in the research report's "Home screen design" section. First screen: header, score card, weekly review card (review day), Today checklist with "Start check-in" and "Snap or say a meal", this week's focus. Below: areas with levels, health numbers row, Areas to add, family, Extras.

Acceptance criteria:
- At default text size, the score, Today and "Start check-in" are visible without scrolling on a 390 x 844 pt phone and a 360 x 800 dp Android phone. This week's focus card starts on the first screen with at least its title visible; the rest of the card may continue below the fold (team decision, reading of decision 22, see [Home](../design/home-and-pillars.md#team-decisions)).
- At 200% text size, "Start check-in" is still on the first screen.
- At default text, "Start check-in" and "Snap or say a meal" sit side by side, half width each; they stack at 150% and up (decision 34).
- No red colour is used for scores or trends; every colour has a word next to it.

### F3. Daily check-in (P0)
Mood (5 labelled faces), drinks (drinkers only: none / 1 / 2 / 3+, with local standard-drink pictures), food groups (positive groups, "none of these", then one yes/no for limit foods), optional sleep confirm and smoke-free cards.

Acceptance criteria:
- Completable in under 30 seconds with three answers.
- Every card needs an explicit answer or skip; an untapped chip is never read as "no".
- Answers update the score the same day.
- Food is recorded only as yes/no per food group, in the check-in and in AI logs. No portion sizes or amounts for food in v1; they are in "Coming soon" (team decision). Drinks keep their size, because the Alcohol area needs grams.
- A food day counts only when both food questions are answered; a single answer is saved but not scored, and an unanswered question is never read as "No". *(Hirao, 31 Dec 2026; replaces "counts for its half". Scoring always worked this way.)*
- In the morning (04:00-11:59) each day card (Food, Alcohol, Smoke-free) asks about yesterday if yesterday's answer for that card is missing; the rule is applied card by card (team decision; [daily check-in 4.3](../design/daily-check-in.md#43-which-day-each-card-records)).
- A drink found in a photo or voice log fills that day's Alcohol answer only after the user confirms the log (team decision).
- 7-day windows are today plus the 6 days before, in local time (team decision).

### F4. AI photo and voice logging (P0)
Users can snap a meal or say what they ate, drank or did. AI turns it into food groups, drinks, activities or social moments; the user confirms in one tap. *(31 Dec 2026: activities and social moments can't be stored before step 3c, so until then the app asks only for food and drinks, and says when it leaves the rest out.)*

Acceptance criteria:
- Food-group **micro-F1 of at least 0.85 for each cuisine** (Azerbaijani, Japanese and common international dishes) on the test set, measured before launch (decision 29). The bar is judged on the point estimate; the 95% interval is reported alongside, with recall per group and exact-set match (team decision). Method: [AI labelling guide](../ai/labelling-guide.md) and `tools/ai-eval`. Vendor accounts for the test are approved (decision 32).
- Typical response under 5 seconds on a mobile connection.
- Photos and audio are deleted after extraction; only the confirmed result is stored.
- Voice processing extracts content only and never infers mood or emotion from tone.
- Labelled as AI-powered in the interface (EU AI Act Art. 50).
- Free users: 3 AI logs a day; paid: up to 30 a day (fair-use cap below). The limit is mentioned only when reached. **Every AI read that returns a result counts, even if the user then discards it** (closes, removes everything or retakes). A read that fails because of an error (vendor error, time-out, lost connection, unreadable photo or voice, nothing found) does not count, and neither do lab report photos (F7). Team decision, 29 Nov 2026; it replaces team decision 5 of 28 Nov ("rejected logs don't count"). Details: [snap-confirm 6](../design/snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day).
- Free limit edges (team decisions): a read counts on the local day it started (a read across midnight counts for the earlier day); the server also refuses a Free user's 7th counted read in any 24 hours, so changing time zones can't add reads.
- Paid plans (Plus, the free month, family members): a fair-use cap of 30 AI reads a day, counted the same way, with a kind message when reached; reviewed after launch (decision 36). Also a ceiling of 60 counted reads in any 24 hours, so changing time zones can't add reads; counted Free reads made earlier the same day count toward the 30 after upgrading (one counter, no reset; decision 37). The paywall says "Up to 30 AI logs a day", never "Unlimited" (decision 39); every user-facing string says "AI logs", never "AI reads" (decision 40, glossary G49).
- AI read counts (`ai_log_attempts`: date, kind, plan, result; no content) are kept 35 days, then deleted (team decision; in the privacy policy).

### F5. Weekly review and focus (P0)
Opens with "Your week" (score change, one insight), then 2-4 questions, monthly or quarterly items when due, and ends with choosing one goal for next week. The weekly focus is suggested from the weakest measured pillar; the user can change it.

Acceptance criteria:
- Under 1 minute in a normal week, under 4 minutes in a quarterly week.
- A skipped review's questions move into the next daily check-ins, one at a time.
- Home's review card stays on review day until "Save my week" ("Finish your weekly review" once started); a focus saved in the review starts the next day (team decisions, [weekly review](../design/weekly-review.md#team-decisions)).
- Focus days are counted once per local day, automatically for actions the phone can measure and by one "Done today" tap otherwise; focus progress never changes the score (team decision).
- Personal insights (Plus) come from a short v1 list of templates about the user's own days, positive direction only, never causal, never about mood, weight, health numbers or tobacco (team decision; [weekly review 4.2](../design/weekly-review.md#42-one-thing-we-noticed-plus)).

### F6. Health data import (P0)
Read from Apple Health and Health Connect: steps, workouts, sleep, weight, blood pressure. Reading mindful minutes, State of Mind and VO2 max is in Coming soon (decision 71).

Acceptance criteria:
- 30 days of history imported at onboarding where permitted.
- Clear handling of "permission denied", "no data", "Health Connect not installed" and "not supported on this phone" (decision 28) states.
- Raw samples stay on the device. From the health app, and only with a valid health agreement, the account gets only:
  - what the app works out from them: the daily score, the result for each area and the days that count for the weekly focus;
  - the sleep times the person confirms in the check-in, and the profile details the person accepts;
  - the latest weight with its date (for a short time also the one before it). When a weight is replaced or deleted, its number goes and its date stays;
  - for blood pressure the times, the person's answer, the source and technical details, never the numbers;
  - for a weight or blood pressure reading deleted in the app, a mark with its date or time, so that it isn't copied again.

### F7. Health numbers and lab report import (P0)
Manual or voice entry of blood pressure, blood sugar and cholesterol; photo import of lab reports. Importing a lab report as a PDF file is in Coming soon (decision 71).

Acceptance criteria:
- A value counts in the score only if it was measured in the last 12 months **and** the user answers "Yes" to "Is this in the target range your doctor gave you?". It then gives full points. With "No" or "Not sure" it stays saved but is left out of the score, never counted as 0 (decision 96; team builds only until the physician signs; [scoring spec 6.5](../scoring/scoring-spec.md#65-health-numbers-10)). The app never computes or labels a range.
- Lab import extracts values, units and date; the user confirms every value. **The photo is used only to read the values, then discarded: never stored or synced** (decision 67). Only the values the user confirms are kept (Dr. Fatima's ruling, PR #207). Keeping the photo, encrypted, on the phone is in Coming soon.
- No interpretation text ("high", "abnormal") anywhere.
- A lab report photo never counts toward the 3 free AI logs a day (team decision, [paywall 1](../design/paywall.md#1-what-is-paid-and-what-is-free)).

### F8. Pillar detail and "How your score works" (P0)
Each pillar shows the next step first, then level, points, data source and "Why this matters · sources". The in-app "How your score works" screen (Me) lists every weight and its citations, and states "A habits score, not a medical test". The public web version of the method page is in Coming soon (decision 47).

### F9. Quit-smoking mode (P1)
Quit date, daily "smoke-free today?", progress (days, money saved), a craving help button with a 2-minute breathing exercise, kind handling of slips. Optional cut-down counter for smokers not ready to quit.

This build ships the date flow, Day 1, the daily tap and kind slips ([quit-plan spec](../design/quit-plan.md)). Money saved, craving help, a recovery timeline and the cut-down counter come in later specs within F9 (quit-plan 14).

Acceptance criteria (decisions 59, 61 and 62):
- The quit plan is open to vapers as well as smokers (anyone who uses tobacco or nicotine), with the same date flow: set a date ("Today", "Tomorrow" or a chosen date), "Day 1" on the quit date (decision 54), then the daily tap ("Smoke-free today?" for smokers, "Vape-free today?" for vapers).
- A vape-only user's Smoke-free points follow Dr. Fatima's ruling ([vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md), [scoring spec 6.3](../scoring/scoring-spec.md#63-smoke-free-13)): 3 of 13 up to and including the quit date (never lowered by starting a plan), 6 from the next check-in day, then the smoker ladder; 3 or more slip days in the last 7 return them to 3, not 0. Hirao builds it in `core-scoring`.
- **Vaper quit-plan text ships only together with that `core-scoring` change** (Dr. Fatima's condition, note to decision 59). A build without it shows no vaper quit-plan lines.
- Vaper text never says "smoke-free days", never compares vaping with smoking and makes no health claim (ruling section 4).
- The plan ends by itself at the first anniversary of the quit date, with no message: on the first check-in day (from 04:00) a full year after the quit date, using the same date maths as years since quitting. It finishes as "Yes, keep my quit date" does, unless slips were reported on 3 or more of the last 7 days on the anniversary; then it ends as "No, not right now" (back to smoker 0 or vaper 3), still with no message (decision 61; [vape quit-plan ruling, section 7](../compliance/vape-quit-plan-ruling-2026-12-02.md)).
- The plan never asks the user to tell a buddy; there is no buddy prompt now or later (decision 62). Smoking and vaping are never shared with buddies or family.
- Build order: the quit-plan screen comes after app lock and Export my data (decision 60).

### F10. Buddy (P1)
Invite 1-5 family members or friends; each person chooses what to share (score, check-ins, focus progress; steps in Part 2); preset cheers only, no free-text chat. Part 2, still Version 1, adds steps (once daily steps reach the server) and the cheer notification, off by default ([Family stories](stories/family.md#what-ships-when)).

Acceptance criteria:
- Nothing is shared by default; sharing is per item and per buddy.
- A shared score shows the number only: no trend, levels, area count or "See why" (team decision; [score display rules H15](../design/score-display-rules.md)).
- At most two buddy updates on Home.

### F11. Extras badges (P1)
Badges and ticks for the Extras, logged in the check-in or weekly review; hidden on Home when the user has none.

### F12. Progress tab (P1)
Score history, "why my score moved" and past weekly reviews.

### F13. "Need help?" and safety (P0)
Always visible in Mood and Me. Crisis lines from a verified list per launch country, with the local emergency number as fallback. A paid mental-health advisor verifies the lines (budget approved, decision 38); until a line is verified, production builds show only the emergency number, "Talk to someone you trust" and the helpline directory ([need help](../design/need-help.md) rule 6 and 5.1). Crisis content appears only on explicit self-harm language, never because of a questionnaire score. PAR-Q+-style safety questions before any future fitness test.

Self-harm check lists and release gate (added 17 Dec 2026, RF-78; no change to what the app says):
- The on-phone check (`packages/core-self-harm-check`, #209; the app uses it since #219, RF-01) has four phrase lists: English, Azerbaijani, Japanese and **Russian**. Russian is only recognised in the check, never shown; the app's languages stay EN, AZ and JA (decision 66).
- **Release gate:** preview and production builds fail while any of the four lists is still a draft. Each list needs a native reviewer and the mental-health advisor's sign-off; the labelled test set and thresholds in [need help 4.4](../design/need-help.md#44-what-is-stored) apply to all four (decision 66; RF-01, verified 6 Dec; RF-85).
- **Open:** no list is signed yet, so release builds stay blocked. Owners: the mental-health advisor (to be signed by 18 Dec, decisions 38 and 86), a native Russian reviewer (decision 66; not yet named, Kataoka takes it to the founder), Malik (reruns the gate).

### F14. Subscriptions (P0)
Individual $5/month or $39/year; family (up to 5 people, including the payer) $8/month or $59/year. Regional pricing allowed. Everything is free except AI logging above 3 a day and paid insights. Paid AI logging has a fair-use cap of 30 reads a day (decision 36) and 60 in any 24 hours (decision 37); the paywall says "Up to 30 AI logs a day", not "Unlimited" (decisions 39 and 40).

**Free month (decision 26):** the App Store / Google Play 1-month free trial (introductory offer) on every plan, individual and family. The user starts it from the paywall and confirms in the store's sheet; the store decides eligibility and renews into the chosen plan unless the user cancels. There is no app-granted free month and no extra free-month offer after sign-in.

**Family plan (decision 27):** the payer manages the plan; Apple Family Sharing is off; a member who leaves or is removed keeps all their data and returns to Free.

Acceptance criteria:
- No score input is ever behind the paywall.
- Google Play grace period and account hold turned on.
- Family plan members join by invite and keep their own data private by default; the payer sees billing and names only.
- The free month is offered only where the paywall opens (see [paywall 3](../design/paywall.md#3-when-the-paywall-appears)); never as a pop-up after sign-in.
- We remind trial users 3 days before the first charge, in addition to the store's own notices.
- Details: [paywall spec](../design/paywall.md).
- RevenueCat (store purchases) is built only once the Apple and Google developer accounts exist; until then it is not started (decision 60).

### F15. Privacy and account (P0)
Neutral notification text by default (no "drinks" or "cigarettes" on the lock screen), optional app lock, in-app data export and account deletion, **"Delete my health information"** (decision 51), no third-party analytics or ad SDKs receiving health data.

Acceptance criteria (health information off and deletion, decision 51):
- Turning health information off in Me does not delete anything. The health answers stay on the phone, unused: not scored, not synced and not sent anywhere. Score, area levels, weekly review, health numbers, Apple Health / Health Connect reading and the score buddies see all stop, and AI reading turns off too (consent ruling 3).
- Me → Privacy and data has **"Delete my health information"**, with two steps like account deletion. It deletes health logs, check-in answers, health numbers and score history on the phone, and keeps the account, the settings and the consent records (proof of consent and withdrawal).
- ~~Until that action is built, the health-off dialog uses Dr. Fatima's fuller wording and ends "You can turn this back on in Me. To delete everything, use Delete account."~~ **Built (17 Dec 2026 check, RF-78):** "Delete my health information" is wired to the real functions (#119; `app/delete-health.tsx`; [gap check](v1-gap-check-2026-12-04.md) F15), and the health-off dialog now uses the `bodyWithDelete` text that points to it in Me ([version scheme and lawyer pack 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-meprivacyhealthoffbody) for the earlier wording).
- Before any hosted backend, the dialog also says what happens to server copies (after counsel answers EU Q28).
- Copy by Halimat, AZ and JA by Seima, checked by Dr. Fatima; technical plan by Hirao in the F15 plan.
- After "Delete my health information", past Apple Health / Health Connect days are never re-imported. If health information is on, new days still come in and the score builds again from them (decision 53; Dr. Fatima agrees).
- On the day of the deletion, that whole day's steps are dropped, because Apple Health and Health Connect give steps as one daily total; steps come back from the next day. The step 1 line about new data ("from now on") says so (decision 58).

Acceptance criteria (export and account-delete retry, decisions 56-57):
- "Export my data" must work before public launch; it is not part of the test-build gate (decision 56).
- The account-delete server retry (store record, Apple token, sign-in record) is built and tested on local Supabase but stays off in test builds until a hosted project exists (decision 57).

Acceptance criteria (app lock, decision 52):
- When app lock is on, the app locks on every cold start and again after 60 seconds in the background. Coming back within 60 seconds does not ask again.

Acceptance criteria (turning the score back on, decision 55):
- "Your score is off · Turn it on" (Home, area detail, How your score works) opens the health consent screen. Nothing switches on unless the user agrees there; "Continue without agreeing" or Back leaves everything off.

External builds (beyond the internal beta) stay blocked until F15 ships both deletion rows: "Delete my health information" and "Delete account". Public launch also needs "Export my data" (decision 56).

Build order in the app (decision 60): app lock first, then the Export my data button, then the quit-plan screen (F9) and the account-delete receipt wiring.

### F16. Notifications (P0)
Only the reminders the user sets: the daily check-in reminder at the user's time and the weekly review reminder on their review day, scheduled on the phone with neutral text ([notifications stories](stories/notifications.md) NT1-NT7). The app's own proactive nudge (at most one a day, chosen by expected impact and suppressed when the action is already done) is in Coming soon (decision 71).

Acceptance criteria (**draft, Kataoka 17 Dec; Halimat and Hirao to confirm**; from [notifications stories](stories/notifications.md) 0.3, the [notifications design](../design/notifications.md) and the merged work: #186 `packages/platform-notifications`, #194 reminder copy and Me → Notifications spec, #196 and #203 reminders wired in the app):
- Local only: every reminder is scheduled on the phone; no push server, no push token (needs no developer account, decision 64).
- Daily check-in reminder at the time set on onboarding screen 9; skipped when that day's check-in is already done (day starts 04:00); tapping it opens the check-in (NT1).
- Weekly review reminder on the chosen review day, at 18:00 or the user's time, 08:00-21:29 only (21:29 fires, 21:30 doesn't); not sent when the review day is onboarding day 1 or 2, or while the score is off; not sent if that week's review is already saved; tapping it opens the review (NT2).
- Quiet hours 21:30-08:00, fixed; only a check-in time the user set inside them still fires (NT3).
- Text comes only from neutral `core-i18n` keys in the app's language; no badge count; nothing about health, the score or habits on the lock screen. "Show details in notifications" stays (decision 65) and changes nothing the user sees in Version 1. Android channel "Reminders" (NT4).
- Sign-out, account deletion and a wipe cancel every scheduled reminder; "Delete my health information" does not (NT5).
- Permission is asked once, on onboarding screen 9 after the first score, never at app launch; on "no" the app works fully and will offer "Turn on reminders?" once after the first week (card not built yet; MF-05) (NT6).
- Changing a time or day cancels the old reminder, so there are never two (NT1, NT2). Turning a reminder off keeps its time; turning it on again uses that time.
- **Open:** Me → Notifications (NT7) and NT6's "Turn on reminders?" card are not built yet, so a time can't be changed after onboarding and Malik's NH-03/NH-04 and MT-NOT-10 can't run ([gap check](v1-gap-check-2026-12-04.md) F16; status, 16 Dec F7 rerun). Owner: Sulaman, from Halimat's NT7 spec; Malik tests.

## 8. Coming soon (not in Version 1)
Calendar integration; quarterly fitness tests (chair stand, walk test, fitness estimate); full circles and team challenges; AI coach chat; corporate wellness; strength routines, meal planning and recipes; prayer as a Mood practice; Ramadan / fasting mode; right-to-left languages; Huawei support for phones without Health Connect (decision 28); portion sizes for food (team decision, 29 Nov 2026); the public method page on the web (decision 47: the in-app "How your score works" screen covers V1, and Hirao builds the page in `apps/web` after the P0s); keeping a lab report photo, encrypted, on the phone (decision 67: in V1 the photo is discarded after the values are read); importing lab reports as PDF files (decision 71: photo import stays in V1); the app's own proactive nudge, at most one a day (decision 71: user-set reminders stay in V1); reading mindful minutes, State of Mind and VO2 max from Apple Health and Health Connect (decision 71: steps, sleep, workouts and weight stay in V1); asking about and scoring oral nicotine (nicotine pouches, snus, chewing tobacco) (decision 76: V1 does not ask about it or score it, and the Smoke-free text says only "Vapes count here too."; RF-83).

## 9. Key user flows
1. **First run:** install → onboarding (F1) → first score → choose check-in time → sign in.
2. **Daily:** notification or open app → Home → Start check-in (or snap/say) → done → Today ticks update.
3. **Weekly:** review-day reminder → weekly review → choose next week's goal → focus card updates.
4. **Add an area:** Areas to add → for example "Add a blood pressure reading" → number pad, voice or lab photo → confirm → area appears with a level.
5. **Quit smoking or vaping:** Smoke-free → Quit plan → set date → daily smoke-free tap (vapers use the same flow, decision 59).
6. **Family:** Family tab → invite → buddy accepts → choose what to share → cheers.
7. **Upgrade:** fourth AI log of the day → limit sheet → "See Plus", or Me → Plan and family, or Family tab → paywall → individual or family plan → store sheet (with the 1-month free trial if eligible).

## 10. Data sources in Version 1

| Pillar | Automatic | Quick input |
|---|---|---|
| Activity | Steps, workouts | Activity chips or voice for missed activity; weekly sitting and TV time (everyone) |
| Fitness and strength | Workouts where available (VO2 max is Coming soon, decision 71) | Weekly strength days |
| Sleep | Wearable or phone sleep schedule | Pre-filled morning confirm |
| Body | Weight from smart scale | Monthly weight; waist (later quarterly) |
| Food | Nutrition from other apps where present | Food-group taps, photo or voice |
| Smoke-free | — | Onboarding; weekly or quit mode |
| Alcohol | iOS alcohol entries | Daily tap or voice |
| Mood | — (State of Mind and mindful minutes are Coming soon, decision 71) | Daily mood tap; monthly WHO-5 |
| Family and friends | Buddy activity | Weekly social days; quarterly questions |
| Purpose | — | Quarterly questions |
| Health numbers | Blood pressure from connected cuffs | Number pad, voice, lab photo |

"Automatic" means a phone or watch measures it and Apple Health or Health Connect shares it. Sitting and TV time are not measured by any device in Version 1: everyone answers them in the weekly review. Watch stand hours are not used (see the team decision in [scoring spec 6.1](../scoring/scoring-spec.md#61-activity-15)).

## 11. Non-functional requirements
- **Performance:** Home opens in under 2 seconds on a mid-range Android phone; score recalculates locally.
- **Offline:** check-ins and taps work offline and sync later.
- **Accessibility:** 17-18 pt body text, 48 pt tap targets, support for 200% text, screen-reader labels, reduced motion, no colour-only meaning.
- **Localisation:** all strings translatable; local food groups and drink pictures per language; dates, units (kg/lb, mmol/mg/dL) by region. The in-app language choice comes before the phone's language (F1). Every AZ and JA string is checked by a paid native reviewer before it ships (decision 33).
- **Security:** encrypted local database excluded from cloud backups; EU-region backend; encrypted transport; least-privilege access.
- **Reliability:** background sync is best-effort; the app never depends on background reads to show today's state.

## 12. Compliance and safety requirements

Full detail, per market, is in the [compliance doc](../compliance/compliance.md). Summary:
- **Wellness only:** wording such as "habits linked to a longer, healthier life"; never "predicts your lifespan", "+X years", "abnormal" or disease names attached to the user's data.
- **No app-computed medical ranges;** lab reports are import and confirm only.
- **WHO-5** (the monthly wellbeing questions) stays off for now (decision 97). If it is turned on, it is shown as a continuous trend with no cut-offs or alarms.
- **Consent:** separate consents for health data, AI features and buddy sharing; prayer and religion data not collected in v1. Withdrawing the health-data consent stops all use of health data and offers deletion through "Delete my health information" (decision 51, F15); deleted past Health days are never re-imported (decision 53). Turning the score back on always goes through the health consent screen (decision 55).
- **Privacy laws:** GDPR (EU users), Japan's APPI, Azerbaijan's personal-data law; local legal review before launch in each market.
- **App stores:** HealthKit and Health Connect data never used for advertising; no health data in iCloud; account deletion in-app; Google Play health declarations.
- **Questionnaire licensing:** AUDIT-C is replaced by our own three alcohol questions (decision 97); counsel confirms that they are free of licence problems before anyone outside the team sees them. WHO-5, UCLA-3 and LSNS-6 need commercial permission before they are used, or are replaced.
- **Advisors:** two paid clinical advisors (physician and mental-health clinician) review the scoring, the crisis flow and all health wording before launch.

## 13. Success metrics

**North star:** weekly acted users, the share of active users who complete their weekly focus action.

| Metric | Target at launch + 3 months |
|---|---|
| First score reached during onboarding | 80% of installs |
| Day 1 retention | 30% |
| Day 30 retention | 10% (category median about 3-4%) |
| Daily check-in completion | 50% of weekly active users on at least 4 days a week |
| Weekly review completion | 40% of weekly active users |
| AI log confirmation without edits | 80% |
| Trial to paid | 25-35% |
| Buddy invites | 15% of activated users invite at least one person |

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Users drop off from logging | Automatic data first; 20-second check-in; AI photo and voice; partial data still counts |
| AI misreads local dishes | Pre-launch accuracy test; one-tap correction; tap fallback |
| App treated as a medical device | Wellness wording; no app-computed ranges; import-only labs; clinical advisor review |
| Mental-health incident | Always-visible "Need help?"; verified crisis lines; crisis flow reviewed by a clinician |
| Score feels arbitrary in week 1 | "Building your baseline"; show what is measured and what is not |
| Low willingness to pay | Free month; low price; family plan; free score forever |
| Platform data gaps (Android) | Focus on step-recording devices; clear "no data" states; quick manual inputs |
| Scope too large for the team | Clear P0/P1 split; Coming soon list; weekly scope review |

## 15. Open questions

Questions 1-5 now have proposed answers in the [scoring spec](../scoring/scoring-spec.md): the score is scaled over measured areas and shown from 6 of 11 areas; levels at 0.45 and 0.80; cross-cuisine food groups with a salt rule; a 10 g standard drink with country limits; age-adjusted BMI bands and vaping at 3 of 13. They still need founder and advisor sign-off.

1. **Missing data in the score.** Recommended: show earned points scaled to 100 over the areas measured, with "X of 11 areas measured" beside it, and hide the number until at least 6 areas are measured. Alternative: absolute points with onboarding estimates for missing areas. Must be fixed in the scoring spec.
2. **Level thresholds:** confirm 45% and 80%.
3. **Food scoring across cuisines:** define food groups that work for Azerbaijani, Japanese and international diets, including a salt check for Japan.
4. **Alcohol scoring:** reconcile the two tables in the research report, use a 10 g standard drink, and set limits per country (including the lower threshold for women). Country limits decided (decision 31): the stricter defaults apply in every market, Japan included; the values still go to the clinical advisors.
5. **BMI bands for older adults** and the vaping score (Life's Essential 8 gives 25/100, not 0).
6. ~~**AI vendor.**~~ Decided (decision 46, 30 Nov 2026): Google Cloud Vertex AI in an EU region, no data retention, within the decision 32 budget; the adapter in the code today is for Google's own model, Gemini, on Vertex (corrected 23 Dec 2026; Hirao). The Claude-on-Vertex adapter that decision 46 plans isn't written; it follows once the account exists. **Still open:** the choice of model, the Vertex account (founder item 9, due 18 Dec) and the F4 accuracy test (decision 29), which has not run; owner Gunduz once the account exists.
7. ~~**Family plan mechanics.**~~ Decided (decision 27): the payer manages the plan, up to 5 people including the payer, Apple Family Sharing off, a member who leaves keeps their data and returns to Free.
8. **Japanese market legal check** (APPI, medical-device rules) and **Azerbaijan data-localisation rules.** Azerbaijan: lawyer hired by 12 Dec 2026; their advice decides hosting (decision 30). Japan: still open.

## 16. Next steps
1. ~~Founder review of this PRD.~~ Done: approved (decision 73).
2. ~~Write the scoring spec, resolving open questions 1-5.~~ Done: [scoring spec](../scoring/scoring-spec.md), approved (decision 73); clinical values provisional until the advisors sign.
3. Run the phone check (10-20 devices in Azerbaijan and Japan) and the AI accuracy test.
4. Wireframes for all Version 1 screens and a 5-person test per language.
5. Visual design, then build.
