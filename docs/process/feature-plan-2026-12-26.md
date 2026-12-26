# Plan for the remaining features, from 26 December 2026

| | |
|---|---|
| Author | Kataoka, 26 December 2026 |
| For | The founder and the team |
| Status | Started: the founder said "Yes, start step 1" on 26 December (decision 92). The questions in section 5 are still open. Approved by Hirao on 26 December, with Dr. Fatima's rulings on 2f and 2g |
| Based on | The code and specs on `main` at ed9f33ed (#562), and founder decision 88: "No, finish first" |
| Replaces | The order and dates in the [25 Dec minutes](../meetings/2026-12-25-team-review.md), the February plan, and the 1 February plan on the [status page](status.md) |

## The short answer

- **Steps 1 to 4 are likely done by Mon 11 January,** and by Thu 21 January if things go slowly. The "roughly two and a half weeks" we told you ends around 12 January.
- **Family and lab photos come after that:** likely by Mon 25 January, late by Mon 15 February.
- **Ready for real phones:** likely Wed 27 January, late Sun 21 February.
- **"Done" means** merged, tested on the simulator, and the English signed by Dr. Fatima. It doesn't mean ready for outsiders. That still needs both advisors, lawyers, native reviewers, accounts and real phones.
- **1 February for the beta and 2 March for the launch are no longer possible** (section 6).

## 1. The 16 features today

From the code and specs, not run by me. "Outside" is what we can't finish alone. Every feature also needs real phones and a native check of Azerbaijani and Japanese.

| Feature | On `main` today | Missing | Outside |
|---|---|---|---|
| F1 Setup | All setup screens | Language choice, our alcohol questions, profile filled in from the health app, a shorter return on a new phone | Email service for sign-in codes (RF-194); counsel's 1.0 texts |
| F2 Home | Score, Today, focus, areas | Areas to add card, "Check settings", Family card, Extras | |
| F3 Check-in | Works, with the new finished screen and a text link about drink sizes | Better words for drink sizes, then pictures | Physician checks drink sizes |
| F4 Snap or say | Works with a test reader; hidden in release builds that can't read meals | Saving activities and time with people | AI account and contract, 50 meal photos, accuracy test, server |
| F5 Weekly review | Works; monthly wellbeing questions (WHO-5) switched off | Personal insights (step 4) | WHO-5 licence |
| F6 Health data | Steps and sleep only | Workouts, weight, blood pressure, Connected data | Google's approval of the new permissions |
| F7 Health numbers | Add a number for today or yesterday | Other dates, all readings, change, delete, leave blood sugar out, lab photo | Physician: texts and the rule in RF-193. AI account for the photo |
| F8 Area pages, How your score works | Works | Source links, pregnancy line, RF-198, RF-208 | Physician signs the pregnancy line |
| F9 Quit plan | Works. Money saved and craving help are already set for later | RF-207 | |
| F10 Family | First server part and the design. Tab hidden | All screens, most of the server | Server, counsel's consent text, web address. Part 2 also needs push messages |
| F11 Extras | Ticks in the check-in | Badges | |
| F12 Progress | Score, past weeks, "Why my score moved" | Chart, opening a past week | |
| F13 Need help | Works | Nothing to build | Mental-health advisor, four signed phrase lists, checked helplines |
| F14 Subscriptions | Design, plan table and AI limits on the server | Everything a person sees | Apple and Google accounts, tax and bank forms, RevenueCat |
| F15 Privacy, account | Consent, app lock, export, both deletions, crash reports (off) | Contact, terms, RF-199, RF-200, RF-172 | Server, counsel, support address |
| F16 Reminders | Both reminders work | The settings screen. Home's "Turn on reminders?" card waits for an update after launch, because the settings cover the need (my decision, 23 Dec) | |

## 2. The steps

**Rules**
- At most 2 open PRs per person. Hirao reviews all code, Malik tests it. When Gunduz works in the app, Sulaman reviews too. I add his PRs below to the list of what he may edit there.
- Dr. Fatima signs the English first, then Seima translates. Specs and texts are prepared one step ahead.
- **Pictures:** Halimat shows you the new screens before we build them, one set per step. Small changes to existing screens don't need this. You also see the real app before each merge (decision 90).
- Text files are shared: each PR adds its own block, and the second to merge fixes the overlap. `me.tsx` has one owner at a time: 1c, 1d, 1f, 1e.
- **Only one open PR at a time may change the phone's database** (the next migration is 20). Order: 1d, 2b if it needs one, 2f, 3c, 5e if it needs one, RF-200. If one has to wait, the next goes first.
- **New saved data also goes into the export and the deletions,** in the same PR.

### Step 1: Areas to add, language, reminders, profile

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 1a | Areas to add: the entry screens | Sulaman | Spec ready. Dr. Fatima: one line |
| 1b | Areas to add: list and Home card, with **RF-198** and **RF-208** | Sulaman | 1a. Halimat's words for both findings |
| 1c | Language choice on the first screen and in Me; dates and reminders follow; the choice is in the export | Gunduz | Halimat: short spec |
| 1d | Reminder settings, in the export too. With **RF-201**: the phone keeps the history of review days (migration) | Sulaman | Spec ready. Dr. Fatima: remaining new lines. After 1c |
| 1e | Profile: birth year, sex, height, wheelchair, smoking, drinking, hide weight, delete a wrong weight; kg or lb, cm or ft; "Is this right?" | Sulaman | Halimat: spec. Dr. Fatima: limits. After 1f |
| 1f | Help and contact, terms, version | Gunduz | After 1d. Address and texts stay placeholders, which release builds refuse |

**Pictures:** Areas to add, language, reminders, profile. **At the same time:** 1a and 1b beside 1c.

### Step 2: health data and health numbers

In this order where it matters: 2g, then 2b, then 2d.

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 2g | The rule for "No" and "Not sure" (**RF-193**), in `core-scoring` | Hirao; Gunduz reviews | **Your yes to question 3.** Seima: "Scoring updated" text |
| 2a | Workouts and weight; the profile filled in from the health app, where it has the data | Gunduz: readers on both phones. Sulaman: permissions, score, screens | Dr. Fatima: Android privacy text |
| 2b | Blood pressure, with a server migration | Gunduz: readers, storage. Sulaman: score | 2g merged. Hirao writes the storage rule (RF-39), Dr. Fatima approves it |
| 2c | All readings, change, delete, with **RF-205** | Sulaman | Spec and words ready |
| 2d | Any date (calendar), leave blood sugar out, imported blood pressure screen | Sulaman | 2g, 2b, 2c |
| 2e | Connected data; "Check settings" comes back | Sulaman | Halimat: spec, about a day. 2a |
| 2f | Our three alcohol questions, safety note, better words for drink sizes. Saved on phone and server, in the export, removed with "Delete my health information" | Gunduz: storage. Sulaman: screens and the build block | **Your yes to question 2.** Halimat: screens. Dr. Fatima: words |

**Pictures:** all readings, Connected data, alcohol questions. **At the same time:** Gunduz in the health readers, Sulaman in the screens, Hirao in the scoring. 2g and 2b are never in `core-scoring` at the same time.

**2g, Dr. Fatima's ruling (26 Dec): provisional, team builds only.**
- With "No" or "Not sure", that reading is left out of the score. It neither adds nor costs points. This covers blood pressure, blood sugar and cholesterol.
- The reading stays saved. "Ask your doctor what your target is" and all safety lines stay. The app says the reading isn't counted, never that it is fine.
- Preview and production builds refuse until the physician signs. RF-193 stays open until then.
- If you say no, 2g drops out and 2b goes ahead.

**2b, the storage rule (RF-39, HC4), waiting for Dr. Fatima's approval.** Blood pressure values from the health app are read live and never stored or synced. We store only the date, the person's answer about the doctor's target, and the source. Without an answer, the reading doesn't count. The server needs a change because its table requires a value and accepts only typed or lab-photo readings.

**2f, Dr. Fatima's ruling (26 Dec): team builds only, after your yes.**
- Preview and production builds refuse until three people have signed: the physician (limits and note), the mental-health advisor (tone) and counsel (licence). The same PR adds and tests this block, because today's wording check covers only Azerbaijani and Japanese.
- Answers never change the score.
- Drinking on 6 or 7 days, a heavy day, "Not sure", no answer, or an amount that could reach the limit: each blocks "An alcohol-free day" and shows the note on its focus page. The first two also show it on the Alcohol page.
- No answer removes a safeguard we already have. Team members may invent answers.
- Without your yes, 2f waits and the rest of step 2 goes on.

### Step 3: Progress and Extras

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 3a | Progress chart and opening a past week | Sulaman | Halimat: full spec (four lines today) |
| 3b | Badges for Extras | Sulaman | Halimat: spec. Kataoka: when a badge is earned |
| 3c | Save activities and time with people. The server has no place for time with people yet | Gunduz: server. Sulaman: phone | Hirao: short design. Dr. Fatima checks that the AI agreement covers time with people. If its text must change, that goes in together with 4e, so people are asked again only once |
| 3d | Coming back on a new phone | Gunduz: server. Sulaman: phone | Hirao: short design |
| 3e | Source links, pregnancy line, drink pictures, **RF-203**, **RF-207** | Sulaman | After 3c: both may change the weekly review. Dr. Fatima: links and line. Halimat: drink pictures |

**Pictures:** chart, past week, badges, drink pictures. **At the same time:** 3a and 3b beside the server part of 3c.

### Step 4: subscriptions with a stand-in store

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 4a | Server tells the phone which plan is on | Gunduz | |
| 4b | The page where people choose a plan, in all its states | Sulaman | Halimat: two gaps in the spec |
| 4c | AI limit sheet, plan page in Me, free-month reminder, with **RF-153** | Sulaman | 4b |
| 4d | Personal insights | Sulaman | Dr. Fatima: two texts |
| 4e | The AI agreement's version names the country (**RF-172**), with any text change for 3c. Must be in before lab photos | Gunduz | 4a |

**Pictures:** plan page, limit sheet, plan page in Me. Nobody can really buy anything: the stand-in never goes into a release build. **At the same time:** Gunduz on 4a and 4e, Sulaman on the screens.

### Step 5: Family

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 5a-5d | Server: invites, ending and blocking, overview, cheers (PRs 2a to 4 in the [Family plan](../architecture/f10-family-plan.md)) | Gunduz | 4e. 5a fixes the format of the server's answers |
| 5e | Phone part without screens (PR 5) | Sulaman; Gunduz reviews the sync part closely | Built against the format from 5a, merged after 5d |
| 5f-5k | List, invites, what I share, cheers, tab dot (**RF-110**), Home card (PRs 6 to 11) | Sulaman | 5e. Spec ready |
| 5l | Family plan, with the stand-in store | Gunduz (server), Sulaman (screens) | 4b, 5g |

**Why Sulaman builds 5e:** it uses the time spent waiting for the server and saves about two days. **The trade-off:** sync code is new to Sulaman. One rule matters most in Gunduz's review: "stop sharing" must always be sent before new health data.

**While Gunduz builds 5a to 5d,** likely about a week, Sulaman does 5e, the small findings in section 4 and the lab photo screens.

**Pictures:** Family list, invite, what I share, family plan. Part 2 (steps, cheer notifications) waits for accounts and a server.

### Step 6: lab photos, then one full check

- **Lab photo,** with the test reader: Sulaman (screens, built during step 5), Gunduz (reader, last). Needs 4e. Spec ready. **Pictures:** camera guide, "Check what AI read".
- **Full check** of all 16 features in three languages, large text and dark mode: Malik. Sulaman and Gunduz fix. Then real phones.

## 3. Dates

The size is in Hirao's estimated days. A step ends when the slower person is done.

| Step | Sulaman: size, likely / late | Gunduz: size, likely / late | **Step done, likely** | **Late** |
|---|---|---|---|---|
| 1. Areas to add, language, reminders, profile | 15: 31 Dec / 4 Jan | 2.75: 29 Dec / 31 Dec | **Thu 31 Dec** | Mon 4 Jan |
| 2. Health data and health numbers | 17.25: 5 Jan / 12 Jan | 7.75: 6 Jan / 13 Jan | **Wed 6 Jan** | Wed 13 Jan |
| 3. Progress and Extras | 9.25: 8 Jan / 17 Jan | 2.5: 8 Jan / 16 Jan | **Fri 8 Jan** | Sun 17 Jan |
| 4. Subscriptions, stand-in store | 9.5: 11 Jan / 21 Jan | 3: 11 Jan / 21 Jan | **Mon 11 Jan** | Thu 21 Jan |
| 5. Family | 23.25: 24 Jan / 14 Feb | 13: 22 Jan / 10 Feb | **Sun 24 Jan** | Sun 14 Feb |
| 6. Lab photos | 3, during step 5 | 1: 23 Jan / 12 Feb | **Mon 25 Jan** | Mon 15 Feb |
| Full check, ready for real phones: 3 days, or a week, from the day after Family | | | **Wed 27 Jan** | Sun 21 Feb |

Sizes come from the [estimates](launch-estimates-2026-12-23.md), the Family plan and Hirao's rough numbers of 26 December: review-day history (Sulaman 0.75), profile from the health app (Sulaman 0.75, Gunduz 0.75), the texts for 2g (Sulaman 0.5) and the build block for 2f and 2g (Sulaman 0.5). Hirao's own 2 days for 2g and Malik's testing come on top. Step 2 counts 2f (3 days); if it waits, those days come later.

**How I got them**
- **What was merged:** between the status updates of 23 and 25 December, in about 2 real days, Sulaman merged 10.25 of Hirao's estimated days and Gunduz 3.25. That is about 5.1 and 1.6 a day.
- **Likely** uses 70% of each person's own pace (about 3.6 and 1.1 a day). **Late** uses 40% (about 2.05 and 0.65). The two percentages are my judgement. Hirao's days only show how big the work is; they aren't the time.
- **Gunduz's low number may mean less assigned work, not slower work.** Then Family is done sooner.
- **Family's screens wait for its server.** In the likely case Gunduz finishes 5a to 5d around 18 January. I add one day (late: two) to merge 5e. Sulaman's screens then take 5 to 6 days (late: about 10).
- **Cross-check:** the five look parts were merged in about 17 hours, from 25 December, 18:47 to 26 December, 11:26. Writing part 5 took about an hour; reviews, tests and fixes took over three more.
- **Every day counts except 1 January,** because recent work was also merged at weekends and at night.

**What I'm unsure about**
- **The sample is small and uneven:** 24 merges on 25 December, none on 24 December.
- **Your answers on pictures.** I count on the same day. Each extra day can move the step by a day.
- **New screens** may need more rounds than restyling did. Several specs aren't written yet: language, profile, Connected data, alcohol questions, chart, badges.
- **Sizes:** badges, pounds and feet, and lab photos are rough estimates. So are Hirao's numbers of 26 December. Drink pictures and most open findings aren't in the sizes.
- **Family** is the least certain. Nobody has tried the family plan yet.
- **The final check** can find more than three days of fixes.

**Checkpoint:** after step 2, about Wed 6 January, I compare these dates with the real pace and give you corrected ones.

## 4. Open findings

| When | Findings |
|---|---|
| **Step 1** | RF-198, RF-208 (Areas to add); RF-201 (reminders) |
| **Step 2** | RF-205 (readings); RF-193 (2g), which stays open until the physician signs |
| **Step 3** | RF-203, RF-207 |
| **Step 4** | RF-153, before any new notification; RF-172 (4e) |
| **Step 5** | RF-110. While Sulaman waits for Family's server: RF-170, RF-199, RF-151, RF-171, RF-187 |
| **Step 6, before the full check** | RF-188 (Sulaman): texts the screen reader misses |
| **After lab photos, before the full check ends** | RF-200 (Gunduz), with a phone migration |
| **This week, no code in the app** | RF-202 leftovers: Hirao adds the decision to the F15 plan; Malik updates the walk-throughs and `docs/qa/e2e.md` |
| **After the first lawyer files are sent** | RF-189 (Kataoka, Dr. Fatima): a short addition for the lawyers |
| **With accounts and the server, before outsiders** | RF-159, RF-194, RF-195 |
| **On real phones** | RF-185, RF-166, RF-163 |
| **No fixed place** | RF-59 (waits for the native reviewer), RF-96 (package updates) |

## 5. What only you can decide

| | Question | I recommend | By |
|---|---|---|---|
| 1 | **Are the pictures for step 1 right?** Halimat sends them first; one set per step follows | Answer the same day | Mon 28 Dec |
| 2 | **May we use our own three alcohol questions** instead of the licensed ones, and keep the monthly wellbeing questions off? (Decision C) | **Yes.** Dr. Fatima agrees to build them now, for team builds only. Builds for anyone else refuse until the physician, the mental-health advisor and counsel have signed | Thu 31 Dec |
| 3 | **Should a reading with "No" or "Not sure" about the doctor's target be left out of the score?** Today, adding one can cost points. **One thing stays:** if an earlier "Yes" gave points, a newer "No" can still take those points away | **Yes, provisionally.** Dr. Fatima agrees, for team builds only, until the physician signs | Thu 31 Dec |
| 4 | **Do we drop 1 February and 2 March,** and set new dates after the first real-phone test? (Decision D) | **Yes** | Mon 4 Jan |

I read decision 88 as your answer to A and B: Family, badges, charts, pounds and feet, drink pictures and lab photos all stay in Version 1. Tell me if that's wrong.

**To send, no decision needed:** the native-review files by **Mon 28 Dec**, and the lawyer files by **Mon 4 Jan**. They are ready. Signing both advisors by 4 January still matters most: their work takes about four weeks and can run beside ours.

## 6. What this does to the beta and the launch

- **The 1 February beta isn't possible.** Even on the likely dates, real phones start around 27 January. Allowing about two weeks for phone tests and fixes and one for the outside build, the beta starts **around 17 February at the earliest, or mid-March on the late dates.** Those three weeks are my assumption.
- **It starts later still** if the advisors, lawyers, accounts or server aren't ready. As far as our list shows, none is signed or active. Without the signatures for 2f and 2g, no build for outsiders can be made at all.
- **The 2 March launch isn't possible.** The beta lasts at least 4 weeks and store review takes 2 to 3. On paper that gives the end of March at the earliest. I still expect **late April to late June**, because purchases, the server and AI reading must first be tested with real people.
- **What we gain:** testers see a complete app. **What we risk:** health data, camera, notifications and screen readers meet a real phone late, so faults there also show up late.
