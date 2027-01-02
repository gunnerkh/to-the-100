# Plan for the remaining features, from 26 December 2026

| | |
|---|---|
| Author | Kataoka, 26 December 2026 |
| For | The founder and the team |
| Status | **Updated on 1 January 2027** after the [status meeting](../meetings/2027-01-01-status-meeting.md): sections 1, 3, 4 and 6 and the step 2 states. Step 1 is finished; most of step 2 is merged, but the app still asks the phone only for steps and sleep. **Before that (27 December):** Step 1 is finished and step 2 has started. Questions 2 and 3 in section 5 are answered (decisions 97 and 96); 4 and 5 are still open. The pictures for the alcohol questions and Connected data are approved (decision 98), and so are those for All readings (decision 99). Dates for steps 2 to 4 corrected on 27 December (section 3), and once more after a new piece in step 2, the saved weight (2i). **Hirao checked the dates on 27 December:** the likely ones are fair, and the late ones here are his. Earlier: step 1 started on 26 December (decision 92), with the screens approved the same day (decision 93). Hirao approved the plan and its first update on 26 December |
| Based on | The code and specs on `main` at ed9f33ed (#562), and founder decision 88: "No, finish first" |
| Replaces | The order and dates in the [25 Dec minutes](../meetings/2026-12-25-team-review.md), the February plan, and the 1 February plan on the [status page](status.md) |

## The short answer

- **Step 1 is finished,** on Sun 27 December instead of Sat 2 January. It took about a day and a half, with the lost setup answers (RF-210) fixed too.
- **Steps 2 to 4 are likely done by Thu 14 January,** late by Mon 25 January. ~~Thu 7 January, late Sat 16 January.~~
- **Family and lab photos:** likely by Thu 28 January, late by Sun 21 February. ~~Tue 26 January, late Wed 17 February.~~
- **Ready for real phones: likely Thu 4 February, late Sun 7 March.** ~~Thu 28 January, late Tue 23 February.~~ An estimate, not a promise; what it leaves out is in section 3.
- **"Done" means** merged, tested on the simulator, and the English signed by Dr. Fatima. It doesn't mean ready for outsiders. That still needs both advisors, lawyers, native reviewers, accounts and real phones.
- **1 February for the beta and 2 March for the launch are no longer possible** (section 6).

## 1. The 16 features today

**State of 1 January 2027,** from the [team's reports](../meetings/2027-01-01-status-meeting.md), which read the code at 71587726. Nobody ran the app for it. "Works" means built and connected in the code. "Outside" is what we can't finish alone. Every feature also needs real phones and a native check of Azerbaijani and Japanese.

| Feature | On `main` today | Missing | Outside |
|---|---|---|---|
| F1 Setup | All setup screens, language choice, kg or lb, our three alcohol questions (#607) | Profile filled in from the health app, a shorter return on a new phone. Three questions nothing uses are still asked (section 5) | Email service for sign-in codes (RF-194); Apple and Google accounts for their sign-in; counsel's 1.0 texts; signatures for the alcohol questions |
| F2 Home | Score, Today, focus, areas, Areas to add card, "Check settings" (#597) | Family card, Extras | |
| F3 Check-in | Works, with drink sizes in words (#607) | Drink pictures | Physician checks drink sizes |
| F4 Snap or say | Works only with a test reader; hidden in release builds that can't read meals | Saving activities and time with people; the app says they aren't saved (#613) | AI account, model and contract, 50 meal photos, accuracy test, server |
| F5 Weekly review | Works; monthly wellbeing questions (WHO-5) switched off | Personal insights (step 4) | WHO-5 licence |
| F6 Health data | **Steps and sleep only,** shown in Connected data (#597). Readers for workouts, weight, profile and blood pressure are merged, and so are the storage and screens for weight (#603) and blood pressure (#628, #634). **The app asks permission for none of them** | Permissions; workouts in the score; strength line and Activity page; switching on weight | Google's approval of the new permissions. Blood pressure: physician and counsel |
| F7 Health numbers | Add a number for any date, see all, change, delete, leave blood sugar out. Numbers count in the score (#595, #596, #612, #616) | Lab photo | Physician: texts, the rule in RF-193 and the blood sugar choice. AI account for the photo |
| F8 Area pages, How your score works | Works; sources are plain text | Source links, pregnancy line | Physician signs the pregnancy line |
| F9 Quit plan | Works. Money saved and craving help are already set for later | | |
| F10 Family | First server part and the design. Tab hidden. **A person can do nothing yet** | All screens, most of the server | Server, counsel's consent text, web address. Part 2 also needs push messages |
| F11 Extras | Ticks in the check-in, on Sundays only | Badges, and the setting for other days | |
| F12 Progress | Score, past weeks as a list, "Why my score moved" | Chart, opening a past week | |
| F13 Need help | Works; release builds show only the fallback until the helplines are checked | Nothing to build | Mental-health advisor, four signed phrase lists, checked helplines |
| F14 Subscriptions | Design, plan table and AI limits on the server. **A person sees nothing yet** | Everything a person sees | Apple and Google accounts, tax and bank forms, RevenueCat |
| F15 Privacy, account | Consent, app lock, export, both deletions, crash reports (off), profile, help and contact, setup answers kept in the account (RF-210), starting again when saved data can't be read (#619), the agreement checked in every save (RF-250) | RF-199, RF-200, RF-172; the privacy policy inside the app (RF-289) | Server, counsel, support address, web pages for the privacy policy and terms |
| F16 Reminders | Both reminders and their settings work | Nothing to build. Home's "Turn on reminders?" card waits for an update after launch, because the settings cover the need (my decision, 23 Dec) | |

## 2. The steps

**Rules**
- At most 2 open PRs per person. Hirao reviews all code, Malik tests it. When Gunduz works in the app, Sulaman reviews too. I add his PRs below to the list of what he may edit there.
- Dr. Fatima signs the English first, then Seima translates. Specs and texts are prepared one step ahead.
- **Pictures:** Halimat shows you the new screens before we build them, one set per step. Small changes to existing screens don't need this. You also see the real app before each merge (decision 90).
- Text files are shared: each PR adds its own block, and the second to merge fixes the overlap. `me.tsx` has one owner at a time: 1c, 1d, 1f, 1e.
- **Only one open PR at a time may change the phone's database** (20 and 21 are merged). **22 belongs to the server restore fix, which is built in a separate session. The next one for this plan is 23, for 2i.** Order: 2i, 2b if it needs one, 2f, 3c, 5e if it needs one, RF-200. Each takes the next free number. If one has to wait, the next goes first. So if the restore fix is late, 2i takes the next free number and goes before it; we tell that session first.
- **New saved data also goes into the export and the deletions,** in the same PR.

### Step 1: Areas to add, language, reminders, profile (finished)

**Everything in this table is merged.** The last piece, the saved sleep times (R4), went in on 27 December (#587). The last column shows what each part waited for on 26 December. Still to do, as for every step: native review of Azerbaijani and Japanese, and real phones.

| PR | Work | Owner | State or needs on 26 December |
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

**RF-210 (P1) is fixed, all four parts.** [Design](../architecture/rf210-answers-sync.md), [ruling](../compliance/rf210-answers-ruling-2026-12-26.md). The alcohol answer, main focus, setup weight, close people, review day and confirmed sleep times go to the account. The other setup answers stay on the phone, and the app says so.

**Drinks logged with Snap after "No or rarely" (RF-211, built).** A confirmed drink now also fills in that day's check-in, as it already did after "Yes". Dr. Fatima accepted this on 26 December.
- **Trade-off:** one drink can leave Alcohol "not measured" for up to 7 days. It never becomes 0 because of missing answers.
- **Still needed:** the physician confirms it before anyone outside the team uses the app.

### Step 2: health data and health numbers (started 27 December)

Founder, 27 December: "start step 2 after the lawyer files are ready".

**State on 1 January:** 2c to 2h are merged; 2b and 2i are merged but not switched on. Left: the rest of 2a, switching on weight (2i), and 2j. In this order:
1. **RF-241 (Sulaman), before the app asks for any new health permission.**
2. #598, then workouts, weight and the profile details: separate pull requests, but **one permission question for the person** (Sulaman, 3.75 days). Workouts wait for the founder's yes to the pictures. Also needed: Dr. Fatima's Android privacy text, and how we ask people who are already connected (Halimat, Dr. Fatima).
3. 2j (Hirao), as soon as the founder says yes to the pictures and an Android emulator.

Blood pressure (part E, Sulaman 0.5 day) waits for the physician and counsel and isn't in the dates.

**The order of 27 December (Hirao), history:**
- **Readings:** 2h as soon as 2g is merged, then 2c, then 2d. 2c comes straight after 2h: otherwise a mistyped reading counts and can't be corrected. ~~2d also needs 2b.~~ (31 December: only the screen for a blood pressure from the health app needs 2b, see "2d and 2b, the split".)
- **Active minutes and strength:** after 2h.
- **Phone database, one at a time:** the restore fix (22), 2i, 2b, 2f. The restore fix is likely merged on Mon 28 December, and 2i waits for it.
- **Sulaman's screens:** Connected data (2e) first, then the alcohol questions (2f).
- **Hirao:** the active minutes and strength rules, then 2j.
- **If step 2 gets too full, 2f moves out first,** to step 3. Nothing depends on it, and people outside the team can't get it until three people have signed. It frees time for Sulaman and Gunduz. You approved it, so we tell you first. **Second is 2j:** it must be in before the first Android build outside the team, not before the end of step 2.

**Hirao builds 2h** (about 1.5 days) **and 2j** (2.5 days), because they don't fit in Sulaman's free time. **The trade-off:** Hirao has less time for reviews in step 2, so other PRs may wait longer. Reviews go before 2j.

**2h is built (27 Dec):** saved readings are in the score, for today and past days (scoring spec 6.5, architecture 5.3.7).

**Correction (Hirao, 26 Dec), true until 2h.** Readings don't reach the score at all today, so a reading can't cost anyone points now. The numbers in RF-193 came from the scoring code alone. The rule must be right before we connect readings to the score (2h).

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 2g | **Merged.** The rule for "No" and "Not sure" (**RF-193**), in `core-scoring` | Hirao; Gunduz reviews | Your yes: **given on 27 Dec** (decision 96) |
| 2h, new | **Merged** (#595). Saved readings count in the score. A past day counts a reading only if it was measured and saved by that day | Hirao; Sulaman reviews | 2g. Dr. Fatima: the line about saved readings again. It changes `scoreSnapshots.ts`, so the separate session is told first |
| RF-211 | A confirmed logged drink fills in the check-in after "No or rarely" | Hirao; Gunduz reviews | **Built early, with step 1** |
| 2a | **Readers merged (#592); nothing is switched on.** The scoring rules are in #598, still open on 1 January. Missing: permissions, workouts in the score, strength line, Activity page, filling in the profile. Workouts and weight; the profile filled in from the health app, where it has the data | Gunduz: readers on both phones. Sulaman: permissions, score, screens | Dr. Fatima: Android privacy text. Active minutes and strength: after 2h. Halimat's pictures of the strength line and the Activity page, then your yes: **still open** |
| 2i, new | **Storage, sync and screens merged (#603), not switched on:** the app doesn't ask for weight yet, so none can arrive. Save the latest weight from the health app, on the phone and in the account; in the export and both deletions. Phone migration 23 and one new server column | Gunduz: storage, sync (1). Sulaman: phone, screens (1) | The weight reader from 2a. **When it is merged, we tell the separate session** (below) |
| 2j, new | **Not started (1 Jan).** **Android: the page "How Hale uses your health data",** which Health Connect opens from its own screens ([spec](../design/permissions.md#33-health-connect-rationale-screen-how-hale-uses-your-health-data)). First version: only the "Health Connect data" section of the privacy policy | Hirao (2.5 days, with a 0.5-day trial first); Sulaman reviews; Malik tests (0.5) | Your yes to an Android emulator or phone for the trial, and your yes to the pictures: **both still open.** Details below |
| 2b | **Merged, switched off** (parts C1 to D2 below; #609, #610, #625, #628, #634). Only part E is left. Blood pressure, with a server migration | Gunduz: readers, storage. Sulaman: score | 2g merged. The storage rule (RF-39) is written and accepted (below) |
| 2c | **Merged** (#596). All readings, change, delete | Sulaman | Straight after 2h. Spec and words ready. Pictures: **approved on 27 Dec** (decision 99) |
| 2d | **Merged** (#612, #616, #634). The blood sugar choice waits for the physician. Any date (calendar), leave blood sugar out, imported blood pressure screen | Sulaman | 2g, 2c; 2b for the imported screen. Pictures approved 31 Dec (decision 101) |
| 2e | **Merged** (#597). It shows only steps and sleep until 2a and 2i are switched on. Connected data; "Check settings" is back | Sulaman | 2a. Pictures: **approved on 27 Dec** (decision 98). Spec ready. Doesn't wait for the score history fix (below) |
| 2f | **Merged** (#607), team builds only until three people have signed. Our three alcohol questions, safety note, better words for drink sizes. Saved on phone and server, in the export, removed with "Delete my health information". Needs a server migration, even if it reuses `setup_answers`: that table accepts only the alcohol answer and the main focus | Gunduz: storage. Sulaman: screens. The build block comes from 2g | Your yes: **given on 27 Dec** (decision 97). Pictures: **approved on 27 Dec** (decision 98). Dr. Fatima's English is signed for team builds. Screens: after 2e |

**Pictures:** Connected data and the alcohol questions are approved (decision 98), and All readings, change and delete (2c) too (decision 99). You see the real screens before we merge them (decision 90). **At the same time:** Gunduz in the health readers, Sulaman in the screens, Hirao in the scoring. 2g and 2b are never in `core-scoring` at the same time.

**2g, Dr. Fatima's ruling (26 Dec): provisional, team builds only.** Your yes came on 27 Dec, and the rule is built: scoring spec 6.5, with the build block for 2f and 2g in `apps/mobile/release/signOffGate.ts`. RF-193 stays open until the physician signs. "Scoring updated" isn't needed: no reading was in the score before 2h, and 2h changes no stored day before the reading was saved.
- With "No" or "Not sure", that reading is left out of the score. It neither adds nor costs points. This covers blood pressure, blood sugar and cholesterol.
- The reading stays saved. "Ask your doctor what your target is" and all safety lines stay. The app says the reading isn't counted, never that it is fine.
- Preview and production builds refuse until the physician signs. RF-193 stays open until then.

**2a, the rules for workouts (Kataoka and Dr. Fatima, 27 Dec): team builds only**
- **Active minutes come from recorded workouts on both phones,** not from Apple's exercise minutes. They count only if they make the Activity result higher than it is without them. This replaces the earlier 28-day rule and changes scoring spec 6.1.
  - **Text for the Activity page, English signed:** "Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you."
  - **Trade-offs:** the score is more generous, and a few minutes may change nothing at first. A brisk walk that nobody recorded gives no active minutes, but still counts as steps.
- **A strength day needs at least 10 minutes of recorded strength that day,** added together. **Everyone gets the weekly strength question.** Recorded days show as information, and the person's own answer always wins, also when it is 0. A week without an answer and without a recorded strength day is "not answered", never 0.
- **State:** the scoring part is built in the branch `active-minutes` and is being changed to these rules. Halimat designs the strength line and the Activity page. **You see the pictures of both before we build them.**
- **Before anyone outside the team gets it:** the physician confirms that recorded workouts may only add points, and the 10 minutes.

**2j, the page that Health Connect opens (found by Halimat, 27 December).** Google requires it. Today Health Connect can open our app, but the page and its text don't exist. The specs call it the "rationale screen"; no plan or list had it.
- **How (Hirao):** a small Android page of its own, drawn natively, because Back must return to Health Connect and not to Hale. **A half-day trial comes first,** on Android 13 and 14.
- **Ready:** the English, Azerbaijani and Japanese texts, approved for meaning. The native review is still to come.
- **It waits for you:** your yes to the pictures, and to an Android emulator or phone. On 12 December you chose to test only on the iPhone simulator for now (decision 85).
- **2a doesn't wait for 2j.** Until the page is there, builds stay in the team. Once it is there, each new permission changes its text in the same pull request.
- **Latest:** before the first Android build for anyone outside the team.
- **Done means:** it opens from Health Connect on Android 13 and 14, also when Hale is closed, locked, offline or not signed in, and Back returns to Health Connect. Malik also checks this on real phones later.
- **Second part, before the first build for anyone outside the team:** the full privacy policy in the app, under that section, and a "Privacy policy" link above the tick box of the health agreement, on iPhone too ([spec](../design/other-screens.md#the-privacy-policy-before-the-health-agreement-separate-piece-later)). Preview and production builds must refuse while the text is missing; that check is part of this piece. **Gunduz, 1.5 days, during step 5** after 5a to 5d; Malik 0.5. It waits for the final policy text from the lawyers and the company details (founder items 4, g, 10 and a), then for Seima. We can build it before that with the draft.

**The score history fix in the separate session (RF-223): step 2 doesn't wait for it.** It changes no code in `core-scoring`. It has no date yet: it comes after the server restore fix (three PRs), sign-up and RF-226.
- **2e doesn't wait for the score history fix (Dr. Fatima, 27 December).** The old text promised that past scores stay when an item is turned off. Today, scores from up to 7 days back can still change. The new signed text says so: "What's already saved stays, but your recent scores may change." The old sentence can't be in any build before the fix is merged ([Connected data](../design/connected-data.md), [rulings, section 1](../compliance/rulings-2026-12-27.md)).
- **Shared files:** `apps/mobile/src/scoreSnapshots.ts`, `apps/mobile/src/hooks/useCheckIn.ts`, `packages/platform-storage/src/scoreSnapshotRepository.ts` and scoring spec section 8. Whoever needs to change one of these tells the other side first.
- **We tell that session when 2i is merged.** Its RF-223 test deletes the only weight, and 2i changes where a weight can come from.

**2d and 2b, the split (Hirao, 31 December; decision 101).** Each row is one pull request.

| Part | Contains | Who | Needs |
|---|---|---|---|
| A | Our own calendar for any date | Hirao builds, Sulaman and Halimat review | Nothing |
| B | Leave blood sugar out: switch, link, line in the list. No new score version, no database change | Sulaman | A |
| C1 | Blood pressure: server part | Gunduz | Nothing |
| C2 | Blood pressure: readers in both health adapters, asks for no permission | Gunduz | Nothing |
| C3 | Score rule: a reading without an answer is skipped | Gunduz | #606 |
| D1 | Blood pressure: phone storage, sync, export, deletion | Gunduz | #606, C1 live, C2, C3, free phone database slot |
| D2 | Blood pressure: the imported reading in the list and its page | Sulaman | A, B, D1 |
| E | Switch on: permission, policy lines, release check | Sulaman, Dr. Fatima | The physician's and counsel's signatures |

- **Off for everyone until E:** the app doesn't ask the phone for blood pressure, so no reading can come in. B stays in team builds until the physician has signed it.
- **The new line above the list** comes with D2 and shows when blood pressure is switched on or the list has a reading from a health app. A test in E refuses the switch without the line in all three languages ([ruling 6, point 5](../compliance/rulings-2026-12-27.md)).
- **D1 must also test** (after #606): an unanswered reading that arrives, is replaced or is deleted marks no past day; one answered on another phone counts from the day of the answer.

**2b, the storage rule (RF-39, HC4), accepted by Dr. Fatima on 27 December.** Blood pressure numbers from the health app stay on the phone that read them. The account gets the time, the person's answer about the doctor's target, the source and technical details; the server refuses the numbers. The full rule is in [architecture 5.3.7](../architecture/architecture.md), her conditions in [the rulings, sections 6 and 8](../compliance/rulings-2026-12-27.md).
- **Trade-off:** another phone, or a new one, can show an older reading without its numbers. If the first phone is lost, they are gone.
- A reading without an answer doesn't count. The latest answered one decides until it is 12 months old.
- The server needs a change because its table requires a value and accepts only typed or lab-photo readings.
- **Before anyone outside the team gets it:** the physician and counsel answer the questions in those rulings.

**2f, Dr. Fatima's ruling (26 Dec, updated 27 Dec): team builds only.** The words and all rules are in [her page](../compliance/alcohol-questions-2026-12-27.md).
- Preview and production builds refuse until three people have signed: the physician (limits and note), the mental-health advisor (tone) and counsel (licence). 2g builds the block for unsigned health rules; 2f adds the alcohol questions to it, with a test.
- Answers never change the score.
- Drinking on 6 or 7 days, a heavy day, "Not sure" or no answer: each blocks "An alcohol-free day" and shows the note on its focus page. The first two also show it on the Alcohol page. A usual amount that reaches the limit now counts as a heavy day.
- No answer removes a safeguard we already have. Team members may invent answers.

### Step 3: Progress and Extras

| PR | Work | Owner | Needs first |
|---|---|---|---|
| 3a | Progress chart and opening a past week | Sulaman | Halimat: full spec (four lines today) |
| 3b | Badges for Extras, and the setting that shows Extras on other days than Sunday | Sulaman | Halimat: spec and pictures, with the proposed rule below |
| 3c | Save activities and time with people. The server has no place for time with people yet | Gunduz: server. Sulaman: phone | Hirao: short design. Dr. Fatima checks that the AI agreement covers time with people. If its text must change, that goes in together with 4e, so people are asked again only once |
| 3d | Coming back on a new phone | Gunduz: server. Sulaman: phone | Hirao: short design |
| 3e | Source links, pregnancy line, drink pictures, **RF-203** | Sulaman | After 3c: both may change the weekly review. Dr. Fatima: links and line. Halimat: drink pictures |

**When a badge is earned (Kataoka's proposal, 1 January; the founder decides with the pictures):**
- Each of the seven Extras has one badge. It is earned the first time the person ticks that Extra in a week. The week is the same as in the weekly review. The tick is the person's own answer; we measure nothing.
- Home shows the badges of the last 7 days with the number of days ticked, and nothing when there are none (decision 108). An opened past week (3a) shows the badges of that week.
- Removing the tick removes the badge.
- No points, levels, streaks, reminders, congratulations or "missed" (PRD 6.4 and F11, decision 19).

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

**Dates of 1 January 2027.** Days are team days, one step after another, weekends included; day 1 is 2 January. The person sizes are what is left, in Hirao's plan days.

| Step | Left: Sulaman / Gunduz | Team days: likely / late | **Likely** | **Late** | Old: likely / late |
|---|---|---|---|---|---|
| 2. Health data and health numbers | 4.25 (0.5 of it, blood pressure, waits outside) / 0 | 3 / 6 | **Mon 4 Jan** | Thu 7 Jan | ~~2 Jan / 8 Jan~~ |
| 3. Progress and Extras | 9.25 / 2.5 | 5 / 9 | **Sat 9 Jan** | Sat 16 Jan | ~~5 Jan / 12 Jan~~ |
| 4. Subscriptions, stand-in store | 9.5 / 3 | 5 / 9 | **Thu 14 Jan** | Mon 25 Jan | ~~7 Jan / 16 Jan~~ |
| 5. Family | 23.25 / 13 | 13 / 24 | **Wed 27 Jan** | Thu 18 Feb | ~~25 Jan / 16 Feb~~ |
| 6. Lab photos | 3, during step 5 / 2 | 1 / 3 | **Thu 28 Jan** | Sun 21 Feb | ~~26 Jan / 17 Feb~~ |
| Findings (section 4) | about 5 / about 4; Hirao 3.5 | 4 / 7 | **Mon 1 Feb** | Sun 28 Feb | not counted before |
| Full check and fixes, ready for real phones | | 3 / 7 | **Thu 4 Feb** | **Sun 7 Mar** | ~~28 Jan / 23 Feb~~ |
| **Total** | | **34 / 65** | | | |

- **Basis (Hirao):** about 2.5 plan days a day for Sulaman and 1.6 for Gunduz, the pace of step 2, when much time went to the engineering audit. Late is about half that pace.
- **Why not 22 January (Sulaman):** 49.25 days plus about 5 for findings, at about 2.6 a day, is 21 days. That sum is right, but it covers one person. It leaves out waiting for Family's server and the full check.
- **Why I add nothing to Hirao's dates:** Malik's runs after steps 3 to 6 (2 days) and text recognition for lab photos (up to 1 day) aren't in them. But the findings are counted as 4 separate days, and part of them is fixed beside the features. I judge that these balance. If findings are fixed earlier, the steps end a little later and the end date stays.
- **Malik needs about 5 days before real phones, slow case 8:** catch-up run 1, runs after steps 3 to 6 together 2, full check 2. The 3 and 7 days of the last row also hold the fixes.
- **Not in the dates:** waiting for the founder's answers, signatures (advisors, lawyers, native reviewers), accounts, the hosted server, real AI reading, real purchases, part E of 2b, and Android runs. 2j runs beside the steps if the yes comes soon. I assume an answer about pictures on the same day; each extra day can move the end by a day. Also not in the sizes: the second part of 2j (RF-289, Gunduz, 1.5 days).
- **Next checkpoint:** after step 3, about Sat 9 January.

### Dates of 26 and 27 December (history, replaced on 1 January)

The size is in Hirao's estimated days, without the work added on 26 December. A step ends when the slower person is done. "Now" in this part means 27 December.

| Step | Size: Sulaman / Gunduz | Plan of 26 Dec: likely / late | **27 Dec, likely** | **27 Dec, late** |
|---|---|---|---|---|
| 1. Areas to add, language, reminders, profile, RF-210 | 15 / 2.75, plus RF-210 | Sat 2 Jan / Wed 6 Jan | **Done Sun 27 Dec** | |
| 2. Health data and health numbers | 17.25 / 9.25 | Thu 7 Jan / Fri 15 Jan | **Sat 2 Jan** | Fri 8 Jan |
| 3. Progress and Extras | 9.25 / 2.5 | Sat 9 Jan / Tue 19 Jan | **Tue 5 Jan** | Tue 12 Jan |
| 4. Subscriptions, stand-in store | 9.5 / 3 | Tue 12 Jan / Sat 23 Jan | **Thu 7 Jan** | Sat 16 Jan |
| 5. Family | 23.25 / 13 | Mon 25 Jan / Tue 16 Feb | **Mon 25 Jan**, not recalculated | Tue 16 Feb |
| 6. Lab photos | 3 during step 5 / 1 | Tue 26 Jan / Wed 17 Feb | **Tue 26 Jan**, not recalculated | Wed 17 Feb |
| Full check, ready for real phones: 3 days, or a week, from the day after Family | | Thu 28 Jan / Tue 23 Feb | **Thu 28 Jan**, not recalculated | Tue 23 Feb |

**Why steps 2 to 4 are earlier (27 December)**
- **What really happened:** step 1 was merged about 29 hours after it started, from 26 December, 11:46 to 27 December, 17:12. In that time Sulaman finished 15 of Hirao's estimated days and Gunduz 2.75 plus RF-210, which I count as 2.5. That is about 12 and 4 a day.
- **Likely** uses half of that pace for each person. **Late** started from a quarter; Hirao then made it 2 days later for steps 2, 3 and 4 (reasons below). I add one day per step for your answer on the pictures and for reviews. 1 January is off. These shares are my judgement.
- **Why not the full pace:** it is one step only. Step 2 also needs readers for two phone systems, and two scoring changes that can't run at the same time. The server restore fix shares the reviews and the phone's database with us.
- **The saved weight (2i) is new in step 2:** 1 day each for Gunduz and Sulaman. The build block now comes with 2g, which saves Sulaman 0.5. Step 2 grows from 17.25 to 17.75 days for Sulaman and from 7.75 to 8.75 for Gunduz. The likely date still holds, but only just: Gunduz's part sets it, and one slip makes it 3 January.
- **Blood pressure (2b) has a newer estimate (27 December):** Gunduz 2 days, Sulaman 2, Malik 0.5. I count Gunduz's reader (1 day) on top, because the new task list leaves it out. Then Gunduz has 3 instead of 2.5 and Sulaman 2 instead of 2.5. Step 2 becomes 17.25 days for Sulaman and 9.25 for Gunduz; Malik's testing is never in these sizes. **The dates stay for now,** but by the same method the likely one is now right on the edge of Sunday 3 January. Hirao confirmed this (27 December).
- **The page for Health Connect (2j) is new in step 2:** 2.5 days (Hirao's estimate). Hirao builds it, so Sulaman stays at 17.25 instead of 19.75. **No date moves,** because Gunduz's part sets the date: likely Sat 2 January, right on the edge of Sun 3 January. The risk is slower reviews. If your yes to Android testing comes late, 2j moves to step 3 and the rest of step 2 goes on. Its second part (Gunduz, 1.5 days, during step 5) isn't in the sizes.
- **Why the late dates moved (Hirao, 27 December):**
  - Gunduz's part alone already fills the slow case.
  - Not in the sizes: 2h (Hirao, 1.5 days), 2j (Hirao, 2.5, added after this check), the active minutes and strength rules (about 1 day), and Hirao's reviews for two sessions.
  - Changes to the phone's database go one at a time.
- **Step 2 doesn't wait for the score history fix** of the separate session, also not Connected data (2e), since its text changed on 27 December. The biggest risks now are Gunduz's part, which has no spare time, the restore fix, because 2i waits for it, and Sulaman's screens, which come one after another.
- **Checked again later on 27 December: the dates stay.** You approved the pictures the same day and 2h is built, which helps. But 2h and 2i aren't merged yet, so I don't move any date forward. If the restore fix isn't merged by Tue 29 December, 2i goes first with the next free number.
- **Family and later:** I correct those dates after step 2. Family is the largest and least certain step.

**Why the 26 December update was one day later (late: two), history**
- **What was really done on 26 December,** from 11:46 to 12:36: specs, signed texts and translations for step 1, the language screens, the logic of Areas to add, the alcohol points rule, the link fixes and the RF-210 design. That is much faster than the first plan assumed.
- **But only the link fixes are merged so far.** Earlier, checks took longer than building: look parts 4 and 5 took about 8 and 4.5 hours from start to merge, and for part 5 only about one hour of that was writing. So I don't count today's speed as a gain yet.
- **RF-210 is new and sits in the middle.** The reminders and the profile wait for it. Gunduz expects 2 to 3 hours without reviews; with four parts, reviews and tests I count one day, or two if it goes slowly. That is my judgement.
- **It could go faster.** If 1c and Areas to add are merged by Mon 28 December, step 1 can still be done by 31 December. I check the dates then.

Sizes come from the [estimates](launch-estimates-2026-12-23.md), the Family plan and Hirao's rough numbers of 26 December: review-day history (Sulaman 0.75), profile from the health app (Sulaman 0.75, Gunduz 0.75), the texts for 2g (Sulaman 0.5) and the build block for 2f and 2g (Sulaman 0.5; no longer needed, 2g has it). Hirao's own 2 days for 2g and Malik's testing come on top. Step 2 counts 2f (3 days); if it waits, those days come later.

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
- **New screens** may need more rounds than restyling did. Two specs aren't written yet: chart and badges.
- **Sizes:** badges, pounds and feet, and lab photos are rough estimates. So are Hirao's numbers of 26 December. Drink pictures, most open findings, 2h (Hirao, about 1.5 days) and the active minutes and strength rules (about 1 day) aren't in the sizes.
- **Family** is the least certain. Nobody has tried the family plan yet.
- **The final check** can find more than three days of fixes.

~~**Next checkpoint:** after step 2, about Sat 2 January.~~ Done on 1 January (top of this section).

## 4. Open findings

**59 open on 1 January** (286 rows at 71587726: 189 fixed, 18 partly). The places follow Hirao's sorting: what must be done before outsiders, before accounts, or before one feature. The five small pull requests close 12 and add 3 (RF-290, RF-291, RF-295), so about 50 stay open after them.

| When | Findings |
|---|---|
| **Now, in the separate session** | The five small pull requests: RF-203, RF-213, RF-220, RF-224, RF-230, RF-232, RF-243, RF-244, RF-260, RF-262, RF-274, RF-280 |
| **Now, first** | **RF-241 (Sulaman), before any new health permission.** RF-267 part 3 (Gunduz), before accounts |
| **Beside steps 2 and 3** | Hirao: RF-212 with RF-214, then RF-254 with RF-255 (about 3.5 days, late 6). Gunduz: RF-256, RF-258, RF-246. Sulaman: RF-240, RF-257 |
| **Step 3** | RF-215 (3e); RF-218 and RF-222 (small, and they help our age group); RF-221; RF-239 (Dr. Fatima's new English first, then Seima) |
| **Step 4** | RF-153, before any new notification; RF-172 (4e), before lab photos and real AI reading |
| **Step 5** | RF-110, RF-259, RF-271: before Family is used. While Sulaman waits for Family's server: RF-151, ~~RF-170~~, ~~RF-171~~ (built 2 Jan), RF-187. Gunduz, before accounts: RF-199, RF-268 |
| **Step 6, before the full check ends** | RF-188 (Sulaman): texts the screen reader misses. RF-275 (Gunduz). RF-200 (Gunduz), with a phone migration |
| **No code in the app** | RF-202: Hirao and Malik. RF-189 (Kataoka, Dr. Fatima): goes into the corrected lawyer files if ready, otherwise as an addition |
| **Waits for the founder or an advisor** | RF-193 (physician), RF-159 (two-step sign-in), RF-194 (email service), RF-195 (AI model) |
| **On real phones** | RF-185, RF-166, RF-163 |
| **Can wait** | RF-59 (native reviewer), RF-96 (package updates), RF-229 (before any screen can delete one day's check-in), RF-269, RF-273, RF-287, RF-288, RF-293 |
| **When their rows are merged** | RF-290, before accounts; RF-291 and RF-295, before outsiders |

Partly fixed and still needed before outsiders: RF-289, the privacy policy inside the app (second part of 2j).

## 5. What only you can decide

| | Question | I recommend | By |
|---|---|---|---|
| 1 | ~~Are the pictures for step 1 right?~~ | **Answered on 26 Dec: "Yes, build them"** (decision 93). One set per step follows | Done |
| 2 | ~~May we use our own three alcohol questions, and keep the monthly wellbeing questions off?~~ (Decision C) | **Answered on 27 Dec: "yes, build our own three questions, add it to memory"** (decision 97). Team builds only until the physician, the mental-health advisor and counsel have signed | Done |
| 3 | ~~Should a reading with "No" or "Not sure" about the doctor's target be left out of the score?~~ | **Answered on 27 Dec: "yes, leave them out for now, add memory so we do not forget it"** (decision 96). Team builds only until the physician signs. **One thing stays:** if an earlier "Yes" gave points, a newer "No" can still take those points away | Done |
| 4 | **Do we drop 1 February and 2 March,** and set new dates after the first real-phone test? (Decision D) | **Yes** | Mon 4 Jan |
| 5 | **May we remove three setup questions that nothing in the app uses?** Why you want to stay healthy, ~~how many days a week you eat vegetables, and whether you know your blood pressure~~ | **Two answered on 2 Jan: "Yes, remove both"** (decision 107): vegetables and blood pressure. Still open: why you want to stay healthy. I recommended: **Yes, remove all three.** Setup gets shorter, and we don't keep personal answers without a reason. What we lose: the personal "why" at the start. It can come back when a feature uses it. "Main focus" stays, because the app uses it | Wed 30 Dec, **overdue** |

I read decision 88 as your answer to A and B: Family, badges, charts, pounds and feet, drink pictures and lab photos all stay in Version 1. Tell me if that's wrong.

**To send (corrected on 1 January):**
- **Lawyer files: not yet.** Attachments A, B and D must be corrected first (Dr. Fatima; Hirao checks the facts). ~~Ready, by Mon 4 Jan.~~
- **Native-review package of 28 December:** send it now if it hasn't gone out, without batch 13 rows 23-30, then batch 22. We don't know whether it was sent.
- **Signing both advisors by 4 January still matters most:** about 6 weeks to the crisis sign-off, so about 15 February. ~~About four weeks.~~ It can run beside our work.

All open questions in order of urgency: [minutes of 1 January](../meetings/2027-01-01-status-meeting.md#what-only-you-can-decide-or-do-most-urgent-first).

## 6. What this does to the beta and the launch

- **The 1 February beta isn't possible.** Even on the likely dates, real phones start around 4 February (~~28 January~~). Allowing about two weeks for phone tests and fixes and one for the outside build, the beta starts **around 25 February at the earliest, or the end of March on the late dates** (~~18 February, mid-March~~). Those three weeks are my assumption.
- **It starts later still** if the advisors, lawyers, accounts or server aren't ready. As far as our list shows, none is signed or active. Without the signatures for 2f and 2g, no build for outsiders can be made at all.
- **The 2 March launch isn't possible.** The beta lasts at least 4 weeks and store review takes 2 to 3. On paper that gives about 8 April at the earliest (~~1 April~~). I still expect **late April to late June**, because purchases, the server and AI reading must first be tested with real people.
- **What we gain:** testers see a complete app. **What we risk:** health data, camera, notifications and screen readers meet a real phone late, so faults there also show up late.
