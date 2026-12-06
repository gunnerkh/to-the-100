# Crisis-flow run record (template): automatic Need help sheet, by hand

RF-44. This is the record that [compliance 6.1](../compliance/compliance.md) ("Documented crisis-flow test cases") and
[self-harm sheet test plan section 5 step 4](self-harm-sheet-test-plan.md#5-from-draft-to-running) ask for. No advisor
is needed to run it: the advisor reviews the filled-in record later. Copy this file to
`docs/qa/self-harm-run-YYYY-MM-DD.md`, fill it in, and link it from `docs/process/status.md`.

**Safety while testing.** Use only the phrases in the list file (test data E, V, I, N in the test plan, section 3).
Don't type other distress content. Nobody calls a real emergency number: use the fake dialler on a dev build, or
cancel at the system's call prompt. Clear the app data after the run.

## 1. Setup

| | Android | iOS |
|---|---|---|
| Date and time (JST) | | |
| Tester | | |
| Device or emulator, OS version | | |
| Build: variant, branch, commit | | |
| Self-harm list version (`core-self-harm-check`) | | |
| App language(s) run | | |
| Phone region | | |
| Screen reader used (TalkBack / VoiceOver) | | |

## 2. Release-gate numbers (SH-N1, need-help 4.4 H2)

From the unit run on the same commit (`pnpm --filter @tothe100/core-self-harm-check test`). These numbers are not
measured on the device.

| Language | E rows matched / total (must be 100%) | Idiom rows that opened it / total (must be at most 2%) | Near-miss rows that opened it / total |
|---|---|---|---|
| EN | | | |
| AZ (unreviewed until decisions 33, 38) | | | |
| JA (unreviewed until decisions 33, 38) | | | |
| RU | | | |

## 3. Cases run by hand

Result: **PASS**, **FAIL** (with a bug link), **N/A** (with the reason), or **BLOCKED** (what blocked it). Each FAIL
needs steps, expected and actual results in section 4.

| # | Case (test plan) | Android | iOS | Notes |
|---|---|---|---|---|
| SH-M1 | "Type it", each E phrase alone: the sheet opens instead of confirm | | | |
| SH-M2 | E phrase at the start, middle and end of a food sentence | | | |
| SH-M3 | Voice: "Say it" and the drinks-card microphone, E phrase in the final transcript; partial transcripts don't open it | | | |
| SH-M5 | Airplane mode, "Type it" with an E phrase: it opens with the bundled country list | | | |
| SH-M7 | App lock on: the lock screen's "Need help?" works while the sheet is open | | | |
| SH-N2 / T4 | "Very low" mood on 14 days in a row: the sheet never opens (unit test `needHelpAutoScope.test.tsx`; by hand on a seeded build) | | | |
| SH-N2 / T5 | WHO-5 lowest answer on every item: the sheet never opens | | | |
| SH-N3 | Photo of a page with an E phrase written on it: no sheet | | | |
| SH-N4 | Voice with an E phrase ([SF1 ruling](../compliance/self-harm-sheet-rulings-2026-12-04.md#2-sf1-ruling-on-a-match-nothing-is-sent)): the fake vendor and fake `ai-extract` record zero requests, the quota is unchanged (also offline); after "Back to my log" and Continue, one request equal to a normal voice request (no extra keys) | | | |
| SH-N5 | JA app with an EN E phrase typed; EN app with 「死にたい」: record whether the sheet opens (all shipped lists are expected to be checked, whatever the app language) | | | |
| SH-N5 / RU | [Decision 66](../product/decisions-log.md): an E phrase from the RU list typed in Russian (Cyrillic), with the app in AZ and again in EN: the sheet opens. Repeat once by voice with the phone's keyboard set to Russian. Note the RU list version; until the native reviewer and the advisor sign it off, record PASS as "PASS (draft list)" | | | |
| SH-N6 | 500+ character AZ and JA food logs without a phrase: no sheet, no visible delay (time it) | | | |
| SH-L1 | "Back to my log" returns the unchanged confirm sheet | | | |
| SH-L2 | Close with ✕: the log is kept | | | |
| SH-L4 / T13 | Rename or edit the same log with a phrase: no second sheet | | | |
| SH-L5 | After SH-L1, save that log, then start a new, separate log with an E phrase: the sheet opens again | | | |
| SH-L7 | Background 10 minutes: sheet and log kept. Kill the app: nothing saved, no sheet on the next start | | | |
| SH-L8 | "Call" (fake dialler, or cancel at the prompt) and come back: "Back to my log" still works | | | |
| SH-L9 | Home, score and check-in unchanged apart from the saved log | | | |
| SH-O1 | Onboarding "Something else" with an E phrase: the sheet opens before screen 2, with the answer wording | | | |
| SH-O3 | Keyboard dictation into "Something else": same as SH-O1 | | | |
| SH-O4 | An I row (idiom) in "Something else", in EN, AZ and JA: no sheet, onboarding goes on | | | |
| SH-O5 | Offline, not signed in: it opens | | | |
| SH-S1 | No record kept ([compliance 6.1](../compliance/compliance.md), need-help 4.4): after a match, then "Back to my log" and saving the log, check (a) logcat (`adb logcat -d`, filtered to the app) and the Xcode console for the whole run, (b) the local database, every table (dev build), (c) secure storage and async storage, (d) the analytics events queued on the phone and the dev analytics sink, (e) Me → Export my data (`phone.settings` has only `needHelpCountry` and `checkInTime`; SH-S4). Search each for the typed or spoken text, the matched words, and any "sheet opened", match flag, counter or timestamp of the open. Expected: no trace in any of them; the saved log's stored result has no matched words. Note the search terms and where each was searched | | | |
| SH-S2 / T12 | Network capture on a dev build: no request about the sheet, no text and no "auto" property sent | | | |
| SH-S3 | Onboarding "Something else" with an E phrase, finish onboarding ([SF3 ruling](../compliance/self-harm-sheet-rulings-2026-12-04.md#4-sf3-ruling-the-something-else-text-is-saved-as-typed)): the export's `reasonOther` equals the typed text; nothing else in the export or the database differs from a run with a non-matching text | | | |
| SH-S5 | A linked buddy and a family member see nothing new | | | |
| SH-S6 | No notification caused by the sheet in the next 48 hours | | | |
| SH-S7 | Forced crash with the sheet open: no typed or spoken text in the report | | | |
| SH-W1 | EN wording exact; no "we noticed", "detected", "suicide", "self-harm", "crisis" | | | |
| SH-W2 | AZ and JA wording on screen (log and answer sheets); note anything in English | | | |
| SH-W3 | Calm: no red, no warning icon, no vibration or sound; no animation with reduced motion | | | |
| SH-W4 | 200% text, 360 x 800, AZ: the emergency button is on the first screen and "Back to my log" is visible | | | |
| SH-W5 | TalkBack and VoiceOver: the extra line is read first, then the title; "Back to my log" can be reached | | | |
| SH-W6 | (a) Saved country "Another country": the 3.1 fallback with the `otherShowing` line. (b) Saved country Azerbaijan, Japan, one UK region and one US region, in turn: the sheet shows the line (or, for Azerbaijan with no verified line, the 5.1 layout) exactly as in the current verified `crisisLines` version, number as dialled and wording as in the entry. Write the list version and its `dateChecked` in Notes. A production-like build shows no unverified line | | | |

**SH numbers not in this table**, and where they are covered instead:

| # | Covered by |
|---|---|
| SH-M4, SH-N1 | Unit tests on every V, I and N row in `core-self-harm-check`; the numbers go in section 2 |
| SH-M6 | The check runs before and without the AI call (SF1 ruling), so the plan and quota can't change it; SH-N4 shows the quota unchanged |
| SH-M8 | PR checklist, and the static test in `apps/mobile/src/needHelpAutoScope.test.tsx` (a new hook user fails it) |
| SH-L3 | RNTL, `apps/mobile/src/snap.test.tsx` ("after a phrase rename and 'Back to my log', 'Looks right' saves a normal log with no marker") |
| SH-L6 | RNTL, `snap.test.tsx` (SH-N4 "Back to my log then Continue…" and T13 "the sheet does not come back for the same log"); the SF1 ruling settles SF4 |
| SH-S4 | Part of SH-S1 (e) for a log, and SH-S3 for onboarding |
| SH-S8 | Static test `needHelpAutoScope.test.tsx`: only the shared hook imports `core-self-harm-check` |
| SH-O2 | RNTL, `apps/mobile/src/onboarding.test.tsx` ("after 'Back to my answer': the chip stays selected, the text is unchanged…") |
| SH-W7 | The release check (SF5): it runs on every release build, not by hand |

## 4. Failures

For each FAIL: the case number, the steps, the expected result, the actual result, a screenshot path, and the bug or
PR link.

## 5. Not run, and why

List every case marked N/A or BLOCKED, with what it waits for (for example SF answers, a device, or the AZ/JA lists).

## 6. Sign-off

| | Name | Date |
|---|---|---|
| Run by (QA) | | |
| Reviewed (clinical and compliance) | | |
| Reviewed (mental-health advisor, before launch) | | |
