# Simulator run, 24 Dec 2026: small iPhone, large text and forced failures (Malik)

The cases are from the [manual test case catalogue](manual-test-cases.md). Check numbers such as 1.4 are from the plan for this run; a check covers only part of a case.

**Later the same day:** [runs 2 and 3](manual-run-2026-12-24-runs-2-and-3.md) checked the fixes for F1, F2 and O1, and [run 4](manual-run-2026-12-24-run-4.md) the last open points.

**Result: 2 Fails, both suggested as P2, and 5 points for a decision, all decided the same day.** No data was lost, and no health information leaked in what was tested. No manual test case passed completely: every case that was touched has steps that weren't run.

## Run header

| | |
|---|---|
| Date | 24 Dec 2026 (JST) |
| Tester | Malik (QA), with Maestro 2.6.0 |
| Version | **5553096f: `main` at bd0ebf7a plus RF-138, which is not merged.** Part 2 and Fail F1 are about RF-138 and don't exist on `main` yet |
| Build | iOS development build, no server, fake AI. `{AI_VENDOR_NAME}` on screen is expected |
| Device | iPhone SE (3rd generation) simulator, 375 x 667 points, iOS 26.4, new for this run and deleted afterwards |
| Text size | 100%, 135% (the iPhone step nearest to 130%) and 200% (`accessibility-large`; the app stops at 200%) |
| Languages | English, Azerbaijani (AZ), Japanese (JA), as listed per check |
| Pictures and videos | Scratchpad `simrun-24dec/` (not in the repo); names below are from there |

**"Forced"** means caused with a temporary switch in the tester's own copy ([how to use them](forced-states.md)). **"Simulated"** means the app's own test stand-in, or a form that sends nothing. A forced or simulated pass says nothing about a real server, a real account or a real Face ID.

## Fails

### F1. The share sheet can stay open when the account changes, or data is deleted, just as it opens (RF-138, not merged). Suggested: P2

**Register:** belongs to the RF-138 row.

- **Steps:** Me → "Export my data". Within about 0.4 s of the sheet being asked for, another account arrives, or a deletion runs (both forced).
- **Expected:** the sheet closes by itself.
- **Actual:** it opens over "This phone has information from another account", or over the welcome screen, and stays (watched for at least 6 seconds). It covers the lower buttons. One tap beside it closes it.
- **How often:** account change: 5 of 5 times when closing was asked for up to 0.41 s after the sheet. Deletion: 1 of 1 (100 ms). From 0.47 s on it closed every time. A slower phone may have a longer window.
- **Data:** the file was already removed, and "Save to Files" in the leftover sheet did nothing. "Copy" wasn't tried.
- **Likely cause, from reading the code, not proven:** `closeWhatIsLeft` in the new Swift module treats "no sheet on screen yet" as "finished".
- **Pictures:** `2.5-take-0`, `2.7-wipe-100`; video `2.5-0`

### F2. The tab labels are cut off at the bottom on a small iPhone. Suggested: P2

**Register:** RF-173.

- **Steps:** open Home on an iPhone SE, at normal text and at 200%.
- **Expected:** a tab label "is never cut" ([design README](../design/README.md)).
- **Actual:** at normal text the lower parts of "g" and "y" in "Progress" and "Family" are missing; at 200% a little more of every label. No space is left under the labels on a phone without a home bar.
- **Pictures:** `tabs`, `6.2-home`

## Points for a decision

O1 to O5 are decided (24 Dec). The rows are in the [register](../process/review-findings-2026-12-05.md).

