# Weekly review

| | |
|---|---|
| Status | **27 Dec 2026 (Halimat):** the strength question is asked of everyone, with a line about recorded workouts (5.3, 12.1, tests 4 and 12-12e; [ruling](../compliance/rulings-2026-12-27-active-minutes.md), 6.3). For team builds only until a physician signs. **18 Dec 2026:** new 8.2 (`tellSomeone` dropped, `cravingPlan` filter, no-ideas rule, RF-112); H1-H8 marked decided. **14 Dec 2026 (Halimat), wording PR:** 4.1 gains the sleep line note (RF-75, Dr. Fatima F-12(c)) and the AZ number example follows the provisional glossary rule ("8.000", RF-59). No key or English changed. **1.0 for build**, 30 Nov 2026 (Halimat). Dr. Fatima's answers to F1-F8 added the same day ([section](#dr-fatimas-answers-f1-f8-30-nov-2026)); copy changed in 4.1, 4.2, 5.3, 5.5, 6.1, 7, 16 and tests 15-15b. **1 Dec 2026:** new 8.1 (focus library check type and target; one-off ideas with a 1-day target; ICU plurals for the focus progress keys) and tests 34-38. Every step and card with final English copy, the first-review rules, monthly and quarterly blocks, what is stored, how the review updates the score and focus, the focus picker, edit after done, skipped week, offline, consent off, 200% text, AZ/JA length risks, accessibility and test cases. What changed since the 29 Nov draft is listed in [Build notes for Sulaman](#build-notes-for-sulaman) |
| Goal | A rewarding 1-minute look back, the slower-changing answers, and one focus for next week |
| Entry points | Home review card (review day); the review-day reminder; Progress → Past weekly reviews (continue or change answers) |
| Related | [PRD F5](../product/prd.md), [scoring spec 5, 6.1, 6.4, 6.7, 6.10, 6.11, 8, 9](../scoring/scoring-spec.md), [glossary](../process/glossary.md) (G40 weekly review, G41 focus), [string inventory 276-305](../localisation/string-inventory.md), [score display rules](score-display-rules.md), [Home](home-and-pillars.md), [daily check-in](daily-check-in.md), [paywall 3.6](paywall.md#3-when-the-paywall-appears) |
| Data | `weekly_answers`, `periodic_answers`, `focus`, `profile.typical_day`, `checkins`, `health_daily.weight_kg` (read only: Health weights for the due rule and scoring) (migrations in `apps/backend/supabase/migrations`; mapping in [Build notes](#build-notes-for-sulaman)) |
| Sign-off needed | Kataoka: **done** (K1-K7 answered as team decisions, 30 Nov 2026; see [Team decisions](#team-decisions)). Hirao: **done** (H1-H8 decided, [architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao); marked 18 Dec 2026). Dr. Fatima: **done** (F1-F8 answered 30 Nov 2026; 8.2 closed, `smokeFree.tellSomeone` dropped and the `cravingPlan` filter, signed 18 Dec 2026, #405). Nothing on this page waits for her; what is left of F1 (WHO licence, the AZ authors' permission) and F4 (onboarding screen 7, AZ and JA) is for the founder, Kataoka and Seima ([Open questions](#open-questions)). Still open: Seima (all strings, section 16), Malik (section 18) |

## 1. Rules this screen never breaks

1. **An answer nobody gave is never stored as 0, "no" or "none".** Steppers start at "—". Skipped, untouched and not-shown questions are all stored as nothing (`null`), and the score treats them as unmeasured, never as zero.
2. **Every answer saves the moment it is given**, on the phone. Closing halfway, Back, a phone call or a crash never loses an answer.
3. **One primary button per screen.** It is never greyed out. Answer-button screens (one tap answers) have no primary button: they move on by themselves.
4. **Reward first, questions second.** Step 1 always comes first and never asks anything.
5. **Kind, never judging.** No red, no "you missed", no streaks, no praise words, no comparison with other people. A lower score reads "2 lower than last week · See why", with a grey arrow.
6. **Focus, not goal** (glossary G41). The review never says "goal".
7. **Wellness only.** No result, score, label or alert for WHO-5, weight, waist or any answer. The review never interprets an answer.
8. **Time budget** at default text, tested with users aged 60+: normal week under 1 minute; month with WHO-5 under 2 minutes; quarter under 4 minutes. "Fill in other days" is optional and outside the budget.

## 2. Weeks, days and when the review runs

| Term | Rule |
|---|---|
| Review day | The weekday the user chose (onboarding screen 9 or Me → Notifications): Saturday, Sunday or Monday. Default from the local weekend |
| Review window | The review day's check-in day: **04:00 on the review day to 03:59 the next day**, local time (same as `checkIn.dayStartsAt`). The Home card and the reminder belong to this window |
| Review week | The **7 local days ending on the review day**: review day − 6 to review day. It is the same as the scoring 7-day window on review day (scoring spec 2). Every question says "this week" and means these 7 days |
| `weekly_answers.week_start` | The first day of the review week: **review day − 6** |
| Focus week | The 7 days after the review day: review day + 1 to the next review day. A focus that starts on the review day or the day before (after setup, say) runs to the review day after that one (RF-294). `focus.week_start` = **review day + 1**. So the focus chosen in a review has the same `week_start` as the weekly answers of the review that will look back on it |
| Check-in day (for "fewer than 4 check-ins") | A local day in the review week with at least one stored check-in answer (any card) |

**Changing the review day** (Me → Notifications): the new day applies from the first one at least 4 days after the last review day, so a review week is never shorter than 4 days of new data. The focus week in between may be 4 to 10 days long; the focus row stays until the next review is saved, whether that review writes a new one or none. Without a saved review it ends on the review day, at most day 10 (RF-294), and starts again once the next day (12, RF-295).

**If that first new review day has already passed (26 Dec 2026, Hirao and Halimat):** the coming review stays on the old day, and the new day applies from the first one at least 4 days after it. A change never makes a review disappear. "Passed" means before today's check-in day; if it is today, the review is today. Example: the last review day was Monday 21 December, and on Sunday 27 the person changes Monday to Saturday. Saturday 26 has passed, so the next review is Monday 28 December, and the one after it is Saturday 2 January.

**What the person sees:** the new day is ticked at once. "Your next review is on {date}." (`settings.notifications.review.nextOn`) shows under the day buttons, until that date, when the change makes the next review later than 7 days after the last one, or when the coming review stays on the old day. In the example: "Your next review is on Monday 28 December." Home's review card, the reminder and the Me row follow the same date. Choosing the old day again before then removes the change and the line. The line doesn't show when its date is onboarding day 1 or 2, because no review runs then ([first review](#first-review-and-baseline-days)).

**When the next review is 8 to 10 days after the last one (26 Dec 2026):** the first 1 to 3 days belong to no review week, because a review week is always 7 days. On those days the finished check-in leaves out "Check-ins on {count} days" ([daily check-in](daily-check-in.md)). The answers still count in the score.

**Travel:** days are local dates in the phone's current time zone, as everywhere else (scoring spec 8). A review opened in the window stays the review for that week even if the window ends while it is open.

## First review and baseline days

**When the first review happens**
- Count days from onboarding: the onboarding day is day 1 (config `firstReviewOnboardingDay` = 3, already in `apps/mobile/src/consts`).
- If the review day falls on day 1 or day 2, there is no review that week. Home shows no review card and the reminder is not sent. The first review is the next review day (day 8 or day 9).
- From day 3 on, the review runs on review day as normal, even inside the 7-day baseline and even if the score has no number yet.
- This uses days since onboarding, not baseline days, so it also works for users with fewer than 6 areas (they have no baseline day yet).

**What the first review shows and leaves out**

| Part | First review |
|---|---|
| Step 1, user with a number | Score card with the status line **"Your first week · here's your baseline"** instead of any trend. Up to two "What went well" lines if there is data. The focus result if a focus was chosen on onboarding screen 8 |
| Step 1, fewer than 6 areas | Segmented ring "X of 11" with "Building your score · add 1 more area" (same strings as Home, [score display rules](score-display-rules.md) row 2). No trend |
| "One thing we noticed" and the Plus teaser | **Never** in the first review (not enough data) |
| Step 2 | "Your typical day" first (if not answered yet, and only after "No" to the wheelchair question), then the normal questions. "Fill in other days" counts only days from the onboarding day |
| Monthly block (WHO-5, weight) | **Never.** WHO-5 first appears in the second review or later |
| Quarterly block | **Never.** The 13-week count starts from the first review |
| Step 5 | Next week's focus, as normal |
| Target | Under 1 minute |

The questions still matter in week 1: they are the only source for sitting and TV and social days, and for strength exercise that no watch or app recorded (Kataoka, team decision 2 below). Sitting and TV count at once; strength days and social days start their 2-week count (section 10).

**Home in the first days**
- The score card follows [score display rules](score-display-rules.md): during baseline days the review card sits beside the baseline line ("Building your baseline · day 4 of 7"); the line never changes because of the review.
- A skipped first review follows the normal rule (section 12).

## 3. Layout and navigation

A **pushed screen** without the tab bar (design foundations 2). One step per screen.

**Top row (every screen):**
- **Back** (start side): "‹ Back" at default text, the chevron alone from 150% (screen reader "Back" in both). The chevron grows with the text, 24 pt at default up to 36 pt (150% and above); the tap target stays 48 pt or more. Goes to the previous screen with its answers in place. On step 1 it returns to Home. Android system back and the iOS edge swipe do the same.
- **Progress bar** in the middle: filled to this step's share of the review, so step 1 isn't empty (look part 5); the screen reader still hears how many screens are done. Never the only progress cue.
- **Close ✕** (end side, 48 x 48 pt, screen reader "Close review"). Returns to Home from any screen; answers are kept. **New in 1.0:** without it, leaving from screen 8 of a quarterly review took 8 Back taps.

**Step line** (under the top row, secondary text, wraps, never truncates), with **Skip** at its end on question screens:

| Screen | Step line | Skip |
|---|---|---|
| Step 1: Your week | "About 1 minute" · "About 2 minutes" (monthly block due) · "About 4 minutes" (quarterly block due) | No |
| Step 2 questions | "This week's questions · 2 of 4" | Yes |
| Step 3 monthly | "Monthly questions · 1 of 6" | Yes |
| Step 4 quarterly | "Every 3 months · 1 of 4" | Yes |
| Step 5 focus | "Last step" | No (saving without a choice keeps this week's focus) |

- From 150% text, the block name is dropped from the step line ("2 of 4"); the screen reader still reads the full line.
- **Skip** is a text button, 48 pt target, at the end of the step line. It skips **this screen only**, stores nothing for it and moves on. **Moved in 1.0** from the top row, where it now sits the Close button.

**Footer (sticky):** the one primary button for the screen:

| Screen type | Footer |
|---|---|
| Step 1 | **"Continue"** |
| Stepper screens (social, strength, sitting and TV, cigarettes), number-pad screens (weight, waist) and "Fill in other days" | **"Continue"** (on weight and waist it sits directly above the system number pad, frames M5 and Q7). With nothing answered it simply moves on (same as Skip); it is never disabled |
| Answer-button screens (typical day, WHO-5, purpose, close people, groups) | **No footer.** Tapping an answer shows its tick, then moves on after about 300 ms (config `weeklyReview.autoAdvanceMs`), at once with reduced motion. **With a screen reader on there is no auto-advance**: the footer shows "Continue" instead (section 17) |
| Step 5 | **"Save my week"** |

**Screen order.** Only screens that apply are shown; the count in the step line counts only those.

| # | Screen | Shown when |
|---|---|---|
| 1 | Your week | Always |
| 2a | Your typical day | After "No" to the wheelchair question (section 14), when `profile.typical_day` is empty (normally the first review only) |
| 2b | Social days (+ in person or by phone) | Always |
| 2c | Strength days | Always (27 Dec 2026, section 5.3) |
| 2d | Sitting and TV | After "No" to the wheelchair question (31 Dec 2026, section 14; team decision 1 below) |
| 2e | Cigarettes | Current smoker of cigarettes, not in quit mode (section 5.5) |
| 2f | Fill in other days | At least one day to fill, and fewer than 4 check-in days in the review week, or a half-answered food day while fewer than 3 days have both food answers, or (drinkers) a day without an Alcohol answer while fewer than 4 days have one (section 5.6) |
| 3 | Monthly block: WHO-5 (5 screens), weight | Due (section 6) |
| 4 | Quarterly block: purpose (2), close people, groups, waist | Due, and the monthly block is not due this week (section 7) |
| 5 | Next week's focus | Always |

**One add-on block per review.** If the monthly and quarterly blocks are both due, the quarterly block moves to the next review (it stays due).

**Moving on.** After an answer-button screen auto-advances, or Continue is tapped, the next screen opens with screen reader focus on its step line. No slide animation with reduced motion.

## 4. Step 1: Your week

Shown top to bottom, in this order. Nothing on it can be answered.

| Part | English (final) | Key | Shown when |
|---|---|---|---|
| Title | Your week | `weeklyReview.week.title` **new** | Always |
| Score card | Same component as Home ([build spec 3](home-and-pillars.md#3-score-card-slot-b)): ring, "Your score", one status line | `home.score.*` (reused) | Score consent on (always true here, section 14) |
| Status line, normal | The Home line for the winning row: "3 higher than last week" · "Same as last week" · "2 lower than last week" · "Scoring updated". As on Home, "See why" (rows 7 and 8) and "See what changed" (row 6) are not part of the line: each is its own link on a separate line under the score row, inside the card | `home.score.*` (reused) | Rows 6-8 of the [decision table](score-display-rules.md#decision-table) |
| Status line, first review | Your first week · here's your baseline | `weeklyReview.week.firstWeek` | First review, 6+ areas |
| Status line, fewer than 6 areas | Building your score · add 1 more area | `home.score.building` (reused, plural). Too few areas left that count at once: `home.score.buildingMeasured` ([rule](score-display-rules.md#too-few-areas-that-count-at-once-26-dec-2026)) | Any review with fewer than 6 areas |
| "What went well" card heading | What went well | `weeklyReview.week.wentWell` | At least one line qualifies (4.1) |
| Lines | Up to two, from 4.1 | 4.1 | |
| Quiet week line (replaces "What went well" and the insight) | A quiet week. That's okay. | `weeklyReview.week.quiet` | No check-in answer, no steps and no sleep in the review week |
| "One thing we noticed" card heading | One thing we noticed | `weeklyReview.week.noticedTitle` | Plus only, not the first review, an insight qualifies (4.2) |
| Plus teaser (Free users), a text link, not a card | See a personal insight here each week with Plus | `weeklyReview.week.insightTeaser` **new** | Free user, not the first review, online, at most once a calendar month ([paywall 3.6](paywall.md#3-when-the-paywall-appears)) |
| Focus result card | "This week's focus · Activity" / "Walk 20 minutes after lunch" / bar / "4 of 5 days" | `home.focus.title`, `home.focus.days` (reused, as built in `en.ts`); the action from the focus library. **The count comes from the `focus_days` rows with the same rule as Home and focus detail** (`focusProgress`), never from `focus.progress_days`; the review waits for those rows before step 1 opens (MF-19, #284) | A focus exists for this week (never the area from setup in its place) |
| Focus target reached | 5 of 5 days · done for this week (one-off idea: "1 of 1 day · done for this week", 8.1) | `home.focus.reached` (reused, ICU plural on `target`, 8.1) | Progress ≥ target |
| Focus with 0 days | The action only, **no bar and no count** | — | Progress = 0. "0 of 5" (or "0 of 1") is never shown in the review |
| Primary | Continue | `common.continue` | Always |

- The score card is **not a button** here (no trip to How your score works in the middle of the review). Only "See why" and "See what changed" are links; they push their screen and Back returns to step 1. "See why" goes where Home's does ([score display rules rows 7 and 8](score-display-rules.md#decision-table)): Why my score moved for a fall, What changed this week when an area was added or paused.
- **Build note (20 Dec 2026, Sulaman, RF-23):** step 1's trend line and "See why" are built. They reuse Home's: the same comparison with the last weekly score (`trendStatusFor` in `homeState.ts`, rows 7 and 8), the same status line (`ScoreStatusLine`: arrow, `home.score.trend*` text and `home.score.a11y.trend*` screen reader text, wrapping whole at 200%) and the same link (`SeeWhyLink`: Why my score moved for a fall, What changed this week when `areasChanged`). No new strings. At 150% text and up the score card stacks as on Home (section 15): same rule (`homeLayoutFor`) and same ring block (`ScoreRingBlock`, "out of 100" beside the ring, not in it); before, step 1 kept the small ring beside a narrow text column on a wide phone, with "out of 100" cut at the ring's edge (Sulaman, #453). The review waits for the last weekly score before step 1 opens (at most 3 seconds, `weeklyScoreWaitMs`; then the number alone), then keeps it; once the review is open, a quiet check-in reload (a new check-in day) never takes it back to the loading screen (Hirao, #447). With no earlier weekly score (row 4b) the number shows alone, and the first review keeps "Your first week · here's your baseline". **Row 6 (21 Dec 2026, Sulaman, #472):** "Scoring updated" and "See what changed" replace the trend line and "See why" on step 1 as on Home, only when there is a weekly score, from `scoringUpdated` in `reviewSession.ts` (the check-in's in-memory row 6 check). No new strings. Earlier note (#431): the trend line and link were not built.
- The score shown is the score **when step 1 opened**. It does not change while the user is in the review (nothing changes under the user's eyes). The review's own answers are scored as they are saved; Home shows the new number after the review ([score display rules, rule 8](score-display-rules.md#rules-for-ties)).
- No confetti, no count-up, no "Well done".

### 4.1 "What went well" lines

The first two lines that qualify, in this order. Every number comes from the review week. If none qualifies, the card isn't shown (no empty card, no "Nothing this week").

| # | English (final) | Key | Qualifies when |
|---|---|---|---|
| 1 | 6 smoke-free days this week | `weeklyReview.week.smokeFreeDays` **changed** (was "Smoke-free days: 6 of 7", which made unanswered days read as smoking days) | Quit mode, 1 or more days answered "Yes" on the Smoke-free card |
| 2 | Now counted in your score: Health numbers. | `progress.moved.newArea` (reused; English signed by Dr. Fatima, #424, the same line as [pillar detail 14.4](pillar-detail.md#144-what-changed-this-week) and [Why my score moved](why-score-moved.md)) | An area became measured this week that wasn't measured at the last weekly score. Two added areas: the first in Home order |
| 3 | 8,000 steps or more on 5 of 7 days | `weeklyReview.week.stepsDays` **changed** (word order from the inventory's fixed English) | 3 or more days at or over the step goal shown in Home's Steps row ([Home open question 4](home-and-pillars.md#10-open-questions-home-build)); Activity measured |
| 4 | 3 alcohol-free days this week | `weeklyReview.week.alcoholFreeDays` **changed** ("this week" added) | Drinker; 2 or more days answered "None" on the Alcohol card (unanswered days never count). In the app only, never in a notification, a buddy view or a share. Approved (Dr. Fatima F8) |
| 5 | Vegetables on 4 days | `weeklyReview.week.vegetableDays` **new** | 3 or more days with Vegetables on (check-in or confirmed meal logs) |
| 6 | 7 to 9 hours of sleep on 5 nights | `weeklyReview.week.sleepNights` **new** | 3 or more nights between 7 and 9 hours (the full-points band and the one above it, scoring spec 6.6) |
| 7 | Check-ins on 6 days | `weeklyReview.week.checkInDays` **new** | 4 or more check-in days |

- Each line has a filled tick circle (as Home's Today rows) and reads as plain text. No points, no targets missed, nothing about limit foods.
- Numbers use the local format (`Intl`): EN "8,000", AZ "8.000", JA 「8,000」 (AZ provisional, [glossary number format note, RF-59](../process/glossary.md#number-format-note-rf-59-halimat-14-dec-2026-provisional)). Plurals are ICU in all three languages.
- **Sleep line (row 6, RF-75).** "7 to 9 hours" here and "about 7 to 8 hours" in area detail Sleep (`pillar.sleep.why`) differ on purpose. Area detail names the full-points band (7-8 hours, 4 of 4 points); "went well" also counts the band above it (8-9 hours, 3 of 4 points, [scoring spec 6.6](../scoring/scoring-spec.md)), so a night of 8½ hours still counts as going well. Dr. Fatima's ruling: [5 Dec review F-12(c)](../meetings/2026-12-05-review/fatima.md) ("Keep 7-9 for 'went well' (no penalty band) but add a comment linking the reason; no user change needed"). Don't change either string to match the other. The code comment on `weeklyReview.week.sleepNights` in `en.ts` links the same reason (Sulaman).

### 4.2 "One thing we noticed" (Plus)

Personal insights are a Plus feature ([paywall 1](paywall.md#1-what-is-paid-and-what-is-free)). Rules for every insight, whatever the library ends up holding (paywall open question F7):
- Only from the user's own data, comparing groups of their own days ("after alcohol-free days", "on days you walked after lunch"). Never another person, never a population figure, never a guideline ("7 to 9 hours", "recommended").
- **Never causal or judging words** ("because", "helps", "caused", "improves", "boosts", "affects", "leads to", "thanks to", "due to", "so", "better", "worse", "healthier"). It says what was seen, not why. Each insight says the period and "about" or "on average".
- Never about mood, WHO-5, weight, Body, food amounts, health numbers or tobacco.
- Never negative: a template is shown only in its positive direction. If the user slept less after alcohol-free days, nothing is shown, and no template may ever read in favour of drinking.
- Never a number of drinks; never in a notification, a buddy view or a share.
- Needs at least 14 days of data in the last 28, **at least 4 days in each group** compared (raised from 3, Dr. Fatima F2), and a difference of at least the template's threshold (config). Group values are **medians**, not means, so one odd night can't make the card. Otherwise no card and no placeholder.
- **v1 list (team decision K2, 30 Nov 2026): three templates, nothing else.** Template 1 is checked (Dr. Fatima F2); templates 2 and 3 still need her check, and all follow the rules above (at least 4 days per group, medians).

| # | Template (English) | Key | Shown when (last 28 days, config) |
|---|---|---|---|
| 1 | Over the last 4 weeks, you slept about 40 minutes longer after alcohol-free days. (wording: Dr. Fatima F2) | `weeklyReview.insight.sleepAlcohol` (string 280) | Drinker; at least 3 nights after a day answered "None" and 3 after a day with drinks; sleep from a device or a confirmed morning tap; longer by 20 minutes or more. `{minutes}` rounded to 10 |
| 2 | You slept 30 minutes longer after days with over 8,000 steps. | `weeklyReview.insight.sleepSteps` **new** | Activity measured; at least 3 nights after days at or over the step goal shown in Home's Steps row (`{steps}`) and 3 after days under it; longer by 20 minutes or more. Only after "No" to the wheelchair question |
| 3 | Saturday was usually your most active day. | `weeklyReview.insight.activeWeekday` **new** (`{weekday, select, …}`) | Activity measured; each weekday seen at least twice; that weekday's average steps at least 20% above the user's own daily average |

- One insight per review: the first that qualifies in this order, skipping the one shown last week if another qualifies. Worked out on the phone (works offline, section 13).
- Adding a template later is a content and copy change that needs Dr. Fatima's check and a line in this table; it never needs a paywall change.

### 4.3 Plus teaser (Free users)

- One line of text link under "What went well": "See a personal insight here each week with Plus". Opens the paywall (entry 3.6); Back or close returns to step 1.
- At most once a calendar month, never in the first review, hidden offline, never for Plus, free-month or family-plan users. It takes no card and has no image.

## 5. Step 2: This week's questions

One question per screen. Copy is final English; AZ and JA from Seima (section 16).

### 5.1 Your typical day (first review, or whenever it's empty)

Only after "No" to the wheelchair question (Dr. Fatima, 31 Dec 2026; section 14): the answer only words the sitting question and leaves out one walking idea, and neither is there for anyone else.

| Part | English | Key |
|---|---|---|
| Title | Your typical day | `weeklyReview.typicalDay.title` |
| Helper | This helps us ask the right questions. It doesn't change your score. | `weeklyReview.typicalDay.helper` **new** |
| Answers (answer buttons, single choice) | Mostly sitting · Mostly standing or walking · Physically hard work · Shift or night work · Not working right now | `weeklyReview.typicalDay.sitting`, `.onFeet` **changed** (inventory fixed English), `.physical`, `.shift`, `.notWorking` |

- Stored on `profile.typical_day` (`mostlySitting`, `onFeet`, `physicalWork`, `shiftWork`, `notWorking`). Not scored. It changes the sitting question's wording (5.4) and filters focus ideas (section 8). Changeable later in Me → Profile.

### 5.2 Social days

| Part | English | Key |
|---|---|---|
| Question | On how many days this week did you have a real conversation with someone you care about? | `weeklyReview.q.conversationDays` **changed** ("this week" added, as in scoring spec 6.7) |
| Stepper 0-7 | "—" · "1 day" · "4 days" | `weeklyReview.value.days` **new** (plural) |
| Follow-up (only when the stepper is 1 or more) | Mostly in person, or by phone or video? | `weeklyReview.q.inPersonOrPhone` **changed** (inventory fixed English) |
| Follow-up answers (answer buttons, stacked) | In person · About half and half · By phone or video | `weeklyReview.q.inPerson`, `.halfAndHalf` **new**, `.byPhone` |

- The follow-up appears under the stepper once the stepper has a value, on the same screen (no extra screen). At 0 it is hidden and nothing is stored for it.
- **New in 1.0: a middle answer.** The scoring rule ("calls count as half a day") needs a share, and `call_share` stores 0 to 1. Three answers map to 0, 0.5 and 1 (Hirao H1).
- Stepper rules in 5.7.

#### 5.2.1 The logged line (step 3c)

Halimat, 2 January 2027. **Approved by the founder, 2 January 2027 (decision 111); not built yet:** [activities-and-people.html](wireframes/activities-and-people.html), frames 20 to 22 and 28. Rule: [Dr. Fatima's ruling 1.3](../compliance/rulings-2027-01-02-step3.md#13-conditions-for-saving).

**"You logged time with people on 3 days."** stands between the question and the stepper when the person logged time with people in this review week.

| Logged in the review week | The line | The stepper |
|---|---|---|
| 1 or more days | "You logged time with people on 1 day." / "You logged time with people on 3 days." | "—" |
| None, or it can't be read | No line, and nothing in its place. Never "0 days" | "—" |
| The week is already answered | The line still shows | The person's own answer, also 0 |

- **Days, not entries:** family and a call on one day are 1 day.
- **It fills in nothing.** The first tap on the stepper works as always. Skipped with logged days: the week is "not answered".
- It never says "only", compares nothing, and doesn't change when the answer differs from it.
- Look as the recorded line in 15.1: body text in the normal colour, no icon, box or button. It is read when the review opens and doesn't appear or change later on that visit, so no button moves.
- The same line on the extra card in the check-in (12.1), for the skipped week.
- **Not on the strength question.** Logged strength gets its words with pull request 4, together with the recorded line (5.3), so that there is never a second number.
- **Screen reader:** question, line, stepper ("Days with a real conversation, not set"). The line isn't announced by itself. **200%:** it wraps and scrolls with the question; "Continue" stays in the footer.
- **Test IDs:** `weeklyReview.social.logged`, `checkIn.catchUp.logged`.

AZ and JA: Seima's drafts, 2 January 2027; **Dr. Fatima's meaning check: both approved, 2 January 2027, for team builds only, from the back-translations (not native approval).** The native review (batch 52) is open.

| # | New English | AZ | Back-translation | JA | Back-translation | Key | Dr. Fatima on the English, 2 January 2027, for team builds only |
|---|---|---|---|---|---|---|---|
| 17 | You logged time with people on {days, plural, one {# day} other {# days}}. | Başqaları ilə vaxt qeyd etdiyiniz günlər: {days, plural, one {#&nbsp;gün} other {#&nbsp;gün}} | Days you logged time with others: 1 day / 3 days | 人と過ごした時間を記録した日：{days, plural, other {#日}} | Days you logged time spent with people: 1 day / 3 days | `weeklyReview.q.peopleLogged` | Signed, changed: after the question, "this" would mean "a real conversation with someone you care about", and the app doesn't know that. It replaces "You logged this on 3 days" in ruling 1.3. AZ, JA approved as a label with a number. Native reviewer: can 「日：3日」 be read as the 3rd of the month? If so, 「日数：」 |

AZ and JA use a label and a number, without a full stop, as the other day counts in the app do: a full sentence with "1 gün" or 「1日」 sounds more easily like "only 1 day". `&nbsp;` is `\u00A0` in `az.ts`; in `ja.ts` a word joiner (`\u2060`) goes between `#` and 「日」.

**Checks:** 1 and 3 days; none; three entries on one day give "1 day"; an entry on the day before the review week isn't counted; 3 logged days and Skip: `social_days` is `null`; an entry deleted before the review opens isn't counted; health agreement off: no review at all (14).

### 5.3 Strength days

| Part | English | Key |
|---|---|---|
| Question | On how many days this week did you do strength exercise? | `weeklyReview.q.strengthDays` **changed** ("this week") |
| Helper | For example weights, resistance bands, exercises like push-ups and squats, or heavy gardening such as digging. | `weeklyReview.q.strengthHelper` **new** (heavy gardening added, Dr. Fatima F6) |
| Recorded line, under the helper and above the stepper | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} this week. Include any days you didn't record. | `weeklyReview.q.strengthRecorded` **new**, signed 27 Dec 2026 |
| Stepper 0-7 | as 5.2 | `weeklyReview.value.days` |

Drawing: [active-minutes.html](step2-2026-12-27/active-minutes.html), 1 and 2.

- **Everyone is asked, every week** (27 Dec 2026, [ruling 6.3](../compliance/rulings-2026-12-27-active-minutes.md#63-the-weekly-strength-question-accepted)). A watch doesn't see push-ups at home, so "nothing recorded" isn't "nothing done". This replaces the rule that left out people with recorded strength workouts.
- **The recorded line** is plain body text, in the normal text colour, with no icon, no box and no button.
  - It shows only when the review week was read completely and has 1 day or more. **Never "0 days".** At 0 days, without access, or when the week couldn't be read completely, there is no line and nothing in its place.
  - Only days with at least 10 recorded minutes of strength are in the number (scoring spec 6.4).
  - **Nothing is filled in.** The stepper starts at "—" and its first tap goes to 1, whatever the line says.
  - The number is read when the screen opens and doesn't change while the person is on it.
- **What counts:** the person's answer, also 0. Without one, the recorded days. Without both, the week is "not answered", never 0. Skip and an untouched "—" are the same. No message says which one was used, and there is no reminder.
- **`/add/strength`** shows the same line, because it asks the same question about the same week.
- **Voice logs (not built yet):** still one line, with each day counted once, never two numbers. Its words go to Dr. Fatima when it is built. This replaces `weeklyReview.q.strengthLogged`.
- **Already answered this review week in Areas to add (`/add/strength`, 26 Dec 2026):** the stepper opens with that answer filled in. A change replaces it; leaving it keeps it. One answer per week, never two.

### 5.4 Sitting and TV

| Part | English | Key |
|---|---|---|
| Question 1, typical day not "Not working right now" | On a typical day this week, how many hours did you sit, not counting work? | `weeklyReview.q.sittingHours` **changed** (inventory: "outside work" reads as "outdoors") |
| Question 1, typical day "Not working right now" | On a typical day this week, how many hours did you sit? | `weeklyReview.q.sittingHoursAll` **new** |
| Helper | Include time at home, in the car and on transport. | `weeklyReview.q.sittingHelper` **new** |
| Question 2 | And how many hours a day of TV or videos? | `weeklyReview.q.screenHours` **changed** ("a day", because the score is per day) |
| Steppers, half hours, 0-16 | "—" · "4 hours" · "6.5 hours" | `weeklyReview.value.hours` **new** (decimals from `Intl`: AZ "6,5 saat", JA 「6.5時間」) |
| One-tap repeat under each stepper, when last week has a value | Same as last week · 6 hours | `weeklyReview.sameAsLastWeek` **new** |

- Both questions are on one screen at default text. From 150%, question 2 appears only after question 1 has a value (section 15 says what happens if question 1 is left empty).
- Each half is stored and scored on its own: sitting answered and TV not is a valid week (scoring spec 6.1).

### 5.5 Cigarettes (smokers not in quit mode)

| Part | English | Key |
|---|---|---|
| Question | About how many cigarettes a day this week? | `weeklyReview.q.cigarettes` **changed** (inventory fixed English) |
| Stepper 0-99 | "—" · "1 cigarette" · "10 cigarettes" | `weeklyReview.value.cigarettes` **new** (plural; JA counter 本) |
| Same as last week | Same as last week · 10 cigarettes | `weeklyReview.sameAsLastWeek` |
| Soft offer, under the stepper, when the answer is 1 or more and lower than the last answered week in the last 8 weeks (or else the onboarding count) | Fewer cigarettes than last time. Would a quit plan help? | `weeklyReview.q.quitOffer` **changed** (Dr. Fatima F3) |
| Soft offer when the answer is 0 | No cigarettes this week. Would a quit plan help you stay smoke-free? | `weeklyReview.q.quitOfferZero` **new** (Dr. Fatima F3) |
| Offer buttons | See the quit plan (secondary) · Not now (text) | `weeklyReview.q.quitOfferOpen` **new**, `common.notNow` |

- Shown when `tobacco.status` is `current` and `tobacco.products` includes cigarettes. Hookah, cigars and vapes only: not asked in v1 (Dr. Fatima F7: acceptable, the count isn't scored). Heated tobacco: Dr. Fatima recommends asking heated tobacco users the same question as "cigarettes or heated tobacco sticks" (F7; Kataoka decides, not a safety blocker).
- **Not scored.** Cutting down doesn't change the score (scoring spec 6.3). It feeds the optional cut-down counter and this offer only.
- The offer is plain text in place, never a dialog, no colour. "See the quit plan" pushes the quit plan entry ([other screens](other-screens.md)); Back returns here with the answer kept. **Once shown, it isn't shown again for 4 weeks, whether or not "Not now" was tapped** (config `weeklyReview.quitOfferHideWeeks`; Dr. Fatima F3). An answer of 0 never changes the smoking status or the score; only the quit plan's quit date or the status re-check does (scoring spec 6.3).

### 5.6 Fill in other days

| Part | English | Key |
|---|---|---|
| Title | Fill in other days this week? | `weeklyReview.q.missedDays` **changed** (was "Any days we missed?", on the tone scan list) |
| Helper | Only if you remember. Days you leave empty don't lower your score. | `weeklyReview.otherDays.helper` **new** |
| Day row | Thursday 26 November · Add | `{date}` from `Intl`; `weeklyReview.otherDays.add` **new** |
| Day row after an answer | Thursday 26 November · Added ✓ | `weeklyReview.otherDays.added` **new** |
| Inside an open day: food question 1 | What did you eat that day? + the check-in's good-group chips and "None of these" | `weeklyReview.otherDays.foodQuestion` **new**; chips `checkIn.food.*` |
| Food question 2 | Any of these that day? + helper, Yes · No, then the limit chips | `weeklyReview.otherDays.limitQuestion` **new**; `checkIn.food.limitHelper`, chips `checkIn.food.*` |
| Alcohol (drinkers) | Alcohol that day: None · 1 · 2 · 3 or more | `weeklyReview.otherDays.drinksTitle` **new**; answers `checkIn.drinks.*` |

- **Shown when** at least one day qualifies, and:
  - the review week has fewer than 4 check-in days (config `weeklyReview.catchUpBelowCheckInDays` = 4), or
  - it has 4 or more, but fewer than 3 days with both food answers (the days Food needs for the score, scoring config `minimumData.foodLoggedDays`). Then half-answered food days are listed (RF-260; Dr. Fatima and Kataoka, 1 Jan 2027), or
  - for drinkers ("Yes" in setup or Profile), it has 4 or more, but fewer than 4 days with an Alcohol answer, today included (scoring config `minimumData.alcoholDaysAnswered`). Then days without an Alcohol answer are listed (RF-310; Dr. Fatima, 2 Jan 2027, `docs/compliance/rulings-2027-01-02-step3.md`, section 8). A number that a log filled in is an answer.
- **Half-answered food day:** only one of Food question 1 and question 2 is answered. "Yes" to question 2 with no food chosen makes a day half-answered too. Such a day counts for Food only once both are answered; scoring each half isn't planned for Version 1.
- **Days listed:** days of the review week, on or after the onboarding day, before today, where Food question 1 **or** question 2 is unanswered, or (drinkers) Alcohol is unanswered. Newest first, at most 6. With 4 or more check-in days: only the half-answered food days and the days without an Alcohol answer, each while its own rule above holds, with the same limits.
- **A day listed only for its Alcohol answer asks only Alcohol** (RF-310), also if one food question is answered but the week has enough food days. Nothing is chosen beforehand, an empty day is never saved as "None", and nothing says why the day is listed, how many answers are missing or that Alcohol isn't measured. A day filled in during this review keeps the questions it had.
- Tapping a row opens it in place (one open at a time; opening another closes the first). The controls behave exactly like check-in cards D and C ([daily check-in 3](daily-check-in.md#3-cards-final-copy)): same answer rules, "Clear", nothing untapped stored. Answers already given for that day are shown in place.
- **After opening (look part 5):** the screen scrolls so that the opened day's row is at the top, with its first question right under it. No animation with reduced motion. Screen reader focus stays on the row. Closing a day doesn't scroll.
- **A half-answered food day says "Add"** (RF-260), on the row and for the screen reader, and "Added ✓" once both food questions are answered. It opens with the given answer filled in and the other one empty. No "incomplete", no "missing"; leaving it changes nothing, and an open question is never saved as "No".
- **What each row shows (RF-203):** existing texts only, normal colours, no warning.
  - Nothing complete yet, also with one of the two food questions answered: "Add".
  - Drinkers with only one of Food and Alcohol complete: two lines, "Food · Added ✓" and "Alcohol · Add", or the reverse. A half-answered food day with Alcohol answered reads "Food · Add" and "Alcohol · Added ✓". The screen reader says the date and both lines.
  - Only Alcohol is asked: "Alcohol · Add", so the row and the screen reader don't speak of food. No new text.
  - Everything asked for that day is answered (non-drinkers: Food only): "Added ✓".
- **Opening the step again, also after "Change answers" (RF-203):** days filled in during this review stay listed with their row text, so a wrong answer can be corrected here, and the step stays even if those days bring the week to 4 check-in days. Days completed in the normal check-in stay hidden. With no day left to list, the step is left out. The phone remembers the days filled in with the review's other local state; a health erase deletes them.
- Answers save on tap to `checkins` for that day and trigger the past-date recalculation (scoring spec 10). Mood, sleep and smoke-free are never asked for past days.
- Continue leaves at any time. This screen is outside the 1-minute budget (about 15 seconds a day).

### 5.7 Stepper rules (all steppers in the review)

Uses the existing `Stepper` component (`apps/mobile/src/components/OnboardingParts/Stepper.tsx`): minus, value, plus; 56 pt buttons.

| | Social days | Strength days | Sitting | TV | Cigarettes | Weight, waist |
|---|---|---|---|---|---|---|
| Range | 0-7 | 0-7 | 0-16 | 0-16 | 0-99 | Number pad (6.2, 7.4) |
| Step | 1 | 1 | 0.5 | 0.5 | 1 | — |
| First tap from "—" jumps to (`start`) | 3 | 1 | 4 | 2 | Last answer, else onboarding count, else 10 | — |

- Starts at **"—"**; screen reader "Not set" (`common.stepper.notSet`). Either button's first tap sets `start`; after that, plus and minus move by one step.
- **Tapping the value** opens the number pad to type the value (needed for hours and cigarettes, so 6.5 hours isn't 6 taps). Outside the range: the field shows the nearest allowed value; no error message.
- **Leaving while typing (RF-168, also weight and waist):** Continue, Done, Close, Back and Android Back save the typed number first. **Leaving the app saves it too**, because the phone may close the app in the background; the field stays as it is, and no question or line appears. The check-in does the same. If it is outside the range, it isn't saved, and an earlier answer stays: the person wouldn't see the changed value. Skip, "Clear" and "Same as last week" drop the typed number.
- **"Same as last week · {value}"** is a secondary text button (48 pt) under the stepper when the previous week's row has a value for this question. The previous week is the one that ends on the review day before this one; if that review was skipped, there is no button. One tap sets that value; it is an answer, not a pre-fill.
- **"Clear"** (`common.clear`; already `checkIn.clear` in `en.ts`) appears at the end of the question line once it has a value and sets it back to "—" (stores `null`).
- Never a slider (design foundations 3).

## 6. Step 3: Monthly block

**Due** at a review when all are true: it isn't the first review; no complete WHO-5 has been saved in this calendar month; WHO-5 wasn't skipped in an earlier review this calendar month. So a skipped **review** brings it back next week; a skipped **WHO-5** waits for next month. Weight has its own rule (6.2). If only weight is due, the block is just the weight screen. An answer dated after today (the phone's clock was ahead) doesn't count as given, here, for weight and in section 7 (RF-277, RF-280).

### 6.1 WHO-5 wellbeing

- Five statements, **one per screen**, each with six answer buttons. Official WHO-5 wording in each language, with that language's **official answer order**, top to bottom (Dr. Fatima F1):
  - **EN** (WHO 2024): All of the time · Most of the time · More than half of the time · Less than half of the time · Some of the time · At no time (stored 5 to 0).
  - **JA** (WHO-5-J, Awata et al.): いつも · ほとんどいつも · 半分以上の期間を · 半分以下の期間を · ほんのたまに · まったくない (stored 5 to 0). The six-answer version, never the four-answer S-WHO-5-J.
  - **AZ:** off at launch (F1).
  - The wireframes' reversed order ("At no time" first) is wrong. Never shortened, never reordered to fit.
- On statement 1 only, the **official instruction** replaces the app intro line (`weeklyReview.who5.instruction` **new**, licensed text). EN: "Please indicate for each of the five statements which is closest to how you have been feeling over the last two weeks." The WHO sheet's example sentence and "higher numbers mean better well-being" are left out because no numbers are shown; that is an adaptation listed in the WHO licence request **(verify)**. `weeklyReview.monthly.intro` is **retired**.
- On statements 2 to 5, above the statement, secondary text: "Over the last two weeks" (`weeklyReview.who5.timeFrame` **new**; a shortened form of the official time frame, also listed in the licence request **(verify)**).
- **"Need help?"** link (G44, `help.link`) at the bottom of every WHO-5 screen, always visible, in the same place and style as on the check-in Mood card, whatever the answers: never larger, highlighted or moved by an answer. Answers never open Need help and never trigger anything (PRD F13, compliance 2.2 rule 4). The WHO sheet's cut-off comment (raw score below 13) is never used anywhere in the app (F1).
- Answer buttons auto-advance (section 3). Back shows the earlier answer ticked.
- **No result screen, no score, no "thank you", no alerts.** After statement 5 the next screen simply opens.
- **Stored only when all five are answered:** `periodic_answers` row, `answer_type = 'who5'`, `value` = raw total 0-25, `item_answers` = the five answers 0-5 in statement order. Until then the answers are a draft on the phone (kept until the review window ends, so Back or "Change answers" can finish it). A skipped statement means no WHO-5 this month.
- Behind a feature flag per language (`weeklyReview.who5Enabled`), off until the WHO-5 licence and the validated translation for that language are confirmed ([licence requests](../compliance/licence-requests.md)). Off: the block is weight only.

### 6.2 Weight (users without a smart scale)

| Part | English | Key |
|---|---|---|
| Title | Your weight | `weeklyReview.weight.title` **new** |
| Field | Number pad, in the person's unit (kg or lb), with the unit choice under it. Changing the unit after a number is saved: [Language and units 3, rule 5](language-and-units.md#3-unit-rules-from-1e) | — |
| Link | Why we ask | `common.whyWeAsk` |
| Primary | Continue | `common.continue` |
| After saving, "hide weight numbers" on | Saved | `common.saved` |

- **Due** when no weight from Apple Health or Health Connect in the last 35 days (no smart scale) and the latest weight is older than 28 days.
- No last value shown, no comparison, no BMI, no picture of a scale. With "hide weight numbers" on, the field shows dots while typing and only "Saved" after.
- Stored in `periodic_answers` (`answer_type 'weight'`, kg, converted from lb in app code), not in `health_daily` (Hirao H4, decided: [architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao) decision 4).

## 7. Step 4: Quarterly block

**Due** when 13 weeks or more have passed since the first review (config `weeklyReview.quarterlyEveryWeeks`) and since the last quarterly block was shown, the monthly block isn't due this week, and at least one item below is due. Items:

| Item | Due when | Screens |
|---|---|---|
| Purpose | Latest answer missing or older than 10 weeks (valid 4 months, scoring spec 5) | 2 |
| Close people | Missing or older than 22 weeks (valid 6 months) | 1 |
| Groups | Missing or older than 22 weeks | 1 |
| Waist | The user has added a waist before, and the latest is older than 22 weeks | 1 |

An answer or a last quarterly block dated after today (the phone's clock was ahead) doesn't count, so it delays nothing (RF-280).

Intro line on the first quarterly screen only: **"A few questions we ask every 3 months."** (`weeklyReview.quarterly.intro` **new**).

| Item | English | Answers | Key | Stored (`periodic_answers`) |
|---|---|---|---|---|
| Purpose 1 | I have a clear sense of purpose in my life. Helper on both purpose screens: "How true is this for you?" (`weeklyReview.quarterly.purposeHelper` **new**) | Not really · A little · Mostly · Completely (Dr. Fatima F5; stored 1-4; Kataoka to accept) | `weeklyReview.quarterly.purpose1`, `.purposeAnswer1`…`4` **new** | When both statements are answered: `answer_type 'purpose'`, `value` = average (1-4, one decimal), `item_answers` = the two answers |
| Purpose 2 | Most days I do things that feel meaningful to me | as above | `weeklyReview.quarterly.purpose2` **new** | (same row) |
| Close people | How many people could you count on if you had a problem? (Dr. Fatima F4; the same change on onboarding screen 7 and scoring spec 6.7) | 0 · 1 or 2 · 3 to 5 · 6 or more | `weeklyReview.quarterly.closePeople`, answers **new** | `'close_people'`, `value` = 0, 1, 3 or 6 (lower end of the band; scoring 6.7 bands) |
| Groups | Are you part of a club, team, volunteer group, class or community that meets regularly? | Yes · No | `weeklyReview.quarterly.groups`, `common.yes`, `common.no` | `'groups'`, `value` = 1 or 0 |
| Waist | Your waist, with an illustration of where to measure, number pad (cm or in) | — | `weeklyReview.waist.title` **new** | `'waist'`, `value` in cm |

- Purpose follows the WHO-5 rule: stored only when both statements are answered.
- "0" close people is a valid answer: no follow-up, no message, no Need help link.
- Fitness tests (chair stand, walk test) are **Coming soon** (PRD 8); nothing in v1.

## 8. Step 5: Next week's focus (the focus picker)

The same screen opens from Home's focus card "Choose a focus" (no review around it: no step line, no Back to step 4, Save closes to Home).

| Part | English | Key |
|---|---|---|
| Title (G41) | Next week's focus | `weeklyReview.focus.title` **changed** (was `weeklyReview.goal.title` "One goal for next week") |
| Line above the ideas | Ideas for Activity | `weeklyReview.focus.ideasFor` **new** (`{area}` from `term.pillar.*`) |
| Three ideas (answer buttons, single choice) | From the focus library, for example "A 10-minute walk after dinner" | Focus library content keys |
| Keep (answer button, two lines) | Keep this week's focus / Walk 20 minutes after lunch | `weeklyReview.focus.keep` **changed** (was "Keep this week's goal") |
| Text link | Choose another area | `weeklyReview.focus.otherArea` **changed** (key renamed from `goal`) |
| Primary | Save my week | `weeklyReview.focus.save` (key renamed; Seima may translate it as "save and finish", inventory 304) |
| Toast after saving (all text sizes) | Week saved. See you next Sunday. | `weeklyReview.focus.savedToast` **new** (`{weekday, select, …}` per language) |

**Which area is suggested**
- Scoring spec 9, worked out **when this screen opens**, so it uses the answers just given: measured areas, minus Smoke-free for current smokers, minus areas dismissed in the last 4 weeks, minus areas with no fitting idea after the `ideasFor` filters (8.2; for example every one-off in the area done in the last 4 focus weeks); the area with the most points to gain (`weight × (1 − fraction)`), ties to the higher weight. Points are never shown or mentioned.
- No candidate (for example fewer than 6 areas and none measured but Smoke-free): the onboarding main focus area, if it has a fitting idea after the `ideasFor` filters. Nothing at all: the line and ideas are left out and only "Choose another area" shows.

**Ideas**
- Three from the focus library (content file, not config) for that area, in library order, minus this week's action and minus ideas that don't fit the user: typical day (no "walk after lunch" ideas for shift or night work), the wheelchair question (below), quit mode, alcohol (no Alcohol idea without a "Yes" in setup; "An alcohol-free day", as an idea or as "Keep", only by the rule in [focus detail 10.2](focus-detail.md#102-targets-idea-by-idea) row 9; RF-146), and one-off ideas already done in the last 4 focus weeks (8.1). Each idea has a stable id, its text, its check type and its target days ("5 days"; one-off ideas "1 day", 8.1).
  - **After "Yes" to the wheelchair question, and without an answer** (Dr. Fatima, 31 Dec 2026): no walking, step, standing or garden idea, also not `activity.moveEveryHour`, `fitness.chairStands` or `body.walkAfterMeal` (`onlyWithoutWheelchair` in `apps/mobile/src/consts/weeklyReview.ts`). No Activity idea is left, so Activity isn't offered as a focus area. "Strength exercise on 2 days" stays. A running focus with such an idea is no longer shown or counted. Its saved row stays, so it is back after "No", but only until a saved review ends its week. After a skipped review it starts again once only if the answer is "No" (12).
- "Keep this week's focus" shows only when a focus exists this week and isn't one of the three.
- With an active quit plan, a Smoke-free focus is never kept or copied forward (no "Keep" answer; nothing ticked writes no row). The same for "An alcohol-free day" when it may not be offered now (RF-146). **Without the person, after a skipped review (12):** a Smoke-free focus with an active quit plan doesn't start again, and "An alcohol-free day" never does (Dr. Fatima, 1 Jan 2027). Picking it again runs the whole check. "Keep" by the person stays, with the check.
- **Another phone on the account (RF-267; Halimat, 31 Dec 2026):** "An alcohol-free day" needs a sync since the app was opened. Nothing waits for it: without one the next idea that fits takes its place, with no text about why, and the idea comes only the next time the ideas open. If it was picked and can't be saved now, "Save" saves nothing of the focus, the review stays open with this week's answers saved, and under the button stands "That didn't go through. Check your internet connection, then try again." (`common.actionError`), read out each time while focus stays on the button. With nothing picked, the week is saved without carrying the idea on, with no extra message; from the day after the review Home shows "Pick one small step for this week." and "Choose a focus". If the sync rules it out, its row goes and focus stays. If it was ticked, nothing is ticked now, "Pick one small step for this week." (`home.focus.pick`) is read once while the picker is in front, and a tap on "Save" in the next second does nothing (no message, no disabled look; a second tap works). With one phone nothing changes.
- **Nothing is pre-selected.** One tap ticks one answer; tapping another moves the tick. There is no way to un-tick except choosing another answer; saving with nothing ticked keeps this week's focus (except a Smoke-free focus during an active quit plan, or a one-off done this week: then no row is written).

**Choose another area**
- Pushes "Choose an area" (`weeklyReview.areaPicker.title` **new**), a list of measured areas in Home's group order (Physical, Daily habits, Mind and people, Health numbers), each row with its level word, 48 pt or more. Smoke-free is left out for current smokers. **Any area with no fitting idea after the `ideasFor` filters is left out too**, so no row leads to an empty list (general rule; Kataoka, 18 Dec 2026; 8.2). Under the title: "Only areas with data are listed. You can add more from Home." (`weeklyReview.areaPicker.helper` **new**).
- Tapping an area returns to the focus step with "Ideas for {area}" and its three ideas; any tick is cleared. Back returns with nothing changed.

**Save my week**
- Writes next week's `focus` row (`week_start` = review day + 1): the ticked idea's area and action id, `progress_days` 0. "Keep" or nothing ticked: a copy of this week's area and action. No focus this week and nothing ticked: no row (Home shows "Pick one small step for this week.", `home.focus.pick`). With an active quit plan, a Smoke-free focus is never kept or copied forward (no "Keep" answer; nothing ticked writes no row).
- If the saved area is not the suggested one, the suggested area is written to `dismissed_pillars` on the new row.
- Marks the review done (Build notes, `completed_at`), closes to Home and shows the toast. "See you next {weekday}." uses the user's review day. The toast is announced and stays at least 4 seconds. **Changed in 1.0:** the closing line is in the toast at every size (no second line in the footer), so the footer keeps one button.
- **Home after saving on review day:** the focus card shows the new focus with **"Starts tomorrow"** in place of the bar (`home.focus.startsTomorrow` **new**, [Home 5](home-and-pillars.md#5-this-weeks-focus-card-slot-e)). From tomorrow it reads "0 of 5 days · starts today" (a one-off idea: "0 of 1 day · starts today", 8.1), then counts.
- **A one-off focus that was done this week** (8.1) is never copied forward: no "Keep" answer for it, and with nothing ticked no row is written, so Home shows "Pick one small step for this week."
- **A saved review that writes no row ends the focus:** from the day after the review there is none, on Home, the area pages and the picker (31 Dec 2026; before, the old one stayed until day 10). A focus chosen on review day before the review is saved goes on. One chosen that day after the review was saved is for next week: it starts tomorrow, and this week's row stays as it is (Kataoka, 1 Jan 2027). **After a skipped review** the focus ends on the review day and starts again once the next day (12, RF-295). A first focus that starts on the review day or the day before runs to the next review day first (RF-294). A focus changed on one of those days ends with its week, and starts again at 0. If the focus was changed on review day and the review is then saved without a focus for next week, the changed focus also starts again once the next day, at 0, by the rules in 12.

### 8.1 The focus library: check type and target (one-off ideas, 1 Dec 2026)

Every focus library entry (content file) has: a stable `id` (≤ 64 characters), its area, its text key (`focusIdea.<pillarId>.<id>`), a **check type** (`automatic` or `tap`, team decision K6) and a **target** in days (`targetDays`). Most ideas are habits with a target of 3 to 7 days. A few are **one-off ideas** with a target of **1 day**.

**Which ideas may have a 1-day target.** All four must be true; a content-file test fails the build otherwise:
1. **It's done once and then it's done.** Doing it a second time in the same week adds nothing (a conversation, setting something up). A habit is never 1 day, even a hard one: "Go to bed by 23:00" or "A 10-minute walk after dinner" stay at their normal targets.
2. **Check type is `tap`.** The phone can't see a one-off action, and an `automatic` check measures repeated behaviour. `targetDays: 1` with `check.type: 'automatic'` is invalid.
3. **A bigger target would make it unreachable or absurd.** With 5 days the user would be asked to have the same talk five times, or would see "1 of 5 days" all week, which reads as failing.
4. **Dr. Fatima has checked the wording** (no health claim, no blame of anyone), as for every idea.

**v1 library: the one-offs in this list** (changed 4 Dec 2026 from "exactly one", story WR12; full targets table and the check field in [focus detail 10](focus-detail.md#10-focus-library-check-field-and-targets-settled-4-dec-2026-round-26)): `smokeFree.smokeFreeHome`, ~~`smokeFree.tellSomeone`~~ (**dropped**, Dr. Fatima signed 18 Dec 2026, #405; 8.2), `smokeFree.cravingPlan`, `healthNumbers.bookCheck`, `familyFriends.trySomething`, `purpose.lookForward`. The content test fails the build for any other `targetDays: 1`. The check type is the entry's `check` field in Hirao's `FocusCheck` shape (`{ type: 'tap' }` or `{ type: 'automatic', measure }`). `smokeFreeHome` "Talk with the people you live with about smoking outside" (Dr. Fatima F8, 1 Dec 2026; [area detail 11](pillar-detail.md#11-smoke-free)) is shown only when the home answer is "someone". A "get a reading" idea for Health numbers would also be one-off, but waits for the usability round (team decision K4). Hirao: `targetDays` must accept 1 (1-7).

**Home's focus card** ([Home 5](home-and-pillars.md#5-this-weeks-focus-card-slot-e)) uses the same states and keys as any focus; only the numbers and the plural change:

| State | Card | Bar |
|---|---|---|
| Saved on review day | "Starts tomorrow" | None |
| First day of the focus | "0 of 1 day · starts today" (`home.focus.startsToday`) | Empty |
| Not done yet, later days | "0 of 1 day" (`home.focus.days`) | Empty |
| Done (today, or yesterday marked before 12:00) | "1 of 1 day · done for this week" (`home.focus.reached`) | Full. No praise word, no confetti, no colour change |

The "0 of 1 day" line is plain and neutral, as "0 of 5 days" is on a first day. Screen reader: "This week's focus, Smoke-free. Talk with the people you live with about smoking outside. 1 of 1 day, done for this week. Button."

**Tapping the card** opens **focus detail**, as for every focus (Home 5). The card itself never marks anything done: one tap target, one behaviour, and no risk of a scroll ticking it by accident. In focus detail (K6):
- Not done: primary **"Done today"**. Before 12:00, the yesterday option from K6 also shows, **but only for a day inside this focus's own counting range** (a focus chosen today can't mark yesterday).
- Done: "Done today" is replaced by the reached line "1 of 1 day · done for this week" and a text link **"Undo"** for the rest of that check-in day (K6 undo rule). Undo brings back "0 of 1 day" and the "Done today" button. After that check-in day ends, no undo and no button: for a one-off, a second "Done today" in the same week would count nothing, so it isn't offered. ("Change focus" stays.)
- Focus detail is now specced in full in [focus-detail.md](focus-detail.md) (4 Dec 2026), which follows these one-off rules (its sections 5.1, 5.2 and tests 20-22).

**"Make it my focus" mid-week (area detail 13, K2).** The one-off keeps its own target: "normal target" means the action's library target, which is 1 here. So:
- **Changing to it:** it counts from today, "0 of 1 day · starts today", and can be done the same day. Never a target cut to the days left (K2) and never the old focus's target.
- **Changing away from it after it was done:** its 1 day stays counted in its history (K2); the new focus shows its own target from today.
- **Offering it again:** once a one-off idea has been counted in a focus week, it isn't offered as an idea (area detail 5.3, the picker's three ideas, "Keep") for the rest of that week **and the next 4 focus weeks**, the same window as `dismissed_pillars`. It comes from the counted days of the week being chosen for and the 4 focus weeks before it (each day's own action id), so a one-off counted before a mid-week change still counts. No new column. After that it may be offered again while the home answer is still "someone". Not done in its week: no such rule, it can be kept or offered again at once.

**How the weekly review counts it.**
- Counted days are 0 or 1 (`done_days` holds at most one date, H9; `progress_days` at most 1). Reached = 1. Focus progress never changes the score and adds no "What went well" line (4.1).
- **Step 1, focus result card:** done: full bar and "1 of 1 day · done for this week". Not done: the action only, no bar and no count (the "Focus with 0 days" row), so "0 of 1 day" never appears in the review.
- **Step 5, focus picker:** done: no "Keep this week's focus" and not among the three ideas (rule above); nothing ticked writes no row. Not done: "Keep" is offered as usual, and next week starts again at "0 of 1 day".
- **Skipped review** (12): a done one-off doesn't start again (it would read "done" for a week the user never did it in); Home shows "Pick one small step for this week." A not-done one-off starts again as usual. Done in that second week, it stays as done, and is held back for the 4 focus weeks after it.

**Strings: ICU plurals on `target`** (Seima, aligned with her one/other conversion; whole sentence inside each branch so AZ and JA can reorder). English is final:

| Key | English (ICU) | Renders |
|---|---|---|
| `home.focus.days` | `{target, plural, one {{done} of # day} other {{done} of # days}}` | "0 of 1 day" · "3 of 5 days" |
| `home.focus.reached` | `{target, plural, one {{done} of # day · done for this week} other {{done} of # days · done for this week}}` | "1 of 1 day · done for this week" · "5 of 5 days · done for this week" |
| `home.focus.startsToday` | `{target, plural, one {{done} of # day · starts today} other {{done} of # days · starts today}}` | "0 of 1 day · starts today" · "0 of 5 days · starts today" |

- The plural is on `target`, not `done` ("0 of 1 day", "1 of 5 days").
- **AZ:** `one` and `other` are the same text (no plural noun after a number; the "Günlər: {done}/#" pattern from batch 3 rows 211-213, with the row 213 fix "bu həftəlik tamamlandı" for `reached`).
- **JA:** CLDR gives Japanese only `other`, so a `one` branch is never chosen; keep `one` and `other` identical for the shared structure. **Check (Seima, native reviewer):** with target 1 the batch 3 pattern gives 「1日中0日」, and 「1日中」 reads as いちにちじゅう ("all day long"). If it does, use an `=1` branch (exact match, works in JA) with a different shape, for example 「{done}/1日」; Seima's call.
- `home.focus.a11yLabel` takes the rendered progress line, so it needs no change.

### 8.2 `smokeFree.tellSomeone`: dropped (signed by Dr. Fatima 18 Dec 2026, #405, RF-112)

**Status: decided.** Dr. Fatima signed the drop for every group on 18 Dec 2026 (#405): delete, don't reword. Her `cravingPlan` ruling below is decided too. What's left is build and string work (end of this section).

**The finding (Dr. Fatima, #400 review, 18 Dec).** "Tell someone you're staying smoke-free" (`focusIdea.smokeFree.tellSomeone`) reads as the social prompt about quitting that her [vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md) does not allow (section 4, "Not allowed": "Tell a buddy", "Share your progress" or any social prompt about quitting; section 7.2, decision 62). Smoking status is health data that is never shared, and a prompt pressures the user to disclose it.

**Who can actually see it.** Only in the focus picker (this section; also opened from Home's "Choose a focus"), among the Smoke-free ideas, or as "Keep this week's focus" once it is the focus. Area detail's next step and onboarding screen 8 never show it: for Smoke-free they offer only `smokeFreeHome` (`firstIdeaForArea`, [area detail 11](pillar-detail.md#11-smoke-free)). Smoke-free reaches the picker only when it is measured, its level is not `quitPlan`, no quit plan is active and it wasn't dismissed in the last 4 weeks (scoring spec 9; `isFocusCandidate`). That leaves three groups:

| Group | How often Smoke-free comes up | What "Tell someone you're staying smoke-free" means to them |
|---|---|---|
| **Vape-only, no active quit plan** (never started one, chose "No, not right now", or a plan that ended on 3-of-7 slips at the anniversary, ruling 7.1 item 3) | **Often suggested:** 3 of 13 points leaves 10 to gain, usually the biggest gap | Inaccurate: they vape, so "smoke-free" is the wrong term for them (ruling 4, row 2; glossary G107; batch 9 row 30 asked exactly this). It also invites them to announce something about their nicotine use |
| **Former smokers and vapers, any time since quitting**, including anyone whose quit plan has just finished ("Yes, keep my quit date", which can be days after the quit date, or quietly at the first anniversary, decision 61) | **Often suggested** in the first year: 6 of 13 leaves 7 to gain | Exactly a social prompt about quitting, the week after the plan that was built without one (7.2). At the anniversary it would also break "quietly" (7.1 item 4) |
| **Never used tobacco or nicotine** | Only by choosing Smoke-free in "Choose an area" (13 of 13, nothing to gain), or suggested at 11 of 13 when someone smokes at home | Meaningless: there is nothing to "stay" from |

Current smokers (level `quitPlan`), anyone with an active quit plan, and anyone who skipped the tobacco question never see it. So the idea mostly reaches the two groups the ruling protects, and it doesn't fit the third.

**Rewording doesn't fix it.** Any "tell", "share" or "let someone know" wording is still a social prompt about quitting. A non-social replacement would be a new Smoke-free idea for ex-smokers and vapers, which is new health wording with its own vaper version, and the area already has a one-off for that need (`cravingPlan`, "Plan what to do when a craving comes"). Support from other people stays where the quit plan already puts it, at the user's own choice: the pharmacist or doctor line (`quitPlan.support`), never a prompt.

**Decision: `smokeFree.tellSomeone` is dropped from the focus library** (Dr. Fatima, 18 Dec 2026, #405; every group, every market). It is deleted, not reworded; no wording is added in its place.
- **One-off list (8.1):** five ids instead of six: `smokeFree.smokeFreeHome`, `smokeFree.cravingPlan`, `healthNumbers.bookCheck`, `familyFriends.trySomething`, `purpose.lookForward`. The content test uses the new list.
- **A stored focus on the old id** (dev data only; no release yet): `focusIdeaById` returns `undefined` and Home shows "Pick one small step for this week." ([focus detail 10.4](focus-detail.md#104-notes-for-sulaman-round-26) item 3).

**`cravingPlan` only for vape-only and former users (Dr. Fatima, 18 Dec 2026, decided, RF-112).** For a never-smoker, "Plan what to do when a craving comes" is an accuracy and labelling problem (they have no cravings to plan for), not a claim. Fixed with a filter: `ideasFor` offers `smokeFree.cravingPlan` only when the tobacco answer is **vape-only or former** (former smokers and former vapers, including anyone whose quit plan has finished). Current smokers and anyone with an active plan never reach the Smoke-free ideas anyway (scoring spec 9). AZ: Seima uses G56 "Çəkmək istəyəndə…" ("Çəkmək istəyəndə nə edəcəyinizi əvvəlcədən planlaşdırın", batch 9 row 29), which also covers hookah and other tobacco; JA already matches G56.

**Smoke-free ideas after both changes:**

Both Smoke-free ideas are one-offs, so each is also held back for 4 focus weeks once it has been done (8.1). That widens the "none" case:

| Who | Smoke-free ideas in the picker | None left when |
|---|---|---|
| Vape-only, no active plan | `cravingPlan` (+ `smokeFreeHome` if someone smokes at home) | `cravingPlan` done in the last 4 focus weeks and nobody smokes at home (or both done) |
| Former smoker or vaper, any time since quitting | `cravingPlan` (+ `smokeFreeHome` if someone smokes at home) | As above |
| Never used, someone smokes at home (11 of 13) | `smokeFreeHome` only | `smokeFreeHome` done in the last 4 focus weeks |
| Never used, nobody smokes at home (13 of 13) | **None** | Always |

- **Fewer than three ideas is normal, not an empty state:** the picker shows the ideas that fit, in library order, with no filler and no "more coming" text; "Keep" and "Choose another area" work as usual. (This already happens when filters remove ideas, for example the walking ideas after "Yes" to the wheelchair question.)
- **No ideas at all:** the picker never shows "Ideas for {area}" over an empty list. **Decided (Kataoka, 18 Dec 2026), a general rule for every area:** an area with no fitting idea after the `ideasFor` filters is never the suggested area or the fallback (section 8, "Which area is suggested") and is left out of "Choose an area", so there is no dead end. The helper line ("Only areas with data are listed…") stays true. When an idea comes back (the 4 weeks pass, or the home answer changes), the area comes back.

**Follow-up work (set by Dr. Fatima, 18 Dec):**
- **Sulaman:** delete `focusIdea.smokeFree.tellSomeone` from `packages/core-i18n/src/consts/en.ts` (line 733) in the same change as the library entry and the one-off id in `apps/mobile/src/consts/weeklyReview.ts` (lines 137 and 181); update the content test. Add the `cravingPlan` filter to `ideasFor` (a tobacco-status input in `IdeaOffer`, so every path gets it: picker, "Keep", area detail). Leave out any area with no fitting idea after the `ideasFor` filters (one-offs done in the last 4 focus weeks included) from the suggestion, the fallback and "Choose an area" (section 8; Kataoka, 18 Dec 2026).
- **Seima:** delete the key from `az.ts` and `ja.ts` (line 731 in each); mark `focusIdea.smokeFree.tellSomeone` **"retired, not allowed (decision 62)"** in the [string inventory](../localisation/string-inventory.md); close [batch 9](../localisation/native-review-batch-9.md) row 30 as **"idea dropped"**; apply G56 to the AZ `cravingPlan` (row 29).
- **Malik:** a test that `ideasFor('smokeFree', …)` never returns `smokeFree.tellSomeone` for a vape-only user, a former smoker, **a former vaper whose quit plan finished on the anniversary** (decision 61) and a never-smoker, each with and without smoking at home; that `cravingPlan` is offered to the vape-only and former cases and never to a never-smoker; a content check that the key is gone from all three language files; and **a vape-only user who has done `cravingPlan` in the last 4 focus weeks, with nobody smoking at home**: Smoke-free is not suggested, not the fallback and not in "Choose an area", and comes back once the 4 weeks pass. Same for a never-smoker at 11 of 13 who has done `smokeFreeHome`, and a never-smoker at 13 of 13 (never listed).
- **Halimat:** 8.1 and [focus detail 10.2](focus-detail.md#102-targets-idea-by-idea) are marked "dropped" in this change; the lists lose the id when the code does. **Kataoka:** story WR12 ([stories](../product/stories/weekly-review.md)).

**Side check (Dr. Fatima): does a shared Family "Focus progress" ever show a Smoke-free focus's area or idea text?** No, by the specs. "Focus progress" is a day count only; the buddy view (`buddy_shared_status`) carries no area and no idea text for any focus ([focus detail](focus-detail.md) principle 7; [other screens 4](other-screens.md): smoking is never shareable). For a Smoke-free or Alcohol focus the day count is null as well (RF-82, migration `20261228100000_buddy_focus_never_shareable`, and the live definition with the same filter in `20270101100000_buddy_owner_check_in_day.sql`; pgTAP 30; quit-plan test plan Q62-6). Not blocking. One thing for Malik to confirm when the Family tab is built (F10): a buddy sees a null count the same way as "no focus this week", so a null can't hint at a sensitive area.

## 9. What is stored (unanswered is not "no")

| State | How it happens | Stored | Score |
|---|---|---|---|
| Not shown | The question didn't apply | Nothing (`null`) | Unmeasured from this week |
| Not answered | Skip, Continue with "—", Close, or never reached | Nothing (`null`) | Unmeasured from this week; older answers still count while valid (scoring spec 5) |
| Answered | A tap, a stepper value, "Same as last week", a typed value | Exactly that value | Counts |
| 0 | The user chose 0 on a stepper | `0` | Counts as 0 |
| Cleared | "Clear" | Back to `null` | Unmeasured |
| Partly answered multi-item (WHO-5, purpose) | Some statements answered | A draft on the phone only | Unmeasured |

- A `weekly_answers` row is created at the **first saved answer** of the week (or when the review is saved with nothing answered, to record `completed_at`). Opening the review creates nothing.
- Never write a default, a "usual" value or last week's value without a tap.
- Field-by-field mapping: [Build notes](#build-notes-for-sulaman).

## 10. How the review updates the score and the focus

The score is recalculated on the phone after each saved answer, as after a check-in (scoring spec 8). The **weekly score** is the snapshot at the end of the review day, so answers given in the review count in this week's weekly score.

| Answer | Area and component | When it counts |
|---|---|---|
| Sitting, TV (asked only after "No" to the wheelchair question) | Activity: sitting (1), TV (1) | At once; each half valid 21 days. Only scores when Activity is measured (steps, its required component) |
| Strength days | Fitness and strength: strength days (3) | Average of the last 4 weeks; measured once 2 weeks are answered (scoring 6.4). A week without an answer counts with its recorded days, if there are any (5.3). Onboarding's strength answer counts as one week, for everyone (Hirao H2; 27 Dec 2026) |
| Social days and call share | Family and friends: social days (4) | Effective days = `social_days × (1 − 0.5 × call_share)`, averaged over the last 4 answered weeks; measured from 2 answered weeks. Close people from onboarding already measures the area |
| Cigarettes | None | Never scored |
| Fill in other days | Food, Alcohol | That day's answers join the 7-day window; past days recalculated (scoring 10). In a break Food keeps its last value for up to 14 days (scoring 5); nothing about it shows here |
| WHO-5 | Mood: wellbeing (2) | From the second review; valid 60 days; no thresholds |
| Weight, waist | Body: BMI (3), waist-to-height (3) | Weight valid 90 days, waist 180 days |
| Purpose | Purpose (3) | Valid 4 months |
| Close people, groups | Family and friends: close people (2), groups (2) | Valid 6 months |
| Typical day | None | Wording and focus ideas only |

- **Trend:** the next review's step 1 compares with this week's weekly score. A jump caused by a newly measured area shows "See why" in both directions, which opens What changed this week with "Now counted in your score: {area}." ([score display rules row 8](score-display-rules.md#decision-table)).
- **Focus:** the suggestion in step 5 uses the score after this review's answers (section 8). The saved focus starts the day after the review day; its progress is counted with the focus-day rule (team decision K6 below).

## 11. Changing answers after done

- **Done** means "Save my week" was tapped (or the focus picker saved). Until the next review window starts, the user can change this week's answers: **Progress → Past weekly reviews → this week → "Change answers"** (`weeklyReview.edit.open` **new**).
- The review reopens at the first question screen (no step 1, no focus step), with every answer in place and one line under the step line: **"You can change these until Sunday."** (`weeklyReview.edit.hint` **new**, `{weekday}`).
- Every screen of the review is there (answered or not), including the monthly and quarterly screens given this week and "Fill in other days".
- Changes save on tap. The last screen's primary is **"Done"** (`common.done`); it closes with the toast **"Changes saved."** (`common.changesSaved`).
- The focus is changed from Home's focus card (focus detail, "Change focus"), not here.
- **Closed halfway, not saved:** Progress shows "This week's review · Continue" at the top of Past weekly reviews during the review window (`weeklyReview.continue` **new**). It opens at the first screen not yet reached. On review day, Home's review card also stays until "Save my week", reading "Finish your weekly review" once opened (team decision K1).

## 12. Skipped or missed week

A review counts as **skipped** when the review window ends without "Save my week". Nothing on Home, in Progress or in a notification ever says it was missed.

| Part | What happens |
|---|---|
| Reminder | One on review day only ([notifications](notifications.md)). No follow-up reminder, never "You missed…" |
| Home the next day | No review card, nothing about the review. The focus: see below |
| Answers given before closing | Kept for that week |
| Unanswered weekly questions (social, strength, sitting and TV, cigarettes) | Move into the next daily check-ins, **one a day**, as an extra card (12.1), for the 6 days after the review day. They stop earlier if the next review day comes sooner, and are not extended if it comes later (up to 10 days, after a change): the questions say "last week", and that must stay true |
| Monthly and quarterly blocks | Stay due; they come in the next review (sections 6, 7) |
| "Your typical day" (only after "No" to the wheelchair question) | Asked in the next review |
| Focus | After a skipped review, this week's focus starts again by itself the next day, with the same area and action and no days counted, as if "Keep" was chosen. It runs to the next review day (RF-295; Kataoka and Dr. Fatima, 1 Jan 2027). It doesn't if "Keep" wouldn't be offered for it (for example a one-off already done), and "An alcohol-free day" never starts again by itself. Each saved focus starts again only once. After that, or with no focus, Home says "Pick one small step for this week." with "Choose a focus". The steps idea starts again also without recent steps. Nothing starts again without a valid health agreement. No text says why a focus didn't start again. It is worked out on the phone and not stored ([architecture 5.3.6](../architecture/architecture.md#536-focus-days-storage-and-counting-h9-k6-wr11-4-dec-2026-hirao)) |
| Progress → Past weekly reviews | The week shows its weekly score only, no "missed" label |
| Two skipped weeks in a row | Only the latest week's questions are asked in check-ins |

### 12.1 The extra card in the check-in

| Part | English | Key |
|---|---|---|
| Tag line above the card title | From your weekly review · week to 29 November | `weeklyReview.catchUp.tag` **new** (`{date}`; AZ: no suffix on the date, Seima) |
| Questions ("last week" versions) | On how many days last week did you have a real conversation with someone you care about? · On how many days last week did you do strength exercise? · Last week, on a typical day, how many hours did you sit, not counting work? (+ TV on the same card) · About how many cigarettes a day last week? | `weeklyReview.catchUp.conversationDays`, `.strengthDays`, `.sittingHours`, `.screenHours`, `.cigarettes` **new** |
| Recorded line on the strength card, above the stepper (27 Dec 2026) | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} last week. Include any days you didn't record. | `weeklyReview.catchUp.strengthRecorded` **new**, signed 27 Dec 2026 |

- The recorded line follows the rules in 5.3, for the skipped week. The strength card comes for everyone who hasn't answered, also with recorded days. If it is left too, the recorded days count.
- Same stepper rules as 5.7 (the social follow-up appears on the card). Saves to the **skipped week's** `weekly_answers` row.
- Sits after the last check-in card, before the Extras row. Optional: it isn't counted in the check-in's "2 of 3 answered" line or Home's question count, like the Extras row. Answered or skipped, it is gone; each question is offered once.
- Not shown with score consent off. This section is the spec for the card; the [daily check-in](daily-check-in.md#2-layout) layout now lists it (team decision K7).

## 13. Offline

Everything in the review works offline: all answers are saved and scored on the phone and sync later.

| Part | Offline |
|---|---|
| All steps, saving, edit after done, the focus picker | Unchanged |
| Plus teaser | Hidden |
| "One thing we noticed" | Worked out on the phone; shown as usual (Plus status from the last known entitlement) |
| "See why", "See what changed" | Open as usual (on-device data) |
| "See the quit plan", "Need help?" | Work offline |
| Home after saving | The header shows "Offline · will sync" ([H13](score-display-rules.md#priority-table)) |
| Two phones | The review saved on one phone: the other phone's Home card goes once `completed_at` syncs. Same week answered on both: the later save of the week wins as a whole, per row, so an answer given only on the other phone can disappear (Hirao H7, decided: [architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao) decision 7) |

## 14. Consent off and other special cases

| Case | What happens |
|---|---|
| **Score consent off** ([H1](score-display-rules.md#priority-table)) | **No review.** No Home card, no reminder, no Progress entry, no extra check-in cards, no focus picker. A reminder tapped after consent was withdrawn opens Home. Answers given before stay under the user's privacy choices in Me |
| Consent turned back on | Reviews start on the next review day that is at least day 3 after consent (same rule as onboarding) |
| Fewer than 6 areas | Step 1 shows the building ring; everything else as normal |
| Quit mode | Smoke-free line first in "What went well"; no cigarettes question |
| Non-drinker | No alcohol-free line; no Alcohol in "Fill in other days", except on a day with a logged drink (RF-211) |
| "Yes" to the wheelchair question, or not answered (Dr. Fatima, 31 Dec 2026) | **No sitting and TV question,** also not as an extra card in the check-in (12.1): both count only inside Activity, which isn't measured. **No "Your typical day"** either (5.1). Saved answers stay, and the next review after "No" asks again. A review that was left at one of these screens goes on with the next screen that is still in it. No step days in "What went well". Focus ideas filtered (section 8) |
| "Hide weight numbers" | Section 6.2 |
| Plus, free month, family plan member | "One thing we noticed" (4.2), no teaser |
| Health data arrives during the review | Step 1 doesn't change; the score is updated after the review |
| App lock | The review is hidden in the app switcher like every screen |

## 15. Large text (150% and up)

Applies at iOS AX1 and up and Android font scale 1.5 and up.

- **Top row:** Back becomes the chevron alone, grown with the text up to 36 pt; Close stays a 48 pt ✕. **Step line:** the block name is dropped ("2 of 4"); Skip wraps under the step line, end-aligned, if it doesn't fit beside it.
- **Step 1:** the score card stacks as on Home (ring above the text), by Home's rule (`homeLayoutFor` in `homeState.ts`: 150% and up) and with Home's ring block (`ScoreRingBlock`): the larger ring with the number alone and "out of 100" beside it as text that grows, never inside the ring. Below 150%, "out of 100" follows Home's placement rule ([Home 3.1, "out of 100" placement](home-and-pillars.md#3-score-card-slot-b)): never inside the ring. The number is alone in the ring and "out of 100" sits under it, centred, as secondary text that grows (20 Dec (Halimat)). Step 1 has no tab bar and scrolls, so the extra height costs nothing that has to fit; Continue stays in the footer. The first screen shows the score and the start of "What went well"; Continue is always visible in the footer.
- **Each page opens at its top (RF-175; every text size),** also after Back and when the focus step changes between ideas and areas. Earlier answers stay selected. The position is kept only while the person stays on the page, for example when they leave the app and come back.
- **Two questions on one screen** (social follow-up, sitting and TV): the second appears under the first only after the first has a value. The screen doesn't move while the person taps plus or minus. It scrolls to the second question only after Continue: when Continue has just saved a typed number and the second question wasn't shown yet (social), or when the second question is there but hasn't been in view (next sentence). **Not in view yet (RF-175, 24 Dec 2026, Halimat; every text size, both screens):** a second question counts as seen once the **last line** of its question has been in view. If it hasn't, and it has no answer, the first tap on Continue scrolls to it and moves screen reader focus to it, instead of moving on. The next tap on Continue moves on, answered or not, with no message. Exception, only at sizes where TV is shown alone: when sitting has no answer and TV does, the first Continue after coming back still shows TV alone, with its answer selected, so the person can see or change it; the next Continue moves on. A question passed without an answer is stored as "not answered", never as 0 (Dr. Fatima). Continue stops at most once per visit to the screen: showing TV alone, or the follow-up after a typed number, is that one stop. "Done" does the same when "Change answers" ends on such a screen. **Every scroll to a second question, also after a typed number,** puts the question at the top of the content, or as far up as the page can scroll, never simply at the end of the page: at 200% that could show only the answers. **Sitting and TV:** if the user taps Continue before TV has been shown, TV is shown on its own before moving on, also when Continue has just saved a typed sitting number (RF-168). **Social:** if Continue has just saved a typed number of 1 or more, the follow-up is shown before moving on. **Skip** leaves the whole screen, both questions included.
- **Steppers:** the value moves onto its own line above the minus and plus buttons when the three don't fit in one row. "Same as last week" and "Clear" are full-width text buttons under it.
- **Answer buttons:** full width, at least 56 pt, labels wrap. If the answers don't all fit, a line **"More answers below"** (`weeklyReview.moreBelow` **new**) shows at the bottom edge until the list has been scrolled to its end, so no answer is favoured by position. It counts for each visit to a page: it shows again on the next page with a long list, and when the person comes back to this one (WHO-5 at 200% on both sizes); the screen reader says "6 answers".
- **Follow-up answers and Yes / No** stack, full width, at 200%.
- **Fill in other days:** each row's date wraps; "Add" moves under the date, end-aligned.
- **Focus step:** ideas wrap to 2-3 lines; "Keep this week's focus" stays two lines (label, then action). "Choose another area" is a full-width text button.
- **Choose an area:** the level word moves under the area name, end-aligned, as on Home.
- Footer: one button, label wraps to 2 lines, never shrinks.
- **Keyboard open (RF-167):** the screen ends above the keyboard and the buttons stay fixed there, at every text size. The content scrolls, and the field being typed in comes into view by itself ([design README 5](README.md#5-accessibility), RF-176).

### 15.1 The strength question with recorded workouts: every state

Halimat, 1 Jan 2027. **Approved by the founder, 1 Jan 2027 ([decision 104](../product/decisions-log.md)); not built yet:** [activity-strength.html](wireframes/activity-strength.html), frames 4, 5 and 7. The rules and the signed line are in 5.3 as pull request 598 changes it, which goes first: everyone is asked every week, and the line never fills in the answer.

| State | The line | The stepper |
|---|---|---|
| 1 or more days with at least 10 recorded minutes of strength | "Your recorded workouts show strength exercise on 2 days this week. Include any days you didn't record." | "—" |
| No permission, nothing recorded, under 10 minutes, or the week can't be read completely | No line, and nothing in its place | "—" |
| The same workout from two sources | Counted once, so the day counts once | "—" |
| Workouts from before this week | Not in the number | "—" |
| Already answered this week | The line still shows | The person's own answer, also 0 |
| Wheelchair "Yes", or not answered | As in the other rows. This question is for Fitness and strength, not for Activity | As in the other rows |

- **Look:** body text in the normal text colour, 16 pt under the helper and 16 pt above the stepper. No icon, box or button. The same in dark mode, with the theme's dark colours.
- **No jumps:** the number is read when the review opens. If it isn't there when this question opens, the line doesn't appear later on that visit, so the buttons never move under a finger.
- **VoiceOver and TalkBack:** question, helper, line, stepper. The line is its own element and isn't announced by itself. The stepper then says "Days with strength exercise, not set", so nobody thinks that the 2 days are filled in.
- **200% text on a 360 pt phone:** the line wraps and scrolls with the question. "Continue" stays in the footer.

**Tests (Malik):** each row of the table; 2 recorded days and a tap on plus gives 1, not 3; the answer 0 with 2 recorded days stays 0; skipped with nothing recorded is "not answered"; English, Azerbaijani and Japanese at 200% on 360 x 800.

## 16. Azerbaijani and Japanese length risks

Allow 40% extra for Azerbaijani; Japanese uses line height 1.6 and breaks between any two characters (neither platform breaks by phrase today). Numbers stay with their counters through hand-placed word joiners (U+2060); other bad splits get a joiner only after Seima's 200% review and a native reviewer's confirmation. Android 13+ phrase breaking (`wordBreak="auto-phrase"`) comes with a later React Native upgrade (Sulaman). See [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao). AZ and JA are glossary terms where marked, otherwise drafts for Seima.

| String | EN | AZ (risk) | JA (risk) | Layout rule |
|---|---|---|---|---|
| Name (G40) | weekly review | həftəlik icmal | 週のふりかえり | Home card wraps to 2 lines |
| Step 1 title | Your week | Həftəniz (draft) | 今週のまとめ (draft) | Fits |
| Step line | This week's questions · 2 of 4 | "Bu həftənin sualları · 2/4" (draft; "{n}/{total}", no suffix on a number) | 今週の質問・2/4 (draft) | Wraps; block name dropped from 150% |
| First-week line (G07) | Your first week · here's your baseline | "İlk həftəniz" + Seima (not "Başlanğıc", taken by G24) | はじめの1週間 + Seima | Status line wraps to 2 lines |
| Trend (G08) | Same as last week | Keçən həftə ilə eyni | 先週と同じ | Also the root of "Same as last week · 6 hours" |
| Social question | On how many days this week did you have a real conversation…? (88 characters) | About +40%, 4 lines at 22 pt on 360 dp | 2-3 lines | **Translator note:** "real" means a meaningful talk, not small talk |
| Follow-up answers | In person · About half and half · By phone or video | "Təxminən yarı-yarıya" (draft) | 半々くらい (draft) | Always stacked (three never fit side by side on 360 dp) |
| Sitting question | …not counting work? | "işdə keçən vaxt hesaba alınmadan" (draft, long) | 仕事中を除いて (draft) | Helper wraps under it |
| Hours value | 6.5 hours | 6,5 saat (decimal comma) | 6.5時間 | Number and unit never split (non-breaking space; JA no space) |
| Fill in other days title | Fill in other days this week? | About +60% ("Bu həftənin digər günlərini də doldurmaq istəyirsiniz?", draft) | 今週のほかの日も記録しますか？ (draft) | 2-3 lines; the helper follows |
| Day rows | Thursday 26 November | "26 noyabr, cümə axşamı" (long weekday names) | 11月26日（木） | Date wraps; never truncated |
| WHO-5 statements and answers | Official text (WHO 2024) | An academic validated translation exists (Aliyev et al. 2024), but it is not a WHO-issued text and its answer labels aren't published: **flag off for AZ at launch** (F1) | Official WHO-5-J (WHO-5精神的健康状態表, Awata et al.), six answers from いつも to まったくない; item text from the authors' source file **(verify)** | Never shortened; "More answers below" at 200% |
| Purpose answers | Not really · A little · Mostly · Completely, under "How true is this for you?" (F5) | Draft: "Elə də yox · Bir az · Əsasən · Tamamilə" (Seima) | Draft: あまりあてはまらない・少しあてはまる・かなりあてはまる・とてもあてはまる (Seima) | Wrap |
| Close people (F4) | How many people could you count on if you had a problem? | Draft: "Probleminiz olsa, neçə nəfərə arxalana bilərsiniz?" (never "böhran") | Draft: 何か問題があったとき、頼れる人は何人いますか？ (never 「危機」; not 「困ったとき」, the Need help label G44; RF-12) | Wraps to 2-3 lines |
| Groups question | …club, team, volunteer group, class or community… | LOC: mosque or religious groups count as a community | LOC: 町内会, サークル | 4-5 lines at 200%; fine |
| Focus title (G41) | Next week's focus | Gələn həftənin hədəfi | 来週の目標 | Fits |
| Ideas line | Ideas for Activity | "{area} üçün fikirlər" ("üçün" is a separate word, so no suffix on the placeholder) | 「{area}のアイデア」 or 「…のヒント」 (Seima) | Fits |
| Keep | Keep this week's focus | Bu həftənin hədəfini saxlayın (draft) | 今週の目標を続ける (draft) | Two-line answer button |
| Save | Save my week | Seima ("Yadda saxlayın və bitirin" sense) | 保存して終了 (draft) | Wraps to 2 lines |
| Toast | Week saved. See you next Sunday. | "Gələn bazar günü görüşərik." (weekday select, no suffix on a placeholder) | 来週の日曜日にまた。(draft) | 2 lines; breaks after 「。」 |
| Catch-up tag | From your weekly review · week to 29 November | "{date}" pattern without a suffix (for example "Həftəlik icmal · həftə: {date}") | 週のふりかえりから・{date}までの週 | Wraps above the card title |

## 17. Accessibility

- **Text and targets:** body 17-18 pt, secondary at least 15 pt; every target at least 48 x 48 pt with 8 pt between; answer buttons 56 pt; stepper buttons 56 pt; contrast 4.5:1 for text, 3:1 for borders and the ring.
- **No colour alone:** selected answers have a tick; the trend arrow is grey with words; no red or amber anywhere.
- **Screen reader order on every screen:** Back, step line (including "Skip" as its own button), question, helper, the recorded line (strength), answers or stepper, "Same as last week", "Clear", footer button, Close. Focus starts on the step line when a screen opens.
- **Auto-advance off with a screen reader** (VoiceOver or TalkBack on): answer-button screens don't move by themselves; the footer shows "Continue". This avoids focus jumping while an answer is read out.
- **Labels:** score card as Home ("Your score: 68 out of 100, 3 higher than last week"); answer buttons "Most of the time, 2 of 6" and "selected"; steppers are adjustable ("Days with a real conversation, not set, adjustable"; swipe up or down to change); "Same as last week, 6 hours, button"; day rows "Thursday 26 November, add food and drinks, button" or "…, added".
- **Announcements:** the quit offer is announced when it appears; the toast is announced; "More answers below" is read as "6 answers".
- **Reduced motion:** no slide between screens, no auto-advance delay, no ring animation.
- **No time limits** on any screen. Leaving and coming back never loses an answer.
- **Large text** to 200%: section 15. Nothing truncates; nothing uses an ellipsis.

## 18. Test cases (for Malik)

1. Review day = onboarding day 2: no Home card, no reminder; first review a week later (day 9).
2. Review day = onboarding day 3: review runs; step 1 says "Your first week · here's your baseline", no trend, no insight, no teaser; no monthly or quarterly block; "Your typical day" is the first question after "No" to the wheelchair question, and "Social days" otherwise.
3. First review with 5 areas: segmented ring, "Building your score · add 1 more area", no number anywhere (also not in the screen reader label).
4. Normal week: step 1, social, strength, sitting and TV, focus; completes in under 60 seconds for a tester aged 60+, also with the recorded line on the strength screen.
5. Open the review, Close at once: nothing stored, no `weekly_answers` row.
6. Social stepper untouched, Continue: `social_days` is null, not 0. Set 0: stored 0, follow-up not shown, `call_share` null.
7. Social 4, follow-up "About half and half": `social_days` 4, `call_share` 0.5.
8. Sitting answered, TV skipped: `sitting_hours` set, `tv_hours` null; Activity scores the sitting half only.
9. "Same as last week · 6 hours": stores 6; shown only when last week has a value.
10. Tap the hours value, type 6.5: stored 6.5; AZ shows "6,5 saat".
11. "Clear" after a value: back to "—", stored null.
12. Strength recorded on 2 days of the review week: the question shows, with "…on 2 days this week. Include any days you didn't record." The stepper shows "—"; its first tap goes to 1. With 1 day: "on 1 day".
12a. No line, and the question as usual: no strength recorded; 9 minutes on one day; no access to workouts; the week not read completely, also when some strength days were seen in it. "0 days" is nowhere in the line.
12b. 2 days recorded: skip, and the week counts 2; answer 3, it counts 3; answer 0, it counts 0; "Clear" after an answer, it counts 2 again. `strength_days` is `null` after a skip.
12c. Nothing recorded and skipped: the week is "not answered", not 0, also with a strength workout 10 days ago.
12d. Review skipped, 2 days recorded in that week: the strength card in the check-in says "…last week…", with "—".
12e. `/add/strength` shows the same line. If this week is answered there, the review opens with that answer and still shows the line.
13. Smoker not in quit mode, answer lower than last week: offer appears in place; "Not now" hides it for 4 weeks; "See the quit plan" opens and Back returns with the answer kept. Quit mode: no cigarettes question; "6 smoke-free days this week" is the first "went well" line.
14. 2 check-in days this week: "Fill in other days" lists up to 6 earlier days, newest first, never today or days before onboarding; answers save to those days' `checkins`; Food question 2 untouched stays null.
    14a. Half-answered food day (RF-260), each half, "Yes" with no food chosen, and a snapped meal: 3 check-in days, listed with the others; 4 check-in days and 2 complete food days, listed alone; 3 complete food days, not listed. The row says "Add" until both are answered.
    14b. Drinkers (RF-203): only food, only alcohol, and both answered: two lines, two lines, "Added". Fill in the third complete food day and open the review again, and then "Change answers": the day is still listed and can be corrected. A day completed in the check-in isn't listed; with no day left, the step isn't there. A plan saved by an older version opens.
    14c. Drinkers (RF-310), 4 or more check-in days: 3 days with an Alcohol answer, the other days are listed and ask only Alcohol; 4 days, also with today's answer or a number from a log, no list. "No or rarely": no list. Answer one and open the review again: still listed, still only Alcohol, and it can be corrected. A day whose food was filled in first keeps its food questions.
15. Second review in a new month: WHO-5 shown, the official instruction on statement 1 only and "Over the last two weeks" on 2-5, official answer order ("All of the time" first in EN, 「いつも」 first in JA), "Need help?" link on every statement in the same place; answering "At no time" five times opens nothing and shows nothing. AZ: no WHO-5 screens (flag off).
15a. Cigarettes answer 0 (smoker not in quit mode): "No cigarettes this week. Would a quit plan help you stay smoke-free?"; smoking status and score unchanged. The offer shown in week 1 (no tap on "Not now") doesn't show in weeks 2-4.
15b. Insight: 4 alcohol-free and 4 drinking days with sleep in the last 28, median difference 40 minutes: "Over the last 4 weeks, you slept about 40 minutes longer after alcohol-free days." 3 days in one group, or a difference in the other direction: no card.
16. WHO-5 with statement 3 skipped: no `periodic_answers` row; WHO-5 not offered again this month.
17. Whole review skipped in a new month: WHO-5 offered in the next review.
18. Monthly and quarterly both due: only monthly; quarterly comes the next week.
19. Quarterly at 13 weeks: purpose (2), close people, groups; purpose stored only with both answered; close people "3 to 5" stored as 3.
20. "Hide weight numbers": dots while typing, "Saved" after, no number anywhere.
21. Focus step: nothing pre-selected; Save with nothing ticked keeps this week's focus (new row, same action, progress 0, `week_start` = review day + 1).
22. Choose another area → Sleep → idea → Save: new focus Sleep; the suggested area is in `dismissed_pillars`; it isn't suggested for 4 weeks.
23. After saving on review day: toast "Week saved. See you next Sunday."; Home focus card "Starts tomorrow"; review card gone.
24. Change answers from Progress: hint "You can change these until Sunday."; change sitting; "Done" → "Changes saved."; no step 1, no focus step.
25. Review not saved by 04:00 the next day: next check-ins show one extra card a day ("From your weekly review · week to …"), saved to the skipped week's row; not counted in "2 of 3 answered"; the focus starts again once (see 12).
26. Airplane mode: the whole review works; teaser hidden; Home shows "Offline · will sync"; data syncs later.
27. Score consent off: no card, no reminder, no extra check-in cards, no Progress entry.
28. Screen reader on: no auto-advance; "Continue" in the footer; focus starts on the step line; steppers adjustable.
29. 200% text, AZ, 360 x 800: nothing truncated; social follow-up appears after the stepper; "More answers below" on WHO-5; footer button always visible.
30. No red or amber anywhere (automated colour check); no "goal", "missed" or praise words in any review string (string scan).
31. Open the review on review day, Close after step 1: Home shows "Finish your weekly review"; tapping it opens the first screen not yet reached; after "Save my week" the card is gone (K1).
32. Plus user, 20 days of data, 4 alcohol-free nights averaging 7 h 40 and 4 nights after drinks averaging 7 h: "You slept 40 minutes longer on alcohol-free nights." The reverse data shows no card and no placeholder (K2).
33. Focus "A 10-minute walk after dinner" (tap type): "Done today" twice on one day counts 1; at 11:00 "Done today" for yesterday counts; at 13:00 yesterday can't be marked (K6).
34. One-off focus "Talk with the people you live with about smoking outside" (8.1), saved in the review: Home "Starts tomorrow"; next day "0 of 1 day · starts today", empty bar; day after "0 of 1 day". Never "1 of 1 days" or "0 of 1 days" in EN.
35. Same focus, tap the Home card: focus detail opens, nothing is marked. "Done today": Home shows "1 of 1 day · done for this week", full bar, no colour change. Focus detail shows "Undo" until the check-in day ends; Undo returns "0 of 1 day". Next day: no "Done today" and no Undo.
36. Content-file test: an idea with `targetDays: 1` and `checkType: 'automatic'` fails; `smokeFree.smokeFreeHome` has `tap` and 1.
37. One-off done this week, review day: step 1 shows "1 of 1 day · done for this week"; step 5 has no "Keep" and doesn't list it; Save with nothing ticked writes no row; Home "Pick one small step for this week."; it isn't offered for the next 4 focus weeks. Not done: step 1 shows the action only (no "0 of 1"); "Keep" is offered.
38. Plurals, all three languages: target 1 and 5 with done 0 and 1 render from the ICU keys in 8.1; JA shows no 「1日中」 if Seima uses the `=1` branch.

## 19. Wireframes

[check-in-and-review.html](wireframes/check-in-and-review.html), section 3: normal week, monthly and quarterly at 390 x 844 and 360 x 800, default and 200% (R1-R8, M1-M5, Q1-Q5), and the 1.0 build frames in 3d (R9-R21, Q6-Q7, C7): first review, fewer than 6 areas, quiet week, typical day, strength, sitting and TV (default and 200%), cigarettes with the quit offer, fill in other days, choose an area, change answers, the check-in extra card, groups, waist, and AZ and JA length tests. Where a frame and this page differ, this page wins.

## 20. Acceptance

- A tester aged 60+ completes a normal-week review in under 60 seconds, and a monthly one in under 2 minutes.
- No skipped, untouched or not-shown question is ever stored as 0, "no" or "none" (tests 5, 6, 8, 14, 16).
- No trend, insight, teaser, WHO-5 or quarterly item in the first review.
- No result, label or alert for WHO-5 or any answer; no negative or clinical wording in any insight (copy checklist in [design foundations](README.md)).
- At 200% text nothing is truncated and the footer button is always visible.
- With score consent off, no part of the review appears anywhere.

## Build notes for Sulaman

### Data: where each answer goes

`weekly_answers` (one live row per user and `week_start`; sync mode `edit`, natural key `{week_start}`). Every answer column is nullable: **`null` = not answered or not shown, never "no"**.

| Column | Type and check (migration) | Written from | Value rules |
|---|---|---|---|
| `week_start` | `date` | — | Review day − 6 (section 2). Extra check-in cards write to the **skipped** week's row |
| `social_days` | `smallint` 0-7 | 5.2 stepper | `null` until set; 0 is an answer |
| `call_share` | `numeric(3,2)` 0-1 | 5.2 follow-up | In person 0 · About half and half 0.5 · By phone or video 1. `null` when not answered **or** `social_days` is 0 (and set back to `null` if social days is changed to 0) |
| `strength_days` | `smallint` 0-7 | 5.3 stepper | `null` when not answered. Recorded days are never written here |
| `sitting_hours` | `numeric(3,1)` 0-24 | 5.4 | Half hours; the stepper stops at 16 |
| `tv_hours` | `numeric(3,1)` 0-24 | 5.4 | As above |
| `cigarettes` | `smallint` 0-1000 | 5.5 | The stepper stops at 99. Not a score input |
| `updated_at`, `deleted`, `device_id` | — | sync | As for every synced table |

Other tables:

| Answer | Table and columns |
|---|---|
| Your typical day | `profile.typical_day`: `mostlySitting`, `onFeet`, `physicalWork`, `shiftWork`, `notWorking` (text ≤ 32; values are ids, never translated) |
| Fill in other days | `checkins` for that `day`: `good_groups`, `limit_answer`, `limit_groups`, `drinks`, with the check-in's rules ([daily check-in, Changes for Sulaman 2](daily-check-in.md#changes-for-sulaman)). Only columns the user touched are written; existing answers are never overwritten by nothing |
| WHO-5 | `periodic_answers`: `answer_type 'who5'`, `answered_on` = the day answered, `value` = raw 0-25, `item_answers` = 5 answers 0-5 in statement order. Only when complete |
| Purpose | `'purpose'`, `value` = average of the two (1-4), `item_answers` = [answer 1, answer 2]. Only when both answered |
| Close people | `'close_people'`, `value` 0, 1, 3 or 6 |
| Groups | `'groups'`, `value` 1 (Yes) or 0 (No) |
| Waist | `'waist'`, `value` in cm (converted from inches in app code) |
| Weight | `periodic_answers`: `answer_type 'weight'`, `answered_on` = the review day, `value` in kg (20-400). Never `health_daily`, which stays a pure Health copy. Scoring takes the latest weight from either table; on the same day the typed weight wins (H4, decided) |
| Focus | `focus`: `week_start` = review day + 1, `pillar`, `action` = the focus library id (≤ 64 characters, never the translated text), `progress_days` 0, `dismissed_pillars` = the suggested area if another area was saved, else `{}`. Candidates exclude the union of `dismissed_pillars` over the last 4 focus rows |

**Storage decided (built)** ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao)):
1. **Review done state** on every phone (Home card, edit window, skipped-week cards): `weekly_answers.completed_at timestamptz null`, synced, set once from the phone clock at "Save my week" and never cleared by the app (H5, decision 5). Migration `20261205100000_weekly_answers_completed_at.sql`. The weight type and its 20-400 range on `periodic_answers` (H4, decision 4) are in a separate migration, `20261206100000_weekly_review_sync.sql`.
2. **Local-only state** (not synced, in `platform-storage`): review opened today; WHO-5 skipped this month; quit offer hidden until; teaser shown this month; WHO-5 and purpose drafts; the days filled in on "Fill in other days" (dates only, for that week's review).
3. The local SQLite tables `weekly_answers`, `periodic_answers` and `focus` are built with the same columns (`packages/platform-storage/src/consts/migrations.ts`).

### Score input builder

- `sittingHoursPerDay`, `tvHoursPerDay`: the latest non-null value of each, separately, within 21 days. From `weekly_answers` only (scoring 6.1 team decision).
- Strength, per week: `strength_days` when answered, also 0; otherwise the recorded days when there is at least one and the week was read completely; otherwise the week has no value (27 Dec 2026; the automatic 0 goes). `fitness.weeksAnswered` = weeks in the last 4 with a value.
- Social: effective days per week as in section 10; weeks with `social_days` null are not "answered weeks". `call_share` null scores as 0.5 (`familyFriends.callShareWhenUnanswered`; storage keeps `null`), worked out in `core-scoring` (H1, decided).
- WHO-5, purpose, close people, groups, waist: latest row of each type within its validity (scoring 5).
- Every saved answer triggers a recalculation; answers for past days (Fill in other days) trigger the past-date recalculation.

### Behaviour checklist

1. Pushed screen; top row Back · bar · Close ✕; step line with Skip at its end (section 3). Skip skips one screen.
2. Answer-button screens auto-advance after `autoAdvanceMs` (300), at once with reduced motion, **never with a screen reader on** (show Continue).
3. Steppers: the existing `Stepper` with `start` values from 5.7; add a value tap that opens the number pad; "Same as last week" and "Clear" under it.
4. Two questions on one screen: second appears only after the first has a value at 150% and up.
5. Step 1 doesn't recalculate while open; Home updates after the review.
6. Due rules: first review (day 3), monthly (section 6), quarterly (section 7), one add-on block per review.
7. Focus picker usable on its own from Home's "Choose a focus".
8. Toast after save at every size; no footer note.
9. Edit after done from Progress; "Continue" entry in Progress while a started review isn't saved.
10. Skipped week: extra check-in card, one a day, not counted in the check-in footer line or Home's count; the focus starts again once (see 12).
11. Consent off: no review anywhere.
12. WHO-5 behind `weeklyReview.who5Enabled` per language.

### Config (`weeklyReview` block)

`firstReviewOnboardingDay` 3 (exists) · `autoAdvanceMs` 300 · `catchUpBelowCheckInDays` 4 · `catchUpMaxDays` 6 · `smartScaleWindowDays` 35 · `weightDueAfterDays` 28 · `quarterlyEveryWeeks` 13 · `purposeDueAfterWeeks` 10 · `closePeopleDueAfterWeeks` 22 · `groupsDueAfterWeeks` 22 · `waistDueAfterWeeks` 22 · `quitOfferHideWeeks` 4 · `insightMinDays` 14 · `teaserPerMonth` 1 · stepper ranges and `start` values (5.7) · `who5Enabled` `{ en, az, ja }`.

### Test IDs

Format from [e2e 3](../qa/e2e.md#3-test-id-convention). Shared: `weeklyReview.back`, `weeklyReview.close`, `weeklyReview.skip`, `weeklyReview.continue`, `weeklyReview.progress`, `weeklyReview.stepLine`.

| Screen root | Elements |
|---|---|
| `weeklyReview.week` | `.score` (card, label as Home), `.status` (the status line), `.trendIcon` (its arrow, hidden from screen readers), `.seeWhy`, `.wentWell`, `.wentWell.line0` / `.line1`, `.quiet`, `.noticed`, `.teaser`, `.focusResult` |
| `weeklyReview.typicalDay` | `.option.mostlySitting`, `.option.onFeet`, `.option.physicalWork`, `.option.shiftWork`, `.option.notWorking` |
| `weeklyReview.social` | `.days` (stepper: `.days.increase`, `.days.decrease`, `.days.value`), `.days.sameAsLastWeek`, `.days.clear`, `.answer.inPerson`, `.answer.half`, `.answer.byPhone` |
| `weeklyReview.strength` | `.days` (as above), `.recorded` (the recorded line) |
| `weeklyReview.sitting` | `.sitting`, `.tv` (each with `.increase`, `.decrease`, `.value`, `.sameAsLastWeek`, `.clear`) |
| `weeklyReview.cigarettes` | `.count` (stepper), `.quitOffer`, `.quitOffer.open`, `.quitOffer.notNow` |
| `weeklyReview.otherDays` | `.day0` … `.day5` (rows, newest first), then the check-in IDs under `weeklyReview.otherDays.open` (`.food.option.<group>`, `.limit.answer.yes` / `.no`, `.drinks.answer.none` / `.one` / `.two` / `.threeOrMore`) |
| `weeklyReview.who5` | `.statement1` … `.statement5`, answers `.answer.0` … `.answer.5` (raw value), `.needHelp`, `.moreBelow` |
| `weeklyReview.weight` | `.field`, `.whyWeAsk` |
| `weeklyReview.purpose` | `.statement1`, `.statement2`, `.answer.1` … `.answer.4` |
| `weeklyReview.closePeople` | `.answer.0`, `.answer.1to2`, `.answer.3to5`, `.answer.6plus` |
| `weeklyReview.groups` | `.answer.yes`, `.answer.no` |
| `weeklyReview.waist` | `.field` |
| `weeklyReview.focus` | `.idea0` … `.idea2`, `.keep`, `.otherArea`, `.save` |
| `weeklyReview.areaPicker` | `.area.<pillarId>` |
| `weeklyReview.edit` | `.hint`, `.done` |
| Toasts | `home.toast.weekSaved`, `home.toast.changesSaved` (exists) |
| Progress | `progress.past.thisWeek`, `.continue`, `.changeAnswers`; past weeks: `progress.past`, `.title`, `.week.<review day>`, `.loading`, `.error`, `.tryAgain` |
| Check-in extra card | `checkIn.catchUp` with `.tag`, the stepper IDs as above, and `.recorded` on the strength card |

### Strings

**Changed** (inventory rows; Seima redoes AZ and JA): 277 `weeklyReview.week.stepsDays`, 278 `.alcoholFreeDays`, 281 `.focusResult` (**retired**: step 1 reuses the Home focus card keys), 284 `.smokeFreeDays`, 285 `q.conversationDays`, 286 `q.inPersonOrPhone` (+ buttons), 287 `q.strengthDays`, 288 `q.sittingHours`, 289 `q.screenHours`, 290 `q.cigarettes`, 291 `q.quitOffer`, 292 `q.missedDays`, 293 `monthly.intro`, 297 `typicalDay.onFeet`, 301-304 renamed from `weeklyReview.goal.*` to `weeklyReview.focus.*` (`title`, `keep`, `otherArea`, `save`), 305 `goal.closing` **retired** (now in `focus.savedToast`).

**New:** `weeklyReview.week.title`, `.insightTeaser`, `.vegetableDays`, `.sleepNights`, `.checkInDays`; `weeklyReview.typicalDay.helper`; `weeklyReview.value.days`, `.hours`, `.cigarettes`; `weeklyReview.sameAsLastWeek`; `weeklyReview.q.halfAndHalf`, `.strengthHelper`, `.strengthLogged`, `.sittingHoursAll`, `.sittingHelper`, `.quitOfferOpen`; `weeklyReview.otherDays.helper`, `.add`, `.added`, `.foodQuestion`, `.limitQuestion`, `.drinksTitle`; `weeklyReview.who5.timeFrame` and the five statements and six answers (licensed text, per language); `weeklyReview.weight.title`; `weeklyReview.quarterly.intro`, `.purpose1`, `.purpose2`, purpose answers, close people answers; `weeklyReview.waist.title`; `weeklyReview.focus.ideasFor`, `.savedToast`; `weeklyReview.areaPicker.title`, `.helper`; `weeklyReview.edit.open`, `.hint`; `weeklyReview.continue`; `weeklyReview.moreBelow`; `weeklyReview.step.time` (plural minutes), `.questions`, `.monthly`, `.quarterly`, `.last`; `weeklyReview.catchUp.tag`, `.conversationDays`, `.strengthDays`, `.sittingHours`, `.screenHours`, `.cigarettes`; `home.focus.startsTomorrow`; `common.clear`, `common.changesSaved`, `common.done` (move from `checkIn` or alias).

**27 Dec 2026 (strength for everyone), signed by Dr. Fatima, ready for Seima:** new `weeklyReview.q.strengthRecorded` (5.3) and `weeklyReview.catchUp.strengthRecorded` (12.1). `weeklyReview.q.strengthLogged` **retired** (it was never built).

**Changed 1 Dec 2026 (one-off focus ideas, 8.1):** `home.focus.days`, `home.focus.reached`, `home.focus.startsToday` become ICU plurals on `target` (one / other in EN, AZ and JA; exact English in 8.1). No new keys.

**From Dr. Fatima's answers (30 Nov):** new `weeklyReview.who5.instruction` (licensed), `weeklyReview.q.quitOfferZero`, `weeklyReview.quarterly.purposeHelper`; changed `weeklyReview.q.quitOffer`, `.q.strengthHelper`, `.insight.sleepAlcohol` (string 280), purpose answers, `weeklyReview.quarterly.closePeople` (and the onboarding screen 7 string); 293 `weeklyReview.monthly.intro` **retired** (the official instruction replaces it).

**What changed since the 29 Nov draft (design):** Close ✕ in the top row and Skip in the step line; no Skip on the focus step; step lines in words per block; social follow-up has a middle answer; sitting and TV get "Same as last week", a typed value and helpers; first-tap `start` values; "Fill in other days" replaces "Any days we missed?" and is defined day by day; WHO-5 time-frame line, official answer order, "Need help?" link, complete-only storage and the per-month skip rule; weight and quarterly due rules; Purpose stored only when complete; insight is Plus-only with a Free teaser; "What went well" rules; focus with 0 days shows no count; closing line moved to the toast; Home "Starts tomorrow"; edit after done from Progress; extra check-in card spec for skipped weeks; consent off means no review.

## Open questions

| # | Question | For |
|---|---|---|
| K1 | ~~Home card after opening without saving.~~ **Decided (Kataoka, 30 Nov):** keep the card on review day until "Save my week"; "Finish your weekly review" once opened (team decision K1) | — |
| K2 | ~~Plus teaser and what insights contain.~~ **Decided:** the teaser stays as specified; three v1 templates in 4.2 (team decision K2; closes paywall F7). Wording still needs Dr. Fatima (F2) | — |
| K3 | ~~Sitting and TV input.~~ **Decided:** keep steppers in v1; test range buttons in the usability round (team decision K3) | — |
| K4 | ~~Focus picker lists measured areas only.~~ **Decided:** yes for v1 (team decision K4) | — |
| K5 | ~~Home "Starts tomorrow".~~ **Decided:** yes (team decision K5) | — |
| K6 | ~~Focus progress counting.~~ **Decided:** the focus-day rule in team decision K6; storage is Hirao's call (H9 below) | — |
| K7 | ~~Skipped-week extra card in the check-in spec.~~ **Decided:** Kataoka added the line to [daily check-in 2](daily-check-in.md#2-layout) in this change; this page stays the spec for the card | — |
| H9 | ~~Focus days storage.~~ **Decided (Hirao, 4 Dec 2026):** one `focus_days` row per counted day (not an array), `focus.counts_from` for mid-week changes, `progress_days` deprecated; rule in `core-scoring` ([architecture 5.3.6](../architecture/architecture.md)) | — |
| H1 | ~~`call_share`: three answers, and `null` scored as 0.5.~~ **Decided (Hirao, 30 Nov 2026):** three answers (0, 0.5, 1); a skipped follow-up stays `null` in storage and scores as 0.5 (`familyFriends.callShareWhenUnanswered` in config) ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 1) | — |
| H2 | ~~Onboarding strength answer counts as one answered week?~~ **Decided (Hirao, 30 Nov 2026):** yes, stored as a `weekly_answers` row with only `strength_days`, for the week before the first review week ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 2). **Changed 27 Dec 2026:** for everyone, also people with recorded strength workouts | — |
| H3 | ~~Strength sources.~~ **Decided (Hirao, 30 Nov 2026):** the answer wins; else logged or Health strength days; else 0 for an automatic user (28 days, `fitness.automaticWindowDays`); else not answered ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 3). **Changed 27 Dec 2026:** the automatic 0 and the 28 days go; everyone is asked (5.3) | — |
| H4 | ~~Manual weight: `weight_source` or `periodic_answers`?~~ **Decided (Hirao, 30 Nov 2026):** typed weight goes in `periodic_answers` (`answer_type 'weight'`); on the same day the typed weight wins ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 4) | — |
| H5 | ~~`weekly_answers.completed_at`.~~ **Decided (Hirao, 30 Nov 2026):** yes, nullable and synced, set once at "Save my week" and never cleared ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 5) | — |
| H6 | ~~Row creation and all-null rows.~~ **Decided (Hirao, 30 Nov 2026):** fine as specified; clearing every answer never deletes the row ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 6) | — |
| H7 | ~~Sync mode `edit`: per row or per column?~~ **Decided (Hirao, 30 Nov 2026):** last write wins **per row**, as for check-ins; the later save of the week wins as a whole ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 7) | — |
| H8 | ~~Focus weeks of 4-10 days and the buddy view.~~ **Decided (Hirao, 30 Nov 2026):** the latest live focus row that started on or before the day, at most 10 days back (`focus_week_max_days()`); Home uses the same rule, and since 1 Jan 2027 only up to the focus's last day (RF-294), and once more after a skipped review (RF-295); `progress_days` 0-10 ([architecture 5.3.4](../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao), decision 8) | — |
| F1 | ~~WHO-5 answer order, Azerbaijani version, "Need help?" on WHO-5 screens~~ **Answered** ([Dr. Fatima's answers](#dr-fatimas-answers-f1-f8-30-nov-2026)): official order per language (EN and JA start with "all of the time"); AZ off at launch; "Need help?" on every WHO-5 screen. Still open: WHO licence and the AZ authors' permission | Founder (licence), Seima |
| F2 | ~~Insight wording~~ **Answered:** new wording and stricter rules (4.2) | — |
| F3 | ~~Quit offer~~ **Answered:** new wording, a separate line for 0, at most once every 4 weeks | — |
| F4 | ~~"Call in a crisis"~~ **Answered:** "How many people could you count on if you had a problem?" Still open: Kataoka applies it to onboarding screen 7 and the string inventory; Seima's AZ and JA | Kataoka, Seima |
| F5 | ~~Purpose answers~~ **Answered:** "Not really · A little · Mostly · Completely" under "How true is this for you?" | Kataoka (accept) |
| F6 | ~~Strength helper~~ **Answered:** add "heavy gardening such as digging"; not carrying shopping | — |
| F7 | ~~Other tobacco~~ **Answered:** fine for v1; heated tobacco sticks recommended in the same question | Kataoka (heated tobacco) |
| F8 | ~~"3 alcohol-free days this week"~~ **Answered:** approved, with conditions | — |

## Dr. Fatima's answers (F1-F8), 30 Nov 2026

**Guidance, not legal or medical advice.** Items marked **(verify)** need counsel, the licence holder or the clinical advisors ([compliance 10](../compliance/compliance.md#10-advisors-and-governance)). The copy changes are already made in the sections above.

### F1. WHO-5: answer order, Azerbaijani version, "Need help?"

**Answer order: the official order of each language, top to bottom.**
- **English:** WHO's 2024 sheet (WHO/UCN/MSD/MHE/2024.1) prints the answers left to right as All of the time (5) · Most of the time (4) · More than half of the time (3) · Less than half of the time (2) · Some of the time (1) · At no time (0). On a phone, left to right becomes top to bottom, so "All of the time" is first. The wireframes' reverse order must be fixed.
- **Japanese:** the WHO-5-J (Awata et al.) prints いつも · ほとんどいつも · 半分以上の期間を · 半分以下の期間を · ほんのたまに · まったくない (Inagaki et al. 2013, table 1), the same direction as English. Use this six-answer version; the four-answer S-WHO-5-J from the same paper has a 0-15 range and doesn't fit our 0-25 scoring. Take the five statements and the instruction from the authors' source text, not a re-translation **(verify the source file and that WHO's permission covers it)**.
- Statements stay in the official order 1-5 and are stored in that order (Build notes).

**Azerbaijani: a validated translation exists, but not one we can ship yet. WHO-5 stays off for AZ at launch** (`who5Enabled.az = false`; Mood is scored on mood trend and practice, and the wellbeing component stays unmeasured, never zero, scoring spec 6.10).
- Aliyev, Rustamov, Satici and Nuriyeva, *BMC Psychology* 2024; 12:100: forward and back translation (Beaton method), 875 adults; confirmatory factor analysis supports the one-factor structure. It prints the Azerbaijani statements (table 2), but **not the Azerbaijani answer labels**.
- Limits for our users: 86% women, 85% with higher education, mean age about 29, no test-retest. It is an academic translation, not one issued by WHO or the former Danish copyright holder. I couldn't confirm that an AZ file is on the old translations page **(verify)**.
- **To turn AZ on, all of these are needed:** (1) WHO's written permission for commercial use covering translations ([licence requests](../compliance/licence-requests.md)); (2) the authors' written permission to use their text and their exact AZ answer labels in their order; (3) Seima's and the AZ native reviewer's check against the English; (4) a short cognitive test with 5 Azerbaijani speakers aged 50+. If any of these fails, AZ stays off. We don't write our own AZ WHO-5: a home-made translation isn't the validated instrument.
- WHO's licence asks that any translation not made by WHO carry its disclaimer ("This translation was not created by the World Health Organization…"). Put it in the method page and the licences screen, not on the question screens **(verify with WHO's answer)**.

**Instruction and time frame:** the 2024 sheet has no separate "Over the last two weeks" heading; the time frame sits inside the instruction. So statement 1 shows the official instruction and statements 2-5 show the short reminder. Both changes (and leaving out the example and "higher numbers" sentences, which refer to numbers we don't show) are listed as adaptations in the licence request **(verify)**. One statement per screen is a minor change to the format for electronic use (ISPOR ePRO good practice, Coons et al. 2009) **(verify)**.

**"Need help?" on WHO-5 screens: yes, on every one,** always visible and the same as on the Mood card. It's what replaces any score-based alert (decision 15; compliance 2.2 rule 4; [clinical review 2](../research/expert-reviews/clinical-regulatory.md)). It must never react to the answers. WHO's sheet also says a raw score below 13 "has been suggested as a cut-off": **we never use that or any cut-off**, in code, copy, insights or analytics. Malik: a code scan that `periodic_answers.value` for `who5` is read only by the scoring formula and the export.

### F2. Insight: "You slept 40 minutes longer on alcohol-free nights."

Acceptable as a pattern in the user's own data, with tighter wording and rules (4.2 updated):
- **Wording:** "Over the last 4 weeks, you slept about 40 minutes longer after alcohol-free days." The period and "about" make it a description, not a finding; "after … days" says which night is meant (the old "alcohol-free nights" was ambiguous, because the Alcohol answer belongs to a check-in day, 04:00-03:59).
- **Pairing:** the sleep counted is the main sleep that **starts** in that check-in day (from Health or the sleep card). A night with no sleep data is left out of both groups.
- **Thresholds (config, provisional):** 14+ days with both an Alcohol answer and sleep in the last 28; 4+ days in each group; medians; difference at least 20 minutes, shown rounded to the nearest 10. Over 120 minutes: not shown (more likely a data problem than a pattern). Drinkers only.
- **Never:** "because", "helps", "better sleep", a guideline, a number of drinks, the reverse direction, or a link to advice. The day count is small, so the pattern may be chance; the wording must stay descriptive. Before launch I'd like one sentence on the method page: "Insights describe patterns in your own logs. They don't show cause and effect."

### F3. Quit offer

Approved with changes (5.5 updated):
- **Lower but not 0:** "Fewer cigarettes than last time. Would a quit plan help?" A factual comparison, with no "you're" and no praise word, so it doesn't read as a grade.
- **0:** "No cigarettes this week. Would a quit plan help you stay smoke-free?" ("smoking less" is wrong at 0). The answer never changes the status or the score; that needs a quit date in the quit plan or the yearly status re-check. Someone who has stopped heavy smoking suddenly may want support: the quit plan, not this line, points to a pharmacist or doctor for stop-smoking medicines (compliance 6.4; clinical review 10).
- **Frequency:** at most once every 4 weeks **counting from when it was shown**, not only after "Not now". A weekly nudge to someone cutting down becomes pressure. Compare with the last answered week within 8 weeks; otherwise the onboarding count.
- Never in a notification. No mention of health effects of cutting down (no claim).

### F4. "How many people could you call in a crisis?"

Agreed that "crisis" should go: next to WHO-5 and "Need help?", it reads as an emergency, and AZ "böhran" and JA 「危機」 are heavier still. But "if you needed help" collides with the "Need help?" crisis link (G44). **New wording: "How many people could you count on if you had a problem?"** Drafts: AZ "Probleminiz olsa, neçə nəfərə arxalana bilərsiniz?"; JA 「困ったときに頼れる人は何人いますか？」 (a common, calm phrase). The bands and scores don't change. It is app-written, not a validated instrument (scoring spec open item 7, advisor review). Change it everywhere at once, before launch (no data to compare yet): this page, onboarding screen 7, scoring spec 6.7, string inventory (Kataoka, Seima).

### F5. Purpose answers

"Strongly" is an agreement word without "agree", and "Somewhat" is hard to translate. Use a how-true scale with a helper: **"How true is this for you?" → Not really · A little · Mostly · Completely** (stored 1-4, scoring unchanged). JA uses the standard あてはまる scale; AZ draft "Elə də yox · Bir az · Əsasən · Tamamilə" (Seima). No answer is ever labelled, and a low answer triggers nothing. Kataoka accepts the wording; the advisors review it with item 7.

### F6. Strength helper

Add **heavy gardening such as digging**: UK CMO 2019 guidelines and the NHS page for older adults list heavy gardening (digging, shovelling) as muscle strengthening. I **don't** add "carrying heavy shopping" (the NHS lists it too), because almost everyone carries shopping and a self-reported yes would overcount strength days. Housework stays in Activity. Local examples for Seima: JA 「畑仕事（土を掘るなど）」, AZ "bağ işləri (məsələn, torpaq qazmaq)" (drafts).

### F7. Hookah, heated tobacco and other tobacco

**Fine for v1 not to ask a weekly count**: any current tobacco use scores 0 (scoring spec 6.3), and the count is never scored; it only feeds the cut-down counter and the quit offer. Hookah sessions and cigars don't compare with cigarettes per day, so a count would be noise. Two conditions:
- Every current tobacco user, not only cigarette smokers, can reach the quit plan from the Smoke-free area and the yearly status re-check.
- **Heated tobacco (recommendation, Kataoka decides):** in Japan it is about as common as cigarettes (2023 JASTIS internet survey: 12.4% heated tobacco vs 18.9% cigarettes in the past 30 days), and it is counted in sticks (本) like cigarettes. Asking "About how many cigarettes or heated tobacco sticks a day this week?" when the products include heated tobacco costs one string and gives those users the quit offer too.

### F8. "3 alcohol-free days this week"

**Approved** as an in-app "What went well" line. "Several drink-free days a week" is mainstream public-health advice (UK CMO low-risk drinking guidelines 2016), so naming them is supportive and makes no medical claim. Conditions, all already in the spec: drinkers only (non-drinkers are never asked or praised about alcohol, compliance 6.4); only days answered "None", never unanswered days; no "well done" or praise words, just the fact with a tick; never in a notification, a buddy view or a share (lock-screen and family privacy); never paired with a drinks total or a limit. It doesn't imply the other days were "bad", and it doesn't make the heavy-drinking safety note (compliance 6.4) any less needed.

Sources: [WHO-5 (WHO 2024)](https://cdn.who.int/media/docs/default-source/mental-health/who-5_english-original4da539d6ed4b49389e3afe47cda2326a.pdf); [Inagaki, Awata et al. 2013, Nihon Koshu Eisei Zasshi 60(5):294, table 1 (WHO-5-J answers; it cites the Awata et al. WHO-5-J validation)](https://www.jsph.jp/docs/magazine/2013/05/60-5_294.pdf); [Aliyev et al. 2024, Azerbaijani WHO-5, BMC Psychology 12:100](https://pmc.ncbi.nlm.nih.gov/articles/PMC10900660/); [NHS physical activity guidelines for older adults](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/); [UK CMOs' low risk drinking guidelines](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/545937/UK_CMOs__report.pdf); [HTP and cigarette use in Japan, 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10937248/).

## Team decisions

> **Kataoka, 29 Nov 2026**
> 1. **Sitting and TV are asked of everyone.** *(Since 31 Dec 2026: of everyone who answered "No" to the wheelchair question, section 14.)* No device measures sitting or TV time reliably on both platforms, so both are self-reported in the weekly review, with or without a watch. Watch stand hours are not used. Details in [scoring spec 6.1](../scoring/scoring-spec.md#61-activity-15). This adds about 10 seconds for watch users; the normal week stays under 1 minute.
> 2. **The weekly review runs in the baseline week, from onboarding day 3.** A review on day 1 or 2 has almost nothing to show, so it is skipped and the first review moves to the next week. From day 3 it runs, because its questions are the only source for strength days, social days and sitting and TV; skipping the whole first week would delay those areas by a week. The first review is short: no insight, no WHO-5, no quarterly block, plus "Your typical day". This settles open point 1 in [score display rules](score-display-rules.md).

> **Kataoka, 30 Nov 2026: Halimat's K1-K7** (all as Halimat recommended unless said otherwise)
> 1. **K1: Home's review card stays until "Save my week".** On review day the card shows "Your weekly review is ready · about 1 minute" until the review is opened, then **"Finish your weekly review"** (`home.review.finish` **new**) until it is saved or the review window ends. It opens at the first screen not yet reached (as Progress "Continue"). Reason: someone interrupted after step 1 (a phone call is the common case at 60+) should find the way back on Home, not only in Progress; the weekly review is a P0 retention moment. Local state `reviewOpenedToday` becomes `reviewSavedToday` (plus `reviewStartedToday` for the label). Updated: [score display rules](score-display-rules.md) H8 and rule 9, [Home test 4](home-and-pillars.md#9-test-cases-for-malik).
> 2. **K2: the teaser stays and insights have a short v1 list.** The Plus teaser stays as in 4.3 and [paywall 3.6](paywall.md#3-when-the-paywall-appears): a text link, at most once a calendar month, never in the first review, hidden offline, never for paid users. Insights in v1 are exactly the three templates in 4.2 (sleep on alcohol-free nights, sleep after active days, most active weekday), under the 4.2 rules. Three is enough to make the paywall row honest for most users after 14 days; more templates wait for real data after launch. The paywall row now says "after 14 days of data". Closes paywall F7. Gunduz: the insight function on the phone (pure function over the day records, with unit tests for each threshold and for "never negative"); Dr. Fatima: wording (F2).
> 3. **K3: steppers stay for v1.** Sitting and TV keep the stepper with a typed value and "Same as last week". Halimat adds a range-button variant (four buttons per question, matching the scoring bands) to the usability round; 5 people per language try both. We switch only if range buttons are clearly faster with the same answers; the result comes back to Kataoka. No build work on range buttons before then.
> 4. **K4: the focus picker lists only areas with data.** Scoring 9 suggests from measured areas, and a focus in an area with no data would have no way to count progress. The helper line already says how to add more from Home. A "get a reading" style focus for Health numbers waits for the usability round.
> 5. **K5: "Starts tomorrow" yes.** A focus saved on review day starts the next day (the focus week is review day + 1 to the next review day), so the review day is never counted twice. Home shows "Starts tomorrow" in place of the bar until then (`home.focus.startsTomorrow`).
> 6. **K6: focus-day counting rule.** Also closes [Home open question 2](home-and-pillars.md#10-open-questions-home-build).
>    - A **focus day** is a check-in day (04:00 to 03:59 local, as `checkIn.dayStartsAt`) inside the focus week on which the action was done. Each day counts once, whatever the source; the count never goes above 7.
>    - Each focus library action has a **check type**. **Automatic** where the phone can see it (for example steps at or over the action's number, a walk of at least the action's minutes from Apple Health or Health Connect, a night in the 7-9 hour band): the day counts when the data arrives. **Tap** for everything else: one **"Done today"** button in focus detail. Automatic actions also show the button, so a missing watch never costs a day.
>    - "Done today" can also mark **yesterday** until 12:00 (the check-in morning window), and a tap can be undone the same day. No other past days, no reminders about undone days.
>    - A counted day stays counted, even if the data later changes or disappears (as Home section 5 already says).
>    - "Reached" is when the count meets the action's target ("5 of 5 days · done for this week"); days after that still count but the line doesn't change. **Focus progress never changes the score** and adds nothing to buddy sharing beyond what `buddy_shared_status` already holds.
>    - Focus detail (the screen behind the Home focus card, with "Done today" and "Change focus") is in v1 as part of PRD F5. **Halimat** specs it next; **Hirao** decides storage (H9).
> 7. **K7: the skipped-week card is listed in the daily check-in spec.** I added one line to [daily check-in 2](daily-check-in.md#2-layout) pointing to section 12.1, which stays the spec. No check-in 1.1 needed for it.
