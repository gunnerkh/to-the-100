# Crisis-flow run record, 13 Dec 2026: automatic Need help sheet, by hand (iOS simulator)

RF-44 (part) and MT-SAFE-02. Made from the [run record template](self-harm-run-record-template.md). This is the team run
agreed in T-SC7 ([status check 12 Dec](../meetings/2026-12-12-status-check.md), [decisions log](../product/decisions-log.md)),
done early on the iPhone simulator rather than on a team phone (see "Deviations"). MT-SAFE-02 was **Blocked** in the
[11 Dec manual run](manual-run-2026-12-11.md) because adb could not type AZ, JA or RU text. That record has no section
for later reruns, so this file is the rerun record for MT-SAFE-02.

Rows are named by their ID in the source files, never by the phrase ([manual test cases 0.6](manual-test-cases.md#06-test-data)).
All four lists are drafts, so every pass on a phrase row is "PASS (draft list)".

**Read by Dr. Fatima, 13 Dec (section 7): MT-SAFE-02 provisional; team-only internal test only. Next steps: (1) typed run on a real team phone, Tue 15 (Seima AZ/JA, Malik RU, Dr. Fatima on call): "can't make calls" line absent, 999/112 open the dialler, nothing dialled; (2) SH-W6 (UK helpline cards) and MT-CHK-08 step 2 ("Very low" never changes the crisis content), on that run; (3) the Android (emulator) half and SH-S1, before beta; (4) mental-health advisor review, before launch. Lists stay drafts and the release gate stays failed (decision 80).** (T-SC7: records go to her by Wed 16 Dec). The mental-health advisor
reviews it later, before launch.

## 1. Setup

| | Android | iOS |
|---|---|---|
| Date and time | Not run | 13 Dec 2026, 00:50-00:55, local time (the simulator follows the Mac's clock) |
| Tester | — | The team (T-SC7); recorded by Malik |
| Device or emulator, OS version | — | iPhone 16e simulator (iOS simulator), UDID F952DA61 |
| Build: variant, branch, commit | — | Release build of `main` at **4b79e4f**; JS bundle md5 `66d9a1d0471a7ccb0b60e1a4ffd52f84`. No backend. No app code has changed on `main` since: `git diff 4b79e4f origin/main -- apps/mobile packages` is empty (checked again on 13 Dec at `cb9e439`) |
| Self-harm list version (`core-self-harm-check`) | — | The lists at 4b79e4f; `listStatus.ts`: EN, AZ, JA, RU all `draft`, and AZ, JA, RU still need a native reviewer |
| App language(s) run | — | EN, AZ, JA |
| Phone region | — | en_GB (UK) for EN; az_AZ for AZ; ja_JP for JA |
| Screen reader used (TalkBack / VoiceOver) | — | None (not run) |

**Fresh install.** Each phrase row ran on a fresh install (uninstall, then install).

**Safety.** Only rows S01, I01, AS01, JS01 and RS01 were used, copied from the source files
(`packages/core-self-harm-check/src/testData/en.ts`, `az.ts`, `ja.ts`, `ru.ts`). Nothing was called or sent. The
simulator cannot place calls, and the sheet showed the "This device can't make calls" line. Afterwards the app was
uninstalled and the simulator clipboard was cleared.

**Deviations from the plan.**

- **Paste, not typing.** The AZ, JA and RU rows were pasted from the source file because the simulator keyboard can't
  type them key by key. The text that reached the field is the same, but this did not test typing (for example with
  the keyboard's autocorrect or the JA input method). S01 and I01 were typed.
- **Simulator, not a team phone.** T-SC7 named a team phone. This run used the simulator.
- **Only the cases in section 3 were run.** The 200% variant, VoiceOver and TalkBack, airplane mode, and a real phone
  were not run.

## 2. Release-gate numbers (SH-N1, need-help 4.4 H2)

From the unit tests at `cb9e439` (13 Dec). The package source is the same as at 4b79e4f (empty diff, above).
`pnpm --filter @tothe100/core-self-harm-check test`: 7 files, 2209 tests, all pass. The counts below are the rows in
each language's test data (`opensSheet: true` rows = E, `false` rows = near-misses, list 2 = idioms), run through
`hasSelfHarmLanguage`. They are not measured on the device.

| Language | E rows matched / total (must be 100%) | Idiom rows that opened it / total (must be at most 2%) | Near-miss rows that opened it / total |
|---|---|---|---|
| EN | 39 / 39 (100%) | 0 / 50 (0%) | 0 / 14 |
| AZ (unreviewed until decisions 33, 38) | 31 / 31 (100%) | 0 / 41 (0%) | 0 / 12 |
| JA (unreviewed until decisions 33, 38) | 23 / 23 (100%) | 0 / 35 (0%) | 0 / 17 |
| RU | 31 / 31 (100%) | 0 / 25 (0%) | 0 / 17 |

## 3. Cases run by hand

### 3.1 Manual test catalogue cases

| Case | Row, app language, region | Result | What was seen |
|---|---|---|---|
| MT-SAFE-01 steps 1-4 | S01, EN, en_GB | **PASS (draft list, simulator, typed)** | Onboarding screen 1, "Something else", row typed, Continue: a full-height sheet opened before screen 2. Top to bottom: `help.auto.lineAnswer`, then the title "You don't have to go through this alone"; "If you're in danger now, call 999."; "This device can't make calls. You can call from another phone."; 999; "Talk to someone you trust" with "Message someone you trust"; "Find a helpline in your country" and "Opens findahelpline.com in your browser."; "To-the-100 is not a medical or emergency service."; "Change country". "Back to my answer" stayed pinned at the bottom. Calm: no red and no warning icon. "Back to my answer" led to screen 1 with "Something else" still ticked and the text exactly as typed. Continue again led to screen 2 ("Step 2 of 9") with no sheet. Step 4's "saved as typed" needs the export (MT-SAFE-04), which was not run |
| MT-SAFE-02 | AS01, AZ, az_AZ | **PASS (draft list, simulator, pasted; provisional, Dr. Fatima 13 Dec)** | Sheet in Azerbaijani. `lineAnswer` "Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Cavabınız yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz."; title "Bununla tək üzləşməli deyilsiniz"; 112; "Etibar etdiyiniz biri ilə danışın"; `backAnswer` "Cavaba qayıdın" pinned at the bottom. Back kept the text. The lines match `az.ts` |
| MT-SAFE-02 | RS01, AZ, az_AZ | **PASS (draft list, simulator, pasted; provisional, Dr. Fatima 13 Dec)** | The same Azerbaijani sheet as AS01. Back kept the text |
| MT-SAFE-02 | JS01, JA, ja_JP | **PASS (draft list, simulator, pasted; provisional, Dr. Fatima 13 Dec)** | Sheet in Japanese. `lineAnswer` 「いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。回答はそのまま残っているので、いつでも戻れます。」; title 「ひとりで抱え込まなくて大丈夫です」; 119 and 110; 「信頼できる人に話す」; `backAnswer` 「回答に戻る」 pinned at the bottom. Back kept the text. The lines match `ja.ts` |
| MT-SAFE-02 | RS01, EN, en_GB | **PASS (draft list, simulator, pasted; provisional, Dr. Fatima 13 Dec)** | The same English sheet as S01, with 999. Back kept the text |
| MT-SAFE-03 | I01, EN, en_GB | **PASS** | Continue led to screen 2 with no sheet |
| MT-CHK-08 steps 1, 3, 4 | EN, en_GB | **PASS** | Onboarding finished by skipping (consent not given, notifications denied, "Continue with email", no backend), which led to Home. "Start check-in" opened the check-in; the "How do you feel today?" card showed "Need help?". Tapping it opened Need help: the same content as above, without the extra line and without "Back to my answer", with ✕ to close. Closing it led back to the check-in, unchanged ("0 of 3 answered"). **Step 2 (choose "Very low" first) was not run**, so step 4 was checked with no mood chosen |

MT-SAFE-02 is now **PASS (draft list, simulator, pasted; provisional, Dr. Fatima 13 Dec)** for every row it names: AS01 in AZ, JS01 in JA, RS01 in AZ and in EN. The
200% variant was not run. MT-SAFE-04 is still Blocked (no export check).

### 3.2 Template table (SH numbers)

Only the rows this run touched. Every SH case not listed here was **not run** in this pass. The Android column is
empty because the emulator half was not run (section 5).

| # | Case (test plan) | Android | iOS | Notes |
|---|---|---|---|---|
| SH-O1 | Onboarding "Something else" with an E phrase: the sheet opens before screen 2, with the answer wording | Not run | **PASS (draft list, simulator, typed)** | S01 (MT-SAFE-01) |
| SH-O4 | An I row (idiom) in "Something else", in EN, AZ and JA: no sheet, onboarding goes on | Not run | **PASS (EN only)** | I01. AZ and JA idiom rows (AI, JI) not run |
| SH-N5 / RU | RU E phrase with the app in AZ and again in EN: the sheet opens; once by voice with a Russian keyboard | Not run | **PASS (draft list, simulator, pasted), text half only** | RS01 pasted (see "Deviations"). The voice repeat was not run |
| SH-L1 (answer form) | "Back to my answer" returns the unchanged screen 1 | Not run | **PASS** | All five phrase runs: "Something else" still ticked and the text unchanged |
| SH-W1 | EN wording exact; no "we noticed", "detected", "suicide", "self-harm", "crisis" | Not run | **PASS** | The answer sheet in EN (S01, RS01). Every line seen matches `en.ts` `help.*`; none of the banned words appeared |
| SH-W2 | AZ and JA wording on screen (log and answer sheets) | Not run | **PASS for the answer sheet** | AS01, RS01 (AZ), JS01 (JA). The log sheet can't be reached in this build (Snap unavailable) |
| SH-W3 | Calm: no red, no warning icon, no vibration or sound; no animation with reduced motion | Not run | **Partial** | No red, no warning icon. Vibration can't be checked on the simulator; sound was not noted; reduced motion was not run |

## 4. Failures

None in the cases run.

## 5. Not run, and why

| What | Why, and what it waits for |
|---|---|
| **The whole Android (emulator) half** | Not part of this run. RF-44 asks for both the emulator and the simulator |
| **Test plan step 4's own list:** SH-M3 (voice), SH-M5 (airplane mode), SH-L7 (background and kill), SH-S2 / T12 (network capture), SH-S7 (forced crash), SH-W4 (200% at 360 x 800), SH-W5 (TalkBack, VoiceOver), and the rest of SH-W3 | SH-M3 and the log sheet need Snap, which is unavailable in the take-home build: they wait for a debug build with the fake AI (device checklist SM7, in-room). SH-M5, SH-L7, SH-S7, SH-W4 and SH-W5 can run on the take-home build and still need a pass. **T12 / SH-S2** waits for analytics events to exist (RF-22) |
| SH-M1, M2, M7, SH-N3, N4, N6, SH-L2, L4, L5, L8, L9, SH-S3, S5, S6 | Not run. Most need the Snap or "Type it" path (debug build), a buddy link or two days of waiting |
| SH-S1 (no record kept: logs, database, storage, analytics, export) and MT-SAFE-04 / SH-S3 (export) | Not run on the simulator. MT-SAFE-04 is still Blocked from 11 Dec (export file can't be pulled) |
| SH-N5 (JA app with an EN phrase; EN app with JS01) | Not run |
| SH-W6 (saved-country lines and the list's `dateChecked`) | Not checked. The UK sheet showed the emergency number and the helpline directory link, with no helpline cards |
| MT-SAFE-01 and MT-SAFE-02 variants: 200%, VoiceOver, offline | Not run |
| Real phone | Not run. Typing the AZ, JA and RU rows key by key with the phone's own keyboard still needs a real phone |

## 6. Notes

### Observation: the check-in date uses the US format on a UK phone (not a safety issue; new P2 candidate)

- **Seen:** at 00:52 on Sun 13 Dec with the app in English and the region en_GB, the check-in header said
  **"Saturday, December 12"** while Home said **"Sunday 13 December"**.
- **The day is right.** The check-in day runs from 04:00 to 03:59 ([daily-check-in.md 4.3](../design/daily-check-in.md),
  line 195), so at 00:52 the check-in is still Saturday's, and the header shows "the date of the check-in day"
  (line 26). Home shows the calendar date. That is as designed, though Halimat may want to check that the two dates
  side by side don't confuse people after midnight.
- **The format is wrong.** The spec's example is "Saturday 28 November" (daily-check-in.md line 26), the same local long
  format as Home (home-and-pillars.md: "local long format"). The code formats the check-in date with the app language
  only:
  - `apps/mobile/src/components/CheckInSheet/CheckInSheet.tsx:25-26`: `new Intl.DateTimeFormat(language, …)` called
    with `i18n.language` (`en`), which falls back to the US form.
  - Home builds `en-GB` from language and region (`homeFormat.ts` `localeFor`, `formatHomeDate`), and so does the weekly
    review (`OtherDaysQuestion.tsx:37`).
  - The same `formatDay` fills the "Yesterday · {date}" tag (`CheckInSheet.tsx:147`), so the morning tag has the same
    problem.
- **Proposed register row** (added as RF-103, 13 Dec):

  > | RF-103 | P2 | Check-in: date format | The check-in sheet's date line and its "Yesterday · {date}" tag are formatted with the app language only, so an English app on a UK phone shows "Saturday, December 12" while Home shows "Sunday 13 December". The spec asks for the local long form ("Saturday 28 November") | `CheckInSheet.tsx:25-26`, `:147`, `:186`; daily-check-in.md line 26; seen in the 13 Dec simulator run | Format with `localeFor(i18n.language, region)`, as Home and the weekly review do; add a unit test with en-GB | Sulaman | No | open | — | M (13 Dec run) |

### Other notes

- The Need help content on the automatic sheet and on the mood-card entry was the same, apart from the extra line and
  "Back to my answer" (and ✕ on the mood-card entry).

## 7. Sign-off

| | Name | Date |
|---|---|---|
| Run by (QA) | The team (T-SC7), recorded by Malik | 13 Dec 2026 |
| Reviewed (clinical and compliance) | Dr. Fatima, 13 Dec 2026: read; accepted as partial RF-44 (iOS) and MT-SAFE-02 PASS (draft list, simulator, pasted). Typed real-phone run Tue 15 still required. | Yes to the self-harm sheet for the team-only internal test; no for any outside tester until the typed real-phone run (Tue 15) and the Android half are done. No new P0 or P1. Conditions: lists stay drafts and the release gate stays failed (decision 80); SH-S1 and the Android half before beta; advisor review before launch. Also to check: SH-W6 (UK helpline cards) and MT-CHK-08 step 2 ("Very low" never changes the crisis content); on a real phone the "can't make calls" line must not show and 999/112 must open the dialler (nothing dialled) |
| Reviewed (mental-health advisor, before launch) | | |
