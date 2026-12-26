# Score display rules

| | |
|---|---|
| Status | 22 Dec 2026 (Halimat): H1, H13, H15 and open point 5 match the [Family build spec](family.md) (F10). 19 Dec 2026 (Halimat, #424): "See why" split between rows 7 and 8. Draft 0.2, 29 Nov 2026 (Halimat). Adds the [whole-Home priority table](#whole-home-which-state-wins). H15 confirmed by Kataoka (open point 5). Needs sign-off from Kataoka (scope), Seima (copy), Dr. Fatima (row H1, consent off) and the tech lead (rows 6 and 7) |
| Related | [Home spec](home-and-pillars.md), [onboarding screen 8](onboarding.md#screen-8-first-check-in-and-first-score), [weekly review](weekly-review.md), [scoring spec 3, 8, 10](../scoring/scoring-spec.md), [wireframes](wireframes/index.html) |

The score card has three parts: the **ring** (number, or "X of 11" when there is no number), the **label** ("Your score"), and **one status line** under it. Several rules want that status line at once. This page says which rule wins.

## How to use the table

1. Go down the table from the top. **The first row whose condition is true sets the ring and the status line.** Lower rows don't apply.
2. Row 5 (review day) never changes the score card. It only adds the review card, so check it as well as the row that won.
3. There is only ever one status line. Never stack two (for example, "Building your baseline" and "Scoring updated" together).

Definitions:
- **Areas measured:** pillars measured under scoring spec section 3 (0-11).
- **Baseline day N:** day 1 is the onboarding day. After "Delete my health information", day 1 is the day after the erase day (the first day scores are stored again), or the onboarding day if that is later. If a daily score is stored for an earlier day, that day is day 1 instead (for example, today's score on the erase day, or an older score pulled from the account after a reinstall). Days with no stored score never move day 1 later. A phone that is signed in waits for its first sync before it shows the baseline line (the number shows; no status line shows until then, offline too), because after a reinstall or on a second phone the onboarding day is not known until then; a phone that is not signed in never waits. Day 8 is the first day a trend can show. Known limit (Version 1): if the score first shows a number some days after onboarding or an erase, the count still starts on the onboarding day or the day after the erase. So the baseline line may start at a later day (for example, "day 4 of 7"), or not show at all and go straight to row 4b.
- **Trend:** the current score minus the last completed weekly score (snapshot at the end of the user's review day), as in scoring spec section 8.

## Decision table

| # | Condition (first true row wins) | Ring | Status line (trend) | Example copy (English) | Screen reader |
|---|---|---|---|---|---|
| 1 | **Onboarding first-score reveal** (screen 8, part 2), 6 or more areas | Number, with "out of 100". Label reads "Your starting score". Count-up animation of about 1 s; none with reduced motion | No trend. One sentence under the card sets expectations | "Your starting score · 7 of 11 areas measured" / "This is where you start. Over the next 7 days we'll build your baseline." | "Your starting score, 64 out of 100. 7 of 11 areas measured." |
| 1b | **Onboarding first-score reveal**, fewer than 6 areas | Segmented ring, 11 segments, X filled, "X of 11" inside. No number | No trend | "Building your score · 5 of 11 areas measured" / "Add 1 more area to see your number. Areas you haven't added don't lower your score." | "Score not shown yet. 5 of 11 areas measured. Add 1 more area to see your score." |
| 2 | **Fewer than 6 areas measured** (Home, any day) | Segmented ring "X of 11". No number | Replaced by the building line. Whole card opens Areas to add | "Building your score · add 1 more area" (plural: "add 2 more areas") | "Your score is not shown yet. 5 of 11 areas measured. Add 1 more area to see your score." |
| 2b | **Dropped below 6 areas after having a number** (for example, no step data for 4+ days removes Activity) | Same as row 2. The baseline day count is kept, not restarted | Same as row 2 | "Building your score · add 1 more area". Steps row in Today: "No step data · Check settings" | Same as row 2 |
| 3 | **Day 1** (baseline day 1, 6+ areas). A special case of row 4, listed so nobody builds it twice | Number | Baseline line, day 1 | "Building your baseline · day 1 of 7" | "Your score: 64 out of 100. Building your baseline, day 1 of 7." |
| 4 | **First 7 days** (baseline days 2-7, 6+ areas) | Number | Baseline line replaces the trend. No arrow | "Building your baseline · day 4 of 7" | "…Building your baseline, day 4 of 7." |
| 4b | **Day 8 or later but no earlier weekly score with a number** (rare: the number disappeared and came back, or the first review day was skipped by row 2) | Number | Waiting line, no arrow | "First comparison after your review on Sunday" | "…First comparison after your review on Sunday." |
| 5 | **Review day** (until the review is opened), from onboarding day 3 (open point 1). Applies on top of whichever row won | Unchanged | Unchanged: it follows the winning row. In week 1 that is still the baseline line, and the review's step 1 says "Your first week · here's your baseline" with no trend | Review card: "Your weekly review is ready · about 1 minute". Default text: directly under the score card. Large text (150% and up): directly after the Today card | Review card: "Your weekly review is ready, about 1 minute. Button." |
| 6 | **Scoring config updated** and it changed this user's score by 1 or more, within 7 days of the update | Number (recalculated with the new version) | "Scoring updated" line replaces the trend for 7 days. "See what changed" opens How your score works → What changed this week. If the update did not change the user's score, skip this row | "Scoring updated · See what changed" | "…Scoring updated. See what changed, link." |
| 7 | **Normal**, after row 6 ends | Number | Neutral trend vs the last weekly score. After a config change, the trend compares with last week **recalculated under the new version**, so the change itself never shows as a rise or fall (old snapshots keep their own version for history) | Up: "3 higher than last week" · Same: "Same as last week" · Down: "2 lower than last week · See why". **"See why" here (a fall with no area added or paused) opens [Why my score moved](why-score-moved.md)**, its own pushed screen (#424) | "Your score: 68 out of 100, 3 higher than last week." |
| 8 | **Normal, and an area was added or paused since last week** (measured today and not in the last weekly score, or the other way round) | Number | Normal trend (row 7), and "See why" shows in **both** directions, because the jump comes from the area, not from habits. **"See why" here opens How your score works at `?section=whatChanged`** (What changed this week, [pillar detail 14.4](pillar-detail.md#144-what-changed-this-week)), which lists "Now counted in your score: {area}." or "Not counted in your score right now: {area}. …" (#424). Row 8 wins over row 7 when both are true | "4 higher than last week · See why" | "…4 higher than last week. See why, link." |

### Too few areas that count at once (26 Dec 2026)

Rows 1b, 2 and 2b say "add {missing} more" only when at least {missing} items that count at once are left ([Areas to add A1](home-and-pillars.md#a1-what-counts-as-an-item)). Otherwise the promise would be untrue, and these words show:

| Where | Shows | Screen reader |
|---|---|---|
| Home | "Building your score · your check-ins and weekly review can add areas" (`home.score.buildingHome`, exists, signed 25 Dec), also with 0 areas | `home.score.a11y.buildingHome`; 0 areas: `home.score.a11y.buildingHomeNone` (both exist) |
| Weekly review step 1, Why my score moved | "Building your score · 5 of 11 areas measured" (`home.score.buildingMeasured`), in place of `home.score.building` | "Your score is not shown yet. 5 of 11 areas measured." (`home.score.a11y.buildingMeasured`) |
| First-score screen in setup | The same line, in place of `onboarding.firstScore.buildingLine`; under it "Areas you haven't added don't lower your score." (`pillar.detail.addHelper`), in place of `buildingHint` | The same label |
| 0 areas measured, on these three screens (not Home) | "Building your score" (`onboarding.firstScore.buildingLine`), never "0 of 11" | "Your score is not shown yet." (`home.score.a11y.buildingMeasuredNone`) |

With enough items that count at once, Home says "add {missing} more" like the other screens (`home.score.building`), once Areas to add is built. The card opens Areas to add in both cases. All four places read one shared function.

## Rules that hold in every row

- No colour for direction or value: the ring is one neutral colour; the arrow is grey. No red anywhere.
- No bare minus sign. "2 lower", never "−2".
- "—" and "X of 11" are never shown as 0 or as a percentage.
- Missed days don't change the status line. They change the greeting only ("Welcome back, Leyla").
- In row 1 and rows 3-8, "X of 11 areas" sits on the score card's third line at default text ("8 of 11 areas · How it works"). At large text that line shrinks to "How it works" (see the [wireframes README](wireframes/README.md)).
- Copy above is English draft. Seima owns the final strings and the Azerbaijani and Japanese versions; the singular and plural forms in row 2 need separate keys in all three languages.

## Trend icon (rows 7 and 8)

21 Dec 2026 (Halimat, RF-113 item 10). One set of three arrows, used wherever the trend line shows: Home's score card, weekly review step 1 and Why your score moved.

| Trend | Icon (Ionicons, already in the app) | Words beside it |
|---|---|---|
| Higher | `arrow-up` | "3 higher than last week" |
| Same | **`arrow-forward`** (a flat arrow pointing to the end side) | "Same as last week" |
| Lower | `arrow-down` | "2 lower than last week" |

- **Why not the minus (`remove`):** a minus reads as "lower" or "less". It breaks the "no bare minus" rule above, and the app's steppers already use the same minus for "Less". A flat arrow is the usual "steady" mark (also in Japanese, where → is used for "no change"), and it matches the other two arrows, so the three read as one set.
- **Colour:** `secondaryText` (grey) for all three. Never accent, green or red. Grey also keeps it from looking like a link, since links use the accent colour.
- **Size:** 18 pt at default text, growing with the text up to the same cap, top-aligned with the status line's first line. Same as the up and down arrows.
- **Never meaning alone:** the words always carry the meaning; the icon only repeats them. It is hidden from screen readers, which read the words ("Same as last week."). No new strings.
- **Left to right in all three languages**, so the arrow always points right. If a right-to-left language is ever added, mirror it.

## Precedence at a glance

Onboarding reveal (1) → fewer than 6 areas (2) → baseline week, including day 1 (3, 4) → no earlier weekly score (4b) → scoring updated (6) → normal trend (7, 8). Review day (5) sits beside all of these: it adds a card and never touches the score card.

## Whole Home: which state wins

The table above only decides the score card's status line. Many other states can be true at once on Home: review day, check-in done, offline, missing or out-of-date data, quit mode, large text, consent off, and what a buddy sees. This section decides all of them.

### Slots

Home is split into **slots**. Each slot shows one state at a time.

| Slot | What it holds |
|---|---|
| **A. Header** | A1 greeting line (with the date at default text) · A2 one note line under it |
| **B. Score card** | Ring, label, status line, third line ("8 of 11 areas · How it works") |
| **C. Review card** | The weekly review card, or nothing |
| **D. Today card** | D1 rows (Check-in, Sleep, Steps) · D2 button area ("Start check-in" or the done message) · D3 "Snap or say a meal" |
| **E. Focus card** | This week's focus |
| **F. Below the fold** | Your areas, Health numbers row, Areas to add, Family card, Extras |

### Priority table

Read from the top. **A state owns the slots in its "Owns" column. If two states want the same slot, the one higher in the table (lower H number) wins that slot.** States that own different slots all show together.

| # | State (when it is true) | Owns | Shown | Hidden or replaced | Shows alongside |
|---|---|---|---|---|---|
| H1 | **Score consent off.** The user never ticked the onboarding screen 3 consent for calculating the score, or withdrew it in Me → Privacy ([compliance 3.3](../compliance/compliance.md#33-consent-matrix)) | B, C, E, D's Sleep and Steps rows, and F's Your areas, Health numbers row and Areas to add | Score card: plain ring outline, no number, no segments. Label "Your score". Status line "Your score is off · Turn it on" (opens the consent screen, then returns to Home). Third line "How it works". Screen reader: "Your score is off. Turn it on, button." | Number, every status-line row (1-8), review card, focus card, area levels, Health numbers row, Areas to add, **and Today's Sleep and Steps rows** (Dr. Fatima, F6, 1 Dec 2026: no health values on Home without this consent). No reminder card or nag beyond the one status line | A, D's check-in row and Snap or say (check-in still works, as [onboarding screen 3](onboarding.md#screen-3-your-data-your-choice) promises; see open point 4), Family card (it works as usual, but nothing of mine is shared: turning health information off turns every sharing item off, and turning it on again restarts none), Extras, large text |
| H1, paused | **Score paused** (RF-156): the last answer to the health agreement is a "yes" that no longer counts, because the country or the agreement changed, or this app is too old for the new one. Never after a "no" or with no answer | As H1 | As H1, with the status line "Your score is paused · See why" (opens the health agreement screen, which says why, then returns to Home). Screen reader: "Your score is paused. See why, button." Off and paused: the last part of the line ("Turn it on", "See why") looks like a link, and the whole card is the button ([Home 3.2](home-and-pillars.md#3-score-card-slot-b)). How your score works and Why your score moved show the same line as a link, with the same screen reader label (`home.score.a11y.off`, `home.score.a11y.paused`), then "link" | As H1 | As H1 |
| H2 | **Onboarding first-score reveal** (screen 8 only, not Home) | Screen 8 | Rows 1 and 1b above | Everything else: Home isn't shown yet | — |
| H3 | **Fewer than 6 areas measured**, including dropping below 6 after having a number | B ring and status line | Rows 2 and 2b above: segmented ring "X of 11", "Building your score · add 1 more area". Whole card opens Areas to add | Number, trend, baseline line, waiting line, "Scoring updated", "See why" | A, C (from onboarding day 3), D, E (if a focus was chosen), F |
| H4 | **Baseline days 1-7** (6+ areas) | B status line | Rows 3 and 4 above: "Building your baseline · day 4 of 7" | Trend arrow, waiting line, "Scoring updated" (a config change in these days is still listed in How your score works → What changed this week) | All other slots |
| H5 | **Day 8+, no earlier weekly score** | B status line | Row 4b above | Trend, "Scoring updated" | All other slots |
| H6 | **Scoring updated** and it changed this user's score by 1 or more, within 7 days | B status line | Row 6 above | Trend | All other slots |
| H7 | **Normal**, including an area added or dropped since last week | B status line | Rows 7 and 8 above | — | All other slots |
| H8 | **Review day**, from onboarding day 3, until the review is saved ("Save my week") or the review window ends (team decision K1, 30 Nov 2026, [weekly review](weekly-review.md#team-decisions)) | C | "Your weekly review is ready · about 1 minute"; once opened and not saved, "Finish your weekly review". Default text: under the score card. Large text: after the Today card | — | Everything, including check-in done (both show, never merged) |
| H9 | **Check-in done today** | D2 | "All done for today. See you tomorrow." in place of "Start check-in". Check-in row reads "Done" with a tick | "Start check-in" | D3 "Snap or say a meal" stays; card order stays the same |
| H10 | **Missing or out-of-date data** (see the rules under this table) | D1 rows, F rows | Steps not in yet today: "Steps · not in yet". No steps for 4+ days: "No step data · Check settings". Sleep not in: "Confirm in check-in". An expired input (for example a blood pressure reading older than 12 months): the area shows "—" and comes back as an Areas to add suggestion | Never a warning, badge, "out of date" label, amber or red. The score itself is never marked as old | Everything. It can change B only through H3 (an area drops and fewer than 6 are left) or row 8 ("See why" in both directions) |
| H11 | **Quit mode** | F Smoke-free row; D1 Check-in row count | "Quit plan · day 12" on the Smoke-free row. Check-in row "4 questions" (Card E added) | The Smoke-free level word | Everything. A slip never changes the status line or adds a Home message |
| H12 | **Away 3+ days** | A1 | "Welcome back, Leyla" | The time-of-day greeting. Never any missed-days or streak text | Everything. The status line follows B's own rows |
| H13 | **Offline** | A2 | "Offline · will sync", one short line, at every text size | Nothing. The score card is unchanged (all scoring is on the phone) | Everything. "Snap or say a meal" stays visible; the Snap or say screen explains that photo and voice need internet ([snap-confirm 7](snap-confirm.md#7-states)). The Family card keeps the shared values it has read since the app was opened, until 04:00. They are held in memory only: after a restart offline, the card has names, invites and received cheers, no shared values. Cheer is sent when the phone is back online |
| H14 | **Large text** (150% and up) | Layout only | The [large-text layout](home-and-pillars.md#large-text-layout-150-and-up): review card after Today; buttons under the Today title; focus card below the fold | The date (A1) and the "X of 11 areas" part of the third line (it stays in the screen reader label, How your score works and Areas to add) | Every state above. Large text moves things; it never removes a state's message |
| H15 | **Someone else's shared score** (a buddy's row on the Family tab or the Family card) | That buddy's row only, never the user's own Home | Only if the buddy turned on "Score" for this user in What I share, and has a score from the last 7 days: "Score 68". Otherwise no score and no text about it, whatever the reason. Version 1 never shows "Building a score" for a buddy: the server can't tell it from "not shared". Screen reader: "Murad's score, 68 out of 100" | Always hidden for buddies: trend, baseline line, "Scoring updated", "See why", area count, levels, review status. If the buddy's health information is off, nothing is shared at all: only their name and "Cheer". If only Score is off, their other shared items still show | — |
| H16 | **On someone's family plan** | Nothing | Home is exactly the same as for any other user | The plan never appears on Home (it lives in Me → Plan and family) | — |
| H17 | **App lock on** | App switcher preview | A blank preview with only [the はれ logo](brand/hale/README.md) | All Home content in the switcher | Home after unlock follows this table unchanged |

### Rules for ties

1. **One state per slot.** The lower H number wins. The losing state isn't stacked, queued or shown in small text. It shows again by itself once the winning state ends.
2. **Different slots combine.** For example, a user can see "Welcome back, Leyla", "Offline · will sync", "Building your baseline · day 5 of 7", the review card and "All done for today." at the same time. All of them are correct.
3. **Header: at most two lines.** A1 is "Welcome back" (H12) or the time-of-day greeting. A2 is the offline note (H13). Below 150% text, the date with the logo at its end stands between them ([Home 2](home-and-pillars.md#2-header-slot-a)); it isn't a state and never gives way. Nothing else ever goes in the header.
4. **Inside the score card, the decision table above decides**, except that H1 (consent off) beats every row of it.
5. **Two score changes in the same week** (for example a scoring update and a new area): the status line follows the higher row (row 6), and How your score works → What changed this week lists both.
6. **First screen at default text is a budget, not a list of extras.** Order: header → score card → review card (H8) → Today → focus card. When several states make cards taller (two header lines, a 2-line status line, the review card), cards move down; none is removed. The rules, in order: "Start check-in" (or the done message) must be on the first screen; then the focus card must **start on the first screen with its title visible** (Kataoka, 29 Nov 2026), on 390 x 844 and 360 x 800. If a combination breaks the second rule, that's a layout bug for me to fix (for example by shortening the review card), never a reason to drop a state.
7. **Large text moves, never removes.** Only the date and the "X of 11 areas" part of the third line leave Home at large text, and both stay available elsewhere.
8. **Nothing changes under the user's eyes.** States are worked out when Home appears (app open, return from another screen or from the background) and right after the user saves something (check-in, meal log, reading). A state that becomes true at midnight while Home is open shows the next time Home appears. No card slides in on a timer.
9. **The user's own action wins over the calendar.** If the user finishes the check-in on review day, both H8 and H9 show. If they save the review ("Save my week"), the review card leaves Home for the day, whatever else is true. Opening it without saving changes the card to "Finish your weekly review" (team decision K1, 30 Nov 2026).
10. **Consent back on.** When the user turns the score consent back on, the card follows rows 2-8 as usual. The baseline (day 1) only starts again if the score had never shown a number.

### What counts as missing or out-of-date data (H10)

- **Steps or sleep not in yet today** (Apple Health or Health Connect hasn't sent today's data): the row says "not in yet" or "Confirm in check-in". This isn't a problem state; it's normal in the morning.
- **No steps for 4 or more days:** Activity becomes unmeasured ([scoring spec 10](../scoring/scoring-spec.md#10-edge-cases)). The Steps row shows "No step data · Check settings".
- **An input passes its "valid for" time** ([scoring spec 5](../scoring/scoring-spec.md#5-data-freshness)): the component becomes unmeasured, never zero. On Home the area shows "—" if nothing else in it is measured, and Areas to add offers it again with a neutral line ("Blood pressure · add a reading from the last 12 months"). Strings need Seima.
- **The score itself is never stale.** It is recalculated on the phone on every app open ([scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history)). While that runs (under 1 second), the last number is shown without animation, then updated in place.

## Open points

1. **Review day in baseline days 1-2. Decided (Kataoka, 29 Nov 2026), with one change:** the count uses days since onboarding, not baseline days, so users with fewer than 6 areas are covered too. If the review day is onboarding day 1 or 2, there is no review that week, no review card and no reminder. From day 3 the review runs, inside the baseline week too. What the first review shows is in [weekly review: First review and baseline days](weekly-review.md#first-review-and-baseline-days).
2. **Row 7 recalculation.** It assumes the engine can re-run last week's raw inputs (stored on the device) under a new config version. Needs the tech lead. If it can't, the fallback is to keep the row 6 line until two weekly scores exist under the new version (up to 14 days).
3. **Row 2b.** The scoring spec hides the number below 6 areas. Losing the number because a watch stopped syncing may feel like a penalty. We should test it with users. The alternative is to keep showing the last number with "Steps paused", but that conflicts with the spec.
4. **H1, check-in with consent off.** Onboarding screen 3 says the check-in still works without the score consent. But check-in answers (mood, drinks) are health data, and compliance 3.3 says withdrawing consent stops processing. Dr. Fatima: may the app keep check-in answers on the phone only (not scored, not synced) without that consent, or should the Today card also be replaced by "Your score is off · Turn it on"? Until she answers, build H1 as written and keep the answers on the phone only.
5. **H15, what a buddy sees. Confirmed (team decision, Kataoka, 29 Nov 2026):** a buddy sees only the score number, as row H15 says. No trend, baseline line, "See why", area count, levels or review status. Also in [PRD F10](../product/prd.md#f10-buddy-p1). **Changed 22 Dec 2026** ([stories K12](../product/stories/family.md#kataokas-decisions)): "Building a score" is dropped for buddies; no score shows instead. The [Family build spec](family.md) follows this row.
