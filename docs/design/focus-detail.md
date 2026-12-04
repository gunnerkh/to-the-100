# Focus detail: "Done today", yesterday, Undo, "Change focus"

| | |
|---|---|
| Status | **1.0 for build (round 26)**, 4 Dec 2026, round 25 (Halimat). **English copy waits for Dr. Fatima's written sign-off** (section 9, every row); Seima starts AZ/JA after that sign-off. The counting rule is Hirao's (round 25, H9); questions for him are in section 13 and the spec uses the interim answers written there until he confirms |
| Goal | Let someone mark this week's focus as done in one tap, see which days counted, fix a wrong tap, and change the focus, without ever feeling behind |
| Entry points | Home focus card (`home.focus`); area detail "See your focus" (`area.detail.nextStep.seeFocus`); deep link `tothe100://focus` |
| Related | [PRD F5](../product/prd.md), [story WR11](../product/stories/weekly-review.md#wr11-count-my-focus-days), [weekly review team decision K6](weekly-review.md#team-decisions), [weekly review 8 and 8.1](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker) (focus picker, one-off ideas), [Home 5](home-and-pillars.md#5-this-weeks-focus-card-slot-e), [area detail 5.3 and 13](pillar-detail.md#13-make-it-my-focus), [daily check-in 4.3](daily-check-in.md) (04:00 day start, 12:00 morning window), [architecture 5 H8](../architecture/architecture.md) (latest live focus row) |
| Data | `focus` rows (`week_start`, `pillar`, `action`, counted days from Hirao's H9 work); the focus library (`apps/mobile/src/consts/weeklyReview.ts` until `core-content`); daily step totals from Health |
| Sign-off needed | **Dr. Fatima** (English copy, section 9), Seima (AZ/JA after that), Hirao (section 13), Malik (sections 11-12), Kataoka (section 14 items K-a to K-c) |

## 1. Rules this screen never breaks

1. **Never behind.** No "missed", no streak, no red, no count of days left, no "only 2 days to go". "0 of 5 days" is plain and neutral. Days not done are never listed.
2. **One tap, once a day.** A check-in day (04:00-03:59 local) counts once, whatever the source (tap, steps, a second phone). Tapping twice can't count twice: after the tap the button is gone.
3. **Counted days stay counted.** Step data that changes or disappears later never removes a day. Only Undo removes a day, and only a day counted by a tap, inside its Undo window.
4. **Focus never changes the score.** No recalculation, no points, no level, nothing about the score on this screen.
5. **One primary button at most.** "Done today" is the only primary. "Done yesterday" and "Change focus" are secondary. When today is counted there is no primary.
6. **No past days beyond yesterday, and yesterday only until 12:00** (K6). No reminders about days not done, no notification from this screen.
7. **Private.** Nothing here is shared beyond what `buddy_shared_status` already holds. A Smoke-free focus never appears in a notification, a buddy view or an analytics event name.

## 2. Words used in this spec

| Term | Meaning |
|---|---|
| Check-in day | 04:00 to 03:59 local (`checkIn.dayStartsAt`), from `checkInDayFor(now)`. "Today" and "yesterday" always mean check-in days |
| Morning window | 04:00 to 11:59 (`checkIn.morningUntil`, default 12:00). The only time "yesterday" can be marked or undone |
| Focus | The latest live `focus` row with `week_start` on or before today (architecture H8). The exception is review day after "Save my week": see state S7 |
| Focus range | From the row's `week_start` (its start day) to the day before the next live row's `week_start`; with no next row, to the next review day. Interim reading; Hirao confirms (Q-H5) |
| Target | The idea's `targetDays` from the library (1 to 7). One-off idea = target 1 and check type `tap` (weekly review 8.1) |
| Check type | `tap`: counts only by "Done today". `automatic`: also counts by itself when the day's steps reach the idea's step number (K6; in v1 only steps, section 10) |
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
| D. Progress bar | 8 pt bar, neutral fill on a neutral track (as Home). Fill = `min(done, target) / target`. Hidden in S7 | — | `focus.detail.bar` |
| E. Progress line (body) | "3 of 5 days" · "0 of 5 days · starts today" · "5 of 5 days · done for this week" · "Starts tomorrow" | `home.focus.days`, `.startsToday`, `.reached`, `.startsTomorrow` (exist, ICU plurals on `target`) | `focus.detail.progress` |
| F. Today block | One of: primary **"Done today"**; or the line "Counted for today" with a tick icon and the text link "Undo"; or "Counted for today from your steps" with a tick icon (no Undo). Rules in 5 | 9 | `focus.detail.doneToday`, `focus.detail.state.countedToday`, `focus.detail.undoToday`, `focus.detail.state.countedTodaySteps` |
| G. Yesterday block (morning window only) | One of: secondary **"Done yesterday"**; or "Counted for yesterday" with a tick icon and "Undo"; or nothing. Rules in 5 | 9 | `focus.detail.doneYesterday`, `focus.detail.state.countedYesterday`, `focus.detail.undoYesterday` |
| H. Save error (only after a failed save) | "Couldn't save that. Try again." above F, announced | `focusDetail.saveError` | `focus.detail.state.saveError` |
| I. How it counts (secondary) | Tap habit: "On each day you do it, tap Done today." · Automatic: "Counts by itself on days with {steps} steps or more. You can also tap Done today." · One-off: "When you've done it, tap Done today." | `focusDetail.howTap`, `.howSteps`, `.howOnce` | `focus.detail.howItCounts` |
| J. Until (secondary) | "Until Sunday 6 December" (last day of the focus range) | `focusDetail.until` | `focus.detail.until` |
| K. Days counted (secondary; only when at least 1 day is counted) | "Days counted: Monday, Tuesday, Thursday" (oldest first, full weekday names from `Intl`, `weekday: 'long'`) | `focusDetail.daysCounted`, `focusDetail.daySeparator` | `focus.detail.daysCounted` |
| L. Change focus (secondary button, full width, at the end of the column) | "Change focus" | `home.focus.change` (inventory 237, not yet in `en.ts`) | `focus.detail.changeFocus` |

- **Why the days line and not a 7-day strip:** a strip of 7 cells breaks at 200% text and in Azerbaijani, needs colour or icons per cell and invites reading the empty cells as "missed". A sentence of counted days wraps cleanly, reads well aloud, and never names a day not done.
- **No "Why this matters", no score, no area level.** The area is one tap away on Home.
- Buttons: full width, 52 pt tall, 8 pt apart; the Undo links are 48 pt tall touch targets even though the text is small.
- Ticks in F and G are decorative (the words carry the meaning); no colour change for counted states beyond the neutral tick.

## 5. Today, yesterday and Undo: what F and G show

The screen asks Hirao's rule for the state (Q-H3); it never re-implements the time windows. The tables are the behaviour that rule must give.

### 5.1 Slot F (today)

| Today in the focus range is | F shows |
|---|---|
| Not counted | Primary "Done today" |
| Counted by tap | "Counted for today" + "Undo" (until today's check-in day ends at 04:00) |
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
| Counted by tap | "Counted for yesterday" + "Undo" (until 12:00) |
| Counted by steps | Nothing (K lists it) |
| One-off counted today, or on an earlier day | Nothing |

- **Tap "Done yesterday":** stores yesterday (source `tap`); G changes to "Counted for yesterday" + "Undo". Announced "Counted. 4 of 5 days."
- **One-off, yesterday tapped:** E shows "1 of 1 day · done for this week" and **F shows nothing**, since a second day would count nothing. Undo on yesterday brings back "Done today" and "Done yesterday".
- **Both today and yesterday** can be counted in one morning (habits). Each has its own Undo.
- At 12:00 G disappears with its Undo (next time the screen appears or the app returns to the foreground; see 5.3).

### 5.3 Crossing 04:00 or 12:00 while the screen is open

- Same rule as the check-in (daily check-in 4.3): **nothing changes under the user's eyes, and a tap acts on the day its button showed** when the screen last refreshed. So "Done today" tapped at 04:01 on a screen opened at 03:55 counts the day it showed (now yesterday, which is allowed in the morning window anyway). "Done yesterday" or a yesterday Undo tapped at 12:01 on a screen opened before 12:00 still applies to yesterday.
- The screen works its state out again **when it appears and when the app returns to the foreground** (`AppState` active). It doesn't tick by itself.
- Hirao's rule takes the time the screen last refreshed as `now` for these taps (Q-H3).

### 5.4 What Undo never does

- Never removes a day counted by steps.
- Never reaches a day before yesterday, or yesterday after 12:00, or today after 04:00 the next morning.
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

**S7, review day after "Save my week" (design call; Kataoka may override, K-c).** Home already shows the new focus with "Starts tomorrow", so focus detail shows the same thing: the new focus, no Done buttons. Today still belongs to the old focus's range; it can still count automatically from steps for the old focus (Q-H5), but there is no hand mark for it after the week is saved. The weekly review has already shown that week's result; a mark after it would change a number the user has just seen as final. Before "Save my week", review day is a normal day (S1-S6).

**S9, health information off.** Home hides the focus card and area detail has no next step with consent off, so focus detail is not reachable. If it is open when consent goes off (Me → Privacy and data, decision 51), or opened by deep link, it closes to Home at once with no message (same pattern as the focus picker's `onClose` on `noConsent`). Nothing is counted while off (no Health reads, no taps possible). Counted days are kept, unused. When consent is turned back on, the focus card returns with its counted days (and see Q-H6 for step days imported later).

**Steps not available** (Health permission denied, Health Connect missing, no watch, no data for days): no special state. I and the "Done today" button already say how to count it by hand. On iOS denied and "no data" look the same, so the copy never says "denied" (scoring spec 10). No warning when steps stop (Home 5).

**Offline:** everything works (all local); syncs later. No offline note on this screen.

**Two phones:** a day counted on either phone counts once (Q-H2 for Undo).

## 7. "Change focus"

"Change focus" opens the existing focus picker (weekly review 8) in **change mode**, `/focus-picker?mode=change`.

| Part | Change mode | Key |
|---|---|---|
| Title | "Change this week's focus" · S7: "Change next week's focus" | `weeklyReview.focus.changeTitle`, `.changeTitleNext` **new** |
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
- **Standalone picker title (fix for Sulaman, not new copy):** opened from Home's "Choose a focus", the picker today shows "Next week's focus" (`weeklyReview.focus.title`) although that focus starts today. Use "This week's focus" (`home.focus.titleNone`) in that mode.

## 8. Large text, languages, accessibility

**Large text (150% and up):** one column as at default; nothing truncates; C wraps to as many lines as needed. Order is fixed so the **"Done today" button is fully visible on the first screen at 200% on 360 x 800 in Azerbaijani**; if it isn't on a device, I, J and K are what move below (they already sit below F and G).

**Screen reader order:** Back · B and C as one heading ("This week's focus, Activity. Walk 20 minutes after lunch.", `focusDetail.headerA11y`) · E (the bar is hidden; E carries its value) · F · G · H · I · J · K · L.
- "Done today. Button." · "Counted for today." · "Undo today. Button." (`focusDetail.undoTodayA11y`) · "Undo yesterday. Button." (`focusDetail.undoYesterdayA11y`).
- Announcements after a tap (5.1, 5.2) use `AccessibilityInfo.announceForAccessibility` and are the only spoken feedback (no toast).
- Reduced motion: no animation of the bar filling.

**Azerbaijani** (allow 40% more): "Done today" / "Done yesterday" must stay short verbs on a full-width button (2 lines allowed, never truncated). The day list uses full weekday names ("Bazar ertəsi", "Çərşənbə axşamı"), which wrap; `daySeparator` is a key so AZ and JA choose their own. "{steps}" uses the locale's number format (AZ "7 000", EN "7,000").

**Japanese:** no line break inside a weekday name; the separator is likely 「、」 (`daySeparator`, Seima). "Until {date}" puts the date first in JA (「{date}まで」), so the whole sentence is in the key. Check "Counted for today" doesn't become 「今日の分をカウント」 style katakana (Seima's call; G41 「今週の目標」 for focus).

**Colour:** no red or amber anywhere; ticks are neutral; every state has words.

## 9. English copy (for Dr. Fatima's sign-off)

All strings are new unless marked "exists". None makes a health claim; please check tone (never behind, no praise, no guilt) and the steps line.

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
| `home.focus.change` | Change focus | Inventory 237 (G41); not yet in `en.ts` |
| `weeklyReview.focus.changeTitle` | Change this week's focus | Picker, change mode |
| `weeklyReview.focus.changeTitleNext` | Change next week's focus | Picker, change mode in S7 |
| `weeklyReview.focus.changeHelper` | Your new focus starts today. Days already counted stay counted. | Same message as `pillar.changeFocus.body` without the action name |
| `weeklyReview.focus.changeHelperTomorrow` | Your new focus starts tomorrow. | Same as `pillar.changeFocus.bodyTomorrow` |
| `focusIdea.activity.steps` | {steps} steps or more in a day | **Proposal** (section 10, K-a); `automatic`, target 5. Needs Kataoka and your wording check |

Reused, unchanged (exist): `home.focus.title`, `.titleNone`, `.days`, `.startsToday`, `.reached`, `.startsTomorrow`, `.pick`, `.choose`, `pillar.detail.focusSavedToast`, `weeklyReview.focus.otherArea`, `.saveFocus`, `common.back`, `common.loading`, `common.tryAgain`.

**Never used here:** "missed", "only", "left", "streak", "goal", "great job", "well done", any exclamation mark.

## 10. Focus library changes this screen needs

The library entry (`FocusIdea` in `apps/mobile/src/consts/weeklyReview.ts`) needs two fields Hirao's rule reads:
- `checkType: 'tap' | 'automatic'` (weekly review 8.1). Content test: `targetDays: 1` requires `tap`.
- `minSteps?: number`, required when `checkType` is `automatic` (v1 automatic = steps only, Hirao's rule).

**Today no idea in the library is automatic.** The walk ideas ("A 10-minute walk after dinner", "Walk 20 minutes after lunch", "A short walk after your main meal") name a time of day, and a daily step total can't show when the walk happened, so they stay `tap` (weekly review test 33 already treats "walk after dinner" as tap). Without one automatic idea, S4 and the steps line never appear for real users. **Proposal (K-a):** one Activity idea `activity.steps`, "{steps} steps or more in a day", `automatic`, target 5, `minSteps` 7000, `usesSteps: true` (so never offered to wheelchair users). 7,000 is under the full-points value (8,000 for 60+, scoring 6.1) on purpose: a step towards it, not the whole thing. Kataoka owns the library; Dr. Fatima checks the wording and the number.

**Library drift to fix (K-b):** weekly review 8.1 says the v1 library has exactly one one-off idea (`smokeFree.smokeFreeHome`), and every 1-day idea needs Dr. Fatima's check. The draft in code has ten 1-day ideas (`familyFriends.meetSomeone`, `.trySomething`, `alcohol.oneMoreFreeDay`, `purpose.lookForward`, the three `healthNumbers` ideas, `smokeFree.cravingPlan`, `.smokeFreeHome`, `.tellSomeone`). Focus detail treats every target-1 idea as a one-off (no "Done today" after the day is counted), so these targets decide what users see. Some are fine as one-offs (book a check, tell someone), but `alcohol.oneMoreFreeDay` at 1 and `familyFriends.meetSomeone` at 1 read as habits. Kataoka and Dr. Fatima to settle before round 26.

## 11. Test IDs

Format per [e2e 3](../qa/e2e.md#3-test-id-convention). Screen root `focus.detail`.

| Element | Test ID |
|---|---|
| Screen root | `focus.detail` |
| Back | `focus.detail.back` |
| Area line, action, bar, progress line | `focus.detail.area`, `focus.detail.action`, `focus.detail.bar`, `focus.detail.progress` |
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
8. Today counted by tap at 22:00; at 03:30 Undo still shows; at 04:01 (screen reopened) today's tap is yesterday's and Undo shows under G until 12:00; at 12:00 no Undo anywhere.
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

Interim answers are what this spec assumes until he confirms.

| # | Question | Interim |
|---|---|---|
| Q-H1 | **Source per counted day.** The screen needs to know whether a day was counted by tap or by steps (Undo only for tap days; different lines in F). Does the stored counted day keep its source? | Yes: each counted day has `source` `tap` or `steps`; a day with both shows as `steps` |
| Q-H2 | **Undo vs sync.** If counted dates merge as a union across phones (weekly review H9 proposal), an Undo on one phone comes back from the other. And `focus` syncs last write wins per row (architecture H7), which loses a tick made on the other phone. How are a removed tap day and two phones' ticks both kept right (per-day rows with a deleted flag, or per-day tombstones)? | Undo wins over an older tap of the same day; ticks from two phones both count |
| Q-H3 | **One rule for the screen.** Can the package give one pure function the screen calls with the focus row, its range, today's check-in day, `now` (the screen's last refresh, 5.3), steps per day and the idea (`checkType`, `minSteps`, `targetDays`), and get back: counted days with source, done count, and `canMarkToday`, `canMarkYesterday`, `canUndoToday`, `canUndoYesterday`? Then the screen holds no time rules | As described |
| Q-H4 | **Steps date.** Health gives one total per calendar date. Does the total for date D count for check-in day D (steps between 00:00 and 03:59 go with the calendar date, not the check-in day)? | Yes, calendar date D = check-in day D |
| Q-H5 | **Focus range end and review day.** Range = start day to the day before the next live row's start, else the next review day. On review day after "Save my week", today is still the old focus's: does it still count automatically from steps (the screen offers no hand mark, S7)? | Yes, automatic still counts; no hand mark |
| Q-H6 | **Health off, then on again.** No Health reads while off, so no automatic days. When it's turned back on and steps for earlier days of the same focus range are imported, do those days count? | Yes, inside the current focus range only; never for a finished focus |
| Q-H7 | **Count cap.** K6 says never above 7; architecture H8 widened `progress_days` to 0-10 for 10-day focus weeks. The screen caps the shown count at the target anyway. Is 10 the cap? | 10 |
| Q-H8 | **"Delete my health information".** Are counted focus days (some come from steps) inside its scope? Dr. Fatima may need to say | Ask Dr. Fatima; the screen needs nothing either way |
| Q-H9 | **Library fields.** `checkType` and `minSteps` (section 10) in the content entry; the content test for `targetDays: 1` with `automatic` | As section 10 |

## 14. Questions for Kataoka (not the founder)

| # | Question | My recommendation |
|---|---|---|
| K-a | Add one automatic idea so the automatic path is real in v1: `activity.steps` "{steps} steps or more in a day", target 5, 7,000 steps | Yes, with Dr. Fatima's check |
| K-b | Library drift: ten 1-day ideas in code vs one allowed by weekly review 8.1 | Keep `smokeFreeHome`, `bookCheck`, `tellSomeone` as one-offs after Dr. Fatima's check; set `oneMoreFreeDay` and `meetSomeone` to habit targets (2 or 3) |
| K-c | Review day after "Save my week": no hand mark for the old focus's last day (S7) | Accept; the review has shown the week as final |
| K-d | North-star metric: an event `focus_day_counted` with only `source` (`tap`/`steps`) and `which` (`today`/`yesterday`), never the area or action (Smoke-free is never in analytics) | Yes; Hirao names it with the rule |

No founder decision is needed for this spec.

## 15. Build notes for Sulaman (round 26)

1. New screen `app/focus.tsx` and `components/FocusDetailScreen/`; `areaRoutes.ts` `focusDetail` → `/focus`.
2. All counting through Hirao's rule (Q-H3); no time windows in the screen. Refresh on appear and on `AppState` active; taps use the last refresh time.
3. Done and Undo write on the phone at once, through Hirao's repository function; no score recalculation.
4. Focus picker: `mode=change` (title, helper, no Keep, returns to focus detail, toasts); standalone title fix (7).
5. Home's focus card reads the same counted days (it shows 0 today: `focus.progress_days` is never written, gap check F5).
6. Close to Home on consent off (as `FocusPickerScreen`).
7. Strings in `en.ts` only after Dr. Fatima's sign-off; AZ/JA from Seima.
8. Wireframes: not drawn; this page is the spec. I'll add frames to `wireframes/home-score.html` if the usability round needs them.
