# Rulings, 2 January 2027: the step 3 designs and the release check

| | |
|---|---|
| By | The clinical and compliance advisor |
| For | [Four short designs for step 3](../architecture/step3-designs-2027-01-02.md), sections 1, 2, 3 and 5. Section 5 here is about step 1, workouts in the score |
| Status | For team builds. **(physician)**, **(mental-health advisor)** and **(counsel)** mark what must be confirmed before anyone outside the team. Not legal or medical advice |
| Basis | Read from the designs, the specs, the texts and the code named in them. Nothing was run |

## 1. 3c: activities and time with people

### 1.1 The AI agreement

**Yes to both.** It names time with people before version 1.0, and until that text is signed and in the app, the real reader doesn't ask for people. A new kind of data is a major change (compliance 3.3). Version 1.0 asks everyone anyway, so nobody is asked twice.

English, signed for team builds. AZ and JA by Seima, then my meaning check. **(counsel, with the rest of 1.0)**

| Key | New English |
|---|---|
| `aiConsent.what.body` | only what you send, to pick out foods, drinks, activities, time with people or the numbers on a lab report. For time with people, we save only "family", "friends" or "a call", never a name. It never judges your mood and never receives a recording of your voice. |
| `aiConsent.more.why.body` | so you can log a meal, a drink, an activity, time with people or a lab report in a few seconds. AI reading is optional; every log can also be made by tapping or typing. |

- The second sentence of `what.body` is true only with the build of 3c. Before that, it stays out.
- **The reader returns no name for a person,** only the kind. The prompt says so, and the app drops any text that comes back for such an item. The text that someone says or types can still contain a name; it is deleted after reading, as the agreement says.

### 1.2 Does the health agreement cover it?

**Not clearly enough.** The box says "to calculate my score", and the page says "We use it only to build your score and suggestions." But time with people and all activities except strength give no points. Saving them only to show them is a second purpose (GDPR Art. 5(1)(b); Art. 9(2)(a) asks for consent to specific purposes).

- **Team builds:** acceptable, because the texts are test versions.
- **Before version 1.0:** the health agreement names it. Proposal for counsel, in every market:

| Key | Proposed English |
|---|---|
| `onboarding.consent.checkbox.*` | I agree that {app} may process my health information to calculate my score and to show me what I log. |
| `onboarding.consent.pointUse` | We use it only to build your score and suggestions, and to show you what you log. |
| `me.privacy.healthDataHelper` | Used only to build your score and suggestions, and to show you what you log. |

**"Family", "friends" or "a call" is acceptable without naming anyone.** We treat it as health data, because it stands next to mood and wellbeing. The app draws no conclusion from it.

### 1.3 Conditions for saving

1. **`source` (tap or voice) isn't saved,** unless Hirao names a use for it. Nothing in the design uses it (data minimisation). The `activities` table on the server requires it today, so its migration changes too.
2. **Every saved row can be seen and deleted.** With a list of 4 weeks, older rows would stay for years where nobody can reach them. So the list shows all rows, for example with "Show earlier". The other way is an end date for old rows; then the texts in 1.4 change first.
3. The review line only informs: "You logged time with people on 3 days." (changed from "You logged this on 3 days", 2 Jan 2027). It shows only from 1 day, never "only", never "0 days", no comparison, and the weekly question stays unanswered until the person answers it.
4. No message, notification or idea reacts to little time with people.
5. The two sections are offered only with a valid health agreement, checked again inside the save, as designed.

**Deletes after a "no" (Dr. Fatima, 2 January 2027, added with the server part):** yes, deleting a single log also goes through after a "no" to the health agreement. Withdrawing consent must never stop someone from deleting (GDPR Art. 7(3) and 17). The server then empties the row and stores nothing new about health. New and changed logs still need a valid agreement. Counsel confirms the words before version 1.0. The other health tables need the same decision before anyone outside the team uses the app (RF-334).

### 1.4 Data list, privacy policy and store forms

**Data list (compliance 3.4),** in the pull request that saves them:

> | Activities the person logs (`activities`): the day, the kind (walk, cycling, housework, gardening, swimming, strength, other) and the minutes, if given. No name, no sentence, no time of day. Health data | User, by tapping or with AI reading; only what the person confirms | Phone + EU backend | Yes, only with a valid health agreement. Never for buddies or AI | Until the person deletes the log, their health information or their account (timing as for the sleep times above). Turning health off keeps them, unused. In both parts of the export |
> | Time with people the person logs (`people_time`): the day and the kind (family, friends, a call). No name, no sentence, not how long. Treated as health data | The same | Phone + EU backend | The same | The same |

