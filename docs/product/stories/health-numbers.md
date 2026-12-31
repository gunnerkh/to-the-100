# User stories: health numbers (PRD F7, P0), round 27 part

| | |
|---|---|
| Status | **0.5, 12 Dec 2026 (Kataoka):** matched to [design spec 1.1](../../design/health-numbers.md), [Dr. Fatima's ruling of 5 Dec](../../compliance/health-numbers-ruling-2026-12-05.md) and her sign-off of 12 Dec ([ruling 11](../../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026), #288). Open 1, 2 and 5 closed (5 leaves one part with Hirao: ruling open item 8); Open 3 and 6 closed as already answered (RF-77). The five corrections in ruling 11.5 note 6 are made: the target question can't be skipped (HN3), blood sugar entry works the same when left out (HN2), "Type the numbers instead" (HN6), HN8 confirmed, the lab path question moved to ruling open item 8. Also: the two kinds of entry check and the confirm sheet (HN1), voice is keyboard dictation in Version 1 (HN1), dates back to 5 years (HN1, design K-c), and the analytics table now follows ruling 6 (`reading_saved` only, no fields). Dr. Fatima reviews (T-SC6). 0.4, 6 Dec 2026 (Kataoka): team decision T-RS6 (RF-38): no Me → Health numbers row in Version 1; "See all readings" from area detail opens the past readings list (HN1, HN4, HN5). RF-39: stored source values are `manual` and `lab_photo` (HN6). 0.3, 6 Dec 2026: decision 71 (lab reports as PDF files move to Coming soon; photo import stays). 0.2, 5 Dec 2026: decision 67 (lab photo discarded after reading; keeping it is Coming soon). 0.1: first version for round 27 (decision 64: F7 after F5, F13 and F16) |
| Based on | [PRD F7](../prd.md#f7-health-numbers-and-lab-report-import-p0), [scoring spec 6.5](../../scoring/scoring-spec.md#65-health-numbers-10), [area detail 10](../../design/pillar-detail.md#10-health-numbers), [Home "Areas to add" card and flows](../../design/home-and-pillars.md#areas-to-add-flows), [compliance 2.2 rules 1-2 and 7](../../compliance/compliance.md), [architecture 7.3](../../architecture/architecture.md#73-lab-reports), [F15 plan H5](../../architecture/f15-privacy-and-account-plan.md), [gap check F7 row](../v1-gap-check-2026-12-04.md) |
| Build spec | These stories describe **behaviour only**. The build spec with states, strings, test IDs and test cases is [design/health-numbers.md](../../design/health-numbers.md) 1.1 (Halimat; **H** strings signed by Dr. Fatima 12 Dec 2026). Her spec wins on layout, wording and test IDs; Dr. Fatima's ruling wins on which numbers, units, input limits and every health word; Hirao's review wins on how it is built. Tell Kataoka if any of them changes a behaviour below |
| Owners | Dr. Fatima (numbers, limits, wording), Halimat (build spec), Hirao (storage and the counting rule), Sulaman (screens, F7 part 1 from Wed 16 Dec, T-SC9), Gunduz (lab path in `ai-extract` on the fake vendor, with Hirao), Seima (AZ, JA), Malik (tests) |

**Why this matters.** Health numbers are 10 of the 100 points and the only area nobody can fill today: area detail and Home show the rows, but "Add a reading" opens the "not built" stub and nothing is stored on the phone (gap check F7; TODOs in `WhatCountsSection.tsx` and `AreasSection.tsx`). Every user without readings is capped at "10 of 11 areas measured". A pharmacy blood pressure reading is also one of the easiest real actions we can suggest, so it feeds weekly acted users.

**The rule that shapes everything (compliance 2.2, scoring 6.5).** The app never reads a number to judge it. A reading from the last 12 months earns its points only when the user answers "Yes" to "Is it in the target range your doctor gave you?"; with "No" or "Not sure" it is left out of the score (RF-193, provisional). No "high", "low", "normal", "abnormal", no range, colour, arrow, trend or disease name, anywhere, in any language.

**In these stories (round 27-28):** number-pad entry for blood pressure, blood sugar and cholesterol; the target question; storing, syncing, exporting and deleting readings; showing them on area detail and Home; correcting or deleting a reading; the lab report photo flow on the **fake AI vendor** (the real vendor waits for the Vertex AI signup, decision 46).

**Voice in Version 1 (ruling 1):** the phone keyboard's dictation into the same number fields, with the same checks, stored as `manual`. No AI voice read for numbers.

**Later in Version 1, not in these stories:** blood pressure read from Apple Health and Health Connect (F6; Hirao writes down how these readings will be stored, because the database allows only `manual` and `lab_photo` today, RF-39); the real AI vendor for lab photos and its accuracy check (decision 46). Each gets its own story when it is next.

**Coming soon (decision 67, 5 Dec 2026):** keeping the lab report photo, encrypted, on the phone. In Version 1 the photo is used only to read the values, then discarded.

**Coming soon (decision 71, 6 Dec 2026):** importing lab reports as PDF files. In Version 1 a lab report is imported only from a photo (HN6).

---

## HN1. Add a blood pressure reading with a number pad

As a user who just had my blood pressure taken at a pharmacy, I want to type it in quickly, so that it counts in my score.

Acceptance criteria:
- Opened from "Add a reading" on Home's Areas to add card, from area detail (section 10, the reading row and the next-step button), from "Add a reading" on the past readings list (HN4), and nowhere else in Version 1. There is **no Me → Health numbers row** in Version 1 (team decision T-RS6, RF-38).
- Two steps (design 4.2): **step 1** the reading, **step 2** the target question (HN3), then "Save reading".
- Step 1: "Top number (systolic)" and "Bottom number (diastolic)", mmHg in every market, whole numbers, the phone's number pad; no free text, no pulse (ruling 1). Keyboard dictation into the same fields works and gets the same checks. Then the date: today by default; Today, Yesterday or another day from the native calendar (Another day: part 2), back to **5 years** ago (design K-c); never a future date. Time is optional.
- "Next" stays off until every required field has a value; one signed line under it names the first missing field (`healthNumbers.needField.*`, ruling 11.1).
- **Two kinds of check** (ruling 2; bands in `healthNumberRules.ts`, never shown, named or scored):
  - **Blocked** (a typing or unit mistake, the bottom number not below the top, a future date): a neutral line and "Next" stays off until the value changes. If the value fits the other unit, "Change to {unit}" switches the unit and keeps the digits.
  - **Confirm** (possible but unusual): on "Save reading" a sheet asks "Please check this reading". For blood pressure or fasting blood sugar **measured today** it adds the urgent line and an outline "Call {emergencyNumber}" button that opens the dialler and never dials (ruling 11.6); blood pressure today also gets the re-measure line; every confirm sheet has the doctor line. "Yes, save it" saves the value unchanged and it scores like any other; the sheet never changes the score or the answer, is never repeated anywhere and stores nothing about itself. The bands and the safety wording still need the physician before any external beta (ruling open item 1, RF-04).
- After saving: the toast "Reading saved." (no value), the screen it came from shows the new state at once, the score recalculates once (no animation of the number).
- Works offline. Large text to 200%, AZ and JA on 360 x 800: nothing cut off; at 200% in AZ the urgent line and call button are on the sheet's first screen. Screen reader reads each field with its unit in words and the blood pressure as "{top} over {bottom}".
- A user who leaves step 1 with a value typed is asked "Discard this reading?"; nothing is kept unless saved, and no draft is stored.

## HN2. Add blood sugar and cholesterol

As a user with a recent blood test, I want to add my blood sugar and cholesterol, so that the whole area counts.

Acceptance criteria:
- Blood sugar: the user first picks the test, **HbA1c** or **Fasting blood sugar**; cholesterol: **LDL** or **non-HDL** (ruling 1). Nothing is preselected the first time; afterwards the last type used. Random or after-meal sugar, total and HDL cholesterol and triglycerides are not offered, and non-HDL is never worked out from total minus HDL (ruling open item 3, physician).
- Units: HbA1c `%` or `mmol/mol`; fasting sugar, LDL and non-HDL `mmol/L` or `mg/dL`. The default follows the **app's market, not the language** (ruling 1 table: Azerbaijan mmol/L and %, Japan mg/dL and %, EN-US mg/dL and %, EN-UK mmol/L and mmol/mol, other EN mmol/L and %); the user's last unit per number wins over the default. AZ and UK defaults are still to be verified by Seima's native reviewer (ruling open item 4).
- The value is saved **as entered, with its unit**, and shown that way ("5.6 mmol/L", area detail 10). Switching the unit keeps the digits; nothing is ever converted for the user (conversion happens in code only, for the checks). Decimals: mmol/L and % one place; mg/dL and mmol/mol whole numbers; "," and "." both accepted.
- Same date, check, confirm-sheet, target-question, offline and large-text rules as HN1. Fasting sugar measured today gets the urgent line in the confirm sheet; HbA1c and cholesterol never do (ruling 4).
- A user who left blood sugar out (HN8) can still add a blood sugar reading the same way, target question included; the switch stays on and saving does not turn it back on (design 5.1 E11) (part 2).

## HN3. Answer "Is it in the target range your doctor gave you?"

As a user, I want to say whether my number is in my doctor's target range, so that the app scores me without judging my number itself.

Acceptance criteria:
- Asked with **every new reading**: Yes · No · Not sure, **nothing preselected**, never copied from an earlier reading (ruling 5). Fixed wording ("Is it in the target range your doctor gave you?", glossary G60, inventory 268).
- **An answer is needed to save** (ruling 5; ruling 11.5 note 2). "Save reading" stays off with "Choose an answer to save." until one is chosen. There is no Skip: "Not sure" is always there.
- Scoring (scoring 6.5, already in `core-scoring`): full points for a reading from the last 12 months with "Yes". With "No" or "Not sure" it is left out: it neither adds nor costs points, but it can take away the points of an earlier "Yes" (RF-193, provisional).
- "Not sure" shows "Ask your doctor what your target is." on area detail (signed, ruling 11.4). Nothing else is added.
- HbA1c and fasting sugar share one target answer, and so do LDL and non-HDL: the answer on the reading that counts is the one used (ruling 5).
- Changing the answer later: the bottom sheet on area detail (section 10), or "Change" on the reading (HN5, where its own stored answer is preselected); saves and recalculates.
- People on medication answer the same question (their answer refers to the target their doctor set). The app never asks about medication or a diagnosis.

## HN4. See my readings where I expect them

As a user, I want to see what I entered and whether it still counts, so that I know when to add a new one.

Acceptance criteria:
- Area detail section 10 shows, per number, the **latest reading by measured date**: value with unit, "Measured {date}", the target line, and the expired line ("Last added {month year}. Add a reading from the last 12 months.") once it is older than 12 months.
- **"See all readings"** (team decision T-RS6, RF-38): a text link on area detail section 10, under the three rows, shown when at least one reading is stored. It opens the past readings list, the only way to it in Version 1 (no Me row). The list shows **every stored reading**, one section per number (blood pressure, blood sugar, cholesterol), newest first: value with unit, date, the target answer, and the source when it wasn't typed. No colour, mark, trend, chart, "latest" badge or "counted" tick: area detail alone says which reading counts. A short line says that the latest reading of each number counts if it is from the last 12 months and its answer is "Yes", and that all readings are kept here. From the list the user can add a reading and open any reading to change or delete it (HN5). Layout, wording and test IDs: design spec section 6.
- Readings older than 12 months stay stored, in the list and in the export.
- The latest reading of a number counts while its answer is "Yes" and its measured date is within the last 12 months (`healthNumbers.validDays` = 365 in the scoring config), checked against the check-in day (from 04:00), so it stops counting on the same day for everyone.
- Home's Health numbers row and the Areas to add card update from the same readings; when all three count, the Areas to add card no longer suggests them.
- The next step on area detail follows section 10 (order: blood pressure, blood sugar, cholesterol).
- Health consent off: Health numbers is hidden on Home (H1) and not scored; readings stay on the phone unused (decision 51).

## HN5. Correct or delete a reading

As a user who typed a wrong number, I want to fix it or remove it, so that my score is right.

Acceptance criteria:
- From the latest reading on area detail, or from any reading on the past readings list (HN4): the reading opens as "Change reading", the entry steps filled in, with the same checks and confirm sheet (HN1) and its own stored answer preselected.
- "Delete this reading" asks once: "Delete this reading?" / "It will be removed from your score and from all your phones." with "Keep it" and "Delete"; then the toast "Reading deleted." No Undo.
- A delete is a tombstone that syncs and keeps no value (architecture 5.3.7). This is what makes the signed "from all your phones" line true; if the build differs, the line goes back to Dr. Fatima (ruling 11.5 note 3). A reading deleted on another phone while open closes with "This reading was deleted."
- A changed `lab_photo` reading keeps its source.
- After a delete, the next latest reading (if any) shows and counts by its own date.
- Score recalculates once after either action.

## HN6. Scan a lab report (fake AI vendor in this round)

As a user with a printed blood test, I want to take a photo and confirm the values, so that I don't type them.

Acceptance criteria:
- "Scan a lab report" on the chooser and the entry screen. A how-to screen ("AI reads the report. You check it."; "You can cover your name before you take the photo.") offers "Take a photo", "Choose a photo" and "Type the numbers instead". One page per photo.
- **Where the photo is read is open** (ruling open item 8, Hirao): architecture 7.3 reads the text on the phone and sends only the text to `ai-extract`; ruling 6 describes the image going to the vendor and being deleted there within a minute. Hirao confirms which is built and Dr. Fatima corrects her ruling to match. The signed strings are true either way. Whichever it is, the photo is never saved to the gallery, a file or the database.
- In round 27-28 `ai-extract` answers from the **fake vendor**; the flow, the confirm screen and every error state are built and tested against it. Switching to Vertex needs no screen change (decision 46).
- The result is checked against the strict lab schema already in `packages/core-ai-extraction/src/lab.ts` (values, units, test date; no interpretation field).
- "Check what AI read": one card per value with its name, value and unit **as printed**, and "Looks right", "Edit" or "Remove". Nothing is pre-confirmed; a value read with low confidence says "Please check this one carefully." (never a number or a colour). A blocked value can't be confirmed until edited (HN1 checks). One test date for the report: **if it wasn't read it stays empty, never today**, and must be added. Once a number has a confirmed card, its target question (HN3) appears, once per number.
- "Save readings" is on only when every card is confirmed or removed, the date is set and every confirmed number has an answer. Confirm-band values then get the HN1 sheet one by one, with the urgent line **only if the test date is today** (ruling 7.7). All rows are written in one go.
- Values are stored with source `lab_photo` (typed and dictated readings use `manual`; these are the only two values the database and `core-health-numbers` allow, RF-39). Unit handling is done in code, never by the model (architecture 7.3). A printed unit we don't accept means the value isn't read; "Other values on the report aren't read or kept."
- A lab read **never counts toward the 3 free AI logs a day** or the Plus cap (PRD F4, F7).
- Nothing found: "We couldn't find blood pressure, blood sugar or cholesterol on this report…" with **"Type the numbers instead"** (opens the number pad, HN1, HN2) and "Retake photo". Unreadable photo, vendor error or 15 seconds: "Couldn't read this report…" with "Try again" and "Type the numbers instead". Offline: "Needs internet" on the button; typing still works. Nothing is saved in any of these.
- Closing with values read asks "Discard this report?" first.
- **The photo is used only to read the values, then discarded** (decision 67): never written to a file, the gallery or the database, never synced, released from memory as soon as the values arrive, and never shown again (no thumbnail, no "view photo"). The check screen says "The photo is deleted once the numbers are read." (`lab.notKept`, ruling 11.5 note 5). There is no "keep the photo" choice. The OCR text is not kept on the phone or the server.
- **Only confirmed values are kept** (Dr. Fatima's ruling, PR #207): a value the user removes, or any value when the user closes before saving, is never stored.
- Labelled as AI-powered (EU AI Act Art. 50): "AI read this. Check it looks right."
- **Consent (ruling 9, closes Open 5):** health consent first, then the existing AI reading consent (`ai_logging`, which already names lab reports). A user who agreed for meals is **not asked again**. A user who hasn't sees the same consent on the first tap; its secondary button "Type the numbers instead" opens the number pad. Turning AI reading off stops lab photos too. One consent for meals and lab reports is subject to counsel (ruling open item 7).

## HN7. My readings stay private and under my control

As a user, I want my health numbers handled like the rest of my health data.

Acceptance criteria:
- Stored in the phone's encrypted database; synced to the account like other health tables (the server table `health_numbers` already exists); in "Export my data" (PD4) as stored.
- "Delete my health information" (PD1) and "Delete my account" (PD3) remove every reading, live rows and tombstones (H1-H4), the "leave blood sugar out" flag and the remembered units (`health_number_settings`, ruling 6). No lab files exist in Version 1 (decision 67), so H5 has nothing to delete.
- The export holds each reading's type, value, unit as entered, date, source, target answer and date saved, and the flag; nothing the user can't see in the app (no bands, no check results, no AI confidence).
- Never in a notification, a widget, a toast, an analytics event, a crash log, the app switcher or a buddy view in Version 1. No readings are ever written to Apple Health or Health Connect.
- No interpretation text anywhere: Malik's string check covers every new F7 string in EN, AZ and JA (ruling 3 words, no "!", no red or amber).

## HN8. Leave blood sugar out of my score

As a user who'd rather not have blood sugar in my score, I want to leave it out, so that I'm not scored on it.

Acceptance criteria (in Version 1, confirmed by Dr. Fatima, ruling 9; closes Open 2):
- Offered to **everyone**, with no reason asked, as a switch at the bottom of the blood sugar entry screen and on the blood sugar row of area detail. Not in Areas to add, the chooser or the lab screen; never suggested from a reading. The app never asks about diabetes or medication (team decision 9, 28 Nov; compliance rule 7).
- Signed wording: "Leave blood sugar out of my score", helper "Your score is then worked out without it." (Dr. Fatima removed "It won't go down." on 12 Dec: leaving sugar out can lower the score when the other numbers are worse; see the health numbers ruling note) It acts at once, with no dialog or toast.
- Only `bloodSugarLeftOut = true` and its date are stored (architecture 5.3.7, `health_number_settings`); no reason or diagnosis field exists anywhere.
- Blood sugar then shows "Left out of your score" (area detail row and the past readings list). Its points become **unmeasured, never zero**, so the score never goes down (scoring 6.5; `bloodSugarLeftOut` in `core-scoring`).
- "Count it again" turns it back on in one tap; saved readings stay.
- It is health data: in the export and in "Delete my health information" (HN7).
- The advisors still sign the rule with advisor brief item 8 (updated in #289, RF-92); until then it is fine for internal builds (ruling open item 6).

---

## Analytics events

Our own `events` table only, linked to the account by user id. **One event, with no fields** (ruling 6; design rule 8): no value, unit, marker, number type, target answer, date, source or "from a lab report" fact.

| Event | Properties | For |
|---|---|---|
| `reading_saved` | none | Weekly acted users (adding a reading is an action) |

Changed in 0.5: the earlier saved-reading event with a `source` field, `lab_read_finished` and `lab_read_confirmed` are dropped, because ruling 6 forbids sending the lab-import fact to analytics. What we lose: we can't count lab photo use or lab read quality from events. Lab read quality is measured instead by Malik's fake-vendor cases now and the Vertex accuracy check later (decision 46); lab use is a question for the usability test (design 16).

Metric to watch after launch: the share of weekly active users with at least one counted health number (from the phone's area count, not from the readings).

## Done for the feature (this part)
- **Dr. Fatima: done.** Ruling of 5 Dec 2026 (Open 1, 2, 5) and sign-off of every **H** string, the call button and the two area-detail lines on 12 Dec (ruling 11, #288). Still hers: correct ruling 6 after Hirao answers open item 8; review this file (T-SC6).
- **Halimat: done.** Build spec 1.1 (design/health-numbers.md).
- **Hirao: done.** Architecture 5.3.7 (storage, checks, sync, export, erase, which reading counts) and the migrations. Still his: ruling open item 8 (where the lab photo is read) and Open 4.
- **Sulaman:** F7 part 1 (built, #320): number-pad entry, HN1-HN3, and HN4's area detail rows, with the date sheet offering Today and Yesterday only. Part 2: 'Another day' (HN1/HN2), HN4's 'See all readings' and past readings, HN5, HN8. Part 3: HN6 (lab report photo). Originally planned as part 1 from the spec on a branch from Wed 16 Dec, opened after #255 merges, in 2-3 small PRs; target 21 Dec (T-SC8, T-SC9). Then the lab flow (HN6). Hirao reviews; local checks pass.
- **Malik:** F7 test plan (opens Tue 15 Dec) covering HN1-HN8 and design cases 1-57: the 12-month edge (day 365 counts, day 366 does not, at 03:59 and 04:00), every band edge, the confirm sheet per country, the no-interpretation string check, lab reads not counted, `reading_saved` with no fields, and two devices after a delete (iPhone simulators until real phones exist).
- **Seima:** AZ and JA for the ruling 8, 9 and 11 strings, from Tue 15 Dec (the English is signed); glossary G92; ruling open item 4 (AZ and UK default units) with the native reviewer.
- **Before any external beta:** the physician signs the bands and safety wording (ruling open item 1; RF-04), and counsel answers open items 2, 5 and 7.

## Open
1. **Closed (Dr. Fatima, ruling 1, 2, 8 of 5 Dec and ruling 11 of 12 Dec 2026).** (a) Both tests for each: HbA1c or fasting blood sugar; LDL or non-HDL cholesterol. No random sugar, total or HDL cholesterol, triglycerides or pulse. (b) Units by the **app's market, not the language** (ruling 1 table), the user's last choice remembered per number; AZ and UK defaults still to verify (ruling open item 4, Seima). (c) Two kinds of check: blocked bands (typing and unit mistakes) and confirm bands (the "Please check this reading" sheet with safety lines), in `healthNumberRules.ts`, never shown; neutral wording signed in ruling 8. The bands and safety wording wait for the physician (ruling open item 1). (d) All **H** strings, `pillar.healthNumbers.askDoctor` and `gapExpired` signed 12 Dec (ruling 11.4). Applied in HN1-HN3.
2. **Closed (Dr. Fatima, ruling 9).** Yes, "Leave blood sugar out of my score" is in Version 1, offered to everyone, with no reason asked; only the flag and its date are stored; unmeasured, not zero. Signed wording in HN8. The advisors still sign the rule (ruling open item 6; advisor brief item 8, #289), then I update scoring spec 6.5's provisional note.
3. **Closed (ruling 1; architecture 5.3.7).** Store as entered, in the person's unit; convert in code only for the checks.
4. **Hirao, with Gunduz:** on-device text recognition under Expo (Apple Vision, ML Kit), and how it is faked on simulators until real phones exist. Answer together with 5(b).
5. **Closed in part (Dr. Fatima, ruling 9).** (a) Yes, the lab read needs the AI reading consent, and the existing `ai_logging` consent already covers it: not asked again after meals; "Type the numbers instead" on decline (HN6). Subject to counsel (ruling open item 7). (b) **Still open, moved to ruling open item 8 (Hirao, then Dr. Fatima):** whether the phone reads the text and sends only text (architecture 7.3) or the image goes to the vendor (ruling 6). If the text path is built, my recommendation stays: the phone sends only lines that hold a value, unit or date, so names and clinics don't leave the phone. Hirao answers before Sulaman starts the lab flow (HN6), not before F7 part 1.
6. **Closed (ruling 1).** Voice for numbers in Version 1 is the keyboard's dictation into the same fields, with the same checks (`manual`). No scope change.
7. **Seima:** glossary G92, the AZ word for the printed lab report ("analiz cavabı" or another).
8. **Closed (decision 67, 5 Dec 2026):** the founder said "Yes, move it". Keeping the lab report photo, encrypted, on the phone is in Coming soon; in Version 1 the photo is discarded after the values are read (HN6, HN7).
