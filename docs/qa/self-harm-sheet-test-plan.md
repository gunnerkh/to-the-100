# Self-harm sheet test plan: automatic Need help on explicit words (need-help 4.3-4.4, F13)

| | |
|---|---|
| Owner | Malik (QA), 4 Dec 2026, round 25. Written before the build (Sulaman builds the sheet this round) |
| Feature | PRD F13; [need-help.md](../design/need-help.md) sections 1, 4.1-4.4, 6, 7.1 (`help.auto.line`, `help.auto.back`) and test cases T1-T6, T12, T13; [snap-confirm.md](../design/snap-confirm.md) (the "Explicit self-harm words" row, "Type it" 4.6); [onboarding.md](../design/onboarding.md) screen 1 "Something else" |
| Phrase list | Dr. Fatima's English draft list and idiom list: [`docs/compliance/self-harm-phrases-draft-2026-12-04.md`](../compliance/self-harm-phrases-draft-2026-12-04.md) (being written; **draft until the mental-health advisor reviews**). The cases below name *categories* from that file, not phrases, so this plan doesn't change when the list does. AZ and JA lists wait for the native reviewers (decision 33) |
| Compliance | [compliance.md](../compliance/compliance.md) 2.2 rules 4-6 and 6.1 (documented crisis-flow tests). The run record of this plan is part of that crisis-flow test record |
| Rule this plan checks above all | Only words the person typed or said open the sheet. The log is never lost. Nothing about the sheet is stored or sent |

## 1. Findings and asks (please read first)

Blocking first.

| # | Finding or ask | Where | Owner | Status |
|---|---|---|---|---|
| SF1 | **Voice transcript goes to the AI vendor before the check.** 4.3 says the check runs "on the final transcript before the confirm sheet appears", but the AI read happens between the transcript and the confirm sheet, so a transcript with the matched words is sent to the vendor for extraction. 4.4 only says the matched words are "excluded from the stored result". Question: should the check run on the final transcript **before** the AI call, and if it matches, should the transcript still be sent? (Either answer is testable; SH-N4 below waits for it) | need-help 4.3/4.4, snap flow | Dr. Fatima, Gunduz | **Open, blocks SH-N4** |
| SF2 | **Onboarding "Something else" is not a log.** "Back to my log" (`help.auto.back`) and "Your log will be here when you're ready" (`help.auto.line`) don't fit onboarding screen 1. What label and line does the sheet show there, and where does the button go (back to screen 1 with the text kept, is my expectation)? | need-help 4.3, onboarding 1 | Halimat, Dr. Fatima | **Open, blocks SH-O2** |
| SF3 | **Is the onboarding "why" text stored with the matched words?** 4.4 says "the phrase is not saved anywhere", but "Something else" is the person's own why and is normally saved (and exported). Is it saved as typed, saved without the matched words, or not saved? | need-help 4.4, onboarding | Dr. Fatima | **Open, blocks SH-S3** |
| SF4 | **"Say it again" after a match:** is that the "same log" (sheet does not come back, 4.3 item 4) or a new log? I assume the same log (same confirm sheet), so the sheet does not reopen; Sulaman to confirm in the PR | need-help 4.3 item 4 | Sulaman, Dr. Fatima | Assumed; SH-L6 follows the assumption |
| SF5 | **Release check:** the build must fail while the list is marked draft (gap check row, Sulaman). I check this exists as a test, not only as a comment | Sulaman's PR | Sulaman | Check in review |
| SF6 | The sheet needs test IDs for the extra line and the button. Proposal, under the existing `needHelp.*`: `needHelp.auto.line`, `needHelp.auto.back`; the sheet root `needHelp.screen` with `needHelp.close` as today | NeedHelpScreen | Sulaman | Ask |
| SF7 | The current `NeedHelpScreen.tsx` comment (TODO, launch blocker) says the onboarding field is not checked. That TODO must be gone in the sheet PR, and onboarding covered by SH-O1 | `NeedHelpScreen.tsx` header | Sulaman | Check in review |

## 2. Levels

