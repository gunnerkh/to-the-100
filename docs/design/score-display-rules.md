# Score display rules

| | |
|---|---|
| Status | Draft 0.1, 28 Nov 2026 (Halimat). Needs sign-off from Kataoka (scope), Seima (copy) and the tech lead (rows 6 and 7) |
| Related | [Home spec](home-and-pillars.md), [onboarding screen 8](onboarding.md#screen-8-first-check-in-and-first-score), [weekly review](weekly-review.md), [scoring spec 3, 8, 10](../scoring/scoring-spec.md), [wireframes](wireframes/index.html) |

The score card has three parts: the **ring** (number, or "X of 11" when there is no number), the **label** ("To-the-100 score"), and **one status line** under it. Several rules want that status line at once. This page says which rule wins.

## How to use the table

1. Go down the table from the top. **The first row whose condition is true sets the ring and the status line.** Lower rows don't apply.
2. Row 5 (review day) never changes the score card. It only adds the review card, so check it as well as the row that won.
3. There is only ever one status line. Never stack two (for example, "Building your baseline" and "Scoring updated" together).

Definitions:
- **Areas measured:** pillars measured under scoring spec section 3 (0-11).
- **Baseline day N:** day 1 is the local date the score **first showed a number** (usually the onboarding day). Day 8 is the first day a trend can show. If a user only reaches 6 areas on day 10 after onboarding, their baseline starts then.
- **Trend:** the current score minus the last completed weekly score (snapshot at the end of the user's review day), as in scoring spec section 8.

## Decision table

| # | Condition (first true row wins) | Ring | Status line (trend) | Example copy (English) | Screen reader |
|---|---|---|---|---|---|
| 1 | **Onboarding first-score reveal** (screen 8, part 2), 6 or more areas | Number, with "out of 100". Label reads "Your starting score". Count-up animation of about 1 s; none with reduced motion | No trend. One sentence under the card sets expectations | "Your starting score · 7 of 11 areas measured" / "This is where you start. Over the next 7 days we'll build your baseline." | "Your starting score, 64 out of 100. 7 of 11 areas measured." |
| 1b | **Onboarding first-score reveal**, fewer than 6 areas | Segmented ring, 11 segments, X filled, "X of 11" inside. No number | No trend | "Building your score · 5 of 11 areas measured" / "Add 1 more area to see your number. Areas you haven't added don't lower your score." | "Score not shown yet. 5 of 11 areas measured. Add 1 more area to see your score." |
| 2 | **Fewer than 6 areas measured** (Home, any day) | Segmented ring "X of 11". No number | Replaced by the building line. Whole card opens Areas to add | "Building your score · add 1 more area" (plural: "add 2 more areas") | "To-the-100 score not shown yet. 5 of 11 areas measured. Add 1 more area to see your score." |
| 2b | **Dropped below 6 areas after having a number** (for example, no step data for 4+ days removes Activity) | Same as row 2. The baseline day count is kept, not restarted | Same as row 2 | "Building your score · add 1 more area". Steps row in Today: "No step data · Check settings" | Same as row 2 |
| 3 | **Day 1** (baseline day 1, 6+ areas). A special case of row 4, listed so nobody builds it twice | Number | Baseline line, day 1 | "Building your baseline · day 1 of 7" | "To-the-100 score 64 out of 100. Building your baseline, day 1 of 7." |
| 4 | **First 7 days** (baseline days 2-7, 6+ areas) | Number | Baseline line replaces the trend. No arrow | "Building your baseline · day 4 of 7" | "…Building your baseline, day 4 of 7." |
| 4b | **Day 8 or later but no earlier weekly score with a number** (rare: the number disappeared and came back, or the first review day was skipped by row 2) | Number | Waiting line, no arrow | "First comparison after your review on Sunday" | "…First comparison after your review on Sunday." |
| 5 | **Review day** (until the review is opened), from onboarding day 3 (open point 1). Applies on top of whichever row won | Unchanged | Unchanged: it follows the winning row. In week 1 that is still the baseline line, and the review's step 1 says "Your first week · here's your baseline" with no trend | Review card: "Your weekly review is ready · about 1 minute". Default text: directly under the score card. Large text (150% and up): directly after the Today card | Review card: "Your weekly review is ready, about 1 minute. Button." |
| 6 | **Scoring config updated** and it changed this user's score by 1 or more, within 7 days of the update | Number (recalculated with the new version) | "Scoring updated" line replaces the trend for 7 days. "See what changed" opens How your score works → What changed this week. If the update did not change the user's score, skip this row | "Scoring updated · See what changed" | "…Scoring updated. See what changed, link." |
| 7 | **Normal**, after row 6 ends | Number | Neutral trend vs the last weekly score. After a config change, the trend compares with last week **recalculated under the new version**, so the change itself never shows as a rise or fall (old snapshots keep their own version for history) | Up: "3 higher than last week" · Same: "Same as last week" · Down: "2 lower than last week · See why" | "To-the-100 score 68 out of 100, 3 higher than last week." |
| 8 | **Normal, and an area was added or dropped since last week** | Number | Normal trend (row 7), and "See why" shows in **both** directions, because the jump comes from the new area, not from habits. Why my score moved leads with "New area added: Health numbers" | "4 higher than last week · See why" | "…4 higher than last week. See why, link." |

## Rules that hold in every row

- No colour for direction or value: the ring is one neutral colour; the arrow is grey. No red anywhere.
- No bare minus sign. "2 lower", never "−2".
- "—" and "X of 11" are never shown as 0 or as a percentage.
- Missed days don't change the status line. They change the greeting only ("Welcome back, Leyla").
- In row 1 and rows 3-8, "X of 11 areas" sits on the score card's third line at default text ("8 of 11 areas · How it works"). At large text that line shrinks to "How it works" (see the [wireframes README](wireframes/README.md)).
- Copy above is English draft. Seima owns the final strings and the Azerbaijani and Japanese versions; the singular and plural forms in row 2 need separate keys in all three languages.

## Precedence at a glance

Onboarding reveal (1) → fewer than 6 areas (2) → baseline week, including day 1 (3, 4) → no earlier weekly score (4b) → scoring updated (6) → normal trend (7, 8). Review day (5) sits beside all of these: it adds a card and never touches the score card.

## Open points

1. **Review day in baseline days 1-2. Decided (Kataoka, 29 Nov 2026), with one change:** the count uses days since onboarding, not baseline days, so users with fewer than 6 areas are covered too. If the review day is onboarding day 1 or 2, there is no review that week, no review card and no reminder. From day 3 the review runs, inside the baseline week too. What the first review shows is in [weekly review: First review and baseline days](weekly-review.md#first-review-and-baseline-days).
2. **Row 7 recalculation.** It assumes the engine can re-run last week's raw inputs (stored on the device) under a new config version. Needs the tech lead. If it can't, the fallback is to keep the row 6 line until two weekly scores exist under the new version (up to 14 days).
3. **Row 2b.** The scoring spec hides the number below 6 areas. Losing the number because a watch stopped syncing may feel like a penalty. We should test it with users. The alternative is to keep showing the last number with "Steps paused", but that conflicts with the spec.
