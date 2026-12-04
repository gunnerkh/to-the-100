# Focus days test plan: counting rule and storage (F5, K6, H9)

| | |
|---|---|
| Owner | Malik (QA), 4 Dec 2026, round 25. Written before Hirao's rule lands; function and column names below are placeholders until his PR |
| Feature | PRD F5 ("focus days are counted once per local day … never changes the score"); [weekly review](../design/weekly-review.md) K6 (team decisions), H9 (storage), 8.1 (one-off ideas), tests 33-38; story [WR11](../product/stories/weekly-review.md#wr11-count-my-focus-days); [pillar detail 13](../design/pillar-detail.md) (mid-week change, K2) |
| Build | Hirao: counted dates stored (`focus.done_days date[]`, union on sync, `progress_days` derived; H9) and a pure rule in a package. Focus detail screen (Halimat's spec) and its wiring are round 26 (Sulaman), so section 4.6 waits |
| Rule in one line | A focus day is a check-in day (04:00-03:59 local) inside the focus week on which the action was done; once per day; automatic when the phone sees it (steps at or over the action's number), "Done today" otherwise (and also for automatic actions); yesterday until 12:00; undo the same day; a counted day stays counted; never changes the score |

## 1. Asks (please read first)

| # | Ask | Owner | Status |
|---|---|---|---|
| FD1 | **The rule takes the clock as input** (`now`, the time zone offset, `dayStartsAt`), never `Date.now()` inside, so the 04:00, 12:00 and time-zone cases are unit-testable | Hirao | Ask |
| FD2 | **Undo after the data says done.** An automatic action counted from steps, then the person taps "Done today" and "Undo": does undo remove the day? K6 says a counted day stays counted. My expectation: undo removes only a **tap**, never an automatic count, so the day stays (FD-U5). Please state it in the rule's doc comment | Hirao, Halimat | Open |
| FD3 | **Yesterday tap and the week boundary.** The focus week is review day + 1 to the next review day (K5). Before 12:00 on the first day of a new focus week, "yesterday" is in the old week. My expectation: it is offered only for a day inside **this** focus's range (8.1, pillar detail 13), so not on its first day | Hirao | Expected, FD-Y4 |
| FD4 | **Two phones and undo.** `done_days` merges by union. If phone A undoes a tap that phone B already synced, union brings it back. Is undo a tombstone, or is the union rule "union except undone today"? Needs a decision before FD-S3 | Hirao, Gunduz | **Open** |
| FD5 | Export: is `done_days` in the user's export (`focus` rows)? It is personal data, so I expect yes | Hirao, Gunduz | Ask |
| FD6 | **No library action has a step number or a check type yet.** The draft library (`apps/mobile/src/consts/weeklyReview.ts` lines 120-153) has `targetDays` and `usesSteps` only. "Automatic when steps meet the action" needs each automatic action to carry its step number (and `checkType`). Until then action **A** below is a test-only action | Hirao, Halimat | **Open, blocks 4.2 on real content** |
| FD7 | **Library vs weekly review 8.1.** 8.1 says the v1 library has **exactly one** one-off idea (`smokeFree.smokeFreeHome`, target 1, `tap`), and a content-file test must fail otherwise. The draft library has 10 ideas with `targetDays: 1` (for example `familyFriends.meetSomeone`, `alcohol.oneMoreFreeDay`, `healthNumbers.bloodPressure`, `smokeFree.cravingPlan`). Either the library or 8.1 changes; weekly review test 36 fails on today's file | Halimat, Dr. Fatima, Hirao | **Open** |

## 2. Levels

| Level | Tool | What | Who |
|---|---|---|---|
| U | Vitest in the package | Sections 4.1-4.5 as unit cases; properties in 4.7 | Hirao writes, Malik reviews against this list |
| D | Migration test (phone SQLite) and pgTAP (server) | 4.8 | Hirao, Gunduz |
| R | Jest + RNTL | Home card numbers; focus detail (round 26) | Sulaman |
| M/H | Maestro, emulator clock | Weekly review tests 33-38 on a build | Malik |

## 3. Test data

- Review day Sunday 6 Dec 2026; focus week Mon 7 Dec 04:00 to Sun 13 Dec 03:59 (check-in days 7-13 Dec, K5).
- Actions: **A** automatic steps, a test-only action with a 7,000-step number and target 5 days (FD6); **T** tap ("A 10-minute walk after dinner", target 5); **O** one-off tap `smokeFree.smokeFreeHome` (target 1).
- Clock in Asia/Baku (UTC+4) unless the case says otherwise.

## 4. Test cases

### 4.1 Once per check-in day

| # | Case | Expected |
|---|---|---|
| FD-O1 | T: "Done today" twice on 8 Dec | 1 day (weekly review test 33) |
| FD-O2 | A: steps reach 7,000 at 10:00, then 9,000 at 18:00 (two health imports) | 1 day |
| FD-O3 | A: steps reach 7,000 **and** the person taps "Done today" | 1 day |
| FD-O4 | T: tap at 23:30 on 8 Dec and at 03:30 on 9 Dec (same check-in day 8 Dec) | 1 day, dated 8 Dec |
| FD-O5 | T: tap at 03:59 and at 04:00 on 9 Dec | 2 days: 8 Dec and 9 Dec |
| FD-O6 | Count never above 7, never above the days in the focus's own range | Holds (property 4.7) |
| FD-O7 | Stored dates have no duplicates after any sequence of taps, imports and syncs | Holds |

### 4.2 Automatic when steps meet the action

| # | Case | Expected |
|---|---|---|
| FD-A1 | A: 6,999 steps | Not counted |
| FD-A2 | A: exactly 7,000 | Counted ("at or over") |
| FD-A3 | A: 7,000 steps with a step day that the scoring would drop as too little data | Counted: focus counting has its own rule; it doesn't use scoring's minimum-data rules. (Hirao confirm) |
| FD-A4 | A: steps arrive late: on 10 Dec at 09:00, the import for 9 Dec reaches 7,500 | 9 Dec counted (data that arrives later counts for its own day, inside the week) |
| FD-A5 | A: an import for a day before the focus started (6 Dec) shows 10,000 | Not counted |
| FD-A6 | A: an import for a day after the focus week ended | Not counted for this focus |
| FD-A7 | T (tap action) with 20,000 steps | Not counted automatically (only automatic check types read data) |
| FD-A8 | Health permission off / no step data | Nothing counted automatically; "Done today" still counts (K6: a missing watch never costs a day) |
| FD-A9 | Wheelchair user, A action uses pushes if the library has that variant | Counts by the same threshold rule (only if the library has such an action; otherwise N/A) |

### 4.3 "Done today", yesterday and undo

| # | Case | Expected |
|---|---|---|
| FD-Y1 | T: at 11:59 on 9 Dec, mark yesterday (8 Dec) | Counted for 8 Dec |
| FD-Y2 | T: at 12:00 on 9 Dec, mark yesterday | Refused (the rule returns "not allowed"; no date stored) |
| FD-Y3 | T: at 11:00, mark the day before yesterday | Refused (no other past days) |
| FD-Y4 | Focus started today (mid-week change, K2), at 09:00 mark yesterday | Refused (yesterday is outside this focus's range; FD3) |
| FD-Y5 | Mark a future day (clock trick) | Refused |
| FD-Y6 | Time zone: tap in Baku at 11:30, fly to Tokyo (UTC+9), open at 11:30 local next day | Check-in days follow the phone's local time at the moment of the tap; no day counted twice or lost; record what happens for Hirao if the rule differs |
| FD-U1 | T: tap, then "Undo" on the same check-in day | Day removed; count back by 1 |
| FD-U2 | T: tap on 8 Dec, try undo on 9 Dec after 04:00 | Refused (undo only the same check-in day) |
| FD-U3 | T: tap yesterday at 10:00, undo at 11:00 | Allowed (same check-in day as the tap); 8 Dec removed |
| FD-U4 | O: done, Undo, done again on the same day | Ends at 1 of 1 (weekly review test 35) |
| FD-U5 | A: steps counted 8 Dec, then a tap and undo on 8 Dec | Day **stays** counted (FD2 expectation; counted days stay counted) |

### 4.4 Counted days stay counted

| # | Case | Expected |
|---|---|---|
| FD-K1 | A: 8 Dec counted from 7,200 steps; a later import corrects 8 Dec to 6,800 | Still counted |
| FD-K2 | A: 8 Dec counted; Health data for 8 Dec deleted or permission revoked | Still counted |
| FD-K3 | Mid-week change of focus (K2): old focus had 3 days | Old focus row keeps its 3 dates; new focus starts at 0 with its own library target, from today |
| FD-K4 | Change the focus back to the first action later the same week | Follows Hirao's design for a new row vs the old one; the old dates are never lost or double-counted (record the behaviour) |
| FD-K5 | Library update changes the action's step number from 7,000 to 8,000 mid-week | Already counted days stay; new days use the new number (or the number frozen at pick time; Hirao states which) |
| FD-K6 | App update with the migration (4.8) while a focus is running | Same count before and after |

### 4.5 Never changes the score

| # | Case | Expected |
|---|---|---|
| FD-S1 | Same day, same inputs, focus with 0 days vs 5 days | `calculateScore` result identical (score, every pillar, every component). Property over random inputs and random date sets |
| FD-S2 | Reached ("5 of 5 days") | No "What went well" line, no score change, no praise word, no confetti, no colour change (8.1) |
| FD-S3 | Two phones: A taps 8 Dec, B taps 9 Dec, both sync | Both dates on both phones; count 2. With FD4 open: A undoes 8 Dec after B synced → result recorded for the decision |
| FD-S4 | Buddy sharing | Nothing beyond what `buddy_shared_status` already holds (K6) |
| FD-S5 | Score consent off | Focus is not shown (pillar detail 13), so nothing is counted on screen; stored dates, if any, never feed a score |

### 4.6 Screens (round 26, when focus detail is wired)

Weekly review tests 33-38 and pillar detail 14a; plus: Home "3 of 5 days" equals the number of stored dates in range; first day "0 of 5 days · starts today"; reached line; 200% text in AZ; screen reader reads "3 of 5 days" in words; no red or amber; "Done today" button 48 pt minimum and has a label for VoiceOver/TalkBack.

### 4.7 Properties (fast-check, in the package)

1. Count = number of distinct check-in days in range; 0 ≤ count ≤ min(7, days in range).
2. Adding the same event twice gives the same result (idempotent).
3. Order of events doesn't matter (taps and imports in any order give the same set), except undo, which applies only to its own tap.
4. A date outside the focus range is never stored.
5. The score never depends on the dates (FD-S1).
6. Union of two phones' sets = the set you'd get from all events on one phone (until FD4 decides undo).

### 4.8 Storage and migration (H9)

| # | Case | Expected |
|---|---|---|
| FD-M1 | Existing rows with `progress_days = 0` (all rows today, gap check) | Migrate to empty dates; derived count 0 |
| FD-M2 | A row with `progress_days > 0` (only possible in test data) | Documented behaviour; never invents dates |
| FD-M3 | Server: RLS, another user can't read or write `done_days` | pgTAP |
| FD-M4 | Sync: union on pull; a tombstoned focus row keeps no dates (tombstone rules, architecture 5.3.5) | As stated |
| FD-M5 | Delete my account / sign-out wipe | Dates gone with the rows |
| FD-M6 | Export | Contains the dates if FD5 says so; ISO dates `YYYY-MM-DD`, no times |
