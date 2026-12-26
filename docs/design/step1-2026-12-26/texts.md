# Step 1: new English texts

26 Dec 2026, Halimat. **Signed by Dr. Fatima on 26 Dec 2026** ([rulings, section 5](../../compliance/step1-rulings-2026-12-26.md#5-second-round-halimats-questions-and-texts)), **except the one text in section 2.** Seima can translate everything in section 1.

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

English, Azərbaycanca and 日本語 are names and are never translated.

**Retired:** `pillar.body.bmi.gapHeight` ("Add your height in Me").

## 2. NOT signed: don't translate or build yet

| Key | English (draft) | Where it shows | Why it is needed |
|---|---|---|---|
| `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last recorded drink. | Alcohol page and "Filling in over time", after a change to "No or rarely", while Alcohol isn't measured | Ruling 5.3 can leave Alcohol unmeasured for some days. The usual line, "2 of 4 days so far", would ask for answers the person can no longer give |

## 3. Still open

- **Dr. Fatima:** the text in section 2.
- **Founder:** leave out "Show details in notifications" until it does something? It would change decision 65 ([notifications](../notifications.md#answered-pr-245-review-6-dec-2026)).
- **Hirao:** the Alcohol points rule in ruling 5.3, before the Alcohol row is merged; architecture 6.3 for a running plan.
