# Why my score moved

| | |
|---|---|
| Status | Draft 0.1, 19 Dec 2026 (Halimat, from the #424 review). For build after Hirao's scoring check (section 3.4) |
| Goal | When the score went down, say plainly which areas moved it, in words and small whole numbers, without blame |
| Entry points | Home score card "See why" in **row 7 only** (a fall with no area added or paused, [score display rules](score-display-rules.md#decision-table)); the same link on weekly review step 1 ([weekly review 4](weekly-review.md#4-step-1-your-week)); later the Progress tab row ([Home, pillars and Progress](home-and-pillars.md#progress-tab), PRD F12). Row 8 (an area added or paused) does **not** come here: its "See why" opens How your score works at `?section=whatChanged` ([pillar detail 14.4](pillar-detail.md#144-what-changed-this-week)) |
| Related | [Scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history), [snapshot plan](../architecture/rf-23-score-snapshots-plan.md), [pillar detail 8 (K1), 14.4, 19](pillar-detail.md), [score display rules](score-display-rules.md), [glossary](../process/glossary.md) (G03, G08), [string inventory 271-273, 575](../localisation/string-inventory.md), [e2e 3](../qa/e2e.md#3-test-id-convention) |
| Data | The stored `ScoreResult` Home shows (today), the last weekly score row (`score_snapshots` at the end of the last review day: `score`, `config_version`, `pillar_fractions`), the scoring config (weights, `releasedOn`), the content file (`scoreChanges`), profile (hide weight numbers, quit mode), score consent |
| Sign-off needed | Hirao (3.4, the point figures), Dr. Fatima (new strings, 3.3 exclusions), Seima (strings, AZ/JA), Kataoka (questions in section 12), Malik (sections 9 and 11) |

## 1. Rules this screen never breaks

1. **Same numbers as Home.** "Now" is the score Home shows; "last week" is the same weekly score row Home's trend uses. The trend line here is the Home line, word for word.
2. **The only place for a contribution figure.** K1 (founder, 30 Nov 2026, [pillar detail 8](pillar-detail.md#8-points-and-the-areas-share-of-the-score-slot-g)) keeps the area's share of today's total off area detail and says it "stays in Why my score moved, as changes only". So this screen shows **changes only** ("Activity · 2 higher"), never an area's share of today's total, never a list of all areas.
3. **Kind, never judging.** "higher" and "lower", never "lost", "dropped", "fell", "worse", "missed". No minus or plus signs.
4. **No colour and no icons**, except the grey trend arrow (the same one as Home, hidden from screen readers). No red, no green, no up and down arrows on the area lines, no bars, no chart.
5. **One thing at a time.** No primary button. Each area line opens that area's detail.
6. **Nothing changes under the user's eyes.** Everything is worked out when the screen opens.

## 2. Layout

Pushed screen without the tab bar, like How your score works ([pillar detail 2.2](pillar-detail.md#22-screen-type-and-back)). Back at the start side. One column. Order:

| # | Part | Content (English) | Key | Shown when |
|---|---|---|---|---|
| 1 | Title (heading) | Why your score moved | `progress.moved.title` (**C**, inventory 271, see 12 Q3) | Always |
| 2 | Summary | Line 1: "Your score now: 66". Line 2: "On your review day, Sunday 13 December: 68". Line 3: the Home trend line with the grey arrow: "2 lower than last week" (no "See why" here) | `progress.moved.now`, `progress.moved.then`, `home.score.trendDown` / `trendUp` / `trendSame` (**E**) | Number state (section 5) |
| 3 | What changed (heading + items) | Heading "What changed this week". Items as [pillar detail 14.4](pillar-detail.md#144-what-changed-this-week), same keys, same order: scoring update, then added areas, then paused areas, each in Home order | `scoreInfo.whatChanged`, `scoreInfo.change.updated`, `progress.moved.newArea`, `scoreInfo.change.paused` (**E**) | At least one item |
| 4 | What moved it most (heading + up to 2 lines) | Heading "What moved it most". Lines "Activity · 2 higher", "Sleep · 1 lower" | `progress.moved.biggestTitle`, `progress.moved.higher`, `progress.moved.lower` (**N**, split of inventory 272) | At least one area line (3.2) |
| 5 | Points note (secondary) | "Points out of 100, compared with your review day." | `progress.moved.pointsNote` (**N**) | With part 4 |
| 6 | Nothing explains it | "No one area moved by a whole point. Small changes in a few areas added up." | `progress.moved.small` (**N**, HW) | Section 4 |
| 7 | Link (48 pt) | How your score works | `scoreInfo.title` (**E**) | Always |
| 8 | Footer (secondary) | A habits score, not a medical test. | `scoreInfo.footer` (**E**) | Always |

- Date in line 2: weekday, day, long month in the app language (`Intl.DateTimeFormat`): "Sunday 13 December"; AZ "13 dekabr, bazar"; JA 「12月13日（日）」.
- Part 3 comes **before** part 4: an area added or paused explains more than small habit changes do. (From Home, row 8 sends those users to How your score works instead; part 3 shows here when the user arrives from row 7 with only a scoring update, or later from Progress.)
- Area lines in parts 3 and 4 are buttons (48 pt or more, full width, chevron at the end, decorative) to that area's detail. The scoring update line is plain text.

## 3. The area lines (part 4)

### 3.1 What the number is

For each area measured **both** today and in the last weekly score, the change in its points out of 100 since the review day (scoring spec 8, "Why my score moved"). Proposed calculation, for Hirao to check (3.4):

`change_p = 100 × weight_p × (fraction_p today − fraction_p on the review day) ÷ Σ weights of the areas measured today`

That is the scoring spec's contribution change with **one** denominator (today's). When the set of measured areas is the same, it is exactly the scoring spec figure. When an area was added or paused, it stops every other area from showing a change it didn't have (the reason K1 hides this figure elsewhere): that part of the move is explained by part 3 instead.

### 3.2 Which lines show

1. Round each `change_p` half away from zero to a whole number. Drop areas that round to 0.
2. Sort by size (ignoring direction), biggest first. Ties: Home order.
3. Skip the areas in 3.3.
4. Show the first **two**. Never more, never a total line. The two lines don't have to add up to the trend (other areas and rounding make up the rest), so the screen never says they do.

### 3.3 Areas never given a point line

- **Smoke-free** while the user is a current smoker or in a quit plan: area detail hides these points (K5, [pillar detail 11](pillar-detail.md#11-smoke-free)), so this screen does too. The next area takes its place. (12 Q5 for Dr. Fatima.)
- **Body** with "Hide weight numbers" on ([pillar detail 8](pillar-detail.md#8-points-and-the-areas-share-of-the-score-slot-g)).
- Areas added or paused since the review day (they are in part 3, with no number).

### 3.4 Hirao's scoring check (needed before build)

Yes, the point figures need Hirao. Open points:
1. **Denominator:** is the 3.1 formula (today's measured weights for both weeks) right, or do we keep the scoring spec's literal contribution change (each week's own denominator)? With the literal one, adding Health numbers makes Activity read "1 lower" when nothing about Activity changed.
2. **Weights after a scoring update:** the weekly row has `config_version` and `pillar_fractions`. Row 7 compares with last week **recalculated in memory** under the new version (snapshot plan, section 3). Can that recalculation give per-area fractions too, so part 4 uses the new version's fractions and weights for both weeks? If not, part 4 is hidden until the next weekly score under the new version (part 3 still lists the update).
3. **Rounding:** half away from zero on each area, as above. Confirm it matches the trend's own rounding, so the screen never shows "Activity · 3 lower" when the trend is "Same as last week" because of a rounding gap. If it can, we accept it (the lines are per area, the trend is the total) but Malik needs the rule for his test.
4. **Where it lives:** a pure function in `core-scoring`, for example `scoreMoves(today, weeklyRow, config)` → `{ added, paused, moves: [{ pillarId, change }] }`, unit-tested, so Home, the weekly review and this screen share it. Home's `areasChanged` flag (row 8) must come from the same `added`/`paused` lists.

## 4. When nothing explains the change

| Case | Shows |
|---|---|
| Trend is "Same as last week", no part 3 items, no area lines | Summary only. No "nothing changed" message (the trend line already says it) |
| Trend is higher or lower, no part 3 items, no area moved by a whole point | Part 6: "No one area moved by a whole point. Small changes in a few areas added up." |
| Trend is higher or lower, only a scoring update in part 3 | Part 3 and, if any, part 4. No part 6 |

Never an empty heading. Never "unknown", "no reason" or an error look.

## 5. States (first true row wins, as Home)

| State | Shows | Hidden |
|---|---|---|
| Score consent off (H1) | Title; "Your score is off · Turn it on" (link, `home.score.off`, opens the health-data consent screen and returns here, decision 55); parts 7 and 8 | Everything else. No numbers, no areas |
| Fewer than 6 areas (H3, rows 2 and 2b) | Title; the Home building line "Building your score · add 1 more area" (`home.score.building`); line "When your score shows a number, you'll see here what moved it." (`progress.moved.noNumber`, **N**); part 3 if it has items (a paused area is often why the number went away); parts 7 and 8 | Summary numbers, part 4, part 6 |
| Baseline days 1-7 (H4, rows 3 and 4) | Title; the Home baseline line "Building your baseline · day 4 of 7" (`home.score.baseline`); line "After your first weekly review, you'll see here what moved your score." (`progress.moved.notYet`, **N**); part 3 with a scoring update only (no weekly row to compare areas with); parts 7 and 8 | Summary numbers, part 4, part 6 |
| Day 8+, no weekly score yet (H5, row 4b) | As baseline, with the Home waiting line "First comparison after your review on Sunday" (`home.score.waiting.*`) instead of the baseline line | As baseline |
| Scoring updated (H6, row 6) | Summary line 3 is "Scoring updated" (`home.score.updated`) instead of the trend, as on Home; part 3 lists the update; part 4 only if Hirao's point 2 says yes | As Home |
| Number (H7, rows 7 and 8) | Section 2 in full | — |
| Loading | The layout's skeleton (grey bars, no numbers) for up to 1 second; screen reader "Loading your score" (`home.score.loadingA11yLabel`) | Never a 0 |
| Error (the weekly row can't be read) | "Couldn't load your last weekly score. Try again." (`progress.moved.error`, **N**) and "Try again" (`common.tryAgain`) | Summary, parts 3-6 |
| Offline | Unchanged: all data is on the phone | — |
| App lock | Unlock first, then the screen | — |

## 6. Screen reader

Order: Back · title (heading, focus starts here) · summary as **one element** · "What changed this week" (heading) · its items · "What moved it most" (heading) · area lines · points note · part 6 line · "How your score works, link" · footer.

- **Summary label:** "Your score now, 66. On your review day, Sunday 13 December, 68. 2 lower than last week." (`progress.moved.summaryA11y`, **N**, `{trend}` from `home.score.a11y.trendDown` and siblings). The arrow is hidden.
- **Area line label:** "Activity, 2 points higher. Button." / "Sleep, 1 point lower. Button." (`progress.moved.higherA11y`, `progress.moved.lowerA11y`, **N**, ICU plural on `count`). The "·" is never read.
- Part 3 items read as written, each "…, button" when it opens an area.
- Coming back with Back from an area detail returns focus to the line that was opened.

## 7. Large text (150% and up, checked at 200%)

- Summary: each line on its own line, wrapping; the arrow sits at the start of the trend line's first line and scales with the text (as Home, #423).
- Area lines: the area name on line 1 and "2 higher" on line 2 when they don't fit; the chevron stays at the end, top-aligned. 48 pt or taller.
- Part 3 lines wrap freely (the paused line is 3-4 lines in AZ at 200% on 360 x 800).
- Nothing truncates, no ellipsis. The screen scrolls; there is no button to keep on the first screen.
- First screen at 200% on 360 x 800: the title and the whole summary. Malik checks AZ.

## 8. Azerbaijani and Japanese

Allow 40% extra for Azerbaijani; Japanese line height 1.6, breaks between phrases only. AZ and JA here are drafts for Seima.

| String | EN | AZ (risk) | JA (risk) | Rule |
|---|---|---|---|---|
| Area line | Activity · 2 higher | "Hərəkət · 2 bal çox"; longest "Sağlamlıq göstəriciləri · 2 bal çox" (+80%) | 「活動量・2点アップ」: Seima to check ダウン/アップ sound neutral (batch 1, 123) | Name and change may split onto 2 lines |
| Summary line 2 | On your review day, Sunday 13 December: 68 | "Həftəlik nəticə günü, 13 dekabr, bazar: 68" (date pattern from `Intl`, no suffix on the date) | 「振り返りの日（12月13日（日））：68」 | Wraps |
| Paused line | {area} isn't counted right now. It counts again once there's recent data for it. | +50%; `{area}` must not take a suffix ("{area} sahəsi …") | 2-3 lines | Wraps |
| Added line | {area} counts in your score now. | "{area} sahəsi indi xalınıza daxildir." (draft) | 「{area}がスコアに入りました。」 (draft) | Wraps |
| Part 6 | No one area moved by a whole point. Small changes in a few areas added up. | +40-50% | 2-3 lines | Wraps |

## 9. Test IDs

First segment `progress` (already registered, [e2e 3](../qa/e2e.md#3-test-id-convention)). Root `progress.why`. No ID equals a translation key (`progress.moved.*` are keys, so the screen uses `progress.why`). The per-area IDs follow Sulaman's How your score works IDs ([pillar detail 19](pillar-detail.md#19-test-ids)), so they stay the same when the list changes.

| Part | Test IDs |
|---|---|
| Screen | `progress.why` (root), `progress.why.back`, `progress.why.title` |
| States | `progress.why.state.loading`, `.state.error`, `.state.scoreOff`, `.state.building`, `.state.baseline`, `.state.waiting`, `.state.number` (one, on the state's container); `progress.why.turnOn`, `progress.why.tryAgain` |
| Summary | `progress.why.summary` (the one accessibility element), `progress.why.trend` (line 3 text), `progress.why.trendIcon` |
| What changed | `progress.why.whatChanged` (heading), `progress.why.change.updated`, `progress.why.change.added.<pillarId>`, `progress.why.change.paused.<pillarId>` |
| Area lines | `progress.why.moved` (heading), `progress.why.area.<pillarId>` (each line), `progress.why.pointsNote`, `progress.why.small` |
| Links | `progress.why.howScoreWorks`, `progress.why.footer` |

Route `/why-score-moved` (`app/why-score-moved.tsx`), deep link `tothe100://why-score-moved` (for Maestro; no v1 notification uses it). Home's `whyScoreMoved` link stops opening the "not built" stub (`notBuiltTargets`, `home.notBuilt.target.whyScoreMoved`); Malik's flows change in the same PR.

## 10. Strings

**N** new, **C** changed, **E** exists. All **N** and **C** English below is for Dr. Fatima (HW) first, then Seima.

| Key | English | | Flags |
|---|---|---|---|
| `progress.moved.title` | Why your score moved | C (inventory 271: "Why my score moved"; tone rule, second person) | — |
| `progress.moved.now` | Your score now: {score} | N | PZ |
| `progress.moved.then` | On your review day, {date}: {score} | N | PZ (date via `Intl`) |
| `progress.moved.summaryA11y` | Your score now, {score}. On your review day, {date}, {then}. {trend} | N | PZ |
| `progress.moved.biggestTitle` | What moved it most | N | — |
| `progress.moved.higher` | {area} · {count} higher | N (inventory 272 split) | PZ, GL G08 |
| `progress.moved.lower` | {area} · {count} lower | N (inventory 272 split) | PZ, GL G08 |
| `progress.moved.higherA11y` | {area}, {count, plural, one {# point} other {# points}} higher. | N | PZ |
| `progress.moved.lowerA11y` | {area}, {count, plural, one {# point} other {# points}} lower. | N | PZ |
| `progress.moved.pointsNote` | Points out of 100, compared with your review day. | N | GL G03 |
| `progress.moved.small` | No one area moved by a whole point. Small changes in a few areas added up. | N | HW |
| `progress.moved.notYet` | After your first weekly review, you'll see here what moved your score. | N | — |
| `progress.moved.noNumber` | When your score shows a number, you'll see here what moved it. | N | — |
| `progress.moved.error` | Couldn't load your last weekly score. Try again. | N | — |
| `progress.moved.newArea` | {area} counts in your score now. | C (signed, #424) | PZ |
| `scoreInfo.change.paused` | {area} isn't counted right now. It counts again once there's recent data for it. | C (signed, #424) | PZ, LEN |

Reused (**E**): `home.score.trendUp`, `.trendSame`, `.trendDown`, `.updated`, `.baseline`, `.waiting.*`, `.building`, `.off`, `.loadingA11yLabel`, `home.score.a11y.*`, `scoreInfo.whatChanged`, `scoreInfo.change.updated`, `scoreChanges.<version>.<n>`, `scoreInfo.title`, `scoreInfo.footer`, `common.back`, `common.tryAgain`, `term.pillar.*`.

## 11. Acceptance and tests (for Malik)

1. Row 7 fall: Home "See why" opens this screen; the summary numbers match Home's ring and the weekly row; the trend line is Home's, word for word.
2. Row 8: Home "See why" opens How your score works at What changed this week, **not** this screen.
3. Two moves of 3 and 1, one of 0.4: two lines, biggest first; the 0.4 area has no line. Three equal moves: the first two in Home order.
4. Health numbers added this week: no "Activity · 1 lower" caused only by the new area (3.1); Health numbers appears in part 3, not part 4.
5. Smoke-free in a quit plan with the biggest move: no Smoke-free line; the next area shows. Body with "Hide weight numbers": same.
6. Trend lower, no area moves 1 or more: part 6 shows. Trend same and nothing moved: summary only.
7. Score off, fewer than 6, baseline day 4, day 9 with no weekly row, scoring updated: each as section 5; no numbers where hidden.
8. Screen reader: order and labels as section 6; the arrow is not read; no "plus", "minus" or "dot".
9. 200% on 360 x 800 in EN, AZ and JA: nothing truncated; area name and change wrap; every line 48 pt.
10. No red, green or any colour; no icon but the grey arrow; no "−" or "+".

## 12. Open questions

| # | For | Question |
|---|---|---|
| Q1 | Hirao | The four points in 3.4 (denominator, per-area fractions after a scoring update, rounding, a shared `scoreMoves` function) |
| Q2 | Kataoka | Scope: the Progress tab isn't built, so in v1 this screen is reached only from "See why" (Home row 7 and weekly review step 1). Is that enough for F12's "why my score moved", with the Progress row added when the tab is built? |
| Q3 | Kataoka, Seima | Title "Why your score moved" (second person, as inventory 271 already suggests) on screen, keeping "Why my score moved" as the internal name? |
| Q4 | Kataoka, Hirao | 3.1 changes how scoring spec 8 is read (one denominator). If Hirao agrees, the scoring spec line changes in the same PR as the code |
| Q5 | Dr. Fatima | Smoke-free and Body never get a point line here (3.3). Is skipping them right, or should Smoke-free in a quit plan show a plain line with no number? |
