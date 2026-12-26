# What the launch needs

| | |
|---|---|
| Author | Kataoka, 23 December 2026 |
| For | The founder, and Hirao, who estimates what is missing |
| Based on | `main` at 369f988: the code, the [PRD](../product/prd.md), the [decisions log](../product/decisions-log.md) and [Hirao's estimates](launch-estimates-2026-12-23.md) |
| Status | Proposal. Nothing leaves Version 1 until the founder says yes |

This page settles **what** the launch needs. The dates are in the [launch date proposal](launch-date-proposal-2026-12-23.md).

## 1. The short answer

- **The founder has 3 decisions to make** (section 2). My recommendation is yes to all three.
- **Some of this can't wait for launch.** The beta has real people and real health data, so it needs safety, privacy and legal work first (section 5). Several parts only the founder can start.
- **One safety gap is fixed, and a smaller one is open:** the app could suggest "An alcohol-free day" to someone who drinks every day, and for some of them stopping suddenly can be dangerous. Sulaman fixed it (RF-146, #511). The fix also stops alcohol ideas for people who said they rarely or never drink. Drinks logged in "Snap or say" can still be missed (RF-147, before the beta).
- **I found 4 more gaps that were not in Hirao's first list, and Dr. Fatima found one** (section 4). The biggest is health numbers: people can't enter last month's blood test or fix a mistake.
- **One item in Hirao's list is bigger than it looks:** nobody can choose the app's language. Our design says an iPhone can't be set to Azerbaijani; Hirao couldn't confirm that. We need the choice either way.
- **All of this is now in Hirao's totals:** about 131.5 working days (worst case 211), if the founder says yes to everything here.

## 2. Decisions for the founder

| | Question | I recommend | What we lose | Changes |
|---|---|---|---|---|
| **A** | **Can these come in updates after launch?** (1) Family, its second part and the family plan: this is item 25 on the founder list. (2) Badges for Extras. (3) The Progress charts, and opening a past review. (4) Pounds, feet and inches. (5) Pictures of drink sizes | **Yes.** None of them is needed to get a score, act on it or stay safe | Nobody can invite family, and there is no $8 plan. Extras can be ticked but earn no badge. Progress is a plain list. People enter kilograms and centimetres. Drink sizes are described in words | Decisions 10, 17, 19, 24 and 31; PRD F3, F10 to F12, F14 and section 11 |
| **B** | **Can reading a lab report from a photo come after launch?** | **Yes.** People can type the same numbers. The photo needs a new screen, the AI account (item 9) and its own accuracy check | Typing takes longer. When the photo comes back, everyone must agree to the AI text again. If the timing allows, we bring back activities in the same change, so people are asked only once | Decisions 21, 67 and 71, where you kept the photo in Version 1; PRD F7 (P0) |
| **C** | **Can we launch without the two licensed questionnaires?** (1) Our own three drinking questions replace AUDIT-C. (2) The monthly wellbeing questions (WHO-5) stay switched off until we have the licence | **Yes.** The score works without both, and no built safety step is lost without WHO-5. Our list shows neither licence request as sent | Mood uses the daily answers only | Version 1 scope; PRD F1 and F5. PRD section 12 already allows replacing a questionnaire |

**Dr. Fatima agrees with all three, on these conditions:**
- **A:** before the beta, the fields show kg and cm clearly and ask again about unlikely values. The physician checks the words for drink sizes.
- **B:** the app, the AI consent text, the store pages and the paywall must not promise the photo. The app texts change before the beta.
- **C:** before the beta, the physician signs the alcohol safety note and when it shows. Before our own questions go into the app, the physician also signs the heavy-day limits, and the mental-health advisor checks the questions' tone and Mood without WHO-5. Counsel confirms the licence point.
  - **26 December, Dr. Fatima's ruling. It applies only if the founder says yes to question 2 in the [feature plan](feature-plan-2026-12-26.md#5-what-only-you-can-decide), which is still open:** "After the founder's yes, the questions may merge for team builds. Preview and production builds refuse until the physician signs the limits and note, the mental-health advisor the tone, and counsel the licence point." The rest of the ruling is in the [feature plan, step 2](feature-plan-2026-12-26.md#step-2-health-data-and-health-numbers).

**If the answer is no,** that work goes back into the plan, and the date moves with it. Please still send the two licence emails (item 5), because we want WHO-5 later.

## 3. Hirao's first list, item by item

| Work | What I found | Launch? | Smallest part we need, and why |
|---|---|---|---|
| Me: language | Not built. The app only follows the phone | **Needed, and before the beta** | Choose EN, AZ or JA on the first screen and in Me. PRD F1 (P0) |
| Me: notification settings | Reminders work. The settings screen is designed, not built | **Needed** | The designed screen: both reminders, their times and the review day. PRD F16 (P0). Today nobody can change a time after the first setup |
| Me: profile | Not built | **Needed. "Hide weight" and "do you drink" before the beta** | See and change birth year, sex, height, wheelchair use, smoking and vaping, whether you drink and the alcohol answers, and "hide weight". Weight and waist: delete a wrong value. Wrong answers give a wrong score, and people have a right to correct their data. Older check-ins, meals and weekly answers can be corrected by email at first, but only if they are on our server. "Do you drink" is stored only on the phone, so people must be able to change it in the app. List by Dr. Fatima; counsel confirms it per market |
| Me: main focus, "your why", typical day | Not built | Update | The weekly review already lets people change their focus |
| Me: name | Not built | With Family | Only Family shows it |
| Me: units | Blood sugar and cholesterol units work. Weight and height are metric only | Update, **founder decision A** | The PRD asks for pounds |
| Me: help and contact | Not built. The support address shows only when deleting an account fails | **Needed. "Email us" and the privacy policy before the beta** | Email us, privacy policy, terms and app version. Needs items 10 and a, and counsel's texts |
| Lab report photo (F7) | The reading rules are ready. No screen | Update, **founder decision B** | Typing covers it |
| Sign in with Apple and Google | Not built, but both buttons show and answer "unavailable" | Update. **My decision:** no PRD line or founder decision names them | Hide both buttons before the beta and keep email. The email code must then arrive reliably (RF-107). **Add a "Not now" button to "Save your score" (my decision).** Today a tap on Apple or Google also finishes setup without an account, by accident. Without them, someone who doesn't want an account couldn't get in. Halimat designs it, and Dr. Fatima checks the words |
| Alcohol questions (AUDIT-C) | Not built. Setup asks only if the person drinks. The app no longer suggests "An alcohol-free day" to someone who drinks every day (RF-146, #511), except when logged drinks are missed (RF-147) | **Needed in our own words, founder decision C. The safety fix (RF-146) is done; RF-147 before the beta** | Three questions, and the safety note for people who drink on 6 or 7 days a week or had a heavy day. The safety fix doesn't wait for the questions: the app suggests "An alcohol-free day" only after 7 days of drinks answers, with drinks on fewer than 6 of them. People who said they rarely or never drink get no alcohol ideas |
| Extras (F11) | The tick row in the check-in is built. No badges | Update, **founder decision A** | No launch work. The tick row stays |
| Later parts of the quit plan (F9) | The quit plan is built | Update. **Already settled:** PRD F9 puts them in later specs | No launch work |
| Family, Part 2 | Not built | Update, with Family, **founder decision A** | If Family stays in the launch, I still recommend Part 2 later |
| Tests without days | Listed, no days | **All needed.** Safety and store rules | See section 7. Dr. Fatima and Malik decide what "passed" means, not me |

## 4. Launch work that wasn't in Hirao's first list

| Work | What I found | Launch? | Smallest part we need |
|---|---|---|---|
| **Health numbers, part 2** | You can add a number for today or yesterday only. You can't enter last month's blood test, fix a mistake or delete one number. Only the screens and a calendar are missing; storing, changing and deleting already work underneath | **Needed** (F7, P0) | Any date up to 5 years back; see all readings; change and delete; "leave blood sugar out of my score". Dr. Fatima has already ruled that the last one is in Version 1 |
| **Activities and time with people in "Snap or say"** | The app shows them and asks the person to confirm, then **doesn't save them** | **Needed** (F4, P0) | Save what people confirm. **Before the beta,** hide those items everywhere, so nobody thinks they were saved |
| **Links to our sources** | The sources are named, without links | **Needed** (F8, P0) | A checked link for every source we name. Dr. Fatima checks them |
| **Coming back on a new phone** | After sign-in, all setup questions are asked again, against our own design (T6). Records and profile do come back after the health consent, so nothing is lost | **Needed** | Ask only for the health consent, wait for the data, then open Home. One or two questions stay, because their answers aren't on the server |
| **The hosted server** | Setting it up, the sign-in email and the key switch weren't on this page | **Needed before the beta** | Gunduz: 1.5 days, 3 in the worst case. Waits for founder items 4 and 13 |
| **WHO-5** | Built and switched off, waiting for the licence | Update, **founder decision C** | No scoring change (Dr. Fatima). Leave the WHO-5 statements out of builds for people outside the team until we have the licence |
| **Pregnancy note** | [Compliance 6.2](../compliance/compliance.md#62-physical-safety) asks for a note in Body and Activity. The app has no such text | **Needed** | One plain line in both areas. Dr. Fatima writes it, the physician signs it |

The "Turn on reminders?" card on Home can wait for an update. That is my decision: it comes from our own stories, and the notification settings cover the need.

## 5. Health, safety and privacy needs before the beta

The list is Dr. Fatima's. It is guidance, not legal or medical advice. The last column shows where the founder is already asked on the [status page](status.md#founder-list-20-dec-2026), so nothing is asked twice.

| Need | Who | Founder item |
|---|---|---|
| "Email us" and the privacy policy inside the app, with a working address | Gunduz, founder, counsel | 10 (address). **New, 27:** name a backup person for the mailbox (decision 78) |
| The company named as responsible for the data | Founder | a |
| Privacy policy and consent texts cleared for each beta country | Founder, counsel | 4 (Azerbaijan), g (EU, UK, US). **New, 28:** Japan. Item 20 asks only for a quote |
| The hosting answer for Azerbaijan | Founder, counsel | 4 |
| Contracts with the hosting and AI companies: no training on our data, and the AI company keeps nothing | Founder, Hirao | **New, 26.** Item 9 covers only the AI account |
| A privacy risk assessment (DPIA), a record of what data we handle and why, and a written plan for a data breach. EU and UK representatives before the first tester there, if the company is based outside them. Counsel's answer on whether we need a data protection officer (DPO) | Founder, Dr. Fatima, counsel | 22. Only appointing a DPO, if we need one, can wait for launch |
| Crisis flow, self-harm lists and crisis lines signed | Mental-health advisor | 8; reviewers: 6 and 7 |
| The 10 scoring values signed ([advisor brief](../compliance/advisor-brief.md) D1) | Both advisors | 8 |
| The alcohol, medication, pregnancy and low-weight safety notes signed (advisor brief D4) | Physician | 8 |
| A written reply process for a tester who writes about self-harm or a medical emergency | Dr. Fatima, mental-health advisor | 8 |
| A way to correct one person's answers by email within one month, with an identity check, so that the change reaches their phone. If we can't do that by the beta, people must be able to change those answers in the app first. This works only for answers on our server. People without an account or without the health consent have nothing there, so they change their answers in the app | Gunduz, Dr. Fatima | None |
| If deleting the data on the phone fails partway, "Try again" works, and the person always sees what happened (RF-145) | Sulaman, Malik | None |
| The AI consent text as version 1.0, cleared by counsel. Everyone is then asked once | Dr. Fatima, counsel | 4 and g; new 28 for Japan |
| The test invitation and the top of the test guide say: "This test is for adults. The app isn't made for use in pregnancy, so please don't join if you are pregnant, and stop using it if you become pregnant. You don't need to tell us why. The app is not a medical service." | Kataoka, Dr. Fatima | None |

The beta also waits for founder items 1, 2, 3, 13 and 14 (accounts, the staging password and the "go" for the full test run). They are already on the list.

## 6. Hirao's other three questions

| Question | Answer | Why |
|---|---|---|
| Personal insights: in or out? | **In at launch** (2 days, already in Hirao's totals) | They are one of only two things Plus sells, and decision 16 makes them part of it. Without them we sell only more AI logs. Dr. Fatima checks the two open texts. If they aren't ready, the paywall and the weekly review must not mention them, and I bring that to the founder first |
| Is the smallest Progress tab enough? | **Yes, if the founder agrees (decision A)** | It gives a list of past weeks, the focus of each week and "Why my score moved". Charts would be almost empty in the first weeks. The PRD also asks for past reviews, so the rest needs the founder's yes |
| Move 8.75 days to Gunduz, and 4.25 more for the beta? | **I agree to both, for this list only** | It shortens the longest chain. Our rule says only Sulaman edits the phone app. Gunduz may now also edit it for: the F6 readers for iPhone and Android, purchases and store testing, RF-139, RF-143, language choice, hiding the Apple and Google buttons, the phone part of hiding activities, "Email us" and the privacy policy, and the texts about lab photos and WHO-5. Sulaman reviews, and they never work in the same file at the same time. If Family stays in the launch, we check this again, because Gunduz also builds Family's server |
| Does "Areas to add" wait until after the beta starts? | **Only if the beta starts on 18 January, or if time runs out before 1 February** | It takes 5.5 days, and safety and privacy work comes first. With the beta I propose for 1 February, it likely fits before; I decide on 15 January. If it waits, testers who skip setup questions may have no score and no way to get one, so the invitation asks them to answer everything |

## 7. The scope Hirao estimated

The days are in [Hirao's estimates](launch-estimates-2026-12-23.md#6-all-the-work-and-how-the-totals-add-up).

| # | Work | Exact scope |
|---|---|---|
| 1 | Language choice | EN, AZ and JA on the first screen and in Me. Saved on the phone, wins over the phone's language, and changes the reminders too. **Before the beta** |
| 2 | Notification settings | The designed screen (NT7), without the free-month switch, which comes with the paywall |
| 3 | Profile | Birth year, sex, height, wheelchair use, smoking and vaping, drinking answers, hide weight and "do you drink" (both **before the beta**), and deleting a wrong weight or waist. The score is worked out again after a change. Also: how the team corrects one person's answers by email (**before the beta**) |
| 4 | Help and contact | Email and privacy policy (**before the beta**), terms, version |
| 5 | Sign-in buttons | Hide Apple and Google everywhere they show, and add "Not now" to "Save your score". **Before the beta** |
| 6 | Our own alcohol questions | Three questions in onboarding, the safety note, saving, export and deletion |
| 7 | Health numbers, part 2 | Another day, all readings, change, delete, leave blood sugar out |
| 8 | Activities and time with people | (a) Hide them everywhere, **before the beta**: the results, "Add item", the prompt and the texts that promise them. The server doesn't return them either, and a read that finds only these items doesn't use up an AI log. (b) Save them, count activity where the scoring rules already say so, sync, export and delete them |
| 9 | Source links | Add the links and open them. Dr. Fatima's checking time apart |
| 10 | Coming back on a new phone | Ask only for the health consent, wait for the data, then open Home |
| 11 | Tests and release work | One line each: the full G1 run; checks on real iPhone and Android phones; the AI accuracy test; the restore test (G3); security review; accessibility check; release builds; store pages and store health forms; a login for store reviewers that works without our emailed code; the hosted server (**before the beta**); the web page for deleting an account |
| 12 | Only if the founder says no | Lab report photo; badges; pounds, feet and inches; drink pictures; Family Part 2. A rough number for each is enough |
| 13 | Small safety and text work | **Before the beta:** the alcohol fixes (RF-146, done; RF-147); "Try again" after a failed delete (RF-145); leaving the WHO-5 statements out of builds for people outside the team; kg and cm beside the fields, and "Is this right?" for unlikely values; the texts that promise the lab report photo, AI consent text included, unless the photo is built by then. **Before launch:** the pregnancy note; common sizes for one 10 g drink, in words, in each language |

## 8. What I'm not sure of

- **Which countries the beta includes.** Every country needs its texts cleared first, and Azerbaijan also needs the hosting answer. There are no testers in a country until it is cleared.
- **Whether correcting some answers by email is enough in each market.** Dr. Fatima thinks so for older entries. Counsel confirms.
- **Whether Google Play allows email sign-in only.** Apple does (guideline 4.8, checked by Hirao). Nobody has checked Google's rules yet.
- **Whether our own alcohol questions are free of licence problems.** Counsel confirms.
- **Whether the advisors accept a launch without WHO-5 and with our own alcohol questions.** Dr. Fatima agrees, with the conditions in section 2. The advisors haven't seen it.
- **What coming back on a new phone looks like on a real phone.** Hirao read the code and our tests; nobody has run it.
