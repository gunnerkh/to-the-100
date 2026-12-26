# Step 1: new English texts

26 Dec 2026, Halimat. **Signed by Dr. Fatima on 26 Dec 2026** ([rulings, section 5](../../compliance/step1-rulings-2026-12-26.md#5-second-round-halimats-questions-and-texts)). Seima can translate everything in sections 1 to 4, except the four Help and contact texts at the end of section 4 that aren't signed yet.

The texts in sections 1 to 3 of the rulings ("Is this right?", deleting a weight, the paused review and so on) are signed too. They are listed there and need translating as well.

## 1. Signed: ready for Seima

| Key | English | Where it shows |
|---|---|---|
| **Health-related** | | |
| `profile.tobacco.planRunning` | Your quit plan is running. Changes here don't stop it. | Profile → Tobacco, while a plan is running |
| `profile.tobacco.quitting` | What are you quitting? | The same screen, above the products |
| `profile.tobacco.newDate` | If you've started using something new since your quit date, you can choose a new date in your quit plan. | The same screen, under the products, from the day after the quit date |
| `profile.tobacco.row` | Tobacco or nicotine | Profile, row |
| `profile.alcohol.row` | Alcohol | Profile, row (the area's name, `term.pillar.alcohol`, may be reused) |
| `profile.tobacco.needAnswer` | Choose an answer for each question first. | Profile → Tobacco and `/add/tobacco`, Save with an open question |
| `pillar.alcohol.addQuestion` | Answer one question about alcohol. | Alcohol page and Areas to add, when setup was skipped (RF-198) |
| `pillar.alcohol.buildingLater` | The drinks question comes back at {time}. | Alcohol page, morning, yesterday answered (RF-208) |
| `pillar.food.buildingLater` | The food question comes back at {time}. | Food page, the same case (RF-208) |
| `areasToAdd.line.healthNumbers` | Blood pressure, blood sugar or cholesterol, if you have a recent reading. | Areas to add: Home card and list |
| `areasToAdd.line.healthNumbersNoSugar` | Blood pressure or cholesterol, if you have a recent reading. | The same, with "Leave blood sugar out of my score" on |
| `pillar.body.addHeight` | Add your height. | Body page and Areas to add, only the height missing (RF-198) |
| `profile.wheelchair.row` | Wheelchair | Profile, row |
| `profile.weights.add` | Add weight | List of weights, main button |
| `profile.waists.add` | Add waist measurement | List of waists, main button |
| `profile.weights.deleteA11y` | Delete {value}, {date} | Screen reader, list of weights and waists |
| `profile.weights.deleteHiddenA11y` | Delete weight from {date} | Screen reader, weights hidden |
| `profile.weights.deleteSetupA11y` | Delete {value}, from setup | Screen reader, the weight from setup |
| `profile.weights.deleteSetupHiddenA11y` | Delete weight from setup | The same, weights hidden |
| `profile.waists.deleteHiddenA11y` | Delete waist measurement from {date} | Screen reader, weights hidden |
| **Other** | | |
| `pillar.detail.buildingWeekly` | Your weekly review asks about this every week. | Fitness and strength, Family and friends, this week answered (RF-198) |
| `areasToAdd.fillingIn` | Filling in over time | Areas to add, second heading. Replaces "Filling in from your check-ins" |
| `profile.title` | Profile | Me row and screen title |
| `profile.needValue` | Enter a number first. | Number fields, Save with nothing typed |
| `profile.rowEmptyA11y` | {label}, not added yet | Screen reader, a row with "—" |
| `settings.language.heading` | Language | First screen (window title). In 1c also the Me row and screen title. From 1e a heading on the Me screen |
| `settings.language.title` | Language and units | Me row and screen title, from 1e |
| `settings.language.buttonA11y` | Language: {language} | Screen reader, first screen |
| `settings.language.summary` | {language} · {weightUnit} · {lengthUnit} | Me, under the row, from 1e. In 1c only the language's name |
| `settings.units.weight` | Weight | Language and units, heading |
| `settings.units.length` | Height and waist | Language and units, heading |
| `settings.units.ftIn` | ft and in | Unit choice |
| `settings.units.ft` | ft | Unit beside the field; Me summary |
| `settings.units.feetInches` | {feet} ft {inches} in | A height, for example "5 ft 5 in" |
| `settings.units.kgA11y`, `.lbA11y`, `.cmA11y`, `.ftInA11y`, `.inA11y` | kilograms, pounds, centimetres, feet and inches, inches | Screen reader |

**Signed by Dr. Fatima, 26 Dec 2026 (1e):** `settings.units.ftA11y` "feet": screen reader, the first box of a height in feet and inches. In Azerbaijani and Japanese the visible unit is already a whole word ("fut", 「フィート」), so the same word can be used.

English, Azərbaycanca and 日本語 are names and are never translated.

**Retired:** `pillar.body.bmi.gapHeight` ("Add your height in Me").

## 2. Signed later on 26 Dec, with changed words

| Key | English (signed) | Where it shows | Why it is needed |
|---|---|---|---|
| `pillar.healthNumbers.savedNotCounted` | Your reading is saved. It doesn't count in your score right now. | Health numbers page and "Filling in over time": a saved reading from the last 12 months, until readings count (2g) | Rulings 5.7. Without it, a saved reading looks as if it did nothing |
| `pillar.fitness.countsFromReview` | Your answer counts from your review day. This area is measured once you have 2 weekly answers. | Fitness and strength page and "Filling in over time": this week answered, review day not reached, not measured | Rulings 5.7. The area isn't measured at once |
| `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. | Alcohol page and "Filling in over time": the saved answer is "No or rarely" and Alcohol isn't measured, with any number of answered days | Ruling 5.3 can leave Alcohol unmeasured for some days. The usual line, "2 of 4 days so far", would ask for answers the person can no longer give |

## 3. Keys for signed texts that had none

Seima's names ([step1-strings.md](../../localisation/step1-strings.md), marked \*), **taken over unchanged**. This is the one list for the builders.

| Key | English | Where it shows |
|---|---|---|
| `profile.hideWeightHelper` | Your weight and waist still count in your score. The numbers just aren't shown. | Under "Hide my weight numbers" |
| `profile.weights.fromSetup` | From setup | List of weights, instead of a date; Profile row and Body page, weights hidden |
| `profile.weights.deleteTitle` | Delete this weight? | Window, title |
| `profile.waists.deleteTitle` | Delete this waist measurement? | Window, title |
| `profile.weights.deleteBody` | Your score will be worked out again without it. | Window, weights and waists |
| `profile.weights.keep` | Keep it | Window, main button, weights and waists |
| `profile.weights.delete` | Delete | Window, second button, and the link in each row, weights and waists |
| `profile.weights.deleted` | Weight deleted. | After deleting |
| `profile.waists.deleted` | Waist measurement deleted. | After deleting |
| `profile.weights.deleteError` | Couldn't delete it. Try again. | In the window |
| `profile.weights.fromHealthApp` | This weight comes from {healthApp}. You can delete it there. | **Step 2** |
| `profile.waists.fromHealthApp` | This waist measurement comes from {healthApp}. You can delete it there. | **Step 2** |
| `me.privacy.export.hiddenNumbers` | The file can include your weight and waist numbers, even though they're hidden in the app. | Export, before the file is made |
| `valueCheck.title` | Is this right? | Window, title |
| `valueCheck.body` | You entered {value}. | Window, text |
| `valueCheck.bodyHidden` | You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again. | Window, text, weights hidden |
| `valueCheck.confirm` | Yes, save it | Window, main button |
| `valueCheck.change` | Change it | Window, second button |
| `valueCheck.weightRefused` | This doesn't look like a weight in {unit}. Check the number and the unit. | Under the field |
| `valueCheck.heightRefused` | This doesn't look like a height in {unit}. Check the number and the unit. | Under the field |
| `valueCheck.waistRefused` | This doesn't look like a waist measurement in {unit}. Check the number and the unit. | Under the field |
| `valueCheck.yearRefused` | Check the year. | Under the birth year |
| `ageCheck.title` | Are you 18 or older? | Window |
| `ageCheck.adultsOnly` | {app} is for people aged 18 and over. | Under the birth year |

**Also signed:** `pillar.body.bmi.statusHidden` "Added {date}", weights hidden: at the end of the Weight and Waist rows in Profile, and under the same two parts on the Body page.

**Split:** `settings.notifications.summary` becomes `settings.notifications.summaryCheckIn` ("Check-in at {time}") and `settings.notifications.summaryReview` ("Review on {day}"). The signed words don't change ([notifications 6](../notifications.md#6-strings)).

## 4. Signed last, the sign-out line (rulings, section 5.5)

| Key | English (signed) | Now in the app | Where it shows |
|---|---|---|---|
| `account.signOut.settingsLine` | App lock, your language choice, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | App lock, your Need help country and your reminder time are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | "Sign out on this phone?", from 1c |

- **"Language choice", not "language":** someone who never chose has nothing to set again.
- **"Reminder settings", not "reminder time":** from 1d the switches and the review time are only on the phone too. The new words are true before that as well, so the text changes once.
- **Units (1e):** if they are also only on the phone, "your language choice" becomes "your language and unit choices".

### RF-210: sign-out and "Save your score"

All signed ([RF-210 ruling, 4.1 and 5](../../compliance/rf210-answers-ruling-2026-12-26.md)). When each line shows: [other screens](../other-screens.md#answers-that-are-only-on-this-phone-rf-210-26-dec-2026) and [onboarding 9](../onboarding.md#screen-9-your-rhythm-and-save-your-score).

| Key | English |
|---|---|
| `account.signOut.onlyHere.heading` | Saved only on this phone |
| `account.signOut.onlyHere.intro` | If you sign out now, these are deleted and won't come back: |
| `account.signOut.onlyHere.unfinishedReview` | The answers in your unfinished weekly review |
| `account.signOut.onlyHere.scoreAnswers` | **Removed from the app, don't check** (RF-210, 26 Dec 2026). Some answers that your score uses, such as whether you drink alcohol and your weight from setup |
| `account.signOut.onlyHere.sleepTimes` | The sleep times you confirmed |
| `account.signOut.onlyHere.logDetails` | Some details of your food and drink logs, such as amounts of alcohol |
| `account.signOut.onlyHere.setupAnswers` | Some setup answers: what you want to stay healthy for, including anything you wrote yourself, how many days a week you eat vegetables, whether you know your blood pressure, and how many cigarettes a day, if you smoke |
| `account.signOut.onlyHere.export` | To keep a copy, export your data first. (The words of `me.privacy.export.linkWords` must be in it once, exactly) |
| `onboarding.save.body` (changed) | Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone. |
| `onboarding.save.healthOff.title` | Create your account |
| `onboarding.save.healthOff.body` | Health information is off, so your answers stay only on this phone, even after you sign in. |

### Areas not measured, and the building line

| Key | English | Where it shows | Signed |
|---|---|---|---|
| `home.areas.savedA11yLabel` | {area}, saved, not measured right now | Screen reader, an area with "—" on Home: Fitness and strength answered before the review day, a saved reading while readings don't count, Alcohol after "No or rarely" while not measured | Yes, rulings 5.8 |
| `home.areas.notMeasuredA11yLabel` | {area}, not measured yet | Screen reader, Home: some answers, not enough yet (Food 2 of 3 days, Mood) | Yes, 5.8 |
| `pillar.detail.savedNotMeasured` | Saved, not measured right now | The area's own page, under the name, in the same three cases as the first row | Yes, 5.8 |
| `home.score.buildingMeasured` | Building your score · {count} of {total} areas measured | First-score screen, weekly review, Why my score moved: too few areas left that count at once. **Not Home**, which keeps `home.score.buildingHome` and its two labels ([rule](../score-display-rules.md#too-few-areas-that-count-at-once-26-dec-2026)) | No health claim |
| `home.score.a11y.buildingMeasured` | Your score is not shown yet. {count} of {total} areas measured. | Screen reader, the same places | No health claim |
| `home.score.a11y.buildingMeasuredNone` | Your score is not shown yet. | The same, 0 areas measured | No health claim |

**Dr. Fatima checks the meaning of AZ and JA** for every row in sections 2 and 4, the building lines included.

- **"Right now", not "yet":** the same reason as in rulings 5.7. "Yet" promises that a reading will count.
- **"Saved", not "answer saved":** a blood pressure reading isn't an answer. One label fits all three.

### Help and contact (1f)

[Spec](../other-screens.md#help-and-contact-1f-26-dec-2026-halimat). Dr. Fatima signs a text first, then Seima translates it.

| Key | English | Where it shows | Signed |
|---|---|---|---|
| `settings.help.beforeEmail` | Please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help? | At the top of the screen | Yes, rulings 5.12 |
| `settings.help.privacyPolicy` | Privacy policy | Row | Words approved, 5.12 |
| `settings.help.terms` | Terms of use | Row | Words approved, 5.12 |
| `settings.help.appVersion` | App version: {version} | Last line | Words approved, 5.12 |
| `settings.help.title` | Help and contact | Me row and screen title | **Not yet** |
| `settings.help.copyAddress` | Copy address | Under "Email us" | **Not yet** |
| `settings.help.addressCopied` | Address copied | After a successful copy | **Not yet** |
| `settings.help.noEmailApp` | No email app opened. You can copy the address. | Under the address, when no mail app opens | **Not yet** |

## 5. Still open

- **Hirao:** are the units stored only on the phone, as the language is? Hirao says yes: like the language.
- **RF-210:** the alcohol answer, the number of cigarettes a day, the setup weight and some other setup answers don't sync, so signing out removes them. Gunduz is designing the fix, so that they are in the account.

- **Founder:** leave out "Show details in notifications" until it does something? It would change decision 65 ([notifications](../notifications.md#answered-pr-245-review-6-dec-2026)).
- **Hirao:** the Alcohol points rule in ruling 5.3, before the Alcohol row is merged; architecture 6.3 for a running plan.
