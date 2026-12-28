# Health numbers (F7): ruling of 5 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| For | Round 27, F7 health numbers entry (number pad) and lab photo import |
| Asked by | Kataoka (PM) |
| Builds on | [PRD F7](../product/prd.md), [scoring spec 6.5](../scoring/scoring-spec.md), [area detail 10](../design/pillar-detail.md#10-health-numbers), [Home: Areas to add flows](../design/home-and-pillars.md#areas-to-add-flows), [compliance 2.2, 2.3, 3, 5](compliance.md), [intended purpose](intended-purpose.md), [advisor brief item 8](advisor-brief.md), `packages/core-ai-extraction/src/lab.ts` and `taxonomy.ts`, `packages/core-scoring` (`scoreHealthNumbers`) |
| Status | Ruling for the build. Items marked **(physician)** need the clinical advisor; **(counsel)** need a qualified lawyer; **(verify)** needs a source check. **12 Dec 2026:** section 11 signs the design's **H** strings, the call-button placement and the two area-detail F7 lines (T-SC4). **12 Dec 2026:** HN8 helper corrected to "Your score is then worked out without it." (section 9 note). **14 Dec 2026 (#320):** `pillar.healthNumbers.bloodPressure.nameInSentence` "blood pressure" OK (the signed `name` in lower case, for `{number}` in `healthNumbers.check.blocked`; [rulings 14 Dec, 4](rulings-2026-12-14.md#4-320-nameinsentence-for-blood-pressure)). Open items 1 (physician: bands, safety lines, confirm sheet) and 2 (counsel: MDR Rule 11, PMD Act) are unchanged |

This is guidance, not legal or medical advice. The entry bands in section 2 are data-quality and safety bands, not clinical ranges, and a licensed physician must sign them off before an external beta.

## 1. What is in Version 1, and in which units

| Number | Accepted in V1 | Not accepted in V1 | Units |
|---|---|---|---|
| Blood pressure | Top and bottom numbers (systolic and diastolic), whole numbers | Pulse, averages, home-monitor series | mmHg in every market |
| Blood sugar | **HbA1c** or **fasting** blood sugar (scoring 6.5) | Random or after-meal blood sugar, continuous-monitor readings | Fasting: mg/dL or mmol/L. HbA1c: % (NGSP) or mmol/mol (IFCC) |
| Cholesterol | **LDL** or **non-HDL** cholesterol (scoring 6.5) | Total cholesterol, HDL, triglycerides (not stored, not read from lab reports) | mg/dL or mmol/L |

**Why random glucose is out.** A doctor's target refers to a fasting value or HbA1c, so "in the target range your doctor gave you" has no meaning for a random reading. Repeated home-meter readings are also disease self-management (monitoring), which is outside our intended purpose ([intended purpose](intended-purpose.md): "not intended for ... monitoring"; MDCG 2019-11 Rev.1).

**Why total and HDL are out.** Scoring 6.5 uses LDL or non-HDL (as in Life's Essential 8, Lloyd-Jones, Circulation 2022, which uses non-HDL). Keeping values we don't use breaks data minimisation (GDPR Art. 5(1)(c)). The app **does not calculate** non-HDL from total minus HDL in V1: the result would be a number the user never saw on the report and may have no target for **(physician: confirm, or allow the derivation later with the user confirming it)**. `labMarkers` already matches this.

**Default units (by the app's market, not by language). The user can always switch, and the choice is remembered per number.**

| Market | Fasting blood sugar | Cholesterol | HbA1c |
|---|---|---|---|
| Azerbaijan | mmol/L | mmol/L | % |
| Japan | mg/dL | mg/dL | % (NGSP, used in Japan since 2012) |
| English, phone region US | mg/dL | mg/dL | % |
| English, phone region UK | mmol/L | mmol/L | mmol/mol |
| English, any other region | mmol/L | mmol/L | % |

**(verify)** the Azerbaijani default with the native reviewer (post-Soviet labs usually print mmol/L) and the UK HbA1c default (IFCC mmol/mol since 2011, often with %).

**Rules for units:**
- Store the value **and the unit as entered** (or as printed). Never convert silently. Display as entered ([area detail 10](../design/pillar-detail.md#10-health-numbers): "as entered, with its unit").
- Conversion happens in code only, to run the checks in section 2: glucose mg/dL = mmol/L × 18.0; cholesterol mg/dL = mmol/L × 38.67; HbA1c mmol/mol = (% − 2.15) × 10.929.
- Decimals: mmol/L to one decimal place, mg/dL and mmHg whole numbers, HbA1c % to one decimal place, mmol/mol whole numbers.
- **Voice** in V1 means the keyboard's dictation into the same fields, with the same checks. No AI voice read for numbers.
- Every reading needs a **measurement date** (no future dates). A date older than 12 months is saved but not counted (existing `pillar.healthNumbers.gapExpired`).

## 2. Entry checks: block vs ask to confirm

Two kinds of check, in this order:
1. **Blocked** (impossible, or almost always a typing or unit mistake): the reading can't be saved. If the value fits the **other** unit's accepted range, the app offers the unit switch instead of the plain error (for example, HbA1c "42 %" offers "Change to mmol/mol").
2. **Ask to confirm** (possible but unusual): a sheet asks the user to check the number. "Yes, save it" saves it unchanged. The score is the same as for any other value.

| Number | Unit | Block below | Block above | Confirm below | Confirm at or above |
|---|---|---|---|---|---|
| Systolic (top) | mmHg | 50 | 300 | 80 | 180 |
| Diastolic (bottom) | mmHg | 20 | 200 | 45 | 120 |
| Fasting blood sugar | mmol/L | 1.0 | 55.5 | 3.0 | 16.7 |
| Fasting blood sugar | mg/dL | 18 | 1000 | 54 | 300 |
| HbA1c | % | 3.0 | 20.0 | 4.0 | 14.0 |
| HbA1c | mmol/mol | 9 | 195 | 20 | 130 |
| LDL or non-HDL | mmol/L | 0.1 | 25.0 | 0.5 | 10.0 |
| LDL or non-HDL | mg/dL | 4 | 965 | 20 | 385 |

"Block below" and "Confirm below" mean strictly less than. "Block above" means strictly more than. Also blocked: a diastolic equal to or above the systolic; zero, negative or empty values; a future date. The 1000 mg/dL ceiling matches `maxLabValue` in `lab.ts`.

**Where the bands come from (physician to confirm all of them):**
- Systolic 180 or diastolic 120: the level at which ACC/AHA public guidance says to re-measure and seek care (Whelton et al., Hypertension 2018; the AHA "hypertensive crisis" page) **(verify that the 2025 AHA/ACC guideline keeps it)**.
- Glucose under 3.0 mmol/L (54 mg/dL): ADA "level 2" hypoglycaemia (ADA Standards of Care, section 6) **(verify current year)**. Above 16.7 mmol/L (300 mg/dL): a common "contact your care team" level in patient materials **(physician)**.
- HbA1c and cholesterol bands: outside the range almost all lab reports show, chosen to catch typing and unit mistakes. These numbers are not acute, so they never trigger the urgent line (section 4).

**The bands are never shown to the user,** never named, and never used for anything except these two checks and the safety lines in section 4. They live in code as `healthNumbers.entryChecks` with a comment pointing here, not in `scoringConfig` (they are not scoring values).

## 3. What the app may say about a reading

**Allowed:** the value with its unit as entered, the measurement date, where it came from ("readings you added", "lab reports you added"), the user's own target answer, "Ask your doctor what your target is.", "Not counted in your score", and the points lines.

**Not allowed, anywhere (app, notifications, export, store listing):** "high", "low", "normal", "abnormal", "elevated", "borderline", "optimal", "healthy range", "at risk", "good/bad reading"; any reference range, including the one printed on the lab report and its H/L flags; colours, icons or arrows tied to the value; comparison with a previous reading ("lower than last time"); disease names (glossary G59); any advice about medication.

**Category labels like "high": no.** The legal reasons:
- **EU and UK:** interpreting an individual's clinical values to label them is medical device software under MDR Art. 2(1) and MDCG 2019-11 Rev.1, Rule 11 (class IIa or higher). [compliance 2.1](compliance.md).
- **Japan:** the PMD Act treats a program that assesses an individual's disease state or risk as SaMD **(counsel: Japan Q list)**.
- **US:** FDA's revised General Wellness guidance (6 Jan 2026) is more permissive. Wellness products may display values and suggest that a professional's evaluation "may be helpful" when outputs fall outside normal ranges, as long as they name no disease. We follow the stricter EU and Japan line in every market, so one build fits all markets.

**The wording we use:** "In the target range your doctor gave you: {Yes / No / Not sure}" (existing G60). The number is shown as it is, with nothing next to it.

## 4. Very high or very low readings

**Ruling:** at the "confirm" band the app shows a short safety line inside the confirm sheet. It is the **same sheet at both ends of the band**, it names no category or condition, and it does not change the score or the user's target answer. This is the only place where the number changes what the app shows. It is a safety net, not an interpretation. **(counsel: confirm this stays outside MDR Rule 11 and the PMD Act; the intended-purpose memo must list it, change control rule 2)**. **(physician: confirm the wording and bands.)**

Which lines appear:

| Reading | Measured today | Measured on an earlier day |
|---|---|---|
| Blood pressure or fasting blood sugar, in the confirm band | Urgent line + doctor line (BP also gets the re-measure line) | Doctor line only |
| HbA1c or cholesterol, in the confirm band | Doctor line only | Doctor line only |

- The urgent line shows only for **today's** readings. A three-week-old lab value isn't an emergency now, and "call 112" for it would cause alarm without helping.
- `{emergencyNumber}` comes from the same per-country source as Need help ([need help 5](../design/need-help.md)): 112 in Azerbaijan and the EU, 119 in Japan (ambulance), 911 in the US, 999 in the UK. The call button opens the phone dialler; it never dials by itself.
- The sheet never opens the crisis screen, and it is never repeated on Home, in notifications or on area detail. After saving, the reading row looks like any other.
- The user's "Yes, it's in my doctor's target range" answer is not overridden. The app can't judge the range (compliance 2.2 rule 1); the safety line covers the risk.

Exact English strings: section 8, keys `healthNumbers.check.*` and `healthNumbers.safety.*`.

## 5. How readings affect the score

> **First point replaced 27 Dec 2026 (RF-193, scoring spec 6.5):** only a "Yes" from the last 12 months counts, with full points. "No", "Not sure" or no answer: the reading is left out, never 0. Measuring alone no longer gives a point. The rest of this section stands.

**There is no change to the scoring rules.** Scoring spec 6.5 stands as written and `scoreHealthNumbers` already does this.
- 1 point for a value measured in the last 12 months. The remaining points come from the target answer: Yes = full; No or Not sure = 0. The **value itself is never read by the engine** (spec principle 4).
- Typed, lab-photo and Health-imported (F6) readings score the same. The latest reading per number counts. For blood sugar, HbA1c and fasting glucose share one component and one target answer, and so do LDL and non-HDL.
- The target question is asked with **every new reading**, with no answer pre-selected. One of Yes, No or Not sure is needed to save; "Not sure" is always available. Copying an old answer onto a new reading could turn a stale answer into points.
- A confirm-band reading saved with "Yes, save it" scores exactly like any other reading. Safety lines never add or remove points.
- Diabetes: F7 must not add a diabetes question. Instead, everyone gets a "Leave blood sugar out of my score" choice (section 9, HN8).

**Evidence for scoring "measured recently" plus the doctor's target, not the value:**
- Life's Essential 8 includes blood pressure, blood glucose or HbA1c, and non-HDL cholesterol as health factors (Lloyd-Jones et al., Circulation 2022). That is why the pillar exists. Its cut-offs are clinical, so we don't use them ([clinical-regulatory review](../research/expert-reviews/clinical-regulatory.md)).
- Knowing your numbers through regular checks: USPSTF recommends blood pressure screening for all adults, yearly from age 40 or at higher risk (grade A, JAMA 2021). It also recommends screening for prediabetes and type 2 diabetes at 35-70 with overweight (grade B, JAMA 2021). Japan's specific health check-ups (特定健診) are yearly at 40-74 (MHLW). These support the 12-month window.
- Treated users aren't penalised (scoring 6.5; clinical review: "never penalise treatment").

## 6. Privacy

- **Category:** special-category health data (GDPR Art. 9; UK GDPR). In Japan it is special care-required personal information (要配慮個人情報): health check-up results are listed in the APPI Cabinet Order, Art. 2 **(verify the item number)**. In Azerbaijan it is special-category data **(counsel, Q17)**. In some US states it is consumer health data, for example Washington's My Health My Data Act **(counsel)**.
- **Consent:** typed readings fall under the existing health-data consent (onboarding screen 3); no new consent is needed. Lab photos also need the existing AI-reading consent, which already names lab reports (compliance 3). It is asked on the first tap of "Scan a lab report", and "No" opens "Type the numbers instead".
- **Storage and sync:** as in compliance 3.5 ("Health numbers and lab values": phone + EU backend, kept until the user deletes them). The photo goes to the AI vendor only for extraction and is deleted right after (target under 1 minute). The vendor gets the image and the app language only.
- **No third parties:** no reading, marker name, unit or "lab import" fact goes to analytics, crash reporting or any SDK. Events use neutral names only (`reading_saved`, with no marker, value or source). Crash logs must not capture the entry screen's state.
- **Apple Health / Health Connect:** V1 never writes readings to them. That keeps "Delete my health information" accurate (compliance 3, rule 4). Imported blood pressure is never used for advertising (Apple 5.1.3).
- **Export:** include every reading with marker, value, unit as entered, measurement date, source (typed, lab report, Apple Health, Health Connect), target answer, date saved and, since RF-238 (28 Dec 2026), the day on which the date was entered or last changed (`date_set_on`). No lab photo or file is in the export, because none is kept (decision 67). Nothing else is added that the user can't see in the app: no bands, no check results, no AI confidence values. `date_set_on` isn't shown in the app, but it is stored about the person and affects the score, so it belongs in their copy. The same file protections apply as in the [export check of 2 Dec](export-privacy-check-2026-12-02.md).
- **Delete my health information (and delete account):** all readings with every field (`date_set_on` included), target answers, the "leave blood sugar out" flag (section 9), any temporary photo or file from an unfinished lab read (deleted after commit with the retry flag), unfinished lab extractions and their in-memory results, the remembered unit choices, and scheduled reading reminders. This is already covered by `deleted.numbers` "including lab reports" (compliance 3, rule 4). Hirao adds the new tables to the delete transaction, and Malik adds a test.
- **Lock screen and notifications:** yearly reading reminders never contain a value, marker result or date of a past reading ("Time to add a blood pressure reading" is the most allowed).

## 7. Lab photo: what each value needs before it is saved

1. **Consent first:** the AI-reading consent screen comes before the camera opens (existing rule).
2. **Optional cover:** before the photo, a reminder that the user may cover their name (as `aiConsent.lab` already says). Recommended for minimisation; not required.
3. **The AI returns only** `bpSystolic`, `bpDiastolic`, `hba1c`, `fastingGlucose`, `ldl`, `nonHdl`, each with value, printed unit and confidence, plus the test date (`lab.ts`). No reference ranges, no flags, no names, no other markers, no text. Anything else is rejected (compliance 5).
4. **One card per value.** Each card shows the number name, the value and the unit **as printed**, the AI label "AI read this. Check it looks right." (glossary G48; EU AI Act Art. 50) and three actions: "Looks right", "Edit" and "Remove". Nothing is pre-confirmed. AI confidence is never shown as a number; values under 0.8 get the line "Please check this one carefully." (no colour).
5. **A unit is always set.** If the printed unit isn't one we accept, the value isn't extracted and the user types it.
6. **A test date is always set.** If the report's date wasn't found, the field is empty (never today by default) and Save stays off until it's filled. One date applies to all values from the report, and the user can edit it.
7. **The same checks as typing (section 2).** Blocked values can't be confirmed until edited. Confirm-band values open the confirm sheet when "Looks right" is tapped, and the urgent line only shows if the test date is today.
8. **Save is off until every card is "Looks right" or removed.** Then comes the target question, once per number (blood pressure, blood sugar, cholesterol).
9. **Nothing found:** offer "Type the numbers instead". The photo is deleted either way.
10. **The photo is never kept (decision 67, 5 Dec 2026).** It is used only to read the values, then deleted from the phone, our servers and the vendor, whether the user saves, edits, removes or closes. There is no "keep a copy" choice in V1. Keeping a copy is Coming soon and needs its own review: storage, export, delete and the consent text. **The consent's "How long" text and the PRD F7 acceptance line still say a file can be kept. They must drop that sentence before an external build (Halimat and Kataoka; wording only, minor version).**
11. A lab read never counts toward the 3 free AI logs (PRD F7).

**`aiConsent.more.howLong.body`, reviewed 5 Dec 2026 (Dr. Fatima; Halimat's PR #208 draft): approved with one change.** Lab import also takes PDFs, and a photo picked from the gallery stays in the gallery, so the sentence must cover files and say "copy". Use: "A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account." The rest of the paragraph is unchanged. **Version: minor.** Retention gets shorter and nothing new is processed, and no production grants exist yet (all are `0.1`). Seima may then change AZ and JA.

## 8. Final English strings (for Halimat; Seima after this sign-off)

Fixed English unless Halimat proposes a change; any change comes back to me. All are **N** (new) keys.

**Entry**

| Key | English |
|---|---|
| `healthNumbers.entry.bp.title` | Blood pressure |
| `healthNumbers.entry.bp.top` | Top number (systolic) |
| `healthNumbers.entry.bp.bottom` | Bottom number (diastolic) |
| `healthNumbers.entry.sugar.title` | Blood sugar |
| `healthNumbers.entry.sugar.which` | Which test is it? |
| `healthNumbers.entry.sugar.hba1c` | HbA1c |
| `healthNumbers.entry.sugar.fasting` | Fasting blood sugar |
| `healthNumbers.entry.sugar.helper` | Only HbA1c or a fasting test counts here. Readings after eating aren't used. |
| `healthNumbers.entry.chol.title` | Cholesterol |
| `healthNumbers.entry.chol.which` | Which value is it? |
| `healthNumbers.entry.chol.ldl` | LDL cholesterol |
| `healthNumbers.entry.chol.nonHdl` | Non-HDL cholesterol |
| `healthNumbers.entry.chol.helper` | Use the LDL or non-HDL value from your report. Total and HDL cholesterol aren't used. |
| `healthNumbers.entry.unit` | Unit |
| `healthNumbers.entry.date` | Date measured |
| `healthNumbers.entry.save` | Save reading |
| `healthNumbers.entry.saved` | Reading saved. |
| Target question | Existing `pillar.healthNumbers.targetRange` "Is it in the target range your doctor gave you?" with Yes · No · Not sure |

**Checks (section 2)**

| Key | English |
|---|---|
| `healthNumbers.check.blocked` | This doesn't look like a {number} reading. Check the number and the unit. |
| `healthNumbers.check.unit` | This looks like it's in {unit}. |
| `healthNumbers.check.unitButton` | Change to {unit} |
| `healthNumbers.check.bpOrder` | The top number should be larger than the bottom number. Check both. |
| `healthNumbers.check.futureDate` | The date can't be in the future. |
| `healthNumbers.check.confirmTitle` | Please check this reading |
| `healthNumbers.check.confirmBody` | You entered {value} {unit}. Is that right? |
| `healthNumbers.check.confirmYes` | Yes, save it |
| `healthNumbers.check.confirmChange` | Change it |

**Safety lines (section 4, inside the confirm sheet only)**

| Key | English | When |
|---|---|---|
| `healthNumbers.safety.urgent` | If you feel unwell now, call {emergencyNumber}. | BP or fasting sugar, measured today |
| `healthNumbers.safety.callButton` | Call {emergencyNumber} | With the urgent line |
| `healthNumbers.safety.remeasure` | If you measured it just now, rest for 5 minutes and measure again. | BP, measured today |
| `healthNumbers.safety.doctor` | If you have questions about this reading, talk to your doctor. | Every confirm sheet |

**Lab photo (section 7)**

| Key | English |
|---|---|
| `lab.coverName` | You can cover your name before you take the photo. |
| `lab.confirm.title` | Check what AI read |
| AI label | Existing G48 "AI read this. Check it looks right." (no new key) |
| `lab.confirm.looksRight` | Looks right |
| `lab.confirm.edit` | Edit |
| `lab.confirm.remove` | Remove |
| `lab.confirm.checkCarefully` | Please check this one carefully. |
| `lab.confirm.date` | Test date |
| `lab.confirm.dateMissing` | Add the test date from the report. |
| `lab.confirm.saveHelper` | Confirm or remove each value to save. |
| `lab.confirm.save` | Save readings |
| `lab.confirm.otherValues` | Other values on the report aren't read or kept. |
| `lab.none` | We couldn't find blood pressure, blood sugar or cholesterol on this report. You can type the numbers instead. |
| `lab.none.button` | Type the numbers instead |
| `lab.notKept` | The photo is deleted once the numbers are read. |

**For Seima:** "high", "low", "normal" and their AZ and JA forms (glossary forbidden list, line 276) must not appear in any of these, including the unit and test names. Keep 「目標」 out of the target line (area detail 14). `{emergencyNumber}` is a plain number and takes no suffix in Azerbaijani.

## 9. Answers to Kataoka's story questions (stories/health-numbers.md, PR #206)

**HN8: "Leave blood sugar out of my score": yes, offered to everyone, with no reason asked.**
- This is advisor item 8's proposal, minus the optional reason. A reason such as "My doctor manages this" would come close to recording a diagnosis, so we don't ask it (GDPR Art. 5(1)(c); compliance 2.2 rule 7). Store only a flag, `bloodSugarLeftOut = true`, with its date.
- Anyone may use it, for any reason. The app never asks "Do you have diabetes?" and never suggests the choice from a reading.
- Effect: the blood sugar component is **unmeasured**, not zero (spec principle 2): it is simply not counted, and the score is worked out from the other numbers. This can still change the score, up or down, because the remaining numbers then carry the area (see the 12 Dec note below). Turning it back on is one tap; saved readings stay.
- Where: on the blood sugar row in area detail and at the bottom of the blood sugar entry screen. It is not offered in Areas to add.
- Engine: `hasDiabetes` in `packages/core-scoring` (`types.ts`, `pillars.ts`) should become this flag (Hirao). The behaviour is the same, but no diagnosis field exists anywhere. Scoring spec 6.5's "users who say they have diabetes" line changes with advisor item 8. Until the advisors sign off, this is acceptable for internal builds.
- The flag is health data: it is covered by export and by "Delete my health information".
- Strings: `healthNumbers.sugar.leaveOut` "Leave blood sugar out of my score"; `healthNumbers.sugar.leaveOutHelper` "Your score is then worked out without it." (**changed 12 Dec 2026**, see the note below); `healthNumbers.sugar.leftOut` (row state) "Left out of your score"; `healthNumbers.sugar.addBack` "Count it again".
- **Note, 12 Dec 2026 (Dr. Fatima, follow-up to the ruling-9 note on #300).** The helper first read "Your score is then worked out without it. It won't go down." The second sentence was inaccurate and is removed. Leaving blood sugar out makes it unmeasured: it is not counted, and the area is worked out from blood pressure and cholesterol alone (scoring spec 6.5; within a pillar, unmeasured components leave both earned and available points). So the score can still change. Example: blood pressure not in the doctor's target and blood sugar in it; leaving blood sugar out takes away the points it earned, and the score goes down. A promise the app can't keep is a misleading statement about a health feature (UCPD Art. 6; compliance 2.2), and it would also nudge people towards leaving out a number to protect their score. The signed helper is now the first sentence only, word for word: **"Your score is then worked out without it."** Nothing else in this section changes. AZ and JA: Seima drops the second sentence from any draft; the new line goes to the native reviewers with her next batch.

**Lab photo and the AI reading consent: yes, it needs it, and the existing consent already covers it.** The `ai_logging` consent names lab reports in its intro, the `aiConsent.lab` paragraph and the statement ("lab reports, which can show health information", [snap-confirm 15](../design/snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026)). The lab flow uses the same vendor, region and zero retention. So:
- **Replaced 23 Dec 2026 ([rulings of 23 Dec, 1](rulings-2026-12-23.md#1-ai-consent-who-is-asked-again)):** the consent text for the beta no longer names lab reports. When lab photos come back, it is a major version and everyone is asked again. The next sentence no longer applies.
- A user who has already agreed to meal reading is **not asked again** for lab photos. A user who hasn't is shown the same consent on the first tap of "Scan a lab report". Its secondary button is "Type the numbers instead" (`aiConsent.decline.lab`), and it opens the number pad.
- The health-data consent comes first (decision 44). Turning AI reading off stops lab photos too (`me.privacy.aiOff.body` already says so).
- A separate lab consent is needed only if the lab route uses a different vendor, region, retention or purpose. That would be a major version of `ai_logging` (compliance 3). Snap-confirm open question 9 ("one AI consent or two") is answered as one, **subject to counsel** (verify).

## 10. Open items

| # | Item | Owner |
|---|---|---|
| 1 | Entry and confirm bands (section 2), the 16.7 mmol/L glucose level, and the safety wording (section 4) | **Physician** (clinical advisor) |
| 2 | Is the confirm-band safety line outside MDR Rule 11 and the PMD Act? Add it to the intended-purpose memo | **Counsel** (EU Q list, Japan Q list); Dr. Fatima updates `intended-purpose.md` after the answer |
| 3 | Allow a derived non-HDL (total minus HDL, confirmed by the user) later? | **Physician** |
| 4 | Default units for Azerbaijan and the UK | Seima / native reviewer (verify) |
| 5 | APPI Cabinet Order item for check-up results; Washington MHMDA applicability | **Counsel** |
| 6 | "Leave blood sugar out of my score" (section 9) replaces the diabetes rule once advisor item 8 is signed off | Advisors; Kataoka updates scoring spec 6.5 |
| 7 | One AI consent for meals and lab reports (section 9) | **Counsel** |
| 8 | **Where the lab photo goes.** Section 6 and design rule 4 say the photo goes to the AI vendor and is deleted on the server. [Architecture 7.3](../architecture/architecture.md#73-lab-reports) says the phone reads the text and the image never leaves the phone. Hirao confirms which one is built, and section 6 and design rule 4 are corrected to match. The strings signed in section 11 are true either way | Hirao; Dr. Fatima corrects section 6 |

## 11. Sign-off: design "H" strings, call button, area-detail lines (12 Dec 2026)

| | |
|---|---|
| Asked by | Team decision T-SC4 (status check, 12 Dec 2026): sign before Kataoka's F7 stories, Seima's AZ/JA and Sulaman's F7 part 1 |
| Covers | Every string marked **H** in [health numbers design 11](../design/health-numbers.md#11-strings) (Halimat, spec 1.1); the call-button placement (design 4.7); the two F7 lines on area detail ([pillar-detail F7](../design/pillar-detail.md#10-health-numbers)) |
| Checked against | Section 3 (allowed and forbidden words), [compliance 2.2 and 2.3](compliance.md#22-product-rules-that-keep-the-app-in-the-wellness-lane), founder decision 67 (photo not kept), design rule 1 |
| Result | **Signed 12 Dec 2026.** 47 strings as written; 8 with a change (rows marked **changed**: the six `needField.*` sentences that replace `needField`, `scan.aiLabel`, and `scan.deleted` replaced by `lab.notKept`); 1 debug-only string that needs no sign-off. Nothing is left unsigned in this list |

This is guidance, not legal or medical advice. None of these strings shows a range, names a category or a disease, compares readings, or says what a value means. The safety lines, the bands and the confirm-sheet wording (sections 2, 4 and 8) are not part of this sign-off and still wait for the physician (open item 1).

**Seima may now translate every string in this section.** Sulaman may put the English into `en.ts`. Any later change to the English comes back to me.

### 11.1 Entry, date and errors

| Key | Signed English | Status |
|---|---|---|
| `healthNumbers.step` | {step} of {count} | Signed 12 Dec |
| `healthNumbers.needField.top` | Fill in the top number to continue. | **Changed** (one sentence per field, replaces "Fill in {field} to continue."), signed 12 Dec, see note 1 |
| `healthNumbers.needField.bottom` | Fill in the bottom number to continue. | **Changed**, signed 12 Dec, see note 1 |
| `healthNumbers.needField.value` | Fill in the number to continue. | **Changed**, signed 12 Dec, see note 1 |
| `healthNumbers.needField.type` | Choose the test type to continue. | **Changed**, signed 12 Dec, see note 1 |
| `healthNumbers.needField.unit` | Choose the unit to continue. | **Changed**, signed 12 Dec, see note 1 |
| `healthNumbers.needField.date` | Choose the date to continue. | **Changed**, signed 12 Dec, see note 1 |
| `healthNumbers.needAnswer` | Choose an answer to save. | Signed 12 Dec, see note 2 |
| `healthNumbers.nextField` | Next field | Signed 12 Dec |
| `healthNumbers.when.value` | {when} · Change | Signed 12 Dec |
| `healthNumbers.when.otherDay` | Another day | Signed 12 Dec |
| `healthNumbers.when.noTime` | No time | Signed 12 Dec |
| `healthNumbers.unitA11y.percent` | percent | Signed 12 Dec |
| `healthNumbers.unitA11y.mmolPerMol` | millimoles per mole | Signed 12 Dec |
| `healthNumbers.unitA11y.mmolPerL` | millimoles per litre | Signed 12 Dec |
| `healthNumbers.unitA11y.mgPerDl` | milligrams per decilitre | Signed 12 Dec |
| `healthNumbers.unitA11y.mmHg` | millimetres of mercury | Signed 12 Dec |
| `healthNumbers.saveError` | Couldn't save that. Try again. | Signed 12 Dec |
| `healthNumbers.discard.title` | Discard this reading? | Signed 12 Dec |
| `healthNumbers.discard.keep` | Keep editing | Signed 12 Dec |
| `healthNumbers.discard.confirm` | Discard | Signed 12 Dec |

### 11.2 Past readings, change and delete

| Key | Signed English | Status |
|---|---|---|
| `healthNumbers.list.fromLab` | From a lab report | Signed 12 Dec |
| `healthNumbers.list.helper` | Readings from the last 12 months count in your score. Older ones are kept here. | Signed 12 Dec |
| `healthNumbers.list.showOlder` | Show older | Signed 12 Dec |
| `healthNumbers.list.loadError` | Couldn't load your readings. Try again. | Signed 12 Dec |
| `healthNumbers.a11y.bp` | {top} over {bottom} | Signed 12 Dec |
| `healthNumbers.edit.title` | Change reading | Signed 12 Dec |
| `healthNumbers.edit.delete` | Delete this reading | Signed 12 Dec |
| `healthNumbers.edit.gone` | This reading was deleted. | Signed 12 Dec |
| `healthNumbers.delete.title` | Delete this reading? | Signed 12 Dec |
| `healthNumbers.delete.body` | It will be removed from your score and from all your phones. | Signed 12 Dec, see note 3 |
| `healthNumbers.delete.keep` | Keep it | Signed 12 Dec |
| `healthNumbers.delete.confirm` | Delete | Signed 12 Dec |
| `healthNumbers.deletedToast` | Reading deleted. | Signed 12 Dec |
| `pillar.healthNumbers.seeAll` | See all readings | Signed 12 Dec |

### 11.3 Lab report photo

| Key | Signed English | Status |
|---|---|---|
| `healthNumbers.scan.open` | Scan a lab report | Signed 12 Dec |
| `healthNumbers.scan.title` | Scan a lab report | Signed 12 Dec |
| `healthNumbers.scan.aiLabel` | AI reads the report. You check it. | **Changed**, signed 12 Dec (was "AI reads the photo. You check it."), see note 4 |
| `healthNumbers.scan.howTo` | Take a photo of the page with your results. Lay it flat, in good light. | Signed 12 Dec |
| `healthNumbers.scan.take` | Take a photo | Signed 12 Dec |
| `healthNumbers.scan.choose` | Choose a photo | Signed 12 Dec |
| `healthNumbers.scan.retake` | Retake photo | Signed 12 Dec |
| `healthNumbers.scan.reading` | Reading your report… | Signed 12 Dec |
| `healthNumbers.scan.deleted` | **Not used.** Slot D of design 8.5 shows the signed `lab.notKept` (section 8): "The photo is deleted once the numbers are read." | **Changed**, signed 12 Dec (was "Photo deleted after reading."), see note 5 |
| `healthNumbers.scan.confirmed` | Confirmed | Signed 12 Dec |
| `healthNumbers.scan.removed` | Removed. Undo | Signed 12 Dec |
| `healthNumbers.scan.bpHalf` | Add the other number from the report, or remove this one. | Signed 12 Dec |
| `healthNumbers.scan.needAnswer` | Answer the question for each number to save. | Signed 12 Dec |
| `healthNumbers.scan.nothing` | Nothing to save from this photo. | Signed 12 Dec |
| `healthNumbers.scan.discardTitle` | Discard this report? | Signed 12 Dec |
| `healthNumbers.scan.discardBody` | Nothing from this photo will be saved. | Signed 12 Dec |
| `healthNumbers.scan.error` | Couldn't read this report. Try again in better light, or type the numbers. | Signed 12 Dec |
| `healthNumbers.scan.offline` | Reading a report needs internet. You can type the numbers. | Signed 12 Dec |
| `healthNumbers.scan.fakeBanner` | Test reader: results are made up | Debug builds only, not translated; no sign-off needed. The release check must keep it out of production (design 13, case 52) |

### 11.4 Area detail (pillar-detail open item F7, stories Open 1(d))

| Key | Signed English | Status |
|---|---|---|
| `pillar.healthNumbers.askDoctor` | Ask your doctor what your target is. | Signed 12 Dec |
| `pillar.healthNumbers.gapExpired` | Last added {monthYear}. Add a reading from the last 12 months. | Signed 12 Dec |

### 11.5 Notes

1. **One full sentence per field, no `{field}` placeholder** (changed 12 Dec after Kataoka's #288 review). The design's single key `healthNumbers.needField` "Fill in {field} to continue." becomes the six `healthNumbers.needField.*` keys in 11.1, and there are no separate field-name keys. The verb follows the control: "Fill in" for a box the person types in, "Choose" for chips and the date picker. Why: a field name dropped into a sentence needs a different case ending in Azerbaijani and a different particle in Japanese, so a placeholder would make Seima write unnatural sentences. Six fixed sentences translate cleanly and get read out whole with the disabled button.
2. **"Choose an answer to save."** follows section 5: an answer is needed to save, and "Not sure" is always there. Story HN3 still says the question can be skipped. That story line is out of date and Kataoka corrects it in her F7 stories PR; section 5 stands.
3. **The delete promise** is true only if the delete is a tombstone that syncs and keeps no value (HN5; design 7). Malik's cases 35 and 36 test it. If the build differs, the line comes back to me.
4. **"AI reads the report"** instead of "the photo": it is true whichever lab path is built (open item 8). If the phone reads the text, the AI only gets the text, never the photo. The AI label still says that AI is used (EU AI Act Art. 50).
5. **One deletion line, not two.** `lab.notKept` is already signed and says the same thing, so a second key would mean two translations of one privacy promise. The signed line also describes the rule ("is deleted once the numbers are read"). It does not claim that a deletion has already finished, which may not yet be true when the screen opens (the server target is "under 1 minute", section 6). The meal screen's `snap.photoDeleted` uses the same past-tense wording. It is out of scope here and not a safety issue; I will look at it with the compliance PR (22 Dec).
6. **For Kataoka's F7 stories PR** (the stories must match this ruling and the signed strings): HN3 bullet 4 says the target question can be skipped (section 5: it can't; "Not sure" is always there). HN2's last bullet says people who leave blood sugar out "are not asked for blood sugar" (design 5.1 E11: entry works the same and the switch stays on). HN6 says "Type it in instead" (signed: "Type the numbers instead", `lab.none.button`). HN8 says "pending Dr. Fatima's confirmation, Open 2" (answered in section 9). HN6's on-phone reading versus section 6 is open item 8.

### 11.6 Call button placement (design 4.7): signed as designed

The call button stays **outline**, full width, directly under the urgent line. "Yes, save it" stays the only primary. Why: most confirm sheets open for a typing mistake or an old value. A primary "Call {emergencyNumber}" would push every one of those people toward emergency services. That would cause alarm and come close to triage, which the app does not do (section 4: a safety net, not an interpretation). Being the first button in reading order is enough. Conditions:
- The button opens the dialler with the number filled in and never dials by itself (as section 4).
- At 200% text in Azerbaijani, the urgent line and the button are on the sheet's first screen (design case 53).
- Nothing is focused or pre-selected for the user except the title, which is announced when the sheet opens.

The wording of the urgent line itself still waits for the physician (open item 1).