| # | What was seen | For |
|---|---|---|
| O1 | **RF-169, AZ, 200%:** "Tick the box to continue." comes into view, as designed. But the agreement text is about 890 points high, more than the screen, so the empty square is far above it. Tapping the visible text ticks the box, and the person doesn't see the tick. Pictures `3.4-200-no-tick`, `3.5-200-ticked`. Suggested: P2. **Now RF-174, decided P1** | Halimat, Dr. Fatima |
| O2 | **Weekly review, 200%:** after a tap on plus, the second question is below the edge without a hint, and "Continue" skips it. AZ: social days. JA: the TV question. In JA social days, only its first line shows. Pictures `b2-social-plus`, `b2-social-continue`, `b-sitting-plus`, `b-sitting-continue`. Suggested: P2. **Now RF-175, P2** | Halimat |
| O3 | **While typing, the field can be out of view until you scroll:** "Something else" in setup at **normal** text, and "Say it" in AZ at 200%. In the check-in question at normal text, the lower half of the number is hidden. RF-141 and RF-167 allow scrolling, so their checks pass. Pictures `5.1-o100-typing`, `5.2-say-typing`, `4.2-typing-5`. Suggested: P2. **Now RF-176, P2** | Halimat |
| O4 | **Small question:** if the app is removed after an **unfinished** deletion (forced), a new install shows "Your account is deleted." once. It is true, but may surprise. After a finished deletion nothing old shows. **Decided: it stays as it is (Halimat, 24 Dec 2026)** | Halimat |
| O5 | **JA, 200%, "Bring in your steps and sleep":** the title breaks inside データ, and the button leaves a lone る on its second line. Found later in the pictures `6.3-ja`, `6.3-ja-end`. Same kind as the known Japanese line breaks. **Decided: accepted for now; it goes on Seima's 200% review list (Halimat, 24 Dec 2026)** | Seima, Halimat |

## Test cases covered

"Part" is not a pass. No case ran on a real phone, on Android, on 360 x 800 or with a screen reader.

| Case | Priority | Result | Steps that ran as written | Not run, or not as written |
|---|---|---|---|---|
| MT-PRIV-10 Deleting on this phone fails | P0 | **Part, no Fail** (forced) | 1, 3, 4, 5, 7 | 2: the links open nothing; the reminder tap and the app switcher weren't run. 6: the welcome screen came back without the line; old reminders weren't looked at. 8: the texts for sign-out and the other account were only forced on screen, not reached through those buttons. 9: Android |
| MT-PRIV-11 A failed delete at the next start | P0 | **Part, no Fail** (forced; unlock simulated) | 1, 4, 6, 7 | 2: Need help opens and closes back; its phone numbers weren't checked. 3: the welcome screen came in the same run, but after "Loading…" an empty grey screen showed for about 0.15 s. The run was judged against the older text, "No black or empty screen", so this wasn't as written. It fits the new text (Halimat, 24 Dec 2026), which allows a short empty moment. 5: after 1 minute away the lock came first, but behind it the app finished the deletion by itself, so the welcome screen followed and not the failed screen |
| MT-ME-21 The AI reading agreement | P0 | **Part, no Fail** (see O1) | 1, 2, 3 (10 of 10 combinations of language, country and size), 5, 6, 8 (forced), 9, 10 (from Snap or say) | 4: "Read more" opens at its top and goes back; that a tick is kept wasn't checked. 6: only at 100%. 7: AI reading stays off after ✕; not checked after a restart. 5, 8: at 100% and 200%, not 135%. 10: AZ at 200% only. 11: screen reader |
| MT-ME-18 Connect Apple Health after setup | P0 | **Part; step 1 not as written in JA** (O5) | 5, 7 for steps | 1: opens by itself, and ✕ has its own line; the JA title breaks inside a word. 2: "Not now" can be reached and the row is in Me; "not again after a restart" wasn't checked. 4: the prompt opens only after the tap, and the app stays open; leaving it counts as "no" and can be asked again. The page behind it wasn't looked at. 7: sleep had no data. 3, 6b, 9, 10: not run. 6, 8, 11: Android |
| MT-ME-16 Your country at 200% | P0 | **Part of step 9 only** | | 9: in the dialogs for health and AI reading, AZ and JA, every button can be reached. An AZ title still breaks inside a word (known). EN and steps 1 to 8: not run |
| MT-BE-01 Sign in | P0 | **Part of step 3 only** (form simulated) | | 3: AZ 200%, email and code fields and their buttons can be scrolled into view. No email was sent, and the wrong-code message wasn't checked. 1, 2: not run |
| MT-WR-10 A typed number isn't lost | P1 | **Part, no Fail** (EN, 100%) | 4, 8 | 1: 5 is kept, and the follow-up question shows; the second "Continue" wasn't noted, and VoiceOver not run. 2: Back and Close pass; Android not run. 3: passes; without an earlier answer only "Continue" was tried. 5: 5 with "Done", 4 with Close and 40 with "Done" pass; 40 with Close not run. 6: passes; Skip only without an earlier answer. 7: weight 71 with Skip isn't saved, 72 with "Continue" is saved once (export file); Back, Close and waist not run. 9: not run. AZ at 200%: not run |
| MT-WR-07 A skipped review | P1 | **Part of step 2 only** | | 2: AZ 200%, at the first opening and again after Done, the number is visible and "Close" and "Done" stay. The rest of the case wasn't run |
| MT-WR-08 Monthly weight | P1 | **Part of step 2 only** | | 2: 72 is saved (export file). The Body page doesn't show the number, so its use there isn't proven. The field at 200% wasn't looked at. 1, 3, 4: not run as a case |
| MT-ONB-12 "Something else" | P1 | **Step 1 only** (see O3) | 1 (EN 100%, AZ 200%, by scrolling) | 2, 3: not run |
| MT-HELP-10 Need help at start | P1 | **Part, no Fail** (unlock simulated) | 1, 3, 4 (slow start forced, AZ and JA 200%) | 1: showed Japan's numbers, the simulator's region. In a development build the launcher passes the link on. 2: seen only with app lock on. 5: not run |
| MT-BE-10 "Update the app" | P1 | **Part of step 5 only** (forced) | | 5: opened from "Say it", AZ and JA: ✕ stays and nothing is cut. EN and the other steps: not run |
| MT-FOC-05 A logged drink | P1 | **Not run** | | Needs several days of drinks answers |