**Privacy policy, general part** (not the Health Connect page, because this isn't read from there). English, signed for team builds:

> **Activities and time with people you log:** we save the day, the kind and, for an activity, the minutes if you give them. For time with people, the kind is only "family", "friends" or "a call". We never save who it was. We use this to show you what you've logged. Days with strength exercise can also count in your score. You can delete each one in {app}.

"Days with strength exercise…" comes in with pull request 4. The delete screen already says "Meals, activities and extras you logged" (`deleted.logs`). It becomes **"Meals, activities, time with people and extras you logged"** in the pull request that saves them.

**Store forms,** for the person who fills them in. The names of the categories must be checked in the form itself **(verify)**:

| | Activities | Time with people |
|---|---|---|
| Apple, privacy details | Health and Fitness: fitness | User content: other user content |
| Google, Data safety | Health and fitness: fitness info | App activity: other user-generated content |
| Both | Collected, linked to the person, for how the app works, optional, can be deleted. Not for tracking, ads or analytics | The same |

What is sent to the AI company is declared with AI reading.

### 1.5 The 10 minutes for a logged strength day

**Right: the same 10 minutes as for recorded strength.** It is my judgement, not from a guideline **(physician, with 2a)**.

- Several logged strength activities on one day are added together.
- **Logged and recorded minutes are never added to each other,** because they can be the same exercise. The day counts if one of the two alone reaches 10.
- Without minutes it is saved, but is never a strength day. Nobody guesses the minutes, also not the AI.
- The person's own weekly answer wins, also 0.
- **For the physician:** a week with one logged strength day and no answer counts as 1 day. The person may have done more, so the area can be a little too low until they answer.

## 2. 3d: coming back on a new phone

**May the same agreement text be used? Yes.** It is the same agreement, for the same purpose. Asking again on this phone is fair, because health information is about to be downloaded to it. Conditions:

1. **The text is the one for the country in the account,** not for the region setting of the new phone.
2. Nothing is ticked beforehand, and the page never says that the person "only has to confirm".
3. If the agreement has changed since the last yes, the existing text for that case shows instead of the first line below.
4. **Leaving the page stores no answer.** Going back, closing the app or losing the connection is never a "no".

**Must the page say what "Continue without agreeing" does on the other phones? Yes.** Someone could think it is only about this phone, and would then lose the score on a phone they use every day. English, signed for team builds **(counsel, with the agreement)**:

| Key | English | When |
|---|---|---|
| `healthConsent.returning.intro` | You've agreed to this before. We ask again before we download your information to this phone. | Only when the app has read that the account's latest answer is a valid yes |
| `healthConsent.returning.declineNote` | "Continue without agreeing" turns off your health information on your other phones too, and AI reading if it's on. What you've already saved isn't deleted. To answer later, close the app. | Signed in, unless the app has read that the latest answer is already "no". Also when it couldn't read the answer |

- The note stands above the buttons, as plain text and not as a warning. The words in quotation marks are always the button's own words.
- "To answer later, close the app" is true only if the page opens again at the next start (condition 4). A test checks this.
- When Family is on (F10), the note also needs a line about sharing, as in "Turn off use of your health information?".

**One thing the order must ensure:** the app asks for access to the health app before the download. **It may not read, use or save anything from the health app until it knows when the account last deleted its health information.** Otherwise deleted days could come back (compliance 3.3, F15 checklist, item 1). Please add a test: health information deleted yesterday, new phone, health app with 30 days of data.

**Also:**
- "Getting your information" must not promise everything, because some things don't come back.
- Need help works on every one of these pages, also offline. It uses the phone's region until the person chooses a country.

## 3. RF-212: the mark "filled in from a log"

**Two steps.** RF-212 builds the mark on the phone only (3.1). RF-267 part 3 then also sends it (3.2), before anyone outside the team can have an account.

### 3.1 RF-212: on the phone only

**May it stay out of the export? Yes for team builds (counsel, with L9), until 3.2 is built.** The number of drinks itself is in the export. The mark only says how the app got it. Unlike "Sleep times removed", it never leaves the phone, which makes it easier to accept. Row for the data list:

> | "Filled in from a log" mark for the day's number of drinks (`checkins.drinks_from_log`: yes or empty; no amount, no time). Health data | The phone, when a confirmed log fills in the number | Phone only (encrypted database), on that day's check-in | No. Never sent | Until the person taps an answer for that day, another phone's number replaces it, or the check-in, the health information or the account is deleted, or the person signs out. Not in the export **(counsel: L9)** |

**Is the limit with two phones acceptable? Yes.** The morning card shows only on the phone with the log. The number is one the person confirmed, and it leaves the 7 days within a week.

**A second limit, confirmed by Hirao from the code (not run):** a phone that downloads the number doesn't have the mark, so it treats the number as the person's own. A drink logged on that phone then doesn't raise the day's number. Too few drinks count, and Alcohol can get too many points. This is so today too. Acceptable for team builds only; 3.2 solves it.

The rest of the design matches [step 1 ruling 5.10](step1-rulings-2026-12-26.md#510-logged-drinks-after-no-or-rarely-rf-211-26-dec). RF-214: nothing new.

### 3.2 RF-267 part 3: send the mark too

**Ruling: (a), send the mark.** It must be built before anyone outside the team can have an account. Accepting the limit for Version 1 is not enough: the person logged the drink, the app leaves it out without saying so, and the error always makes Alcohol look better. One yes or empty is little data for a correct number (GDPR Art. 5(1)(c) and (d)).

**Conditions**
1. **The mark travels with its number.** Both are sent, stored, replaced and cleared together. If the mark doesn't arrive, for example from an older app, the number counts as the person's own answer. An old mark never stays next to a new number.
2. **The person's own answer wins on every phone.** So a tap on the same number must now be sent too. In RF-212 it isn't; without this, a log on the other phone could still change an answer that the person gave. **Accepted for Version 1 (physician, with the limit below):** this holds on a phone only once it has that answer, so if the person taps "None" or a lower number on one phone and logs a drink on the other before it has downloaded that answer, the higher number stays with its mark, and the next answer the person taps wins again. **Also accepted for Version 1 (physician):** if the person taps the number that phone B already shows, after phone A has changed it and before B has downloaded that, A's number stays until the next tap on B. A's number also came from the person, as an answer or a confirmed log, and B shows it after the sync, so it can be corrected. I expect this to be rare (not measured). Unlike the case before, A's number can be the lower one, so Alcohol can get too many points. **Exception: if A's new number came from a log and is equal or lower, the tap on B wins,** whichever phone syncs first, because it is the person's own answer. Example: both phones show 3 from a log. On A the person clears it and logs 2; on B they tap 3. The result is 3, as their own answer, without the mark.
3. **Every logged drink counts once.** The second phone adds only its own new log to a downloaded number that has the mark, also when it syncs again or the first phone logs another drink. Deleting a log takes away only that log.
4. The mark is sent only with a valid health agreement, and only between the server and the person's own phones. Never to buddies or the AI.
5. The morning card "Alcohol yesterday" may then show on every phone that has the mark.

**Limit that stays:** if both phones log before they sync, the higher number stays, not the sum. Acceptable for Version 1 **(physician, with the other drink rules)**, because I expect it to be rare (not measured) and the person can correct the number that day and, with the mark, the next morning. **The same limit, one more case for the physician:** both phones show 2, each adds a drink before they sync, and both send 3. It stays 3 instead of 4, so Alcohol can get too many points.

**An own answer on one phone, a log on the other, and neither has the other's yet** (for RF-312 and RF-267 part 3; the case in condition 2):
- **Drinks: the higher number stays, whichever phone syncs first.** If that is the log's number, it keeps its mark, so "Alcohol yesterday" shows it the next morning and it can be corrected. If the log's number is equal or lower, the own answer stays, without the mark. Once the person has seen the log's number and taps another, or the phone with the log already had the own answer, the own answer wins. No extra message.
- **Food: as on one phone.** The log's good groups are added ("None of these" gives way), and a logged group we limit sets "Yes", also over a "No". A phone adds only the groups of its new log, once, never its whole older list, so that a group the person removed doesn't come back.

**Four more limits, named by Hirao, accepted for Version 1 (1, 2 and 4: physician, with the other drink and food rules; 3: mental-health advisor).** I expect all four to be rare (not measured):
1. **A lost reply.** If the server's reply is lost, and the person corrects that day on the other phone before this phone tries again, the second try can bring back a food group or the higher number. So "once" isn't fully guaranteed. The number shows the next morning if it has its mark; a food group doesn't, but can be corrected in the check-in that day. A second try never adds the same drinks again, and never brings anything back after "Delete my health information" (tests).
2. **Food depends on the order.** An own food answer that arrives after the log replaces the log's groups in the check-in. The meal stays in the food log. The Food result can then be a little too high or too low.
3. **Mood and its tags always go together** (RF-312, part 1). If the person changes only a tag on a phone that still shows an older mood, that older mood replaces the newer one from the other phone. Sending the tags alone would be worse: a tag given for one mood would stand under another. The person saw the older mood when they tapped the tag, and can correct it that day. Mood trend can be a little too high or too low.
4. **A number cleared and a new log before the sync.** The day shows 3 drinks from phone A. On phone B the person clears that number and logs 1 drink before B has synced. The account then keeps 3, not 1. So the number is too high, never too low, and Alcohol can get too few points. After the sync, B shows the 3 and the person can correct it that day.

**One more limit, accepted for team builds only:**

5. **After our server was restored from a backup, newer answers of one day can be lost.** Only if all of this comes together: the backup lacks newer answers for a day that the other phone had already sent, this phone has a waiting change for the same day, and this phone syncs first. Then its version of the day stays, and the other phone's newer answers for that day are lost: mood, food, sleep, drinks or Done. If the other phone syncs first, both stay. This describes check-ins. **For the profile, the weekly answers, the health number settings and the tobacco answers it is worse:** the phone with a waiting change sends its whole row as new, so newer answers are lost also with the whole old database, and whichever phone is back first. An answer that the person removed can come back in the same way (below). This isn't new: every waiting change in a check-in has this limit today. The result can be too high or too low, and the person isn't told.
   - **Before accounts open to anyone outside the team,** the server fix is built, or the founder and the tech lead decide in writing to open without it (a ticket, P2). I recommend the fix: losing people's answers after an emergency is what a restore should prevent (GDPR Art. 5(1)(f) and 32(1)(c)). **(counsel, if it stays open)**
   - Without the fix, the restore instructions name this limit, and after a restore people are told that recent answers may be missing.
   - **Removed answers can come back (found by Gunduz and Hirao, 2 Jan 2027).** Shown on the simulated server for sleep times and mood (`serverRestore.test.ts`, "LIMIT until RF-320"), and for the profile with a temporary test there (a removed height came back); for the weekly answers, the health number settings and the tobacco answers by reading only. **In a check-in** it happens only if the table was left out of the restore, because the old database couldn't be read. **In the other four** it also happens with the whole old database, whichever phone is back first. Example for a check-in: the person removed the sleep times or the mood of a day on one phone, and the backup doesn't know that. The other phone hasn't heard of it and has any waiting change for that day. If it comes back first after a restore, the removed answer is there again, without a message. For this, the phone doesn't need old sleep times that it never sent. If it does still hold some (from an early app version, after a server rollback, or when two phones made the same day), the same can happen without any change by the person. **Accepted for team builds only,** because nobody has an account and there is no hosted server yet.
   - **This must be fixed before accounts open, for every answer a person can remove: sleep times, mood, food, drinks and all others, also in the weekly answers, the profile, the health number settings and the tobacco answers. A written decision can't replace it,** because a deletion must stay a deletion (GDPR Art. 5(1)(d) and 17). It is fixed only when both parts of RF-320 are built: the first step on the server doesn't stop it, only the second, with which the server knows which answers changed and the phone no longer sends those four tables as a new whole row. The decision above can cover only newer answers that are lost, for example a changed mood.
   - **The night in choice 2 of [architecture 5.3.12, section 14, PR 2](../architecture/architecture.md)** is possible only on a team phone with a change that has waited since before phone migration 32 (Hirao, by reading). It needs no code if, before accounts open, every team phone is brought up to date as the release check says, and no older build ever goes outside the team.
   - **The other ways in architecture 5.3.12, section 11.** The ones below exist only when a table was left out. The rule, for every table: **if a phone that knows about the removal comes back, also as the last one, the removal must win in the end. If neither a phone that comes back nor a database knows about it, no code can know it either, and that stays as a limit of an emergency.**
     - **Must be fixed before accounts open, with RF-320:** a removed night that comes back through a third phone, because the phone that removed it does come back. If the second part of RF-320 doesn't solve it, Gunduz brings it back to me before accounts open.
     - **Closed by the line about team phones:** a night cleared by an app from before the mark, and the night in choice 2.
     - **Accepted as a limit of an emergency, also for Version 1 (counsel, with the restore plan):** a deleted weight, or any other deleted or removed answer, when no phone that knows about it comes back. Until such a phone is back, the value can also count in the score. Conditions: the whole old database is used whenever it can be read; the founder decides before the server opens, after contact with counsel; the people it may concern are told before or at opening that an answer they deleted may be back and how to delete it again; and deleting it again works as always.

**And one that is accepted for Version 1 (physician, with the other drink rules):**

6. **Several changes on one phone while a tap waits on the other.** Phone A answers 1 and syncs, then clears it, logs 2 and syncs, while a tap on the old 3 still waits on phone B. If B syncs last, the result is 3; if B syncs before A's last change, it is 2. The same can happen after a lost reply (as in limit 1): B's tap on 3 arrived, A then cleared it and logged 2, and B sends its tap again, so the day shows 3 instead of 2. Also covered: both phones show the person's own answer, for example 3; on A they clear or lower it, and on B they clear it and log a drink, which gives a lower number from the log. Which of the two counts can then depend on which phone syncs first, so Alcohol can get too many or too few points. In all these cases, both changes came from the person, and they can correct it that day. I expect this to be very rare (not measured).

**Data list (compliance 3.4).** This row replaces the one in 3.1, in the pull request that sends the mark:

> | "Filled in from a log" mark for the day's number of drinks (`checkins.drinks_from_log`: yes or empty; no amount, no time; RF-212, RF-267). Health data | The phone, when a confirmed log fills in the number | Phone (encrypted database) + EU backend, on that day's check-in | Yes, between the server and the person's own phones only, with a valid health agreement. Never for buddies or AI | Until the person taps an answer for that day, a number without the mark replaces it, or the check-in, the health information or the account is deleted (timing as for the sleep times above). Signing out removes it from this phone. In both parts of the export |

**Export: yes, in both parts,** from the same pull request. Once it is in the account, "it never leaves the phone" is no longer a reason to leave it out, and "More than one phone logged this day" is in the export too. So this mark needs no question to counsel under L9.

**The number shown before a change (`drinks_seen`): it may stay out of the phone's export,** for team builds **(counsel: L9)**. The phone needs it only to compare. The number that counts is in the phone's part of the export, and the one in the account is in the server's part. "As on the server" is not the reason: the server never stores it, the phone does. It is health data, so every delete removes it. Row for the data list, in the same pull request:

> | The number of drinks the phone was showing before a change that isn't sent yet (`drinks_seen`: a number, or "none"; RF-267). Only so that the account can tell a correction from an old number. Health data | The phone, when the person or a log changes that day's number of drinks | Phone (encrypted database), with the waiting change. The server compares it and doesn't store it. With the waiting change the phone also keeps the time the server last saved that day's check-in, needed only after the server was restored from a backup; it goes at the same moments. | Yes, with that change, again only if the server's answer was lost, only with a valid health agreement. Never for buddies or AI | On the phone until the server has accepted the change. If the person or a log changes the day again while it is being sent, the number that was sent takes its place until that change is accepted too. While health information is off or there is no connection, that can take long; it stays unused until then. Earlier when the check-in, the health information or the account is deleted, or the person signs out. Not in the export **(counsel: L9)** |

**Agreement and other texts**
- **Health agreement: no change, and nobody is asked again.** It is the same kind of data (the check-in) for the same purpose (the score).
- **Privacy policy, general part,** next to the check-in answers. English, signed for team builds **(counsel, with the policy)**: "If a drink you logged filled in your number of drinks for a day, we also save that the number came from a log."
- **Delete screen and store forms: no change.** The mark is part of the check-in and is deleted with it.

**Tests:** 2 drinks logged on phone A, downloaded on B, 1 logged on B: 3 on both phones, also after more syncs. The person taps "2" on A, then logs 1 on B: stays 2. A number from an app without the mark: a log doesn't change it. Health information off: nothing is sent. Each delete, and both parts of the export.

## 4. The release check: the 17 missing items

**All 17 belong on the list.** Four need a change (5, 9, 10 and 12), and three a small addition (11, 15 and 17).

| # | Answer |
|---|---|
| 1 to 4, 6 to 8, 13, 14, 16 | Right, and the right person |
| **5** | **Only the physician** signs. "The founder if a value changes" is a rule for later, not a signature that is missing |
| **9** | **Add counsel.** The extra window at very high and very low typed numbers must stay outside the medical device rules ([health numbers ruling](health-numbers-ruling-2026-12-05.md)) |
| **10** | Item 11 is right. **The second half (item 13, a reading from the health app without an answer) moves to "added by the pull request that switches it on",** because nothing imports such a reading yet |
| 11 | Right. Add: the quit plan for people who only vape, and the points after quitting (advisor brief, item 5) |
| **12** | **Too wide to sign.** Two entries: food groups and salt (item 6); sleep regularity (item 9). Then one entry "every other provisional value, levels included", which names the config version the physician has read (brief D1 and D2). The VO2 max table comes with the pull request that reads VO2 max |
| 15 | Right. A crisis line that isn't verified doesn't show, so it doesn't block a build; the page and its test cases do |
| 17 | Right. **Only counsel signs;** Kataoka makes the proposal |

**Missing, please add**

| # | What | Who must sign |
|---|---|---|
| 18 | The app's intended purpose: a wellness app and not a medical device, in each market | Counsel |
| 19 | Birth year, sex and height may be asked without the health agreement ([31 December](rulings-2026-12-31-setup-profile.md)) | Counsel |
| 20 | The English health wording as a whole (brief D3), and the safety notes (D4) | Physician and mental-health advisor, each for their part |
| 21 | The tone of the quit plan, slips included, and of the mood texts | Mental-health advisor |
| 22 | The pregnancy line on Body and Activity (compliance 6.2). Planned in 3e, not in the app yet | The fix, then the physician |
| 23 | Which workouts count as strength, for example not yoga or Pilates. Add it to the existing 2a entry | Physician |
| 24 | The purpose "to show me what I log" in the health agreement (1.2). Added by 3c | Counsel |
| 25 | The text about the other phones (2). Added by 3d | Counsel |
| 26 | Extras: whether "Sauna" and "Water goal" need a safety line ([Extras](../design/home-and-pillars.md#extras-badges-and-the-setting)) | Physician |

**Not a signature, but a check:** WHO-5 is off in all three languages today and must stay off until WHO has given written permission. I found nothing in the release folder that refuses a build with WHO-5 on. Hirao, please add it.

**The list at the end of section 5** ("added by the pull request that switches them on") is right. Add the moved half of 10, and for the strength days of 3c the week with one logged day (1.5).

## 5. Recorded strength from before setup (step 1, decision 104)

**Question (Sulaman):** may recorded strength exercise from the weeks before the person set up the app count? As built it does, up to 4 weeks back.

**Ruling: no.** A week counts from recordings only if the person could also be asked about it. So **the first week that may count is the one that ends on the person's first weekly review day** (`firstReviewDayFor`, from day 3 after setup). The days of that week before setup may count too, because the review asks about the whole week and the person's own answer wins.

**Why**
1. **The first score could mislead.** A week without recorded strength is left out, never 0. After setup, the person can correct that with an answer. For the weeks before setup nobody asks, so only the good weeks would count. Example: one strength day in each of 2 weeks and none in the other 2 gives 1 day a week (1.5 points); the true average is half a day (0.75).
2. **Fairness.** Without a watch, Fitness and strength starts at the first review at the earliest: the setup answer is one week, the first review the second. With this rule it is the same for everybody.
3. **The health agreement isn't the obstacle.** It covers what the app reads after the "yes", also data about earlier days, for the same purpose (the score). Steps and sleep from the days before setup count already, and the Health Connect page says "at most the last 31 days". The Apple Health part of the policy needs the same sentence. **(counsel, with the agreement)**

**Conditions**
- **A first "yes" to the health agreement after setup:** count from that day instead of the setup day. A new "yes" to a changed text doesn't start it again.
- **Health information turned off for a time, then a new "yes" (Sulaman):** the count doesn't start again, but **a week whose review day fell between the "no" and the new "yes" doesn't count from recordings.**
  - **Reading those days is allowed,** as for steps and sleep today: nothing is read during the "no", and after the new "yes" the app reads back over its usual days, with only "Delete my health information" as a limit. This differs from the check-ins of RF-250, which the app itself saves during the "no". **(counsel, with the same questions: EU Q29, Japan Q24, Azerbaijan Q17(c); the agreement should say that earlier days are used too)**
  - **The weeks stay out because of the score, not the agreement.** The weekly review is paused during the "no", so nobody is asked about them, and only the good weeks would count (reason 1 above). Steps, sleep and active minutes don't have this problem and stay as they are.
  - The week in which the person says "yes" again counts as a whole, because its review asks about it. The person's own answer counts for every week. No new strength day is saved for a week that stays out. Days saved before stay until day 49, unused as long as their week stays out. Every delete still removes them, and a saved day is still corrected while it can be read, once health information is on again (conditions 3, 5, 6 and 8 of the [workouts ruling, section 2](rulings-2027-01-02-workouts-in-the-score.md#2-strength-days)).
  - **Named limit, accepted for Version 1 (counsel, with the questions above):** a second phone that was offline and hasn't heard of the "no" and the new "yes" sees no gap. Until it syncs, it can save strength days and count a week that should stay out, as it also still reads steps and sleep. From the sync on, the rule applies there too, and the days it saved stay unused like the others. Scores it already saved for past days may keep those points; Hirao is checking whether they are worked out again, and both are acceptable.
  - **The review day itself:** what counts is the answer in force at the end of that check-in day (04:00). A "no" on the review day takes the week out; a "yes" on that day keeps it in, because its review can still ask. With both on one day, the later answer counts.
  - **Named limit, accepted for Version 1 (physician; counsel, with the questions above): a pause without a "no".** When the agreement must be asked again, after a change of country or of its text, the phone keeps no start of that pause. So weeks reviewed in it can count from recordings, although nobody was asked about them. The result can be too high, for the reason in 1 above. It ends by itself, because only the last 4 weeks count, and the person's own answer still wins for every week that has one. I expect such pauses to be rare and mostly short (not measured). A "no" given in the pause counts from that day on. **Look at this again before a new major text of the agreement goes to people outside the team,** because it pauses everyone at once.
  - **Test** (review day Sunday): "no" on Monday 1 February, "yes" on Wednesday 24 February. Recorded strength in the weeks that end on 7, 14 and 21 February doesn't count. The weeks that end on 31 January and 28 February can count.
- **Setup day not known:** the first check-in day, as in scoring spec 5. On a new phone: the setup day the app knows for the account, otherwise that phone's own. That can only make it start later.
- **The setup answer** stays as it is: one answered week. Recordings never add to it or replace it.
- **Someone who connects a watch later** may count the recorded weeks since their first review day at once, because they were asked about those weeks.
- **Saved strength days** (the next pull request): no row for a day before the first week that may count. We don't need it (GDPR Art. 5(1)(c)).
- **Active minutes don't change.** They need 7 full days, can only raise the result, and use the same days as steps.

**Tests** (review day Sunday, setup on Wednesday 6 January): strength recorded in each of the 4 weeks before, setup answer "1": Fitness and strength isn't measured on 6 January. On Sunday 10 January with strength recorded that week and no answer: measured, from 2 weeks. The same with the answer 0: that week is 0. Setup answer "Not sure": not measured on 10 January. Setup on a Saturday: the week that ends the next day doesn't count from recordings.

### 5.1 The scoring spec in Sulaman's branch

**6.1, 6.4 and 8.1 match my [ruling of 2 January](rulings-2027-01-02-workouts-in-the-score.md), and so do the cases in 12.** I read them; I ran nothing. Please add:

| Where | What |
|---|---|
| 6.4, and "Strength days" in the table of 5 | The start from this section |
| 12 | The past days of 8.1 have no case yet: each row of the table in my ruling, the three limits, late steps that raise a past result, and two phones with different strength days. Also the tests above |
| 13, item 15 | Two points the physician must confirm are missing: a past day may keep points from workouts that no longer come back, and a saved strength day may count until its week leaves the 4 weeks. Also the start from this section |

## 6. Six text questions after the meaning check of batches 47 to 50

English signed for team builds. AZ and JA: meaning checked for team builds, not native approval.

| # | Key | Decision | Exact text |
|---|---|---|---|
| 1 | `weeklyReview.week.stepsDays` | English signed. AZ approved. JA stays; it says "or more" already | EN: `{steps} steps or more on {count} of 7 days` · AZ: `7 gündən {count} gün: {steps} və ya daha çox addım` |
| 2 | `checkIn.food.healthyOils` | English changed and signed. "Canola" is the everyday word in the US, Canada and Australia. The claim "healthy" goes too. AZ and JA stay as corrected | EN: `Olive, rapeseed (canola) or sesame oil` |
| 2 | `pillar.food.goodGroups.help` | The same. "And" keeps the three oils together as one group | EN: `Vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, and olive, rapeseed (canola) or sesame oil` |
| 3 | `focusIdea.fitness.gardening` | JA approved. English and AZ say "heavy" already | JA: `2日、力のいる畑仕事や土を掘る作業をする` |
| 4 | `pillar.sleep.regularity.help` | AZ approved. It now matches "Yuxuya getmə vaxtı" in the check-in | AZ: `Təxminən eyni vaxtda yuxuya getmək və oyanmaq` |
| 6 | `checkIn.extras.mindful` | One word in each language. AZ keeps "Sakit dəqiqələr": "Meditasiya" is narrower, and the focus idea says "sakit dəqiqə" too. JA keeps 「心を落ち着ける時間」: plainer than 「マインドフルネス」 for people aged 40 to 80 | AZ: `Sakit dəqiqələr` · JA: `心を落ち着ける時間` |

- **6, what stays:** `pillar.mood.practice.help` has these words already. `pillar.mood.practice.name` (JA 「心を整える時間」) is the heading for any practice, so it stays. The badge uses the same word. Nothing may say that these minutes treat or prevent anything.
- **2, length:** the chip is much longer now. Halimat checks it at 200% text. Tests and help texts that name "Healthy oils" change with it.

**5. "Çoban salatı": change it now.** The rule: **the salad gives vegetables only. An oil counts only if the dish's name says olive, rapeseed or sesame oil, or the person adds the oil.** "Salad with olive oil" stays as it is.
- Why now: the score counts only these three oils (scoring spec 6.2), and this salad is usually dressed with sunflower or olive oil, sometimes with none. The app must not give points for a guess. The labelling guide has the same gap for Azerbaijan ("Salad visibly dressed with oil"): an oil that can't be recognised doesn't count. Gunduz, please correct it.
- Logs that people have saved and confirmed don't change.
- If the physician says that sunflower oil counts (spec 13, item 6), the spec, the texts in all three languages, the guide and this dish are looked at again together.

## 7. Profile card: the four "answered" marks (decision 105)

**The new row in compliance 3.4 is right.** It matches decisions 4 to 6 in [profile.md, section 10](../design/profile.md#10-details-found-in-the-health-app-2a), and the code I read: the mark holds only the word "answered", and has the class `health`, which "Delete my health information" removes. Two small additions in the same pull request:
- In the row: "Built, not switched on", as in the blood pressure rows.
- In the row "Sync internals": add `profile.fromHealth.*` to its list of `health` marks.

**May the marks stay out of the export? Yes for team builds (counsel, with L9).** They say only that the person answered the card, not what was found or chosen. A saved value is in the export from the profile. If counsel says no, the export gets one line for each mark.

## 8. Weekly review: asking a person who drinks about days without a drinks answer (P3, later)

**Yes, the proposal is all right for an alcohol question.** Alcohol needs 4 answered days (scoring spec 5), so the question has a use, and answering stays optional. It also makes the result fairer: if only logged drinks fill in the answer, the days with "None" are missing.

**Conditions**
1. Only for someone who answered "Yes" to alcohol in setup or Profile, and only with a valid health agreement. "No or rarely" stays as it is (RF-211).
2. The limit is the scoring setting (`minimumData.alcoholDaysAnswered`, 4 today), not a second number.
3. **On a day listed only for this reason, only Alcohol is asked.** Food is asked only while the rule for half-answered food days itself lists that day; once the week has its 3 food days, it isn't asked (made clearer by Dr. Fatima, 2 January 2027).
4. Existing texts only. The step never says why it shows, how many answers are missing, or that Alcohol isn't measured. Nothing is chosen beforehand, and an empty day is never saved as "None".
5. A number that a log filled in counts as an answer here, so that day isn't listed. The morning card is the place to correct it.
6. No notification, and no comment on the number.

Remembering up to 6 days back is less exact than answering the same day. That is so today too, with fewer than 4 check-in days. **(physician, with the other drink rules)**
