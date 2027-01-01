# Focus detail: "Done today", yesterday, Undo, "Change focus"

| | |
|---|---|
| Status | **18 Dec 2026 (Halimat), RF-56:** 5.2 now says where screen-reader focus goes after "Done yesterday" and its Undo (as 5.1), and that focus goes to the progress line (E) when the control it should go to is not on the screen. No key or English changed. **14 Dec 2026 (Halimat), RF-59:** AZ number examples in 8 and 10.4 now say "7.000" (thousands with a dot, as `Intl` writes them; provisional glossary rule). No key or English changed. **1.2**, 12 Dec 2026 (Halimat; RF-74, RF-56(c)): **Undo follows team decision T-SP1**: a tap can be undone only on the check-in day it was made, and yesterday's Undo ends at 12:00 inside Hirao's rule (5.2, 5.4, cases 8, 8a, 8b, 13.1). The progress bar colour matches the build (slot D, RF-56(c)). The alcohol safety line has its slot (C2). Hirao's answers to section 13 are marked. **1.1**, 4 Dec 2026, round 26 (Halimat): section 10 settled with Kataoka (WR12). **1.0 for build (round 26)**, 4 Dec 2026, round 25 (Halimat). **English copy signed off by Dr. Fatima on 4 Dec 2026** (section 9; [rulings 5.2-5.4](../compliance/self-harm-sheet-rulings-2026-12-04.md)); Seima's AZ/JA follow that sign-off. The counting rule is Hirao's (`core-scoring/src/focusDays.ts`, [architecture 5.3.6](../architecture/architecture.md)) |
| Goal | Let someone mark this week's focus as done in one tap, see which days counted, fix a wrong tap, and change the focus, without ever feeling behind |
| Entry points | Home focus card (`home.focus`); area detail "See your focus" (`area.detail.nextStep.seeFocus`); deep link `tothe100://focus` |
| Related | [PRD F5](../product/prd.md), [story WR11](../product/stories/weekly-review.md#wr11-count-my-focus-days), [weekly review team decision K6](weekly-review.md#team-decisions), [weekly review 8 and 8.1](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker) (focus picker, one-off ideas), [Home 5](home-and-pillars.md#5-this-weeks-focus-card-slot-e), [area detail 5.3 and 13](pillar-detail.md#13-make-it-my-focus), [daily check-in 4.3](daily-check-in.md) (04:00 day start, 12:00 morning window), [architecture 5 H8](../architecture/architecture.md) (latest live focus row) |
| Data | `focus` rows (`week_start`, `pillar`, `action`, counted days from Hirao's H9 work); the focus library (`apps/mobile/src/consts/weeklyReview.ts` until `core-content`); daily step totals from Health |
| Sign-off needed | Dr. Fatima: done 4 Dec (section 9); the alcohol safety line's condition and wording still go to the advisor (D4). Seima (AZ/JA), Malik (sections 11-12, new cases 8, 8a, 8b). Hirao: answered (section 13). Kataoka: settled (section 14) |

## 1. Rules this screen never breaks

1. **Never behind.** No "missed", no streak, no red, no count of days left, no "only 2 days to go". "0 of 5 days" is plain and neutral. Days not done are never listed.
2. **One tap, once a day.** A check-in day (04:00-03:59 local) counts once, whatever the source (tap, steps, a second phone). Tapping twice can't count twice: after the tap the button is gone.
3. **Counted days stay counted.** Step data that changes or disappears later never removes a day. Only Undo removes a day, and only a day counted by a tap, inside its Undo window. **You can undo a tap only on the check-in day you made it** (T-SP1, story WR11): no next-morning Undo for last night's tap.
4. **Focus never changes the score.** No recalculation, no points, no level, nothing about the score on this screen.
5. **One primary button at most.** "Done today" is the only primary. "Done yesterday" and "Change focus" are secondary. When today is counted there is no primary.
6. **No past days beyond yesterday, and yesterday only until 12:00** (K6). No reminders about days not done, no notification from this screen.
7. **Private.** Nothing here is shared beyond what `buddy_shared_status` already holds. A Smoke-free focus never appears in a notification, a buddy view or an analytics event name.

## 2. Words used in this spec

| Term | Meaning |
|---|---|
| Check-in day | 04:00 to 03:59 local (`checkIn.dayStartsAt`), from `checkInDayFor(now)`. "Today" and "yesterday" always mean check-in days |
| Morning window | 04:00 to 11:59 (`checkIn.morningUntil`, default 12:00). The only time "yesterday" can be marked or undone |
| Focus | The latest live `focus` row with `week_start` on or before today, unless a saved review ended it (weekly review 8) (architecture H8). The exception is review day after "Save my week": see state S7 |
| Focus range | From the row's `week_start` (its start day) to the earliest of: the day before the next live row's `week_start`, the first review day from two days after it starts and day 10 (RF-294). A changed focus ends with its week. After one skipped review the focus starts again the next day, as a new week to the next review day ([weekly review 12](weekly-review.md), RF-295). After that no screen shows it |
| Target | The idea's `targetDays` from the library (1 to 7). One-off idea = target 1 and check `tap`, from the list in section 10.2 (weekly review 8.1) |
| Check type | The idea's `check` (Hirao's `FocusCheck`, section 10.1). `tap`: counts only by "Done today". `automatic`: also counts by itself when the day's steps reach `measure.atLeast` (K6; in v1 only the steps idea, section 10) |
| Counted day | A check-in day in the focus range stored as counted, with its source: `tap` or `steps` (Q-H1) |

## 3. Route and navigation

| Route (expo-router, suggested file) | Deep link | Opens |
|---|---|---|
| `/focus` (`app/focus.tsx`) | `tothe100://focus` | Focus detail for the current focus (section 2). No focus: state S8. Health information off: closes to Home (state S9) |
| `/focus-picker?mode=change` (existing `app/focus-picker.tsx`) | — | The focus picker in change mode (section 7) |

- Pushed screen without the tab bar, with Back. Hardware Back = Back. Opened with nothing under it: Back goes to Home.
- `hrefForAreaLink` (`apps/mobile/src/areaRoutes.ts`): `focusDetail` stops opening the not-built stub and pushes `/focus`. Home's card and area detail's "See your focus" both use it.
- Onboarding not finished: onboarding first. App lock: unlock first.

## 4. Layout

One scrolling column, no sticky footer (the buttons sit next to the count they change, so the change is seen where the eye already is).

| Slot | Content (English) | Key | Test ID |
|---|---|---|---|
| A. Top bar | Back | `common.back` | `focus.detail.back` |
| B. Area line (secondary, 15 pt+) | "This week's focus · Activity" | `home.focus.title` (exists) | `focus.detail.area` |
| C. Action (heading, 22 pt, wraps, never truncated) | "Walk 20 minutes after lunch" | `focusIdea.<pillar>.<id>` (exists) | `focus.detail.action` |
| C2. Alcohol safety line (secondary, plain text; only for `alcohol.oneMoreFreeDay`, whenever that idea would not be offered to this person now, missing drinks answers included, and logged alcohol counted: 10.2 row 9; RF-146, RF-147). With another phone on the account it also shows until a sync has finished since the app was opened, and then stays until the page is opened again (RF-267) | "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." Under C, once. Never red, never an alert, no icon (Dr. Fatima, signed 12 Dec, rulings 5.5) | `focusDetail.alcoholCaution` (exists) | `focus.detail.alcoholCaution` |
| D. Progress bar | 8 pt bar, the same as Home's focus card: accent fill (`themeColors.accent`) on the light track (`ringTrack`). One colour in every state, never by value, no change when reached. Fill = `min(done, target) / target`. Hidden in S7. Contrast fill on track: 4.3:1 light, 5.4:1 dark (3:1 needed) | — | `focus.detail.bar` |
| E. Progress line (body) | "3 of 5 days" · "0 of 5 days · starts today" · "5 of 5 days · done for this week" · "Starts tomorrow" | `home.focus.days`, `.startsToday`, `.reached`, `.startsTomorrow` (exist, ICU plurals on `target`) | `focus.detail.progress` |
| F. Today block | One of: primary **"Done today"**; or the line "Counted for today" with a tick icon and the text link "Undo"; or "Counted for today from your steps" with a tick icon (no Undo). Rules in 5 | 9 | `focus.detail.doneToday`, `focus.detail.state.countedToday`, `focus.detail.undoToday`, `focus.detail.state.countedTodaySteps` |
| G. Yesterday block (morning window only) | One of: secondary **"Done yesterday"**; or "Counted for yesterday" with a tick icon and "Undo"; or nothing. Rules in 5 | 9 | `focus.detail.doneYesterday`, `focus.detail.state.countedYesterday`, `focus.detail.undoYesterday` |
| H. Save error (only after a failed save) | "Couldn't save that. Try again." above F, announced | `focusDetail.saveError` | `focus.detail.state.saveError` |
| I. How it counts (secondary) | Tap habit: "On each day you do it, tap Done today." · Automatic: "Counts by itself on days with {steps} steps or more. You can also tap Done today." · One-off: "When you've done it, tap Done today." | `focusDetail.howTap`, `.howSteps`, `.howOnce` | `focus.detail.howItCounts` |
| J. Until (secondary) | "Until Sunday 6 December" (last day of the focus range) | `focusDetail.until` | `focus.detail.until` |
| K. Days counted (secondary; only when at least 1 day is counted) | "Days counted: Monday, Tuesday, Thursday" (oldest first, full weekday names from `Intl`, `weekday: 'long'`) | `focusDetail.daysCounted`, `focusDetail.daySeparator` | `focus.detail.daysCounted` |
| L. Change focus (secondary button, full width, at the end of the column) | "Change focus" | `home.focus.change` (inventory 237, exists) | `focus.detail.changeFocus` |

- **Why the days line and not a 7-day strip:** a strip of 7 cells breaks at 200% text and in Azerbaijani, needs colour or icons per cell and invites reading the empty cells as "missed". A sentence of counted days wraps cleanly, reads well aloud, and never names a day not done.
- **No "Why this matters", no score, no area level.** The area is one tap away on Home.
- Buttons: full width, 56 pt tall, 8 pt apart; the Undo links are 48 pt tall touch targets even though the text is small.
- Ticks in F and G are decorative (the words carry the meaning); no colour change for counted states beyond the neutral tick.
- **Bar colour (RF-56(c), 12 Dec 2026).** The spec used to say "neutral fill"; the build uses the accent blue on Home and here. Accent is fine: it is the app's one calm colour, not a judging one (no red, amber or green), it never changes with progress, and it passes 3:1 on the track. The words in E always carry the value. If the accent changes with the brand (design/brand/hale), the fill must pass 3:1 on `ringTrack` again.

## 5. Today, yesterday and Undo: what F and G show

The screen asks Hirao's rule for the state (Q-H3); it never re-implements the time windows. The tables are the behaviour that rule must give.

### 5.1 Slot F (today)

| Today in the focus range is | F shows |
|---|---|
| Not counted | Primary "Done today" |
| Counted by tap | "Counted for today" + "Undo" (until today's check-in day ends at 04:00; after that the tap can't be undone, 5.2) |
| Counted by steps (whether or not a tap came first) | "Counted for today from your steps". No Undo |
| One-off already counted on an earlier day of this range | Nothing (weekly review 8.1: a second day would count nothing). E shows the reached line |
| S7 (Starts tomorrow) | Nothing |

- Habits **after the target is reached** still show "Done today": K6 says days after that still count. E keeps "5 of 5 days · done for this week" and K lists the new day.
- **Tap "Done today":** stores today as counted (source `tap`) at once, on the phone; F changes to "Counted for today" + "Undo", E and K update. No toast (the change is in place). Screen reader announces "Counted. 4 of 5 days." (`focusDetail.announceCounted`) and focus moves to "Counted for today".
- **Tap "Undo" (today):** removes today's tap at once. F returns to "Done today", E and K update. Announced "Not counted. 3 of 5 days." (`focusDetail.announceUndone`); focus moves to "Done today". No confirm dialog: the next tap puts it back.
- **Steps reach the number after a tap:** the next time the screen appears, F shows the steps line and Undo is gone (the day is now counted twice over, so Undo would change nothing).

### 5.2 Slot G (yesterday)

G exists only in the morning window **and** only when yesterday is inside this focus's range (on or after its start day). A focus that started today never shows G, so a focus chosen today can't mark yesterday (area detail 13, K2).

| Yesterday is | G shows |
|---|---|
| Not counted | Secondary "Done yesterday" |
| Counted by a tap made this morning ("Done yesterday", today's check-in day) | "Counted for yesterday" + "Undo" (until 11:59) |
| Counted by a tap made yesterday (for example "Done today" at 22:00) | Nothing (K lists it). **No next-morning Undo** (T-SP1) |
| Counted by steps | Nothing (K lists it) |
| One-off counted today, or on an earlier day | Nothing |

- **The Undo rule (team decision T-SP1, 10 Dec 2026; RF-74).** A tap can be undone only on the check-in day it was made, and a day before today only in the morning window. Both limits live in Hirao's rule (`undoableFocusDays` in `core-scoring`), not in the screen: from 12:00 the rule returns nothing for yesterday, so the Undo can't come back on any screen or phone. "You can undo a tap on the day you made it." Undo is for a slip of the thumb; a wrong tap found the next morning costs one extra day in a count that never touches the score.
- **Tap "Done yesterday":** stores yesterday (source `tap`, made today); G changes to "Counted for yesterday" + "Undo". Announced "Counted. 4 of 5 days."
- **Focus after a yesterday tap (as 5.1):** after "Done yesterday", focus moves to "Counted for yesterday". **Tap "Undo" (yesterday):** removes yesterday's tap at once; G returns to "Done yesterday", E and K update; announced "Not counted. 3 of 5 days." (`focusDetail.announceUndone`); focus moves to "Done yesterday". If the control focus should go to is not on the screen, focus goes to the progress line (E).
- **One-off, yesterday tapped:** E shows "1 of 1 day · done for this week" and **F shows nothing**, since a second day would count nothing. Undo on yesterday brings back "Done today" and "Done yesterday".
- **Both today and yesterday** can be counted in one morning (habits). Each has its own Undo.
- At 12:00 G disappears with its Undo (next time the screen appears or the app returns to the foreground; see 5.3). A screen last refreshed at 11:58 keeps its G, and an Undo tapped there at 12:01 still applies, because the rule gets the last-refresh clock (5.3).

### 5.3 Crossing 04:00 or 12:00 while the screen is open

- Same rule as the check-in (daily check-in 4.3): **nothing changes under the user's eyes, and a tap acts on the day its button showed** when the screen last refreshed. The one exception is the start of a new check-in day (next point). "Done yesterday" or a yesterday Undo tapped at 12:01 on a screen opened before 12:00 still applies to yesterday.
- The screen works its state out again **when it appears, when the app returns to the foreground** (`AppState` active) **and when a new check-in day starts at 04:00** (RF-292, 1 Jan 2027, Hirao): the focus itself can change then, so its days and buttons change with it, here, on Home and on the area page. At 12:00 it doesn't change by itself. Nothing is announced at 04:00, no toast shows, and screen reader focus is not moved (Halimat).
- Hirao's rule takes the time the screen last refreshed as `now` for these taps (Q-H3).

### 5.4 What Undo never does

- Never removes a day counted by steps.
- Never reaches a day before yesterday, or yesterday from 12:00, or today from 04:00 the next morning.
- Never takes back a tap made on an earlier check-in day (last night's "Done today" is not undoable this morning).
- Never asks "Are you sure?" and never shows a toast.

## 6. States

All states use the layout in 4; only the slots named change.

| # | State | When | B-E | F / G | I | K | L |
|---|---|---|---|---|---|---|---|
| S1 | **Not done today** | Today not counted | As 4; E "3 of 5 days" | "Done today"; G per 5.2 | By check type | If any | Yes |
| S2 | **First day** | Today is the start day, nothing counted | E "0 of 5 days · starts today", empty bar | "Done today"; no G | Yes | Hidden | Yes |
| S3 | **Done by hand** | Today counted by tap | E updated | "Counted for today" + Undo | Yes | Includes today | Yes |
| S4 | **Done automatically** | Today counted by steps | E updated | "Counted for today from your steps", no Undo | `howSteps` | Includes today | Yes |
| S5 | **Yesterday open** | 04:00-11:59, yesterday in range and not counted | — | G "Done yesterday" | — | — | — |
| S6 | **Yesterday closed** | From 12:00, or yesterday before the start day | — | No G | — | — | — |
| S7 | **Starts tomorrow** | Review day after "Save my week" (next week's row exists with `week_start` = tomorrow), or a "Make it my focus" for tomorrow (area detail 13) | The **new** focus; E "Starts tomorrow"; no bar | Nothing | By the new idea's type | Hidden | "Change focus" changes next week's row (7) |
| S8 | **No focus chosen** | No live focus row on or before today (deep link, or the row was deleted on another phone while open) | B "This week's focus" (`home.focus.titleNone`); C replaced by "Pick one small step for this week." (`home.focus.pick`); no D, E | Primary "Choose a focus" (`home.focus.choose`) → focus picker (standalone), which returns here | Hidden | Hidden | Hidden |
| S9 | **Health information off** | Health-data consent off (decision 51), at open or while open | — | — | — | — | — |
| S10 | **Reached** | done ≥ target | Full bar; E "5 of 5 days · done for this week". No praise word, no confetti, no colour change | Habits: as S1/S3/S4. One-off: nothing (5.1) | Yes | Yes | Yes |
| S11 | **Loading** | Reading the focus | Skeleton of B-E; no spinner past 1 second without "Loading…" (`common.loading`) | — | — | — | — |
| S12 | **Load error** | Local read failed | "Couldn't load your focus. Try again." (`focusDetail.loadError`) with secondary "Try again" (`common.tryAgain`) | — | — | — | — |
| S13 | **Save error** | A Done or Undo write failed | Slot H line, announced, focus on it; the button or link stays as it was, so a second tap retries | — | — | — | — |

**S7, review day after "Save my week" (design call; Kataoka may override, K-c).** Home already shows the new focus with "Starts tomorrow", so focus detail shows the same thing: the new focus, no Done buttons. Today still belongs to the old focus's range; it can still count automatically from steps for the old focus (Q-H5), but there is no hand mark for it after the week is saved. The weekly review has already shown that week's result; a mark after it would change a number the user has just seen as final. Before "Save my week", review day is a normal day (S1-S6). The same lock holds when next week's focus is saved but not shown, because it is a walking idea and the wheelchair answer changed (10.3): this week's focus stays on the screen with its counted days, without Done or Undo, and "Change focus" changes next week's. And the same when the review was saved without a next focus (Kataoka, 1 Jan 2027): this week's focus stays with its counted days, without "Done today", "Done yesterday" or "Undo", and "Change focus" picks next week's. Steps still count automatically that day.

**S9, health information off.** Home hides the focus card and area detail has no next step with consent off, so focus detail is not reachable. If it is open when consent goes off (Me → Privacy and data, decision 51), or opened by deep link, it closes to Home at once with no message (same pattern as the focus picker's `onClose` on `noConsent`). Nothing is counted while off (no Health reads, no taps possible). Counted days are kept, unused. When consent is turned back on, the focus card returns with its counted days (and see Q-H6 for step days imported later).

**Steps not available** (Health permission denied, Health Connect missing, no watch, no data for days): no special state. I and the "Done today" button already say how to count it by hand. On iOS denied and "no data" look the same, so the copy never says "denied" (scoring spec 10). No warning when steps stop (Home 5).

**Offline:** everything works (all local); syncs later. No offline note on this screen.

**Two phones:** a day counted on either phone counts once (Q-H2 for Undo).

## 7. "Change focus"

"Change focus" opens the existing focus picker (weekly review 8) in **change mode**, `/focus-picker?mode=change`.

| Part | Change mode | Key |
|---|---|---|
| Title | "Change this week's focus" · S7: "Change next week's focus" · review saved without a next focus: "Next week's focus" | `weeklyReview.focus.changeTitle`, `.changeTitleNext` **new**; `weeklyReview.focus.title` |
| Helper under the title (secondary) | "Your new focus starts today. Days already counted stay counted." · S7: "Your new focus starts tomorrow." | `weeklyReview.focus.changeHelper`, `.changeHelperTomorrow` **new** |
| Ideas | Same suggestion and filters as the picker (weekly review 8), minus the current action | — |
| "Keep this week's focus" | **Not shown** (Back keeps it) | — |
| "Choose another area" | As in the picker | `weeklyReview.focus.otherArea` |
| Primary | "Save" | `weeklyReview.focus.saveFocus` (exists) |

- **Save with an idea ticked:** saves through the same function as the picker and area detail 13 (one place for counting and `dismissed_pillars`): a new row with `week_start` = today (S7: replaces next week's row, `week_start` = tomorrow). Returns to **focus detail** (not Home), which shows the new focus in S2 ("0 of N days · starts today", the new idea's own target, area detail K2) or S7. Toast "This week's focus: {action}" (`pillar.detail.focusSavedToast`, exists) or in S7 "Next week's focus: {action}" (`focusDetail.nextSavedToast` **new**), announced, at least 4 seconds.
- **Save with nothing ticked, or Back:** closes to focus detail, nothing changes, no toast, no message.
- **No confirm sheet.** The helper line says what the sheet in area detail 13 says, so the change is one tap shorter. (Area detail keeps its sheet: there the tap on "Make it my focus" is the first and only tap.)
- **Old focus's days** stay counted in its own row's history (area detail K2); they are not shown on the new focus.
- **Changing to the same day twice:** two changes on one day replace that day's row (same `week_start`); the first change's taps from today go with it. Rare; no message.
- **Standalone picker title (fix for Sulaman, not new copy):** opened from Home's "Choose a focus", the picker today shows "Next week's focus" (`weeklyReview.focus.title`) although that focus starts today. Use "This week's focus" (`home.focus.titleNone`) in that mode. With this week already saved and next week's focus not shown (S7 above), the picked focus is for next week and replaces that row, so the title is then "Next week's focus". The same when the review was saved today without a next focus; "Change focus" then has this title too, with the S7 helper and toast.

## 8. Large text, languages, accessibility

**Large text (150% and up):** one column as at default; nothing truncates; C wraps to as many lines as needed. Order is fixed so the **"Done today" button is fully visible on the first screen at 200% on 360 x 800 in Azerbaijani**; if it isn't on a device, I, J and K are what move below (they already sit below F and G).

**Screen reader order:** Back · B and C as one heading ("This week's focus, Activity. Walk 20 minutes after lunch.", `focusDetail.headerA11y`) · C2 when shown · E (the bar is hidden; E carries its value) · F · G · H · I · J · K · L.
- "Done today. Button." · "Counted for today." · "Undo today. Button." (`focusDetail.undoTodayA11y`) · "Undo yesterday. Button." (`focusDetail.undoYesterdayA11y`).
- Announcements after a tap (5.1, 5.2) use `AccessibilityInfo.announceForAccessibility` and are the only spoken feedback (no toast).
- Reduced motion: no animation of the bar filling.

**Azerbaijani** (allow 40% more): "Done today" / "Done yesterday" must stay short verbs on a full-width button (2 lines allowed, never truncated). The day list uses full weekday names ("Bazar ertəsi", "Çərşənbə axşamı"), which wrap; `daySeparator` is a key so AZ and JA choose their own. "{steps}" uses the locale's number format as `Intl` writes it (AZ "7.000", EN "7,000"; [glossary number format note, RF-59](../process/glossary.md#number-format-note-rf-59-halimat-14-dec-2026-provisional), provisional until the AZ reviewer confirms).

**Japanese:** no line break inside a weekday name; the separator is likely 「、」 (`daySeparator`, Seima). "Until {date}" puts the date first in JA (「{date}まで」), so the whole sentence is in the key. Check "Counted for today" doesn't become 「今日の分をカウント」 style katakana (Seima's call; G41 「今週の目標」 for focus).

**Colour:** no red or amber anywhere; ticks are neutral; every state has words.

## 9. English copy (signed off by Dr. Fatima, 4 Dec 2026)

All strings are in `en.ts` (signed 4 Dec, [rulings 5.2-5.4](../compliance/self-harm-sheet-rulings-2026-12-04.md)). None makes a health claim. The alcohol safety line is her draft: its condition and wording go to the advisor (D4) before release.

| Key | English | Notes |
|---|---|---|
| `focusDetail.doneToday` | Done today | Primary button (K6 wording) |
| `focusDetail.doneYesterday` | Done yesterday | Secondary button, morning window only |
| `focusDetail.countedToday` | Counted for today | Line after a tap |
| `focusDetail.countedTodaySteps` | Counted for today from your steps | Automatic; no Undo |
| `focusDetail.countedYesterday` | Counted for yesterday | Line after "Done yesterday" |
| `focusDetail.undo` | Undo | Text link |
| `focusDetail.undoTodayA11y` | Undo today | Screen reader label |
| `focusDetail.undoYesterdayA11y` | Undo yesterday | Screen reader label |
| `focusDetail.announceCounted` | Counted. {progress} | `{progress}` = the rendered E line |
| `focusDetail.announceUndone` | Not counted. {progress} | |
| `focusDetail.howTap` | On each day you do it, tap Done today. | Tap habits |
| `focusDetail.howSteps` | Counts by itself on days with {steps} steps or more. You can also tap Done today. | Automatic; `{steps}` a formatted number |
| `focusDetail.howOnce` | When you've done it, tap Done today. | One-off ideas (target 1) |
| `focusDetail.until` | Until {date} | `{date}` weekday, day, long month ("Sunday 6 December") |
| `focusDetail.daysCounted` | Days counted: {days} | Shown only with 1 or more days |
| `focusDetail.daySeparator` | ", " | Joins weekday names |
| `focusDetail.headerA11y` | This week's focus, {area}. {action}. | |
| `focusDetail.saveError` | Couldn't save that. Try again. | |
| `focusDetail.loadError` | Couldn't load your focus. Try again. | |
| `focusDetail.nextSavedToast` | Next week's focus: {action} | S7 change |
| `focusDetail.alcoholCaution` | If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day. | **Signed with changes by Dr. Fatima, 12 Dec 2026** ([rulings 5.5](../compliance/self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026)). Was "If you drink every day, talk to a doctor or pharmacist before cutting out alcohol completely." Slot C2: plain secondary text under the action line, and in Alcohol area detail (pillar detail 3), only for the daily-drinking group (5.4). Physician still confirms (advisor-brief D4); any change comes back to Dr. Fatima |
| `home.focus.change` | Change focus | Inventory 237 (G41); exists |
| `weeklyReview.focus.changeTitle` | Change this week's focus | Picker, change mode |
| `weeklyReview.focus.changeTitleNext` | Change next week's focus | Picker, change mode in S7 |
| `weeklyReview.focus.changeHelper` | Your new focus starts today. Days already counted stay counted. | Same message as `pillar.changeFocus.body` without the action name |
| `weeklyReview.focus.changeHelperTomorrow` | Your new focus starts tomorrow. | Also on the area page's sheet ([pillar detail 13](pillar-detail.md)) |
| `focusIdea.activity.steps` | 7,000 steps or more in a day | Section 10.2 row 2 (WR12). Automatic, target 5. Signed (rulings 5.3). Plain string, number written per language (10.4) |
| `focusIdea.alcohol.oneMoreFreeDay` | An alcohol-free day | Changed from "One more alcohol-free day this week" (10.2 row 9), target 2. Signed (rulings 5.4), with a guard (changed 23 Dec 2026, RF-146): offered only as 10.2 row 9 says; if already chosen and it would not be offered now, C2 shows |

Reused, unchanged (exist): `home.focus.title`, `.titleNone`, `.days`, `.startsToday`, `.reached`, `.startsTomorrow`, `.pick`, `.choose`, `pillar.detail.focusSavedToast`, `weeklyReview.focus.otherArea`, `.saveFocus`, `common.back`, `common.loading`, `common.tryAgain`.

**Never used here:** "missed", "only", "left", "streak", "goal", "great job", "well done", any exclamation mark.

## 10. Focus library: check field and targets (settled 4 Dec 2026, round 26)

**Status:** agreed by Halimat and Kataoka (story [WR12](../product/stories/weekly-review.md)). **Checked by Dr. Fatima on 4 Dec 2026** ([rulings 5.3, 5.4](../compliance/self-harm-sheet-rulings-2026-12-04.md)): rows 2 and 9 signed; row 9 is offered only as its row says (RF-146), and the safety line shows on focus detail (C2) and Alcohol area detail. Sulaman applies the table to `apps/mobile/src/consts/weeklyReview.ts` in round 26 with focus detail; strings go into `en.ts` only after the sign-off.

### 10.1 The check field

Each library entry (`FocusIdea`) gets one field `check`, in Hirao's `FocusCheck` shape from `core-scoring` (`focusDays.ts`, #187), instead of the `checkType` / `minSteps` pair this spec first proposed:
- Tap ideas: `check: { type: 'tap' }`.
- The step idea: `check: { type: 'automatic', measure: { kind: 'steps', atLeast: 7000 } }`.
- Content test (fails the build): `targetDays: 1` only with `{ type: 'tap' }`, and only for the ids in the one-off list in 10.2; every `automatic` entry has a `measure`; `targetDays` is 1 to 7.
- Every idea, automatic ones too, also has "Done today" (K6; `FocusCheck` comment). An automatic idea counts by itself **and** by a tap.
- The `howSteps` line (slot I) formats `{steps}` from `measure.atLeast`, so the line and the rule can never disagree.

### 10.2 Targets, idea by idea

Only the rows marked changed or new differ from today's draft in code. Order inside an area is the order in the file (the picker and area detail take the first three that fit the person).

| # | Id | English | Target now | Target new | Check | What changes and why |
|---|---|---|---|---|---|---|
| 1 | `activity.walkAfterDinner` | A 10-minute walk after dinner | 5 | 5 | tap | Unchanged. Names a time of day; a day's step total can't show it |
| 2 | `activity.steps` **new** | 7,000 steps or more in a day | — | **5** | automatic, steps ≥ 7000 | **New.** The one automatic idea, so S4 and the steps line are real in v1. 7,000 sits under the full-points value (8,000 for 60+, scoring 6.1) on purpose: a step towards it. Second in Activity, so most people see it among the three. `onlyWithoutWheelchair: true` |
| 3 | `activity.walkAfterLunch` | Walk 20 minutes after lunch | 5 | 5 | tap | Unchanged |
| 4 | `activity.moveEveryHour` | Get up and move for a few minutes every hour | 5 | 5 | tap | Unchanged |
| 5 | food, fitness, sleep, body, mood ideas (15) | as in `en.ts` | 2-5 | same | tap | Unchanged |
| 6 | `familyFriends.callSomeone` | Call someone you care about | 2 | 2 | tap | Unchanged |
| 7 | `familyFriends.meetSomeone` | Meet a friend or relative in person | 1 | **2** | tap | **Habit.** Doing it twice adds something; as a one-off it would also vanish for 4 weeks after one use (8.1) |
| 8 | `familyFriends.trySomething` | Try a club, class or group | 1 | 1 | tap | **One-off** (trying is done once) |
| 9 | `alcohol.oneMoreFreeDay` | **An alcohol-free day** (was "One more alcohol-free day this week") | 1 | **2** | tap | **Habit, new wording.** The old text named one day, which can't take a count of days. "An alcohol-free day" reads right with "Done today" and "0 of 2 days". 2, not more, on purpose: a small step for someone who drinks most days. Id kept (internal, avoids churn). **Who is offered it (Dr. Fatima, 23 Dec 2026, RF-146), "Keep" included, only when all are true:** (1) "Yes" to the alcohol question in setup; (2) a drinks answer, 0 included, on all 7 days of the window: today and the 6 days before, or the 7 days before today while today is unanswered; (3) drinks on fewer than 6 of them; (4) not drinks on 6 or 7 of today and the 6 days before (the area page's note). A missing answer is never read as 0. **Logged alcohol (RF-147):** a day with any alcohol logged with Snap or say (above 0 g) is a known day with drinks, whatever its answer, for this rule and the note only. While the logs load, the pages that offer ideas wait; if they can't be read, only an answer above 0 counts and the idea isn't offered. Without a "Yes" in setup no Alcohol idea is offered at all |
| 10 | `alcohol.smallerGlass`, `.waterBetween` | as in `en.ts` | 3 | 3 | tap | Unchanged |
| 11 | `purpose.enjoyTime`, `.helpSomeone` | as in `en.ts` | 3, 2 | same | tap | Unchanged |
| 12 | `purpose.lookForward` | Plan one thing to look forward to | 1 | 1 | tap | **One-off** (one plan) |
| 13 | `healthNumbers.bloodPressure` | Check your blood pressure once this week | 1 | — | — | **Held until F7 is built** (not in the library file until then). Needs health-numbers entry; "get a reading" ideas wait for the usability round (8.1, K4) |
| 14 | `healthNumbers.bookCheck` | Book a check with your doctor or nurse | 1 | 1 | tap | **One-off.** Health numbers is not a measured area until F7, so K4 keeps it out of the picker until then anyway |
| 15 | `healthNumbers.writeDown` | Write down your latest test results | 1 | — | — | **Held until F7 is built**, as row 13 |
| 16 | `smokeFree.cravingPlan` | Plan what to do when a craving comes | 1 | 1 | tap | **One-off** (one plan). Offered only to vape-only and former users (Dr. Fatima, 18 Dec 2026; [weekly review 8.2](weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112)) |
| 17 | `smokeFree.smokeFreeHome` | Talk with the people you live with about smoking outside | 1 | 1 | tap | **One-off**, unchanged (Dr. Fatima F8). Offered only when the home answer is "someone" |
| 18 | `smokeFree.tellSomeone` | Tell someone you're staying smoke-free | 1 | — | — | **Dropped** (Dr. Fatima signed 18 Dec 2026, #405, RF-112): a social prompt about quitting (vape quit-plan ruling 4 and 7.2, decision 62), seen mostly by vapers and recent quitters. Deleted, not reworded; [weekly review 8.2](weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112) |

**One-offs in v1 (the list 8.1 and the content test use):** `smokeFree.smokeFreeHome`, ~~`smokeFree.tellSomeone`~~ (dropped 18 Dec 2026, row 18), `smokeFree.cravingPlan` (offered only to vape-only and former users, weekly review 8.2), `healthNumbers.bookCheck`, `familyFriends.trySomething`, `purpose.lookForward`. Weekly review 8.1 is changed to match.

### 10.3 Who is offered the step idea

`activity.steps` is offered (picker, "Keep", area detail next step) only when **all** of these are true:
- Only after "No" to the wheelchair question (`onlyWithoutWheelchair: true`, as the walk ideas; [weekly review 8](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker)).
- Health information is on (decision 51).
- **The phone has a step total from Health for at least one of the last 7 check-in days.** Kataoka's story says "never while health information is off"; this widens it a little on purpose: with health information on but step permission denied, Health Connect missing or no data, the idea could only count by tap, and "7,000 steps" with no step count to look at is guesswork. A new filter input for `ideasFor` (e.g. `hasRecentSteps`), Sulaman.

A focus already chosen keeps working if steps stop later: it counts by tap, no warning (section 6, "Steps not available").

### 10.4 Notes for Sulaman (round 26)

1. **The step idea's text is a plain string with the number in it** (`focusIdea.activity.steps`: EN "7,000 steps or more in a day"), not a `{steps}` placeholder. Every screen renders idea labels with `t(idea.labelKey)` and no values (Home, picker, area detail, review step 1). Seima writes the number in each language's format, the same way `Intl` writes it, so the title and the "how" line match (AZ "7.000", JA "7,000歩"; [glossary number format note, RF-59](../process/glossary.md#number-format-note-rf-59-halimat-14-dec-2026-provisional), provisional). A content test checks that the number in the EN string equals `measure.atLeast`.
2. **`smokeFreeHome` gate:** `ideasFor` in `apps/mobile/src/weeklyReview.ts` today doesn't filter `smokeFree.smokeFreeHome` by the home answer (only `areaDetail.ts` does). With the order above it is second in Smoke-free, so the picker would offer it to someone nobody smokes near. Filter it in `ideasFor` too.
3. **Rows 13 and 15** come out of `focusLibrary`; their `en.ts` / `az.ts` / `ja.ts` strings can stay (unused) until F7. No real user has them stored (no release yet); `focusIdeaById` returning `undefined` for an old dev row must not crash (Home shows "Pick one small step for this week.").
4. Weekly review tests that use `smokeFree.cravingPlan` keep working (id unchanged).

## 11. Test IDs

Format per [e2e 3](../qa/e2e.md#3-test-id-convention). Screen root `focus.detail`.

| Element | Test ID |
|---|---|
| Screen root | `focus.detail` |
| Back | `focus.detail.back` |
| Area line, action, bar, progress line | `focus.detail.area`, `focus.detail.action`, `focus.detail.bar`, `focus.detail.progress` |
| Alcohol safety line (C2) | `focus.detail.alcoholCaution` |
| "Done today" button | `focus.detail.doneToday` |
| "Counted for today" line | `focus.detail.state.countedToday` |
| "Counted for today from your steps" line | `focus.detail.state.countedTodaySteps` |
| Undo (today) | `focus.detail.undoToday` |
| "Done yesterday" button | `focus.detail.doneYesterday` |
| "Counted for yesterday" line | `focus.detail.state.countedYesterday` |
| Undo (yesterday) | `focus.detail.undoYesterday` |
| How it counts, until, days counted | `focus.detail.howItCounts`, `focus.detail.until`, `focus.detail.daysCounted` |
| Change focus | `focus.detail.changeFocus` |
| Save error line | `focus.detail.state.saveError` |
| Starts tomorrow (S7, on the E line) | `focus.detail.state.startsTomorrow` |
| No focus (S8) view and its button | `focus.detail.state.noFocus`, `focus.detail.choose` |
| Loading, load error, Try again | `focus.detail.state.loading`, `focus.detail.state.loadError`, `focus.detail.tryAgain` |
| Picker change mode helper | `weeklyReview.focus.changeHelper` (title keeps `weeklyReview.focus` root; ideas, area link and Save keep their IDs) |
| Toasts | `home.toast.focusSaved` (both texts) |

Existing IDs used to get here: `home.focus`, `area.detail.nextStep.seeFocus`.

## 12. Test cases (for Malik)

Time rules (04:00, 12:00) are unit and screen tests with a fixed clock (`services.now()`); Maestro covers taps and navigation from a seeded focus (dev seed link with a focus row, counted days and steps; Malik and Sulaman agree the seed fields).

**Navigation**
1. Home focus card → focus detail; nothing is marked by the tap on the card (weekly review test 35). Back → Home.
2. Area detail of the focus area → "See your focus" → focus detail; Back → area detail.
3. `tothe100://focus` with no focus → S8; "Choose a focus" → picker; Save an idea → back on focus detail in S2.
4. Health-data consent off in Me while focus detail is open → it closes to Home, no message; Home has no focus card. Deep link with consent off → Home.

**Done today and Undo (tap habit, target 5)**
5. 14:00, 2 days counted: "Done today" → "Counted for today" + Undo; E "3 of 5 days"; K lists today; announcement "Counted. 3 of 5 days." Home card shows "3 of 5 days".
6. Undo → "Done today" again, E "2 of 5 days", K without today; Home "2 of 5 days".
7. Tap "Done today", leave, reopen: still counted, no button (counts once). Second phone taps the same day: still 1 day after sync.
8. **No next-morning Undo (T-SP1).** Today counted by tap at 22:00; at 03:30 Undo still shows. At 04:01 (screen reopened): no Undo anywhere, G shows nothing for yesterday, K lists it, E unchanged. `undoableFocusDays` returns nothing at 04:01.
8a. **Yesterday's Undo ends at 12:00.** 10:00, "Done yesterday" → "Counted for yesterday" + Undo. Reopened at 11:59: Undo still shows and works. Reopened at 12:00: no G, no Undo; K lists yesterday. Rule check with a fixed clock: `undoableFocusDays` includes yesterday at 11:59 and returns nothing for it at 12:00 (Hirao's PR B tests).
8b. **Stale screen across 12:00 (5.3).** Screen opened at 11:58 with "Counted for yesterday" + Undo; Undo tapped at 12:01 without leaving → yesterday is removed ("Not counted. …" announced). Leave and reopen at 12:02 → no G.
9. Score unchanged after Done today and after Undo (score value and `ScoreResult` timestamp unchanged; no recalculation).

**Yesterday**
10. 11:00, yesterday in range and not counted: "Done yesterday" shows; tap → "Counted for yesterday" + Undo; E +1.
11. 13:00: no G at all (neither button nor Undo); weekly review test 33 passes.
12. 11:59 screen open, tap "Done yesterday" at 12:01 without leaving → counts yesterday (5.3). Leave and reopen at 12:02 → no G.
13. Focus started today (mid-week change at 09:00): no G. Review focus on its first day (review day + 1, 09:00): no G (yesterday is the review day, before the start).
14. Morning, habit: count both today and yesterday; each Undo removes only its own day.

**Automatic (steps idea, `minSteps` 7000)**
15. Steps today 7,200 → S4 "Counted for today from your steps", no Undo, no "Done today".
16. Steps 4,000, tap "Done today" → S3 with Undo; steps later 7,500, screen reopened → S4, no Undo.
17. Yesterday 8,000 steps → counted on opening; G shows nothing for yesterday; K lists it.
18. A counted steps day whose Health total later drops to 6,000 stays counted (rule 3).
19. Health permission denied / no steps: S1 with `howSteps` and "Done today"; no warning, never "denied".

**One-off (`smokeFree.smokeFreeHome`, target 1)**
20. Not done: "Done today"; I `howOnce`. Tap → E "1 of 1 day · done for this week", full bar, Undo; Undo → "0 of 1 day" and "Done today".
21. Next day: no "Done today", no Undo, no G; E reached; K "Days counted: {weekday}".
22. 10:00, "Done yesterday" on a one-off → reached; F shows nothing; Undo yesterday → "Done today" and "Done yesterday" both back.

**Reached, other states**
23. Habit at 5 of 5: "Done today" still shows; tap → E unchanged "5 of 5 days · done for this week", K gains today; no praise word, no colour change.
24. S2 first day: "0 of 5 days · starts today", empty bar, K hidden, no G.
25. Review day, before "Save my week": normal S1. After saving: S7 with the new focus, "Starts tomorrow", no bar, no Done buttons; Home matches.
26. Save error (storage write fails, fake): line "Couldn't save that. Try again." announced; the button stays; tap again succeeds.
27. Load error (fake): "Couldn't load your focus. Try again." with Try again.
28. Airplane mode: all of 5-23 work; sync later.

**Change focus**
29. "Change focus" → picker with "Change this week's focus" and the helper; no "Keep this week's focus"; current action not among the ideas.
30. Tick an idea, Save → focus detail in S2 for the new idea with its own target; toast "This week's focus: {action}"; Home updated; old focus's counted days remain in its row (storage check).
31. Back, or Save with nothing ticked → focus detail unchanged, no toast.
32. S7 → "Change focus" → "Change next week's focus", helper "Your new focus starts tomorrow."; Save → next week's row replaced; toast "Next week's focus: {action}".
33. Home "Choose a focus" (no focus): picker title "This week's focus", not "Next week's focus".

**Accessibility and language**
34. Screen reader: order as in 8; announcements in 5.1 and 5.2; Undo links labelled "Undo today" / "Undo yesterday"; bar not read separately.
35. 200% text, AZ, 360 x 800: "Done today" fully visible on the first screen; nothing truncated; the day list wraps.
36. JA: date and weekday order from `Intl`; no break inside a weekday name; `until` reads date-first.
37. Automated scans: no red or amber; no "missed", "streak", "goal", "left", praise words or "!" in any `focusDetail.*` string.

## 13. Questions for Hirao (counting rule, round 25)

**Answered by Hirao's rule and architecture 5.3.6 (marked 12 Dec 2026).** The last column is the built answer.

| # | Question | Answer (built) |
|---|---|---|
| Q-H1 | **Source per counted day.** The screen needs to know whether a day was counted by tap or by steps (Undo only for tap days; different lines in F). Does the stored counted day keep its source? | **Yes.** Each `focus_days` row has `source` `tap` or `automatic` and `marked_on`; a day with an automatic row shows as steps and can't be undone |
| Q-H2 | **Undo vs sync.** If counted dates merge as a union across phones (weekly review H9 proposal), an Undo on one phone comes back from the other. And `focus` syncs last write wins per row (architecture H7), which loses a tick made on the other phone. How are a removed tap day and two phones' ticks both kept right (per-day rows with a deleted flag, or per-day tombstones)? | **One row per counted day; Undo is a tombstone and delete wins.** A tap on the other phone not yet synced is a real second tap and stays counted |
| Q-H3 | **One rule for the screen.** Can the package give one pure function the screen calls with the focus row, its range, today's check-in day, `now` (the screen's last refresh, 5.3), steps per day and the idea (`checkType`, `minSteps`, `targetDays`), and get back: counted days with source, done count, and `canMarkToday`, `canMarkYesterday`, `canUndoToday`, `canUndoYesterday`? Then the screen holds no time rules | **Yes:** `focusDayView(week, days, clock)` returns `done`, `target`, `reached`, `countedDays`, `markableDays`, `undoableDays`; `clock` is built from the last refresh |
| Q-H4 | **Steps date.** Health gives one total per calendar date. Does the total for date D count for check-in day D (steps between 00:00 and 03:59 go with the calendar date, not the check-in day)? | **Yes**, calendar date D = check-in day D, as the score does |
| Q-H5 | **Focus range end and review day.** Range = start day to the day before the next live row's start, else the next review day. On review day after "Save my week", today is still the old focus's: does it still count automatically from steps (the screen offers no hand mark, S7)? | **Yes**: review day still counts for the ending focus; no hand mark (S7) |
| Q-H6 | **Health off, then on again.** No Health reads while off, so no automatic days. When it's turned back on and steps for earlier days of the same focus range are imported, do those days count? | **Yes**, days earlier in the current focus range count; never for a finished focus |
| Q-H7 | **Count cap.** K6 says never above 7; architecture H8 widened `progress_days` to 0-10 for 10-day focus weeks. The screen caps the shown count at the target anyway. Is 10 the cap? | **10** (range at most 10 days). `progress_days` is no longer read (MF-19) |
| Q-H8 | **"Delete my health information".** Are counted focus days (some come from steps) inside its scope? Dr. Fatima may need to say | **Yes**: `focus_days` is a health table, erased by the delete (architecture 5.3.6) |
| Q-H9 | **Library fields.** ~~`checkType` and `minSteps`~~ Answered by #187: one `check` field in the `FocusCheck` shape (section 10.1) | Closed |

### 13.1 Next-morning Undo: my answer for Hirao (round 27, 5 Dec 2026)

> **Decided: team decision T-SP1 (10 Dec 2026).** Hirao's rule wins, with the 12:00 cap inside `undoableFocusDays` (his PR B, with 11:59 and 12:00 tests). 5.2, 5.4 and cases 8, 8a and 8b now say this. Kept below as the record.

**The clash.** Case 8 (section 12) says a tap on today made at 22:00 can still be undone the next morning, under G, until 12:00. Hirao's rule (`undoableFocusDays`, architecture "Undo removes only taps") allows Undo only for a tap made **in the same check-in day** (`markedOn === today`). There is a second, smaller gap: under his rule a "Done yesterday" tapped at 10:00 stays undoable until 04:00 the next day, but G (and its Undo) disappears at 12:00.

**My answer: take Hirao's rule. Undo works on the check-in day the tap was made, and the screen shows it only where its button is.**
1. **No next-morning Undo for last night's tap.** Undo is for a slip of the thumb, noticed in the moment. A wrong tap found the next morning is rare, and the cost is one extra day in a count that never touches the score. One sentence covers it for everyone: "You can undo a tap on the day you made it." It also matches story WR11 ("undone the same day"), needs no extra field, and keeps two phones simple.
2. **G when yesterday was counted by a tap made yesterday:** nothing (as for steps); K lists the day. The table in 5.2 reads "Counted by a tap made this morning" for the Undo row.
3. **One ask for Hirao:** cap yesterday's Undo at the morning window **inside the rule**, so the screen holds no time rules (Q-H3): in `undoableFocusDays`, a day before `clock.today` is undoable only when `clock.inMorningWindow`. A stale screen (5.3) still works, because taps use the last-refresh clock.
4. **Case 8 becomes:** today counted by tap at 22:00 → at 03:30 Undo still shows; at 04:01 (screen reopened) no Undo anywhere, G shows nothing for yesterday, K lists it. Plus a new check: "Done yesterday" at 10:00 → Undo under G until 11:59; at 12:00 no Undo, and `undoableFocusDays` returns nothing for that day.

If Hirao agrees, I change 5.2 and case 8 to this text in the same PR as his rule change; nothing else in this spec moves.

## 14. Questions for Kataoka (not the founder)

| # | Question | My recommendation |
|---|---|---|
| K-a | Add one automatic idea so the automatic path is real in v1: `activity.steps`, target 5, 7,000 steps | **Settled 4 Dec (WR12):** yes, section 10.2 row 2; Dr. Fatima checks |
| K-b | Library drift: ten 1-day ideas in code vs one allowed by weekly review 8.1 | **Settled 4 Dec (WR12):** six one-offs, two habits at 2, two held until F7 (section 10.2); 8.1 changed to the list |
| K-c | Review day after "Save my week": no hand mark for the old focus's last day (S7) | Accept; the review has shown the week as final |
| K-d | North-star metric: an event `focus_day_counted` with only `source` (`tap`/`steps`) and `which` (`today`/`yesterday`), never the area or action (Smoke-free is never in analytics) | Yes; Hirao names it with the rule |

No founder decision is needed for this spec.

## 15. Build notes for Sulaman (round 26)

1. New screen `app/focus.tsx` and `components/FocusDetailScreen/`; `areaRoutes.ts` `focusDetail` → `/focus`.
2. All counting through Hirao's rule (Q-H3); no time windows in the screen. Refresh on appear and on `AppState` active; taps use the last refresh time.
3. Done and Undo write on the phone at once, through Hirao's repository function; no score recalculation.
4. Focus picker: `mode=change` (title, helper, no Keep, returns to focus detail, toasts); standalone title fix (7).
5. Home's focus card, focus detail and weekly review step 1 count the same `focus_days` rows with the same rule (MF-19, #284); none reads `focus.progress_days`.
6. Close to Home on consent off (as `FocusPickerScreen`).
7. Strings in `en.ts` only after Dr. Fatima's sign-off; AZ/JA from Seima.
8. Wireframes: not drawn; this page is the spec. I'll add frames to `wireframes/home-score.html` if the usability round needs them.
