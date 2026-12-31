# Rulings for step 1 of the feature plan, 26 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| Covers | 1. Areas to add. 2. Reminder settings (NT7). 3. Profile: limits, "Hide my weight numbers", deleting a weight. 5. Second round: tobacco, alcohol, meal photos, and Halimat's [texts](../design/step1-2026-12-26/texts.md) |
| Builds on | [Home, A1-A6](../design/home-and-pillars.md#areas-to-add-build-spec), [NT7](../design/notifications.md#me--notifications-nt7-build-spec), [compliance 6.3](compliance.md#63-eating-disorders-and-weight), [scoring spec 6.9](../scoring/scoring-spec.md) |
| Basis | Read from the specs and the code. Nothing was run |
| Status | English for the build. **(physician)** and **(counsel)** mark what must be confirmed before anyone outside the team uses it |

**This is guidance, not legal or medical advice.**

## 1. Areas to add: signed

The open line, `areasToAdd.line.labTest`, is **signed as written**: "From a recent blood test, if you have one." It doesn't tell anyone to get a test.

The other new lines in A6 are signed too: `home.areasToAdd.title`, `areasToAdd.title`, `areasToAdd.fillingIn` (replaced in [5.5](#55-the-texts)), `areasToAdd.empty`, `areasToAdd.needValue`, `common.save`. `areasToAdd.line.bloodPressure` was already my wording.

**One line changes.** `pillar.detail.gapExpired`: "Last added {monthYear}. **You can add a new one.**" (was "Add a new one."). It also shows for weight, where an instruction is too strong. Health numbers keep their own line, signed on 12 Dec. The AZ and JA drafts change with it.

**Rules for the build**
- **With "Hide my weight numbers" on, Body never shows on the Home card.** It stays in the list and on the Body page. The count still includes it.
- **Since 2h (27 Dec 2026, team builds only),** the latest reading of each number counts with "Yes". With "No" or "Not sure" it doesn't count, and the app must say so ([5.7](#57-hiraos-check-four-answers-26-dec)). Before 2h, no saved reading counted.
- The words for RF-198 and RF-208 are in [5.5](#55-the-texts).

## 2. Reminder settings: signed, with one added line

**Signed as written** (all `settings.notifications.*`): `title`, `summary`, `summaryOff`, `checkIn.heading`, `checkIn.switch`, `time`, `checkIn.timeA11y`, `review.heading`, `review.day`, `review.switch`, `review.timeA11y`, `review.nextOn`, `review.scoreOff`, `quietHours`, `askBody`, `turnOn`, `blockedTitle`. Signed earlier: `showDetails`, `detailsHelper`, `review.timeHelper`, `review.timeOutside`.

**Added:** `settings.notifications.review.scorePaused`: "The weekly review is paused while your score is paused." It replaces `review.scoreOff` when the score is paused (RF-156), because "off" isn't true then.

**Rule:** while the score is off or paused, the summary on Me leaves out "Review on {day}".

**Locked screen: passes.** Only these can appear there, apart from the app's name:

| Text | Health information? |
|---|---|
| "Your check-in is ready when you are." | No |
| "Your week is ready to look back on." | No |

- They are the same for everyone, and "Show details in notifications" changes nothing.
- None of the settings strings above may be used in a notification.
- Any new reminder text comes to me first.

## 3. Profile

### 3.1 Limits

Weight is changed to kg, rounded to 0.1, and then checked. Height is changed to cm and checked the same way. The pound and foot values below are rounded, for the designs only.

| Field | Saved without a question | "Is this right?" | Refused | Kind of limit |
|---|---|---|---|---|
| **Birth year** | Turning 19 to 100 this year | Turning 101 to 120 this year | Turning more than 120 this year | Plausibility |
| | | Turning 18 this year: "Are you 18 or older?" instead | Turning 17 or younger this year | **Safety and legal: adults only** |
| **Height** | 130 to 210 cm (4 ft 3 in to 6 ft 11 in) | 50 to under 130 cm, and over 210 to 260 cm | Under 50 or over 260 cm | Plausibility |
| **Weight** | 35 to 200 kg (77 to 441 lb) | 20 to under 35 kg, and over 200 to 400 kg | Under 20 or over 400 kg | Plausibility |
| | | Also when it differs by more than a quarter from the last weight of the past 90 days | | Plausibility: catches kg and lb mixed up |
| **Waist** | 50 to 180 cm (20 to 71 in) | 30 to under 50 cm, and over 180 to 250 cm | Under 30 or over 250 cm | Plausibility. Most cm and inch mix-ups land outside 50 to 180 |

- The refusal limits for height and weight are the ones the database already has. For the waist, they are the ones the weekly review already uses.
- **The setup screen changes too.** Today it stops at 120 to 220 cm, 30 to 250 kg and birth year 1920. That shuts out real adults. It must use the limits above. The weekly review and `/add/weight` use the same check, in one place in the code.
- **These limits say nothing about health.** The app never shows them, and never says "healthy", "too low" or "too high". The question is the same at both ends and gives no reason.
- Every field may stay empty or be cleared. We never guess an age.
- The values of the "Is this right?" limits are my judgement, not from a guideline **(physician)**.

### 3.2 What touches safety

- **Age.** The birth year is the only place I found where the app keeps out people under 18, and it can be skipped. I found no text in the app that says it is for adults. **Before outsiders:** Kataoka and counsel decide how we ask everyone **(counsel)**. The question in 3.1 doesn't replace that.
- **Birth year, height and weight together** decide whether Body ideas are held back at a low BMI (under 18.5, or under 22 from age 65). After each change, work this out again at once, for new ideas and at the next review. The limits themselves are still for the **(physician)**.
- **Very low weight.** A weight that passes the check is saved with no comment. The app adds no warning and no praise. Whether a gentle line is needed, and where, is for the **(physician)** (advisor brief D4). Don't invent one.
- **Sex** also changes the alcohol limits in the score. No message is needed.

### 3.3 Exact English: signed

| Use | English |
|---|---|
| Question, title | Is this right? |
| Question, text | You entered {value}. |
| Question, text with weight hidden | You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again. |
| Buttons | Yes, save it · Change it |
| Weight refused | This doesn't look like a weight in {unit}. Check the number and the unit. |
| Height refused | This doesn't look like a height in {unit}. Check the number and the unit. |
| Waist refused | This doesn't look like a waist measurement in {unit}. Check the number and the unit. |
| Birth year refused, too early | Check the year. |
| Turning 18 this year | Are you 18 or older? (Yes · No) |
| Answer "No", or a later year | {app} is for people aged 18 and over. |

`{value}` includes its unit; a birth year has none. After "No", the year isn't saved and the answer isn't stored.

### 3.4 "Hide my weight numbers"

**Signed:** the label stays as it is. With it on, no weight **or waist** number appears anywhere in the app:

- setup, Profile, `/add/weight`, `/add/waist` and the weekly review: dots while typing, then "Saved";
- the "Is this right?" question, the list of weights and the delete question;
- the Body page (no points either), "Why my score moved", Progress and, later, Connected data;
- everything the screen reader says, notifications, and anything shared with family.

**To fix:** the waist question in the weekly review always shows its number (`WeeklyReviewScreen.tsx`, `hideNumbers={false}`).

**Changing it:** works at once in both directions, with no question and no "Are you sure?". The app never suggests turning it off. The setting is not health information being deleted: weights stay saved and still count in the score.

**Helper under the switch, signed:** "Your weight and waist still count in your score. The numbers just aren't shown."

**Export.** The file keeps the numbers, because it is the person's full copy of their data **(counsel)**. With the setting on, the export screen shows this line before the file is made: "The file can include your weight and waist numbers, even though they're hidden in the app." Signed.

**Meal photos:** ruled in [5.2](#52-meal-photos-with-weight-hidden-they-stay-on).

### 3.5 Deleting a wrong weight

**Signed with these rules:**
- Weights the person typed can be deleted, **the one from setup included**. Each row shows the number and its date; with weight hidden, only the date. The weight from setup shows "From setup" until it is copied to the account, and its date after that (see below).
- No change since last time, no arrows, no chart and no colour.
- Deleting asks once. A weight added after setup then goes from the phone, the account and the person's other phones, and from later exports.
- **The weight from setup** (corrected 27 Dec, since RF-210): with a valid health agreement it is copied to the account once, dated the day setup was finished.
  - **After the copy** it is a weight like any other: it shows its date, and deleting it follows the rule above.
  - **Before the copy** it is only on the phone where it was typed, and shows "From setup". Deleting it removes it from that phone and its later exports, and it is never copied afterwards.
- The score is worked out again from the latest weight still valid. If none is left, that part is **not measured**, never 0.
- A weight from Apple Health or Health Connect can't be deleted here, because the app only reads it.
- The same rules apply to a waist.

| Use | English |
|---|---|
| Question, title | Delete this weight? |
| Question, text | Your score will be worked out again without it. |
| Buttons | Keep it (main button, first) · Delete |
| After | Weight deleted. |
| If it fails | Couldn't delete it. Try again. |
| Weight from the phone's health app (step 2) | This weight comes from {healthApp}. You can delete it there. |

For a waist, "weight" becomes "waist measurement".

**For the physician:** with no weight left, the app can't tell that a BMI is low, so Body ideas can come back. That follows the rule of 6 Dec ("unknown means no guard"). Please confirm it for someone who deletes a low weight **(physician)**.

### 3.6 Tobacco and alcohol answers

Ruled in [5.1](#51-tobacco-while-a-quit-plan-is-running) and [5.3](#53-alcohol-changing-the-answer).

## 4. Before anyone outside the team

| Who | What |
|---|---|
| Physician | The "Is this right?" limits, waist included; the low BMI limits; whether a very low weight needs a line; Body ideas after a low weight is deleted; the alcohol note on the answer screen (5.3); the low-weight protection with an old weight (5.7); logged drinks after "No or rarely" (5.10) |
| Mental-health advisor | Meal photos while weight is hidden (5.2) |
| Counsel | How we make sure users are adults; hidden numbers in the export; no way to clear only the tobacco or alcohol answer (5.4); the privacy policy and terms, health details in emails to us, and agreeing while offline (5.12) |
| Native reviewers | All AZ and JA |

## 5. Second round: Halimat's questions and texts

### 5.1 Tobacco while a quit plan is running

**Halimat is right: a change in Profile never stops, moves or restarts a running plan.** Only the plan's own "Stop" ends it. Correcting a product isn't a decision to give up, and removing someone's plan without asking could discourage them.

This changes architecture 6.3 (the "Changed in Me" row, and "the question in Me replaces the row, plan included"). For a **finished** plan nothing changes: a later answer in Me still wins ([vape ruling 6, item 3](vape-quit-plan-ruling-2026-12-02.md#6-sign-off-quit-plan-screen-health-wording-hw-2-dec-2026)).

**Two changes, for honesty.** After the quit date, "What do you use?" has no true answer for someone who has stopped. And someone who has started cigarettes since then would keep the points of a person who quit, until they report slips.

1. While a plan runs, before and after the quit date, the question is **"What are you quitting?"** (new: `profile.tobacco.quitting`). "About how many a day?" shows only up to the quit date.
2. After the quit date, this line always shows under the question, not as a reaction to an answer: **"If you've started using something new since your quit date, you can choose a new date in your quit plan."** (new: `profile.tobacco.newDate`). The link to the plan is already there.

**The two cases**

| Case | Ruling |
|---|---|
| Vape only to any tobacco: points can fall the same day | **Right.** They now follow what the person says they use. The rule "starting a plan never lowers the score" is about starting a plan, not about this |
| Any tobacco to vape only: points can rise, also after 3 slips in 7 days | **Right.** Every Smoke-free answer is the person's own. No comment and no praise, and nothing that suggests switching to vaping |

- Slips, smoke-free days and past scores stay as they were.
- If the 13-month question falls due while a plan runs, it waits until the plan has ended. It never removes the plan. **Hirao** checks how the score reads the answer in that time.

### 5.2 Meal photos with weight hidden: they stay on

**Hiding weight numbers does not turn meal photos off.** Hiding a number is a different choice from not taking photos. Losing a feature would punish people for protecting themselves, and could stop them from using the switch. Photos are always the person's own choice, and "Choose foods instead" stays beside them.

**Conditions, for everyone:** a meal photo result never shows calories, portion weights or a judgement about the food, and never mentions body weight. No reminder asks for a photo.

- **The [intended-purpose memo](intended-purpose.md) said the opposite** ("meal photos off when weight is hidden"). Nothing in the app did that. The memo was corrected on 27 Dec 2026, in the same pull request as the switch in Profile.
- The line "Meal photos are off while weight numbers are hidden…" in snap-confirm 7.3 is **not signed** and isn't built.
- **(mental-health advisor)** confirms this before anyone outside the team can use meal photos. If the answer is no, photos go off with the switch.

### 5.3 Alcohol: changing the answer

**The note on the Alcohol page alone isn't enough.** Someone who drinks almost every day and now answers "No or rarely" may be stopping suddenly. That is the person the note is for, and they may never open the Alcohol page.

- **On the answer screen,** in Profile and in `/add/alcohol`, the signed note (`focusDetail.alcoholCaution`, unchanged) shows under the answers when there were drinks on 6 or 7 of today and the 6 days before. It uses the same check as the Alcohol page.
- It is there **before** the tap, as plain text. It isn't a warning window, and it doesn't react to the answer. **(physician, with D4)**

**The points must stay honest too.** In the code, "No or rarely" gives the full 6 Alcohol points at once, whatever was logged. Someone with drinks on 6 of the last 7 days could go from 0 to 6 with one tap. New rule, for **Hirao**, before this row is merged:

- While any of the last 7 days has a drinks answer above 0, Alcohol is worked out from those answers as for anyone who drinks. With fewer than 4 answered days it is **not measured**, never 0.
- Full points come once 7 days have passed since the last check-in with drinks.
- For someone who has no drinks saved, nothing changes.

The rest of the proposal in profile.md 7.4 is right.

### 5.4 The other questions

| # | Question | Answer |
|---|---|---|
| 3 | No clearing of one answer | **All right for the build.** The answer can be corrected, and "Delete my health information" removes it. **(counsel)** confirms that this is enough when someone asks to delete only that answer |
| 4 | Health information off: only birth year, sex and height | **Right.** The rest stays in the export and can be deleted |
| 5 | "Keep it" first | **Right, and better than my order.** 3.5 is corrected. Showing the weight and its date is right; with weight hidden, only the date |
| 6 | Waist limits | In 3.1, with the refusal text in 3.3 |
| 7 | One Health numbers line | **Right,** with one addition below for people who leave blood sugar out |

### 5.5 The texts

**Signed with changes or additions**

| Key | English | Why |
|---|---|---|
| `profile.tobacco.quitting` (new) | What are you quitting? | 5.1 |
| `profile.tobacco.newDate` (new) | If you've started using something new since your quit date, you can choose a new date in your quit plan. | 5.1 |
| `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. (Draft: "…after your last recorded drink.") Only while Alcohol is not measured because of the rule in 5.3 | The rule counts the drinks answers in check-ins. Drinks logged with Snap or say: see [5.7](#57-hiraos-check-four-answers-26-dec) |
| `areasToAdd.line.healthNumbers` | Signed as written. With "Leave blood sugar out of my score" on, use: "Blood pressure or cholesterol, if you have a recent reading." (new: `areasToAdd.line.healthNumbersNoSugar`) | We don't bring up what someone chose to leave out |
| `profile.weights.deleteA11y` | Signed as written. For the weight from setup, while it shows no date (3.5): "Delete {value}, from setup" (new: `profile.weights.deleteSetupA11y`) | The date would be missing |
| `profile.weights.deleteHiddenA11y` | Signed as written. For the weight from setup, while it shows no date (3.5): "Delete weight from setup" (new: `profile.weights.deleteSetupHiddenA11y`) | The same |

**Signed as written**

- `profile.tobacco.planRunning`, `profile.tobacco.row`, `profile.tobacco.needAnswer`, `profile.alcohol.row`
- **RF-198:** `pillar.alcohol.addQuestion`, `pillar.body.addHeight`, `pillar.detail.buildingWeekly`
- **RF-208:** `pillar.food.buildingLater`, `pillar.alcohol.buildingLater`. They say when the question returns and don't suggest that the person missed something
- `areasToAdd.fillingIn`: **"Filling in over time"**. It is truer than the heading I signed this morning
- `profile.title`, `profile.needValue`, `profile.rowEmptyA11y`, `profile.wheelchair.row`, `profile.weights.add`, `profile.waists.add`, `profile.waists.deleteHiddenA11y`
- All `settings.language.*` and `settings.units.*` in the list

**Not signed:** none of the texts in the list.

**Sign-out line** (`account.signOut.settingsLine`): **signed as written.** "App lock, your language choice, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop."
- If the units are also saved only on the phone (1e), "your language choice" becomes "your language and unit choices". Signed too.
- **Answers that never sync** get their own lines before sign-out. They are signed in the RF-210 ruling, section 4 (`rf210-answers-ruling-2026-12-26.md`).

### 5.6 AZ and JA: meaning check (26 Dec)

Checked: every row marked HW in [batch 27](../localisation/native-review-batch-27.md), against [step1-strings.md](../localisation/step1-strings.md) 0.1. **All approved for meaning, no changes.** I judged meaning only, not how natural the language is. Every row stays a draft until native review.

- **Refusal and "Is this right?" lines (72 to 82):** no reason given, and no hint of a healthy or unhealthy number.
- **Quit plan (83 to 87):** no blame, and the plan clearly goes on.
- **Hidden weight (52, 71, 74):** both say that the numbers still count, and that the file can include them.
- **Alcohol (11, 12, 14):** row 14 is clearer than my English. It can't be read as checking in while drinking.

**Added later the same day: rows 88, 89 (sign-out) and 90 ("Added {date}") are approved for meaning, no changes.** Row 89 replaces 88 only if the units are saved only on the phone. Both name everything on the English list, and both say that it has to be set again and that reminders stop until then.

**"Added {date}"** (`pillar.body.bmi.statusHidden`): **no objection, signed** for weights and waists the person typed. AZ "Əlavə olunub: {date}" and JA 「{date}に追加」 keep the meaning.
- The weight from setup shows "From setup" instead until it is copied to the account, also with weight hidden. After that, "Added {date}" is right for it too (3.5, corrected 27 Dec).
- From step 2, a weight from the phone's health app must not say "Added": the date is when it was measured. Show the date alone.
- A different line from Halimat comes back to me.

### 5.7 Hirao's check: four answers (26 Dec)

**1. Cigarettes a day.** The setup number isn't used in the score. It stays on the phone. Ruled in RF-210, section 1.

**2. Alcohol: the signed text is right.** "This area updates by itself 7 days after your last check-in with drinks."
- While the answer is "Yes", a logged drink fills in that day's check-in, unless the person answered the drinks card differently. That day is then a check-in with drinks, and the text is true.
- **Until step 2:** after "No or rarely", a logged drink doesn't change the check-in or the points. The text stays true, because it speaks only of check-ins.
- **From step 2 (RF-211):** a logged drink fills in that day's check-in after "No or rarely" too. Ruled in [5.10](#510-logged-drinks-after-no-or-rarely-rf-211-26-dec). It must be in before anyone outside the team, because until then the full 6 points stay whatever was logged.
- The safety note already looks at logged drinks as well as check-ins. It must stay that way, also on the answer screen (5.3).

**3. Setup weight and close people as dated answers: no objection.** They count for 90 days and 6 months, as the scoring spec says. Conditions:
- **An expired answer is not measured, never 0.** The area says "Last added {monthYear}. You can add a new one." and nothing suggests that a habit got worse. "Why my score moved" gives the age of the answer as the reason.
- The date is the day setup finished, or the day of a later change. If it isn't known, use the first check-in day, never today.
- Scores already saved for past days don't change.
- **The low-weight protection must not end just because a weight expired.** It holds back Body ideas for people with a low BMI. Under my rule of 6 December it would stop after 90 days without a new weight. **Changed:** it keeps using the last known weight, however old, until there is a newer one or the person deletes it. This is for the protection only, never for the score, and it is the same on every screen. With no weight at all, there is still no protection. Hirao builds this in the same pull request as the expiry; compliance 6.3, item 1, changes with it. **(physician)**
- Once the setup weight has a date, it may show that date like any other weight, instead of "From setup".

**4. Areas to add: both lines corrected**

| Where | English, signed | Why |
|---|---|---|
| A saved reading that doesn't count (since 2h: only "No" or "Not sure") | "Your reading is saved. It doesn't count in your score right now." (Draft: "…yet.") | "Yet" promises that it will count. Under the new rule, a reading with "No" or "Not sure" will not |
| Strength, after an answer | "Your answer counts from your review day. This area is measured once you have 2 weekly answers." | Full sentences, the same facts |

- The reading line is the same for blood pressure, blood sugar and cholesterol, and the same for "No" and "Not sure". Otherwise it could look like a comment on the reading.
- **Before there is a score,** Health numbers is never on the Home card and never first in the list, and a reading is never counted in "Add 1 more". Otherwise someone could add a reading with "No" and still see no score. Once there is a score, it can come first like any other area (confirmed 27 Dec 2026, with 2h).
- **Readings saved between midnight and 04:00** (Sulaman, accepted 27 Dec 2026): for the score only, a reading with the new calendar date belongs to the check-in day in which it was saved. The date the person sees doesn't change. If two readings then fall on the same day, the one saved later counts, whatever its answer. This replaces "they count from their own day" in [RF-27, item 5](review-sprint-rulings-2026-12-06.md#3-rf-27-which-health-reading-the-score-uses) for these readings only.
- **The reading line after 2h: signed again, unchanged** (27 Dec 2026). It now shows only after "No" or "Not sure". It says what happens in the score and nothing about the reading.
- **Two more texts, signed 27 Dec 2026 with 2h:**

| Key | English |
|---|---|
| `scoreInfo.change.pausedHealthNumbers` (new key), for Health numbers only, instead of `scoreInfo.change.paused` | Not counted in your score right now: {area}. |
| `healthNumbers.list.helper` (2c) | The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here. |

  - The first is short because it must be true in both cases: a newer "No" or "Not sure", and a reading that is too old. AZ and JA use the first sentence of the checked texts, so their meaning is approved: "{area} sahəsi hazırda balınıza hesablanmır." and 「{area}は、今はスコアに入っていません。」
  - The second says "you answered", because the app knows only the person's answer. It stays in the list of readings and never stands beside the question about the target range, where it could push people towards "Yes".
- AZ and JA of both lines come to me for a meaning check.

### 5.8 Saved but not measured: what the screen reader says (26 Dec)

No objection to a new label: "not added yet" is untrue here. My wording for Halimat's label:

| Case | Screen reader on Home, signed |
|---|---|
| A saved reading; strength before the review day; alcohol after "No or rarely" with recent drinks | "{area}, saved, not measured right now" |
| Any other area with some answers, but not enough yet (such as Mood) | "{area}, not measured yet" |
| Nothing saved | "{area}, not added yet" (unchanged) |

- **"Saved", not "answer saved":** a reading isn't an answer. **"Right now", not "yet",** in the first row: some readings will never count (5.7, item 4).
- The label never gives the reading, the number of drinks or the answer about the doctor's target.
- **The same mistake is visible on the area's own page:** it says "Not added yet" for every area that isn't measured and isn't building. In the first case it should say "Saved, not measured right now". Signed. Change both together.
- A different wording from Halimat comes back to me. AZ and JA come to me for a meaning check.
- **Fourth case, added 31 December 2026 (Dr. Fatima), for team builds:** Health numbers isn't measured, blood sugar is left out of the score, and a blood sugar reading from the last 12 months is saved, whatever the answer. Home and the area's page then use the same two texts as in the first row, because "Not added yet" isn't true. English, AZ and JA stay as they are.
  - "Not counted yet. Areas you haven't added don't lower your score." is left out here.
  - The next step card, "Left out of your score" in the blood sugar row and the list of areas to add don't change.
  - The two texts never say that the reading is blood sugar, or why it doesn't count. Without such a reading (deleted, or older than 12 months) and with nothing else saved that fits the first row, "Not added yet" stays.

### 5.9 AZ and JA of rows 91 to 110: meaning check (26 Dec)

Checked against [step1-strings.md](../localisation/step1-strings.md). I judged meaning only. Every row stays a draft until native review.

**Approved, no changes:** rows 91 to 93 ("Save your score") in both languages, rows 94 to 104, 106 and 110, and JA of rows 105 and 107. "Not in your score" in JA rows 105 to 107 is right: it says what is true and doesn't deny that something was saved.

**Must change**

| Row | Now | Change to | Why |
|---|---|---|---|
| 105, AZ | {area}: yadda saxlanılıb, hazırda ölçülmür | {area}: yadda saxlanılıb, hazırda balınızda nəzərə alınmır | Beside a saved blood pressure reading, "ölçülmür" can be heard as "your blood pressure isn't being measured". These are the words of row 94, and the same solution as in JA |
| 107, AZ | Yadda saxlanılıb, hazırda ölçülmür | Yadda saxlanılıb, hazırda balınızda nəzərə alınmır | The same |
| 14, JA | 「お酒を飲んだ」と答えた最後の「今日のチェック」から7日後に… | お酒の記録がある最後の「今日のチェック」から7日後に… (the rest stays) | I approved this before 5.7. A logged drink can fill in the check-in, so the person may not have "answered" anything |

**Rows 108 and 109, JA: approved for team builds only.** 「記録済み」 ("recorded") counts one too few for someone with a saved reading. Before anyone outside the team, all these count lines change to words that mean "counted in your score", together, as Seima proposes. The native reviewer confirms the words.

Seima may improve the AZ and JA of my changes if the meaning stays.

### 5.10 Logged drinks after "No or rarely" (RF-211, 26 Dec)

**Hirao's proposal is accepted, with the trade-off and the card.** A confirmed drink above 0 g fills in that day's drinks answer after "No or rarely", as it already does after "Yes". The 7-day rule (5.3) then works unchanged.

**The trade-off is fair.** One logged drink can leave Alcohol "not measured" for up to 7 days. We then don't know enough, and saying so is more honest than full points. It is never 0 and never described as something bad. If too few areas are left for a score, the existing "Building your score" text shows.

**Conditions**
1. **The drinks card shows only for the day that has a logged drink.** On other days, "No or rarely" is still not asked about drinks.
2. The card shows the filled-in number and can be corrected, to 0 too. The person's own answer wins over the log. After a correction to 0, that day no longer counts as a day with drinks.
3. If the log is removed and the person hasn't changed the card, the filled-in answer goes too.
4. **No comment:** nothing says "you told us you don't drink", asks why, or suggests changing the setup answer. While that week has a day with drinks, the Alcohol page doesn't show "You told us you don't drink".
5. The setup answer stays "No or rarely", so there are still no alcohol ideas. The safety note works as before.
6. Only with a valid health agreement, as today. Drinks logged earlier aren't filled in by themselves. The one exception is RF-214, below.

**(physician)** confirms this before anyone outside the team uses it. The spec texts that say no drinks answer is written after "No or rarely" change in the same pull request.

**Check of the build** (branch `rf211-logged-drinks`; I read the specs and the code, and ran nothing)

| # | Hirao's point | Answer |
|---|---|---|
| 1 | A confirmed log can't be removed today | **All right.** Condition 3 applies from the day a log can be removed. Until then, the person can correct the card |
| 2 | Under 5 g rounds to 0: "None", full points stay | **All right,** as after "Yes". It is the day's total that is rounded, so small drinks add up, and the safety note still counts the day **(physician)** |
| 3 | Before 12:00, yesterday's filled-in answer can only be corrected in the weekly review | **All right inside the team only.** See below |
| 4 | A second drink fills in the day's total, with a log from before this rule | **No conflict.** The person confirms a new drink that day, and the total is the true number. My rule means that old days aren't filled in by themselves |

**Point 3, before anyone outside the team.** The weekly review often can't correct it either: it lists days only in a week with fewer than 4 check-in days, and leaves out a day whose food and drinks are both answered. Then a drink logged in the evening can only be corrected until 04:00. For a number that the app filled in, that is too short. **Rule:** in the morning, "Alcohol yesterday" also shows when yesterday's answer was filled in from a log and the person hasn't changed it, with the number already chosen. This applies after "Yes" and after "No or rarely". Leaving it as it is keeps the number.

**Texts and docs:** I found no new text for users. The health wording in scoring spec 6.8 and in the check-in, weekly review, area page and snap-confirm specs is right. In snap-confirm, open question 5 (meal photos with weight hidden) is answered in [5.2](#52-meal-photos-with-weight-hidden-they-stay-on); it closes with PR 1e-2.

**Drinks logged before the alcohol question was answered (RF-214, Hirao, 26 Dec): yes, for both answers.** Without this, someone who logged wine yesterday and taps "No or rarely" today gets full points at once. That goes against 5.3. When the person gives or changes the alcohol answer, the app fills in the drinks answer from their confirmed logs. This is the one exception to "old days aren't filled in by themselves": the person has just answered, and the amounts are ones they confirmed.

Conditions:
1. Only today and the 6 days before it, only days with confirmed drinks above 0 g, and only days without a drinks answer. An answer the person gave is never changed. A day without logged drinks stays unanswered, never "None".
2. The number is the day's logged total, rounded as for any other log. The day counts as filled in from a log (RF-212), so the person's own answer wins and the morning rule applies to yesterday.
3. The days are filled in before the score is worked out again, so full points never show first. Then 5.3 applies: Alcohol may be "not measured", never 0 for missing answers.
4. Scores already saved for past days don't change.
5. No message about it, and nothing compares the logs with the answer. The safety note works as before.
6. Only with a valid health agreement.

**Known limits, accepted:** days before yesterday often can't be corrected, but the person confirmed those amounts and they leave the 7 days within a week. Amounts of alcohol stay on the phone where they were logged, so another phone can't fill them in.

Accepted as it is for team builds; built before anyone outside the team, like RF-212. **(physician)** confirms it together with RF-211. Tests: wine yesterday, then "No or rarely" gives "not measured", not 6 points; the same with "Yes" fills in yesterday; a "None" the person tapped stays.

### 5.11 "Save your score": signed in, but finishing setup failed (26 Dec)

Once sign-in has worked, neither "Create your account" nor "Save your score" fits. **With health information on or off,** the screen then shows only signed texts:

| Part | English | Key |
|---|---|---|
| Title | Your information is on this phone | `onboarding.save.phoneOnly.title` (signed 25 Dec, AZ and JA exist) |
| Text | We couldn't finish saving. Your answers are still on this phone. Try again. | `onboarding.save.finishError` |
| Button | Try again | `common.tryAgain` |

- Nothing else from the screen shows: no "Sign in to keep…", no sign-in buttons, no storage line. The other `phoneOnly` texts must not show either, because "Signing in isn't ready yet" would be untrue.
- The same three parts show when the screen was skipped for someone already signed in and finishing failed (RF-210, section 5).
- The title makes no promise about the account, so it is true in every one of these cases.
- **Sign-in noticed while the screen is open, nothing failed:** the same title, with the button "Continue" (`common.continue`) and no other text. If finishing then fails, the three parts above show.

### 5.12 Help and contact, terms, version (1f, 26 Dec)

**1. "Email us": right, only the address.** The app adds no subject, text, version, phone model, language or account ID. This is stricter than for account deletion, where a fixed subject is needed. The address also shows on the screen and can be copied, for a phone without a mail app.

**The app says something first,** as plain text on the screen above "Email us". Signed (opening words added 26 Dec, because it is the first text on the screen):

> "If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help?"

- "Need help?" in this text, or a link directly under it, opens the Need help screen. It opens without internet or an account.
- No pop-up, no checkbox and no consent: the person writes in their own mail app, and our app sends nothing.
- The text shows to everyone, and never reacts to what a person has answered.

**2. Privacy policy and terms: web pages,** opened in the phone's browser from Me. One published text is then right for every version of the app, also after a change. "The privacy policy inside the app" in the launch scope means that it can be reached from the app. Apple asks for a link in the app, and Google accepts a link or the text (both checked 26 Dec 2026).

- **Not changed:** the Health Connect screen on Android still shows the policy text itself, in the same version as the web page ([permissions 3.3](../design/permissions.md)).
- The links hold nothing about the person: no account ID, no answer, no device ID. A language code is fine.
- The pages open without signing in and from every country, aren't PDF files, and have no advertising or tracking.
- Both rows work signed out and with health information off.

**What builds do until the pages exist:**

| Build | Rule |
|---|---|
| Local, development | A row without a real address is hidden. "Email us" is hidden too while its address is the placeholder |
| Preview, production | **Refuses** when the support address, the privacy policy address or the terms address is empty, a placeholder or not valid. Web addresses must start with `https://` |

A build can't check what a page says. **Before the first build for anyone outside the team,** a person checks and writes down that:
1. Both pages are live, in English, Azerbaijani and Japanese, with a version and date.
2. The privacy policy names the company responsible and how to contact it, and counsel has cleared both texts for each country that is open.
3. Someone reads the mailbox, a backup is named, and the steps for emails about self-harm, an emergency, correction and deletion are written ([checklist, section 10](f15-consent-checklist.md#10-deleting-an-account-by-email-support-process-draft-for-the-founder); launch scope, section 5).
4. The privacy policy can also be opened **before** the health agreement is given. Me comes too late for that. Halimat places the link, in setup.

**3. Existing texts: yes**

| Text | Ruling |
|---|---|
| "Email us" | Yes, with its AZ and JA (checked 4 Dec). Its subject `emailSubject` is only for account deletion |
| "Privacy policy", "Terms of use" | Yes, as names of the rows. **(counsel)** may ask for another name in a market |
| "App version: {version}" | Yes, the words, with the AZ and JA drafts from the test screen (`debugHealth.details.appVersion`; the meaning is right). It gets its own key. Only the version number: no phone model, system version or ID |

**(counsel)** also answers: the legal basis for health details that people write to us in an email, how long we keep such emails, and whether testers need the terms before the beta. Until then the build rule covers the terms too.

**4. Halimat's four new texts: signed without changes** (26 Dec)

| Key | English |
|---|---|
| `settings.help.title` | Help and contact |
| `settings.help.copyAddress` | Copy address |
| `settings.help.addressCopied` | Address copied |
| `settings.help.noEmailApp` | No email app opened. You can copy the address. |

**5. Agreeing to the health agreement while offline** (26 Dec)

A person should be able to read the privacy policy at the moment they agree. **(counsel)** answers whether an agreement given offline is valid when the policy can't be opened, but the agreement's own "Read more" can.

Until counsel answers:
- **Inside the team:** agreeing offline works as today. "Read more" is in the app and needs no internet.
- **Outside the team:** the link before the agreement opens the **policy text kept in the app**, on iPhone and Android, in the same version as the web page. It is the same text that the Health Connect screen needs, so it is made once. Then people can read it offline and agree offline.
- **If that text isn't in the build,** nobody outside the team can agree while offline. They can continue without agreeing and agree later in Me. The app says why in one short line, which I sign first. **Not needed as long as preview and production builds refuse when the policy text is missing** (decided 26 Dec, [other screens](../design/other-screens.md)). That fits this ruling.
- The links in Me still open the web pages.
