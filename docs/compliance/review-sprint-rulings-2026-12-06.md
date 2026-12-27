# Review sprint rulings, 6 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| For | [Review meeting minutes, section 9](../meetings/2026-12-05-review-meeting.md#9-actions-for-dr-fatima-first-because-others-wait-on-her), items 1-4. Item 5 (physician shortlist, RF-04) waits on the founder's budget decision |
| Register rows | [RF-07, RF-05, RF-09, RF-27, RF-47, RF-18](../process/review-findings-2026-12-05.md); RF-02 rulings are recorded in [compliance 6.3](compliance.md#63-eating-disorders-and-weight) |
| Builds on | [need-help 4.3 and 4.3.1](../design/need-help.md#431-onboarding-screen-1-the-sheet-over-an-answer-not-a-log-answers-maliks-sf2-4-dec-2026), [SF1 and SF3 rulings](self-harm-sheet-rulings-2026-12-04.md), [F7 ruling](health-numbers-ruling-2026-12-05.md) sections 5-7, [compliance 3.3, 3.4, 3.6](compliance.md), [labelling guide](../ai/labelling-guide.md) line 141, scoring spec 6.2 and 6.5, my [review report](../meetings/2026-12-05-review/fatima.md) F-02, F-06, F-11 |
| Status | Rulings for the build. Items marked **(counsel)** need a qualified lawyer; **(physician)** needs the clinical advisor |

This is guidance, not legal or medical advice.

## 1. RF-07: the onboarding "answer" sheet, English signed

**The records disagreed because no written sign-off existed.** Batch 8's header points to need-help 4.3.1 for section 4, but 4.3.1 itself said "waits for Dr. Fatima", and the [SF1/SF3 rulings](self-harm-sheet-rulings-2026-12-04.md) don't cover these two keys. This section is the sign-off. The English is unchanged from the design text of 4 Dec, so batch 8 rows 6-7 stand as written.

| Key | Final English (signed 6 Dec 2026) |
|---|---|
| `help.auto.lineAnswer` | If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready. |
| `help.auto.backAnswer` | Back to my answer |

Why it passes (HW, NR):
- It matches the approved log version (`help.auto.line`, 29 Nov) word for word apart from the noun, as need-help 4.3.1 and batch 8 section 4 require. It doesn't say we read, noticed or detected anything, names no condition, has no urgency words, and doesn't assume a crisis (false positives such as quoted lyrics).
- "Your answer will be here" is true: under SF3 the text is kept as typed, on the phone only, and "Back to my answer" returns to screen 1 with the text editable (need-help 4.3.1).

Conditions: the sheet is otherwise identical to the log version; the `answer` kind is used only for free text that is an answer, not a log; the mental-health advisor still reviews the whole crisis flow (compliance 6.1). Next: Seima adds AZ/JA from batch 8 rows 6-7. My AZ/JA check of those rows happens with the batch 8 HW rows (RF-46) before they go to the native reviewers.

## 2. One-line checks

### 2.1 RF-05: AI-reading consent (`aiConsent.*`)

Final English for every key that changes. Every key not listed stays as it is (the title "Photo and voice logging uses AI" stays: spoken logs still use AI reading, as text).

| Key | Final English |
|---|---|
| `aiConsent.intro` | To read your meal photos and lab reports, and the text of what you say or type, we send them to an AI service. |
| `aiConsent.what.body` | only what you send, to pick out foods, drinks, activities or the numbers on a lab report. It never judges your mood and never receives a recording of your voice. |
| `aiConsent.kept.body` | the photo, file or text is deleted straight after reading. Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI. We save only what you check and confirm. |
| `aiConsent.statement` | By tapping “Agree and continue”, I agree that To-the-100 sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.statementCheckbox` | I agree that To-the-100 sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.more.sent.body` | the photo or file, or the text you say or type for reading, and the app language. Not your name, email, score or Apple Health or Health Connect data. A lab report photo shows whatever is printed on it. |
| `aiConsent.more.howLong.body` | the photo, file or text is deleted from our servers and by {AI_VENDOR_NAME} straight after reading, usually within a minute. Only the items you confirm are saved to your account. A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account. We keep a count of AI logs (date, kind, your plan and whether it worked, never the content) for 35 days, for the daily limits and support questions. |

- `intro` and `what.body` were not in F-02's line list, but "what you say" and "the sound of your voice" both suggest that audio reaches the vendor. Since #210 the phone's keyboard does the dictation and only text is sent (compliance 3.4). Consent must describe the actual processing (GDPR Art. 7 and 13; APPI prior consent).
- "text … type for reading" stays in the statement. It is already in the approved text and covers snap-confirm open question 4. Compliance 3.3 already marks it "only if" that route sends typed text.
- **Version: minor** (test builds `0.1` → `0.2`, no re-ask). The change narrows what is processed and shortens retention, and no production grants exist. Same reasoning as F7 ruling 7.10. From `1.0` on, any retention change is major, as compliance 3.3 says.
- Keyboard dictation (Apple or Google may process the audio under their own terms) goes in the privacy policy, not this consent. This is risk 1 in my review and needs **(counsel)**.
- Next: Halimat fixes `snap-confirm.md` 15, `other-screens.md` and `daily-check-in.md` in the same PR. Seima then updates AZ/JA, and I check them.

### 2.2 RF-09: storage line for the Azerbaijan market

| Key | Final English (signed) |
|---|---|
| `onboarding.save.storageNote` variant for the **Azerbaijan market** | Your data is encrypted. |

- It is true only while encryption in transit and at rest holds on the phone and the server (compliance 3.6). Hirao confirms it on the hosted project before the first external build.
- **Choose the variant by market, not by app language.** An Azerbaijani user who reads the app in English gets this line. Every other market keeps "Your data is stored in the EU and encrypted." only while that is true for them.
- For Seima (AZ): drop the location from the current line, for example "Məlumatlarınız şifrələnmiş şəkildə saxlanılır." ("Your data is stored encrypted."). She decides the final wording, and I check it.
- Dropping the location doesn't settle data localisation. The privacy policy must still name the real place before Azerbaijani users' data is stored, and once counsel answers, the line names it too **(counsel, Azerbaijan list; founder decision 30)**.

## 3. RF-27: which health reading the score uses

Principle: the engine never reads the value (scoring spec 6.5, F7 ruling 5). The choice therefore depends only on dates and the user's own target answer. Choosing by marker would be a clinical preference we don't make. Picking the "best" answer would reward stale or selective entries.

1. **One component, one reading.** HbA1c and fasting glucose share the blood sugar component, and LDL and non-HDL share cholesterol (F7 ruling 5). For each component, the score uses the single latest reading **across both markers**. Neither marker outranks the other.
2. **"Latest"** means the latest `measured_on` (the date on the report or the date entered). If that ties, the latest `saved_at` wins. This covers several readings on the same day, for example two blood pressure readings or HbA1c and fasting glucose from one report. If both still tie (one lab save), use a fixed order by record ID so the result is stable. One lab report gets one target answer per number (F7 ruling 7.8), so the score is the same either way.
3. **No averaging and no "best of".** Same-day blood pressure readings are not averaged: averaging would compute a clinical value, and the value isn't used. The target answer saved with the chosen reading is the only one used, even if an older reading had "Yes". Each new reading asks the question again on purpose (F7 ruling 5).
4. **Window:** a reading counts from its `measured_on` until 365 days later, judged against the check-in day (04:00 boundary, after RF-26). After that the component is unmeasured. If the newest reading is too old, every older one is too, so nothing counts.
5. **Excluded:** deleted or tombstoned readings, and readings dated after the check-in day (only possible at a time-zone edge, because entry blocks future dates; they count from their own day). With "Leave blood sugar out" on, the blood sugar component is unmeasured whatever readings exist (F7 ruling 9).
6. Confirm-band readings and typed, lab or Health readings all count the same way (F7 ruling 5).

Hirao writes this into `latestHealthNumbers` and scoring spec 6.5, and adds spec test cases for: HbA1c "Yes" older than fasting "No" → 1 of 3 (since 27 Dec 2026, RF-193: not measured); two BP readings on the same day → the later `saved_at`; a reading 366 days old → unmeasured. **(physician)** confirms that "latest across both markers" is acceptable. I've added this as scoring spec open item 11.

## 4. RF-47 and RF-18

### 4.1 Paxlava and Şəkərbura: `sweetsPastries` only

- **Ruling:** both map to `sweetsPastries` and nothing else. Remove `nutsSeeds` from both in `apps/mobile/src/consts/snap.ts` (lines 184-185). Sulaman makes the change, and Malik adds a test that no item mapped to `sweetsPastries` also carries a good group.
- **Why:** our own [labelling guide](../ai/labelling-guide.md) (line 141) already says "Nuts or fruit inside a sweet do not count as `nutsSeeds` or `fruit`. Pakhlava is `sweetsPastries` only." Daily check-in (line 125) and scoring spec 6.2 treat paxlava and şəkərbura as pastries. The nuts in them come with a lot of sugar and fat. Counting them as a good group would let a sweet raise the Food score, and the typed list and the AI would score the same dish differently.
- The same rule applies to every list (EN, AZ, JA) and to future dishes such as nut halva or fruit cakes: a sweet takes `sweetsPastries` only. Food examples per market still go to the physician (scoring spec open item 6).

### 4.2 Product events: 13 months confirmed

- **Confirmed: 13 months**, as compliance 3.4 says. Count it from the server's insert time, not the phone's clock, and purge daily. Thirteen months allows one year-on-year comparison plus a month's margin. Keeping data longer would break storage limitation (GDPR Art. 5(1)(e)). Counts with no user ID may be kept longer.
- Conditions for RF-18:
  1. **Allow-list of neutral names** in a table. A name that reveals a health area or fact ("quit_mode_opened", "drinks_logged") is refused (compliance 3.6). Use F7's `reading_saved`, not `health_number_saved` as RF-22 lists it.
  2. **"Delete my health information"** deletes the person's events that show they stored health data (`reading_saved` and any later health-revealing name). Account deletion deletes all their events.
  3. **Withdrawing the product-improvement consent** stops new events and deletes that person's stored events (GDPR Art. 17(1)(b); compliance 3.3 "withdrawing consent stops processing and offers deletion"). Nothing is sent before that consent is given.
  4. **Correct the "pseudonymised" comment.** Rows carry `user_id`, so they are personal data linked to the account, not pseudonymised data. The table comment and compliance 3.4 now say "linked to the account by ID" (updated today). The privacy policy wording follows **(counsel)**.
