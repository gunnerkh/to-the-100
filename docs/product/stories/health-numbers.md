# User stories: health numbers (PRD F7, P0), round 27 part

| | |
|---|---|
| Status | 0.4, 6 Dec 2026 (Kataoka): team decision T-RS6 (RF-38): no Me → Health numbers row in Version 1; "See all readings" from area detail opens the past readings list (HN1, HN4, HN5). RF-39: stored source values are `manual` and `lab_photo` (HN6). 0.3, 6 Dec 2026: decision 71 (lab reports as PDF files move to Coming soon; photo import stays). 0.2, 5 Dec 2026: decision 67 (lab photo discarded after reading; keeping it is Coming soon). 0.1: first version for round 27 (decision 64: F7 after F5, F13 and F16) |
| Based on | [PRD F7](../prd.md#f7-health-numbers-and-lab-report-import-p0), [scoring spec 6.5](../../scoring/scoring-spec.md#65-health-numbers-10), [area detail 10](../../design/pillar-detail.md#10-health-numbers), [Home "Areas to add" card and flows](../../design/home-and-pillars.md#areas-to-add-flows), [compliance 2.2 rules 1-2 and 7](../../compliance/compliance.md), [architecture 7.3](../../architecture/architecture.md#73-lab-reports), [F15 plan H5](../../architecture/f15-privacy-and-account-plan.md), [gap check F7 row](../v1-gap-check-2026-12-04.md) |
| Build spec | These stories describe **behaviour only**. There is no build spec with states and test IDs for the entry screens yet; Halimat writes it (round 27). Her spec wins on layout, wording and test IDs; Dr. Fatima's ruling wins on which numbers, units, input limits and every health word; Hirao's review wins on how it is built. Tell Kataoka if any of them changes a behaviour below |
| Owners | Dr. Fatima (numbers, limits, wording), Halimat (build spec), Hirao (storage and the counting rule), Sulaman (screens, after the round 26 merges), Gunduz (lab path in `ai-extract` on the fake vendor, with Hirao), Seima (AZ, JA), Malik (tests) |

**Why this matters.** Health numbers are 10 of the 100 points and the only area nobody can fill today: area detail and Home show the rows, but "Add a reading" opens the "not built" stub and nothing is stored on the phone (gap check F7; TODOs in `WhatCountsSection.tsx` and `AreasSection.tsx`). Every user without readings is capped at "10 of 11 areas measured". A pharmacy blood pressure reading is also one of the easiest real actions we can suggest, so it feeds weekly acted users.

**The rule that shapes everything (compliance 2.2, scoring 6.5).** The app never reads a number to judge it. A reading earns 1 point for being from the last 12 months; the rest comes from the user's own answer to "Is it in the target range your doctor gave you?". No "high", "low", "normal", "abnormal", no range, colour, arrow, trend or disease name, anywhere, in any language.

**In these stories (round 27-28):** number-pad entry for blood pressure, blood sugar and cholesterol; the target question; storing, syncing, exporting and deleting readings; showing them on area detail and Home; correcting or deleting a reading; the lab report photo flow on the **fake AI vendor** (the real vendor waits for the Vertex AI signup, decision 46).

**Later in Version 1, not in these stories:** blood pressure read from Apple Health and Health Connect (F6; Hirao writes down how these readings will be stored, because the database allows only `manual` and `lab_photo` today, RF-39); voice entry of numbers (Open 6); the real AI vendor for lab photos and its accuracy check (decision 46). Each gets its own story when it is next.

**Coming soon (decision 67, 5 Dec 2026):** keeping the lab report photo, encrypted, on the phone. In Version 1 the photo is used only to read the values, then discarded.

**Coming soon (decision 71, 6 Dec 2026):** importing lab reports as PDF files. In Version 1 a lab report is imported only from a photo (HN6).

---

## HN1. Add a blood pressure reading with a number pad

As a user who just had my blood pressure taken at a pharmacy, I want to type it in quickly, so that it counts in my score.

Acceptance criteria:
- Opened from "Add a reading" on Home's Areas to add card, from area detail (section 10, the reading row and the next-step button), from "Add a reading" on the past readings list (HN4), and nowhere else in Version 1. There is **no Me → Health numbers row** in Version 1 (team decision T-RS6, RF-38).
- Two number fields, upper and lower number (mmHg), each a number pad; no free text. Then the date, set to today, changeable to any earlier date; never a future date.
- Input limits from Dr. Fatima (Open 1) only catch typing mistakes (for example a missing digit, or the lower number above the upper one). Outside them, a neutral line asks the user to check the number and Save stays off. The limits are never shown as a range and never explained.
- Then the target question (HN3), then "Save". Saved readings appear at once on area detail and Home, and the score recalculates once (no animation of the number).
- Works offline. Large text to 200%, AZ and JA on 360 x 800: nothing cut off. Screen reader reads each field with its unit.
- A user who leaves before Save keeps nothing; no draft is stored.

## HN2. Add blood sugar and cholesterol

As a user with a recent blood test, I want to add my blood sugar and cholesterol, so that the whole area counts.

Acceptance criteria:
- Blood sugar: the user picks which test it was, then the value with its unit. Cholesterol: the same. Which tests and units are offered per language comes from Dr. Fatima (Open 1); the stored types are those already in the server table (`hba1c`, `fasting_glucose`, `ldl_cholesterol`, `non_hdl_cholesterol`) and units (`percent`, `mmol/mol`, `mmol/L`, `mg/dL`).
- The value is saved **as entered, with its unit**, and shown that way ("5.6 mmol/L", area detail 10). No conversion is shown to the user.
- Same date, input-limit, target-question, offline and large-text rules as HN1.
- Users who chose "Leave blood sugar out of my score" (HN8) are not asked for blood sugar.

## HN3. Answer "Is it in the target range your doctor gave you?"

As a user, I want to say whether my number is in my doctor's target range, so that the app scores me without judging my number itself.

Acceptance criteria:
- Asked after each new reading: Yes · No · Not sure. Fixed wording ("Is it in the target range your doctor gave you?", glossary G60, inventory 268).
- Scoring (scoring 6.5, already in `core-scoring`): 1 point for a reading from the last 12 months; the rest only for "Yes". "No" and "Not sure" give the remaining points 0.
- "Not sure" shows "Ask your doctor what your target is." on area detail. Nothing else is added.
- The user can skip the question; the reading still saves and earns its 1 point. Area detail then shows the target line as unanswered and tappable.
- Changing the answer later: the bottom sheet on area detail (section 10); saves on tap and recalculates.
- People on medication answer the same question (their answer refers to the target their doctor set). The app never asks about medication or a diagnosis.

## HN4. See my readings where I expect them

As a user, I want to see what I entered and whether it still counts, so that I know when to add a new one.

Acceptance criteria:
- Area detail section 10 shows, per number, the **latest reading by measured date**: value with unit, "Measured {date}", the target line, and the expired line ("Last added {month year}. Add a reading from the last 12 months.") once it is older than 12 months.
- **"See all readings"** (team decision T-RS6, RF-38): a text link on area detail section 10, under the three rows, shown when at least one reading is stored. It opens the past readings list, the only way to it in Version 1 (no Me row). The list shows **every stored reading**, one section per number (blood pressure, blood sugar, cholesterol), newest first: value with unit, date, the target answer, and the source when it wasn't typed. No colour, mark, trend, chart, "latest" badge or "counted" tick: area detail alone says which reading counts. A short line says that readings from the last 12 months count and older ones are kept here. From the list the user can add a reading and open any reading to change or delete it (HN5). Layout, wording and test IDs: design spec section 6.
- Readings older than 12 months stay stored, in the list and in the export.
- A reading counts while its measured date is within the last 12 months (`healthNumbers.validDays` = 365 in the scoring config), checked against the check-in day (from 04:00), so it stops counting on the same day for everyone.
- Home's Health numbers row and the Areas to add card update from the same readings; when all three count, the Areas to add card no longer suggests them.
- The next step on area detail follows section 10 (order: blood pressure, blood sugar, cholesterol).
- Health consent off: Health numbers is hidden on Home (H1) and not scored; readings stay on the phone unused (decision 51).

## HN5. Correct or delete a reading

As a user who typed a wrong number, I want to fix it or remove it, so that my score is right.

Acceptance criteria:
- From the latest reading on area detail, or from any reading on the past readings list (HN4): "Change" opens the same entry screen filled in; "Delete this reading" asks once, then deletes.
- A delete is a tombstone that syncs (architecture tombstone rules); the value is not kept in the tombstone.
- After a delete, the next latest reading (if any) shows and counts by its own date.
- Score recalculates once after either action.

## HN6. Scan a lab report (fake AI vendor in this round)

As a user with a printed blood test, I want to take a photo and confirm the values, so that I don't type them.

Acceptance criteria:
- "Scan a lab report" on the entry screen. The photo is read on the phone (on-device text recognition, architecture 7.3); **the image never leaves the phone** and is never saved to the gallery or the database. Only the text goes to `ai-extract`.
- In round 27-28 `ai-extract` answers from the **fake vendor**; the flow, the confirm screen and every error state are built and tested against it. Switching to Vertex needs no screen change (decision 46).
- The result is checked against the strict lab schema already in `packages/core-ai-extraction/src/lab.ts` (values, units, test date; no interpretation field).
- Confirm screen: one row per value found, with its unit and the test date; the user confirms, edits or removes **each** value before anything is saved. Then the target question (HN3) for each number saved.
- Values are stored with source `lab_photo` (typed readings use `manual`; these are the only two values the database and `core-health-numbers` allow, RF-39). Unit handling is done in code, never by the model (architecture 7.3; Open 3).
- A lab read **never counts toward the 3 free AI logs a day** or the Plus cap (PRD F4, F7).
- Nothing found, unreadable photo, lost connection, vendor error: a neutral message and "Type it in instead", which opens the number pad (HN1, HN2). Nothing is saved.
- **The photo is used only to read the values, then discarded** (decision 67): never written to a file, the gallery or the database, never synced, and dropped from memory when the flow closes, whether the read succeeds, fails or is closed. There is no "keep the photo" choice. The OCR text is not kept on the phone or the server.
- **Only confirmed values are kept** (Dr. Fatima's ruling, PR #207): a value the user removes, or any value when the user closes before saving, is never stored.
- Labelled as AI-powered (EU AI Act Art. 50), as on Snap or say.
- Needs the AI reading consent as well as the health consent (Open 5).

## HN7. My readings stay private and under my control

As a user, I want my health numbers handled like the rest of my health data.

Acceptance criteria:
- Stored in the phone's encrypted database; synced to the account like other health tables (the server table `health_numbers` already exists); in "Export my data" (PD4) as stored.
- "Delete my health information" (PD1) and "Delete my account" (PD3) remove every reading, live rows and tombstones (H1-H4). No lab files exist in Version 1 (decision 67), so H5 has nothing to delete.
- Never in a notification, a widget, an analytics event or a buddy view in Version 1.
- No interpretation text anywhere: Malik's string check covers every new F7 string in EN, AZ and JA.

## HN8. Leave blood sugar out of my score

As a user whose blood sugar is looked after by my doctor, I want to leave it out, so that I'm not scored on it.

Acceptance criteria (pending Dr. Fatima's confirmation, Open 2):
- A choice on the blood sugar entry and on area detail: "Leave blood sugar out of my score" (wording by Halimat and Dr. Fatima). No disease is named and no diagnosis is stored (team decision 9, 28 Nov; compliance rule 7).
- Blood sugar then shows "Not counted in your score" and its points are not available (area unmeasured for that part), as `hasDiabetes` does in `core-scoring` today. The stored flag has a neutral name (Hirao).
- It can be undone at any time.

---

## Analytics events

Our own `events` table only, pseudonymous, neutral names (architecture, product metrics). **No value, unit, number type, target answer or date in any event.** Hirao names them in his storage design.

| Event | Properties | For |
|---|---|---|
| `health_number_saved` | `source`: `manual` or `lab` | Weekly acted users (adding a reading is an action); how many readings come from lab photos |
| `lab_read_finished` | `result`: `ok`, `nothing_found` or `failed` | Lab flow quality on the fake vendor now, on Vertex later |
| `lab_read_confirmed` | `count`: how many values were saved (0-6) | How much users trust the read; 0 means they removed everything |

Metric to watch after launch: the share of weekly active users with at least one counted health number (from the phone's area count, not from the readings).

## Done for the feature (this part)
- **Dr. Fatima (round 27):** written ruling on Open 1, 2 and 5.
- **Halimat (round 27):** F7 build spec: entry screens, target question, change and delete, lab photo and confirm, every state, test IDs and test cases, after Dr. Fatima's ruling.
- **Hirao (round 27):** local `health_numbers` table design and migration, which reading counts, the pure rule that builds the scoring input, sync, export and erase; Open 3 and 4.
- **Sulaman (after the round 26 merges and the phrase checker):** the screens from Halimat's spec; Hirao reviews; local checks pass.
- **Malik:** F7 test plan covering HN1-HN8, the 12-month edge (day 365 counts, day 366 does not, at 03:59 and 04:00), the no-interpretation string check, lab reads not counted, and two phones after a delete.
- **Seima:** AZ and JA for the F7 strings after Dr. Fatima's English sign-off; glossary G92.

## Open
1. **Dr. Fatima:** which numbers we show and how. (a) Blood sugar: HbA1c, fasting glucose or both; cholesterol: LDL, non-HDL or both. (b) Which units per language (AZ, JA, EN). (c) Input limits that catch typing mistakes only, per number and unit, and the neutral "check this number" wording. (d) Sign-off of the F7 health words (her open item F7 in the area detail spec, including `pillar.healthNumbers.askDoctor` and `gapExpired`). My recommendation: offer both tests for each, with the most common unit per language first.
2. **Dr. Fatima:** is "Leave blood sugar out of my score" (HN8, team decision 9 of 28 Nov) in Version 1, and its wording? Scoring spec 6.5 marks the rule provisional (advisor item 8). My recommendation: yes, it replaces the diabetes question and stores no diagnosis.
3. **Hirao:** units. Store as entered (as the server table allows) or convert lab values to one unit per number? My recommendation: store as entered; the score never reads the value, so conversion adds risk and no benefit in Version 1.
4. **Hirao, with Gunduz:** on-device text recognition under Expo (Apple Vision, ML Kit), and how it is faked on simulators until real phones exist.
5. **Dr. Fatima:** lab text may hold the person's name, date of birth or clinic. Does the lab read need the AI reading consent, and should the phone drop lines that are not values before sending? My recommendation: yes to both.
6. **Halimat, Hirao:** voice entry of numbers (PRD F7 says "manual or voice"). The keyboard microphone works on text fields, not on a number pad. Later in Version 1; propose how in the build spec or tell me if it needs a scope change.
7. **Seima:** glossary G92, the AZ word for the printed lab report ("analiz cavabı" or another).
8. **Closed (decision 67, 5 Dec 2026):** the founder said "Yes, move it". Keeping the lab report photo, encrypted, on the phone is in Coming soon; in Version 1 the photo is discarded after the values are read (HN6, HN7).
