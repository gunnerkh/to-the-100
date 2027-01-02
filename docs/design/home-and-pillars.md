# Home, pillars and Progress

| | |
|---|---|
| Goal | Show where the user stands and what to do next, calmly |
| Related | [PRD F2, F8, F12](../product/prd.md), [scoring spec 3, 7, 8, 9](../scoring/scoring-spec.md), [home-screen review](../research/expert-reviews/ux-home-screen-review.md) |

## Home

Scrollable, about two screens. At default text, on a 390 x 844 pt iPhone and a 360 x 800 dp Android phone, the first screen shows items 1-4 in full without scrolling, and item 5 (this week's focus) **starts on the first screen with at least its title visible**; the rest of the focus card may continue below the fold (team decision, 29 Nov).

### First screen
1. **Header:** "Good evening, Leyla" and the date. After 3 or more days away: "Welcome back, Leyla". No bell icon.
2. **Score card:** score ring (number out of 100) + "Your score" + trend line + "How it works" link. Whole card taps to "How your score works".
   - Trend line: "3 higher than last week" / "Same as last week" / "2 lower than last week · See why" (See why opens [Why my score moved](why-score-moved.md), or What changed this week when an area was added or paused: [score display rules rows 7 and 8](score-display-rules.md#decision-table)). No colour for direction beyond a neutral arrow icon.
   - First 7 days: "Building your baseline · day 3 of 7".
   - Fewer than 6 areas measured: no number; ring shows "X of 11" and the text "Building your score · add 2 more areas".
   - **Until Areas to add is built (RF-192, 25 Dec 2026):** the text is "Building your score · your check-ins and weekly review can add areas" (`home.score.buildingHome`), here and wherever this file or score display rules give "add 1 more area" for Home. The card isn't tappable; "How it works" is its own link. With 0 areas: an empty ring with no number in it. Screen reader: "To-the-100 score not shown yet. {count} of {total} areas measured. Your check-ins and weekly review can add areas."; with 0 areas, without the count sentence. "Check settings" is back since Connected data (step 2e). Also hidden on Home: "Snap or say a meal" in a build that can't read meals ("Start check-in" is then full width).
   - When more than one of these applies, [score display rules](score-display-rules.md) says which line wins.
3. **Weekly review card** (review day until done, from onboarding day 3; see [weekly review](weekly-review.md#first-review-and-baseline-days)): "Your weekly review is ready · about 1 minute". Taps into the review. At large text it moves below Today.
4. **Today card:**
   - Rows: Check-in (3 questions / 1 question left / Done) · Sleep (7 h 10 min, or "Confirm in check-in") · Steps (6,240 / 8,000).
   - Primary button: "Start check-in", or "Finish check-in" when the check-in is partly answered (hidden when done; replaced by "All done for today. See you tomorrow.").
   - Secondary button: "Snap or say a meal". At default text it sits **beside** the primary button, half width each (build spec 4.2); at large text the two stack.
5. **This week's focus card:** "This week's focus · Activity", the action ("Walk 20 minutes after lunch"), progress bar and "3 of 5 days". Tap opens the focus detail with "Change focus".

Full component rules, states and copy for items 1-6: [Home with a score: build spec](#home-with-a-score-build-spec). Wireframes: [home-score.html](wireframes/home-score.html).

### Below the fold
6. **Your areas:** heading, then three group cards: Physical (Activity, Fitness and strength, Sleep, Body) · Daily habits (Food, Smoke-free, Alcohol) · Mind and people (Mood, Family and friends, Purpose). Each pillar row: name + level label (Getting started / Good / Great) or "—". Current smokers: "Quit plan →" on Smoke-free. Rows open pillar detail.
7. **Health numbers row card:** "Blood pressure ✓ · Sugar — · Cholesterol —". Opens the Health numbers detail.
8. **Areas to add card:** "Areas to add · 3 left", one suggestion at a time ("Blood pressure · Measured at a pharmacy, a clinic or at home."), "Areas you haven't added don't lower your score.", buttons "Add a reading" and "Not now" (shows the next suggestion; dismissed items return after 14 days). Hidden when nothing is missing. Build spec: [Areas to add](#areas-to-add-build-spec).
9. **Family card:** up to two updates, at most one per buddy, each with "Cheer": first cheers not yet seen on Family ("Murad sent you a cheer: Keep going"), then what buddies share today ("Leyla · Score 68 · Checked in today"). Buddies but no update: "See your buddies". An invite waiting and no buddies: "Waiting for Murad". No buddy: "Health habits stick better with someone you know." + "Invite a buddy", from onboarding day 3 (onboarding day is day 1). All states: [Family build spec 12.1](family.md#121-homes-family-card). A buddy's score, if they share it, is **the number only** ("Score 68"), and nothing when there is none: never a trend, baseline line, area count or level (team decision, Kataoka, 29 Nov 2026; [score display rules H15](score-display-rules.md#priority-table)).
10. **Extras in the last 7 days:** icons with counts. Hidden when none.

### States
| State | What changes |
|---|---|
| Day 1 | Baseline line; Check-in row "1 question left" and "Finish check-in" (mood and drinks were answered on onboarding screen 8); Areas to add first suggestion from onboarding main focus |
| No check-in yet today | Today shows "Start check-in" |
| Check-in partly answered (closed before Done) | Check-in row "2 questions left"; primary "Finish check-in" ([daily check-in 4.2](daily-check-in.md#42-when-the-check-in-is-done)) |
| All done | Today shows the done message; card order stays the same for predictability |
| Missed 3+ days | "Welcome back"; no lost-streak messages |
| No step data 4+ days | Steps row "No step data", with "Check settings" under the Sleep row (4.1) |
| Wheelchair question "Yes" or not answered | No step goal (4.1). "Yes": no Steps row |
| Review day | Review card under the score |
| Quit mode | Smoke-free row shows "Quit plan · day 12" |
| Offline | Small "Offline · will sync" under the header |
| Large text (150% and up) | Large-text layout below |
| Score consent off | "Your score is off · Turn it on" on the score card; review, focus and area cards hidden; Today's Sleep and Steps rows hidden, the check-in row stays (Dr. Fatima, F6, 1 Dec 2026; [score display rules H1](score-display-rules.md#priority-table)) |
| Score paused (RF-156): a "yes" to the health agreement waits for a new answer or an app update | "Your score is paused · See why" on the score card, which opens the health agreement screen with the reason. Everything else as "Score consent off" ([your country, part 6](other-screens.md#your-country-22-dec-2026-halimat)) |
| Several of these at once | [Score display rules: Whole Home](score-display-rules.md#whole-home-which-state-wins) |

### Large-text layout (150% and up)
Applies at iOS accessibility sizes AX1 and up and Android font scale 1.5 and up. Below that, the default layout is used.

1. **Header:** greeting only ("Good evening, Leyla" or "Welcome back, Leyla"). The date and the logo are hidden. The offline note stays, as one short line.
2. **Score card:** ring above the text, not beside it. The number is at least 44 pt, with "out of 100" beside the ring. Then "Your score", then the one status line from [score display rules](score-display-rules.md) (it wraps, never truncates). The third line is "How it works" only; "X of 11 areas measured" moves to How your score works and Areas to add. The screen reader label does not change.
3. **Today card:** "Start check-in" and "Snap or say a meal" sit directly under the "Today" title; the rows (Check-in, Sleep, Steps) follow. When check-in is done, the done message takes the button's place.
4. **Weekly review card** (review day): directly after the Today card, not above it.
5. **Focus card and everything else:** below the fold, in the same order as at default text.
6. **Wrapping:** every row wraps; nothing truncates and nothing uses an ellipsis. Level labels move to their own line, end-aligned, when they don't fit beside the area name. Cards stay one column.

## Home with a score: build spec

Status: **1.0 for the build in the week of 7 December**, 29 Nov 2026 (Halimat). The [score display rules](score-display-rules.md) decide **which** state shows; this section says **how** each part looks and behaves. Where they disagree on which state wins, the score display rules win. Wireframes: [home-score.html](wireframes/home-score.html) (frames HS1-HS16 and a component board).

### 1. States to build and their frames

| State | Score display rows | Frames |
|---|---|---|
| Normal day | H7 (rows 7, 8) | HS1 iPhone 390, HS2 Android 360 |
| Review day | H8 on top of the winning row | HS3 iPhone; HS4 Android, in the baseline week (the most common first review) |
| Check-in done | H9 | HS5 (with review day: both show) |
| Check-in partly answered, and day 1 | H4 row 3 + "Finish check-in" | HS6 Android 360, day 1 |
| Building your score (fewer than 6 areas) | H3 (rows 2, 2b) | HS7 Android 360 |
| Baseline days 1-7 | H4 (rows 3, 4) | HS4, HS6, HS8 |
| Offline (with Welcome back) | H13, H12 | HS8 Android 360 |
| Score consent off | H1 | HS9 iPhone (also what Home shows after onboarding without consent) |
| Large text 200% | H14 | HS10 iPhone normal, HS11 Android review day in the baseline week, HS12 Android done and offline |
| Loading (first open, or the encrypted store opening) | 3.4 | HS16 Android 360, 200% |
| Languages | — | HS13 Azerbaijani, Android 360, review day in the baseline week (re-check of L1); HS14 Japanese, iPhone |
| Below the fold | — | HS15 full scroll: Your areas, Health numbers, Areas to add, Family, Extras |

Not in this build: the scoring-updated line (H6, row 6) and the waiting line (H5, row 4b) use the same score card with different text; build them from the table, no extra frame. Quit mode on the Smoke-free row: frame S7 in [index.html](wireframes/index.html).

### 2. Header (slot A)

- **A1 greeting:** "Good morning, Leyla" (05:00-11:59), "Good afternoon, Leyla" (12:00-17:59), "Good evening, Leyla" (18:00-04:59), local time. After 3 or more days away, "Welcome back, Leyla" (G76) at any time. No name in the profile: "Good evening" alone. Title size (22 pt default), wraps; never truncates long names.
- **Date** under the greeting in secondary text, local long format ("Saturday 28 November"; AZ "28 noyabr, şənbə"; JA 「11月28日（土）」). Hidden at 150% and up.
- **Logo** at the end of the date line, 28 x 80 (founder, 26 Dec 2026; [the はれ logo](brand/hale/README.md)). A long date wraps beside it. Hidden together with the date at 150% and up. Decoration: screen readers skip it. Test ID `home.header.logo`.
- **A2 offline note:** "Offline · will sync", secondary text, one line under the date, at every size. The logo is the one exception; nothing else ever goes in the header (no bell, no streak, no plan).

### 3. Score card (slot B)

**3.1 Ring**

| | Default text | 150% and up |
|---|---|---|
| Size | 120 pt box, 7.5 pt stroke | 150 pt box, 7.5 pt stroke, ring above the text |
| Number | 39 pt, weight 600, tabular figures, centred on the sun | 48 pt at every large size |
| "out of 100" | Under the ring, centred, secondary size, grows with text. Never inside the ring (see "out of 100" placement below) | Beside the ring, secondary size; under it where it doesn't fit |

- **The sun (25 Dec 2026, Morning Garden; [tokens](looks-2026-12-25/tokens.md#score-sun)):** the number stands on a sun that grows a little with the score and is never smaller than its number. The ring's arc is the exact score. Paused: two bars. No area yet: a young plant. The sizes in this table replace 88 and 112 pt; the numbers in the placement and first-screen notes below were measured with the old 88 pt ring, so the first screen on 360 x 800 has to be measured again (the card is up to 32 pt taller).
- **Fill:** one neutral colour from 12 o'clock, clockwise, length = score ÷ 100; a lighter neutral track; 3:1 contrast between them. No colour by value, no gradient, no red. The ring does not mirror for right-to-left later.
- **Segmented ring** (fewer than 6 areas, H3): 11 equal segments with 2 pt gaps, X filled. Inside: "X of 11" (the X at 36 pt, "of 11" at 17 pt; 45 and 21 at 150% and up). Never a percentage, never a number out of 100.
- **Off ring** (consent off, H1): the track only. No number, no segments, nothing inside.
- **"out of 100" placement (20 Dec (Halimat)).** "out of 100" is **never inside the ring**. The 88 pt ring has no room for it: "out of 100" and AZ "100 baldan" (about 60 pt at 13 pt) sit low in the circle, where it is narrowest, and touch or cut at the stroke. This happens at every text size, because the text inside the ring has a fixed size (seen on the iPhone 17 simulator at 100%, where the "o" and the last "0" overlap the ring line, and at 135%: "ut of 10"). The rule:
  - **Below 150% (default layout):** the ring shows the number alone (34 pt bold, centred). "out of 100" sits **under the ring**, centred on it, 4 pt gap, secondary size (15 pt), and grows with text like other secondary text. One line, never truncated. When it is wider than the ring (AZ at 135%, about 100 pt), the ring block widens to the label and the text column takes the rest. The ring block (ring and label) is vertically centred with the text column, as the ring was.
  - **150% and up:** large-text layout, unchanged: 112 pt ring with the number alone, "out of 100" beside it.
  - Why not shrink or cap the label inside: it is already fixed at 13 pt, the smallest text on Home, and still doesn't fit. A smaller label is wrong for a 40-70 audience, and a person who chose larger text should not get smaller words. Outside the ring it can grow.
  - JA "/ 100" follows the same rule (it would fit inside, but one rule for all three languages keeps the screens alike and the tests simple). The building ring's "of 11" / "/ 11" is short (about 30 pt) and stays inside at every size.
  - **First-screen fit at default text.** The ring block is now about 113 pt tall (88 + 4 + 21), and the card is as tall as the taller of the ring block and the text column. On a 360 dp Android phone the text column is about 98 dp on a normal week (one-line trend, "8 of 11 areas · How it works" wrapping to 2 lines), so the card grows by **about 15 dp**, and everything below it moves down by the same amount. With a 2-line status line (baseline week, day 1, "See why" weeks), the text column is already about 120 dp, so nothing moves. On a 390 pt iPhone the third line fits on one line, so the card grows by about 25 pt, within the 35-45 pt to spare (wireframes README, H1, H5). What falls below the fold on 360 x 800 (672 dp; 648 dp with 3-button navigation): **normal day:** the focus card's "3 of 5 days" line (it had 0-10 dp to spare). That is allowed, because only its title must show. **Review day outside the baseline week:** the focus card's title row, which was the only line showing (H4), is at risk of falling below the fold by up to about 15 dp. That would break the acceptance rule (item 5's title visible). Items 1-4, "Start check-in" and the review card stay on the first screen in every state. **Malik** measures the review day outside the baseline week on 360 x 800 with 3-button navigation. If the focus title falls below the fold, the fix is the 4 pt gap to 2 pt and the label line height to 1.3 (about 5 dp back), and if that is not enough, it comes back to me. The ring stays 88 pt.
  - Screen readers: unchanged. The label is never read on its own; the card's label already says "68 out of 100".
  - Weekly review step 1 uses the same ring block and the same rule ([weekly review 15](weekly-review.md#15-large-text-150-and-up)).
- **Animation:** none on Home. A changed score is updated in place without counting. (The count-up is only on onboarding screen 8, and not with reduced motion.)
- The ring is not focusable by itself; the card's screen reader label includes it.

**3.2 Text column**

1. Label "Your score" (G02), body bold. No app name in it (glossary G02).
2. **One status line**, body size, from the [decision table](score-display-rules.md#decision-table): trend with a grey arrow (up, flat or down: [trend icon](score-display-rules.md#trend-icon-rows-7-and-8); "3 higher than last week" / "Same as last week" / "2 lower than last week · See why"), baseline line ("Building your baseline · day 4 of 7"), building line ("Building your score · add 1 more area"), "Scoring updated · See what changed", the waiting line, "Your score is off · Turn it on", or "Your score is paused · See why". Wraps, never cut (the paused line can take 3 lines in AZ); never stacked with a second status line. **In the off and paused lines, the last part ("Turn it on", "See why") looks like a link** (accent colour, weight 600, underlined, as a text link); the whole card is the button, so this part has no tap target of its own and the card's screen reader label doesn't change. The words come from `pillar.detail.scoreOffTurnOn` and `pillar.detail.scorePausedSeeWhy`, which end the line in all three languages; if the line doesn't end with them, it shows plain (Halimat, 23 Dec 2026, RF-156).
3. **Third line**, secondary: "8 of 11 areas · How it works" as one string so it wraps as a unit. Building, consent-off and paused states: "How it works" only. At 150% and up: "How it works" only.

Default layout: ring at the start, text column beside it, vertically centred; the card grows to the taller of the two.

**3.3 Taps**

| Target | Goes to | Notes |
|---|---|---|
| Whole card (one button) | How your score works. Building state: Areas to add. Consent off or paused: the health-data consent screen (onboarding screen 3's consent on its own, with Back; decision 55, [pillar detail 5.4](pillar-detail.md#54-score-off-s1)), then back to Home | Screen reader label from the decision table, then "Button" |
| "See why" (in the trend line) | Row 7 (a fall, no area added or paused): [Why my score moved](why-score-moved.md), a pushed screen. Row 8 (an area added or paused): How your score works at `?section=whatChanged` (#424) | Separate target, 48 pt tall hit area, read after the card ("See why, link") |
| "See what changed" | How your score works → What changed this week | Same as See why |
| "How it works" | How your score works | Visual cue only when the card already goes there; a separate link in the building, consent-off and paused states |

**3.4 Loading** (updated 21 Dec 2026 (Halimat), after the #480 review, RF-119)

Never show 0 while loading, in any case below.

- **A phone with a stored score** opens on that score at once: the stored number in the ring and "out of 100". Its status line waits (the card keeps its room, nothing is shown or read in it) while today's score loads. When today's score is ready, it replaces the stored one **in place**, without counting or animation ([7. Refresh](#7-refresh)). The number and the third line update in place once. The status line keeps its bar until the baseline start and the last weekly score are read, then shows the real line. No placeholder line ever appears first.
- **After a scoring update:** a stored score from the earlier scoring version is not shown. Home shows the loading card until today's score is ready, then the "Scoring updated" line (row 6) as usual.
- **Known exception: the encrypted store opening.** The stored score is read from the encrypted store, so on a cold start there is a brief loading frame (the loading card below) while the store opens, then the stored score. This is accepted; the frame is short and has the same size as the card that follows or larger, so nothing below it moves down.
- **The very first time (nothing stored yet), and the frame above:** the loading card. Ring track only (no number, no segments); a grey skeleton bar in the status line for up to 1 second; screen reader "Loading your score" (`home.score.loadingA11yLabel`); the card is not tappable.
- **The loading card's layout.** It is laid out like the **waiting card after the baseline week** (rows 4b and 7-8 while the last weekly score is read), in this order. Only the ring track, the title and the skeleton bar are visible; the rest is room only, never shown, read or focused:
  1. **Ring room:** the ring with room for the widest number and for "out of 100" (under the ring below 150%, beside it at 150% and up).
  2. **Title:** "Your score" (visible).
  3. **Status line room:** the skeleton bar (one line high, at the top) over room for the tallest line a number can have ("2 lower than last week", with its arrow; "See why" is the separate link row in item 5). At large text that is **2 lines**.
  4. **"How it works" line room:** "11 of 11 areas · How it works" at default text (every area counted), "How it works" alone at 150% and up.
  5. **Link room:** the 48 pt row the "See why" link would need.
- **It may only shrink, never grow.** Whatever comes next (a number with a trend, a baseline day, "off" or "building") has the same rows or fewer, so the cards below never move down when the score arrives ([rule 8 for ties](score-display-rules.md#rules-for-ties)).
- **The building state: measured, no fix needed** (21 Dec 2026; main 8bec2b7, iPhone 17 simulator, Azerbaijani at about 200%, three cold starts). The case measured was a fresh user with consent given, Health not allowed and every onboarding step skipped. That user's status line, "Balınız formalaşır · daha 6 sahə əlavə edin", is longer than the 5-area example and wraps to 2 lines. Its building card ("0 / 11" ring, title, status line, "Necə işləyir" link) ends about 140 px higher than the loading card on a 1185 px wide screenshot (about 1740 px vs 1878 px). So the card shrinks once and never grows. If a longer building string ever appears, the fallback is still **(b): store the last card state, including building**.
- **Failed** (the check-in store can't be opened, or the quit plan's first read fails): no ring and no number, only the load error line (`checkIn.loadError`) and, when the quit plan failed, a "Try again" link under it (`common.tryAgain`, `home.score.tryAgain`, full 48 pt target) that reads the plan again; the Today card keeps its own "Try again" for the check-in store. If the quit plan read fails again later in the session, the card does not change: it keeps the last number, with no message (RF-123).
- **Saved health readings (2h, 27 Dec 2026).** While they load, Home is loading as above: the stored number stays with its status line waiting, or the loading card when nothing is stored. If they can't be read, the score comes from the other areas and that day isn't stored (architecture 5.3.7). When only one area is missing for a number, the score card shows the load error with "Try again" instead of "add 1 more area", as when the quit plan can't be read; the same on Progress.
- **When the number goes away (row 2b), for example after a newer "No" for a health reading:** the building card replaces it in place, with no animation and no message: the segmented ring "5 of 11" and the building line. Home doesn't give the reason, so it can't read as a comment on the reading. The saved line in Areas to add and on the area page says it. **From then on the old number must not come back for a moment when the app opens** (Halimat, 27 Dec 2026): if the last card shown was the building card, Home opens with the loading card, then the building card. The phone remembers it with one mark and leaves the stored days as they are (architecture 5.3.7).

### 4. Today card

**4.1 Rows (slot D1).** Each row: tick circle (26 pt) · label · value at the end, at least 48 pt tall. At 150% and up the value wraps under the label, indented to the label.

| Row | Value | Tick circle | Tap |
|---|---|---|---|
| Check-in | "3 questions" (the number of cards shown right now: 3, or 4-5 with Sleep and Smoke-free; fewer in the morning when yesterday's Food, Alcohol and Smoke-free are already answered, [daily check-in 4.3](daily-check-in.md#43-which-day-each-card-records)) | Empty | Opens the check-in |
| | "1 question left" / "2 questions left" (partly answered; day 1) | Empty | Opens the check-in where the user left off |
| | "Done ›" | Filled tick | Reopens the check-in to change answers until the check-in day ends at 04:00 ([daily check-in 4.3 and 5](daily-check-in.md#5-changing-answers-after-done)); screen reader "Check-in, done. Change answers, button" |
| Sleep | "7 h 10 min" (from Health, or confirmed in the check-in) | Filled tick | Sleep area detail |
| | "Confirm in check-in" (no sleep data) | Empty | Opens the check-in at the Sleep card |
| Steps | "6,240 / 8,000" (local number format; AZ "6.240 / 8.000", provisional, [glossary RF-59](../process/glossary.md#number-format-rule-rf-59-provisional)) | Filled tick once the goal is reached, otherwise empty | Activity area detail |
| | "Not in yet" (today's data hasn't arrived; normal in the morning) | No circle | Activity area detail |
| | "No step data · Check settings" (4+ days) | No circle | "Check settings" opens Me → Connected data (G88). While this phone isn't connected, the link is "Connect Apple Health" or "Connect to Health Connect" instead ([permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)) |

**The Steps row and the wheelchair question** (31 Dec 2026, [area detail 4.5](pillar-detail.md#45-activity-and-the-wheelchair-question)). The three rows above are for someone who answered "No".

| Answer | Steps row |
|---|---|
| Yes | None |
| Not answered | Today's number alone, "6,240": no goal, no circle. It opens the Activity page, which has the question. No number today: no row |

**"Check settings" and the Connect text stand under the Sleep row, for everyone** (31 Dec 2026), so someone without a Steps row keeps them. They show after 4 days without steps. After "Yes" and without an answer they show only when no sleep arrives either: missing steps alone are then no reason to look at the settings. After the connect step, focus goes back to the link that opened it (after "Not now", for example). If that link is gone, or the step was opened another way, focus goes to the Steps row, or to the Sleep row when there is none.

An empty circle means "not yet today", never "missed". "No circle" means we have nothing to measure. No amber, no badge, no "out of date" anywhere.

**4.2 Button area (slots D2, D3).**

| State | Default text (under 150%) | 150% and up |
|---|---|---|
| Not started | **"Start check-in"** (primary) and "Snap or say a meal" (secondary) **side by side**, half width each, primary at the start side | The two stack, full width, directly under the "Today" title (large-text layout) |
| Partly answered, day 1 | **"Finish check-in"** (primary) beside "Snap or say a meal" | Stacked under the title |
| Done | **"All done for today. See you tomorrow."** as text under the rows, then "Snap or say a meal" at full width (Morning Garden, dark-1, 6; before 25 Dec 2026 side by side). No primary button on Home | The message takes the buttons' place under the title; "Snap or say a meal" follows, full width |

- **Decided (founder decision 34, 29 Nov 2026):** side by side at default text, as in this table.
- **Why side by side:** stacked, the two buttons take 112 pt. Side by side they take about 62 pt (one row; "Snap or say a meal" wraps to 2 lines). The 50 pt saved is what keeps the focus card's title on the first screen on 360 dp phones on review day in the baseline week, which every new user meets (fit check in 8). It is a narrow-screen fix, but I apply it on every phone at default text so Home looks the same everywhere.
- Rules: each button at least 140 pt wide and 56 pt tall, 8 pt apart, 12 pt side padding; labels wrap to 2 lines (3 in Azerbaijani), never truncate, never shrink. If the card is narrower than 288 pt (very small phones, split screen), they stack.
- One primary button on Home at most. "Snap or say a meal" is always secondary and is never hidden (offline included; the Snap or say screen explains, [snap-confirm 7.1](snap-confirm.md#71-offline)).

### 5. This week's focus card (slot E)

| State | Content | Tap |
|---|---|---|
| Active | "This week's focus · Activity" (secondary) · the action, body bold ("Walk 20 minutes after lunch") · 8 pt progress bar · "3 of 5 days" | [Focus detail](focus-detail.md) ("Done today", "Change focus") |
| Saved in today's weekly review (review day, after "Save my week") | The new focus, with "Starts tomorrow" (`home.focus.startsTomorrow`) in place of the bar and count ([weekly review 8](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker)) | Focus detail |
| First day of a focus | Same, with "0 of 5 days · starts today" and an empty bar | Focus detail |
| Target reached | Full bar · "5 of 5 days · done for this week". No praise word, no confetti, no colour change | Focus detail |
| No focus chosen ("Choose later" on onboarding screen 8, or after a skipped review when the focus doesn't start again, [weekly review 12](weekly-review.md)) | "This week's focus" · "Pick one small step for this week." · text link "Choose a focus" (never a primary button) | Focus picker (weekly review step 5 on its own) |
| The focus area loses its data (for example no steps for 4+ days) | Unchanged; days already counted stay counted. No warning | Focus detail |
| Consent off (H1) | Hidden | — |

- Progress bar: accent fill (`themeColors.accent`) on the light track (`ringTrack`), one colour in every state, never by value, with the words always beside it. Not a second ring. Same bar as focus detail slot D (RF-56(c), 12 Dec 2026: "neutral" here meant "not judging"; the calm accent blue passes 3:1 on the track).
- Count (MF-19, #284): Home, focus detail and the weekly review's focus result count the same `focus_days` rows with one rule, so all three show the same number.
- Status bar: the strip above the header stays solid; scrolled content is cut off at its lower edge and never draws over the clock ([design README 2](README.md), MF-22).
- Screen reader: "This week's focus, Activity. Walk 20 minutes after lunch. 3 of 5 days. Button."
- **One-off ideas (target 1 day, 1 Dec 2026):** same states with "0 of 1 day · starts today", "0 of 1 day" and "1 of 1 day · done for this week" (full bar). Tapping still opens focus detail; the card never marks anything done. The progress keys are ICU plurals on `target`. Rules: [weekly review 8.1](weekly-review.md#81-the-focus-library-check-type-and-target-one-off-ideas-1-dec-2026).
- **Fit rule:** at default text the card's title starts on the first screen, fully visible, on 390 x 844 and 360 x 800 (team decision, 29 Nov). The rest may continue below.

### 6. Your areas: the pillar row (slot F)

- Heading "Your areas" (G04), then three group cards in fixed order: Physical (Activity, Fitness and strength, Sleep, Body) · Daily habits (Food, Smoke-free, Alcohol) · Mind and people (Mood, Family and friends, Purpose). Health numbers has its own row card under them. Rows are never re-sorted by level.
- **Row:** icon 24 pt (decorative, hidden from the screen reader) · area name (body) · level label at the end · small chevron (decorative). At least 48 pt tall; the whole row is one button to the area detail.

| Area state | Label | Screen reader |
|---|---|---|
| Getting started / Good / Great | Word in a tinted pill: neutral / blue / green with a tick (G24-G26) | "Activity, Good. Button." |
| Not measured | "—" (no pill) | "Purpose, not added yet. Button." (G27) |
| Answered, but not measured yet: the three cases in [Areas to add A1](#a1-what-counts-as-an-item), and Health numbers with only a left-out blood sugar reading from the last 12 months, which stays in Areas to add ([health numbers 5.2](health-numbers.md#52-leave-blood-sugar-out-of-my-score-ruling-9-hn8-part-2), 31 Dec 2026) | "—" (no pill) | "Health numbers, saved, not measured right now. Button." (`home.areas.savedA11yLabel`, **new**, signed 26 Dec, [rulings 5.8](../compliance/step1-rulings-2026-12-26.md#58-saved-but-not-measured-what-the-screen-reader-says-26-dec)) |
| Filling in: some answers or steps, not enough yet (Food with 2 of 3 days, Mood) | "—" (no pill) | "Mood, not measured yet. Button." (`home.areas.notMeasuredA11yLabel`, **new**, signed 26 Dec) |
| Not measured, and what is saved for it can't be read: the health readings (Health numbers) or the weekly answers (Body, Purpose, Family and friends, Fitness and strength) (26 Dec 2026) | "—" (no pill) | "Purpose, not measured yet. Button." (`home.areas.notMeasuredA11yLabel`). Never "not added yet": something may be saved. The area's page shows its error with "Try again" ([area detail 4.4](pillar-detail.md)) |
| Activity after "Yes" to the wheelchair question, or without an answer (31 Dec 2026) | "—" (no pill) | "Activity, not measured. Button." (`home.areas.notMeasuredNowA11yLabel`, **new**, signed 31 Dec). Never "yet" or "not added" |
| Current smoker, no quit plan | Outline pill "Quit plan ›" | "Smoke-free. Quit plan. Button." |
| Quit mode | Outline pill "Quit plan · day 12 ›" | "Smoke-free. Quit plan, day 12. Button." |
| Quit mode, today is the quit date (decision 54) | Outline pill "Quit plan · day 1 ›" (the quit date is always day 1; no points that day, [pillar detail 11](pillar-detail.md#11-smoke-free)) | "Smoke-free. Quit plan, day 1. Button." |
| Quit mode, quit date ahead | Outline pill "Quit plan ›" (the date shows on area detail) | "Smoke-free. Quit plan. Button." |

- **Quit mode pills come from the quit plan record**, not the level, and apply to smokers and vapers alike (decision 59). Keys: `home.areas.quitPlanDay` "Quit plan · day {day}", `home.areas.quitPlanDayA11yLabel` "{area}. Quit plan, day {day}". Full rules: [quit plan 4](quit-plan.md#4-the-three-phases-what-each-screen-shows).

- **Never** points, trend arrows, colour without its word, or red. "—" never becomes 0.
- **Wrapping:** when the name and label don't fit on one line (Azerbaijani "Dözümlülük və güc" + "Başlanğıc", or any large text), the label moves to its own line, end-aligned. Nothing truncates.
- Consent off (H1): Your areas, Health numbers and Areas to add are hidden.

### 7. Refresh

States are worked out when Home appears and right after the user saves something ([rule 8 for ties](score-display-rules.md#rules-for-ties)). Coming back from the check-in, the Today rows, the button area and the score update together, once, without animation (a small tick fill on the Check-in row, none with reduced motion).

### 8. Fit check at default text (re-check of H3, H4, H6 and L1 against the title-visible rule)

Estimates from the wireframe CSS (17 pt body, 1.3 line height); the live meter under each frame in [home-score.html](wireframes/home-score.html) is the real check. "Title end" = where the focus card's title line ends; it must be at or above the fold (714 pt iPhone, 672 dp Android).

| Case | Old layout (stacked buttons) | New layout (side by side) |
|---|---|---|
| H3 · review day · iPhone 390 | Title visible, about 80 of 123 pt of the card show. **Passes** | Whole focus card visible, about 5 pt spare. Passes |
| H4 · review day · Android 360 | Title line on the fold. **Borderline** | Title ends about 625 dp. Passes, about 47 dp spare |
| H4 + baseline week (2-line status line) · Android 360 | Title below the fold. **Fails** (not drawn before) | Title ends about 651 dp. Passes, about 21 dp spare (HS4) |
| H4 + baseline + offline · Android 360 | Fails | Title ends about 670 dp. **Passes by about 2 dp: device check needed** (HS8 is the closest frame) |
| H6 · day 1 · Android 360 | Focus card's last line about 20 dp below the fold; title visible. Passes | Whole card visible (HS6) |
| L1 · Azerbaijani · Android 360 | Focus card mostly below the fold | Review day in the baseline week: title ends about 660 dp. Passes, about 12 dp spare (HS13). With offline as well: **likely cut** (open question 3) |
| 3-button navigation (648 dp) | — | Normal and day 1 pass; review day in the baseline week cuts the title (open question 3) |

At 200% text nothing changes from the accepted large-text layout: "Start check-in" ends around 600 pt (iPhone) and 600 dp (Android), with 70-110 pt spare.

### 9. Test cases (for Malik)

1. Each frame in section 1 on a 390 x 844 iPhone and a 360 x 800 Android phone at default text: "Start check-in" (or the done message) fully visible; the focus card's title fully visible.
2. At 200%: "Start check-in" fully visible on the first screen in HS10-HS12; nothing truncated anywhere on Home.
3. Close the check-in after one answer: "2 questions left" and "Finish check-in". Done: "Done ›" and the done message; tapping the row reopens the check-in.
4. Review day + check-in done: both show; opening the review and closing it without saving changes the review card to "Finish your weekly review"; "Save my week" removes only the review card (weekly review team decision K1).
5. Fewer than 6 areas: segmented ring, no number anywhere on Home (also not in the screen reader label); card opens Areas to add.
6. Consent off: off ring, "Your score is off · Turn it on"; no review, focus or area cards; Today shows the check-in row and Snap or say but no Sleep or Steps rows (F6); Family still there.
7. Airplane mode: "Offline · will sync" under the date; the score card unchanged; "Snap or say a meal" still visible.
8. Screen reader order: header, score card label, See why (if shown), review card, Today rows, buttons, focus card, Your areas.
9. No red or amber; no level shown without its word; no pillar points on Home.

### 10. Open questions (Home build)

| # | Question | For |
|---|---|---|
| 1 | ~~**Side-by-side buttons at default text** (4.2) replace "Secondary full-width button".~~ **Decided:** side by side (founder decision 34, 29 Nov 2026) | — |
| 2 | ~~Focus detail and how focus days are counted.~~ **Decided (Kataoka, 30 Nov 2026):** automatic for actions the phone can measure, a "Done today" tap in focus detail otherwise (also for automatic ones); once per check-in day; yesterday until 12:00. Focus detail is in v1: Halimat specs it next. Full rule: [weekly review team decision K6](weekly-review.md#team-decisions); storage is Hirao's (weekly review H9) | — |
| 3 | **Worst cases that still cut the focus title:** Azerbaijani + review day + baseline + offline on 360 dp, and review day in the baseline week with 3-button navigation (648 dp). Accept (offline and the baseline week are temporary), or shorten the review card to one line ("Weekly review ready · 1 minute") in those cases? I recommend accepting and checking on devices first | Kataoka, Seima |
| 4 | **Step goal** shown in the Steps row: the full-points value from scoring 6.1 (8,000 for 60+, 10,000 under 60) unless the user sets their own? Where does the user change it? | Kataoka |
| 5 | **Greeting hours** in section 2 (morning from 05:00) | Seima (AZ and JA greetings by time of day) |
| 6 | ~~**Building card taller than the loading card?** (3.4, AZ at 200%)~~ **Measured, no fix needed (21 Dec 2026):** with "daha 6 sahə əlavə edin" on 2 lines, the building card is about 140 px shorter than the loading card (iPhone 17 simulator, three cold starts). Fallback if a longer string ever appears: (b), store the last card state, including building | — |

## How your score works

Moved to its build spec: **[Area detail and How your score works, section 14](pillar-detail.md#14-how-your-score-works-methodology-screen)** (30 Nov 2026). Changes from the draft that was here: groups are always open (no expanding), each area row shows its points and research word and opens the area detail, new sections "What it isn't", "Levels", "How strong the research is" and "When your score changes", and the measured line moved to the top.

## Pillar detail

Moved to its build spec: **[Area detail and How your score works, sections 2-13](pillar-detail.md)** (30 Nov 2026). Changes from the draft that was here: "This week" is now "Your data" with a period per list (some areas use 4 weeks or 30 days) and lists, not charts; points sit in a final "Points" section with one line per part and the area's weight; the Smoke-free quit plan entry has no "Not now" (Back does that); Health numbers rows are in [section 10](pillar-detail.md#10-health-numbers).

## Areas to add flows

Each missing item opens the shortest possible input. The build spec is below.

## Areas to add: build spec

| | |
|---|---|
| Status | **1.1 for build**, 26 Dec 2026 (Halimat): the count is a count of areas (A1), Health numbers is one item, a skipped alcohol question is an item (RF-198), only the first list item has a button (A3), Dr. Fatima's [step 1 rulings](../compliance/step1-rulings-2026-12-26.md). Drawings: [screens-1.html](step1-2026-12-26/screens-1.html) 1-3; they are still right (Health numbers is second there, not first, and has no reading yet). Not drawn: the three "answered, but not measured yet" rows, which look like the Food and Mood rows in drawing 2 with their own line. **1.0**, 6 Dec 2026 (Halimat), RF-40. It gives a real target to every "Add now", to Home's building-state score card and to the Home card, so RF-30 can remove those dead ends |
| Goal | Add one missing area in one short step, then go back to where you were. Missing is never bad |
| Reuses | Questions and storage from the [weekly review](weekly-review.md) (5.3, 6.2, 7) and [onboarding](onboarding.md) (screens 4, 5); health numbers from [health-numbers 3-4](health-numbers.md#3-routes-and-navigation); next-step lines from [area detail 5.1](pillar-detail.md#51-not-added-s3-how-to-add-it) |
| Sign-off | Dr. Fatima (the blood sugar and cholesterol line in A6; the blood pressure line is her wording), Seima (AZ, JA, all **new** strings in A6), Hirao (A8), Malik (A9) |

### A1. What counts as an item

An **item** is something the user can add now with one short answer. It is listed when its area is **not added** (area detail state S3, nothing stored or the input has expired). Areas that are **building** (some days in, not enough yet) are never items.

**How the count is made.** Every one of the 11 areas is in exactly one group, so the three always add up to 11. **One exception** (31 Dec 2026): after "Yes" to the wheelchair question Activity is in none of them, so they add up to 10. The texts still say "of 11"; nothing invites this person to reach 11, and "Add {missing} more" counts only up to 6 (Dr. Fatima). Later: "of 10".

| Group | Which areas | Where |
|---|---|---|
| Measured | `PillarResult.measured` is true | "{count} of 11 areas measured." |
| To add | Not measured, and one answer now would start it: the items below. **One item per area** | "{count} left" on Home; the item rows |
| Filling in | All other areas not measured: building, or waiting for the first check-in answer | "Filling in over time" on the list |

**Answered, but not measured yet (26 Dec 2026, Hirao's review; texts signed in [rulings 5.7](../compliance/step1-rulings-2026-12-26.md#57-hiraos-check-four-answers-26-dec)).** In these three cases the area is in "Filling in", not in "To add", and isn't counted in "{count} left":

| Area | When exactly | Its line on the list and on its own page |
|---|---|---|
| Health numbers | Not measured, **and** there is at least one saved reading from the last 12 months. Since 2h (27 Dec 2026) that reading is a "No" or "Not sure": a "Yes" measures the area. A reading left out of the score (blood sugar) or older than 12 months doesn't move it | "Your reading is saved. It doesn't count in your score right now." (`pillar.healthNumbers.savedNotCounted`) |
| Fitness and strength | Not measured, and the strength question of the current review week is answered but the review day hasn't come | "Your answer counts from your review day. This area is measured once you have 2 weekly answers." (`pillar.fitness.countsFromReview`). It replaces the "so far" line |
| Alcohol | Not measured, and the saved answer is "No or rarely" | "This area updates by itself 7 days after your last check-in with drinks." (`pillar.alcohol.updatesItself`). It replaces the "so far" line, also with 1, 2 or 3 answered days: the check-in shows the drinks card only for a day with a logged drink (RF-211), so nobody can add the other missing days |

Example, as drawn: 6 measured + 3 to add (Fitness and strength, Health numbers, Purpose) + 2 filling in (Food, Mood) = 11. "{count} left" is never the number of readings or questions.

| Item id | Area | Shown when | Line (exists unless marked) | Button | Opens |
|---|---|---|---|---|---|
| `healthNumbers` | Health numbers | No reading of any of the three from the last 12 months, whatever its answer. A blood sugar reading doesn't count here while "Leave blood sugar out of my score" is on. One is enough to take it off the list; the others are then added on its own page | "Blood pressure, blood sugar or cholesterol, if you have a recent reading." (`areasToAdd.line.healthNumbers`). With "Leave blood sugar out of my score" on: "Blood pressure or cholesterol, if you have a recent reading." (`areasToAdd.line.healthNumbersNoSugar`). Both signed 26 Dec | "Add a reading" | `/health-numbers/add`, the chooser |
| `body` | Body | No weight, no height, or neither | `pillar.body.add` / `pillar.body.addHeight` (signed 26 Dec) / `pillar.body.addWithHeight` | "Add now" | `/add/weight`; only the height missing: `/add/height`; both: height, then weight |
| `alcohol` | Alcohol | Alcohol question skipped in setup (RF-198) | "Answer one question about alcohol." (signed 26 Dec, `pillar.alcohol.addQuestion`) | "Add now" | `/add/alcohol` |
| `strength` | Fitness and strength | Not added, and this review week's strength question not answered | `pillar.fitness.add` | "Add now" | `/add/strength` |
| `closePeople` | Family and friends | Not added | `pillar.familyFriends.add` | "Add now" | `/add/closePeople` |
| `purpose` | Purpose | Not added | `pillar.purpose.add` | "Add now" | `/add/purpose` |
| `tobacco` | Smoke-free | Tobacco question skipped, or "Never" or "I used to" given 13 months ago or longer (1 Jan 2027) | `pillar.smokeFree.add` | "Add now" | `/add/tobacco` |
| `activity` | Activity | **The wheelchair question isn't answered** (31 Dec 2026), with or without steps | "Answer one question about using a wheelchair." (`pillar.activity.addQuestion`, **new**, signed 31 Dec) | "Add now" | The Activity page, which has the question |
| | | Answered "No", and no steps arrived | `pillar.activity.add` | "Check settings" | Me → [Connected data](connected-data.md) (since step 2e). While this phone isn't connected, the Connect text and the connect step instead ([permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)) |

- **Expired input** (scoring spec 5): the line is "Last added {monthYear}. You can add a new one." (`pillar.detail.gapExpired`, signed 26 Dec) instead of the line above. Two exceptions (decided 26 Dec 2026, as built): **Health numbers** keep the line in the table, which already asks for a recent reading; **Body without a height** says "Add your height and weight.", because a new weight alone wouldn't be enough. The Weight row on the Body page still says when the old weight was added.
- **"Hide my weight numbers" on:** Body never shows on the Home card. It stays in the list, and the count includes it. If Body is the only item left, the Home card hides.
- **Not items:** Food, Sleep and Mood, and Alcohol once its question is answered. They fill in from the daily check-in, which Home already offers. They show only on the list screen, in "Filling in" (A3).
- **Parts, not items:** groups and waist. They are reached only from area detail "Add" (`/add/groups`, `/add/waist`), never from Home.
- **Order:** the area matching the onboarding main focus first (`areasToAdd()` in `apps/mobile/src/firstScore.ts`), then by area points, largest first: Activity, Smoke-free, Fitness and strength, Health numbers, Family and friends, Alcohol, Body, Purpose.
- **Until there is a score (fewer than 6 areas measured), items that count at once come first** (26 Dec 2026). Inside each group the order above stays, main focus first. The Home card uses the same order. With 6 or more areas measured, only the order above applies.

  | Group | Items | Why |
  |---|---|---|
  | Counts at once | Smoke-free, Family and friends, Body, Purpose | One entry measures the area |
  | Counts later | Activity (needs 4 days with steps), Fitness and strength (2 weekly answers), Alcohol ("Yes" needs 4 days of answers, and we can't know the answer before), Health numbers (a reading with "No" or "Not sure" doesn't count, RF-193) | The score might not come after adding it |

- **Until there is a score, Health numbers is never first in the list and never on the Home card** (Dr. Fatima, 5.7: someone told "Add 1 more" could add a reading and still see no score. Readings count since 2h, but not with "No" or "Not sure", so her reason still holds before the number). With a score it can lead like any other area. Setup doesn't offer it as a main focus, so nothing else can put it first. If it would be first, the next item goes before it; the rest of the order stays. It is still an item and in "{count} left". If it is the only item left, or all the others are put off or hidden, the Home card hides.
- **Activity** can be first: with the Connect button on a phone that isn't connected, and with "Check settings", which opens Connected data, on a connected phone with no steps (since step 2e). On a phone that can't share health data it is never first and never on Home, because it has no button to offer: in the list it is a plain row that opens its page. With the wheelchair question not answered it can be first too, except on such a phone, where the answer couldn't bring Activity back. After "Yes" it isn't in the list at all.

### A2. Home card (slot F, below the fold)

| Part | Content | Key |
|---|---|---|
| Heading | "Areas to add · {count} left" (count = every item in A1, including ones put off with "Not now") | `home.areasToAdd.title` (**new**, plural) |
| Suggestion | Area name, body bold; under it the item's line | Names as on Your areas |
| Helper | "Areas you haven't added don't lower your score." | `pillar.detail.addHelper` |
| Button | The item's button from A1, **secondary** style (Home's one primary stays "Start check-in") | As A1 |
| Text button | "Not now" | `common.notNow` |

- **Not now:** that item is put off for 14 days (config `areasToAdd.notNowDays` = 14) and the card shows the next item at once. When every item is put off, the card hides. A put-off item still shows on the list screen.
- **Hidden** when there are no items, and when the score is off (H1).
- **Also hidden while the saved health readings or the weekly answers can't be read** (26 Dec 2026): the count could be wrong, and the card could ask for something already added. No message on Home. The card comes back once they can be read. The list screen, if opened, shows its error with "Try again" instead of a count or items.
- **Large text:** button and "Not now" stack, full width. Nothing truncates.
- **Screen reader:** the heading, then "Purpose. Answer 2 short questions. About 30 seconds." as one element, then the two buttons.

### A3. Areas to add screen (list)

Route `/add` (`app/add/index.tsx`), deep link `tothe100://add`. Pushed screen with Back, no tab bar. Opened by: Home's score card in the building state (H3), "Building your score · add 1 more area"; and the deep link.

1. Title "Areas to add" (`areasToAdd.title`, **new**).
2. Measured line: "{count} of 11 areas measured." (`scoreInfo.measuredCount`), or in the building state "{count} of 11 areas measured. Add {missing} more to see your score." (`scoreInfo.measuredBuilding`). **The "Add {missing} more" line shows only when at least {missing} items that count at once (A1) are left.** Otherwise the short line, so the sentence is always true. The same on How your score works, which uses the same key. Home's score card, the first-score screen, the weekly review and Why my score moved follow the same rule with their own line ([score display rules](score-display-rules.md#too-few-areas-that-count-at-once-26-dec-2026)).
3. Helper: `pillar.detail.addHelper`.
4. **Items** in A1 order. **The first has its own card with a primary button**: name (bold), line, button. The others share one card: name, line and an arrow, and the whole row is the button (changed 26 Dec; was a secondary button in each row). So there is one clear next step and a short list. If Health numbers is the only item and there is no score yet, there is no first card: it is a plain row, and the screen has no primary button. Screen reader: "Purpose. Answer 2 short questions. About 30 seconds. Button."
5. **"Filling in over time"** (`areasToAdd.fillingIn`, signed 26 Dec; the earlier "Filling in from your check-ins" is not true for steps or for weekly answers). One row for each area in the "Filling in" group (A1): name and its building line (`pillar.detail.buildingLine`) or, with no days yet, its next-step line (`pillar.food.add` and so on). The three "answered, but not measured yet" lines in A1 come before both. The row opens area detail, which has the button. Hidden when the group is empty.
6. **Empty** (no items and nothing filling in): "Nothing to add right now." (`areasToAdd.empty`, **new**). No button.

Loading, error and app lock: as area detail 4.4. Score off: the screen closes to Home at once, with no message (health-numbers 3 pattern).

### A4. Entry screens

One question per screen, pushed, with Back. **One primary button at most.** Nothing is saved until the answer is given; Back or closing saves nothing and asks nothing. Each screen reuses the question, answers, keys and storage of the place named, unchanged.

| Route | Reuses | How it saves |
|---|---|---|
| `/add/strength` | Weekly review 5.3: question, helper, stepper 0-7 | Primary "Save" (`common.save`, **new**). Saves `weekly_answers.strength_days` for the current review week. Save with "—": the line "Choose a number of days first." (`areasToAdd.needValue`, **new**), read by the screen reader; nothing saved. **The area isn't measured at once:** it goes to "Filling in over time" with the line in A1. The weekly review of that week opens with this answer filled in; a change there replaces it, and it is never counted twice |
| `/add/closePeople` | Weekly review 7: close-people question (F4 wording) and its 4 answers | Tapping an answer saves it and closes. `periodic_answers 'close_people'` |
| `/add/groups` | Weekly review 7: groups question, Yes · No | Tap saves and closes. `periodic_answers 'groups'` |
| `/add/purpose` | Weekly review 7: the two purpose statements, one per screen, with their helper | Statement 1: tap moves to statement 2. Statement 2: tap saves both and closes. Leaving before statement 2 saves nothing. Back from 2 shows 1's answer ticked |
| `/add/weight`, `/add/height` | The fields, limits and "Is this right?" of [Profile 5](profile.md#5-entry-screens). **In 1a kg and cm only; lb and ft come with 1e.** Height is asked first if it is missing too | Primary "Save" on each. Height to the profile; weight dated today, same storage as weekly review 6.2. With weights hidden: dots, then "Saved" |
| `/add/alcohol` | Onboarding 6: question, "Why we ask", Yes · No or rarely, and the safety note when it applies ([Profile 7.4](profile.md#74-alcohol)) | Tap saves and closes. After "Yes" the area moves to "Filling in over time": the drinks question is in the check-in. After "No or rarely" it is measured, unless there were drinks in the last 7 days (Profile 7.4). Drinks logged with Snap or say in those days count too, also from before this answer (RF-214, [scoring spec 6.8](../scoring/scoring-spec.md#68-alcohol-6)) |
| `/add/waist` | Weekly review 7: waist screen (number pad, cm; in with 1e; the illustration of where to measure isn't drawn yet, here or in the review), with the check of [Profile 5](profile.md#5-entry-screens) | Primary "Save". `periodic_answers 'waist'` |
| `/add/tobacco` | Onboarding 5: question, follow-ups and "Why we ask". **Without** the quit plan offer: Smoke-free area detail already shows "Start a quit plan" | Primary "Save" after the last follow-up. Same storage as onboarding 5. **With an answer that is too old to count** (1 Jan 2027, RF-285): the page of [Profile 7.2](profile.md#72-tobacco-no-quit-plan-running) with the saved answer, never closed at once; Save and Back return to where the person came from. With an answer that still counts it closes, as before |

- Answers save on the phone at once and the score recalculates on save (scoring spec 8). They sync like the same answer from the review or onboarding.
- No "Thank you", no praise, no points shown. The new state shows where the user returns.
- Works offline. Health numbers keep their own rules (lab photo needs internet).

### A5. Return rules

| Started from | After saving | After Back |
|---|---|---|
| Home card | Home. The card shows the next item or hides; the score card updates in place (Home 7) | Home, nothing changed |
| List screen (A3) | The list. The added item is gone; if nothing is left, the empty line | The list |
| Area detail "Add now" or "Add" | Area detail, new state at once (area detail 2.2) | Area detail |
| Deep link to an entry screen | Home | Home |

### A6. Strings

| Key | English | Notes |
|---|---|---|
| `home.areasToAdd.title` | Areas to add · {count} left | `{count}` formatted for the locale. An ICU plural if AZ or JA needs one (Seima) |
| `areasToAdd.title` | Areas to add | List screen title |
| `areasToAdd.line.healthNumbers` | Blood pressure, blood sugar or cholesterol, if you have a recent reading. | Signed 26 Dec |
| `areasToAdd.line.healthNumbersNoSugar` | Blood pressure or cholesterol, if you have a recent reading. | Blood sugar left out. Signed 26 Dec |
| `areasToAdd.line.bloodPressure`, `.labTest` | | **Not used** since 26 Dec (one item for the area). Don't add them |
| `areasToAdd.fillingIn` | Filling in over time | List heading. Signed 26 Dec |
| `pillar.activity.addQuestion` | Answer one question about using a wheelchair. | Item line (A1). Signed 31 Dec |
| `pillar.alcohol.addQuestion`, `pillar.body.addHeight` | Answer one question about alcohol. / Add your height. | Signed 26 Dec. Also on area detail 5.1 |
| `pillar.healthNumbers.savedNotCounted` | Your reading is saved. It doesn't count in your score right now. | **New**, signed 26 Dec (5.7). Same words for all three numbers. Since 2h only for "No" and "Not sure", so it goes back to Dr. Fatima |
| `pillar.fitness.countsFromReview` | Your answer counts from your review day. This area is measured once you have 2 weekly answers. | **New**, signed 26 Dec (5.7) |
| `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. | Signed 26 Dec |
| `areasToAdd.empty` | Nothing to add right now. | |
| `areasToAdd.needValue` | Choose a number of days first. | Strength, Save with "—" |
| `common.save` | Save | Shared |

Everything else is reused (A1-A4). All **new** strings go to Seima after Dr. Fatima's check; Azerbaijani "Areas to add" and the item lines wrap to 2-3 lines, so nothing in the card or list has a fixed height.

### A7. Test IDs

Card: `home.areasToAdd` (root), `home.areasToAdd.item.<itemId>` (an empty marker view naming the shown item), `home.areasToAdd.add` (the button, whatever its label; as in health-numbers 3), `home.areasToAdd.notNow`.
List: `area.add` (root), `area.add.back`, `area.add.row.<itemId>`, `area.add.row.<itemId>.button`, `area.add.fillingIn`, `area.add.empty`.
Entry screens: root `area.add.<route>` (`area.add.strength`, `.closePeople`, `.groups`, `.purpose`, `.weight`, `.height`, `.waist`, `.tobacco`, `.alcohol`); `area.add.save`; answers `area.add.answer.<value>` (values as in the weekly review and onboarding IDs, for example `area.add.answer.3to5`); stepper `area.add.strength.days` (with `.increase`, `.decrease`).
First segment `area` exists (e2e 3). No ID equals a key: keys use `areasToAdd.*`, IDs use `home.areasToAdd.*` and `area.add.*`.

### A8. Build notes (Sulaman, reviewed by Hirao)

1. **Routes:** in `areaRoutes.ts`, `{ to: 'areasToAdd', pillar }` maps to the entry route for that area (A1); `{ to: 'areasToAdd' }` with no area (Home's score card) maps to `/add`. Health numbers use health-numbers 3 (`healthNumberEntry`). Activity keeps going to Connected data.
2. **Items:** one pure function (for example `areasToAddItems(result, input, mainFocus)` next to `areasToAdd()` in `firstScore.ts`) builds the A1 list from the stored `ScoreResult`; Home's card, the list and the count all read it.
3. **"Not now":** local only, not synced: `{ itemId: checkInDay }`. In the export under `phone.settings`.
4. **Entry screens** reuse the review and onboarding components and save functions, so storage, ranges and units are in one place. Don't copy questions.
5. Every save runs the same recalculation as the source screen.

### A9. Test cases (for Malik)

1. Fewer than 6 areas: the score card opens the list; the first row's button is primary; adding Purpose there returns to the list without Purpose.
2. Home card: "Not now" shows the next item; after 14 days the item comes back; with every item put off the card hides, and the list still shows them.
3. Area detail Purpose → Add now → answer both → back on area detail with the level shown (area detail case 6).
4. Strength: Save with "—" shows the line and saves nothing; Save with 0 saves 0.
5. Purpose: leave after statement 1 → nothing saved; the item is still listed.
6. Weight with no height: height screen first, then weight; Body becomes measured. With "Hide weight numbers" on, no number shows.
7. Tobacco: no quit plan offer; Smoke-free area detail shows the new state.
8. Score off: no card; deep link `tothe100://add` closes to Home.
9. 200% text, 360 x 800, EN, AZ, JA: card, list and each entry screen with nothing truncated, one primary at most.
10. No zeros for missing, no red, no points anywhere on these screens.
11. For any stored result: measured + "{count} left" + rows under "Filling in over time" = 11, or 10 after "Yes" to the wheelchair question (test on many random results). No blood pressure, sugar or cholesterol: Health numbers counts once. After one blood pressure reading with "No" or "Not sure" it moves to "Filling in over time" with the saved line, "left" goes down by one, measured stays the same, and the total is still 11. With "Yes", measured goes up by one instead. A reading 366 days old: still an item.
11a. 6 or more areas measured, Health numbers and Purpose left: Health numbers is first, by points. No score yet: Purpose is first in the list and on Home. Health numbers the only item and no score yet: no Home card, a plain row, no primary button, no "Add 1 more".
11c. 5 areas measured; Strength (main focus), Health numbers and Purpose left: Purpose is first in the list and on Home, then Strength, then Health numbers; "Add 1 more to see your score." Add Purpose: the score shows.
11d. 5 measured; only Strength and Health numbers left: Strength first, and "5 of 11 areas measured." without "Add 1 more".
11e. 4 measured; Purpose and Strength left: no "Add 2 more", because only one counts at once. 4 measured; Purpose and Body left: "Add 2 more to see your score."
11f. 6 measured; Strength and Purpose left: Strength first (by points).
11g. Home, screen reader: Strength answered before the review day, a saved reading with "No", and Alcohol with `pillar.alcohol.updatesItself`: `home.areas.savedA11yLabel`, and the area's own page says "Saved, not measured right now". Food with 2 of 3 days: "Food, not measured yet". Nothing saved: "not added yet". No label gives a reading, a number of drinks or the target answer. Weekly answers can't be read: Body, Purpose, Family and friends, and Fitness and strength, when not measured, say "not measured yet", their pages show the error with "Try again", and Home has no Areas to add card. The same for Health numbers when the readings can't be read. After a good read, all of it is back to normal.
11h. Building line, 5 measured. Purpose left: "add 1 more area" on Home, the first-score screen, the weekly review and Why my score moved. Only Strength left: Home "Building your score · your check-ins and weekly review can add areas"; the other three "Building your score · 5 of 11 areas measured"; the screen reader never says "Add 1 more". 0 measured: Home the same line; the other three "Building your score", no 0.
11b. Strength answered before the review day: in "Filling in" with the signed line, no "so far" line. The review shows the same number; change it, and one weekly answer is stored.
11i. The three saved cases, on the area's own page: "Not counted yet…" doesn't show under Points. Alcohol: "Parts you haven't added don't lower this area." doesn't show either.
11j. Weight older than 90 days. Height saved: "Last added {monthYear}. You can add a new one." No height: "Add your height and weight." on Home, in the list and on the Body page.
12. "Hide my weight numbers" on, Body and Purpose left: Home says "2 left" and never suggests Body; the list has both.
13. Alcohol skipped in setup: it is an item. "Yes": it moves to "Filling in over time". "No or rarely": measured. "No or rarely" with a check-in with drinks in the last 7 days and 3 answered days: "Filling in over time", `pillar.alcohol.updatesItself`, never "3 of 4 days so far". With 4 answered days: measured.

## Progress tab
**Step 3a, 2 January 2027 (Halimat): approved for building by the founder on 2 January 2027 (decision 106).** Pictures: [progress.html](wireframes/progress.html), 10 frames. It replaces the four lines that stood here. Two things are new compared with the app: the Score history card, and that a past week opens.

**For the founder:** the chart shows the last 8 weeks, without the switch to 6 months or 1 year of the old spec. One view needs no choice and stays readable. Older weeks stay in the list, which reads up to 25.

Order on the tab: this week's review (when there is one) · score card · Why your score moved · **Score history** · Past weeks. "Why your score moved" opens [its own screen](why-score-moved.md), as today.

### Score history card

| Part | Rule |
|---|---|
| Points | The stored score of the review day of each of the last 8 finished weeks: the same numbers as in Past weeks, from the same read. This week isn't on it; the score card shows today's |
| When | From 2 weeks with a score among those 8. Before that the card has one sentence: "Your score history starts when two weeks have a score." |
| Scale | Always 0 to 100, so a small change looks small. Two thin lines mark 0 and 100. No target, average or level bands, and nobody else's score |
| Colour | Line (3) and dots (radius 5) in `scoreArc`, the same for every value and direction |
| A week without a score | No dot. The line stops before it and starts again after it, never through it. "—" stands in the number row, never 0. Nothing says why |
| Scoring rules changed between two weeks (another `config_version`) | No line between them: the numbers aren't comparable |
| Number row | Under the chart, each number under its dot, weight 600. Under it, the dates of the first and the last week |
| Few weeks | Up to 4 weeks share the width in 4 parts, 5 or more in 8. It starts at the start side |
| From 150% text | No number row. Two lines instead: the first week's date and score, and the last week's. The chart keeps its height (112) |
| Touch | The card isn't a button and the dots can't be tapped. Weeks open from the list |
| Motion | None |

**Screen reader:** the card is one stop: "Score history, out of 100. First, 8 November: 58. Latest, 27 December: 66. Every week is in the list below." First and latest are the first and last weeks **with** a score. It never says higher, lower, or how many weeks have none. The line and dots are hidden from it.

**Loading, error, off:** the card follows Past weeks. While loading, neither shows (after the usual delay, one "Loading…"). An error replaces both with the one message and "Try again"; it never looks like weeks without a score. With health information off, both are gone.

### Opening a past week

Each row in Past weeks becomes a button with a chevron, also a week without a score. It pushes a page with Back; Back returns to the same place in the list. The page is read only: no primary button, no "Change answers" (that stays at the top of Progress), no next or previous week, and no comparison.

| Order | Part | Rule |
|---|---|---|
| 1 | Title | The dates, as in the row: "21 – 27 Dec". The screen reader reads the long dates |
| 2 | Score card | The ring with that score, "Your score" and the review day, "27 December". Screen reader: `progress.moved.then`. Without a score: "No score for that week" and how a week gets one |
| 3 | Focus | "Focus · Activity", the action, the bar and "4 of 5 days", with the same count as the review. 0 days: the action alone, no bar and no count. No focus: no card |
| 4 | Your areas | Home's groups and order, with the level words, worked out from that day's stored row. An area that wasn't measured: "—", and under the list "— means not measured. It isn't counted as 0." Not buttons, no points. Without a score there is no stored row, so this part isn't there |
| 5 | Weekly review | The person's own answers of that week, if any: conversation, strength, sitting, TV, cigarettes. Only answered ones; an own answer of 0 shows as 0. Without any answer: no heading and no card. Nothing ever says that a review was missed or not finished |
| 6 | Extras | That week's badges (step 3b, decision 108) |

- **Never on this page:** wellbeing, purpose and alcohol questions, weight, waist and readings.
- **Level words come from the limits of that week's scoring version** (`config_version` in the stored row), never from today's. If the app doesn't know that version, for example after a newer app on another phone, the whole "Your areas" part is left out, with its sentence. The score and the rest of the page stay, and no text explains it (Hirao, 2 Jan 2027).
- **Smoke-free** (Dr. Fatima and Halimat, 2 Jan 2027). The phone keeps only the fraction of that week, not the quit plan of that time, so it can't know if a plan was running:

  | Stored fraction | Shown |
  |---|---|
  | 0 | "Quit plan", without an arrow |
  | Above 0, under the limit for "Great" of that version (0.80 today) | The area's name alone. No level word, no "—", no guessed plan and no day number |
  | From that limit | "Great" |

  The row always stays. With the name alone, the screen reader says only "Smoke-free", and the row doesn't count as an area without a level for the sentence under the list. Why: "Getting started" three weeks after stopping is discouraging, and "Good" would hide that a plan was running. The cost: someone who stopped 1 to 5 years ago doesn't see "Good" in past weeks.
- **Deleted data** is gone here too. A day that is scored again shows the new score.
- **From 150% text:** the ring stands above its text, a level goes to its own line, and everything wraps.

### Texts

**Dr. Fatima signed the English on 2 January 2027, two texts with a correction** (for team builds; not legal or medical advice). **AZ and JA: Seima's drafts, 2 January 2027. Dr. Fatima's meaning check: all 8 new rows approved, no changes, 2 January 2027** (from the back-translations, for team builds only, not native approval). `progress.past.noScore` passed with batch 26. The native review is still open. Native review: batch 53.

| Key | English | AZ | AZ back-translation | JA | JA back-translation | |
|---|---|---|---|---|---|---|
| `progress.history.title` | Score history | Balınızın tarixçəsi | The history of your score | これまでのスコア | Scores so far | Signed. New in the app |
| `progress.history.range` | Last 8 weeks, out of 100 | Son 8 həftə, 100 ballıq şkala üzrə | Last 8 weeks, on a 100-point scale | 直近8週間・100点満点 | Most recent 8 weeks, out of 100 | Signed. With fewer weeks it still says the last 8 |
| `progress.history.notYet` | Your score history starts when two weeks have a score. | İki həftənin balı olanda balınızın tarixçəsi burada görünəcək. | When two weeks have a score, the history of your score will appear here. | 2週分のスコアがそろうと、ここに表示されます。 | When there are scores for two weeks, they are shown here. | Signed. Replaces `progress.empty`, which was never built |
| `progress.history.a11y` | Score history, out of 100. First, {firstDate}: {first}. Latest, {lastDate}: {last}. Every week is in the list below. | Balınızın tarixçəsi, 100 ballıq şkala üzrə. İlk bal, {firstDate}: {first}. Son bal, {lastDate}: {last}. Bütün həftələr aşağıdakı siyahıdadır. | The history of your score, on a 100-point scale. First score, {firstDate}: {first}. Latest score, {lastDate}: {last}. All weeks are in the list below. | これまでのスコア、100点満点。最初は{firstDate}、{first}点。最新は{lastDate}、{last}点。すべての週は、下の一覧にあります。 | Scores so far, out of 100. The first is {firstDate}, {first} points. The latest is {lastDate}, {last} points. All weeks are in the list below. | Signed, screen reader |
| `progress.past.noScore` | No score for that week | Həmin həftə üçün bal yoxdur | There is no score for that week | この週のスコアはありません | There is no score for this week (the week in the row) | Signed, also for showing it. AZ and JA as in the app (batch 26) |
| `progress.week.noScoreWhy` | A week can only get a score if you open the app on your review day and at least 6 areas are measured. | Həftənin balı üçün həftəlik icmal günündə tətbiqi açmaq və ən azı 6 sahənin ölçülməsi lazımdır. | For a week's score, it is necessary to open the app on the weekly review day and for at least 6 areas to be measured. | 週のスコアを出すには、週のふりかえりの日にアプリを開くことと、6項目以上が記録済みであることが必要です。 | For a week to get a score, it is necessary to open the app on the weekly review day and for 6 or more areas to be recorded. | **Signed with a correction.** The first version promised a score whenever both are true, but there is also none when health information was off. AZ and JA say what is needed, not that a score follows. JA 「記録済み」 is the app's word for "measured" on How your score works |
| `progress.week.focus` | Focus · {area} | Hədəf · {area} | Goal · {area} | 目標・{area} | Goal, {area} | Signed |
| `progress.week.notMeasured` | — means not measured. It isn't counted as 0. | “—” o deməkdir ki, sahə ölçülməyib. Bu, 0 kimi hesablanmır. | "—" means that the area wasn't measured. This isn't counted as 0. | 「—」は、スコアに入っていない項目です。0点として計算することはありません。 | "—" is an area that isn't in the score. It is never counted as 0 points. | **Signed with a correction.** "It didn't lower your score" can be untrue: when an area with many points is no longer measured, the score can fall |
| `progress.week.notMeasuredA11y` (proposed key) | Areas that weren't measured aren't counted as 0. | Ölçülməyən sahələr 0 kimi hesablanmır. | Areas that aren't measured aren't counted as 0. | スコアに入っていない項目を、0点として計算することはありません。 | Areas that aren't in the score are never counted as 0 points. | Signed. The screen reader says this instead of the line above |

**Dr. Fatima on the drawings: a falling line is acceptable as drawn,** because the scale is always 0 to 100, the colour stays the same, and no word says "lower" or "worse". Conditions: no message, notification or idea ever reacts to a falling line, and nothing under the chart explains it as a change in the person's health. Cigarettes in a past week show only as the person's own number, without a comparison or comment; the mental-health advisor looks at this with the tone of the quit plan.

Reused: `home.score.label`, `.outOf100`, `home.areas.*`, `term.level.*`, `home.focus.days`, `settings.notifications.review.heading`, `weeklyReview.stepperLabel.*`, `weeklyReview.value.*`, `progress.moved.then`.

### Test IDs and checks

`progress.history`, `.notYet`; `progress.past.week.<review day>` stays and becomes a button; `progress.week`, `.back`, `.title`, `.score`, `.noScore`, `.focus`, `.area.<pillarId>`, `.notMeasured`, `.answers`, `.extras`.

1. 0 or 1 week with a score: the sentence and no chart. 2: a chart.
2. Scores 58, none, 62: two dots, no line, "—" between the numbers, and no 0 anywhere.
3. Another `config_version` between two weeks: no line between them.
4. The chart and the list always show the same numbers. A score of today is in neither.
5. An error shows one message and neither chart nor list. Health information off: nothing.
6. A week with a saved review, one with answers but no "Save my week", and one without answers: the second looks like the first, the third has no answers card. No text says "missed".
7. A week without a score still opens, and shows its focus and answers.
8. An area missing in the stored row shows "—", with the sentence under the list. All measured: no sentence.
9. Smoke-free stored as 0 shows "Quit plan". 3/13 and 6/13: the name alone, also for the screen reader, and no sentence under the list if every other area was measured. Exactly at the limit for "Great" and above: "Great". Not in the stored row: "—", with the sentence.
9a. A stored row from a version with other level limits: the words follow those limits. From an unknown version: no "Your areas" and no sentence under it; the score, the focus, the answers and the Extras are there.
10. 360 wide at 200% in all three languages: nothing is cut; dark mode; the screen reader reads the chart as one stop.

## Extras: badges and the setting

**Step 3b, 2 January 2027 (Halimat): approved for building by the founder on 2 January 2027, with the last 7 days on Home (decision 108).** Pictures: [extras-badges.html](wireframes/extras-badges.html), 12 frames. The badge rule is Kataoka's ([feature plan, step 3](../process/feature-plan-2026-12-26.md#step-3-progress-and-extras)).

### Badges

- One badge for each Extra the person ticked in those 7 days, with the number of days. It is there from the first tick. Removing the only tick removes it. Nothing is measured.
- **Home:** the last card, "Extras in the last 7 days" (item 10 above): today and the 6 days before. No ticks: no card, no grey badges, no message. The card isn't a button. Hidden with the areas when the score is off or paused.
- **A past week:** the last card on its page, for the 7 days of that review week.
- **Look:** a round 56 circle in `highlight` with a line icon (30) in `text`, the name under it, then "2 days" in secondary text. Three in a row, so all seven are 3, 3 and 1, the last one at the start side; from 150% one under the other, with the words beside the circle. A name wraps between words, never inside one: if a column is narrower than 5.2 times the name's text size (at 360 wide that is from about 120%), they stand one under the other already below 150%. Always in the check-in's order, never by number. The same look for 1 day and 7.
- **Never:** points, levels, streaks, "new", "x of 7", reminders, notifications, animations, congratulations, or a word about Extras that weren't ticked.
- **Screen reader:** the heading, then one stop per badge: "Water goal, 4 days". The icons are hidden from it.

**Why the last 7 days, and not "this week" (decision 108):** most people see Extras only on Sunday. With a review on Sunday the week also ends that day, so with "this week" the badge would be gone on Monday morning.

### The seventh Extra: Adventures

**Decision 109, 2 January 2027; design: Halimat.** The check-in has six today (water, sunscreen, time outdoors, sauna, mindful minutes, hobby).

- **Text:** "A small adventure". "Small" says that an ordinary day out is enough; "Adventures" alone sounds like a big journey or something risky.
- **What counts:** something new or different from the usual day, for example a place you haven't been to, a day trip, or trying something for the first time. It can be indoors. The person decides; the app never checks.
- **The difference:** "Time outdoors" is being outside, also on the usual walk. "Time for a hobby" is something you already like to do. "A small adventure" is new or out of the ordinary. Ticking two for the same outing is fine.
- **No helper text in the app.** The chip is optional and nothing depends on it. The app never suggests an adventure or gives examples of risky ones.
- **Place:** last, after "Time for a hobby", in the check-in and among the badges.
- **Icon:** a signpost, Ionicons `trail-sign-outline`. Not `compass-outline`: that is Purpose on Home. All seven icons come from one set: if the other six are built as the drawings in the pictures, this one is too.
- **Dr. Fatima (2 January 2027, for team builds):** signed. Never suggested, reminded of or made a weekly focus; no examples in the app; no target, "more is better", health claim or comment on days without it. It never asks what, where or with whom, and is never shown to buddies without a new ruling.
- **Stored id:** `adventure` (one word, like `hobby`). Text key: `checkIn.extras.adventures`.
- **Chips at 200% on a 360 wide phone:** they wrap as today, mostly one in a row (picture 12). A chip is never wider than the row; its words go to a second line.

### The setting

- **Me → Extras:** a new row after Notifications. It opens a page with one switch, **"Show Extras every day"**, off at first. It saves at once.
- **On:** the optional row "Anything extra today?" shows in every check-in. **Off:** on Sundays only, as today. Turning it off deletes no tick and no badge.
- The row stays optional and isn't counted in the answered line or in Home's questions. The switch turns on no reminder.
- It is the app's existing `extrasTurnedOn`. **Stored (Hirao, 2 January 2027):** on this phone only, in the secure store, off at first, with no migration and no sync. It is in the phone's part of the export, sign-out and account deletion remove it, and "Delete my health information" keeps it.
- A failed save: the switch goes back, with `common.saveError`.

### Texts

**AZ and JA: Seima's drafts, 2 January 2027. Dr. Fatima's meaning check: all 6 rows approved, no changes, 2 January 2027** (from the back-translations, for team builds only, not native approval). The native review is still open. Native review: batch 53. "Signed" is about the English. **One note:** JA 「ちょっといい習慣」 calls every Extra a small *good* habit, also the sauna and water, which aren't good for everyone. It is the app's word already, so it stays for team builds; the physician looks at it together with the safety lines for both.

| Key | English | AZ | AZ back-translation | JA | JA back-translation | |
|---|---|---|---|---|---|---|
| `home.extras.title` | Extras in the last 7 days | Son 7 günün xırda vərdişləri | Small habits of the last 7 days | 直近7日のちょっといい習慣 | Small good habits of the most recent 7 days | Signed, 2 Jan 2027. New in the app |
| `settings.extras.title` | Extras | Xırda vərdişlər | Small habits | ちょっといい習慣 | Small good habits | Signed, 2 Jan 2027. The row, the page and the card in a past week |
| `settings.extras.everyDay` | Show Extras every day | Xırda vərdişlər hər gün göstərilsin | Let the small habits be shown every day | ちょっといい習慣を毎日表示 | Show small good habits every day | Signed, 2 Jan 2027 |
| `settings.extras.helper` | When this is off, you see them on Sundays. | Söndürülü olanda onlar bazar günləri görünür. | When it is off, they appear on Sundays. | オフのときは、日曜日に表示されます。 | When it is off, they are shown on Sundays. | Signed, 2 Jan 2027 |
| `scoreInfo.extras` | Extras, like water or sunscreen, earn badges only. They never add or take away points. | Su və ya günəşdən qoruyucu krem kimi xırda vərdişlər yalnız nişan qazandırır. Onlar heç vaxt xal artırmır və ya azaltmır. | Small habits such as water or sun cream only earn a badge. They never add or take away points. | 水分補給や日焼け止めなどの「ちょっといい習慣」でもらえるのは、バッジだけです。点数が増えたり減ったりすることはありません。 | All you get for "small good habits" such as taking in fluids or sunscreen is a badge. Points don't go up or down. | Signed, 2 Jan 2027: "ticks" becomes "badges". Also under the switch. The last sentence of AZ and JA is as in the app |
| `checkIn.extras.adventures` | A small adventure | Yeni təəssürat | A new impression (something new you experienced) | 小さな冒険 | A small adventure | Signed, 2 Jan 2027. Chip and badge name, at most about 18 characters. Not in the 6 rows approved above: Seima's AZ and JA drafts of 2 Jan 2027. Dr. Fatima's meaning check: both approved, no changes, 2 Jan 2027 (from the back-translations, for team builds only, not native approval). The native review is open; it also checks that the AZ reads as something the person did. AZ isn't word for word: "macəra" (adventure) can also mean a love affair or trouble |

**For translators, `checkIn.extras.adventures`:** something new or out of the ordinary the person did that day, such as a day trip or a first try. Small and friendly, not dangerous, not sport, not a long journey. It must read differently from "Time outdoors" and "Time for a hobby".

**Dr. Fatima on the badges** (for team builds; not legal or medical advice): acceptable as drawn, because they only count the person's own ticks. Conditions:

- **Sauna:** the app never suggests it, sets a number of times or reminds anyone, and never says that more is better. The research is mainly one study of Finnish men, and heat isn't safe for everyone, for example in pregnancy, with some heart conditions or after alcohol. The physician says if a safety line is needed before anyone outside the team.
- **Water goal:** the app never names an amount. Some people must drink less on their doctor's advice. The physician looks at this too.
- **Mindful minutes:** no claim that they treat or prevent anything. If these ticks ever count in Mood ("practice", scoring spec 6.10), "They never add or take away points" becomes untrue and must change first.
- No badge is ever shown to buddies without a new ruling.

Reused: `checkIn.extras.*`, `weeklyReview.value.days`, `home.rowA11yLabel`.

### Test IDs and checks

`home.extras`, `home.extras.<id>`, `me.extras`, `me.extras.everyDay`, `me.extras.saveError`.

1. No tick: no card. One tick: one badge, "1 day". The tick removed: no card.
2. The same Extra on 3 days: one badge, "3 days". The score doesn't change.
3. The 7th day after the tick: the badge is gone from Home and still in that past week.
4. Switch on: the row shows on a Wednesday. Off: not on Wednesday, but on Sunday.
5. The Sunday row and Home's question count don't change with the switch.
6. 360 wide at 200%, dark mode, and the screen reader order.
7. "A small adventure" is the last chip (`checkIn.extras.option.adventure`). Ticked: the badge `home.extras.adventure`, "1 day", read as "A small adventure, 1 day". The score and Home's question count don't change.
8. All seven ticked: 3, 3 and 1 at 100%, on 360 and 390 wide; one under the other at 150% and 200%. At 130% on 360 wide no name breaks inside a word.
9. The seven chips at 200% on 360 wide: each at least 48 high, nothing cut, nothing wider than the row.

## Acceptance
- At default text, on a 390 x 844 pt iPhone and a 360 x 800 dp Android phone, on normal day, review day (including review day in the baseline week) and day 1: items 1-4 fit the first screen in full, and the focus card's title ("This week's focus · Activity") is fully visible above the fold.
- The Today card shows "Finish check-in" whenever the check-in is partly answered, and the Check-in row reopens the check-in after Done.
- No score number appears anywhere on Home (including the screen reader label) when fewer than 6 areas are measured or score consent is off.
- At 200% text, "Start check-in" is fully visible on the first screen, on normal day, review day and day 1, on a 390 x 844 pt iPhone and a 360 x 800 dp Android phone (including 3-button navigation, 648 dp). "Snap or say a meal" may sit on the fold.
- At 200% text, no text on Home is truncated or cut by an ellipsis.
- No pillar points are visible on Home.
- Every level label has a word; no red anywhere on Home.
- All states above have a designed frame in Figma, including the large-text layout.

## Team decisions

> **Kataoka, 29 Nov 2026: large-text Home layout accepted, with small changes.**
> - Halimat's fit check ([wireframes README](wireframes/README.md), frames H7-H14) shows the old rule fails PRD F2 at 200% on both phone sizes: "Start check-in" lands around 900-980 pt. Her recommended layout passes with about 70-110 pt to spare, so we take it.
> - Changes to her proposal: the status line (baseline, building, scoring updated) always stays on the card and wraps; the screen reader label keeps "X of 11 areas measured"; the done message takes the buttons' place; the offline note stays; the acceptance rule adds 3-button Android navigation (648 dp), where her measurements still leave about 48 dp.
> - Moving the review card below Today happens at large text only. It is a reflow for accessibility, like the PRD F2 rule that already lets the focus card move below at 200%; the default order from founder decision 22 is unchanged.
> - Her default-text recommendations 1 and 2 (the focus card only partly visible on review day and on 360-wide Android) were sent to the founder first, because founder decision 22 puts the focus card on the first screen. Settled below.

> **Kataoka, 29 Nov 2026: focus card on the first screen means "starts there, title visible"** (reading of founder decision 22; shared with the founder, not overruled).
> - Decision 22 is met when the focus card **starts** on the first screen with its title visible. The progress bar and "3 of 5 days" may continue below the fold. This takes Halimat's recommendations 1 and 2 and adds the 360 x 800 dp Android phone to the default-text rule.
> - Why: on review day the review card is the day's one new thing, and the peeking focus card shows there is more to scroll. Her frames H3, H4 and H6 show that requiring the whole card would push the review card or Today off the first screen.
> - Halimat: re-check H3, H4, H6 and L1 (Azerbaijani, where the focus card falls mostly below the fold) against the title-visible rule and give the score-display priority table this week.

> **Founder decision 34, 29 Nov 2026: "Start check-in" and "Snap or say a meal" side by side.** Halimat's 4.2 is accepted as written: half width each at default text, primary at the start side; stacked at 150% and up and when the card is narrower than 288 pt. Closes open question 1. Sulaman builds it with the Home score card this week; Malik's Maestro flows check both buttons on 390 x 844 and 360 x 800.

> **Kataoka, 29 Nov 2026: third round (Home)**
> - **Day 1 from onboarding:** mood and drinks answered on onboarding screen 8 are day 1's check-in answers, so the Today card on day 1 counts only the cards still unanswered ("1 question left", "Finish check-in") ([onboarding T9](onboarding.md#team-decisions)).
> - **Morning rule per card:** the Check-in row's count follows the cards shown right now, and in the morning each day card is checked on its own ([daily check-in 4.3](daily-check-in.md#43-which-day-each-card-records)): if yesterday's Food is answered but yesterday's Alcohol isn't, the count includes "Alcohol yesterday" and not Food.

> **Kataoka, 29 Nov 2026: Family tab name.** AZ "Yaxınlar", JA 「家族」. AZ "Yaxınlar" covers friends as well as family; JA 「つながり」 is dropped because it clashes with the group name 「こころとつながり」 (G22). Glossary G37 is updated; Sulaman updates `ja.ts` (today 「つながり」), the pinned value in `PlaceholderScreen.test.tsx` and the Maestro language flow, and Seima confirms it in native review batch 2.
