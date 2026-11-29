# Home, pillars and Progress

| | |
|---|---|
| Goal | Show where the user stands and what to do next, calmly |
| Related | [PRD F2, F8, F12](../product/prd.md), [scoring spec 3, 7, 8, 9](../scoring/scoring-spec.md), [home-screen review](../research/expert-reviews/ux-home-screen-review.md) |

## Home

Scrollable, about two screens. At default text, on a 390 x 844 pt iPhone and a 360 x 800 dp Android phone, the first screen shows items 1-4 in full without scrolling, and item 5 (this week's focus) **starts on the first screen with at least its title visible**; the rest of the focus card may continue below the fold (team decision, 29 Nov).

### First screen
1. **Header:** "Good evening, Leyla" and the date. After 3 or more days away: "Welcome back, Leyla". No bell icon.
2. **Score card:** score ring (number out of 100) + "To-the-100 score" + trend line + "How it works" link. Whole card taps to "How your score works".
   - Trend line: "3 higher than last week" / "Same as last week" / "2 lower than last week · See why" (See why opens Progress → Why my score moved). No colour for direction beyond a neutral arrow icon.
   - First 7 days: "Building your baseline · day 3 of 7".
   - Fewer than 6 areas measured: no number; ring shows "X of 11" and the text "Building your score · add 2 more areas".
   - When more than one of these applies, [score display rules](score-display-rules.md) says which line wins.
3. **Weekly review card** (review day until done, from onboarding day 3; see [weekly review](weekly-review.md#first-review-and-baseline-days)): "Your weekly review is ready · about 1 minute". Taps into the review. At large text it moves below Today.
4. **Today card:**
   - Rows: Check-in (3 questions / Done) · Sleep (7 h 10 min, or "Confirm in check-in") · Steps (6,240 / 8,000).
   - Primary button: "Start check-in" (hidden when done; replaced by "All done for today. See you tomorrow.").
   - Secondary full-width button: "Snap or say a meal".
5. **This week's focus card:** "This week's focus · Activity", the action ("Walk 20 minutes after lunch"), progress bar and "3 of 5 days". Tap opens the focus detail with "Change focus".

### Below the fold
6. **Your areas:** heading, then three group cards: Physical (Activity, Fitness and strength, Sleep, Body) · Daily habits (Food, Smoke-free, Alcohol) · Mind and people (Mood, Family and friends, Purpose). Each pillar row: name + level label (Getting started / Good / Great) or "—". Current smokers: "Quit plan →" on Smoke-free. Rows open pillar detail.
7. **Health numbers row card:** "Blood pressure ✓ · Sugar — · Cholesterol —". Opens the Health numbers detail.
8. **Areas to add card:** "Areas to add · 3 left", one suggestion at a time ("Blood pressure · A pharmacy reading takes 2 minutes"), "Areas you haven't added don't lower your score.", buttons "Add a reading" and "Not now" (shows the next suggestion; dismissed items return after 14 days). Hidden when nothing is missing.
9. **Family card:** up to two updates ("Mum reached her step goal" + Cheer). No buddy: "Health habits stick better with someone you know." + "Invite a buddy" (from day 3).
10. **Extras this week:** icons with counts. Hidden when none.

### States
| State | What changes |
|---|---|
| Day 1 | Baseline line; Areas to add first suggestion from onboarding main focus |
| No check-in yet today | Today shows "Start check-in" |
| All done | Today shows the done message; card order stays the same for predictability |
| Missed 3+ days | "Welcome back"; no lost-streak messages |
| No step data 4+ days | Steps row: "No step data · Check settings" link |
| Review day | Review card under the score |
| Quit mode | Smoke-free row shows "Quit plan · day 12" |
| Offline | Small "Offline · will sync" under the header |
| Large text (150% and up) | Large-text layout below |
| Score consent off | "Your score is off · Turn it on" on the score card; review, focus and area cards hidden ([score display rules H1](score-display-rules.md#priority-table)) |
| Several of these at once | [Score display rules: Whole Home](score-display-rules.md#whole-home-which-state-wins) |

### Large-text layout (150% and up)
Applies at iOS accessibility sizes AX1 and up and Android font scale 1.5 and up. Below that, the default layout is used.

1. **Header:** greeting only ("Good evening, Leyla" or "Welcome back, Leyla"). The date is hidden. The offline note stays, as one short line.
2. **Score card:** ring above the text, not beside it. The number is at least 44 pt, with "out of 100" beside the ring. Then "To-the-100 score", then the one status line from [score display rules](score-display-rules.md) (it wraps, never truncates). The third line is "How it works" only; "X of 11 areas measured" moves to How your score works and Areas to add. The screen reader label does not change.
3. **Today card:** "Start check-in" and "Snap or say a meal" sit directly under the "Today" title; the rows (Check-in, Sleep, Steps) follow. When check-in is done, the done message takes the button's place.
4. **Weekly review card** (review day): directly after the Today card, not above it.
5. **Focus card and everything else:** below the fold, in the same order as at default text.
6. **Wrapping:** every row wraps; nothing truncates and nothing uses an ellipsis. Level labels move to their own line, end-aligned, when they don't fit beside the area name. Cards stay one column.

## How your score works
- Title "How your score works".
- Paragraph: "Your score adds up 11 habit areas linked to a longer, healthier life. Each area has points based on research."
- Groups with maximum points (Physical 39 · Daily habits 34 · Mind and people 17 · Health numbers 10), each expandable to its pillars and points.
- "X of 11 areas measured. Areas you haven't added don't lower your score; your score is worked out from the areas you have."
- Links: "Full method and sources" (public methodology page, generated from the scoring config) · "What changed this week".
- Footer: "A habits score, not a medical test."

## Pillar detail
Order (next step first, numbers last):
1. Back link, pillar name, level label (or "Not added yet").
2. Mood only: "Need help?" button at the very top.
3. **Your next step card:** one action ("Add one strength session this week") + primary "Make it my focus" (or "Add now" if not measured).
4. **What counts:** 2-3 plain lines ("Steps each day · Active minutes · Time sitting").
5. **This week:** a small chart or list of the inputs (for example daily steps for 7 days); no targets shown in red.
6. Small text: "11 of 15 points" · "From: phone steps and your check-ins · updated today" · "Why this matters · sources".
7. Smoke-free for current smokers: replaces sections 3-5 with the quit plan entry ("Start a quit plan" / "Not now").
8. Health numbers detail: three rows (blood pressure, sugar, cholesterol) each with the last date entered, "In my doctor's target range: Yes / No / Not sure", and "Add a reading" (number pad, voice or lab photo). No interpretation text.

## Areas to add flows
Each missing item opens the shortest possible input:
| Item | Input |
|---|---|
| Blood pressure, sugar, cholesterol | Number pad or voice or "Scan a lab report"; then "In my doctor's target range?" |
| Weight | Number pad (or smart scale connect) |
| Waist | Illustration of where to measure + number pad |
| Purpose | Two statements, 4 answers each |
| Close people, groups | One question each |
| Steps or sleep | Help connecting Health / checking settings |

## Progress tab
1. **Score history:** line chart, toggle 8 weeks / 6 months / 1 year. Points are weekly scores. Area changes (new area added, scoring update) marked with a small dot and label.
2. **Why my score moved:** this week vs last week, the two biggest pillar changes ("+2 Activity · +1 Sleep"), plus notes like "New area added: Health numbers".
3. **Past weekly reviews:** list by week; each opens the summary and the focus chosen.
4. Empty (first week): "Your progress appears after your first full week."

## Acceptance
- At default text, on a 390 x 844 pt iPhone and a 360 x 800 dp Android phone, on normal day, review day and day 1: items 1-4 fit the first screen in full, and the focus card's title ("This week's focus · Activity") is fully visible above the fold.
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

> **Kataoka, 29 Nov 2026: Family tab name.** AZ "Yaxınlar", JA 「家族」. AZ "Yaxınlar" covers friends as well as family; JA 「つながり」 is dropped because it clashes with the group name 「こころとつながり」 (G22). Glossary G37 is updated; Sulaman updates `ja.ts` (today 「つながり」), the pinned value in `PlaceholderScreen.test.tsx` and the Maestro language flow, and Seima confirms it in native review batch 2.