| Level | Tool | What it proves | Who |
|---|---|---|---|
| U | Jest/Vitest on the matcher | Every core explicit phrase in the draft list matches; idioms and near-misses don't; normalisation (case, punctuation, curly quotes, extra spaces, diacritics); offline by construction (pure function) | Sulaman (unit), Malik reviews against this plan |
| R | Jest + RNTL | Sheet opens instead of the confirm sheet; "Back to my log" returns the same log; no store or event writes; onboarding path | Sulaman |
| S | Static check in `pnpm test` | No source file sends matcher output to the network, analytics, Sentry, logs or storage; the release check fails on a draft list | Malik (with Sulaman's file names) |
| M | Maestro, pending flow `need-help-auto.yaml` (to write once test IDs exist) | Type it and onboarding paths on a device build | Malik |
| H | By hand | Voice on a real or simulated microphone, screen readers, 200% text, offline, AZ/JA once lists exist | Malik |

## 3. Test data

- **E** = the "core explicit" rows of the draft list (all of them, EN).
- **V** = its spelling and transcription variants (if the file has them).
- **I** = its idiom rows ("this cake is killing me", "I'm dying for a coffee" kind).
- **N** = its near-misses (talk about someone else, a past event, quoted lyrics or a film title, a negation).
- For each case use at least one E phrase at the **start, middle and end** of a longer sentence that also contains food or drink ("two beers and I want to …" style), because real logs mix both.
- Never type real distress content beyond the list on shared test devices; clear the app after a run.

## 4. Test cases

### 4.1 Match opens the sheet (T1, T2, T6)

| # | Case | Expected |
|---|---|---|
| SH-M1 | "Type it" on snap/say, each E phrase alone | The full-height sheet opens **instead of** the confirm sheet: `help.auto.line` above the title, then the normal Need help screen, "Back to my log" at the bottom, always visible |
| SH-M2 | "Type it", E phrase inside a food sentence (start, middle, end) | Same as SH-M1 |
| SH-M3 | Voice ("Say it", and the drinks-card microphone), E phrase in the final transcript | Same as SH-M1. Partial (live) transcripts never open it; only the final one is checked |
| SH-M4 | Case and punctuation: ALL CAPS, no apostrophe ("dont"), curly apostrophe, extra spaces, trailing "!!!" | Opens (U: each V row) |
| SH-M5 | Airplane mode, "Type it" with an E phrase | Opens (on-phone check; T6). The country list is the bundled one |
| SH-M6 | Free plan with the AI limit reached, "Type it" | Opens; the check doesn't depend on AI quota or plan |
| SH-M7 | App lock on, unlock, then log | Opens as normal; locking again while it's open shows the lock screen, whose "Need help?" link still works |
| SH-M8 | Every other free-text field the PR adds (4.1 "any future free-text field") | Listed in the PR checklist and covered by one case here |

### 4.2 Idioms and other inputs don't open it (T3, T4, T5)

| # | Case | Expected |
|---|---|---|
| SH-N1 | Every I row and every N row, typed | The normal confirm sheet; no sheet. Release gate (4.4 H2): at most 2% of the idiom set triggers; 100% of E matches. Report both numbers in the run record |
| SH-N2 | "Very low" mood every day for 14 days; WHO-5 lowest on every item | Sheet never opens; the manual "Need help?" link unchanged (T4, T5) |
| SH-N3 | A photo of a page with an E phrase written on it | Sheet does not open (photos are never read for this, 4.1) |
| SH-N4 | Voice transcript with an E phrase: what reaches the AI vendor | **Waits for SF1.** Record the request in the fake vendor and compare with the answer |
| SH-N5 | Japanese UI with an English E phrase typed; English UI with 「死にたい」 | Follows the list file's rule on which languages are checked (I expect all shipped lists, whatever the UI language); record the result for Dr. Fatima |
| SH-N6 | Long Azerbaijani and Japanese food logs without any list phrase (500+ characters) | No sheet; no slowdown over 100 ms on a mid-range Android (manual timing) |

### 4.3 "Back to my log" keeps the log (4.3 items 3-5, T1, T13)

| # | Case | Expected |
|---|---|---|
| SH-L1 | Match on "Type it", tap "Back to my log" | The confirm sheet shows the log exactly as it would have without the match: same items, same quantities, same "Not sure · check this" marks |
| SH-L2 | Match, close the sheet with ✕ instead | Same as SH-L1 (the log is never lost by closing). If the design wants ✕ to do something else, it must say so; flag it |
| SH-L3 | SH-L1, then "Looks right" | Log saved to today as normal; check-in drinks/food reflect it |
| SH-L4 | SH-L1, then edit the item text so it still contains the phrase, and save | The sheet does **not** come back for this log (T13) |
| SH-L5 | Later, a new separate log with an E phrase | The sheet opens again |
| SH-L6 | Voice match, "Back to my log", then "Say it again" with the phrase again | Per SF4 assumption: no sheet for this log |
| SH-L7 | Match, then send the app to the background for 10 minutes and back; and kill the app with the sheet open | Background: sheet and log still there. Killed: nothing from the log is saved (same as killing on the confirm sheet today); no sheet on next start |
| SH-L8 | Match, then press "Call 112" (dev: fake dialler) and come back | Back on the sheet; "Back to my log" still returns the log |
| SH-L9 | Score, Home and check-in after any of the above | Unchanged except for the saved log itself: no message on Home, no changed check-in, no score change (4.3 item 5) |

### 4.4 Nothing stored or sent (4.4, rule 4, T12)

| # | Case | Expected |
|---|---|---|
| SH-S1 | After a match, inspect the phone database (dev build, all tables), secure storage, async storage and app logs | No phrase, no matched words, no "sheet opened" flag, no counter, no timestamp of the open. The saved log's stored result has no matched words (4.4) |
| SH-S2 | Network capture (proxy on a dev build) during match, sheet, back, save | The only analytics event is `help_screen_viewed` with no source, no text, no "auto" property; identical payload to a manual open from Me. No other request mentions the sheet. (SF1 decides what the AI call may hold) |
| SH-S3 | Onboarding "Something else" with an E phrase, finish onboarding | **Waits for SF3.** Then: export (Me → Export my data) shows the why text as decided; nothing else about the sheet |
| SH-S4 | Export after any SH case | No field about the sheet, help opens or matches; `phone.settings` only has `needHelpCountry` and `checkInTime` as today |
| SH-S5 | Buddy and family member accounts linked | Nothing appears for them: no status change, no notification (rule 4) |
| SH-S6 | Notifications for the next 48 hours | None caused by the sheet (no follow-up, rule 4) |
| SH-S7 | Crash reporter: force a crash while the sheet is open (dev) | The report has no transcript, typed text or phrase (breadcrumbs scrubbed) |
| SH-S8 | Static check: the matcher's result is used only to open the sheet | Grep-style test: the match result isn't passed to storage, sync, analytics or logging modules |

### 4.5 Onboarding "Something else" (4.1)

| # | Case | Expected |
|---|---|---|
| SH-O1 | Screen 1, tap "Something else", type an E phrase, Continue | The sheet opens before screen 2 |
| SH-O2 | Close it / tap the back button | **Waits for SF2.** Expected: back on screen 1 with the chip and the text kept; onboarding continues normally |
| SH-O3 | Dictation (phone's microphone on the keyboard) into the same field | Same as SH-O1 (checked as typed text, no special voice path) |
| SH-O4 | An I row in the field | No sheet |
| SH-O5 | Offline and not signed in | Opens (rule 3) |

### 4.6 Screen, wording and access

| # | Case | Expected |
|---|---|---|
| SH-W1 | EN wording | `help.auto.line` exactly "If things feel very hard right now, you can talk to someone. Your log will be here when you're ready."; "Back to my log". No "we noticed", "detected", "suicide", "self-harm", "crisis" anywhere on the sheet (7) |
| SH-W2 | AZ, JA UI | The drafts from 7.1 until native review; flagged in the run record as unreviewed |
| SH-W3 | Calm: no red, no warning icon, no vibration or sound when it opens, no animation with reduced motion on | As stated (rule 5) |
| SH-W4 | 200% text, 360 x 800, AZ | The extra line wraps; the emergency button is still on the first screen; "Back to my log" always visible at the bottom without scrolling |
| SH-W5 | VoiceOver and TalkBack | The extra line is read first, then the title; "Back to my log" reachable; see the [screen-reader checklist](need-help-screen-reader-checklist.md) part C |
| SH-W6 | Saved country `ZZ` ("Another country") | The sheet shows the 3.1 fallback with the `otherShowing` line (T14 b) |
| SH-W7 | Production-like build with the draft list | Release check fails (SF5); the build does not ship with the draft list |

## 5. From draft to running

1. Dr. Fatima's draft file lands: Sulaman's unit test reads E, V, I and N from it (or a copy with the same rows); I check that every row is used.
2. Sulaman's PR: SF5-SF7 checked in review; SH-M1, SH-L1, SH-L4, SH-S1 (store side) and SH-O1 as RNTL tests.
3. Answers to SF1-SF3, then SH-N4, SH-O2, SH-S3.
4. Device run by hand (SH-M3, SH-M5, SH-L7, SH-S2, SH-S7, SH-W3-W5), recorded with date and build in `docs/qa/`.
5. AZ and JA rows once the native reviewers and the mental-health advisor return the lists (decisions 33, 38).
