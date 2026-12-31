# Health numbers: add, change and delete readings, past readings, lab report photo

| | |
|---|---|
| Status | **27 Dec 2026 (Halimat), design for 2d and 2b, approved by the founder on 31 Dec 2026 (decision 101, [pictures](step2-2026-12-27/readings-2.html)):** any date with our own calendar (4.6, built, #612), blood sugar left out (5.2, built 31 Dec 2026), blood pressure from the health app (6, 7.1). Accepted by Dr. Fatima with two changes, both in: the safety lines on every imported reading (7.1), and the target line of an imported reading opens its own page (3). Texts signed: 11.1. Before anyone outside the team gets 2b, a physician and counsel answer her questions in [rulings of 27 Dec, 8.1](../compliance/rulings-2026-12-27.md). **14 Dec 2026 (Halimat), F7 part 1 as built (Sulaman's #320, my design review accepted):** the spec now matches the build. Changed: the step 2 reading line sits **under** the three answers (4.8, 9); answer and chooser buttons use the shared **48 pt** minimum, not 56 (4.1, 4.8, 9); the iOS toolbar is iOS only, 48 pt, with "Next field" on the top BP box only, and Android keeps the pad's Next (4.4); the "/" between the BP boxes is hidden from screen readers and the boxes stack from 150% (4.4); the date sheet offers **Today and Yesterday only** in part 1, "Another day" comes in part 2 (4.6); values are shown as typed, except that a typed trailing zero after the separator is dropped (4.4, 4.5). Build parts are marked (see "Build parts" below). No key, English or test ID changed. **14 Dec 2026 (Halimat), RF-59:** the Azerbaijani note in section 9 says thousands with a dot ("7.000") and decimal comma ("5,6"), as `Intl` writes them (provisional glossary rule). No key or English changed. **12 Dec 2026 (Halimat), F7Q2 and F7Q3 ([F7 test plan](../qa/f7-test-plan.md), Hirao's ruling on PR #299):** `healthNumbers` is its own test ID feature; every test ID that equalled a translation key is renamed (old → new list at the end of section 12); the three reason-line IDs are added. Test IDs only: no key or English changed. **12 Dec 2026 (Dr. Fatima):** section 11 **H** strings and the 4.7 call button signed ([ruling 11](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)). Changed: `needField` becomes six `needField.*` sentences (4.3), `scan.aiLabel` (8.3), and slot D of 8.5 uses `lab.notKept`. **1.1 for build (round 27)**, 6 Dec 2026 (Halimat): review sprint fixes RF-38 (team decision T-RS6: no Me → Health numbers row; "See all readings" stays) and RF-39 (source values `manual` and `lab_photo` only, as the database allows). 1.0 was 5 Dec 2026. Built on **Dr. Fatima's F7 ruling of 5 Dec 2026** ([health-numbers-ruling-2026-12-05.md](../compliance/health-numbers-ruling-2026-12-05.md), "the ruling"): numbers and units (ruling 1), block and confirm checks (2), allowed words (3), very high or low readings (4), lab photo (7), her final English strings (8) and "Leave blood sugar out of my score" (9, HN8) are used as written, except ruling 7.10 (keep a copy of the report), replaced by **founder decision 67** (5 Dec 2026: the photo is read, then discarded; keeping it is Coming soon). Her open items stay open: the bands and safety wording wait for the physician, the safety line for counsel (ruling 10). New strings of mine (section 11, marked **H**) go back to her before Seima starts AZ/JA |
| Goal | Let someone add a blood pressure, blood sugar or cholesterol reading in under 20 seconds, say whether it is in the range their doctor gave them, fix or delete it later, and read numbers off a lab report photo, checking each one before it is saved |
| Entry points | Home "Areas to add" card ("Add a reading"); area detail Health numbers ("Add a reading" in the next step card and in each reading row; target line; "See all readings"); deep links (3). No row on Me (team decision T-RS6, RF-38) |
| Related | [PRD F7](../product/prd.md), [gap check F7](../product/v1-gap-check-2026-12-04.md), [the ruling](../compliance/health-numbers-ruling-2026-12-05.md), [Home: Areas to add](home-and-pillars.md#areas-to-add-flows), [area detail 10](pillar-detail.md#10-health-numbers), [scoring spec 6.5](../scoring/scoring-spec.md), [snap-confirm](snap-confirm.md) (AI label, consent, offline), [need help 5](need-help.md) (emergency numbers per country), [permissions 4](permissions.md), [glossary G48, G59-G61](../process/glossary.md), [focus detail](focus-detail.md) (patterns) |
| Data | `health_numbers` rows (migration `20261128100300_answers_and_scores.sql`: `number_type`, `value`, `value_secondary`, `unit`, `measured_on`, `in_target_range`, `source`; `source` is `manual` or `lab_photo` only, migration `20261217100000_health_numbers_entry.sql`); `HealthNumberInput` in `core-scoring`; lab extraction `packages/core-ai-extraction/src/lab.ts` (markers `bpSystolic`, `bpDiastolic`, `hba1c`, `fastingGlucose`, `ldl`, `nonHdl`); entry checks `healthNumbers.entryChecks` (ruling 2) |
| Build parts | **Part 1 (built, #320):** chooser without "Scan a lab report" (4.1), number-pad entry for the three numbers (4.2-4.5), the date sheet with Today and Yesterday (4.6), blocked and confirm checks (4.7), the target question and save (4.8), states E1-E10 (5.1; E9's scan line is part 3). **Part 2:** "Another day" with the calendar (4.6), the HN8 switch (slot J and its area detail row, 5.2, state E11), past readings and "See all readings" (6), change and delete (7); these two are built (2c, 27 Dec 2026). **Part 3:** the lab report photo: slot I "Scan a lab report", the chooser's scan link, state E9's "Needs internet" and all of section 8. Each place is marked **(part 2)** or **(part 3)** below |
| Change log | 14 Dec 2026: F7 part 1 as built (Status). 14 Dec: RF-59 AZ number note. 12 Dec: F7Q2/F7Q3 test IDs; Dr. Fatima's sign-off of the **H** strings. 6 Dec: 1.1 (RF-38, RF-39). 5 Dec: 1.0 |
| Sign-off needed | ~~Dr. Fatima (the **H** strings in 11; the call button placement in 4.7)~~ **Signed by Dr. Fatima, 12 Dec 2026** ([ruling 11](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)): all **H** strings, with three changes (`healthNumbers.needField` becomes six fixed sentences `healthNumbers.needField.*`; `healthNumbers.scan.aiLabel` reworded; `healthNumbers.scan.deleted` replaced by `lab.notKept`), and the call button as designed. Seima (AZ/JA, may start now), Hirao (section 14), Malik (12-13), Kataoka (15) |

## 1. Rules these screens never break

1. **The app never judges a number** (ruling 3). Never "high", "low", "normal", "abnormal", "elevated", "borderline", "optimal", "healthy range", "at risk"; no reference range (not even the one printed on the report), no colour, icon or arrow tied to the value, no comparison with an earlier reading, no disease name, no medication advice. The only judgement shown is **the user's own answer** to the target-range question (G60).
2. **The only place a value changes what the app shows is the confirm sheet** (4.7, ruling 4). It names no category, never changes the score or the user's answer, and is never repeated on Home, in notifications, on area detail or in the list.
3. **Nothing from a photo is saved until every value is confirmed or removed** and the user taps "Save readings". Closing, Back, a call or the app closing discards it.
4. **The photo is used only to read the values, then discarded** (founder decision 67, 5 Dec 2026; replaces ruling 7.10's keep option, which moves to Coming soon). Deleted on the server right after reading (target under 1 minute, ruling 6). On the phone it is held in memory only while it is being read and is released as soon as the values arrive: **after extraction it is never shown, stored or offered to view**. Never in the gallery, the database or a file.
5. **One primary button per screen.** No sliders, no wheels for numbers: the phone's number pad.
6. **Missing is not bad.** No reading is "Not added yet" with "Add a reading", never 0. An old reading is kept and shown with its date; it just doesn't count.
7. **Under 20 seconds** for one blood pressure reading by hand: two numbers, Next, one answer, Save.
8. **Private.** No value, marker, unit or "from a lab report" fact in a toast, notification, buddy view, analytics event (`reading_saved` only, no fields), crash log or the app switcher.

## 2. Words used in this spec

| Term | Meaning |
|---|---|
| Number | One of the three health numbers (G59): `bloodPressure`, `bloodSugar`, `cholesterol` |
| Test type | Blood pressure: one. Blood sugar: `hba1c` or `fasting_glucose`. Cholesterol: `ldl_cholesterol` or `non_hdl_cholesterol` (storage values). Random sugar, total and HDL cholesterol, triglycerides and pulse are **not in V1** (ruling 1) |
| Reading | One stored row: test type, value(s), unit as entered, date (and optional time, Q-H1), target answer, source (`manual` for typed or dictated, `lab_photo` for read from a lab report photo; the only two values the database and `core-scoring` allow today) |
| Imported reading (2b) | A blood pressure from the health app, source `health`. It has a time, and it can be without an answer. Its numbers stay on the phone that read them (architecture 5.3.7, "Blood pressure from the health app") |
| Counted reading | The newest reading per number, when it was measured in the last 12 months and its target answer is "Yes" (RF-193). A newest reading with "No" or "Not sure" is saved but doesn't count, and an older "Yes" doesn't count in its place. **With 2b:** the newest **answered** reading decides; an imported reading without an answer is skipped ([rulings of 27 Dec, 6](../compliance/rulings-2026-12-27.md)). HbA1c and fasting sugar share one component and one target answer; so do LDL and non-HDL (ruling 5) |
| Target answer | "Is it in the target range your doctor gave you?" Yes / No / Not sure, asked with **every new reading**, never preselected (ruling 5) |
| Blocked / confirm band | Ruling 2: a blocked value can't be saved; a confirm-band value opens the confirm sheet before saving |
| Measured today | The reading's date is today's calendar date (decides the urgent line, ruling 4) |

## 3. Routes and navigation

| Route (expo-router, suggested file) | Deep link | Opens |
|---|---|---|
| `/health-numbers` (`app/health-numbers/index.tsx`) | `tothe100://health-numbers` | Past readings (6) |
| `/health-numbers/add?number=bloodPressure` (`app/health-numbers/add.tsx`) | `tothe100://health-numbers/add?number=…` | Entry (4) for that number. No `number`: the chooser (4.1) |
| `/health-numbers/[id]` (`app/health-numbers/[id].tsx`) | — | Change a reading (7) |
| `/health-numbers/scan` (`app/health-numbers/scan.tsx`) | `tothe100://health-numbers/scan` | Lab report photo (8) |

**Where each entry point goes**

| From | Element (test ID) | Opens | After saving, returns to |
|---|---|---|---|
| Home, Areas to add, Health numbers. **Not before there is a score** (Areas to add A1) | "Add a reading" (`home.areasToAdd.add`) | Chooser (changed 26 Dec 2026: one item for the area, [Areas to add A1](home-and-pillars.md#a1-what-counts-as-an-item)) | Home; the card shows the next suggestion or hides |
| Areas to add list, Health numbers | The row, or "Add a reading" when it is first | Chooser | The list |
| Area detail Health numbers, next step card | "Add a reading" (`area.detail.nextStep.addReading`, exists) | Entry for the number the card names (area detail 10) | Area detail, new state at once (area detail 2.2) |
| Area detail, a reading row | "Add a reading" (`area.detail.reading.<number>.add`, **new**) | Entry for that number | Area detail |
| Area detail, a reading row | The target line | Existing target sheet (area detail 10), unchanged. **An imported reading (2b): its own page (7.1), never the sheet**, so nobody changes the answer where the numbers aren't shown | Area detail |
| Area detail, blood sugar row (part 2) | "Leave blood sugar out of my score", or "Count it again" when left out (5.2) | Nothing opens; the row changes in place | — |
| Area detail, blood pressure row (2b) | The question under an imported reading without an answer | That reading (7.1) | Area detail |
| Area detail, Health numbers (part 2) | **New** text link "See all readings" (`area.detail.readings.seeAll`) under the three rows, when there is at least one reading | Past readings | Back → area detail |
| Past readings (part 2) | "Add a reading" (primary) | Chooser | Past readings |
| Past readings (part 2) | A reading | Change a reading | Past readings |
| Entry screen, chooser (part 3) | "Scan a lab report" | Lab report photo | Where the entry screen would have returned |

- **A reading that doesn't count (RF-193; readings are in the score since 2h, 27 Dec 2026):** a "Yes" measures the area at once. After a reading with "No" or "Not sure", and no other that counts, the area leaves the items and "{count} left" and goes to "Filling in over time" with "Your reading is saved. It doesn't count in your score right now." (`pillar.healthNumbers.savedNotCounted`, signed, [rulings 5.7](../compliance/step1-rulings-2026-12-26.md#57-hiraos-check-four-answers-26-dec)). The same words for every number and every answer, so they can't look like a comment on the reading. The area isn't measured. Full rule: [Areas to add A1](home-and-pillars.md#a1-what-counts-as-an-item). The toast stays "Reading saved.". `healthNumbers.list.helper` (part 2) was changed for this and signed again by Dr. Fatima, 27 Dec 2026 (section 6, slot G).
- **No Me row** (team decision T-RS6, RF-38, 6 Dec 2026): Me gets no "Health numbers" row in V1, so scope stays as the stories say. Past readings is reached from area detail "See all readings" (and the deep link), which is enough for people to see, change and delete every stored reading.
- Pushed screens without the tab bar, with Back (area detail 2.2). Opened with nothing under them: Back goes to Home.
- `AreaLink` today sends `{ to: 'areasToAdd', pillar: 'healthNumbers' }` with no number (`WhatCountsSection.tsx`, `NextStepCard.tsx`). Add `{ to: 'healthNumberEntry', number }`, mapped in `areaRoutes.ts` to `/health-numbers/add`. Other areas' `areasToAdd` links are unchanged.
- **Health information off** (decision 51): Home hides Areas to add, area detail shows the score-off card (so no "See all readings"). A screen open when consent goes off, or opened by deep link, closes to Home at once, discarding unsaved input (focus detail S9 pattern). No message, **unless the person had just tapped to save** (a reading, an answer, or leaving blood sugar out): then the toast on Home says that it wasn't saved ([README 7.1](README.md#71-a-save-refused-because-of-the-health-agreement-rf-250-1-jan-2027-halimat), RF-250). Saved readings are kept, unused.
- Onboarding not finished: onboarding first. App lock: unlock first.

## 4. Entry by number pad

### 4.1 Chooser (only when no number is given)

Title "Add a reading" (`pillar.healthNumbers.addReading`, exists). Three full-width secondary buttons, at least 48 pt (the shared button minimum; they grow with the text), in fixed order: "Blood pressure", "Blood sugar", "Cholesterol" (`pillar.healthNumbers.<number>.name`). Under them a text-style button "Scan a lab report" (`healthNumbers.scan.open`, **H**; **part 3**, not shown in part 1). No primary: each button is one choice.

### 4.2 Two steps

**Step 1: the reading** (values, unit, date). Primary **"Next"**. **Step 2: the target question.** Primary **"Save reading"**. Then, only for a confirm-band value, the confirm sheet (4.7). One thing per step; the pad never covers the question.

### 4.3 Step 1 layout

| Slot | Content (English) | Key | Test ID |
|---|---|---|---|
| A. Top bar | Back · "1 of 2" (secondary text, not a bar) | `common.back`, `healthNumbers.step` **H** | `healthNumbers.add.back`, `healthNumbers.add.step` |
| B. Title (22 pt, wraps) | "Blood pressure" / "Blood sugar" / "Cholesterol" | `healthNumbers.entry.bp.title`, `.sugar.title`, `.chol.title` | `healthNumbers.add.title` |
| C. Test type (sugar and cholesterol) | Question "Which test is it?" / "Which value is it?", two choice chips (radio group, 56 pt): "HbA1c" · "Fasting blood sugar", or "LDL cholesterol" · "Non-HDL cholesterol". Helper under them (secondary): "Only HbA1c or a fasting test counts here. Readings after eating aren't used." / "Use the LDL or non-HDL value from your report. Total and HDL cholesterol aren't used." Nothing preselected the first time; afterwards the last type used for this number | `healthNumbers.entry.sugar.which`, `.hba1c`, `.fasting`, `.helper`; `.chol.which`, `.ldl`, `.nonHdl`, `.helper` | `healthNumbers.add.type.<numberType>` |
| D. Value fields | 4.4 | — | 4.4 |
| E. Unit (sugar and cholesterol) | Label "Unit", two chips (4.5) | `healthNumbers.entry.unit` | `healthNumbers.add.unit.<unit>` |
| F. Date | Label "Date measured", value "Today, 08:40 · Change" (4.6) | `healthNumbers.entry.date`, `healthNumbers.when.value` **H** | `healthNumbers.add.when` |
| G. Check message (only when shown) | 4.7 blocked messages | ruling 8 | `healthNumbers.add.state.blocked` |
| H. Primary | "Next", and while disabled the reason line under it (`needField.*`, below) | `common.next` | `healthNumbers.add.next`; reason line `healthNumbers.add.state.needField` |
| I. Secondary (outline, full width). **Part 3**: not shown in part 1 | "Scan a lab report" | `healthNumbers.scan.open` **H** | `healthNumbers.add.scan` |
| J. Blood sugar only, at the bottom. **Part 2**: not shown in part 1 | HN8 switch row (5.2) | ruling 9 | `healthNumbers.add.sugarLeaveOut` |

- **"Next" is enabled once the required fields have a value** (BP: both numbers; sugar and cholesterol: test type, value, unit; all: a date). While disabled, a line under it says why, for the first missing field: "Fill in the top number to continue." and so on (`healthNumbers.needField.<field>` **H**, one fixed sentence per field, section 11; changed by Dr. Fatima 12 Dec 2026, ruling 11.5 note 1), read with the button.
- **The pad opens on the first empty field** when the screen appears (BP: the top number; sugar and cholesterol: only after the test type is chosen, so the pad doesn't cover the chips).
- H and I sit above the pad (`KeyboardAvoidingView`) at default text; from 150% they are reached by scrolling, and scrolling closes the pad (`keyboardDismissMode="on-drag"`). Only a scroll by the person's finger closes it; the app's own scroll to the field ([design README 5](README.md#5-accessibility), RF-176) doesn't.

### 4.4 Value fields

Each field: label above (17 pt), a box 64 pt tall with digits at 28 pt, tabular figures, the unit inside the box at the end (secondary). No placeholder digits.

| Number | Fields | Pad |
|---|---|---|
| Blood pressure | "Top number (systolic)" and "Bottom number (diastolic)" (`healthNumbers.entry.bp.top`, `.bottom`), side by side with "/" between them at default text, stacked from 150% text. The "/" is decoration only and **hidden from screen readers** (each box is read with its own label). Unit mmHg in every market, no choice. **No pulse** (ruling 1) | `number-pad` |
| Blood sugar, cholesterol | One box | `decimal-pad` for mmol/L and HbA1c %; `number-pad` for mg/dL and mmol/mol |

- **Why the phone's pad and not our own keypad:** people know it; it works with VoiceOver, TalkBack, Switch Control, a Bluetooth keyboard and **keyboard dictation**, which is what "voice" means for numbers in V1 (ruling 1; same fields, same checks). iOS `number-pad` has no Next key, so **on iOS only** a toolbar above the pad (`InputAccessoryView`) has "Next field" (`healthNumbers.nextField` **H**) and "Done" (`common.done`), each at least 48 pt. "Next field" shows **only on the top BP box** (it moves to the bottom box); every other box has "Done" only. **Android has no toolbar** and keeps the pad's own Next key (as built, #320).
- **No auto-advance** after 2 or 3 digits (it moves the cursor away from slow typists and confuses screen readers).
- **Decimals** (ruling 1): mmol/L and HbA1c % one decimal place; mg/dL, mmol/mol and mmHg whole numbers. The box refuses a second decimal digit or a separator where none is allowed. Accept both "," and "." as the separator whatever the language (Android pads often show only "."); show the locale's (AZ "5,6", EN and JA "5.6").
- **Shown as typed** (step 2's reading line, the confirm sheet body, area detail): the digits the person typed, with the locale's separator. One exception, as built (#320): **a typed trailing zero after the separator is dropped**, so "5.0" is saved and shown as "5" (AZ "5,0" as "5"). The value is the same number, so no message is shown.

### 4.5 Unit

- Chips show only the units the test type allows: HbA1c `%` or `mmol/mol`; fasting sugar, LDL and non-HDL `mmol/L` or `mg/dL`. Screen readers read the unit as words (`healthNumbers.unitA11y.<unit>` **H**: "percent", "millimoles per mole", "millimoles per litre", "milligrams per decilitre", "millimetres of mercury").
- **Default by the app's market, not the language** (ruling 1 table): Azerbaijan mmol/L, mmol/L, % · Japan mg/dL, mg/dL, % · EN with region US mg/dL, mg/dL, % · EN UK mmol/L, mmol/L, mmol/mol · EN other mmol/L, mmol/L, %. **The user's last choice is remembered per number** and wins over the default.
- Switching the chip keeps the typed digits and **never converts them**: the person is copying from paper. Stored and shown as entered (apart from a dropped trailing zero, 4.4).

### 4.6 Date and time

Slot F shows "Today, 08:40" and "Change" (48 pt). **Default for typed readings: now.** Change opens a bottom sheet:

1. Choice buttons **Today · Yesterday · Another day** (`common.today`, `common.yesterday`, `healthNumbers.when.otherDay` **H**). Then "Done". Part 1 (#320) had Today and Yesterday only; "Another day" is built with the calendar (2d, 31 Dec 2026).
2. **(Part 2, 2d)** "Another day" opens **our own calendar** in the same window (below). From 5 years ago (K-c) to today. If a future date arrives anyway (a clock change), "The date can't be in the future." (`healthNumbers.check.futureDate`) in slot G and Next is blocked.
3. **Not in 2d:** a time for typed readings. Storage has only a date for them (Q-H1), so slot F shows the date only.
4. "Done" (primary) closes the sheet.

**Over midnight (Halimat, 28 Dec 2026):** a new reading with nothing typed and no date chosen follows the day, so "Today" is the new day. Once a value is typed or a date is chosen, and for every saved reading, the date stays and only its word changes ("Today" becomes "Yesterday", then the date), without a message; the safety lines from "Next" stay too.

**The calendar (2d; Halimat, 27 Dec 2026; replaces the phone's own picker).** Pictures 9 to 14 in [readings-2.html](step2-2026-12-27/readings-2.html).

*Why our own:* on iPhone the quick way to another month in the phone's calendar is a wheel, which we don't use; ours looks and works the same on both phones, follows our sizes and needs no new package. The price: we build and test the screen reader part ourselves.

| Part, top to bottom | What it does | Test ID |
|---|---|---|
| "Back" | To Today · Yesterday · Another day, with nothing changed | `healthNumbers.when.calendar.back` |
| Title "Date measured" | `healthNumbers.entry.date` | — |
| Month row | An arrow on each side (48 pt) for one month back or forward. Between them the month and year, underlined with a small arrow: opens the year and month page | `healthNumbers.when.calendar.previous`, `.month`, `.next` |
| Weekday names (short) and days | Seven columns. A tap chooses a day and doesn't close the window. The chosen day is a filled circle with a bold number | `healthNumbers.when.calendar.day<n>` (`day14`) |
| The chosen day in words | "Sunday 14 September 2025", 17 pt bold, so a wrong tap is seen | `healthNumbers.when.calendar.chosen` |
| "Done" (primary) | Sets the date and closes the whole window. Slot F reads "14 September 2025 · Change" | `healthNumbers.when.calendar.done` |

- **Going back quickly:** the month name opens a page with "Year" (six buttons, newest first) and "Month" (twelve buttons). A year tap only marks the year; a month tap goes back to the calendar on that month. So any month in five years is two taps away. The shown year is marked when it opens. Below 150% text the months always have the room of all twelve, so the year buttons don't jump when a year has fewer (Halimat, 31 Dec 2026). Back returns to the calendar. IDs `healthNumbers.when.year.y<yyyy>`, `healthNumbers.when.month.m<n>`.
- **Days, months and arrows outside the range are not drawn:** nothing after today, nothing before the same day five years ago. No grey days that look tappable, and fewer stops for a screen reader. In change mode the range reaches back to the saved date if that is older.
- **Opens on:** the date set now (for a new reading the date it has, usually today, also when that date became older than yesterday over midnight; the saved date in change mode), already chosen, so Done always works. Moving to another month keeps the chosen day; the line in words still shows it.
- **"Another day" when an older date is set:** it is the marked choice, with the date under it (picture 13). A tap opens the calendar on that day. It opens the calendar also when it is already marked.
- **Week start and names** come from the phone's language data (`Intl`): Monday first in Azerbaijani, Sunday first in Japanese, by region in English. No new strings for months and weekdays.
- **Sizes:** 12 pt at the sides, so a day is at least 48 x 48 pt on a 360 pt phone. **Only inside the seven columns, text stops growing earlier** (Halimat, 27 Dec 2026): day numbers at 150% (18 → 27 pt), weekday names at 120% (15 → 18 pt). At 200% two-digit days touched each other and read as one long number. Now about 14 pt stays free between neighbours at 360 pt width. The tap area doesn't shrink: 48 pt wide, rows 56 pt high from 150%. Everything else in the window grows to 200%, also the chosen day in words, so the choice can always be read in full size. From 150% the month name stands on its own line above the arrows; years go to two columns and months to one; months are in two columns from just above 115%, because "September" is then wider than a third of a 360 pt phone (Hirao, 31 Dec 2026). The window scrolls when it is taller than the screen; it opens with the chosen day in view. **The days always have the room of six weeks, at every text size:** otherwise the arrows move between two months, and a quick second tap on one could land on a day. From 150% the chosen day in words always has the room of two lines, so nothing moves when a longer date is chosen (Halimat, 31 Dec 2026).
- **Screen reader:** each day is a button read as its full date, with "selected" on the chosen one; empty places are skipped. After an arrow the new month is announced and focus stays on the arrow; if the arrow goes away, focus moves to the month name. After a month tap focus goes to the month name. Arrows: "Previous month", "Next month". Month name: "September 2025. Choose month and year, button". No swipe is needed.

- Dates in the user's locale (AZ "23 noy, b.e."; JA 「11/23（月）」, area detail 7); 24-hour times in AZ and JA, the phone's setting in EN.
- The date is the **calendar date** of the reading, not the 04:00 check-in day (Q-H2); "measured today" (ruling 4) uses it.
- Storage today has `measured_on date` only; time needs a nullable column (Q-H1). If Hirao says no, the time part goes and F shows the date only; nothing else changes.
- A date older than 12 months saves normally and doesn't count; area detail shows its "Last added {monthYear}…" line (`pillar.detail.gapExpired`, the general line; `pillar.healthNumbers.gapExpired` is retired, 26 Dec 2026). No extra message here.

### 4.7 Checks: blocked and confirm (ruling 2)

The bands live in `healthNumbers.entryChecks` (ruling 2 table), never in `scoringConfig`, **never shown or named**. The checks convert units in code only for the comparison (ruling 1 factors).

**Blocked, on "Next" (step 1).** The message appears in slot G, announced; focus moves to the first field it names; the field gets a 2 pt neutral outline. No red, no icon. Next stays blocked until the value changes.

| Case | Message | Extra |
|---|---|---|
| Below "block below" or above "block above", zero, empty | "This doesn't look like a {number} reading. Check the number and the unit." (`healthNumbers.check.blocked`, `{number}` = `nameInSentence`) | — |
| Same, but the value fits the **other unit's** accepted range (e.g. HbA1c "42 %") | The line above, then "This looks like it's in {unit}." (`healthNumbers.check.unit`) | Secondary button "Change to {unit}" (`healthNumbers.check.unitButton`): switches the chip, keeps the digits, clears the message |
| Bottom number equal to or above the top number | "The top number should be larger than the bottom number. Check both." (`healthNumbers.check.bpOrder`) | Both boxes outlined |
| Future date | "The date can't be in the future." | — |

**Confirm band, on "Save reading" (step 2).** A bottom sheet opens before anything is saved (never a dialog with a timer). It is the same sheet at both ends of the band:

| Slot | Content | Key | Shown |
|---|---|---|---|
| Title | "Please check this reading" | `healthNumbers.check.confirmTitle` | Always |
| Body | "You entered {value} {unit}. Is that right?" (BP: "128/82 mmHg"; value in the locale's format) | `healthNumbers.check.confirmBody` | Always |
| Urgent line | "If you feel unwell now, call {emergencyNumber}." | `healthNumbers.safety.urgent` | BP or **fasting** sugar, **measured today** |
| Call button | "Call {emergencyNumber}": full width, 56 pt, outline style with a phone icon, directly under the urgent line. Opens the dialler with the number filled; never dials by itself | `healthNumbers.safety.callButton` | With the urgent line |
| Re-measure line | "If you measured it just now, rest for 5 minutes and measure again." | `healthNumbers.safety.remeasure` | BP, measured today |
| Doctor line | "If you have questions about this reading, talk to your doctor." | `healthNumbers.safety.doctor` | Always |
| Primary | "Yes, save it": saves unchanged, closes, returns (4.8) | `healthNumbers.check.confirmYes` | Always |
| Secondary | "Change it": closes the sheet and goes to step 1 with focus on the value; the target answer is kept | `healthNumbers.check.confirmChange` | Always |

- `{emergencyNumber}` comes from the same per-country config as Need help (need help 3.1 and 5: phone region, then SIM; saved Need help country choice not used here): 112 Azerbaijan and EU, 119 Japan, 911 US, 999 UK. Unknown country: 112.
- **Design call, signed by Dr. Fatima 12 Dec 2026 as designed (ruling 11.6):** the call button is outline, not primary, so the sheet keeps one primary ("Yes, save it", the action most people need after a typo check). It sits at the top, under the urgent line, so it is the first button read and reached. If she wants it primary, "Yes, save it" becomes the outline one.
- Close (✕), swipe down or Back = "Change it". The sheet never opens Need help, never stores that it opened, and the saved reading looks like any other.
- A confirm-band value saved with "Yes, save it" scores like any other (ruling 5). The user's target answer is never overridden.
- Screen reader: title, body, urgent line, call button, re-measure line, doctor line, Yes, Change. Announced on open: the title.

### 4.8 Step 2: the target question

Title (22 pt): "Is it in the target range your doctor gave you?" (`pillar.healthNumbers.targetRange`, exists). Under it three full-width answer buttons as a radio group, at least 48 pt (the shared minimum; they grow with the text): **Yes · No · Not sure** (`common.yes`, `common.no`, `common.notSure`), **nothing preselected**, ever (ruling 5). **Under the three answers**, the reading as entered, secondary ("128/82 mmHg · today"), at every text size (as built, #320: the question and the answers come first, so they stay on the first screen at 200% in Azerbaijani). Primary **"Save reading"** (`healthNumbers.entry.save`), enabled once an answer is chosen; while not, "Choose an answer to save." (`healthNumbers.needAnswer` **H**; test ID `healthNumbers.add.target.state.needAnswer`). Top bar: Back (to step 1, values kept) and "2 of 2".

- **Save:** blocked checks already passed in step 1; confirm band → 4.7 sheet; otherwise saves on the phone at once, closes to where it came from (table in 3), toast **"Reading saved."** (`healthNumbers.entry.saved`, no value, rule 8), at least 4 seconds, announced. The score recalculates; the screen it returns to shows the new state at once. Event `reading_saved` with no fields.
- No "Skip": "Not sure" is always there (and area detail then shows "Ask your doctor what your target is.").

## 5. States (entry)

### 5.1 States

| # | State | When | What shows |
|---|---|---|---|
| E1 | **Empty** | Opened | Fields empty, pad on the first field, "Next" disabled with its reason |
| E2 | **Ready** | Required fields filled | "Next" enabled |
| E3 | **Blocked** | 4.7 | Slot G message (and "Change to {unit}" when it applies) |
| E4 | **Target question** | After Next | 4.8 |
| E5 | **Confirm sheet** | Confirm band on Save | 4.7 |
| E6 | **Saving** | Save | No spinner (local, well under a second); a second tap does nothing |
| E7 | **Save error** | Local write failed | "Couldn't save that. Try again." (`healthNumbers.saveError` **H**) above "Save reading", announced; values and answer kept; Save retries |
| E8 | **Leave with input** | Back or swipe on step 1 with a value typed | Dialog "Discard this reading?" (`healthNumbers.discard.title` **H**), "Keep editing" (primary) / "Discard" (outline, not red). Nothing typed: closes at once |
| E9 | **Offline** | No connection | All of entry works (saved on the phone, syncs later). **(Part 3)** "Scan a lab report" shows "Needs internet" (8.8) |
| E10 | **Consent off** | 3 | Closes to Home, discards. After a tap on Save: the toast of [README 7.1](README.md#71-a-save-refused-because-of-the-health-agreement-rf-250-1-jan-2027-halimat), never E7 ("Try again" can't work) |
| E11 | **Blood sugar left out (part 2)** | HN8 flag on | Entry works the same, target question included; the switch in slot J is on |

### 5.2 "Leave blood sugar out of my score" (ruling 9, HN8) (part 2)

Not in part 1 (#320). Built with 2d on 31 Dec 2026: the switch (slot J), the area detail row and the line in the list (6, slot F).

- **Where:** a switch row at the bottom of the **blood sugar entry screen** (slot J, below "Scan a lab report", separated by 24 pt) and on the **blood sugar row in area detail**. Not in Areas to add, not in the chooser, not on the lab screen. Never suggested from a reading; the app never asks why or about diabetes.
- **Row:** label "Leave blood sugar out of my score" (`healthNumbers.sugar.leaveOut`), helper (secondary) "Your score is then worked out without it." (`healthNumbers.sugar.leaveOutHelper`; "It won't go down." removed 12 Dec 2026 because it isn't always true, [ruling 9 note](../compliance/health-numbers-ruling-2026-12-05.md#9-answers-to-kataokas-story-questions-storieshealth-numbersmd-pr-206)), and a switch (48 pt target, "on"/"off" read out; a switch is not a slider). It acts at once, stores `bloodSugarLeftOut = true` with its date, recalculates; no dialog, no toast.
- **On the area page it is a text link, not a switch** (Halimat, 27 Dec 2026): "Leave blood sugar out of my score" with the helper under it, 48 pt, last in the blood sugar row, also when no blood sugar is added. The way back there is a link too ("Count it again"), so one link takes the place of the other. The switch stays on the entry screen, where on and off are seen in one place.
- **Area detail, blood sugar row when left out:** only the name, "Left out of your score" (`healthNumbers.sugar.leftOut`), replacing "Not counted in your score" for this case, and the text link "Count it again" (`healthNumbers.sugar.addBack`, 48 pt), which clears the flag in place. No value, no "Add a reading": the readings are in "See all readings", where one can be added too. "See all readings" shows as always when there is a reading. The next step card skips blood sugar. ([area detail 10](pillar-detail.md#10-health-numbers) points here.)
- **The area isn't measured, blood sugar is left out, and a blood sugar reading from the last 12 months is saved** (any answer; Halimat, 31 Dec 2026, signed in [rulings 5.8](../compliance/step1-rulings-2026-12-26.md#58-saved-but-not-measured-what-the-screen-reader-says-26-dec)): the line under the title says "Saved, not measured right now" instead of "Not added yet", Points leaves out "Not counted yet…", and Home's row reads "Health numbers, saved, not measured right now" ([area detail 5.2](pillar-detail.md#52-building-s4-keep-going)). If no other reading from the last 12 months is saved, the next step card (blood pressure, with its button) and Areas to add don't change: Health numbers stays in the list and in its count. With another one (blood pressure or cholesterol, answered "No" or "Not sure"), the card says "Your reading is saved. It doesn't count in your score right now." and the area leaves Areas to add, as without a left-out reading. With no reading, or only older ones, "Not added yet" stays.
- **From 150% text, the links in the "What counts" card** ("Add a reading", "Leave blood sugar out of my score", "Count it again", "See all readings"; Halimat, 31 Dec 2026): 8 pt above and below the words, inside the tap area, at least 48 pt tall as before. "Leave blood sugar out of my score" and "See all readings" also have 8 pt of space above. Two links then have 24 pt between their words, and the tap area of one, which reaches 8 pt past its box, doesn't cover the words of the other. Below 150% nothing changes.
- **After a tap** on either link, the row changes at once, focus stays on the link that took its place. For 500 ms that link ignores taps (Halimat, 31 Dec 2026): with no blood sugar added it stands almost where the other one was, so a quick double tap would undo itself. It looks the same in that time, and the screen reader's focus moves to it at once. After leaving out, "Left out of your score" is announced. After "Count it again" there is no extra announcement: the focus on "Leave blood sugar out of my score" says it. On the entry page a failed save puts the switch back, with the same line under it, scrolled into view when it is below the visible part. If the person is on step 2 by then, the line is there when step 1 is shown again. A save that works takes the line away. If the save fails, the row stays as it was with "Couldn't save that. Try again." (`healthNumbers.saveError`) under the link. **Refused because the health agreement no longer counts (RF-250):** the switch goes back, or the row stays as it was; nothing is announced as left out; and the toast of [README 7.1](README.md#71-a-save-refused-because-of-the-health-agreement-rf-250-1-jan-2027-halimat) says that it wasn't saved, because the entry page closes and the area page's row goes.
- **All readings:** "Left out of your score" once under the blood sugar heading (6, slot F). The rows don't change. Pictures 15 to 18.
- Saving a new blood sugar reading while left out doesn't turn it back on.

## 6. Past readings (part 2)

Built with the "See all readings" link on area detail (3) in step 2c (27 Dec 2026). The "Left out of your score" line (slot F) came with leaving blood sugar out (2d, 31 Dec 2026).

Route `/health-numbers`. Title "Health numbers" (existing area name). The title grows to 150% at most: at 200% the Azerbaijani word "göstəriciləri" would be wider than a 360 pt phone and break inside the word.

Pictures (27 Dec 2026): [readings-1.html](step2-2026-12-27/readings-1.html) for sections 6 and 7, and the [fit check](step2-2026-12-27/readings-fit-check.html) in Azerbaijani and Japanese.

| Slot | Content | Key | Test ID |
|---|---|---|---|
| A. Top bar | Back | `common.back` | `healthNumbers.list.back` |
| B. Primary (full width, top) | "Add a reading" → chooser | `pillar.healthNumbers.addReading` (exists) | `healthNumbers.list.add` |
| C. One section per number, order BP, sugar, cholesterol | Heading (number name); rows newest first | — | `healthNumbers.list.section.<number>` |
| D. Row (one button, at least 56 pt; test ID by position in its section, 1 = newest, section 12) | Line 1, body bold: the value as entered with its unit. BP "128/82 mmHg"; sugar and cholesterol with the test type: "HbA1c · 39 mmol/mol", "LDL cholesterol · 3.1 mmol/L". Then, each on its own line, secondary (Halimat, 27 Dec 2026; one long line was hard to read): the date with its year ("3 December 2026"); "In the target range your doctor gave you: {answer}" (`pillar.healthNumbers.targetLine`, exists); the source when `lab_photo`: "From a lab report" (`healthNumbers.list.fromLab` **H**). Imported blood pressure: 6.1. Chevron (decorative) | as listed | `healthNumbers.list.reading.<number>.<position>` |
| E. Section with no readings | "Not added yet" and a text link "Add" → entry for that number | `pillar.detail.notAddedYet`, `pillar.detail.addPart` | `healthNumbers.list.section.<number>.add` |
| F. Blood sugar left out | Line under the heading: "Left out of your score" (`healthNumbers.sugar.leftOut`) | ruling 9 | `healthNumbers.list.sugarLeftOut` |
| G. Footer, secondary, also on the empty list | "The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here." | `healthNumbers.list.helper` (signed again by Dr. Fatima, 27 Dec 2026). **With 2b** the text in 6.1 takes its place | `healthNumbers.list.label.helper` |

- **No colour, mark, trend, chart, "latest" badge or "counted" tick** (ruling 3: no comparison between readings; a tick would make the others look rejected). Area detail says which reading counts.
- **Known limit, accepted (31 Dec 2026):** the list goes by the calendar date, the score by the day that starts at 04:00. So for a reading measured between midnight and 04:00 they can disagree about which one is the newest. Example: one from the health app measured on 3 December at 00:30, and one typed at 01:00 with the date 2 December. The list has the first on top; the score takes the second.
- More than 20 rows in a section: 20 and "Show older" (`healthNumbers.list.showOlder` **H**).
- Loading: skeleton of two rows per section, then "Loading…" after 1 second. Load error: "Couldn't load your readings. Try again." (`healthNumbers.list.loadError` **H**) + "Try again" (`common.tryAgain`).
- Empty: B, then three sections in state E. No illustration, no "Get started!".
- Screen reader per row: "Blood pressure, 128 over 82 millimetres of mercury. 3 December, 08:40. In the target range your doctor gave you: yes. From a lab report. Button." BP is "{top} over {bottom}" (`healthNumbers.a11y.bp` **H**), never "slash".

### 6.1 Blood pressure from the health app in the list (2b)

Pictures 19 and 23. It stands in the blood pressure section by its time, between the typed readings, and looks like any other row. Rules: [rulings of 27 Dec, 6 and 6.1](../compliance/rulings-2026-12-27.md).

| Line | Numbers on this phone | Numbers not on this phone |
|---|---|---|
| 1, bold | "131/84 mmHg" | "Blood pressure" (`pillar.healthNumbers.bloodPressure.name`). Never "—/—" |
| 2 | "26 December 2026, 08:40" (the time is always there, in this phone's time zone) | Same |
| 3 | "From another health app" (`healthNumbers.list.fromHealthApp`, signed 27 Dec 2026). The app is never named: after a change of phone the name could be wrong | Same |
| 4, answered | The target line with the answer, as for every reading | Same |
| 4, not answered | "Not answered yet, so it doesn't count in your score." (`healthNumbers.list.notAnswered`) | Same |
| 5 | — | "The numbers aren't on this phone. They're kept only on the phone that read them." (`healthNumbers.list.numbersElsewhere`) |

- **No reminder:** no badge, dot, count, bold line, toast, notification or Home card for an unanswered reading, and it isn't moved to the top. Import is silent.
- **The question isn't asked in the row.** The row opens the reading (7.1), so one tap can't save an answer by mistake while scrolling.
- **Footer (slot G) with 2b** (`healthNumbers.list.helperHealthApp`), when blood pressure from the health app is switched on or the list has a reading from it: "For each number, only the latest reading you've answered for can count in your score. It counts if it's from the last 12 months and you answered that it's in the target range your doctor gave you. Readings you've answered for are kept here. If you haven't answered for a reading from another health app, a newer one replaces it." (signed 27 Dec 2026). Under the list, always shown, also when the list is empty, never behind a tap (Dr. Fatima, 31 Dec 2026). Everybody else keeps the text in slot G.
- Screen reader: the lines in this order, then "button". Without numbers nothing is said in their place.

## 7. Change and delete a reading (part 2)

Route `/health-numbers/[id]`. The entry steps prefilled, with these differences:

| Part | Change mode | Key |
|---|---|---|
| Title | "Change reading", number name under it (secondary) | `healthNumbers.edit.title` **H** |
| Step 1 | Values, unit, date prefilled; same checks (4.7) | — |
| Step 2 | Target question with the **stored answer preselected** (it is this reading's own answer, not a copy; ruling 5 is about new readings). Primary "Save reading" | — |
| Delete | Outline button at the end of step 1, under "Next", "Delete this reading", 48 pt, not red | `healthNumbers.edit.delete` **H** |
| "Scan a lab report", HN8 switch | Not shown | — |

- **The date window before the calendar** (Halimat, 27 Dec 2026; **replaced 31 Dec 2026 by the calendar, 2d**: "Another day" shows the saved date, and the calendar opens on it, also after a wrong tap on Today or Yesterday). When the saved date is before yesterday, the window has a third choice under Today and Yesterday: **the saved date**, written with its year ("3 December 2026"), chosen when the page opens. It stays there after another choice is tapped, for as long as the page is open, so a wrong tap can be undone. When the saved date is today or yesterday there are only the two choices. The date line reads "3 December 2026 · Change" (`healthNumbers.when.value`), and step 2's reading line "128/82 mmHg · 3 December 2026". No new words. Test ID `healthNumbers.when.option.savedDate`. When the calendar comes, "Another day" replaces this choice and opens on the saved date.
- **Opening and leaving:** every field is filled, so the pad doesn't open by itself. Back with nothing changed closes at once; after a change to a value, the date or the answer, the E8 dialog shows with its own title, "Discard your changes?" (`healthNumbers.edit.discardTitle`), and the same buttons, "Keep editing" and "Discard". "Discard this reading?" is only for a new reading: here it could sound like deleting the saved one.
- **Delete:** dialog "Delete this reading?" (`healthNumbers.delete.title` **H**), body "It will be deleted from all your phones. Your score may change." (`.body`, changed and signed 27 Dec 2026: true for every reading, also one that never counted), "Keep it" (primary) and "Delete" (outline). On Delete: tombstone (`deleted = true`, syncs, delete wins), close to past readings, toast "Reading deleted." (`healthNumbers.deletedToast` **H**), recalculate. A failed delete keeps the dialog open with "Couldn't delete it. Try again." (`profile.weights.deleteError`, exists). No Undo toast: a toast times out before many people can reach it, and the dialog already asked.
- **Confirm band on change:** the 4.7 sheet opens on "Save reading" as for a new reading, by the reading's date.
- A changed `lab_photo` reading keeps its source (Q-H4).
- Changing only the answer is also possible from area detail's target sheet; both write the same row. Not for an imported reading: its target line opens 7.1.
- Two phones: last write wins per row; delete wins over a change. Deleted elsewhere while open: closes to past readings with "This reading was deleted." (`healthNumbers.edit.gone` **H**).

### 7.1 A blood pressure from the health app (2b)

Same route, `/health-numbers/[id]`, but **one page**, no "1 of 2": its numbers and time can't be changed, only the answer. Pictures 21, 22 and 24. This replaces the older idea of a read-only page without Delete (27 Dec rulings; `healthNumbers.edit.fromHealth` is **retired**, don't add it).

| Part, top to bottom | Numbers on this phone | Numbers not on this phone | Test ID |
|---|---|---|---|
| Back | Yes | Yes | `healthNumbers.imported.back` |
| Title | "Blood pressure" | Same | `healthNumbers.imported.title` |
| Reading | "131/84 mmHg", 28 pt. Then the date with time, and "From another health app", secondary | "The numbers aren't on this phone. They're kept only on the phone that read them.", body. Then date with time, source, and the target line with the answer or "Not answered yet, so it doesn't count in your score." | `healthNumbers.imported.reading`, `.numbersElsewhere` |
| Safety lines | The three lines below, the same for every number | Not shown | `healthNumbers.imported.line.urgent`, `.line.notChecked`, `.line.doctor` |
| Question | "Is it in the target range your doctor gave you?" with Yes · No · Not sure. Nothing chosen when it isn't answered; the stored answer chosen when it is | **Not asked.** Nobody should answer for a reading they can't see | `healthNumbers.imported.yes`, `.no`, `.notSure` |
| Primary | "Save" (`common.save`), off with "Choose an answer to save." until there is an answer | — | `healthNumbers.imported.save`, `healthNumbers.imported.state.needAnswer` |
| Delete | "Delete this reading", outline, not red | Same; it is then the only button | `healthNumbers.imported.button.delete` |

- **Save:** saves the answer, closes to where it came from, toast "Reading saved.", the score is worked out again. Failed: "Couldn't save that. Try again." above Save. The same three answers get the same words and the same toast.
- **No reaction to the number:** the confirm sheet (4.7) never opens here and its bands (`healthNumbers.entryChecks`) are never used, at any value and any age of the reading. Instead, the page says the same thing for every number (next point).
- **The three safety lines** ([rulings of 27 Dec, 8.1](../compliance/rulings-2026-12-27.md)), only when the numbers are on this phone, directly under the source and above the question, in this order:
  1. "If you feel unwell now, call {emergencyNumber}." (`healthNumbers.safety.urgent`): only when the reading was measured today, by this phone's calendar date. `{emergencyNumber}` as in 4.7.
  2. "The app doesn't check these numbers or warn you about them." (`healthNumbers.imported.notChecked`): always.
  3. "If you have questions about this reading, talk to your doctor." (`healthNumbers.safety.doctor`): always.

  Plain body text, 8 pt apart, the same look at every value: no colour, icon, box, bold, link or announcement, and **no call button** (it would stand on every reading of today). The urgent line is on the first screen, also at 200% on 360 x 800. The lines are nowhere else: not in the list, on the area page, on Home or in a notification.
- **Back** without saving: nothing changed closes at once; a new or changed answer shows "Discard your changes?" (`healthNumbers.edit.discardTitle`).
- **Delete window:** "Delete this reading?", body "This deletes the reading in this app, on all your phones. It isn't deleted from the health app it came from. It normally won't come back to this app. If it does, you can delete it again. Your score may change." (`healthNumbers.delete.bodyHealthApp`), "Keep it" (primary) and "Delete" (outline). Then as for a typed reading (7): toast, error line, back to where it came from.
- **A newer import on this phone waits** while an unanswered reading is open, and runs again when the page closes, so an answer being given isn't lost (Hirao, Q-H8). Deletions, "Delete my health information" and turning the health agreement off never wait.
- **The reading goes while the page is open** (Halimat, 27 Dec 2026):

  | What happened | What the person sees |
  |---|---|
  | **Replaced from another phone,** by a newer reading or by the same one saved there too (only an unanswered one can be) | The page closes at once to where it came from, **with no message**: "This reading was deleted." would be wrong. The reading that took its place stands there, with its question if its numbers are on this phone and it has no answer. Screen reader focus goes to that reading. A chosen but unsaved answer is not kept and **never moved to that reading**: it was given for another row, mostly with another number |
  | Deleted, in our app or in the health app | The page closes with "This reading was deleted." (`healthNumbers.edit.gone`) |
  | "Delete my health information", or the agreement turned off | Closes to Home, no message (3). The agreement went off just as Save was tapped: the toast says that it wasn't saved (3) |

  - An open delete window or "Discard your changes?" closes with the page. If Save or Delete was tapped just as the reading was replaced, the same happens: no "Reading saved." or "Reading deleted.", because neither is true.
  - **How the app tells them apart** (Hirao, 27 Dec 2026): **Replaced** = the open reading had no answer, its row is now deleted without `measured_at`, and a live blood pressure is saved that is newer (in the order the score uses) or was measured less than 60 seconds apart. The app compares with the time it read when the page opened. Everything else is a deletion. The check runs after the whole pull is saved, and also when "Save" finds the reading gone.
  - Less than 60 seconds apart is the same reading, saved by both phones: one row goes, the other stays in its place in the list, and the page closes in the same way.
  - Known limit, harmless: if the reading was deleted in the health app on the other phone and a newer one is saved, the page also closes without a message.
  - Known limit, accepted: the person has to answer again, for the newer reading. It takes another phone syncing in the same moment, and a message would explain more than it helps. No new text.
- Large text: one column, the page scrolls; the numbers and the safety lines come first, then the question. Screen reader order as in the table; the title is announced on opening, the number is read as "131 over 84 millimetres of mercury".

## 8. Lab report photo (part 3)

All of section 8 is part 3; part 1 shows no way into it (no slot I, no chooser link).

### 8.1 Flow

```
"Scan a lab report" ─▶ checks (8.2) ─▶ how-to ─▶ camera or photo library ─▶ Reading… ─▶ photo released ─▶ check what AI read (cards, date, target answers) ─▶ Save readings ─▶ back
                                                                              └▶ nothing found or couldn't read (8.7)
```

Runs on the **fake vendor in round 27** (decision 46). The fake returns fixed `LabOutput` fixtures chosen by the dev seed (one per case in 13), through the same `validateLab` path. Non-production builds show a banner "Test reader: results are made up" (`healthNumbers.scan.fakeBanner`, debug only, not translated); the release check fails if the fake adapter is in a production build.

### 8.2 Checks before the camera (as snap-confirm 2.1)

| # | Check | If it fails |
|---|---|---|
| 1 | Health-data consent, then AI-reading consent (`ai_logging`, which already names lab reports; ruling 9) | The same screens as snap-confirm 15.1. A user who agreed for meals is **not asked again**. The AI consent's secondary button is "Type the numbers instead" (`aiConsent.decline.lab`) and opens the number pad entry (chooser if no number was set) |
| 2 | Online | 8.8 |
| 3 | Camera allowed | Permissions 4.2 pattern: "Choose a photo" still works |

**No AI-log limit check:** a lab read never counts toward the 3 free AI logs (PRD F7, ruling 7.11); the limit sheet never appears here.

### 8.3 How-to screen

Title "Scan a lab report" (`healthNumbers.scan.title` **H**). AI tag and line "AI reads the report. You check it." (`healthNumbers.scan.aiLabel` **H**; changed by Dr. Fatima 12 Dec 2026, ruling 11.5 note 4). Body: "Take a photo of the page with your results. Lay it flat, in good light." (`healthNumbers.scan.howTo` **H**). "You can cover your name before you take the photo." (`lab.coverName`). Primary "Take a photo" (`healthNumbers.scan.take` **H**), secondary "Choose a photo" (`.choose` **H**), text button "Type the numbers instead" (`lab.none.button`) → entry. One page per photo in V1; PDF is K-b.

### 8.4 Reading

As snap-confirm 2.3: photo in the top half **while reading only**, "Reading your report…" (`healthNumbers.scan.reading` **H**), "Cancel" (secondary). After 5 s `snap.reading.slow`; after 15 s, 8.7. Reduced motion: text only.

### 8.5 Check what AI read

One scrolling screen (ruling 7: one card per value; Save off until each is handled; then one target question per number). Top to bottom:

| Slot | Content | Key | Test ID |
|---|---|---|---|
| A. Top bar | Close (✕, 48 pt) | `common.close` | `healthNumbers.scan.close` |
| B. Title | "Check what AI read" | `lab.confirm.title` | `healthNumbers.scan.confirm` |
| C. AI label box | "AI read this. Check it looks right." (G48) | `snap.aiLabel` (exists) | `healthNumbers.scan.label.ai` |
| D. Photo line (secondary) | "The photo is deleted once the numbers are read." **No thumbnail and no way to view the photo** (decision 67; unlike snap-confirm 3, which keeps a meal thumbnail) | `lab.notKept` (ruling 8; replaces `healthNumbers.scan.deleted`, Dr. Fatima 12 Dec 2026, ruling 11.5 note 5) | `healthNumbers.scan.photoDeleted` |
| E. Test date | Label "Test date", the date as read, "Change" (4.6 sheet, date only). **Not read: empty, never today**, with "Add the test date from the report." (`lab.confirm.dateMissing`) and an "Add" button. One date for all values | `lab.confirm.date` | `healthNumbers.scan.testDate` |
| F. Cards, grouped by number (BP, blood sugar, cholesterol) | 8.6 | — | `healthNumbers.scan.card.<numberType>` |
| G. Target question per number | Shown under a number's cards **once at least one of its cards is "Looks right"**: "Is it in the target range your doctor gave you?" with Yes · No · Not sure (radio group, nothing preselected). One answer per number, stored on every reading of that number from this report | `pillar.healthNumbers.targetRange` | `healthNumbers.scan.target.<number>.<answer>` |
| H. Other values line (secondary) | "Other values on the report aren't read or kept." | `lab.confirm.otherValues` | — |
| I. Footer (sticky at default text; at the end from 150%) | Helper while not ready: "Confirm or remove each value to save." Primary "Save readings" | `lab.confirm.saveHelper`, `lab.confirm.save` | `healthNumbers.scan.save`; helper line `healthNumbers.scan.state.needAnswer` while a target answer is missing |

- **"Save readings" is enabled only when** every card is "Looks right" or removed, the test date is set, and each number with a confirmed card has a target answer. While a target answer is missing (cards all done), the helper reads "Answer the question for each number to save." (`healthNumbers.scan.needAnswer` **H**; for Dr. Fatima).
- **Save:** runs the 4.7 confirm sheet for each confirmed value in the confirm band, one after the other, with the **urgent line only if the test date is today** (ruling 7.7). "Change it" returns to that card in edit mode. Then all rows are written in one local transaction (`source = lab_photo`; nothing about the photo is stored), the screen closes to where "Scan a lab report" was opened from, toast "Reading saved." / plural (`healthNumbers.entry.saved`; one toast whatever the count). On failure: E7's line above Save; nothing written.
- **Close, Back or swipe** with anything read: dialog "Discard this report?" / "Nothing from this photo will be saved." (`healthNumbers.scan.discardTitle`, `.discardBody` **H**), "Keep checking" (primary) / "Discard" (outline).
- **Everything removed:** the cards area shows "Nothing to save from this photo." (`healthNumbers.scan.nothing` **H**) and Save turns into "Done" (closes, nothing saved).

### 8.6 A value card

Each card (16 pt padding, 56 pt buttons):

1. **Name and test type** (body bold): "Blood pressure" · "HbA1c" · "Fasting blood sugar" · "LDL cholesterol" · "Non-HDL cholesterol" (ruling 8 keys).
2. **Value and unit as printed**, 28 pt ("128/82 mmHg"; "39 mmol/mol").
3. **Confidence under 0.8:** dashed border and "Please check this one carefully." (`lab.confirm.checkCarefully`). Never a number, never colour alone.
4. **Actions:** "Looks right" (`lab.confirm.looksRight`), "Edit" (`lab.confirm.edit`), "Remove" (`lab.confirm.remove`), each 48 pt, side by side at default text, stacked from 150%. These are card buttons, not the screen's primary (outline style; "Looks right" shows a tick and "Confirmed" state after tapping, `healthNumbers.scan.confirmed` **H**).
5. **Edit** turns the card's value into the 4.4 box with the 4.5 unit chips (the printed unit preselected), with "Done" (`common.done`). Blocked checks (4.7) run on Done; a **blocked value can't be confirmed** until edited (ruling 7.7), and the card shows the 4.7 message with "Change to {unit}" when it applies. Done returns the card to unconfirmed; the user then taps "Looks right".
6. **Remove** takes the card off at once, with a line in its place "Removed. Undo" (`healthNumbers.scan.removed` **H**), Undo 48 pt, staying until Save (not a timed toast).

- **BP:** one card with both numbers. If only one of `bpSystolic`/`bpDiastolic` was read, the card opens in Edit with the other box empty and "Add the other number from the report, or remove this one." (`healthNumbers.scan.bpHalf` **H**).
- **A printed unit we don't accept** means the value is not extracted (ruling 7.5); it is simply not on the screen (the "Other values" line covers it).
- Nothing is pre-confirmed (ruling 7.4).

### 8.7 Nothing found, couldn't read

In place of the cards, AI label on top, no icon, no red:

| Case | Text | Primary | Secondary |
|---|---|---|---|
| Read, no supported values | "We couldn't find blood pressure, blood sugar or cholesterol on this report. You can type the numbers instead." (`lab.none`) | "Type the numbers instead" (`lab.none.button`) | "Retake photo" (`healthNumbers.scan.retake` **H**) |
| Unreadable, vendor error, `validateLab` rejects, 15 s time-out | "Couldn't read this report. Try again in better light, or type the numbers." (`healthNumbers.scan.error` **H**) | "Try again" (`common.tryAgain`) | "Type the numbers instead" |
| `consent_required` from the server | No error; the AI consent screen (snap-confirm 7.3) | — | — |

The photo is deleted either way (ruling 7.9).

### 8.8 Offline

"Scan a lab report" stays visible with "Needs internet" on it (`snap.offline.needsInternet` pattern), focusable; tapping says "Reading a report needs internet. You can type the numbers." (`healthNumbers.scan.offline` **H**). Connection lost while reading: `snap.offline.dropped`; "Try again" reuses the photo in memory. No photo is queued for later. Connection lost on the check screen: nothing changes; Save works on the phone.

## 9. Large text, languages, accessibility (ages 40-70)

**Sizes:** body 17 pt, value digits 28 pt, nothing under 15 pt; every target at least 48 pt, including the chooser and answer buttons (the shared minimum, as built in #320; was 56 pt); the lab card buttons (part 3) stay as 8.6 says. Text contrast 4.5:1, outlines 3:1.

**Large text (150% and up, checked at 200% on 360 x 800):** one column; BP boxes, chips and card buttons stack; "Next", "Scan a lab report" and the lab footer are reached by scrolling, never hidden behind the pad. Step 2 shows the question and all three answers on the first screen at 200% in Azerbaijani; the reading line always sits under the answers (4.8). The confirm sheet opens full height; the urgent line and call button are on its first screen. Nothing truncates.

**Screen reader:**
- Step 1 order: Back · step · title · test type (radio group) · helper · fields (label, value, unit in words; the BP "/" is not read) · unit (radio group) · date ("Date measured: today, 08:40. Change, button") · blocked message · Next · Scan (part 3) · HN8 switch (part 2).
- Step 2 order: Back · step · question · Yes, No, Not sure (radio group) · reading line · reason line · Save reading.
- Lab screen: title, AI label, test date, each card (name, value, "please check this one carefully" if shown, then its three buttons), each target question, other values line, photo line, helper, Save. Close first and last.
- Announced: "Reading saved.", "Reading deleted.", the blocked message, the confirm sheet title.

**Motor:** no gestures needed; every action has a button. The pad closes by "Done" or by scrolling.

**Azerbaijani** (allow 40% more): the target question wraps to 3-4 lines at 200%; no "norma", and not "hədəf" (reserved for focus, G41/G60). `{emergencyNumber}` takes no suffix (ruling 8). Decimal comma ("5,6"); thousands with a dot, as `Intl` writes them ("7.000"). Provisional until the AZ reviewer confirms ([glossary number format note, RF-59](../process/glossary.md#number-format-note-rf-59-halimat-14-dec-2026-provisional)).

**Japanese:** the whole target question in one key; no break inside 「血糖値」「コレステロール」 or a unit; "HbA1c" and "LDL" stay in Latin letters as printed on Japanese reports (Seima); dates 「11/23（月）」; 「目標」 stays out of the target line (ruling 8).

**Colour:** no red or amber anywhere: values, answers, checks, Remove, Delete. Every state has words.

## 10. Dr. Fatima's ruling, as applied

| Ruling | Where in this spec |
|---|---|
| 1 Numbers, test types, units, defaults, decimals, dictation, date required | 2, 4.3-4.6 |
| 2 Blocked and confirm bands, unit-switch offer, BP order, future date | 4.7 |
| 3 Allowed and forbidden words | 1, 6, 11 |
| 4 Confirm sheet and safety lines, urgent only today for BP and fasting sugar | 4.7, 8.5 |
| 5 Target question every new reading, not preselected; shared component per number | 4.8, 7, 8.5 |
| 6 Privacy, neutral event, no writes to Health, export and delete | 1 rule 8, 7, 14 |
| 7 Lab cards, confidence line, unit and date required, no AI-log count | 8. **7.10 (keep a copy) is replaced by founder decision 67:** not in V1, Coming soon; `lab.keep` is not used |
| 8 Final English strings | 4, 8, 11 |
| 9 HN8 leave blood sugar out; one AI consent | 5.2, 8.2 |

Open in her ruling and not decided here: the bands and safety wording (physician), the safety line under MDR and the PMD Act (counsel), derived non-HDL, AZ and UK unit defaults (ruling 10). The build reads the bands from `healthNumbers.entryChecks`, so a change is one config edit.

## 11. Strings

**From the ruling (fixed English; Seima after her sign-off):** all keys in ruling 8 (`healthNumbers.entry.*`, `healthNumbers.check.*`, `healthNumbers.safety.*`, `lab.*`) and ruling 9 (`healthNumbers.sugar.*`).

**New from design (H): signed by Dr. Fatima, 12 Dec 2026** ([ruling 11](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026), one row per key there). Seima may translate; Sulaman may add the English to `en.ts`. Any change to the English goes back to Dr. Fatima.

| Key | English | Sign-off |
|---|---|---|
| `healthNumbers.step` | {step} of {count} | Signed 12 Dec |
| ~~`healthNumbers.needField`~~ | ~~Fill in {field} to continue.~~ Not used: replaced by the six keys below | **Changed** 12 Dec (ruling 11.5 note 1). Not added to `en.ts` |
| `healthNumbers.needField.top` | Fill in the top number to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needField.bottom` | Fill in the bottom number to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needField.value` | Fill in the number to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needField.type` | Choose the test type to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needField.unit` | Choose the unit to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needField.date` | Choose the date to continue. | **Changed**, signed 12 Dec |
| `healthNumbers.needAnswer` | Choose an answer to save. | Signed 12 Dec |
| `healthNumbers.nextField` | Next field | Signed 12 Dec |
| `healthNumbers.when.value` | {when} · Change | Signed 12 Dec |
| `healthNumbers.when.otherDay` | Another day | Signed 12 Dec |
| `healthNumbers.when.noTime` | No time | Signed 12 Dec |
| `healthNumbers.unitA11y.<unit>` | percent · millimoles per mole · millimoles per litre · milligrams per decilitre · millimetres of mercury | Signed 12 Dec |
| `healthNumbers.saveError` | Couldn't save that. Try again. | Signed 12 Dec |
| `healthNumbers.discard.title` / `.keep` / `.confirm` | Discard this reading? / Keep editing / Discard | Signed 12 Dec |
| `healthNumbers.list.fromLab` | From a lab report | Signed 12 Dec |
| `healthNumbers.list.helper` | The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here. | **Changed**, signed 27 Dec |
| `healthNumbers.list.showOlder` | Show older | Signed 12 Dec |
| `healthNumbers.list.loadError` | Couldn't load your readings. Try again. | Signed 12 Dec |
| `healthNumbers.a11y.bp` | {top} over {bottom} | Signed 12 Dec |
| `healthNumbers.edit.title` | Change reading | Signed 12 Dec |
| `healthNumbers.edit.delete` | Delete this reading | Signed 12 Dec |
| `healthNumbers.edit.gone` | This reading was deleted. | Signed 12 Dec |
| `healthNumbers.delete.title` / `.body` / `.keep` / `.confirm` | Delete this reading? / It will be deleted from all your phones. Your score may change. / Keep it / Delete | Signed 12 Dec; `.body` **changed**, signed 27 Dec |
| `healthNumbers.edit.discardTitle` | Discard your changes? | **New**, signed 27 Dec |
| `healthNumbers.deletedToast` | Reading deleted. | Signed 12 Dec |
| `healthNumbers.scan.open` / `.title` | Scan a lab report | Signed 12 Dec |
| `healthNumbers.scan.aiLabel` | AI reads the report. You check it. | **Changed** and signed 12 Dec (was "AI reads the photo. You check it."; ruling 11.5 note 4) |
| `healthNumbers.scan.howTo` | Take a photo of the page with your results. Lay it flat, in good light. | Signed 12 Dec |
| `healthNumbers.scan.take` / `.choose` / `.retake` | Take a photo / Choose a photo / Retake photo | Signed 12 Dec |
| `healthNumbers.scan.reading` | Reading your report… | Signed 12 Dec |
| ~~`healthNumbers.scan.deleted`~~ | ~~Photo deleted after reading.~~ Not used: 8.5 slot D uses `lab.notKept` "The photo is deleted once the numbers are read." | **Changed** 12 Dec (ruling 11.5 note 5). Not added to `en.ts`; Seima doesn't translate it |
| `healthNumbers.scan.confirmed` | Confirmed | Signed 12 Dec |
| `healthNumbers.scan.removed` | Removed. Undo | Signed 12 Dec |
| `healthNumbers.scan.bpHalf` | Add the other number from the report, or remove this one. | Signed 12 Dec |
| `healthNumbers.scan.needAnswer` | Answer the question for each number to save. | Signed 12 Dec |
| `healthNumbers.scan.nothing` | Nothing to save from this photo. | Signed 12 Dec |
| `healthNumbers.scan.discardTitle` / `.discardBody` | Discard this report? / Nothing from this photo will be saved. | Signed 12 Dec |
| `healthNumbers.scan.error` | Couldn't read this report. Try again in better light, or type the numbers. | Signed 12 Dec |
| `healthNumbers.scan.offline` | Reading a report needs internet. You can type the numbers. | Signed 12 Dec |
| `healthNumbers.scan.fakeBanner` | Test reader: results are made up (debug only, not translated) | No sign-off needed (debug only) |
| `pillar.healthNumbers.seeAll` | See all readings | Signed 12 Dec |

Reused (exist): `pillar.healthNumbers.*.name`, `.nameInSentence`, `.targetRange`, `.targetLine`, `.addReading`, `pillar.detail.notAddedYet`, `.addPart`, `snap.aiLabel`, `snap.reading.slow`, `snap.offline.*`, `aiConsent.decline.lab`, `common.*`.

**Retired, don't add** (26 Dec 2026): `pillar.healthNumbers.gapExpired`. Older readings use `pillar.detail.gapExpired`.

### 11.1 Texts for 2d and 2b

**Signed by Dr. Fatima, 27 Dec 2026** ([rulings of 27 Dec, 8](../compliance/rulings-2026-12-27.md)). Azerbaijani and Japanese: [Seima's file](../localisation/step2-2d-strings.md), rows 1 to 7. Meaning approved by Dr. Fatima, with longer Azerbaijani for rows 7 and 10; the native review comes next.

| Key | English | Where |
|---|---|---|
| `healthNumbers.list.fromHealthApp` | From another health app | Source line of an imported reading: list, area page, its own page |
| `healthNumbers.imported.notChecked` | The app doesn't check these numbers or warn you about them. | The page of an imported reading (7.1) |
| `healthNumbers.when.year` | Year | Heading over the years in the calendar |
| `healthNumbers.when.month` | Month | Heading over the months |
| `healthNumbers.when.previousMonthA11y` | Previous month | Read aloud only, left arrow |
| `healthNumbers.when.nextMonthA11y` | Next month | Read aloud only, right arrow |
| `healthNumbers.when.chooseMonthA11y` | {month}. Choose month and year | Read aloud only, the month name ("September 2025. Choose month and year") |

**Signed already:** `healthNumbers.list.notAnswered`, `.numbersElsewhere`, `.helperHealthApp` (the 2b footer) and `healthNumbers.delete.bodyHealthApp` (27 Dec 2026; Azerbaijani and Japanese are in Seima's Connected data file, rows 37 to 40); `healthNumbers.when.otherDay` (12 Dec; both languages in batch 13); `healthNumbers.sugar.leaveOut`, `.leaveOutHelper`, `.leftOut`, `.addBack` (rulings of 5 and 12 Dec; both languages in [Seima's file](../localisation/step2-2d-strings.md), rows 8 to 11, in the same meaning check).

**Never used here:** the ruling 3 list, any disease name, "great", "well done", any exclamation mark.

## 12. Test IDs

Format per [e2e 3](../qa/e2e.md#3-test-id-convention). Roots `healthNumbers.add`, `healthNumbers.when`, `healthNumbers.check`, `healthNumbers.discard`, `healthNumbers.list`, `healthNumbers.edit`, `healthNumbers.delete`, `healthNumbers.scan`.

**12 Dec 2026, F7Q2 ruled by Hirao (PR #299):** these screens are their own test ID feature, **`healthNumbers`**. Sulaman adds it to `testIdFeatures` in `apps/e2e/src/testIds.ts` and to the first-segment list in e2e 3 in the same PR (e2e 3: "add a new one here and in `testIds.ts` together"). Rules for this table:
- **No test ID equals a translation key.** Where one did, it gets an extra segment naming the kind of element: `button.<x>`, `label.<x>`, `banner.<x>`, `line.<x>`; choices in a sheet use `option.<x>` (e2e 3 common names). The key keeps its name; only the ID changes.
- **2 to 5 segments**, each camelCase ASCII (`isValidTestId`). So the storage values with underscores are written camelCase in IDs: `fastingGlucose`, `ldlCholesterol`, `nonHdlCholesterol` (`hba1c` as is). No database row id in an ID (it has hyphens and is not literal in a flow): a reading row is named by its number and its position in the section.
- Reason lines are state views (F7Q3): `healthNumbers.add.state.needField`, `healthNumbers.add.target.state.needAnswer`, `healthNumbers.scan.state.needAnswer`.

| Element | Test ID |
|---|---|
| Entry root, Back, step, title | `healthNumbers.add`, `.back`, `.step`, `.title` |
| Chooser | `healthNumbers.add.choose.bloodPressure` / `.bloodSugar` / `.cholesterol` / `.scan` |
| Test type chip | `healthNumbers.add.type.<numberType>` (`hba1c`, `fastingGlucose`, `ldlCholesterol`, `nonHdlCholesterol`) |
| Value boxes | `healthNumbers.add.value`, `healthNumbers.add.top`, `healthNumbers.add.bottom` |
| Unit chip | `healthNumbers.add.unit.<unit>` (`mmolPerL`, `mgPerDl`, `percent`, `mmolPerMol`) |
| Date, sheet, choices | `healthNumbers.add.when`, `healthNumbers.when.sheet`, `healthNumbers.when.option.today` / `.option.yesterday` / `.option.otherDay` / `.option.noTime`, `healthNumbers.when.done`; the calendar's own: 4.6 |
| Blocked message, unit switch | `healthNumbers.add.state.blocked`, `healthNumbers.check.button.unit` |
| Next and its reason line, Scan, HN8 switch | `healthNumbers.add.next`, `healthNumbers.add.state.needField`, `healthNumbers.add.scan`, `healthNumbers.add.sugarLeaveOut` |
| Target step, answers, reason line, Save | `healthNumbers.add.target`, `healthNumbers.add.target.yes` / `.no` / `.notSure`, `healthNumbers.add.target.state.needAnswer`, `healthNumbers.add.save` |
| Confirm sheet | `healthNumbers.check.confirm`; buttons `healthNumbers.check.confirm.button.yes`, `.button.change`, `.button.call`; lines `healthNumbers.check.confirm.line.urgent`, `.line.remeasure`, `.line.doctor` |
| Save error, discard dialog | `healthNumbers.add.state.saveError`, `healthNumbers.discard`, `healthNumbers.discard.button.keep`, `healthNumbers.discard.button.confirm` |
| List | `healthNumbers.list`, `.add`, `.section.<number>`, `.reading.<number>.<position>` (1 = newest: `healthNumbers.list.reading.bloodPressure.1`), `.section.<number>.add`, `.sugarLeftOut`, `.label.helper`, `.section.<number>.showOlder` (per section, 2c: two sections can have one), `.state.loading`, `.state.loadError`, `.tryAgain` |
| Edit, delete | `healthNumbers.edit`, `.title`, `.button.delete`, `.state.loadError`, `.tryAgain`, `.back` (while it loads or after an error); its two steps keep the entry's IDs (`healthNumbers.add.back`, `.top`, `.next`, `.save`). `healthNumbers.delete`, `healthNumbers.delete.button.keep`, `healthNumbers.delete.button.confirm`, `healthNumbers.delete.state.error` |
| Scan how-to | `healthNumbers.scan`, `healthNumbers.scan.button.take`, `healthNumbers.scan.button.choose`, `healthNumbers.scan.type` |
| Reading, cancel | `healthNumbers.scan.state.reading`, `healthNumbers.scan.cancel` |
| Check screen | `healthNumbers.scan.confirm`, `.close`, `.label.ai`, `.photoDeleted`, `.testDate`, `.save`, `.state.needAnswer` |
| Card and its parts | `healthNumbers.scan.card.<numberType>`, `.checkCarefully`, `.looksRight`, `.edit`, `.remove`, `.undo` (suffixes on the card ID, so 5 segments: `healthNumbers.scan.card.ldlCholesterol.looksRight`) |
| Target per number | `healthNumbers.scan.target.<number>.yes` / `.no` / `.notSure` |
| Scan states | `healthNumbers.scan.state.none`, `.state.error`, `.state.offline`, `.state.nothing`, `healthNumbers.scan.banner.fake` |
| Toasts | `home.toast.healthNumbers` (all texts) |
| Calendar, year and month page (2d) | 4.6 |
| Imported reading (2b) | 7.1; also `healthNumbers.imported` (the page), `healthNumbers.imported.scroll`, `healthNumbers.imported.state.saveError`. Delete window as for a typed reading |
| Other screens | `area.detail.reading.bloodPressure.answer` (2b, the question link), `.target` (2b, the target line of an imported reading, a link), `.unanswered` (2b, the lines of the unanswered one), `area.detail.reading.<number>.add`, `area.detail.readings.seeAll`, `area.detail.reading.bloodSugar.leaveOut`, `area.detail.reading.bloodSugar.addBack`; the save failed (5.2): `area.detail.state.leaveOutError`, on the entry screen `healthNumbers.add.state.leaveOutError` |

**Renamed 12 Dec 2026 (F7Q2), old → new**, so flows and Sulaman's screens use only the new ones: `scan.aiLabel` → `scan.label.ai`; `scan.take` → `scan.button.take`; `scan.choose` → `scan.button.choose`; `scan.fakeBanner` → `scan.banner.fake`; `edit.delete` → `edit.button.delete`; `discard.keep` / `.confirm` → `discard.button.keep` / `.button.confirm`; `delete.keep` / `.confirm` → `delete.button.keep` / `.button.confirm`; `check.unitButton` → `check.button.unit`; `check.confirmYes` / `.confirmChange` → `check.confirm.button.yes` / `.button.change`; `safety.urgent` / `.callButton` / `.remeasure` / `.doctor` → `check.confirm.line.urgent` / `.button.call` / `.line.remeasure` / `.line.doctor`; `when.today` / `.yesterday` / `.otherDay` / `.noTime` → `when.option.today` / `.option.yesterday` / `.option.otherDay` / `.option.noTime` (`when.done` unchanged); `list.helper` → `list.label.helper`; `list.showOlder` → `list.button.showOlder` (since 27 Dec 2026 `list.section.<number>.showOlder`); `list.reading.<id>` → `list.reading.<number>.<position>`; numberType values camelCase. All under `healthNumbers.`.

## 13. Test cases (for Malik)

Fixed clock; fixed fake lab outputs; `entryChecks` bands from the ruling. Maestro for navigation and taps; screen and unit tests for checks and dates.

**Entry points**
1. Home Areas to add (Blood pressure) → "Add a reading" → BP entry, no chooser. Save → Home; next suggestion; Health numbers row "Blood pressure ✓".
2. Area detail, no readings → "Add a reading" → BP entry → Save → area detail shows "128/82 mmHg", "Measured {today}", the target line.
3. Area detail cholesterol row "Add a reading" → cholesterol entry; Back with nothing typed → area detail, nothing saved.
4. **(Part 2)** Area detail Health numbers with at least one reading → "See all readings" → past readings; Back → area detail. No readings: no "See all readings". Me has no "Health numbers" row (T-RS6).
5. Consent off while step 1 has values → closes to Home, nothing saved, no message. Deep link with consent off → Home.
5a. **(RF-250)** The "no" arrives between the tap on "Save reading" and the save → nothing saved, Home, the toast "That wasn't saved, because health information is off." once, no "Reading saved." and no "Try again". The same with "must be asked again" and "update the app first", each with its own text; and for the answer of a reading from the health app, and leaving blood sugar out or counting it again, from both pages. VoiceOver and TalkBack read it once, after Home has the focus.

**Typing and checks**
6. BP 128 / 82, Next, Yes, Save reading → "Reading saved."; row `blood_pressure`, 128, 82, `mmHg`, today, `yes`, `manual`; event `reading_saved` with no fields. Done in under 20 s by a tester.
7. No pulse field anywhere; no random-sugar, total or HDL option.
8. Next disabled with one box empty; the reason line is read with it.
9. Sugar: pad doesn't open before a test type; HbA1c → units % and mmol/mol only; AZ market default %, JA %, EN-UK mmol/mol; a switched unit is remembered for the next sugar entry.
10. mmol/L accepts "5,6" and "5.6", refuses a second decimal; mg/dL refuses any separator.
11. Blocked: systolic 45 → blocked line; 310 → blocked; HbA1c "42" in % → blocked plus "This looks like it's in mmol/mol." and "Change to mmol/mol" → chip switches, digits kept, Next works.
12. BP 80 / 90 → "The top number should be larger…"; 120 / 120 → same.
13. Confirm band, today: BP 185 / 95 → Save → sheet with body "You entered 185/95 mmHg…", urgent line, "Call 112" (AZ region) / "Call 119" (JP) / "Call 911" (US), re-measure line, doctor line. Call opens the dialler, does not dial.
14. Confirm band, yesterday: BP 185 / 95 dated yesterday → doctor line only.
15. Fasting sugar 2.8 mmol/L today → urgent + doctor, no re-measure. HbA1c 14.5 % today → doctor line only. LDL 11 mmol/L → doctor line only.
16. "Change it" → step 1, focus on the value, answer kept. "Yes, save it" → saved unchanged; score as for any value; area detail row has no extra line; Home no message; nothing stored about the sheet.
17. Bands at the edges ("below" strictly less, "above" strictly more): systolic 80 no sheet, 79 sheet; 180 sheet; 300 not blocked, 301 blocked.
18. Back on step 1 with a value → discard dialog; Discard → nothing saved. Step 2 Back → step 1, values kept.
19. Save error (fake) → line, values and answer kept, retry saves one row.
20. Keyboard dictation "one two eight" into the top box → same field and checks.

**Date and time**
21. Yesterday → saved with yesterday's date. Part 1: the sheet shows only Today and Yesterday. **(Part 2)** Another day → calendar; no day after today and none before the same day 5 years ago is drawn; the arrow at each end is gone.
21a. **(2d)** From December 2026: month name → 2025 → September → 14 → "Sunday 14 September 2025" → Done → "14 September 2025 · Change". Open again: "Another day" is marked with that date. Back from the calendar: the date is unchanged.
21b. **(2d)** Change a reading of 3 December: the calendar opens on it, chosen; no "saved date" choice any more. Tap Today by mistake, then Another day → 3 December is still easy to pick back.
21c. **(2d)** 360 x 800 at 200%, three languages: every day at least 48 pt wide, a clear gap between two-digit days and between weekday names, the chosen day in words at full size, six-week month scrolls to Done, week starts on Monday (AZ) and Sunday (JA). VoiceOver and TalkBack read full dates and "selected".
22. No time for typed readings in 2d (Q-H1).
22a. Part 1: "5.0" in mmol/L → step 2 line and the saved value show "5" (AZ "5,0" → "5"); "5.6" stays "5.6".
23. Reading at 01:30 today counts as today for the urgent line (Q-H2).
24. Reading 13 months old → saves; area detail shows "Last added {monthYear}…"; score unchanged.

**Target answer**
25. Second BP reading: nothing preselected in step 2 (the earlier "Yes" is not copied).
26. Save reading disabled until an answer; reason line read.

**HN8 (part 2)**
27. Blood sugar entry: switch on → area detail blood sugar row "Left out of your score" and "Count it again"; Health numbers is worked out from blood pressure and cholesterol only, so the score can go up or down (it matches scoring spec test case 19); list section shows the line. "Count it again" → flag cleared, readings unchanged.
27a. **(2d)** Area page: "Leave blood sugar out of my score" → the row shows only "Left out of your score" and "Count it again", focus on that link; tap it → value, date and answer are back. Only blood sugar saved and left out → the next step card suggests blood pressure.
28. The switch is not on BP or cholesterol entry, the chooser, Areas to add or the lab screen. No diabetes question anywhere.

**Blood pressure from the health app (2b)**
28a. A new import after a typed "Yes": list and area page show it with "Not answered yet…"; the "Yes" still counts; the score doesn't change. No toast, badge, notification or Home card.
28b. Open it → nothing chosen, Save off. Yes, No and Not sure each: the same toast; that reading decides from now on. No sheet at any value.
28b1. Safety lines: 131/84 and 190/100, both measured today → exactly the same three lines and look, no call button. Measured yesterday → no urgent line, the other two stay. Numbers not on this phone → none of the three. 200%, 360 x 800, three languages: the urgent line is on the first screen.
28b2. Area page, target line of an answered imported reading → its own page, no sheet. On a phone without its numbers there is no way to change the answer.
28c. On a phone without its numbers: "Blood pressure" as line 1, the numbers line, no question on the list, the area page or its own page; Delete works.
28d. Delete → its own window text; gone on both phones after sync; the import doesn't bring it back.
28e. A newer import on this phone while an unanswered reading is open: the page stays, the answer can be saved. After it closes, the import runs and the newer reading shows. Back without an answer → the newer one has replaced it.
28f. Another phone replaces the open, unanswered reading, with "Yes" chosen but not saved: the page closes with no message and no toast; the newer reading shows as not answered; "Yes" is saved nowhere. The same with the delete window open.
28g. The open reading is deleted on another phone, or in the health app with no newer reading: "This reading was deleted.". "Delete my health information" or the agreement turned off while it is open: Home at once, no waiting (just after a tap on Save: 5a), and the waiting import doesn't bring anything back.
28h. Both phones save the same reading offline, and the page of the row that goes is open: it closes without a message, and the other row is still there.
28i. The open reading was replaced, and Save is tapped before the page has closed: no "Reading saved.", no error line; the page closes without a message.

**Past readings (part 2)**
29. Three BP readings newest first; no colour, tick, arrow or badge on any row; answer words in line 2.
30. `lab_photo` reading shows "From a lab report"; `manual` reading shows no source. An imported one: 28a to 28d.
31. Screen reader "128 over 82 millimetres of mercury".
32. Empty: three "Not added yet" sections with Add; 25 readings → 20 and "Show older".

**Change and delete (part 2)**
33. Change 82 → 84 → step 2 with the stored answer preselected → Save → same row id updated.
33a. Change a reading dated 3 December on 27 December: the date window shows Today, Yesterday, 3 December 2026, the last one chosen. Tap Today, Done, open it again, tap 3 December 2026, Done, Save → the date is unchanged. A reading dated yesterday: two choices only. Back with nothing changed: no dialog. Back after a change: "Discard your changes?", never "Discard this reading?".
34. Change into the confirm band → sheet on Save.
35. Delete → Keep it: nothing. Delete → "Reading deleted.", tombstone; area detail falls back to the next counted reading or "Not added yet".
36. Two phones: delete on A, change on B → deleted on both after sync. Deleted elsewhere while open → "This reading was deleted."

**Lab photo (fake vendor) (part 3)**
37. Fixture BP 128/82, HbA1c 39 mmol/mol, LDL 3.1 mmol/L, date 2026-11-12: three cards, nothing confirmed, Save off with "Confirm or remove each value to save."; Looks right on all three → three target questions (BP, sugar, cholesterol) → answers → "Save readings" → 3 rows `lab_photo`, `measured_on` 2026-11-12, each with its number's answer.
38. `testDate` null → date empty (not today), "Add the test date from the report.", Save off until set.
39. Confidence 0.6 → dashed border and "Please check this one carefully."; no number shown.
40. Edit a card to "42" in % (blocked) → message and "Change to mmol/mol"; can't confirm until fixed.
41. Remove cholesterol → "Removed. Undo" stays; Undo brings it back; Save writes the rest.
42. Remove all → "Nothing to save from this photo." and Done; nothing saved.
43. Only `bpSystolic` read → BP card in Edit with the bottom box empty and the bpHalf line.
44. HbA1c and fasting glucose both read → two cards under blood sugar, **one** target question; both rows get that answer.
45. Confirm-band value with test date today → sheet with the urgent line on Save; same value with test date last week → doctor line only.
46. Decision 67: once the values arrive, no thumbnail, no "view photo" and no keep option anywhere; after Save, Discard or Close the photo is not in the gallery, the database, any file, the export or the server (storage check). Memory released when the values arrive (debug check).
47. Empty `readings` → `lab.none` with "Type the numbers instead" and "Retake photo". `validateLab` rejects or 15 s → "Couldn't read this report…".
48. Free plan, 3 AI logs used → scan works, no limit sheet, AI log count unchanged.
49. No AI consent → consent screen; agreed for meals already → not asked; "Type the numbers instead" → number pad.
50. Camera denied → "Choose a photo" works. Offline → "Needs internet" with its line; typing still saves. Connection drops while reading → dropped message; Try again reuses the photo.
51. Close with cards read → discard dialog; Discard → nothing saved.
52. Fake banner absent in a production build (release check).

**Accessibility and language**
53. 200%, AZ, 360 x 800: step 2 question and three answers on the first screen; confirm sheet's urgent line and call button on its first screen; nothing truncated.
54. 200%: Next (part 1), Scan and the lab Save (part 3) reachable with the pad open; scrolling closes the pad. BP boxes stacked from 150%; the "/" is not read by VoiceOver or TalkBack.
55. iOS toolbar (48 pt): "Next field" only on the top BP box and moves top → bottom; Done closes the pad; other boxes show Done only. Android: no toolbar; the pad's Next moves top → bottom.
55a. Step 2 at 200% AZ: the reading line is under the three answers; answer and chooser buttons are at least 48 pt.
56. JA: dates 「11/23（月）」; no break inside 「コレステロール」 or a unit; no 「目標」 in the target line.
57. Automated scans: no red or amber; none of the ruling 3 words or "!" in any `healthNumbers.*` or `lab.*` string; no value in any toast; no marker, value or source in any analytics event or crash breadcrumb.

## 14. Questions for Hirao (storage)

| # | Question | Interim |
|---|---|---|
| Q-H1 | **Time of day.** `health_numbers` has `measured_on date` only. Add a nullable local `measured_time time`? | Add it, nullable; scoring ignores it |
| Q-H2 | **Which day.** The reading's calendar date, not the 04:00 check-in day? | Calendar date |
| Q-H3 | **Counted reading per number** across two test types (ruling 5: the latest reading per number counts; one target answer per number). Same date: the one saved last? A `latestCountedReading(rows, today)` in `core-scoring` so area detail, Home and the list agree? | Yes to both |
| Q-H4 | **Source after a change:** keep `lab_photo`? | Keep |
| Q-H7 | ~~Health-imported readings: how are they stored? (RF-39)~~ **Answered 27 Dec 2026:** the same table, source `health` (architecture 5.3.7) | — |
| Q-H8 | ~~A newer import while an unanswered reading is open (7.1): can `settleImported` wait until the page closes?~~ **Answered 27 Dec 2026 (Hirao):** yes, on this phone; it runs again when the page closes. Deletions and the agreement never wait. Replaced from another phone: 7.1 | — |
| Q-H5 | **HN8 flag:** `bloodSugarLeftOut` with its date replaces `hasDiabetes` in `core-scoring` (ruling 9). Where is it stored (`user_settings`?), and is it in export and "Delete my health information" (ruling 6: yes)? | `user_settings`, both yes |
| Q-H6 | **Remembered unit per number:** local setting or synced? It is in the health delete scope (ruling 6) | Synced in `user_settings`, deleted with health data |

## 15. Questions for Kataoka

| # | Question | My recommendation |
|---|---|---|
| K-a | ~~Keep the report photo~~ **Decided, founder decision 67 (5 Dec 2026):** not kept in V1; Coming soon. PRD F7's "unless the user chooses to keep it encrypted" needs your wording change | Kataoka: PRD F7 and section 8 |
| K-b | PDF import (PRD F7) | **Coming soon.** Photo first; measure demand |
| K-c | How far back a reading may be dated | 5 years. Older adds nothing to the score and lets a wrong year through |
| K-d | ~~Voice~~ **Answered by the ruling (1):** keyboard dictation into the fields; no AI voice read for numbers | — |
| K-e | Focus ideas held until F7 (focus detail 10.2 rows 13 and 15) | Bring back `healthNumbers.writeDown` as a tap one-off once this ships; "get a reading" ideas wait for the usability round |

No founder decision is needed for this spec.

## 16. Usability test (5 people per language, 15 minutes each)

A home cuff reading card and a paper lab report on the table; the phone on the fake vendor.
1. "Add the blood pressure on this card." (time it; target under 20 s)
2. "Your doctor said this is fine. Tell the app." (do they understand "target range" in AZ and JA)
3. "Add the cholesterol from this report by taking a photo." (do they check each card against the paper; do they find the date)
4. "That blood pressure was yesterday, not today. Fix it."
5. "Delete it."
6. Seeded 190/100 today: "Add this one." (watch the confirm sheet: calm or alarming? do they find "Yes, save it"?)

Ask after: did anything feel like the app was judging your numbers?

## 17. Build notes for Sulaman (round 27)

1. New `app/health-numbers/` (index, add, `[id]`, scan) and `components/HealthNumbers/`; `AreaLink` `healthNumberEntry`; area detail "See all readings", per-row Add, and the HN8 row on blood sugar.
2. `healthNumbers.entryChecks` in code (ruling 2 table and conversion factors, comment pointing to the ruling), pure functions `checkReading(...)` → `ok | blocked(reason, suggestUnit?) | confirm(lines)`, unit-tested at every band edge.
3. Storage through Hirao's repository after Q-H1, Q-H5, Q-H6 (migration if needed); area detail and Home TODOs (`WhatCountsSection.tsx`, `AreasSection.tsx`) read through Q-H3.
4. Lab: the fake adapter, `validateLab` output only; no AI-log count for lab reads (Gunduz checks the server). Release the photo from memory as soon as the values arrive; no thumbnail on the check screen; nothing about the photo written anywhere (decision 67).
5. `{emergencyNumber}` from the Need help country config (verified entries only in production).
6. Strings: ruling 8 and 9 strings into `en.ts` now (they are signed); the **H** strings too (signed 12 Dec 2026, ruling 11, with the two changes in section 11 here); AZ/JA from Seima.
7. No analytics beyond `reading_saved` with no fields; crash reporting must not capture the entry screens' state.