## All checks

### Build and database

| Check | Result | What was seen |
|---|---|---|
| Build with the new Swift module (RF-138) | Pass | Compiled at the first try |
| RF-157, new install | Pass | Phone database version 19 |
| RF-157, version 18 to 19 | Pass (version 18 made by the tester) | Version 19; score 91 and the data are still there |

### RF-145: deleting on the phone fails (every failure forced)

| Check | Result | What was seen |
|---|---|---|
| 1.1 | Pass | "Your account is deleted", the text, "Try again", "Need help?". No ✕, no tabs |
| 1.2 | Pass | Links to Home, an area and the check-in open nothing. Need help opens by link and button, and closes back |
| 1.3 | Pass | "Try again" fails: same screen. It works: "Loading…", an empty grey screen for about 0.1 s, then the welcome screen with "Your account is deleted.", without a restart. No old data |
| 1.4 | Pass | Two real cold starts: only white, then the failed screen. No old data (video, picture by picture) |
| 1.5 | Pass | "Try again" after the cold starts: "Loading…", an empty grey screen for about 0.15 s, then the welcome screen with the line. No old data. See MT-PRIV-11 step 3 |
| 1.6 | Pass (unlock simulated) | App lock comes first, then the failed screen. After 1 minute away the app finished by itself behind the lock |
| 1.7 | Pass | Unreadable marker: "To-the-100 can't open right now", never "deleted". Later Home with all data |
| 1.8 | Pass | Need help stays open when a deletion fails behind it. A swipe doesn't close it. Then the failed screen |
| 1.9 | Pass | Three texts in EN, AZ and JA at 200%: readable, both buttons reachable |

### RF-138: the export share sheet (not on `main`; account changes and deletions forced)

| Check | Result | What was seen |
|---|---|---|
| 2.2 | Pass | "To-the-100" and a plain icon. No file name, no picture of the text. Apple's own "Save to Files" page does show the name and a tiny picture, too small to read |
| 2.3 | Pass | Cancel and at once export again: the second sheet opened each time |
| 2.4 | Pass | One valid file with the right name; the app's export folder is empty afterwards |
| 2.5 | **Fail** for a very early change (F1), otherwise Pass | The sheet closes, also with "Save to Files" on top; nothing is saved; Need help opens; a later export works |
| 2.6 | Pass | Need help stayed open at 4 of 4 moments |
| 2.7 | **Fail** for a very early deletion (F1), otherwise Pass | The sheet closes; welcome screen; export folder empty |
| 2.8 | Pass | "Loading…" and "can't open right now" lie over the sheet and take the taps. Need help opens above both |

### RF-169: the AI reading agreement

