# Weekly review

| | |
|---|---|
| Status | **1.0 for build**, 30 Nov 2026 (Halimat). Every step and card with final English copy, the first-review rules, monthly and quarterly blocks, what is stored, how the review updates the score and focus, the focus picker, edit after done, skipped week, offline, consent off, 200% text, AZ/JA length risks, accessibility and test cases. What changed since the 29 Nov draft is listed in [Build notes for Sulaman](#build-notes-for-sulaman) |
| Goal | A rewarding 1-minute look back, the slower-changing answers, and one focus for next week |
| Entry points | Home review card (review day); the review-day reminder; Progress → Past weekly reviews (continue or change answers) |
| Related | [PRD F5](../product/prd.md), [scoring spec 5, 6.1, 6.4, 6.7, 6.10, 6.11, 8, 9](../scoring/scoring-spec.md), [glossary](../process/glossary.md) (G40 weekly review, G41 focus), [string inventory 276-305](../localisation/string-inventory.md), [score display rules](score-display-rules.md), [Home](home-and-pillars.md), [daily check-in](daily-check-in.md), [paywall 3.6](paywall.md#3-when-the-paywall-appears) |
| Data | `weekly_answers`, `periodic_answers`, `focus`, `profile.typical_day`, `checkins`, `health_daily.weight_kg` (migrations in `apps/backend/supabase/migrations`; mapping in [Build notes](#build-notes-for-sulaman)) |
| Sign-off needed | Kataoka: **done** (K1-K7 answered as team decisions, 30 Nov 2026; see [Team decisions](#team-decisions)). Still open: Hirao (H1-H8), Dr. Fatima (F1-F8), Seima (all strings, section 16), Malik (section 18) |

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
| Focus week | The 7 days after the review day: review day + 1 to the next review day. `focus.week_start` = **review day + 1**. So the focus chosen in a review has the same `week_start` as the weekly answers of the review that will look back on it |
| Check-in day (for "fewer than 4 check-ins") | A local day in the review week with at least one stored check-in answer (any card) |

**Changing the review day** (Me → Notifications): the new day applies from the first one at least 4 days after the last review day, so a review week is never shorter than 4 days of new data. The focus week in between may be 4 to 10 days long; the focus row stays until the next review writes a new one.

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
| Step 2 | "Your typical day" first (if not answered yet), then the normal questions. "Fill in other days" counts only days from the onboarding day |
| Monthly block (WHO-5, weight) | **Never.** WHO-5 first appears in the second review or later |
| Quarterly block | **Never.** The 13-week count starts from the first review |
| Step 5 | Next week's focus, as normal |
| Target | Under 1 minute |

The questions still matter in week 1: they are the only source for sitting and TV, strength days and social days (Kataoka, team decision 2 below). Sitting and TV count at once; strength days and social days start their 2-week count (section 10).

**Home in the first days**
- The score card follows [score display rules](score-display-rules.md): during baseline days the review card sits beside the baseline line ("Building your baseline · day 4 of 7"); the line never changes because of the review.
- A skipped first review follows the normal rule (section 12).

## 3. Layout and navigation

A **pushed screen** without the tab bar (design foundations 2). One step per screen.

**Top row (every screen):**
- **Back** (start side): "‹ Back" at default text, the chevron alone from 150% (screen reader "Back" in both). Goes to the previous screen with its answers in place. On step 1 it returns to Home. Android system back and the iOS edge swipe do the same.
- **Progress bar** in the middle: share of this review's screens done. Never the only progress cue.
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
| 2a | Your typical day | `profile.typical_day` is empty (normally the first review only) |
| 2b | Social days (+ in person or by phone) | Always |
| 2c | Strength days | No strength workout from Apple Health or Health Connect in the last 28 days (section 5.3) |
| 2d | Sitting and TV | Always (team decision 1 below) |
| 2e | Cigarettes | Current smoker of cigarettes, not in quit mode (section 5.5) |
| 2f | Fill in other days | Fewer than 4 check-in days in the review week and at least one day to fill (section 5.6) |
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
| Score card | Same component as Home ([build spec 3](home-and-pillars.md#3-score-card-slot-b)): ring, "To-the-100 score", one status line | `home.score.*` (reused) | Score consent on (always true here, section 14) |
| Status line, normal | The Home line for the winning row: "3 higher than last week" · "Same as last week" · "2 lower than last week · See why" · "Scoring updated · See what changed" | `home.score.*` (reused) | Rows 6-8 of the [decision table](score-display-rules.md#decision-table) |
| Status line, first review | Your first week · here's your baseline | `weeklyReview.week.firstWeek` | First review, 6+ areas |
| Status line, fewer than 6 areas | Building your score · add 1 more area | `home.score.building` (reused, plural) | Any review with fewer than 6 areas |
| "What went well" card heading | What went well | `weeklyReview.week.wentWell` | At least one line qualifies (4.1) |
| Lines | Up to two, from 4.1 | 4.1 | |
| Quiet week line (replaces "What went well" and the insight) | A quiet week. That's okay. | `weeklyReview.week.quiet` | No check-in answer, no steps and no sleep in the review week |
| "One thing we noticed" card heading | One thing we noticed | `weeklyReview.week.noticedTitle` | Plus only, not the first review, an insight qualifies (4.2) |
| Plus teaser (Free users), a text link, not a card | See a personal insight here each week with Plus | `weeklyReview.week.insightTeaser` **new** | Free user, not the first review, online, at most once a calendar month ([paywall 3.6](paywall.md#3-when-the-paywall-appears)) |
| Focus result card | "This week's focus · Activity" / "Walk 20 minutes after lunch" / bar / "4 of 5 days" | `home.focus.title`, `home.focus.days` (reused, as built in `en.ts`); the action from the focus library | A focus exists for this week |
| Focus target reached | 5 of 5 days · done for this week | `home.focus.reached` (reused) | Progress ≥ target |
| Focus with 0 days | The action only, **no bar and no count** | — | Progress = 0. "0 of 5" is never shown in the review |
| Primary | Continue | `common.continue` | Always |

- The score card is **not a button** here (no trip to How your score works in the middle of the review). Only "See why" and "See what changed" are links; they push their screen and Back returns to step 1.
- The score shown is the score **when step 1 opened**. It does not change while the user is in the review (nothing changes under the user's eyes). The review's own answers are scored as they are saved; Home shows the new number after the review ([score display rules, rule 8](score-display-rules.md#rules-for-ties)).
- No confetti, no count-up, no "Well done".

### 4.1 "What went well" lines

The first two lines that qualify, in this order. Every number comes from the review week. If none qualifies, the card isn't shown (no empty card, no "Nothing this week").

| # | English (final) | Key | Qualifies when |
|---|---|---|---|
| 1 | 6 smoke-free days this week | `weeklyReview.week.smokeFreeDays` **changed** (was "Smoke-free days: 6 of 7", which made unanswered days read as smoking days) | Quit mode, 1 or more days answered "Yes" on the Smoke-free card |
| 2 | New area added: Health numbers | `progress.moved.newArea` (reused) | An area became measured this week that wasn't measured at the last weekly score |
| 3 | Over 8,000 steps on 5 of 7 days | `weeklyReview.week.stepsDays` **changed** (word order from the inventory's fixed English) | 3 or more days at or over the step goal shown in Home's Steps row ([Home open question 4](home-and-pillars.md#10-open-questions-home-build)); Activity measured |
| 4 | 3 alcohol-free days this week | `weeklyReview.week.alcoholFreeDays` **changed** ("this week" added) | Drinker; 2 or more days answered "None" on the Alcohol card. In the app only, never in a notification |
| 5 | Vegetables on 4 days | `weeklyReview.week.vegetableDays` **new** | 3 or more days with Vegetables on (check-in or confirmed meal logs) |
| 6 | 7 to 9 hours of sleep on 5 nights | `weeklyReview.week.sleepNights` **new** | 3 or more nights between 7 and 9 hours (the full-points band and the one above it, scoring spec 6.6) |
| 7 | Check-ins on 6 days | `weeklyReview.week.checkInDays` **new** | 4 or more check-in days |

- Each line has a filled tick circle (as Home's Today rows) and reads as plain text. No points, no targets missed, nothing about limit foods.
- Numbers use the local format (`Intl`): EN "8,000", AZ "8 000", JA 「8,000」. Plurals are ICU in all three languages.

### 4.2 "One thing we noticed" (Plus)

Personal insights are a Plus feature ([paywall 1](paywall.md#1-what-is-paid-and-what-is-free)). Rules for every insight, whatever the library ends up holding (paywall open question F7):
- Only from the user's own data, comparing groups of their own days ("on alcohol-free nights", "on days you walked after lunch"). Never another person, never a population figure.
- **Never causal words** ("because", "helps", "caused", "improves"). It says what was seen, not why.
- Never about mood, WHO-5, weight, Body, health numbers or tobacco.
- Never negative: a template is shown only in its positive direction. If the user slept less on alcohol-free nights, nothing is shown.
- Needs at least 14 days of data and at least 3 days in each group compared, and a difference above the template's threshold (config). Otherwise no card and no placeholder.
- **v1 list (team decision K2, 30 Nov 2026): three templates, nothing else.** All need Dr. Fatima's check (F2).

| # | Template (English) | Key | Shown when (last 28 days, config) |
|---|---|---|---|
| 1 | You slept 40 minutes longer on alcohol-free nights. | `weeklyReview.insight.sleepAlcohol` (string 280) | Drinker; at least 3 nights after a day answered "None" and 3 after a day with drinks; sleep from a device or a confirmed morning tap; longer by 20 minutes or more. `{minutes}` rounded to 10 |
| 2 | You slept 30 minutes longer after days with over 8,000 steps. | `weeklyReview.insight.sleepSteps` **new** | Activity measured; at least 3 nights after days at or over the step goal shown in Home's Steps row (`{steps}`) and 3 after days under it; longer by 20 minutes or more. Not for wheelchair users |
| 3 | Saturday was usually your most active day. | `weeklyReview.insight.activeWeekday` **new** (`{weekday, select, …}`) | Activity measured; each weekday seen at least twice; that weekday's average steps at least 20% above the user's own daily average |

- One insight per review: the first that qualifies in this order, skipping the one shown last week if another qualifies. Worked out on the phone (works offline, section 13).
- Adding a template later is a content and copy change that needs Dr. Fatima's check and a line in this table; it never needs a paywall change.

### 4.3 Plus teaser (Free users)

- One line of text link under "What went well": "See a personal insight here each week with Plus". Opens the paywall (entry 3.6); Back or close returns to step 1.
- At most once a calendar month, never in the first review, hidden offline, never for Plus, free-month or family-plan users. It takes no card and has no image.

## 5. Step 2: This week's questions

One question per screen. Copy is final English; AZ and JA from Seima (section 16).

### 5.1 Your typical day (first review, or whenever it's empty)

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

### 5.3 Strength days

| Part | English | Key |
|---|---|---|
| Question | On how many days this week did you do strength exercise? | `weeklyReview.q.strengthDays` **changed** ("this week") |
| Helper | For example weights, resistance bands, or exercises like push-ups and squats. | `weeklyReview.q.strengthHelper` **new** |
| Note when strength sessions were logged by voice this week | You logged strength exercise on 2 days. | `weeklyReview.q.strengthLogged` **new** |
| Stepper 0-7 | as 5.2 | `weeklyReview.value.days` |

- **Shown only to users without automatic strength workouts:** no strength-type workout (Apple Health traditional or functional strength training, core training; Health Connect strength training, weightlifting, calisthenics) in the last 28 days (config `weeklyReview.strengthAutoWindowDays`). Those users' strength days are counted from their workouts.
- The voice-log note is information, not a pre-fill: the stepper still starts at "—". If the user answers, the answer is the week's value; if they skip, the logged days count (Hirao H3).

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
| Soft offer, under the stepper, when the answer is lower than the last answered week (or the onboarding count) | You're smoking less than last time. Would a quit plan help? | `weeklyReview.q.quitOffer` **changed** (inventory fixed English) |
| Offer buttons | See the quit plan (secondary) · Not now (text) | `weeklyReview.q.quitOfferOpen` **new**, `common.notNow` |

- Shown when `tobacco.status` is `current` and `tobacco.products` includes cigarettes. Hookah, heated tobacco, cigars and vapes only: not asked in v1 (Dr. Fatima F7).
- **Not scored.** Cutting down doesn't change the score (scoring spec 6.3). It feeds the optional cut-down counter and this offer only.
- The offer is plain text in place, never a dialog, no colour. "See the quit plan" pushes the quit plan entry ([other screens](other-screens.md)); Back returns here with the answer kept. "Not now" hides the offer for 4 weeks (config `weeklyReview.quitOfferHideWeeks`).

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

- **Shown when** the review week has fewer than 4 check-in days (config `weeklyReview.catchUpBelowCheckInDays` = 4) and at least one day qualifies.
- **Days listed:** days of the review week, on or after the onboarding day, before today, where Food question 1 **and** question 2 are both unanswered, or (drinkers) Alcohol is unanswered. Newest first, at most 6.
- Tapping a row opens it in place (one open at a time; opening another closes the first). The controls behave exactly like check-in cards D and C ([daily check-in 3](daily-check-in.md#3-cards-final-copy)): same answer rules, "Clear", nothing untapped stored. Answers already given for that day are shown in place.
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
- **"Same as last week · {value}"** is a secondary text button (48 pt) under the stepper when the previous week's row has a value for this question. One tap sets that value; it is an answer, not a pre-fill.
- **"Clear"** (`common.clear`; already `checkIn.clear` in `en.ts`) appears at the end of the question line once it has a value and sets it back to "—" (stores `null`).
- Never a slider (design foundations 3).

## 6. Step 3: Monthly block

**Due** at a review when all are true: it isn't the first review; no complete WHO-5 has been saved in this calendar month; WHO-5 wasn't skipped in an earlier review this calendar month. So a skipped **review** brings it back next week; a skipped **WHO-5** waits for next month. Weight has its own rule (6.2). If only weight is due, the block is just the weight screen.

### 6.1 WHO-5 wellbeing

- Five statements, **one per screen**, each with six answer buttons. Official WHO-5 wording in each language, with the **official answer order** (EN: All of the time · Most of the time · More than half of the time · Less than half of the time · Some of the time · At no time; Dr. Fatima F1). Never shortened to fit.
- Above every statement, secondary text: the official time frame, "Over the last two weeks" (`weeklyReview.who5.timeFrame` **new**, licensed text).
- On statement 1 only, an intro line: **"5 quick questions about the last 2 weeks."** (`weeklyReview.monthly.intro` **changed**, numerals).
- **"Need help?"** link (G44, `help.link`) at the bottom of every WHO-5 screen, always visible, whatever the answers (as on the check-in Mood card). Answers never open Need help and never trigger anything (PRD F13, compliance 2.2 rule 4).
- Answer buttons auto-advance (section 3). Back shows the earlier answer ticked.
- **No result screen, no score, no "thank you", no alerts.** After statement 5 the next screen simply opens.
- **Stored only when all five are answered:** `periodic_answers` row, `answer_type = 'who5'`, `value` = raw total 0-25, `item_answers` = the five answers 0-5 in statement order. Until then the answers are a draft on the phone (kept until the review window ends, so Back or "Change answers" can finish it). A skipped statement means no WHO-5 this month.
- Behind a feature flag per language (`weeklyReview.who5Enabled`), off until the WHO-5 licence and the validated translation for that language are confirmed ([licence requests](../compliance/licence-requests.md)). Off: the block is weight only.

### 6.2 Weight (users without a smart scale)

| Part | English | Key |
|---|---|---|
| Title | Your weight | `weeklyReview.weight.title` **new** |
| Field | Number pad, unit from the region setting (kg or lb) | — |
| Link | Why we ask | `common.whyWeAsk` |
| Primary | Continue | `common.continue` |
| After saving, "hide weight numbers" on | Saved | `common.saved` |

- **Due** when no weight from Apple Health or Health Connect in the last 35 days (no smart scale) and the latest weight is older than 28 days.
- No last value shown, no comparison, no BMI, no picture of a scale. With "hide weight numbers" on, the field shows dots while typing and only "Saved" after.
- Stored as the review day's `weight_kg` (Hirao H4 on where; converted from lb in app code).

## 7. Step 4: Quarterly block

**Due** when 13 weeks or more have passed since the first review (config `weeklyReview.quarterlyEveryWeeks`) and since the last quarterly block was shown, the monthly block isn't due this week, and at least one item below is due. Items:

| Item | Due when | Screens |
|---|---|---|
| Purpose | Latest answer missing or older than 10 weeks (valid 4 months, scoring spec 5) | 2 |
| Close people | Missing or older than 22 weeks (valid 6 months) | 1 |
| Groups | Missing or older than 22 weeks | 1 |
| Waist | The user has added a waist before, and the latest is older than 22 weeks | 1 |

Intro line on the first quarterly screen only: **"A few questions we ask every 3 months."** (`weeklyReview.quarterly.intro` **new**).

| Item | English | Answers | Key | Stored (`periodic_answers`) |
|---|---|---|---|---|
| Purpose 1 | I have a clear sense of purpose in my life | Not really · Somewhat · Mostly · Strongly (provisional, F5) | `weeklyReview.quarterly.purpose1`, `.purposeAnswer1`…`4` **new** | When both statements are answered: `answer_type 'purpose'`, `value` = average (1-4, one decimal), `item_answers` = the two answers |
| Purpose 2 | Most days I do things that feel meaningful to me | as above | `weeklyReview.quarterly.purpose2` **new** | (same row) |
| Close people | How many people could you call in a crisis? (F4) | 0 · 1 or 2 · 3 to 5 · 6 or more | `weeklyReview.quarterly.closePeople`, answers **new** | `'close_people'`, `value` = 0, 1, 3 or 6 (lower end of the band; scoring 6.7 bands) |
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
- Scoring spec 9, worked out **when this screen opens**, so it uses the answers just given: measured areas, minus Smoke-free for current smokers, minus areas dismissed in the last 4 weeks; the area with the most points to gain (`weight × (1 − fraction)`), ties to the higher weight. Points are never shown or mentioned.
- No candidate (for example fewer than 6 areas and none measured but Smoke-free): the onboarding main focus area. Nothing at all: the line and ideas are left out and only "Choose another area" shows.

**Ideas**
- Three from the focus library (content file, not config) for that area, in library order, minus this week's action and minus ideas that don't fit the user: typical day (no "walk after lunch" ideas for shift or night work), wheelchair users (no step ideas), quit mode. Each idea has a stable id, its text and its target days ("5 days").
- "Keep this week's focus" shows only when a focus exists this week and isn't one of the three.
- **Nothing is pre-selected.** One tap ticks one answer; tapping another moves the tick. There is no way to un-tick except choosing another answer; saving with nothing ticked keeps this week's focus.

**Choose another area**
- Pushes "Choose an area" (`weeklyReview.areaPicker.title` **new**), a list of measured areas in Home's group order (Physical, Daily habits, Mind and people, Health numbers), each row with its level word, 48 pt or more. Smoke-free is left out for current smokers. Under the title: "Only areas with data are listed. You can add more from Home." (`weeklyReview.areaPicker.helper` **new**).
- Tapping an area returns to the focus step with "Ideas for {area}" and its three ideas; any tick is cleared. Back returns with nothing changed.

**Save my week**
- Writes next week's `focus` row (`week_start` = review day + 1): the ticked idea's area and action id, `progress_days` 0. "Keep" or nothing ticked: a copy of this week's area and action. No focus this week and nothing ticked: no row (Home shows "Pick one small step for this week.", `home.focus.pick`).
- If the saved area is not the suggested one, the suggested area is written to `dismissed_pillars` on the new row.
- Marks the review done (Build notes, `completed_at`), closes to Home and shows the toast. "See you next {weekday}." uses the user's review day. The toast is announced and stays at least 4 seconds. **Changed in 1.0:** the closing line is in the toast at every size (no second line in the footer), so the footer keeps one button.
- **Home after saving on review day:** the focus card shows the new focus with **"Starts tomorrow"** in place of the bar (`home.focus.startsTomorrow` **new**, [Home 5](home-and-pillars.md#5-this-weeks-focus-card-slot-e)). From tomorrow it reads "0 of 5 days · starts today", then counts.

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
| Sitting, TV | Activity: sitting (1), TV (1) | At once; each half valid 21 days. Only scores when Activity is measured (steps, its required component) |
| Strength days | Fitness and strength: strength days (3) | Average of the last 4 weeks; measured once 2 weeks are answered (scoring 6.4). Whether onboarding's strength answer counts as one week is Hirao H2 |
| Social days and call share | Family and friends: social days (4) | Effective days = `social_days × (1 − 0.5 × call_share)`, averaged over the last 4 answered weeks; measured from 2 answered weeks. Close people from onboarding already measures the area |
| Cigarettes | None | Never scored |
| Fill in other days | Food, Alcohol | That day's answers join the 7-day window; past days recalculated (scoring 10) |
| WHO-5 | Mood: wellbeing (2) | From the second review; valid 60 days; no thresholds |
| Weight, waist | Body: BMI (3), waist-to-height (3) | Weight valid 90 days, waist 180 days |
| Purpose | Purpose (3) | Valid 4 months |
| Close people, groups | Family and friends: close people (2), groups (2) | Valid 6 months |
| Typical day | None | Wording and focus ideas only |

- **Trend:** the next review's step 1 compares with this week's weekly score. A jump caused by a newly measured area shows "See why" in both directions and "New area added" ([score display rules row 8](score-display-rules.md#decision-table)).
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
| Home the next day | No review card, nothing about the review. The focus card carries on (below) |
| Answers given before closing | Kept for that week |
| Unanswered weekly questions (social, strength, sitting and TV, cigarettes) | Move into the next daily check-ins, **one a day**, as an extra card (12.1), for the 6 days until the next review day |
| Monthly and quarterly blocks | Stay due; they come in the next review (sections 6, 7) |
| "Your typical day" | Asked in the next review |
| Focus | This week's focus is carried into next week as a copy (same area and action, progress 0), as if "Keep" was chosen. No focus: Home keeps "Choose a focus" |
| Progress → Past weekly reviews | The week shows its weekly score only, no "missed" label |
| Two skipped weeks in a row | Only the latest week's questions are asked in check-ins |

### 12.1 The extra card in the check-in

| Part | English | Key |
|---|---|---|
| Tag line above the card title | From your weekly review · week to 29 November | `weeklyReview.catchUp.tag` **new** (`{date}`; AZ: no suffix on the date, Seima) |
| Questions ("last week" versions) | On how many days last week did you have a real conversation with someone you care about? · On how many days last week did you do strength exercise? · Last week, on a typical day, how many hours did you sit, not counting work? (+ TV on the same card) · About how many cigarettes a day last week? | `weeklyReview.catchUp.conversationDays`, `.strengthDays`, `.sittingHours`, `.screenHours`, `.cigarettes` **new** |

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
| Two phones | The review saved on one phone: the other phone's Home card goes once `completed_at` syncs. Same week answered on both: the later change wins per question (sync rules, Hirao H7) |

## 14. Consent off and other special cases

| Case | What happens |
|---|---|
| **Score consent off** ([H1](score-display-rules.md#priority-table)) | **No review.** No Home card, no reminder, no Progress entry, no extra check-in cards, no focus picker. A reminder tapped after consent was withdrawn opens Home. Answers given before stay under the user's privacy choices in Me |
| Consent turned back on | Reviews start on the next review day that is at least day 3 after consent (same rule as onboarding) |
| Fewer than 6 areas | Step 1 shows the building ring; everything else as normal |
| Quit mode | Smoke-free line first in "What went well"; no cigarettes question |
| Non-drinker | No alcohol-free line; no Alcohol in "Fill in other days" |
| Wheelchair user | Questions unchanged; focus ideas filtered (section 8) |
| "Hide weight numbers" | Section 6.2 |
| Plus, free month, family plan member | "One thing we noticed" (4.2), no teaser |
| Health data arrives during the review | Step 1 doesn't change; the score is updated after the review |
| App lock | The review is hidden in the app switcher like every screen |

## 15. Large text (150% and up)

Applies at iOS AX1 and up and Android font scale 1.5 and up.

- **Top row:** Back becomes the chevron alone; Close stays a 48 pt ✕. **Step line:** the block name is dropped ("2 of 4"); Skip wraps under the step line, end-aligned, if it doesn't fit beside it.
- **Step 1:** the score card stacks as on Home (ring above the text). The first screen shows the score and the start of "What went well"; Continue is always visible in the footer.
- **Two questions on one screen** (social follow-up, sitting and TV): the second appears only after the first has a value, and the screen scrolls to it. If the user taps Skip or Continue with the first empty, the second is shown on its own before moving on.
- **Steppers:** the value moves onto its own line above the minus and plus buttons when the three don't fit in one row. "Same as last week" and "Clear" are full-width text buttons under it.
- **Answer buttons:** full width, at least 56 pt, labels wrap. If the answers don't all fit, a line **"More answers below"** (`weeklyReview.moreBelow` **new**) shows at the bottom edge until the list is scrolled, so no answer is favoured by position (WHO-5 at 200% on both sizes); the screen reader says "6 answers".
- **Follow-up answers and Yes / No** stack, full width, at 200%.
- **Fill in other days:** each row's date wraps; "Add" moves under the date, end-aligned.
- **Focus step:** ideas wrap to 2-3 lines; "Keep this week's focus" stays two lines (label, then action). "Choose another area" is a full-width text button.
- **Choose an area:** the level word moves under the area name, end-aligned, as on Home.
- Footer: one button, label wraps to 2 lines, never shrinks.

## 16. Azerbaijani and Japanese length risks

Allow 40% extra for Azerbaijani; Japanese uses line height 1.6 and breaks only between phrases (`lineBreakStrategyIOS="standard"`, Android `LineBreaker`; `word-break: auto-phrase` in the wireframes). AZ and JA are glossary terms where marked, otherwise drafts for Seima.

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
| WHO-5 statements and answers | Official text | **Is there a validated Azerbaijani WHO-5?** (F1). If not, the flag stays off for AZ | Official JA version (精神的健康状態表 WHO-5) | Never shortened; "More answers below" at 200% |
| Purpose answers | Not really · Somewhat · Mostly · Strongly | Seima | Seima | Wrap |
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
- **Screen reader order on every screen:** Back, step line (including "Skip" as its own button), question, helper, answers or stepper, "Same as last week", "Clear", footer button, Close. Focus starts on the step line when a screen opens.
- **Auto-advance off with a screen reader** (VoiceOver or TalkBack on): answer-button screens don't move by themselves; the footer shows "Continue". This avoids focus jumping while an answer is read out.
- **Labels:** score card as Home ("To-the-100 score 68 out of 100, 3 higher than last week"); answer buttons "Most of the time, 2 of 6" and "selected"; steppers are adjustable ("Days with a real conversation, not set, adjustable"; swipe up or down to change); "Same as last week, 6 hours, button"; day rows "Thursday 26 November, add food and drinks, button" or "…, added".
- **Announcements:** the quit offer is announced when it appears; the toast is announced; "More answers below" is read as "6 answers".
- **Reduced motion:** no slide between screens, no auto-advance delay, no ring animation.
- **No time limits** on any screen. Leaving and coming back never loses an answer.
- **Large text** to 200%: section 15. Nothing truncates; nothing uses an ellipsis.

## 18. Test cases (for Malik)

1. Review day = onboarding day 2: no Home card, no reminder; first review a week later (day 9).
2. Review day = onboarding day 3: review runs; step 1 says "Your first week · here's your baseline", no trend, no insight, no teaser; no monthly or quarterly block; "Your typical day" is the first question.
3. First review with 5 areas: segmented ring, "Building your score · add 1 more area", no number anywhere (also not in the screen reader label).
4. Normal week: step 1, social, sitting and TV, focus; completes in under 60 seconds for a tester aged 60+.
5. Open the review, Close at once: nothing stored, no `weekly_answers` row.
6. Social stepper untouched, Continue: `social_days` is null, not 0. Set 0: stored 0, follow-up not shown, `call_share` null.
7. Social 4, follow-up "About half and half": `social_days` 4, `call_share` 0.5.
8. Sitting answered, TV skipped: `sitting_hours` set, `tv_hours` null; Activity scores the sitting half only.
9. "Same as last week · 6 hours": stores 6; shown only when last week has a value.
10. Tap the hours value, type 6.5: stored 6.5; AZ shows "6,5 saat".
11. "Clear" after a value: back to "—", stored null.
12. Strength workout in Health 10 days ago: no strength question. None in 28 days: question shown.
13. Smoker not in quit mode, answer lower than last week: offer appears in place; "Not now" hides it for 4 weeks; "See the quit plan" opens and Back returns with the answer kept. Quit mode: no cigarettes question; "6 smoke-free days this week" is the first "went well" line.
14. 2 check-in days this week: "Fill in other days" lists up to 6 earlier days, newest first, never today or days before onboarding; answers save to those days' `checkins`; Food question 2 untouched stays null.
15. Second review in a new month: WHO-5 shown, intro line on statement 1 only, official answer order, "Need help?" link on every statement; answering "At no time" five times opens nothing and shows nothing.
16. WHO-5 with statement 3 skipped: no `periodic_answers` row; WHO-5 not offered again this month.
17. Whole review skipped in a new month: WHO-5 offered in the next review.
18. Monthly and quarterly both due: only monthly; quarterly comes the next week.
19. Quarterly at 13 weeks: purpose (2), close people, groups; purpose stored only with both answered; close people "3 to 5" stored as 3.
20. "Hide weight numbers": dots while typing, "Saved" after, no number anywhere.
21. Focus step: nothing pre-selected; Save with nothing ticked keeps this week's focus (new row, same action, progress 0, `week_start` = review day + 1).
22. Choose another area → Sleep → idea → Save: new focus Sleep; the suggested area is in `dismissed_pillars`; it isn't suggested for 4 weeks.
23. After saving on review day: toast "Week saved. See you next Sunday."; Home focus card "Starts tomorrow"; review card gone.
24. Change answers from Progress: hint "You can change these until Sunday."; change sitting; "Done" → "Changes saved."; no step 1, no focus step.
25. Review not saved by 04:00 the next day: next check-ins show one extra card a day ("From your weekly review · week to …"), saved to the skipped week's row; not counted in "2 of 3 answered"; focus carried over.
26. Airplane mode: the whole review works; teaser hidden; Home shows "Offline · will sync"; data syncs later.
27. Score consent off: no card, no reminder, no extra check-in cards, no Progress entry.
28. Screen reader on: no auto-advance; "Continue" in the footer; focus starts on the step line; steppers adjustable.
29. 200% text, AZ, 360 x 800: nothing truncated; social follow-up appears after the stepper; "More answers below" on WHO-5; footer button always visible.
30. No red or amber anywhere (automated colour check); no "goal", "missed" or praise words in any review string (string scan).
31. Open the review on review day, Close after step 1: Home shows "Finish your weekly review"; tapping it opens the first screen not yet reached; after "Save my week" the card is gone (K1).
32. Plus user, 20 days of data, 4 alcohol-free nights averaging 7 h 40 and 4 nights after drinks averaging 7 h: "You slept 40 minutes longer on alcohol-free nights." The reverse data shows no card and no placeholder (K2).
33. Focus "A 10-minute walk after dinner" (tap type): "Done today" twice on one day counts 1; at 11:00 "Done today" for yesterday counts; at 13:00 yesterday can't be marked (K6).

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
| `strength_days` | `smallint` 0-7 | 5.3 stepper | `null` when not asked (automatic workouts) or not answered |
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
| Weight | `health_daily.weight_kg` for the review day **for now** (Hirao H4: the table has no source column, so a later Health import for the same day could overwrite it) |
| Focus | `focus`: `week_start` = review day + 1, `pillar`, `action` = the focus library id (≤ 64 characters, never the translated text), `progress_days` 0, `dismissed_pillars` = the suggested area if another area was saved, else `{}`. Candidates exclude the union of `dismissed_pillars` over the last 4 focus rows |

**Gaps that need a migration or a decision** (Gunduz builds, Hirao decides):
1. **Review done state** is needed on every phone (Home card, edit window, skipped-week cards). Proposal: `weekly_answers.completed_at timestamptz null`. Until then, keep it in local storage; a second phone will still show the review card (H5).
2. **Local-only state** (not synced, in `platform-storage`): review opened today; WHO-5 skipped this month; quit offer hidden until; teaser shown this month; WHO-5 and purpose drafts.
3. The local SQLite (`packages/platform-storage/src/consts/migrations.ts`) has no `weekly_answers`, `periodic_answers` or `focus` tables yet; they need adding with the same columns.

### Score input builder

- `sittingHoursPerDay`, `tvHoursPerDay`: the latest non-null value of each, separately, within 21 days. From `weekly_answers` only (scoring 6.1 team decision).
- Strength: automatic workouts (distinct local days with a strength-type workout) for automatic users; otherwise `strength_days`. `fitness.weeksAnswered` = weeks in the last 4 with a non-null value.
- Social: effective days per week as in section 10; weeks with `social_days` null are not "answered weeks". `call_share` null → 0.5 until Hirao decides (H1).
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
10. Skipped week: extra check-in card, one a day, not counted in the check-in footer line or Home's count; focus carried over.
11. Consent off: no review anywhere.
12. WHO-5 behind `weeklyReview.who5Enabled` per language.

### Config (`weeklyReview` block)

`firstReviewOnboardingDay` 3 (exists) · `autoAdvanceMs` 300 · `catchUpBelowCheckInDays` 4 · `catchUpMaxDays` 6 · `strengthAutoWindowDays` 28 · `smartScaleWindowDays` 35 · `weightDueAfterDays` 28 · `quarterlyEveryWeeks` 13 · `purposeDueAfterWeeks` 10 · `closePeopleDueAfterWeeks` 22 · `groupsDueAfterWeeks` 22 · `waistDueAfterWeeks` 22 · `quitOfferHideWeeks` 4 · `insightMinDays` 14 · `teaserPerMonth` 1 · `reviewDayChangeMinDays` 4 · stepper ranges and `start` values (5.7) · `who5Enabled` `{ en, az, ja }`.

### Test IDs

Format from [e2e 3](../qa/e2e.md#3-test-id-convention). Shared: `weeklyReview.back`, `weeklyReview.close`, `weeklyReview.skip`, `weeklyReview.continue`, `weeklyReview.progress`, `weeklyReview.stepLine`.

| Screen root | Elements |
|---|---|
| `weeklyReview.week` | `.score` (card, label as Home), `.seeWhy`, `.wentWell`, `.wentWell.line0` / `.line1`, `.quiet`, `.noticed`, `.teaser`, `.focusResult` |
| `weeklyReview.typicalDay` | `.option.mostlySitting`, `.option.onFeet`, `.option.physicalWork`, `.option.shiftWork`, `.option.notWorking` |
| `weeklyReview.social` | `.days` (stepper: `.days.increase`, `.days.decrease`, `.days.value`), `.days.sameAsLastWeek`, `.days.clear`, `.answer.inPerson`, `.answer.half`, `.answer.byPhone` |
| `weeklyReview.strength` | `.days` (as above), `.logged` |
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
| Progress | `progress.past.thisWeek`, `.continue`, `.changeAnswers` |
| Check-in extra card | `checkIn.catchUp` with `.tag` and the stepper IDs as above |

### Strings

**Changed** (inventory rows; Seima redoes AZ and JA): 277 `weeklyReview.week.stepsDays`, 278 `.alcoholFreeDays`, 281 `.focusResult` (**retired**: step 1 reuses the Home focus card keys), 284 `.smokeFreeDays`, 285 `q.conversationDays`, 286 `q.inPersonOrPhone` (+ buttons), 287 `q.strengthDays`, 288 `q.sittingHours`, 289 `q.screenHours`, 290 `q.cigarettes`, 291 `q.quitOffer`, 292 `q.missedDays`, 293 `monthly.intro`, 297 `typicalDay.onFeet`, 301-304 renamed from `weeklyReview.goal.*` to `weeklyReview.focus.*` (`title`, `keep`, `otherArea`, `save`), 305 `goal.closing` **retired** (now in `focus.savedToast`).

**New:** `weeklyReview.week.title`, `.insightTeaser`, `.vegetableDays`, `.sleepNights`, `.checkInDays`; `weeklyReview.typicalDay.helper`; `weeklyReview.value.days`, `.hours`, `.cigarettes`; `weeklyReview.sameAsLastWeek`; `weeklyReview.q.halfAndHalf`, `.strengthHelper`, `.strengthLogged`, `.sittingHoursAll`, `.sittingHelper`, `.quitOfferOpen`; `weeklyReview.otherDays.helper`, `.add`, `.added`, `.foodQuestion`, `.limitQuestion`, `.drinksTitle`; `weeklyReview.who5.timeFrame` and the five statements and six answers (licensed text, per language); `weeklyReview.weight.title`; `weeklyReview.quarterly.intro`, `.purpose1`, `.purpose2`, purpose answers, close people answers; `weeklyReview.waist.title`; `weeklyReview.focus.ideasFor`, `.savedToast`; `weeklyReview.areaPicker.title`, `.helper`; `weeklyReview.edit.open`, `.hint`; `weeklyReview.continue`; `weeklyReview.moreBelow`; `weeklyReview.step.time` (plural minutes), `.questions`, `.monthly`, `.quarterly`, `.last`; `weeklyReview.catchUp.tag`, `.conversationDays`, `.strengthDays`, `.sittingHours`, `.screenHours`, `.cigarettes`; `home.focus.startsTomorrow`; `common.clear`, `common.changesSaved`, `common.done` (move from `checkIn` or alias).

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
| H9 | **Focus days storage** (from K6): `focus.progress_days` is a count, which can't merge two phones' ticks or tell which days were counted. Proposal: store the counted local dates (`focus.done_days date[]`, union on sync; `progress_days` derived). Your call, with Gunduz for the migration | Hirao, Gunduz |
| H1 | **`call_share`:** three answers (0, 0.5, 1) instead of two, and `null` (follow-up skipped) scored as 0.5. Alternatives: treat `null` as 0 (all in person) or leave the week unmeasured | Hirao |
| H2 | **Onboarding strength answer** (0 · 1 · 2+): does it count as one answered week for the 2-week rule, so the first review measures strength days? | Hirao |
| H3 | **Strength sources:** the 28-day automatic rule, and voice-logged strength sessions vs the weekly answer (answer wins; logged days count when skipped) | Hirao |
| H4 | **Manual weight:** `health_daily.weight_kg` has no source column, so a Health import for the same day could overwrite a typed weight. Add `weight_source`, or store manual weight in `periodic_answers` (`answer_type 'weight'`)? | Hirao, Gunduz |
| H5 | **`weekly_answers.completed_at`** (new nullable column) so the review's done state syncs between phones | Hirao, Gunduz |
| H6 | **Row creation:** a row is created at the first answer, or with all answers null when a review is saved empty. Any sync or pgTAP concern with all-null rows? | Hirao |
| H7 | **Sync mode `edit`** for `weekly_answers`: is it last write wins per row or per column? Design expects per question (as for check-ins) | Hirao |
| H8 | **Focus weeks of 4-10 days** after a review-day change: `buddy_shared_status` matches `week_start > day − 7`, so a buddy would lose the focus for the last days of a 10-day week | Hirao, Gunduz |
| F1 | **WHO-5:** official answer order in each language (EN starts "All of the time"; the wireframes showed the reverse), a validated Azerbaijani version (if none, WHO-5 stays off for AZ), and the "Need help?" link on WHO-5 screens | Dr. Fatima |
| F2 | **Insight wording:** "You slept 40 minutes longer on alcohol-free nights." and the rules in 4.2 (no causal words, positive direction only, never mood, weight, health numbers or tobacco) | Dr. Fatima |
| F3 | **Quit offer:** "You're smoking less than last time. Would a quit plan help?", shown at most once every 4 weeks, also when the answer is 0 | Dr. Fatima |
| F4 | **"How many people could you call in a crisis?"** "Crisis" next to mood questions may read as an emergency, especially in AZ and JA. Suggest "if you needed help" (it also changes onboarding screen 7) | Dr. Fatima, Seima |
| F5 | **Purpose answers:** "Strongly" doesn't fit a statement about yourself; suggest "Very much" | Dr. Fatima, Kataoka |
| F6 | **Strength helper:** "weights, resistance bands, or exercises like push-ups and squats". Add heavy gardening or carrying (common for older adults)? | Dr. Fatima |
| F7 | **Cigarettes question for other tobacco:** hookah and heated tobacco users aren't asked anything weekly. Fine for v1? | Dr. Fatima |
| F8 | **"3 alcohol-free days this week"** in "What went well": acceptable in-app praise (never in notifications)? | Dr. Fatima |

## Team decisions

> **Kataoka, 29 Nov 2026**
> 1. **Sitting and TV are asked of everyone.** No device measures sitting or TV time reliably on both platforms, so both are self-reported in the weekly review, with or without a watch. Watch stand hours are not used. Details in [scoring spec 6.1](../scoring/scoring-spec.md#61-activity-15). This adds about 10 seconds for watch users; the normal week stays under 1 minute.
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
