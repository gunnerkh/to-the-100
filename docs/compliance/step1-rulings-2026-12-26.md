# Rulings for step 1 of the feature plan, 26 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| Covers | 1. Areas to add. 2. Reminder settings (NT7). 3. Profile: limits, "Hide my weight numbers", deleting a weight |
| Builds on | [Home, A1-A6](../design/home-and-pillars.md#areas-to-add-build-spec), [NT7](../design/notifications.md#me--notifications-nt7-build-spec), [compliance 6.3](compliance.md#63-eating-disorders-and-weight), [scoring spec 6.9](../scoring/scoring-spec.md) |
| Basis | Read from the specs and the code. Nothing was run |
| Status | English for the build. **(physician)** and **(counsel)** mark what must be confirmed before anyone outside the team uses it |

**This is guidance, not legal or medical advice.**

## 1. Areas to add: signed

The open line, `areasToAdd.line.labTest`, is **signed as written**: "From a recent blood test, if you have one." It doesn't tell anyone to get a test.

The other new lines in A6 are signed too: `home.areasToAdd.title`, `areasToAdd.title`, `areasToAdd.fillingIn`, `areasToAdd.empty`, `areasToAdd.needValue`, `common.save`. `areasToAdd.line.bloodPressure` was already my wording.

**One line changes.** `pillar.detail.gapExpired`: "Last added {monthYear}. **You can add a new one.**" (was "Add a new one."). It also shows for weight, where an instruction is too strong. Health numbers keep their own line, signed on 12 Dec. The AZ and JA drafts change with it.

**Rules for the build**
- **With "Hide my weight numbers" on, Body never shows on the Home card.** It stays in the list and on the Body page. The count still includes it.
- Until RF-193 is built, adding a reading with "No" or "Not sure" can lower the score. That is acceptable inside the team only.
- The words for RF-198 and RF-208 aren't covered here. They come to me when Halimat has them.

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

- The refusal limits for height and weight are the ones the database already has.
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

**Still open: meal photos.** The [intended-purpose memo](intended-purpose.md) says they are off when weight is hidden, and I found nothing in the app that does this. I will rule on it before the switch is merged in Profile, because the memo and the app must agree.

### 3.5 Deleting a wrong weight

**Signed with these rules:**
- Weights the person typed can be deleted, **the one from setup included**. Each row shows the number and its date; with weight hidden, only the date. The weight from setup has no date of its own, so it shows "From setup".
- No change since last time, no arrows, no chart and no colour.
- Deleting asks once. It then goes from the phone, the account and the person's other phones, and from later exports.
- The score is worked out again from the latest weight still valid. If none is left, that part is **not measured**, never 0.
- A weight from Apple Health or Health Connect can't be deleted here, because the app only reads it.
- The same rules apply to a waist.

| Use | English |
|---|---|
| Question, title | Delete this weight? |
| Question, text | Your score will be worked out again without it. |
| Buttons | Delete · Keep it |
| After | Weight deleted. |
| If it fails | Couldn't delete it. Try again. |
| Weight from the phone's health app (step 2) | This weight comes from {healthApp}. You can delete it there. |

For a waist, "weight" becomes "waist measurement".

**For the physician:** with no weight left, the app can't tell that a BMI is low, so Body ideas can come back. That follows the rule of 6 Dec ("unknown means no guard"). Please confirm it for someone who deletes a low weight **(physician)**.

### 3.6 Not covered yet

Changing the smoking and drinking answers in Profile. I need Halimat's screen first. Until then: a changed drinking answer applies at once to the alcohol ideas and the safety note, and never removes the note while logged drinks call for it ([23 Dec, 2](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note)).

## 4. Before anyone outside the team

| Who | What |
|---|---|
| Physician | The "Is this right?" limits; the low BMI limits; whether a very low weight needs a line; Body ideas after a low weight is deleted |
| Counsel | How we make sure users are adults; hidden numbers in the export |
| Native reviewers | All AZ and JA |
