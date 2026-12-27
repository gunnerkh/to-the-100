# Plan for the remaining features, from 26 December 2026

| | |
|---|---|
| Author | Kataoka, 26 December 2026 |
| For | The founder and the team |
| Status | Started: the founder said "Yes, start step 1" on 26 December (decision 92). You approved the step 1 screens the same day: "Yes, build them" (decision 93). Questions 2 to 5 in section 5 are still open. Hirao approved the first version on 26 December. **Updated later that day:** step 1 has grown and the dates moved (section 3). Hirao approved this update the same day and finds the step 1 dates reasonable. His four corrections are in |
| Based on | The code and specs on `main` at ed9f33ed (#562), and founder decision 88: "No, finish first" |
| Replaces | The order and dates in the [25 Dec minutes](../meetings/2026-12-25-team-review.md), the February plan, and the 1 February plan on the [status page](status.md) |

## The short answer

- **Step 1 has grown, so everything is likely one day later than I first wrote,** and two days later in the slow case. We found that some setup answers are lost when a person signs out or changes phones (RF-210). Most of that must be fixed before the profile screens, and all of it before anyone outside the team.
- **Steps 1 to 4 are likely done by Tue 12 January,** and by Sat 23 January if things go slowly. The "roughly two and a half weeks" we told you ends around 12 January, so there is no spare time left in it.
- **Family and lab photos come after that:** likely by Tue 26 January, late by Wed 17 February.
- **Ready for real phones:** likely Thu 28 January, late Tue 23 February.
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
| F7 Health numbers | Add a number for today or yesterday. It is saved but doesn't reach the score | Readings counting in the score, other dates, all readings, change, delete, leave blood sugar out, lab photo | Physician: texts and the rule in RF-193. AI account for the photo |
| F8 Area pages, How your score works | Works | Source links, pregnancy line, RF-198, RF-208 | Physician signs the pregnancy line |
| F9 Quit plan | Works. Money saved and craving help are already set for later | RF-207 | |
| F10 Family | First server part and the design. Tab hidden | All screens, most of the server | Server, counsel's consent text, web address. Part 2 also needs push messages |
| F11 Extras | Ticks in the check-in | Badges | |
| F12 Progress | Score, past weeks, "Why my score moved" | Chart, opening a past week | |
| F13 Need help | Works | Nothing to build | Mental-health advisor, four signed phrase lists, checked helplines |
| F14 Subscriptions | Design, plan table and AI limits on the server | Everything a person sees | Apple and Google accounts, tax and bank forms, RevenueCat |
| F15 Privacy, account | Consent, app lock, export, both deletions, crash reports (off) | Contact, terms, setup answers kept in the account (RF-210), RF-199, RF-200, RF-172 | Server, counsel, support address |
| F16 Reminders | Both reminders work | The settings screen. Home's "Turn on reminders?" card waits for an update after launch, because the settings cover the need (my decision, 23 Dec) | |

## 2. The steps

**Rules**
- At most 2 open PRs per person. Hirao reviews all code, Malik tests it. When Gunduz works in the app, Sulaman reviews too. I add his PRs below to the list of what he may edit there.
- Dr. Fatima signs the English first, then Seima translates. Specs and texts are prepared one step ahead.
- **Pictures:** Halimat shows you the new screens before we build them, one set per step. Small changes to existing screens don't need this. You also see the real app before each merge (decision 90).
- Text files are shared: each PR adds its own block, and the second to merge fixes the overlap. `me.tsx` has one owner at a time: 1c, 1d, 1f, 1e.
- **Only one open PR at a time may change the phone's database** (the next migration is 22). Order: RF-210 setup answers (20), RF-210 sleep times, 1d only if it needs one, 2b if it needs one, 2f, 3c, 5e if it needs one, RF-200. Each takes the next free number. If one has to wait, the next goes first.
- **New saved data also goes into the export and the deletions,** in the same PR.

### Step 1: Areas to add, language, reminders, profile

State on 26 December, afternoon. The specs are written, and the texts are signed and drafted in Azerbaijani and Japanese. Of this table, only the link fixes are merged.

| PR | Work | Owner | State, or what it needs first |
|---|---|---|---|
| Links | RF-205, RF-207, RF-209: links that start the app, closing the quit plan | Sulaman | **Merged** |
| 1c | Language choice on the first screen and in Me; dates and reminders follow; the choice is in the export | Gunduz | Screens built, in review with Hirao |
| Points | After "No or rarely", check-ins with drinks still count for 7 days | Hirao | Open as #565; approved by Gunduz and Dr. Fatima. Before R1 and the Alcohol screen in 1a |
| 1a, 1b | Areas to add: entry screens, list and Home card, with **RF-198** and **RF-208**. 1a is larger than planned | Sulaman | Logic built, screens in progress |
| R0 | **RF-210:** the sign-out warning says what is lost. Small, so it goes first | Gunduz | Words signed |
| R1 | **RF-210:** setup weight and close people get a date and expire; the low-weight protection stays | Gunduz | #565 merged. Hirao approves the design |
| R2 | **RF-210:** server tables | Gunduz | Hirao approves the design |
| R3 | **RF-210:** phone, with migration 20 | Gunduz; Sulaman reviews | R2, and 1a and 1b |
| R4 | **RF-210:** confirmed sleep times | Gunduz | R3; the privacy texts change in the same PR. Doesn't block 1e; must be in before outsiders |
| 1d | Reminder settings, in the export too. With **RF-201**: uses RF-210's history of review days, probably without its own migration | Sulaman | 1c, R3 |
| 1f | Help and contact, terms, version | Gunduz | 1d. Address and texts stay placeholders, which release builds refuse |
| 1e-1 | Units (kg or lb, cm or ft; moved here from 1c), setup fields, profile fields, "Is this right?" | Sulaman | R1 to R3, 1f |
| 1e-2 | Lists of weights and waists with delete, hide weight, tobacco, alcohol | Sulaman | 1e-1 |

**RF-210 (P1): R1 to R3 before 1e; R4 before outsiders.** If R4 takes longer, it doesn't hold up step 1. [Design](../architecture/rf210-answers-sync.md), [ruling](../compliance/rf210-answers-ruling-2026-12-26.md). The alcohol answer, main focus, setup weight, close people, review day and confirmed sleep times go to the account. The other setup answers stay on the phone, and the app says so.

**Pictures:** approved (decision 93). **At the same time:** 1a and 1b beside 1c, R0, R1 and R2.

**Drinks logged with Snap after "No or rarely" (RF-211, open).** They don't change the points today, so someone could log drinks and keep all 6.
- **Hirao proposes:** a confirmed drink also fills in that day's check-in, as it already does after "Yes". The rule in #565 then does the rest.
- **Size and place:** about 0.75 day in step 2. The scoring package doesn't change, so it needn't wait for 2g or 2b. Hirao names who builds it.
- **Trade-off:** one drink can leave Alcohol "not measured" for up to 7 days. It never becomes 0 because of missing answers.
- **Still needed:** Dr. Fatima's yes, by Mon 4 January. The physician confirms it before anyone outside the team uses the app.

### Step 2: health data and health numbers

In this order where it matters: 2g, 2h, 2c, 2b, 2d. 2c comes straight after 2h: otherwise a mistyped reading counts and can't be corrected.

**Hirao builds 2h,** about 1.5 days, because it doesn't fit in Sulaman's free time. Step 2 stays at 7 January. **The trade-off:** Hirao has less time for reviews that week, so other PRs may wait longer.

**2h is built (27 Dec):** saved readings are in the score, for today and past days (scoring spec 6.5, architecture 5.3.7).

**Correction (Hirao, 26 Dec), true until 2h.** Readings don't reach the score at all today, so a reading can't cost anyone points now. The numbers in RF-193 came from the scoring code alone. The rule must be right before we connect readings to the score (2h).

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 2g | The rule for "No" and "Not sure" (**RF-193**), in `core-scoring` | Hirao; Gunduz reviews | **Your yes to question 3.** Seima: "Scoring updated" text |
| 2h, new | Saved readings count in the score | Hirao; Sulaman reviews | 2g. Dr. Fatima: the line about saved readings again |
| RF-211, new | A confirmed logged drink fills in the check-in after "No or rarely" | Hirao; Gunduz reviews | Dr. Fatima accepted it on 26 Dec (step 1 rulings, 5.10). Being built early, on top of #565 |
| 2a | Workouts and weight; the profile filled in from the health app, where it has the data | Gunduz: readers on both phones. Sulaman: permissions, score, screens | Dr. Fatima: Android privacy text |
| 2b | Blood pressure, with a server migration | Gunduz: readers, storage. Sulaman: score | 2g merged. Hirao writes the storage rule (RF-39), Dr. Fatima approves it |
| 2c | All readings, change, delete | Sulaman | Straight after 2h. Spec and words ready |
| 2d | Any date (calendar), leave blood sugar out, imported blood pressure screen | Sulaman | 2g, 2b, 2c |
| 2e | Connected data; "Check settings" comes back | Sulaman | Halimat: spec, about a day. 2a |
| 2f | Our three alcohol questions, safety note, better words for drink sizes. Saved on phone and server, in the export, removed with "Delete my health information" | Gunduz: storage. Sulaman: screens and the build block | **Your yes to question 2.** Halimat: screens. Dr. Fatima: words |

**Pictures:** all readings, Connected data, alcohol questions. **At the same time:** Gunduz in the health readers, Sulaman in the screens, Hirao in the scoring. 2g and 2b are never in `core-scoring` at the same time.

**2g, Dr. Fatima's ruling (26 Dec): provisional, team builds only.** Your yes came on 27 Dec, and the rule is built: scoring spec 6.5, with the build block for 2f and 2g in `apps/mobile/release/signOffGate.ts`. RF-193 stays open until the physician signs. "Scoring updated" isn't needed: no reading was in the score before 2h, and 2h changes no stored day before the reading was saved.
- With "No" or "Not sure", that reading is left out of the score. It neither adds nor costs points. This covers blood pressure, blood sugar and cholesterol.
- The reading stays saved. "Ask your doctor what your target is" and all safety lines stay. The app says the reading isn't counted, never that it is fine.
- Preview and production builds refuse until the physician signs. RF-193 stays open until then.
- If you say no, 2g drops out. Then adding a reading with "No" or "Not sure" could cost points once 2h is in, so 2h waits until we have talked about it. 2c can go ahead without it.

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
| 3e | Source links, pregnancy line, drink pictures, **RF-203** | Sulaman | After 3c: both may change the weekly review. Dr. Fatima: links and line. Halimat: drink pictures |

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

The size is in Hirao's estimated days, without the work added on 26 December. A step ends when the slower person is done.

| Step | Size: Sulaman / Gunduz | First plan, likely | **Now, likely** | **Now, late** |
|---|---|---|---|---|
| 1. Areas to add, language, reminders, profile, RF-210 | 15 / 2.75, plus RF-210 | Thu 31 Dec | **Sat 2 Jan** | Wed 6 Jan |
| 2. Health data and health numbers | 17.25 / 7.75 | Wed 6 Jan | **Thu 7 Jan** | Fri 15 Jan |
| 3. Progress and Extras | 9.25 / 2.5 | Fri 8 Jan | **Sat 9 Jan** | Tue 19 Jan |
| 4. Subscriptions, stand-in store | 9.5 / 3 | Mon 11 Jan | **Tue 12 Jan** | Sat 23 Jan |
| 5. Family | 23.25 / 13 | Sun 24 Jan | **Mon 25 Jan** | Tue 16 Feb |
| 6. Lab photos | 3 during step 5 / 1 | Mon 25 Jan | **Tue 26 Jan** | Wed 17 Feb |
| Full check, ready for real phones: 3 days, or a week, from the day after Family | | Wed 27 Jan | **Thu 28 Jan** | Tue 23 Feb |

**Why one day later (late: two)**
- **What was really done on 26 December,** from 11:46 to 12:36: specs, signed texts and translations for step 1, the language screens, the logic of Areas to add, the alcohol points rule, the link fixes and the RF-210 design. That is much faster than the first plan assumed.
- **But only the link fixes are merged so far.** Earlier, checks took longer than building: look parts 4 and 5 took about 8 and 4.5 hours from start to merge, and for part 5 only about one hour of that was writing. So I don't count today's speed as a gain yet.
- **RF-210 is new and sits in the middle.** The reminders and the profile wait for it. Gunduz expects 2 to 3 hours without reviews; with four parts, reviews and tests I count one day, or two if it goes slowly. That is my judgement.
- **It could go faster.** If 1c and Areas to add are merged by Mon 28 December, step 1 can still be done by 31 December. I check the dates then.

Sizes come from the [estimates](launch-estimates-2026-12-23.md), the Family plan and Hirao's rough numbers of 26 December: review-day history (Sulaman 0.75), profile from the health app (Sulaman 0.75, Gunduz 0.75), the texts for 2g (Sulaman 0.5) and the build block for 2f and 2g (Sulaman 0.5). Hirao's own 2 days for 2g and Malik's testing come on top. Step 2 counts 2f (3 days); if it waits, those days come later.

**How I got the first dates**
- **What was merged:** between the status updates of 23 and 25 December, in about 2 real days, Sulaman merged 10.25 of Hirao's estimated days and Gunduz 3.25. That is about 5.1 and 1.6 a day.
- **Likely** uses 70% of each person's own pace (about 3.6 and 1.1 a day). **Late** uses 40% (about 2.05 and 0.65). The two percentages are my judgement. Hirao's days only show how big the work is; they aren't the time.
- **Gunduz's low number may mean less assigned work, not slower work.** Then Family is done sooner.
- **Family's screens wait for its server.** In the likely case Gunduz finishes 5a to 5d around 19 January. I add one day (late: two) to merge 5e. Sulaman's screens then take 5 to 6 days (late: about 10).
- **Cross-check:** the five look parts were merged in about 17 hours, from 25 December, 18:47 to 26 December, 11:26. Writing part 5 took about an hour; reviews, tests and fixes took over three more.
- **Every day counts except 1 January,** because recent work was also merged at weekends and at night.

**What I'm unsure about**
- **The sample is small and uneven:** 24 merges on 25 December, none on 24 December.
- **Your answers on pictures.** I count on the same day. Each extra day can move the step by a day.
- **New screens** may need more rounds than restyling did. Several specs aren't written yet: Connected data, alcohol questions, chart, badges.
- **Sizes:** badges, pounds and feet, and lab photos are rough estimates. So are Hirao's numbers of 26 December. Drink pictures, most open findings, 2h (Hirao, about 1.5 days) and RF-211 (about 0.75) aren't in the sizes.
- **Family** is the least certain. Nobody has tried the family plan yet.
- **The final check** can find more than three days of fixes.

**Checkpoints:** on Mon 28 December, and after step 2, about Thu 7 January, I compare these dates with the real pace and give you corrected ones.

## 4. Open findings

| When | Findings |
|---|---|
| **Step 1** | RF-205, RF-207, RF-209 (links, merged); RF-198, RF-208 (Areas to add); **RF-210, P1 before outsiders**; RF-201 (reminders) |
| **Step 2** | RF-211 (logged drinks), before outsiders; RF-193 (2g), which stays open until the physician signs. Readings are in the score since 2h, with this rule |
| **Step 3** | RF-203 |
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
| 1 | ~~Are the pictures for step 1 right?~~ | **Answered on 26 Dec: "Yes, build them"** (decision 93). One set per step follows | Done |
| 2 | **May we use our own three alcohol questions** instead of the licensed ones, and keep the monthly wellbeing questions off? (Decision C) | **Yes.** Dr. Fatima agrees to build them now, for team builds only. Builds for anyone else refuse until the physician, the mental-health advisor and counsel have signed | Thu 31 Dec |
| 3 | **Should a reading with "No" or "Not sure" about the doctor's target be left out of the score?** Today readings don't count at all. When we connect them in step 2, such a reading could cost points without this rule. **One thing stays:** if an earlier "Yes" gave points, a newer "No" can still take those points away | **Yes, provisionally.** Dr. Fatima agrees, for team builds only, until the physician signs | Thu 31 Dec |
| 4 | **Do we drop 1 February and 2 March,** and set new dates after the first real-phone test? (Decision D) | **Yes** | Mon 4 Jan |
| 5 | **May we remove three setup questions that nothing in the app uses?** Why you want to stay healthy, how many days a week you eat vegetables, and whether you know your blood pressure | **Yes, remove all three.** Setup gets shorter, and we don't keep personal answers without a reason. What we lose: the personal "why" at the start. It can come back when a feature uses it. "Main focus" stays, because the app uses it | Wed 30 Dec |

I read decision 88 as your answer to A and B: Family, badges, charts, pounds and feet, drink pictures and lab photos all stay in Version 1. Tell me if that's wrong.

**To send, no decision needed:** the native-review files by **Mon 28 Dec**, and the lawyer files by **Mon 4 Jan**. They are ready. Signing both advisors by 4 January still matters most: their work takes about four weeks and can run beside ours.

## 6. What this does to the beta and the launch

- **The 1 February beta isn't possible.** Even on the likely dates, real phones start around 28 January. Allowing about two weeks for phone tests and fixes and one for the outside build, the beta starts **around 18 February at the earliest, or mid-March on the late dates.** Those three weeks are my assumption.
- **It starts later still** if the advisors, lawyers, accounts or server aren't ready. As far as our list shows, none is signed or active. Without the signatures for 2f and 2g, no build for outsiders can be made at all.
- **The 2 March launch isn't possible.** The beta lasts at least 4 weeks and store review takes 2 to 3. On paper that gives about 1 April at the earliest. I still expect **late April to late June**, because purchases, the server and AI reading must first be tested with real people.
- **What we gain:** testers see a complete app. **What we risk:** health data, camera, notifications and screen readers meet a real phone late, so faults there also show up late.
