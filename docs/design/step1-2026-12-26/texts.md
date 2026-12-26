# Step 1: new English for Dr. Fatima

26 Dec 2026, Halimat. **Everything here is a draft until Dr. Fatima signs it.** Seima translates after that. Texts she signed on 26 Dec ([rulings](../../compliance/step1-rulings-2026-12-26.md)) and texts already in the app are not listed again.

## 1. First: tobacco and alcohol in Profile

**The proposal** ([profile.md 7](../profile.md#7-tobacco-and-alcohol-proposal-for-dr-fatima)):

- Each row opens the setup question again, with the saved answer filled in. Any change saves without a comment, praise or "are you sure".
- **While a quit plan is running, a change here never stops, moves or restarts it.** The person can change what they use, how many a day, and smoking at home. "Do you use tobacco or nicotine?" isn't asked; the plan's own "Stop" is the only way out. Quit date, day number and smoke-free days stay.
- The words and points follow what they use: adding cigarettes to a vape-only plan gives the smoker rules, and the other way round.
- **Alcohol:** "Yes" brings the drinks question into the check-in. "No or rarely" takes it out and stops the alcohol ideas at once. The safety note still looks at logged drinks.

**Questions**

1. **Tobacco:** is this right for a running plan? Two cases to check: (a) vape only to cigarettes can lower the points on the same day; (b) cigarettes to vape only can raise them, before the quit date and after 3 slips in 7 days.
2. **Alcohol:** someone with drinks on 6 or 7 of the last 7 days changes to "No or rarely". The Alcohol page keeps the note for as long as those days count. Is that enough, or should the answer screen show the note as well? I propose that it is enough.
3. **Clearing:** these two answers can be changed but not cleared one by one; "Delete my health information" removes them. Is that all right?
4. **Health information off:** Profile then shows only birth year, sex and height. Is that right?
5. **Delete a weight:** I put "Keep it" first, as the main button, and "Delete" second, as in Health numbers. I also show the weight and its date in the question. Your ruling lists "Delete · Keep it". Is my order all right?
6. **Waist:** the ruling has no limits for "Is this right?" and for refusing. Which ones?
7. **Health numbers is now one line in Areas to add**, so that the count is a count of areas. Your two signed lines for the single numbers are not used there. Is the new line below all right?

## 2. The texts

| Key | English (draft) | Where it shows |
|---|---|---|
| **Health-related** | | |
| `profile.tobacco.planRunning` | Your quit plan is running. Changes here don't stop it. | Profile → Tobacco, while a plan is running |
| `profile.tobacco.row` | Tobacco or nicotine | Profile, row |
| `profile.alcohol.row` | Alcohol | Profile, row (the area's name, `term.pillar.alcohol`, may be reused) |
| `profile.tobacco.needAnswer` | Choose an answer for each question first. | Profile → Tobacco and `/add/tobacco`, Save with an open question |
| `pillar.alcohol.addQuestion` | Answer one question about alcohol. | Alcohol page and Areas to add, when setup was skipped (RF-198) |
| `pillar.alcohol.buildingLater` | The drinks question comes back at {time}. | Alcohol page, morning, yesterday answered (RF-208) |
| `pillar.food.buildingLater` | The food question comes back at {time}. | Food page, the same case (RF-208) |
| `areasToAdd.line.healthNumbers` | Blood pressure, blood sugar or cholesterol, if you have a recent reading. | Areas to add: Home card and list |
| `pillar.body.addHeight` | Add your height. | Body page and Areas to add, only the height missing (RF-198) |
| `profile.wheelchair.row` | Wheelchair | Profile, row |
| `profile.weights.add` | Add weight | List of weights, main button |
| `profile.waists.add` | Add waist measurement | List of waists, main button |
| `profile.weights.deleteA11y` | Delete {value}, {date} | Screen reader, list of weights and waists |
| `profile.weights.deleteHiddenA11y` | Delete weight from {date} | Screen reader, weights hidden |
| `profile.waists.deleteHiddenA11y` | Delete waist measurement from {date} | Screen reader, weights hidden |
| **Other** | | |
| `pillar.detail.buildingWeekly` | Your weekly review asks about this every week. | Fitness and strength, Family and friends, this week answered (RF-198) |
| `areasToAdd.fillingIn` | Filling in over time | Areas to add, second heading. **Replaces** the signed "Filling in from your check-ins", which isn't true for steps and weekly answers |
| `profile.title` | Profile | Me row and screen title |
| `profile.needValue` | Enter a number first. | Number fields, Save with nothing typed |
| `profile.rowEmptyA11y` | {label}, not added yet | Screen reader, a row with "—" |
| `settings.language.title` | Language and units | Me row and screen title |
| `settings.language.heading` | Language | First screen (window title) and Me |
| `settings.language.buttonA11y` | Language: {language} | Screen reader, first screen |
| `settings.language.summary` | {language} · {weightUnit} · {lengthUnit} | Me, under the row |
| `settings.units.weight` | Weight | Language and units, heading |
| `settings.units.length` | Height and waist | Language and units, heading |
| `settings.units.ftIn` | ft and in | Unit choice |
| `settings.units.ft` | ft | Unit beside the field; Me summary |
| `settings.units.feetInches` | {feet} ft {inches} in | A height, for example "5 ft 5 in" |
| `settings.units.kgA11y`, `.lbA11y`, `.cmA11y`, `.ftInA11y`, `.inA11y` | kilograms, pounds, centimetres, feet and inches, inches | Screen reader |

English, Azərbaycanca and 日本語 are names and are never translated.

**Retired:** `pillar.body.bmi.gapHeight` ("Add your height in Me").

## 3. Not for Dr. Fatima

- **Founder:** leave out "Show details in notifications" until it does something? It would change decision 65 ([notifications](../notifications.md#answered-pr-245-review-6-dec-2026)).
- **Hirao:** architecture 6.3 says a tobacco change in Me removes the quit date. The proposal keeps it. Also: does a chosen language move to a second phone?
