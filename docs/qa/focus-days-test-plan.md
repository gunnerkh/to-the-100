# Focus days test plan: counting rule and storage (F5, K6, H9)

| | |
|---|---|
| Owner | Malik (QA). Written 4 Dec 2026 (round 25) before Hirao's rule landed; **updated 4 Dec 2026 (round 26)** with Hirao's answers in [architecture 5.3.6](../architecture/architecture.md#536-focus-days-storage-and-counting-h9-k6-wr11-4-dec-2026-hirao) and his tests in #187 |
| Feature | PRD F5 ("focus days are counted once per local day … never changes the score"); [weekly review](../design/weekly-review.md) K6 (team decisions), H9 (storage), 8.1 (one-off ideas), 13.2, tests 33-38; story [WR11](../product/stories/weekly-review.md#wr11-count-my-focus-days); [pillar detail 13](../design/pillar-detail.md) (mid-week change, K2) |
| Build | **Merged (#187, Hirao):** the pure rule `packages/core-scoring/src/focusDays.ts` (tests `focusDays.test.ts`); server table `focus_days` (migration `20261216100000_focus_days.sql`, pgTAP `21_focus_days`). **Round 26:** phone migration, repository and sync (Gunduz); focus detail and the Home card (Sulaman), so 4.6 and the app-clock cases wait |
| Storage (changed) | **One `focus_days` row per counted day** (`week_start`, `day`, `action`, `source` tap/automatic, `marked_on`), edit mode, no natural key; not a `done_days` array. Two phones keep both rows; counts use distinct days; Undo is a tombstone and delete wins. `focus.counts_from` marks a mid-week change; `focus.progress_days` is deprecated |
| Rule in one line | A focus day is a check-in day (04:00-03:59 local) inside the focus range (`counts_from` or `week_start` to the last day, up to 10 days, H8) on which the action was done; once per day; automatic when Health data meets the action's `check`; "Done today" for today, and yesterday from 04:00 to 11:59; Undo removes only taps made today on a day with no automatic row; a counted day stays counted; never changes the score |

**Coverage key** (the "Covered by" column): **H** = Hirao's `focusDays.test.ts` (the test name is quoted); **21** = pgTAP `21_focus_days`; **22** = my pgTAP `22_focus_days_two_phone_undo` (this round); **App** = needs an app test in round 26 (Sulaman, Gunduz); **Open** = no test yet; **N/A** = not applicable now.

## 1. Asks and answers

| # | Ask | Answer (architecture 5.3.6, 4 Dec 2026) | Status |
|---|---|---|---|
| FD1 | The rule takes the clock as input, never `Date.now()` | Yes, as a `FocusClock` = `{ today, inMorningWindow }`. The app builds it with `checkInDayFor(refreshTime)` from the screen's last refresh time, so buttons don't change under the finger at 04:00 or 12:00. **So the 04:00 and 12:00 edges are now tested where the clock is built (app), not in the rule** (new case FD-C1 to FD-C4) | Answered; app tests needed |
| FD2 | Undo after the data says done | **Undo removes only taps.** A day is undoable only if it has a tap marked today and **no automatic row**; Undo tombstones every tap row of that day the phone holds. A day the steps counted can't be undone (no Undo shown) | Answered, matches my expectation (FD-U5) |
| FD3 | Yesterday tap and the week boundary | Yesterday only inside the range: not on the first day of a focus (or a mid-week change), and the app passes the focus that is live today | Answered, matches FD-Y4 |
| FD4 | Two phones and Undo | **Undo is a tombstone and delete wins**, so phone B can't bring back a tap row A undid. A tap B made and had not synced yet is a different row and stays counted (a real second tap; B shows its own Undo for the rest of the day). No per-date undo marker; Undo is not limited to the phone that tapped | Answered; server half tested in **22** |
| FD5 | `focus_days` in the export | Yes: a health table, live rows exported, erased by "Delete my health information", deleted with the account | Answered; registry checked in **21**; phone export is Gunduz round 26 |
| FD6 | No library action has a step number or check type | New content field `check: FocusCheck`: `{ type: 'tap' }` or `{ type: 'automatic', measure: { kind: 'steps' \| 'walkMinutes' \| 'sleepHours', atLeast, atMost? } }`. **No idea has a `check` yet, so nothing counts automatically until Halimat and Dr. Fatima set them** | Answered in design; **content open** (Halimat, Dr. Fatima). Action A stays test-only until then |
| FD7 | Library has 10 one-day targets; 8.1 allows exactly one | Still open for content (Halimat with Kataoka). The rule treats every target of 1 as a one-off (no button once done), so those 10 behave as one-offs until fixed; the 8.1 content-file test should fail the build | **Open** |

**New asks (round 26):**

| # | Ask | Owner |
|---|---|---|
| FD8 | Weekly review 8.1 content-file test ("exactly one one-off idea, `smokeFree.smokeFreeHome`") is not written yet; it should fail on today's library (FD7). Who writes it, and where (`apps/mobile` content tests or `core-content` when it exists)? | Hirao, Sulaman |
| FD9 | FD-K4: change back to the first action later the same week. With `counts_from` = today, the first action's earlier days no longer count for the live focus (they stay as its history). Please confirm that is intended, or say how it should read on Home | Hirao, Halimat |
| FD10 | FD-K5: the rule reads the action's `check` at call time, so a library update changes the number for new days only (counted days stay). Confirm that is intended (no number frozen at pick time) | Hirao |

## 2. Levels

| Level | Tool | What | Who |
|---|---|---|---|
| U | Vitest in `core-scoring` | Sections 4.1-4.5 as unit cases; properties in 4.7 | Hirao wrote `focusDays.test.ts`; Malik reviews against this list |
| U-app | Jest in `apps/mobile` | Building `FocusClock` (04:00, 12:00, time zones), the repository calls | Sulaman, Gunduz (round 26) |
| D | Migration test (phone SQLite) and pgTAP (server) | 4.8; two-phone Undo | Server: Hirao (21), Malik (22). Phone: Gunduz |
| R | Jest + RNTL | Home card numbers; focus detail | Sulaman |
| M/H | Maestro, emulator clock | Weekly review tests 33-38 on a build | Malik |

## 3. Test data

- Review day Sunday 6 Dec 2026; focus week Mon 7 Dec 04:00 to Sun 13 Dec 03:59 (check-in days 7-13 Dec, K5). (Hirao's unit tests use Tue 1 to Mon 7 Dec; the same cases.)
- Actions: **A** automatic steps, `check: { type: 'automatic', measure: { kind: 'steps', atLeast: 7000 } }`, target 5 (test-only until FD6 content); **T** tap ("A 10-minute walk after dinner", `activity.walkAfterDinner`, target 5); **O** one-off tap `smokeFree.smokeFreeHome` (target 1).
- Clock in Asia/Baku (UTC+4) unless the case says otherwise.

## 4. Test cases

### 4.1 Once per check-in day

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-O1 | T: "Done today" twice on 8 Dec | 1 day (weekly review test 33) | H "returns null for a day that cannot be marked (twice on one day counts once…)" |
| FD-O2 | A: steps reach 7,000 at 10:00, then 9,000 at 18:00 (two health imports) | 1 day | H "adds nothing twice: a day with an automatic row is skipped, duplicates in the data are merged" |
| FD-O3 | A: steps reach 7,000 **and** the person taps "Done today" | 1 day | H "counts a day once, however many rows and sources it has"; H "adds an automatic row to a tapped day, which ends its Undo" |
| FD-O4 | T: tap at 23:30 on 8 Dec and at 03:30 on 9 Dec (same check-in day 8 Dec) | 1 day, dated 8 Dec | App (FD-C1): the rule receives `today` already as a check-in day |
| FD-O5 | T: tap at 03:59 and at 04:00 on 9 Dec | 2 days: 8 Dec and 9 Dec | App (FD-C1) |
| FD-O6 | Count never above the days in the focus's own range, at most **10** (H8; was 7) | Holds | H "leaves out rows of another week, another action and days outside the week"; H "counts a 10-day week". Property: 4.7 item 1 |
| FD-O7 | Counted days have no duplicates after any sequence of taps, imports and syncs (stored **rows** may repeat a day: no natural key) | Holds | H "counts a day once…"; **21** "counting distinct days gives 2"; **22** |

### 4.2 Automatic when the data meets the action

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-A1 | A: 6,999 steps | Not counted | H "adds nothing below the number, with no data, or for a tap action" |
| FD-A2 | A: exactly 7,000 | Counted ("at or over") | H "adds a day when steps meet the action, marked on that day" |
| FD-A3 | A: 7,000 steps on a day the scoring would drop as too little data | Counted: focus counting reads the day's total only, no scoring minimum-data rule | By design (the rule never reads scoring input); no explicit test. Open (small) |
| FD-A4 | A: steps arrive late: on 10 Dec at 09:00, the import for 9 Dec reaches 7,500 | 9 Dec counted | H "adds a day when steps meet the action" (day before today) |
| FD-A5 | A: an import for a day before the focus started (6 Dec) shows 10,000 | Not counted | H "stays inside the counting range and never counts a future day" |
| FD-A6 | A: an import for a day after the focus week ended | Not counted for this focus | H "stays inside the counting range…" |
| FD-A7 | T (tap action) with 20,000 steps | Not counted automatically | H "adds nothing below the number, with no data, or for a tap action" |
| FD-A8 | Health permission off / no step data | Nothing counted automatically; "Done today" still counts | H "adds nothing … with no data"; H "marks today in the afternoon" |
| FD-A9 | Wheelchair user, a pushes variant | N/A: no such measure kind (`steps`, `walkMinutes`, `sleepHours` only) | N/A |
| FD-A10 | Walk minutes at least the number; a night in the 7-9 hour band, both ends included (new measure kinds) | 10 min counts, 9 does not; 7 and 9 h count, 6.9 and 9.1 do not | H "a walk of at least the action minutes"; H "a night in the 7-9 hour band" |
| FD-A11 | Today no action has a `check` (FD6) | Nothing counts automatically on real content | App/content: Open until Halimat and Dr. Fatima set `check` |

### 4.3 "Done today", yesterday and Undo

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-Y1 | T: at 11:59 on 9 Dec, mark yesterday (8 Dec) | Counted for 8 Dec | Rule half: H "marks today and yesterday in the morning window". Edge 11:59: App (FD-C2) |
| FD-Y2 | T: at 12:00 on 9 Dec, mark yesterday | Refused (null; nothing stored) | Rule half: H "returns null … yesterday after 12:00". Edge 12:00: App (FD-C2) |
| FD-Y3 | T: at 11:00, mark the day before yesterday | Refused | H "returns null for a day that cannot be marked" (third line) |
| FD-Y4 | Focus started today (mid-week change, K2), at 09:00 mark yesterday | Refused | H "cannot mark yesterday when the focus was chosen today"; H "does not reach back before the week" |
| FD-Y5 | Mark a future day (clock trick) | Refused | By the rule (only today and yesterday are candidates); no explicit test. Open (small) |
| FD-Y6 | Time zone: tap in Baku at 11:30, fly to Tokyo (UTC+9), open at 11:30 local next day | Check-in days follow the phone's local time at the refresh; no day counted twice or lost | App (FD-C3) |
| FD-U1 | T: tap, then "Undo" on the same check-in day | Day removed; count back by 1 | H "returns every tap row of that day, from both phones, so the day is no longer counted" |
| FD-U2 | T: tap on 8 Dec, try Undo on 9 Dec after 04:00 | Refused | H "no Undo the next check-in day" |
| FD-U3 | T: tap yesterday at 10:00, Undo at 11:00 | Allowed; 8 Dec removed | H "offers Undo for a day tapped today, also when the tap marked yesterday" |
| FD-U4 | O: done, Undo, done again on the same day | Ends at 1 of 1 (weekly review test 35) | H "a one-off brought back by Undo reads 0 of 1 day and can be done again" |
| FD-U5 | A: steps counted 8 Dec, then a tap and Undo on 8 Dec | Day **stays** counted; no Undo offered (FD2) | H "no Undo for a day the phone counted automatically" |
| FD-U6 | Tap on 8 Dec, then the steps arrive for 8 Dec the same day | Undo disappears; day stays | H "adds an automatic row to a tapped day, which ends its Undo" |
| FD-U7 | O: done on Thursday; Friday morning | No button, no Undo; "1 of 1" | H "a one-off idea that is done offers nothing more that week" |

### 4.4 Counted days stay counted

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-K1 | A: 8 Dec counted from 7,200 steps; a later import corrects 8 Dec to 6,800 | Still counted | H "never removes a counted day when the data later drops below the number" |
| FD-K2 | A: 8 Dec counted; Health data for 8 Dec deleted or permission revoked | Still counted | By the rule (automatic only ever adds); same test as K1. App: Health import with no data must not tombstone rows (Gunduz, round 26) |
| FD-K3 | Mid-week change of focus (K2): old focus had 3 days | Old action keeps its 3 days; new action starts at 0 from today (`counts_from`) | H "counts the new action from that day only; the old action keeps its days"; **21** buddy progress from `counts_from` |
| FD-K4 | Change the focus back to the first action later the same week | Ask FD9 | Open |
| FD-K5 | Library update changes the action's step number mid-week | Counted days stay; new days use the new number (ask FD10) | Open |
| FD-K6 | App update with the phone migration while a focus is running | Same count before and after (old `progress_days` is not converted; see FD-M2) | App (Gunduz, round 26) |

### 4.5 Never changes the score

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-S1 | Same day, same inputs, focus with 0 days vs 5 days | `calculateScore` identical | By design: `focusDays.ts` never reads or returns a `ScoringInput` or `ScoreResult`. Property test: 4.7 item 5 |
| FD-S2 | Reached ("5 of 5 days") | No "What went well" line, no score change, no praise word, no confetti, no colour change | App (R, M) |
| FD-S3 | Two phones: A taps 8 Dec, B taps 9 Dec, both sync | Both days on both phones; count 2 | **21** (both rows kept, distinct count) |
| FD-S3a | Two phones and Undo (FD4): A taps, B pulls, A undoes, B pushes its old copy | The undone day does not come back; B's push answer is A's tombstone; B's next pull carries the tombstone | **22** |
| FD-S3b | Same, and B had its own unsynced tap of that day | B's tap is a different row and stays counted; both phones end with the day counted once | **22** |
| FD-S4 | Buddy sharing | Distinct days of the live focus from `counts_from`, nothing more | **21** "buddy progress" |
| FD-S5 | Score consent off | Focus not shown; stored rows never feed a score | App (R) |

### 4.6 Screens (round 26, when focus detail is wired)

Weekly review tests 33-38 and pillar detail 14a; plus: Home "3 of 5 days" equals `focusDayView(...).done`; first day "0 of 5 days · starts today"; reached line; 200% text in AZ; screen reader reads "3 of 5 days" in words; no red or amber; "Done today" button 48 pt minimum with a label for VoiceOver/TalkBack. **All App / M, not covered yet.**

### 4.6a App clock (new; the rule takes a ready `FocusClock`, FD1)

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-C1 | Clock at 03:59 and 04:00 on 9 Dec | `today` = 8 Dec, then 9 Dec | App (Sulaman) |
| FD-C2 | Clock at 11:59 and 12:00 | `inMorningWindow` true, then false | App |
| FD-C3 | Time-zone change between two refreshes (Baku to Tokyo, Tokyo to New York) | `today` follows the phone's local time at the refresh; no day twice | App |
| FD-C4 | Screen open across 04:00 or 12:00 without a refresh | Buttons don't change under the finger; the next refresh shows the new day | App (R) |

### 4.7 Properties (fast-check, in the package)

Written 17 Dec 2026 (Malik, RF-37) in `packages/core-scoring/src/focusDays.properties.test.ts`, one test per item:

1. Done = number of distinct days in range; 0 ≤ done ≤ days in range ≤ 10.
2. Adding the same row twice, or the same day from another phone, gives the same done.
3. Row order doesn't change `countedFocusDays` or `focusDayView`.
4. `automaticFocusDays` and `markFocusDay` never return a day outside the range or after `today`.
5. The score never depends on the rows (FD-S1).
6. `automaticFocusDays` never returns a day that already has an automatic row (only adds).

### 4.8 Storage and migration (H9)

| # | Case | Expected | Covered by |
|---|---|---|---|
| FD-M1 | Existing focus rows (`progress_days = 0`) | No `focus_days` rows; count 0 | By the migration (no conversion). Phone migration: App (Gunduz) |
| FD-M2 | A row with `progress_days > 0` (test data only) | Not converted; never invents dates; `progress_days` no longer read | By inspection of `20261216100000`; no explicit test |
| FD-M3 | Server: RLS, consent gate | Another user reads none; no pull without the health consent | **21** |
| FD-M4 | Sync: tombstone keeps no content; delete wins; a stale live copy can't revive it | As stated | **21** (tombstone content, "revive"); **22** (edit and insert-retry, then the pulls) |
| FD-M5 | Delete my health information / delete my account / sign-out wipe | Rows gone | **21** (health erase); 01 and 14 (registry, account); phone wipe: App (Gunduz) |
| FD-M6 | Export | Live rows only; ISO dates `YYYY-MM-DD`, no times | **21** registry flag; phone export: App (Gunduz) |
| FD-M7 | Invalid rows: source not tap/automatic, day outside the week, tap marked more than a day later, automatic marked on another day, no day, `counts_from` before the week | Rejected `invalid` | **21** |

## 5. Summary of coverage (4 Dec 2026)

- **Covered by Hirao's unit tests:** FD-O1, O2, O3, O6, O7, A1, A2, A4-A8, A10, Y3, Y4, U1-U7, K1, K3, and the rule halves of Y1 and Y2.
- **Covered by pgTAP 21:** FD-S3, S4, M3-M7, part of K3. **By pgTAP 22 (this round):** FD-S3a, S3b, more of M4.
- **App tests needed in round 26:** FD-O4, O5, Y1/Y2 edges, Y6, C1-C4, K2 (import side), K6, M1/M5/M6 on the phone, S2, S5, 4.6.
- **Open:** FD-A3, Y5 (small, by design but untested), K4 (FD9), K5 (FD10), A11 and FD7 (content), FD8 (content-file test). The 4.7 properties were added on 17 Dec (RF-37).
