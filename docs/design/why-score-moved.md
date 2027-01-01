# Why my score moved

| | |
|---|---|
| Status | Draft 0.2, 19 Dec 2026 (Halimat). #425 review: Kataoka approved with fixes; Dr. Fatima signed the strings (three changed) and ruled on Smoke-free and Body (3.3); Hirao answered the scoring check (3.1, 3.2, 3.4). 0.1 was from the #424 review |
| Goal | When the score went down, say plainly which areas moved it, in words and small whole numbers, without blame |
| Entry points | Home score card "See why" in **row 7 only** (a fall with no area added or paused, [score display rules](score-display-rules.md#decision-table)); the same link on weekly review step 1 ([weekly review 4](weekly-review.md#4-step-1-your-week); built 20 Dec 2026, Sulaman, RF-23, with Home's row 7 / row 8 choice); later the Progress tab row ([Home, pillars and Progress](home-and-pillars.md#progress-tab), PRD F12). Row 8 (an area added or paused) does **not** come here: its "See why" opens How your score works at `?section=whatChanged` ([pillar detail 14.4](pillar-detail.md#144-what-changed-this-week)) |
| Related | [Scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history), [snapshot plan](../architecture/rf-23-score-snapshots-plan.md), [pillar detail 8 (K1), 14.4, 19](pillar-detail.md), [score display rules](score-display-rules.md), [glossary](../process/glossary.md) (G03, G08), [string inventory 271-273, 575](../localisation/string-inventory.md), [e2e 3](../qa/e2e.md#3-test-id-convention) |
| Data | The stored `ScoreResult` Home shows (today) and `useCheckIn`'s `lastWeeklyScore` (the weekly score row Home's trend uses: `score`, `config_version`, `pillar_fractions`). The screen never reads the row itself. Also the scoring config (`releasedOn`), the content file (`scoreChanges`), profile (hide weight numbers, quit mode), score consent |
| Sign-off | Hirao (3.4, answered on #425), Dr. Fatima (strings and 3.3, signed on #425), Seima (AZ/JA), Kataoka (approved with fixes, #425), Malik (sections 9 and 11) |

## 1. Rules this screen never breaks

1. **Same numbers as Home.** "Now" is the score Home shows; "last week" is the same weekly score row Home's trend uses. The trend line here is the Home line, word for word.
2. **The only place for a contribution figure (K1 scope).** K1 (founder, 30 Nov 2026, [pillar detail 8](pillar-detail.md#8-points-and-the-areas-share-of-the-score-slot-g)) keeps the area's share of today's total off area detail and says it "stays in Why my score moved, as changes only". So:
   - This screen shows **changes only** ("Activity · 2 higher"). It never shows today's shares and never lists all areas.
   - Home and weekly review step 1 **link** to this screen but never show the area lines themselves.
   - No "because you…" lines: the screen says which area moved, never which habit or day caused it.
   - A Health numbers line never names a measure (no "blood pressure", "cholesterol" or "blood sugar"): it says "Health numbers" only.
3. **Kind, never judging.** "higher" and "lower", never "lost", "dropped", "fell", "worse", "missed". No minus or plus signs.
4. **No colour and no icons**, except the grey trend arrow (the same one as Home, hidden from screen readers). No red, no green, no up and down arrows on the area lines, no bars, no chart.
5. **One thing at a time.** No primary button. Each area line opens that area's detail.
6. **Nothing changes under the user's eyes.** Everything is worked out when the screen opens. Except when the score is turned off or paused: then the numbers go at once. And except after a new answer to the wheelchair question, which this screen links to: then it is worked out again (31 Dec 2026). With fewer than 6 areas the screen doesn't wait for the last review day's score: it shows "Building your score" at once, and "What changed" is added when that score has been read.

## 2. Layout

Pushed screen without the tab bar, like How your score works ([pillar detail 2.2](pillar-detail.md#22-screen-type-and-back)). Back at the start side. One column. Order:

| # | Part | Content (English) | Key | Shown when |
|---|---|---|---|---|
| 1 | Title (heading) | Why your score moved | `progress.moved.title` (**C**, inventory 271; Kataoka, 12 Q3) | Always |
| 2 | Summary | Line 1: "Your score now: 66". Line 2: "On your review day, Sunday 13 December: 68". Line 3: the Home trend line with the grey arrow: "2 lower than last week" (no "See why" here) | `progress.moved.now`, `progress.moved.then`, `home.score.trendDown` / `trendUp` / `trendSame` (**E**) | Number state (section 5) |
| 3 | What changed (heading + items) | Heading "What changed this week". Items as [pillar detail 14.4](pillar-detail.md#144-what-changed-this-week), same keys, same order: scoring update, then added areas, then paused areas, each in Home order. **An answer that became too old since the review day** (Dr. Fatima, 26 Dec 2026, step 1 ruling 5.7, item 3): under the area's line, here and in part 4, "Last added September 2026. You can add a new one." gives the age as the reason. An answer dated after today (the phone's clock was ahead) is left out, so it doesn't hide the one that is too old (RF-280) | `scoreInfo.whatChanged`, `scoreInfo.change.updated`, `progress.moved.newArea`, `scoreInfo.change.paused` (**E**), `pillar.detail.gapExpired` | At least one item |
| 4 | Areas that moved (heading + up to 2 lines) | Heading "Areas that moved". Lines "Activity · 2 higher", "Sleep · 1 lower" | `progress.moved.biggestTitle`, `progress.moved.higher`, `progress.moved.lower` (**N**, split of inventory 272) | At least one area line (3.2) |
| 5 | Points note (secondary) | "Score points out of 100, compared with your review day." | `progress.moved.pointsNote` (**N**) | With part 4 |
| 6 | Nothing explains it | "No one area moved by a whole point. Small changes added up." | `progress.moved.small` (**N**, HW) | Section 4 |
| 7 | Link (48 pt) | How your score works | `scoreInfo.title` (**E**) | Always |
| 8 | Footer (secondary) | A habits score, not a medical test. | `scoreInfo.footer` (**E**) | Always |

- Date in line 2: weekday, day, long month in the app language (`Intl.DateTimeFormat`): "Sunday 13 December"; AZ "13 dekabr, bazar"; JA 「12月13日（日）」.
- Part 3 comes **before** part 4: an area added or paused explains more than small habit changes do. (From Home, row 8 sends those users to How your score works instead; part 3 shows here when the user arrives from row 7 with only a scoring update, or later from Progress.)
- Area lines in parts 3 and 4 are buttons in one card (56 pt or more, full width, chevron at the end, decorative) to that area's detail. The scoring update line is plain text.

## 3. The area lines (part 4)

### 3.1 What the number is (Hirao, #425)

For each area measured **both** today and in the last weekly score, the change in its score points out of 100 since the review day (scoring spec 8, "Why my score moved"), with **one** denominator: the sum of the weights of the areas measured **today**, used for both weeks.

- When the measured areas are the same in both weeks, the lines are exactly the scoring spec's contribution changes, and all areas' changes add up to the trend.
- When an area was added or paused, the lines don't add up to the trend: the added or paused area (part 3) explains the rest. This stops every other area from showing a change it didn't have (the reason K1 hides this figure elsewhere).
- The screen **never shows a total** of the lines.
- After a scoring update, both weeks' fractions come from the in-memory recalculation under the new version (the same one row 7 uses), so part 4 works as normal.

### 3.2 Which lines show

**Rounding (Hirao, #425), integers only:**

```
h  = Math.round(fraction × 100)          // per area, today and on the review day
W  = Σ weights of the areas measured today
n  = weight × (h_today − h_review)
points = sign(n) × floor((2|n| + W) / (2W))
a line shows when 2|n| ≥ W                // the change is half a point or more, so it rounds to 1 or more
```

Never `Math.round` a negative number (it rounds −0.5 towards zero). Test vectors (W = 100):

| Area | Weight | Fraction review day → today | n | Line |
|---|---|---|---|---|
| Activity | 15 | 0.60 → 0.70 | 150 | "Activity · 2 higher" |
| Sleep | 8 | 0.50 → 0.44 | −48 | none (2 × 48 = 96, under W = 100) |
| Fitness and strength | 10 | 0.50 → 0.55 | 50 | "Fitness and strength · 1 higher" |
| Fitness and strength | 10 | 0.55 → 0.50 | −50 | "Fitness and strength · 1 lower" |

**Order and count:**
1. Keep the areas with 2|n| ≥ W (a **whole-point mover**).
2. Sort: biggest |n| first, then the bigger weight, then config order (Hirao, #425).
3. Skip the areas in 3.3.
4. Show the first **two** that are left. Never more, never a total line.

### 3.3 Areas never given a point line

Dr. Fatima's ruling, #425, 19 Dec 2026 ([compliance 6.4](../compliance/compliance.md#64-alcohol-and-smoking)). These areas are skipped **in both directions** (higher and lower):
- **Smoke-free** while the user is a current smoker or in a quit plan: **no line at all**, not even a line without a number. A fall usually comes from a slip, and slips are never punished (K5). Area detail hides these points too ([pillar detail 11](pillar-detail.md#11-smoke-free)). A vape-only user who is **not** in a quit plan keeps normal Smoke-free lines.
- **Body** with "Hide weight numbers" on ([pillar detail 8](pillar-detail.md#8-points-and-the-areas-share-of-the-score-slot-g)).
- Areas added or paused since the review day (they are in part 3, with no number).

The next area takes a skipped area's place. A skipped area still counts as a whole-point mover in section 4.

### 3.4 Shared function (Hirao, #425)

`scoreMoves(today, lastWeek)` in `core-scoring`, with **no config argument**. It returns the added and paused areas and, for each whole-point mover, its `points`. An area's `n` is its **weighted change in hundredths**: its weight times the change in its fraction, each fraction rounded to hundredths first (`n = weight × (h_today − h_review)`, 3.2), so Activity at weight 15 going from 0.60 to 0.70 has n = 15 × 10 = 150, and with W = 100, points = 2. `points` is `n` divided by `W` (W = the sum of the weights of the areas measured today, from today's score) and rounded half away from zero in whole numbers: `points = sign(n) × floor((2|n| + W) / (2W))`; an area whose `points` is 0 is left out. When W = 0 (nothing measured today), `moves` is empty. `scoreMoves` sorts by |n|, then the bigger weight, then config order (3.2), but does not return `n`. It is unit-tested with the 3.2 vectors. Home's `areasChanged` flag (row 8), weekly review step 1 and this screen all use it. The 3.3 exclusions stay **in the app**, not in `scoreMoves`.

## 4. When nothing explains the change

The whole-point check counts **every** area measured in both weeks, including those skipped by 3.3 (Dr. Fatima, #425).

| Case | Shows |
|---|---|
| Trend "Same as last week", no part 3 items, no whole-point mover | Summary only. No "nothing changed" message (the trend line already says it) |
| Trend "Same as last week", with area lines (areas moved in both directions) | Part 4 as normal |
| Trend higher or lower, no part 3 items, no whole-point mover | Part 6: "No one area moved by a whole point. Small changes added up." |
| Trend higher or lower, the only whole-point movers are skipped (3.3) | Summary, part 7 and part 8 only. **Neither part 4 nor part 6** (part 6 would not be true) |
| At least one part 3 item (scoring update, added or paused area) | Part 3 and, if any, part 4. No part 6 |

Never an empty heading. Never "unknown", "no reason" or an error look.

## 5. States (first true row wins, as Home)

| State | Shows | Hidden |
|---|---|---|
| Score consent off (H1) | Title; "Your score is off · Turn it on" (link, `home.score.off`, opens the health-data consent screen and returns here, decision 55); parts 7 and 8 | Everything else. No numbers, no areas |
| Score paused (H1, RF-156) | As "Score consent off", with "Your score is paused · See why" (link, `home.score.paused`, test ID `progress.why.seeWhy`), which opens the health agreement screen with the reason | Everything else. No numbers, no areas |
| Fewer than 6 areas (H3, rows 2 and 2b) | Title; the Home building line "Building your score · add 1 more area" (`home.score.building`, or `home.score.buildingMeasured` by [this rule](score-display-rules.md#too-few-areas-that-count-at-once-26-dec-2026)); line "When your score shows a number, you'll see here what moved it." (`progress.moved.noNumber`, **N**); part 3 if it has items (a paused area is often why the number went away); parts 7 and 8 | Summary numbers, part 4, part 6 |
| Baseline days 1-7 (H4, rows 3 and 4) | Title; the Home baseline line "Building your baseline · day 4 of 7" (`home.score.baseline`); line "After your first review day, you'll see here what moved your score." (`progress.moved.notYet`, **N**; the weekly row is saved on the review day even if no review is saved, Hirao); part 3 with a scoring update only (no weekly row to compare areas with); parts 7 and 8 | Summary numbers, part 4, part 6 |
| Day 8+, no weekly score yet (H5, row 4b), **or the weekly row couldn't be read** | As baseline, with the Home waiting line "First comparison after your review on Sunday" (`home.score.waiting.*`) instead of the baseline line. A failed read looks the same as on Home; there is no error state | As baseline |
| Scoring updated (H6, row 6) | Summary line 3 is "Scoring updated" (`home.score.updated`) instead of the trend, as on Home; part 3 lists the update; part 4 as normal (3.1) | As Home |
| Number (H7, rows 7 and 8) | Section 2 in full | — |
| Loading (Home's `pending`) | The layout's skeleton (grey bars, no numbers); screen reader "Loading your score" (`home.score.loadingA11yLabel`) | Never a 0 |
| Offline | Unchanged: all data is on the phone | — |
| App lock | Unlock first, then the screen | — |

## 6. Screen reader

Order: Back · title (heading, focus starts here) · summary as **one element** · "What changed this week" (heading) · its items · "Areas that moved" (heading) · area lines · points note · part 6 line · "How your score works, link" · footer.

- **Summary label:** "Your score now, 66. On your review day, Sunday 13 December, 68. 2 lower than last week." (`progress.moved.summaryA11y`, **N**, `{now}` and `{then}` are the scores, `{trend}` from `home.score.a11y.trendDown` and siblings). The arrow is hidden.
- **Area line label:** "Activity, 2 points higher. Button." / "Sleep, 1 point lower. Button." (`progress.moved.higherA11y`, `progress.moved.lowerA11y`, **N**, ICU plural on `count`). The "·" is never read.
- **Score off and paused (RF-156):** the line reads with Home's label, then "link": "Your score is off. Turn it on, link" (`home.score.a11y.off`), "Your score is paused. See why, link" (`home.score.a11y.paused`). The "·" is never read.
- Part 3 items read as written, each "…, button" when it opens an area.
- Coming back with Back from an area detail returns focus to the line that was opened, or to the title when a new answer to the wheelchair question took that line away.

## 7. Large text (150% and up, checked at 200%)

- Summary: each line on its own line, wrapping; the arrow sits at the start of the trend line's first line and scales with the text (as Home, #423).
- **The score stays with its label.** A score never wraps alone onto a new line. EN/AZ: a no-break space before `{score}` in `progress.moved.now` and `progress.moved.then`, and no-break spaces inside the visible date, so "On your review day, Sunday 13 December: 68" wraps first before the date; if the date is still wider than a line, after its comma or, for dates with no comma (en-GB), after the weekday, never before the score. The date may break after its comma: the space after a comma stays a plain space, because an all-no-break "Monday, December 14: 97" is wider than a line at 200% and iOS then breaks it by force, just before the score (simulator, 20 Dec). So en-US wraps as "On your review day, Monday, / December 14: 97" and AZ as "(14 dekabr, / bazar ertəsi): 97". en-GB "Monday 14 December" has no comma, and kept all no-break it was again one piece wider than a line, so iOS left the score alone ("On your review day, / Monday 14 December: / 97", simulator, 20 Dec); the space after the weekday stays plain, so it wraps as "On your review day, / Monday / 14 December: 97" and "14 December" stays whole. JA: word joiners (U+2060) keep 「ふりかえり」 whole, 「：」 with the score, and the date whole and joined to 「の」, so 「12月13日（日）の / ふりかえり：68」 breaks only after 「の」. Visible text only: the screen reader label keeps plain spaces and no joiners. Layout only, no wording change.
- Area lines: the area name on line 1 and "2 higher" on line 2 when they don't fit; the chevron stays at the end, top-aligned. 56 pt or taller.
- Part 3 lines wrap freely (the paused line is 3-4 lines in AZ at 200% on 360 x 800).
- Nothing truncates, no ellipsis. The screen scrolls; there is no button to keep on the first screen.
- First screen at 200% on 360 x 800: the title and the whole summary. Malik checks AZ.

## 8. Azerbaijani and Japanese

Allow 40% extra for Azerbaijani; Japanese line height 1.6; lines break between any two characters, with hand-placed word joiners only where [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao) says. **AZ uses "bal" for score points, never "xal"** (Dr. Fatima, #425). The table shows the strings as shipped in `az.ts` and `ja.ts`. `newArea` and the paused line: AZ and JA checked by Dr. Fatima in #424. Every other row: Seima's #425 drafts of the English Dr. Fatima signed on #425, health wording checked by back-translation where marked HW. **All AZ and JA rows still need native review.**

No-break characters (Halimat's 200% review, 20 Dec; layout only, Dr. Fatima's sign-off holds): `[NBSP]` below marks a no-break space (U+00A0, `\u00A0` in the source) and `[WJ]` a word joiner (U+2060, `\u2060` in the source). EN and AZ put a no-break space before `{score}` in `now` and `then`, and the screen also makes the spaces inside the EN/AZ `{date}` no-break, except a space after a comma or, for dates with no comma (en-GB), the space after the weekday (section 7). JA uses word joiners: before `{score}` in `now`; in `then`, they join `{date}` to 「の」, keep 「ふりかえり」 whole and keep 「：」 with `{score}`, so the line breaks only after 「の」. The screen reader label (`summaryA11y`) has neither.

AZ count and direction (iPhone simulator at 200%, 20 Dec; layout only): `{count}[NBSP]bal[NBSP]çox` / `{count}[NBSP]bal[NBSP]az` in `progress.moved.higher` / `lower` and in the reused `home.score.trendUp` / `trendDown`, so "6 bal az" wraps as one piece and "az" or "çox" never sits alone on a line. The screen reader variants (`*A11y`, `home.score.a11y.trend*`) keep plain spaces.

| Key | EN | AZ | JA | Rule |
|---|---|---|---|---|
| `progress.moved.title` | Why your score moved | Balınız niyə dəyişdi | 「スコアが変わった理由」 | Heading, wraps |
| `progress.moved.now` | Your score now:[NBSP]{score} | Hazırkı balınız:[NBSP]{score} | 「今のスコア：[WJ]{score}」 | Score stays with its label |
| `progress.moved.then` | On your review day, {date}:[NBSP]{score} | Həftəlik icmal günü ({date}):[NBSP]{score} ("Həftəlik icmal günü (bazar, 13 dekabr): 68", about +30%; `{date}` in brackets, so it takes no suffix) | 「{date}[WJ]のふ[WJ]り[WJ]か[WJ]え[WJ]り[WJ]：[WJ]{score}」 (「12月13日（日）のふりかえり：68」; `{date}` first, so no bracket inside a bracket) | Breaks before the date, or after the date's comma (EN/AZ) or, for dates with no comma (en-GB), after the weekday, or after 「の」 (JA); never before the score |
| `progress.moved.summaryA11y` | Your score now, {now}. On your review day, {date}, {then}. {trend} | Hazırkı balınız: {now}. Həftəlik icmal günü, {date}: {then}. {trend} | 「今のスコアは{now}です。{date}のふりかえりでは{then}でした。{trend}」 | Screen reader only, plain spaces |
| `progress.moved.biggestTitle` | Areas that moved | Dəyişən sahələr | 「変わった項目」 | Heading |
| `progress.moved.higher` | {area} · {count} higher | {area} · {count}[NBSP]bal[NBSP]çox (longest "Sağlamlıq göstəriciləri · 2 bal çox", +80%) | 「{area}・{count}点アップ」 | Name and change may split onto 2 lines (section 7) |
| `progress.moved.lower` | {area} · {count} lower | {area} · {count}[NBSP]bal[NBSP]az | 「{area}・{count}点ダウン」 | As `higher` |
| `progress.moved.higherA11y` | {area}, {count, plural, one {# point} other {# points}} higher. | {area}, {count, plural, other {# bal}} çox. | 「{area}、{count, plural, other {#点}}アップ。」 | Screen reader only |
| `progress.moved.lowerA11y` | {area}, {count, plural, one {# point} other {# points}} lower. | {area}, {count, plural, other {# bal}} az. | 「{area}、{count, plural, other {#点}}ダウン。」 | Screen reader only |
| `progress.moved.pointsNote` | Score points out of 100, compared with your review day. | Dəyişiklik 100 ballıq balınız üzrə, həftəlik icmal gününüzlə müqayisədə göstərilir. | 「100点満点のスコアの点数で、ふりかえりの日と比べた変化です。」 | Wraps |
| `progress.moved.small` (HW) | No one area moved by a whole point. Small changes added up. | Heç bir sahə tam bir bal dəyişməyib. Kiçik dəyişikliklər birlikdə bu fərqi yaradıb. | 「1点以上変わった項目はありません。小さな変化が積み重なった結果です。」 | Wraps, 2-3 lines |
| `progress.moved.notYet` | After your first review day, you'll see here what moved your score. | İlk həftəlik icmalınızdan sonra balınızın niyə dəyişdiyini burada görəcəksiniz. | 「はじめての週のふりかえりのあと、スコアが変わった理由をここで確認できます。」 | Wraps |
| `progress.moved.noNumber` | When your score shows a number, you'll see here what moved it. | Balınız rəqəmlə göstəriləndə onun niyə dəyişdiyini burada görəcəksiniz. | 「スコアが数字で表示されるようになると、変わった理由をここで確認できます。」 | Wraps |
| `progress.moved.newArea` | Now counted in your score: {area}. | **Checked:** {area} sahəsi artıq balınıza hesablanır. | **Checked:** 「{area}がスコアに入るようになりました。」 | Wraps |
| `scoreInfo.change.paused` (not a `progress.moved` key) | Not counted in your score right now: {area}. This area counts again once there's recent data for it. | **Checked:** {area} sahəsi hazırda balınıza hesablanmır. Bu sahə üzrə təzə məlumat olanda yenidən hesablanacaq. (+50%) | **Checked:** 「{area}は、今はスコアに入っていません。この項目の最近のデータがあれば、またスコアに入ります。」 (2-3 lines) | Wraps |

`{area}` never takes a suffix in AZ: the noun "sahəsi" follows it.

## 9. Test IDs

First segment `progress` (already registered, [e2e 3](../qa/e2e.md#3-test-id-convention)). Root `progress.why`. No ID equals a translation key (`progress.moved.*` are keys, so the screen uses `progress.why`). The per-area IDs follow Sulaman's How your score works IDs ([pillar detail 19](pillar-detail.md#19-test-ids)), so they stay the same when the list changes.

| Part | Test IDs |
|---|---|
| Screen | `progress.why` (root), `progress.why.back`, `progress.why.title` |
| States | `progress.why.state.loading`, `.state.scoreOff`, `.state.building`, `.state.baseline`, `.state.waiting`, `.state.number` (one, on the state's container); `progress.why.turnOn` |
| Summary | `progress.why.summary` (the one accessibility element), `progress.why.trend` (line 3 text), `progress.why.trendIcon` |
| What changed | `progress.why.whatChanged` (heading), `progress.why.change.updated`, `progress.why.change.added.<pillarId>`, `progress.why.change.paused.<pillarId>`; `.lastAdded` after a line's ID for the age of an answer, also on area lines |
| Area lines | `progress.why.moved` (heading), `progress.why.area.<pillarId>` (each line), `progress.why.pointsNote`, `progress.why.small` |
| Links | `progress.why.howScoreWorks`, `progress.why.footer` |

Route `/why-score-moved` (`app/why-score-moved.tsx`), deep link `tothe100://why-score-moved` (for Maestro; no v1 notification uses it). Home's `whyScoreMoved` link stops opening the "not built" stub (`notBuiltTargets`, `home.notBuilt.target.whyScoreMoved`); Malik's flows change in the same PR.

## 10. Strings

**N** new, **C** changed, **E** exists. English signed by Dr. Fatima on #425 (three changed by her: `biggestTitle`, `pointsNote`, `small`; `notYet` changed after Hirao's point on the review day). Seima translates.

| Key | English | | Flags |
|---|---|---|---|
| `progress.moved.title` | Why your score moved | C (inventory 271: "Why my score moved"; tone rule, second person) | — |
| `progress.moved.now` | Your score now: {score} | N | PZ |
| `progress.moved.then` | On your review day, {date}: {score} | N | PZ (date via `Intl`) |
| `progress.moved.summaryA11y` | Your score now, {now}. On your review day, {date}, {then}. {trend} | N | PZ |
| `progress.moved.biggestTitle` | Areas that moved | N | — |
| `progress.moved.higher` | {area} · {count} higher | N (inventory 272 split) | PZ, GL G08 |
| `progress.moved.lower` | {area} · {count} lower | N (inventory 272 split) | PZ, GL G08 |
| `progress.moved.higherA11y` | {area}, {count, plural, one {# point} other {# points}} higher. | N | PZ |
| `progress.moved.lowerA11y` | {area}, {count, plural, one {# point} other {# points}} lower. | N | PZ |
| `progress.moved.pointsNote` | Score points out of 100, compared with your review day. | N | GL G08, G02 (score points); AZ "bal", not "xal" (G03 is area points) |
| `progress.moved.small` | No one area moved by a whole point. Small changes added up. | N | HW |
| `progress.moved.notYet` | After your first review day, you'll see here what moved your score. | N | — |
| `progress.moved.noNumber` | When your score shows a number, you'll see here what moved it. | N | — |
| `progress.moved.newArea` | Now counted in your score: {area}. | C (signed, #424; AZ/JA checked, section 8) | PZ |
| `scoreInfo.change.paused` | Not counted in your score right now: {area}. This area counts again once there's recent data for it. | C (signed, #424; AZ/JA checked, section 8) | PZ, LEN |
| `scoreInfo.change.pausedActivityQuestion` · `scoreInfo.change.answerQuestion` | Not counted in your score right now: Activity. There's one question about it. · Answer the question | N (signed by Dr. Fatima, 31 Dec 2026; one line, which opens the Activity page and reads both; [area detail 14.4](pillar-detail.md#144-what-changed-this-week)) | LEN |
| `scoreInfo.change.pausedHealthNumbers` | Not counted in your score right now: {area}. | C (Health numbers, and Activity after "Yes" to the wheelchair question; signed by Dr. Fatima, 27 Dec 2026; AZ/JA are the first sentence of the row above) | PZ, LEN |

Reused (**E**): `home.score.trendUp`, `.trendSame`, `.trendDown`, `.updated`, `.baseline`, `.waiting.*`, `.building`, `.off`, `.loadingA11yLabel`, `home.score.a11y.*`, `scoreInfo.whatChanged`, `scoreInfo.change.updated`, `scoreChanges.<version>.<n>`, `scoreInfo.title`, `scoreInfo.footer`, `common.back`, `term.pillar.*`.

## 11. Acceptance and tests (for Malik)

1. Row 7 fall: Home "See why" opens this screen; the summary numbers match Home's ring and `lastWeeklyScore`; the trend line is Home's, word for word.
2. Row 8: Home "See why" opens How your score works at What changed this week, **not** this screen.
3. The 3.2 vectors (W = 100): Activity w15 0.60 → 0.70 shows "2 higher"; Sleep w8 0.50 → 0.44 shows no line; Fitness and strength w10 ±0.05 shows "1 higher" / "1 lower". Three whole-point movers: the first two by |n|, then bigger weight, then config order.
4. Health numbers added this week: no "Activity · 1 lower" caused only by the new area (3.1); Health numbers appears in part 3, not part 4; no line names a health measure.
5. Smoke-free in a quit plan with the biggest move: no Smoke-free line, higher or lower; the next area shows. Body with "Hide weight numbers": same. Vape-only, no quit plan: Smoke-free shows a normal line.
6. **Quit plan, Smoke-free moves 3, every other area moves less than 1, trend lower:** no area lines and no part 6; only the summary, the link and the footer.
7. Trend lower, no area moves 1 or more: part 6 shows. Trend same and nothing moved: summary only. Trend same with Activity 2 higher and Sleep 2 lower: part 4 shows both.
8. Score off, fewer than 6, baseline day 4, day 9 with no weekly row, a failed weekly-row read (looks like day 9), scoring updated (part 4 shows): each as section 5; no numbers where hidden.
9. Screen reader: order and labels as section 6; the arrow is not read; no "plus", "minus" or "dot".
10. 200% on 360 x 800 in EN, AZ and JA: nothing truncated; area name and change wrap; every line 48 pt.
11. No red, green or any colour; no icon but the grey arrow; no "−" or "+".

## 12. Open questions

| # | For | Question |
|---|---|---|
| Q1 | Hirao | **Answered (#425):** 3.1, 3.2, 3.4 |
| Q2 | Kataoka | **Answered (#425):** "See why" (Home row 7 and weekly review step 1) is enough for v1. F12 stays "Partly" until Progress has the row. Nothing moves to Coming soon |
| Q3 | Kataoka, Seima | **Answered (#425):** "Why your score moved" on screen; "Why my score moved" stays the internal and PRD name. Seima still signs AZ/JA |
| Q4 | Kataoka | **Answered (#425):** Kataoka changes scoring spec 8 later, with the code |
| Q5 | Dr. Fatima | **Closed (#425, [compliance 6.4](../compliance/compliance.md#64-alcohol-and-smoking)):** Smoke-free for a smoker or someone in a quit plan gets no line at all, in either direction, not even one without a number. Body with "Hide weight numbers" on gets no line. Vape-only users not in a quit plan keep normal lines (3.3) |