AZ with the tick box, AZ and JA without it, each at 100%, 135% and 200%; EN at 200%.

| Check | Result | What was seen |
|---|---|---|
| 3.1 to 3.3 | Pass (10 of 10) | Opens at the top; only ✕ stays; right order; nothing cut; both buttons whole and equally wide; "How AI reading works" opens at its top |
| 3.4 | Pass, 100% and 200% (O1) | The box starts empty; the message comes into view between the box and the button |
| 3.5 | Pass (failure forced), 100% and 200% | "Your choice wasn't saved. Try again." comes into view; the second tap works |
| 3.6 | Pass | Agree: "On". Turn off: "Off". At 100% also "no" without a tick, and ✕ |
| 3.7 | Pass | From Snap or say, AZ 200%: the same layout |

### RF-168: the typed number (EN, 100%, real number pad, button tapped straight away)

| Check | Result | What was seen |
|---|---|---|
| Weekly review | Pass | 5 and "Continue": 5. 4 and Back: 4. 3 and Close: 3. 40 is never saved on leaving; tapping elsewhere makes it 7 |
| Clear, Skip, "Same as last week" | Pass | No answer after "Clear" and Skip; last week's number (5) after "Same as last week". No change 3 seconds later ("Clear", "Same as last week") |
| Check-in question | Pass | 5 and "Done": 5. 4 and Close: 4. 40 and "Done": 4 stays |
| Two numbers on one page | Pass | TV 2 and sitting 6: both saved |
| Weight | Pass for Skip and "Continue" | See MT-WR-10 step 7 |

### RF-141, RF-142, RF-167: keyboard and slow reading

| Check | Result | What was seen |
|---|---|---|
| "Something else" in setup | Pass (O3) | AZ 200% and EN 100%: field and button can be scrolled into view |
| Email and code | Pass (form simulated) | AZ 200%: the same |
| "Say it", "Change item", "Add an item" | Pass (O3) | AZ 200%: "Change item" fits by itself; the other two after a short scroll |
| Blood pressure; typed days in the weekly review | Pass | 200%: blood pressure AZ and JA, typed days JA |
| Check-in question | Pass | AZ 200%, first opening and again after Done |
| "Still reading…" (RF-142) | Pass | AZ and JA, 100% and 200%: the whole text wraps inside the screen |

### Other checks

| Check | Result | What was seen |
|---|---|---|
| RF-154 on iPhone | Pass for what ran | See MT-ME-18. 4,321 test steps came to Home without a restart, and the row in Me went away |
| RF-135 | Pass for what ran | See MT-HELP-10 |
| RF-156, "Your score is paused" | Pass (pause forced) | Home, Food, "How your score works" and "Why your score moved", EN, AZ and JA at 200%: everything wraps |
| Health agreement at normal text | Pass | EN, AZ and JA: everything fits, nothing is hidden below |
| Dialogs at 200% (AI off, health off, delete account) | Pass | AZ and JA: every button can be reached. Title breaks inside a word in AZ, no arrow: known |
| A failed deletion finishes on return to the app | Pass (forced), only with app lock on | Seen in 1.6 |
| RF-143, reinstall | Seen | See O4 |

### Maestro flows

| Flow | Result |
|---|---|
| `snap-ai-consent.yaml` (EN, 100%) | **Pass** after the flow was corrected ([e2e.md, section 7](e2e.md#7-device-run-results)) |
| `snap-large-text.yaml` (AZ, 200%) | **Fail**. Later explained as a fault in the flow, and corrected (same section) |

## Not run

- **Screen readers:** everything with VoiceOver and TalkBack, including whether "Tick the box to continue." and the follow-up question are read out.
- **Android and 360 x 800:** everything. A pass on the iPhone SE isn't a pass for 360 x 800.
- **Real phones:** Face ID and Touch ID over the failed screen; AirDrop, Mail and Messages with the share sheet; a real server, two real accounts, a real sign-in code.
- **Left out here:** MT-FOC-05; "Update the app" from "Take a photo"; "Other size" for a drink; waist (the question didn't come up in 2 tries); weight and waist at 200%; weight with Back and Close; typed sitting hours at 200% (MT-WR-10 step 9); "Copy" in the leftover share sheet; a failed deletion finishing on return without app lock.
