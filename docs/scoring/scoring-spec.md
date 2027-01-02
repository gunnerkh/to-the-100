# To-the-100: scoring spec (Version 1)

| | |
|---|---|
| Status | Approved by the founder (decision 73, 6 Dec 2026). Every value marked **(provisional)** stays provisional until the clinical advisors sign it (section 13) |
| Spec version | 0.1 (scoring config `v1`); 29 Nov 2026: founder decision 31 (alcohol limits in Japan) recorded in 6.8, 11 and 13; 2 Dec 2026: vape-only quit mode (decision 59, Dr. Fatima's ruling) in 6.3, 7, 9 and 12; config `v1` `releasedOn` 2 Dec 2026 with `releaseNotes` (11); 6 Dec 2026: "Leave blood sugar out of my score" replaces the diabetes rule (Dr. Fatima's F7 ruling 9, RF-13) in 6.5, 12 and 13; 14 Dec 2026: the daily snapshot's day is the check-in day (`checkInDayFor`, 04:00 boundary), written on each recalculation and final once the day ends, not "local midnight" (8; Hirao's RF-23 decision, Q2); 26 Dec 2026: drinks keep counting for 7 days after "No or rarely" (Dr. Fatima's [step 1 ruling 5.3](../compliance/step1-rulings-2026-12-26.md#53-alcohol-changing-the-answer)) in 5, 6.8, 8 and 12; config `v1` `releasedOn` 26 Dec 2026; 27 Dec 2026: a health reading counts only with "Yes" (RF-193) in 6.5, 11, 12 and 13; config `v1` `releasedOn` 27 Dec 2026 |
| Last updated | 2 January 2027 (6.1, 6.4, 8.1, 12 and 13: workouts in the score are built and switched off; recorded strength counts from the week of the first weekly review day, its days before setup too; 5: a week without the answer takes no place among the last 4; what a past day keeps when workouts are missing; a recording without known pauses takes only its own minutes from others. Provisional, team builds only until a physician signs; the points don't change; Sulaman). Also 2 January 2027 (6.8: a number of drinks from a log can be corrected the next morning, and the same number tapped is the person's own answer; the points don't change; RF-212, Hirao). Before: 1 January 2027 (5, 6.1, 6.4, 11, 12 and 13: active minutes and strength days from recorded workouts; active minutes can only raise the Activity result, and no week is 0 strength days without an answer; built, not used in the score yet; written 27 December 2026; provisional, team builds only until a physician signs; the points don't change; Hirao). Before: 31 December 2026 (6.5, 8.1, 12 and 13: a blood pressure from the health app without an answer is skipped, so the last answer keeps deciding; provisional, not switched on; no points or limits changed; Gunduz). Also 31 December 2026 (8, 8.1 and 10: all steps of RF-223 are built, their marks are gone; corrected readings and the limits made more exact; cleared sleep times count as a deletion. No points or limits changed; Hirao). Before: 28 December 2026 (6.5, 8, new 8.1, and 10: which past scores change and which stay; past days without a score stay empty. Partly not built yet, marked in 8.1. No points or limits changed; RF-223; Hirao). Before: 27 December 2026 (6.5, 11, 12 and 13: a health reading with "No" or "Not sure" is left out of the score, RF-193; provisional, team builds only until a physician signs; the maxima don't change; Hirao). Before: 26 December 2026 (5, 11 and 12: weight and close people from setup count from the day setup finished, for as long as the same review answers; no points or limits changed; Gunduz). Also 26 December 2026 (6.8 and 12: a drink confirmed in Snap or say counts after "No or rarely" too, RF-211; no points or limits changed; Hirao). Before: 26 December 2026 (5, 6.8, 8 and 12: Alcohol after "No or rarely"; a rule change, no points or limits changed; Hirao). Before: 21 December 2026 (8: the wait for empty Health ends after 3 loads over 2 days; no score values changed; RF-113 12; Gunduz). Before: 19 December 2026 (8 and 10: how the daily snapshot is written since the RF-23 writer, #420: today after each recalculation, up to 7 missed days, rewrites, and the days never written; no score values changed; RF-113; Kataoka). Before: 18 December 2026 (9: focus candidates leave out a pillar with no fitting idea, the no-ideas rule from weekly review 8.2; no score values changed; RF-112, #405 follow-up; Kataoka). Also 18 December 2026 (13, item 12 answered: oral nicotine is Coming soon, decision 76; RF-83; Kataoka). Before: 14 December 2026 (8: daily snapshot uses the check-in day; RF-23 Q2. 13, item 12: oral nicotine has no answer or score, RF-83; Dr. Fatima). Before: 12 December 2026 (13, item 8: the advisor brief now matches the rule and asks about the "can raise the result" risk; RF-92, #289) |
| Related | [PRD](../product/prd.md), [decisions log](../product/decisions-log.md), [research report](../research/research-report.md) |

This spec defines exactly how the To-the-100 score is calculated, so that it can be built, tested and published without guesswork. Every number marked **(provisional)** needs sign-off from the clinical advisors before launch. All numbers live in one versioned config file (section 11), so changing them never requires code changes.

## 1. Principles

1. **One score out of 100**, built from 11 pillars with fixed weights.
2. **Missing data never lowers the score.** The score is calculated over the areas that are measured, and the app always shows how many are measured.
3. **Deterministic and explainable.** The same inputs always give the same score, and every point can be traced to an input and a rule.
4. **Wellness, not diagnosis.** No input is compared with a clinical cut-off computed by the app; health numbers use the user's own answer about their doctor's target range.
5. **Calculated on the phone.** The engine runs locally from on-device data; raw samples stay on the phone. What reaches the account is listed in the [PRD, "F6. Health data import (P0)"](../product/prd.md#f6-health-data-import-p0).
6. **Versioned.** Every stored score records the config version it was calculated with.

## 2. Terms

| Term | Meaning |
|---|---|
| Pillar | One of the 11 habit areas (Activity, Food, and so on) |
| Weight | The pillar's maximum points (all weights add up to 100) |
| Component | A part of a pillar with its own maximum points (for example, Activity has steps, active minutes and sitting) |
| Measured | Has enough valid, fresh data to score (rules in section 5) |
| Fraction | Points earned divided by points available, from 0 to 1 |
| Day | The user's local calendar day, using the phone's time zone at the time of the data |
| Rolling window | N days in total, today included: today so far plus the N − 1 days before, by local date. A 7-day window is today plus the 6 days before (team decision, Kataoka, 29 Nov 2026) |

## 3. Overall formula

For each pillar *p*:

- `available_p` = sum of the maximum points of the pillar's **measured** components
- `earned_p` = sum of points earned by those components
- `fraction_p` = `earned_p / available_p`
- The pillar is **measured** when its required component is measured (section 6).

Score over the measured pillars *M*:

```
score = round( 100 × Σ_{p in M} (fraction_p × weight_p)  /  Σ_{p in M} weight_p )
```

- Rounding: half up to a whole number. Component and pillar points are kept to 2 decimals internally.
- **Minimum to show a number:** at least 6 of the 11 pillars measured. Before that, Home shows "Building your score · X of 11 areas measured" and the areas to add.
- **Measured areas** shown to the user: "X of 11 areas measured".

**Example:** a user has 8 pillars measured with weights adding up to 73, earning 49.6 of those points. Score = round(100 × 49.6 / 73) = 68.

## 4. Pillars, components and weights

| Pillar (label) | Weight | Components (max points) | Required component |
|---|---|---|---|
| Activity | 15 | Steps 8 · Active minutes 5 · Sitting and TV 2 | Steps |
| Food | 15 | Good food groups 10 · Limit foods 5 | Both (from the same check-ins) |
| Smoke-free | 13 | Tobacco status 13 (minus up to 2 for smoking at home) | Tobacco status |
| Fitness and strength | 10 | Cardio fitness 5 · Strength days 3 · Functional test 2 (coming soon) | Cardio fitness or strength days |
| Health numbers | 10 | Blood pressure 4 · Blood sugar 3 · Cholesterol 3 | Any one of the three |
| Sleep | 8 | Duration 4 · Regularity 3 · Feeling rested 1 | Duration |
| Family and friends | 8 | Social days 4 · Close people 2 · Group belonging 2 | Social days or close people |
| Alcohol | 6 | Drinking pattern 6 | Drinking pattern |
| Body | 6 | BMI 3 · Waist-to-height 3 | Either |
| Mood | 6 | Mood trend 3 · Wellbeing (WHO-5) 2 · Practice 1 | Mood trend or WHO-5 |
| Purpose | 3 | Purpose questions 3 | Purpose questions |

Within a pillar, unmeasured components are left out of both earned and available points (the same rule as for the overall score).

## 5. Data freshness

| Input | Window used | Valid for |
|---|---|---|
| Steps | Rolling 7 days | Needs at least 4 days with data in the window |
| Active minutes | The last 7 full days; today counts from tomorrow | Needs those 7 days read. Counts only if it raises the Activity result (6.1) |
| Sitting and TV answers | Latest weekly answer | 21 days |
| Food check-ins | Rolling 7 days | Needs at least 3 logged days in the window; otherwise the last measured value carries for up to 14 days (below). A food day counts only when both food questions are answered; a single answer is saved but not scored, and an unanswered question is never read as "No". |
| Drinks | Rolling 7 days | Needs at least 4 days answered. After "No or rarely", always measured once no day in the window has a drink (6.8) |
| Sleep | Rolling 7 nights | Needs at least 4 nights |
| Mood taps | Rolling 30 days | Needs at least 8 taps |
| WHO-5 | Latest answer | 60 days |
| Strength days, social days | Last 4 weekly answers (strength days also from recorded workouts, but only for weeks the person could be asked about, 6.4), only from review weeks that ended less than 28 days ago. A week without that answer takes no place among the 4 | Needs at least 2 weeks answered |
| Tobacco status | Latest answer | "Never" and "I used to": 13 months (yearly re-check). "Yes": no limit. See "The age of the tobacco answer" below |
| Close people, group belonging | Latest answer | 6 months |
| Purpose | Latest answer | 4 months |
| Weight | Latest value | 90 days |
| Waist, height | Latest value | Waist 180 days; height does not expire |
| Health numbers | Latest value each | 12 months from the measurement date |
| VO2 max | Latest value | 180 days |

When a value expires, its component becomes unmeasured (it never turns into zero), and the related item appears in "Areas to add".

**Weight and close people from setup** (Dr. Fatima, 26 Dec 2026, [step 1 ruling 5.7](../compliance/step1-rulings-2026-12-26.md), item 3). They are dated answers like those from the weekly review: 90 days and 6 months from the check-in day setup finished. If that day isn't known, from the first check-in day, never from today; with neither, they don't count. A newer answer replaces them, and one from the same day too. Scores already saved for past days don't change. The low-weight protection (9; compliance 6.3) doesn't expire: it uses the last known weight, however old.

**Food in a break** (founder, 31 Dec 2026, [decision 102](../product/decisions-log.md); finding SCO-003). **Provisional until a physician signs** (13, item 14). Only Food: not Mood, Alcohol or Sleep.

- With fewer than 3 logged days in the last 7, Food keeps its last measured value: the average of the logged days in the latest 7-day window that had at least 3.
- It counts until 14 days after the **newest logged day in that window**, that day included. Newest day 1 December: Food counts on 15 December and is not measured on the 16th.
- One or two new logged days don't change or extend it. Once 3 logged days fall within 7, Food is measured from those.
- It is worked out from the saved days every time; no copy is kept. A deleted day never counts. If no 7-day window then has 3 logged days, Food is not measured.
- After the last day Food is not measured, never 0. Someone who logged food before is at "0 of 3 days" (Building), not "Not added yet".
- It needs 21 days of check-ins (14 + 7). The app reads 30.

**The age of the tobacco answer** (Dr. Fatima, 1 Jan 2027; RF-285). **For team builds until a physician signs** (13, item 5).

- "Never" and "I used to" count for 13 months from the day they were given. From the same day of the month, 13 months later, Smoke-free is not measured, never 0, until the person answers again. An answer of 2 November 2025 counts up to 1 December 2026.
- **"Yes" keeps counting.** Without it a score could go up only because the question wasn't answered. So the Smoke-free page always has a plain way to change the answer.
- **A running quit plan** is not touched. The limit can apply again once the plan has ended.
- **A range** ("1 to 5 years ago") moves to the next step at 1, 5 or 15 years only with a new answer. **An exact quit date** from a finished plan keeps its steps by itself, while the answer counts.
- The day of the answer is `answered_on`. If it isn't known, the day setup finished; without that too, the answer keeps counting.
- Each day is scored with the age the answer had on that day, so past days before the limit keep their Smoke-free score (8.1).

**Days are check-in days, except for steps and recorded workouts.** Steps and recorded workouts (6.1, 6.4) use the phone's calendar day, from midnight to midnight, because Apple Health and Health Connect add steps up that way; a workout belongs to the day it started. "Today" and "yesterday" for them are calendar days too. Every other day in this spec is a check-in day: it starts at 04:00 local time and runs to 03:59 the next morning, so an answer at 00:30 counts for the evening before. From 04:00 until 12:00 (the morning window) the check-in may still ask about yesterday. Both times are in the config (`checkIn.dayStartsAt`, `checkIn.morningUntil`), and `core-scoring` exports `checkInDayFor` and `isMorningWindow`. The app and the reminders read the day from these and keep no copy of their own (RF-26): the app imports `checkInDayFor`, `isMorningWindow` and `currentScoringConfig.checkIn`, and `platform-notifications` derives `defaultDayStartsAt` from `checkIn.dayStartsAt`.

## 6. Component rules

Linear interpolation is written as `lerp(x, a, b)`: 0 at or below *a*, 1 at or above *b*, straight line in between. "×N" means multiply by the component's maximum points.

Every input is clamped to its valid range before scoring, so no component can go below 0 or above its maximum: answer scales (mood taps and rested faces 1-5, purpose 1-4, WHO-5 raw 0-25), days per week 0-7, hours per day 0-24, VO2 max percentile 0-100. Counts and amounts that cannot be negative (drinks, years since quitting, sleep midpoint SD) are floored at 0. All numbers in this section live in the config (section 11).

### 6.1 Activity (15)

**Who is scored on steps** (Dr. Fatima and the founder, 31 Dec 2026, [decision 103](../product/decisions-log.md); PRD-002, RF-249). **Provisional until a physician signs** (13, item 2). It depends on the answer to "Do you use a wheelchair?", which has three values:

| Answer | Activity |
|---|---|
| No | Scored as below. After a change to "No" it is back at once, from the steps already saved |
| Yes | Not measured, never 0. We have no validated target for wheelchair pushes, so pushes are never read or scored |
| Not answered (skipped in setup, or deleted with the health information) | Not measured until it is answered. Never taken as "No" |

The minimum of 6 areas stays: 10 others can count. So a score can fall, rise or disappear when this answer changes. Past days keep what they have (8.1).

**Steps (8).** 7-day average of daily steps.
- Under 60 years: `lerp(steps, 4000, 10000) × 8`
- 60 and over: `lerp(steps, 4000, 8000) × 8`
- Source: the platform's aggregated daily step total (HealthKit statistics query or Health Connect aggregate), which removes double counting between phone and watch.

**Active minutes (5).** Minutes of recorded workouts over the last 7 full days; running and interval training count double. They count only if they raise the Activity result. **(provisional; [Dr. Fatima's ruling, 27 Dec 2026](../compliance/rulings-2026-12-27-active-minutes.md), team builds only until a physician signs. Built, but switched off for everybody: the app reads no workouts yet)**
- `lerp(minutes, 0, 150) × 5`
- Source: the workouts in Apple Health and Health Connect, on both phones. Not Apple's exercise minutes. Activities logged by chip or voice get their own rule when they are built.

| Counts | Kinds |
|---|---|
| Double | running, interval training |
| Once | walking, hiking, cycling, swimming, rowing, elliptical, stairs, dance, sport, wheelchair |
| Not here | strength (6.4), gentle (yoga, Pilates, stretching), other |

- **They can only add.** Active minutes count only if the Activity result is higher with them than without them: `points / 5` must be higher than the points of the other measured parts of the same day (steps, sitting, TV) divided by their maximum. The points are compared as they are added up (2 decimals, section 3), before the result is rounded. If the result would be the same or lower, the part is left out, as if not measured. Reason: we see only recorded workouts, so few minutes don't show that someone wasn't active. Accepted: someone who records everything and stops exercising doesn't see it here.
- Steps stay required. Without them Activity isn't measured, however many active minutes there are. So it isn't measured after "Yes" or without an answer to the wheelchair question either, also with recorded wheelchair workouts (item 2 in section 13).
- **Can't be read is never 0.** Without access, or before 7 full days can be read (also after "Delete my health information"), the part isn't measured.
- When the part is left out, the app may show the minutes, without points: never as 0 points, as missing or as something to add.
- The rule is only for active minutes. It isn't a model for other parts.
- **Today waits until it is over,** as for steps. Someone with one workout a week keeps it until the next one. Until it counts, today's workout takes no shared time from yesterday's.
- **Nothing counts twice.** Recordings of the same workout are one workout. Time that two workouts share counts once: for strength first, then for the kind that counts more. The strength part of another workout counts in 6.4 only. Time in a pause isn't shared. **If the phone doesn't know a recording's pauses,** we only know that its minutes lie somewhere between its start and end. So it takes at most its own minutes from the others: in total, not from each, and first from the kind that counts more. This holds for any two kinds (Dr. Fatima, 2 January 2027).
- **A recording of more than 8 hours is left out completely,** before recordings are joined, here and for strength days. Exactly 8 hours counts in full. Pauses are not part of the length. The length is in rounded whole minutes, as everywhere for workouts, so 8 hours and 20 seconds still counts.
- No minimum length.

**Sitting and TV (2).** From the weekly review answers (two half-hour steppers), asked of everyone whose Activity can be measured ("No" to the wheelchair question; since 31 Dec 2026). No device data is used.
- 1 point if sitting outside work is under 6 hours a day, 0.5 if 6-8 hours, 0 above 8.
- 1 point if TV or streaming is under 3 hours a day, 0.5 if 3-4 hours, 0 above 4.
- Sitting and TV are scored as two 1-point halves; each half is unmeasured if its answer is missing.

> **Team decision (Kataoka, 29 Nov 2026): sitting and TV time are self-reported by everyone.** *(Since 31 Dec 2026 they are asked only after "No" to the wheelchair question: they count only inside Activity.)*
> - Rule for all automatic inputs in v1: we use device data only where a phone or watch measures it reliably and Apple Health or Health Connect shares it on both platforms (steps, workouts, sleep, weight, blood pressure, mindful minutes; VO2 max and State of Mind where present). Anything else is self-reported.
> - Sitting fails that rule. Phones can't measure it. Apple Watch stand hours only count hours with at least 1 minute of standing, which is not hours of sitting, and Health Connect has no matching data. TV time can't be measured by any device.
> - So the sitting and TV questions go to every user in the weekly review, not only "phone-only" users. This replaces "watch stand/inactivity data or the weekly sliders" (the app uses steppers, not sliders; see design foundations 3).
> - The score engine needs no change: it already takes `sittingHoursPerDay` and `tvHoursPerDay`. The input builder must fill them from `weekly_answers` only.

### 6.2 Food (15)

Food groups are designed to work across Azerbaijani, Japanese and international diets **(provisional; to test with local examples)**:

- **Good groups (7):** vegetables (including seaweed); fruit; whole grains (including brown rice, buckwheat, whole-grain bread); beans, lentils and soy foods (including tofu, natto, edamame); nuts and seeds; fish and seafood; healthy oils (olive, rapeseed, sesame).
- **Limit groups (5):** processed meat; sugary drinks; fried or fast food; sweets and pastries; very salty foods (instant noodles, salty pickles, large amounts of soy sauce or salted fish).

Each logged day records which groups were eaten (from taps, photo or voice): yes or no per group, never an amount. Portion sizes are not recorded in v1 (team decision, Kataoka, 29 Nov 2026; "Coming soon" in the [PRD](../product/prd.md#8-coming-soon-not-in-version-1)).

- **Good groups (10):** average number of good groups per logged day over 7 days. `lerp(avg_good, 1, 4) × 10`
- **Limit foods (5):** average number of limit groups per logged day. `(1 − lerp(avg_limit, 0, 2)) × 5`

White rice counts as neither good nor limit. Fermented foods have no separate credit.

### 6.3 Smoke-free (13)

| Status | Points |
|---|---|
| Never used tobacco or nicotine | 13 |
| Quit 15 or more years ago | 13 |
| Quit 5-15 years ago | 11 |
| Quit 1-5 years ago | 9 |
| Quit less than 1 year ago | 6 |
| Currently vapes only (e-cigarettes), no tobacco | 3 **(provisional; follows Life's Essential 8, which gives vaping 25 of 100)** |
| Currently smokes any tobacco (cigarettes, hookah, heated tobacco, cigars, pipe) | 0 |

- **Smoking inside the home** by anyone: minus 2, never below 0.
- *Not answered (null): no deduction, stays null in storage, no home line and no home focus idea (Dr. Fatima, 4 Dec 2026, [ruling](../compliance/smoking-at-home-null-ruling-2026-12-04.md)).*
- **Quit mode (decision 54).** The quit date is day 1. Up to and including the quit date, Smoke-free counts 0 (level `quitPlan`), as for current smokers. From the next check-in day (which starts at 04:00 local time, as everywhere in this spec), the user counts as "quit less than 1 year", unless they have reported smoking on 3 or more of the last 7 days, in which case they count as current. Single slips do not change status. Choosing "Today" sets the quit date to the current check-in day. Years since quitting are counted from the quit date, so the 1, 5 and 15-year steps come on those anniversaries without new input.
- *Approved by Dr. Fatima, 1 Dec 2026 (wording above, verbatim).* Her recommendation, adopted in the engine: smoking reported on the quit date itself doesn't count toward the 3-of-7 rule, because that day already scores 0. Built as `tobaccoInputForQuitPlan` in `core-scoring`; the app wires it next (architecture 6.1). This changes how scores are calculated, so the next config version lists it in its release notes.
- **Quit mode for vape-only users (decision 59).** Users whose only product is a vape follow the same quit-date and check-in-day rules, with three differences. Up to and including the quit date, Smoke-free keeps the vape-only points (3; level `quitPlan`): starting a quit plan never lowers the score. From the next check-in day they count as "quit less than 1 year", and the 1, 5 and 15-year steps come on the anniversaries of the quit date, as for smokers. A slip is any day they report using any tobacco or nicotine product, vape or tobacco; if they report this on 3 or more of the last 7 days (not counting the quit date), they count as vape-only again, not as a current smoker. Anyone who also uses a tobacco product (cigarettes, heated tobacco, hookah, cigars or pipe) follows the smoker rules above.
- *Approved by Dr. Fatima, 2 Dec 2026 ([vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md)).* The vape-only value is provisional (open item 5); if the advisors change it, the values before the quit date and after 3-of-7 slips follow. This changes how scores are calculated, so the next config version lists it in its release notes.
- Cutting down does not change the score.

### 6.4 Fitness and strength (10)

**Cardio fitness (5).**
- With a measured VO2 max (watch or ring): percentile for age and sex from a published reference table **(table to be chosen by advisors)**. `lerp(percentile, 10, 75) × 5`
- With only a non-exercise estimate: the component counts as 2 points instead of 5, `lerp(percentile, 10, 75) × 2`, labelled "estimate" (so an estimate can never lower the pillar more than a measured value would). In Version 1, no estimate is calculated (fitness tests are coming soon), so users without a VO2 max are scored on strength days only.

**Strength days (3).** Average strength-training days per week over the last 4 weeks, from the weekly review or recorded workouts.
- 2 or more days: 3 · 1 day: 1.5 · 0 days: 0 (linear in between)
- Needs at least 2 weeks answered (section 5); with fewer, strength days are unmeasured. The input builder passes the count as `fitness.weeksAnswered`.
- The person's own answer for a week always wins, also 0. Without one, the days with **at least 10 minutes of recorded strength**, added together, count **(provisional; a physician confirms the 10 minutes)**. Minutes that two strength workouts share count once. The day's total is in whole minutes, as the reader gives them.
- **Everyone is asked every week. A week without an answer and without such a day isn't answered, never 0** (architecture 5.3.4, H3): a watch doesn't see everything. The same when the week's workouts couldn't all be read. **(provisional; the physician confirms it)**
- **Recorded strength counts from the first week the person could be asked about (provisional; the physician confirms it, section 13, item 15).** That is the week that ends on the first weekly review day, from day 3 after setup. It counts as a whole, so its days before setup count too. Strength recorded in an earlier week doesn't count.
  - If the first "yes" to the health agreement came after setup, count from that day instead. A later "no", or a new "yes" to a changed text, doesn't start it again.
  - **Health information turned off for a time:** a week whose review day fell between a "no" and the next "yes" stays out, because the weekly review was paused. On the review day itself, the answer in force at the end of that check-in day (04:00) counts: after a "no" the week stays out, after a "yes" it counts. The week of the new "yes" counts as a whole, and so does the person's own answer for every week. Steps, sleep and active minutes don't change.
  - **Known limit, accepted for Version 1 (Dr. Fatima, 2 January 2027):** an answer from another phone can arrive later and change which weeks may count. Today's score is right at once, but finished days keep their score.
  - **Known limit, accepted for Version 1 (Dr. Fatima, 2 January 2027; physician and counsel confirm it): a pause without a "no".** When the agreement must be asked again, after a change of country or of its text, the phone keeps no start of that pause. So weeks reviewed in it can count from recordings, although nobody was asked, and the result can be too high. It ends by itself, because only the last 4 weeks count, and the person's own answer still wins. A "no" given in the pause counts from that day on. Look at this again before a new major text goes to people outside the team, because it pauses everyone at once.
  - Setup day not known: the first check-in day (section 5). Another phone, or a restored account, uses its own setup day. That can only make the start later.
  - It holds for every earlier week, also one with a row: a recording never adds to the answer from setup, or fills in its "Not sure".
  - Someone who connects a watch later gets the recorded weeks since the first review day at once. Active minutes (6.1) have no such start.
- **The days are calendar days,** also in the week of a review day (section 5). Each day is "yes", "no" or not known. One day that isn't known makes the week not known. On an iPhone nothing is known when no workout at all comes back.
- **Open: recorded weeks aren't saved yet.** Health Connect gives about 30 days, so 29 full days. The fourth week back starts 27 days ago on the review day and 30 days ago three days later, so from then on it can't be read completely and drops out. The next pull request saves each finished day on the phone. **Recorded workouts aren't switched on before it is merged.** It must also load the saved days before any past day is scored, and give weight, waist, purpose and close people a kind of change of their own. Only a weekly answer may open the Fitness and strength of a finished day (8.1). Today a purpose answer does too: together with a failed reading, a past day then loses the area and doesn't get it back. And three more before it is switched on:
  - `scoreDaysAfterErase` (`healthErase.ts`) is 33, not 29: a past score can use recorded strength from that far back, so a score that isn't sent yet must go for that long after a health erase.
  - The save of the strength days puts the days that changed on the score-change list (`scoreChanges.ts`) in its own transaction, so a stop in between can't lose them.
  - The pull request that uses the saved days leaves out the weeks that may not count before it scores them, with a test that has saved rows in such a week. Saved days stay until day 49, also for those weeks.

**Functional test (2).** Coming soon. Unmeasured in Version 1.

### 6.5 Health numbers (10)

For each of blood pressure (4), blood sugar (3, HbA1c or fasting glucose) and cholesterol (3, non-HDL or LDL):

- The component is measured only when the reading that counts (below) is from the last 12 months **and** the user answered "Yes" to "Is this in the target range your doctor gave you?". It then gives **full points**.
- **"No" or "Not sure": the reading is left out of the score** (RF-193; Dr. Fatima, 26 Dec 2026, founder yes 27 Dec 2026). The component is unmeasured, never 0, so the reading neither adds nor costs points. It stays saved, "Ask your doctor what your target is." and every safety line stay, and the app says the reading isn't counted, never that it is fine. **(provisional: open item 13)** Preview and production builds refuse until the physician signs (architecture 13.1).
- **One exception:** the latest reading with an answer decides. If an earlier "Yes" gave points, a newer "No" or "Not sure" takes them away. The older "Yes" never counts again in its place.
- **No answer is never treated as good.** A reading without an answer never counts. Only a blood pressure from the health app can be without one ("Which reading counts" below).
- **One "Yes" gives the whole area its full points.** Example: cholesterol "Yes", blood pressure "No" and blood sugar "No" give Health numbers 3 of 3 points, because only cholesterol is measured. The area page shows 3 of 3, and in the score the area counts with its full weight of 10, as if all three were "Yes". So a newer "No" can lower the score only when no other "Yes" is left; with another "Yes", the area keeps its full weight.
- So Health numbers has all of its points or isn't measured. When every counted reading is "No" or "Not sure", it isn't one of the measured areas (at least 6 are needed for a number), and it isn't a focus candidate (section 9).
- The app never reads the number to decide the range and never shows "high", "low" or "abnormal".
- People taking medication are scored the same way; their answer refers to the target their doctor set.
- **"Leave blood sugar out of my score" (HN8).** Everyone is offered this choice, "with no reason asked". "Anyone may use it, for any reason." When it is on, the blood sugar component is "**unmeasured**, not zero" (principle 2): it is not counted, and Health numbers is worked out from the other readings. Leaving out a reading with "Yes" can lower the score; leaving out one with "No" or "Not sure" changes nothing, because it isn't counted (RF-193, 27 Dec 2026; before that rule it could move the score either way). Principle 2 covers numbers not added yet; leaving blood sugar out is the user's own choice to remove a saved reading, so the score is not protected from going down. "Turning it back on is one tap; saved readings stay." **(provisional: open item 8)**
  - The app never asks "Do you have diabetes?" and never suggests the choice from a reading. F7 must not add a diabetes question.
  - Only the flag and its date are stored, never a reason or a diagnosis. The flag is health data, covered by export and by "Delete my health information".
  - The input builder passes it as `healthNumbers.bloodSugarLeftOut`. Test case 19.
  - Source: Dr. Fatima's [health numbers ruling](../compliance/health-numbers-ruling-2026-12-05.md) sections 5 and 9 (HN8). It is the rule for internal builds now and becomes final when the advisors sign off open item 8.

**Which reading counts.** From Dr. Fatima's [RF-27 ruling](../compliance/review-sprint-rulings-2026-12-06.md#3-rf-27-which-health-reading-the-score-uses) (6 Dec 2026). Only dates and the person's own target answer decide which reading counts; the value is never read (principle 4). **(provisional: open item 11)**
- **"One component, one reading."** HbA1c and fasting glucose share blood sugar; LDL and non-HDL share cholesterol. Each component uses the single latest reading with an answer "across both markers". "Neither marker outranks the other."
- **A blood pressure from the health app without an answer is skipped** (Dr. Fatima, 27 Dec 2026, [rulings, section 6](../compliance/rulings-2026-12-27.md#6-blood-pressure-from-the-health-app-without-an-answer-2b)). The latest reading the person answered for, imported or typed, keeps deciding, a "No" or "Not sure" too, until they answer for a newer one or it is 12 months old. A reading without an answer never makes those 12 months longer. Otherwise measuring more often would cost points. Known weakness: someone can leave a newer reading unanswered and keep the points. **(provisional: open item 13)** Built in `core-scoring`; the app doesn't read blood pressure yet. Test cases 33-37.
- **Latest** is the latest `measured_on` (the date on the report or the date entered). On a tie, the latest time wins: `measured_at`, the time the health app gives, for a reading from there, and `saved_at` for every other (several readings on one day, or HbA1c and fasting glucose from one report). If the times tie too (for example, two markers from one report saved together), a fixed order by record ID decides.
- **"No averaging and no 'best of'."** Same-day blood pressure readings are not averaged. Only the target answer saved with the chosen reading is used, even if an older reading had "Yes". A newer reading without an answer is never the chosen one.
- **Window:** a reading counts from its `measured_on` until 365 days later, judged against the check-in day (section 5). After that the component is unmeasured; older readings are older still, so none of them counts.
- **Never counted:** deleted readings, a reading with an impossible date (such as 30 February), and a reading dated after the check-in day (possible only at a time-zone edge; it counts from its own day), except the one in the next point. With "Leave blood sugar out of my score" on, blood sugar is unmeasured whatever readings exist.
- Typed, lab-photo and answered Health readings, and confirm-band readings saved with "Yes, save it", all count the same way.
- **Saved between midnight and 04:00** with the new calendar date: for the score only, the reading belongs to the check-in day it was saved in (Dr. Fatima, 27 Dec 2026, [step 1 rulings 5.7](../compliance/step1-rulings-2026-12-26.md#57-hiraos-check-four-answers-26-dec)). The date the person sees stays the calendar date, and the 365 days are counted from it. If two readings then fall on the same day, the one saved later counts, whatever its answer. The phone stores the check-in day in which a reading got its date, so a flight, a later upload or another edit doesn't move it (RF-238, 28 Dec 2026); a reading without that day goes by its times. A reading from the health app goes only by the time it was measured, never by when it was imported or answered. `readingDayFor` in `core-scoring`.
- **A past day** counts a reading only if it was measured **and saved** by the end of that check-in day (feature plan 2h, 27 Dec 2026). A reading saved today with last week's date changes no earlier score, and a newer "No" takes points away from the day it is saved, not before. A reading that arrives late from another phone counts from the day it was saved there. For a reading from the health app, "saved" is the first answer, on whichever phone it was given: it counts from that day, and later edits don't move it. Turning "Leave blood sugar out of my score" on or off counts from the day it is changed (8.1, RF-219). What a deleted or corrected reading does to past days is in 8.1.
- `core-scoring` builds the input with `latestHealthNumbers(readings, today, { bloodSugarLeftOut, savedBy })`, where `today` is `checkInDayFor(now)` and `savedBy` is the end of a past day. The app uses it for every score since 2h. Test cases 20-22.

### 6.6 Sleep (8)

**Duration (4).** Average hours of sleep over the last 7 nights (from wearable, phone sleep schedule or morning confirm).

| Average | Points |
|---|---|
| Under 5 h | 0 |
| 5-6 h | 1 |
| 6-7 h | 2.5 |
| 7-8 h | 4 |
| 8-9 h | 3 |
| Over 9 h | 2 |

Shift workers: the same table, using their main sleep period, wherever it falls in the day.

**Regularity (3).** Standard deviation of the sleep midpoint over the last 7 nights (at least 4 nights).
- 30 minutes or less: 3 · 60 minutes: 2 · 90 minutes: 1 · over 90 minutes: 0 (linear in between)
- Phone-only users whose sleep comes from an alarm schedule: regularity is scored only when nights were confirmed in the morning tap **(provisional; phone schedules reflect the alarm, not real sleep)**.

**Feeling rested (1).** Average of the optional morning faces (1-5): `(avg − 1) / 4 × 1`. Unmeasured if fewer than 3 answers in 7 days.

### 6.7 Family and friends (8)

**Social days (4).** From the weekly review question "On how many days this week did you have a real conversation with someone you care about?" Calls count as half a day. Average of the last 4 answered weeks (section 5):
- 5 or more days: 4 · 3-4 days: 3 · 1-2 days: 1.5 · 0 days: 0
- Buddy activity in the app does not add points on its own.

**Close people (2).** Onboarding question "How many people could you count on if you had a problem?" (Dr. Fatima F4; re-asked every 6 months): 0 → 0 · 1-2 → 1 · 3-5 → 1.5 · 6 or more → 2.

**Group belonging (2).** "Are you part of a club, team, volunteer group, class or community that meets regularly?" Yes → 2, No → 0.

Version 1 uses these app-written questions, not the UCLA-3 or LSNS-6 scales, until commercial licences are confirmed.

### 6.8 Alcohol (6)

A standard drink is **10 g of pure alcohol**; the drink pictures in each language show local examples of one standard drink. Weekly totals use the last 7 days.

Thresholds come from the country config (section 11). **Founder decision 31 (29 Nov 2026): these stricter defaults apply in every market, Japan included.** We do not use MHLW's 2024 figures (40 g a day for men, 20 g for women), which would double the men's weekly limit. Japan uses Japanese drink pictures (beer cans, sake, chuhai, shochu) with grams shown. The values are still **(provisional)** for clinical-advisor review (section 13); a change after review goes back to the founder.

| | Men | Women and "prefer not to say" |
|---|---|---|
| Low-risk weekly limit | 14 drinks (140 g) | 7 drinks (70 g) |
| Heavy-drinking day | 6 or more drinks (60 g) | 4 or more drinks (40 g) |

| Pattern over 7 days | Points |
|---|---|
| No alcohol (including "No or rarely" with no drinks in the 7 days, below) | 6 |
| No heavy day and on average 1 drink a day or less (7 or fewer a week) | 4 |
| No heavy day and within the weekly limit | 2 |
| Above the weekly limit, or any heavy day | 0 |

For women the second and third rows collapse into one (7 drinks), so the "within the limit" row gives 4 points.

**"No or rarely"** (Dr. Fatima, 26 Dec 2026, [step 1 ruling 5.3](../compliance/step1-rulings-2026-12-26.md#53-alcohol-changing-the-answer)). The answer alone never outweighs drinks answered in the check-in, before or after it. **Only check-in answers count**, and a drink confirmed in Snap or say fills that day's answer in, after "Yes" and after "No or rarely" (below):

- While any of the last 7 days (today and the 6 before it) has a drinks answer above 0, the points come from the answered days, as for anyone who drinks. With fewer than 4 answered days Alcohol is **not measured**, never 0.
- Full points come once 7 days have passed since the last check-in day with drinks: last drinks on 1 December, full points from 04:00 on 8 December. No answered days are needed.
- With no check-in drinks in those 7 days, full points at once, as before.

**Drinks confirmed in Snap or say** (RF-211, Dr. Fatima, 26 Dec 2026, step 1 ruling 5.10; **(physician)** confirms before anyone outside the team):

- After "No or rarely", a confirmed log with alcohol above 0 g fills that day's drinks answer with the nearest number for the whole day, as after "Yes". A log of 0 g fills in nothing. The rule above then works unchanged: one logged drink can leave Alcohol **not measured** for up to 7 days, never 0.
- The person's own answer always wins, 0 too, and **also when it is the same number** (RF-212). After a correction to 0 the day no longer counts as a day with drinks.
  - The phone keeps a mark on a number that a log filled in (`checkins.drinks_from_log`). A later log that day changes the number only while the mark is there, or while there is no number. The mark goes to the person's other phones with its number. A log there adds only its own drinks (RF-312). If both phones log before they sync, the higher number stays, not the sum.
  - The mark goes with any tap on an answer for that day, with "Clear", and when another phone's number replaces it. A tap on the same number changes nothing else: no score is worked out again.
  - While the mark is there, "Alcohol yesterday" shows in the morning with the number chosen ([daily check-in 4.3](../design/daily-check-in.md#43-which-day-each-card-records)). Leaving it as it is changes nothing.
  - Numbers from before this update count as the person's own. The mark stays on the phone that logged the drink until RF-267 part 3, so another phone treats the number as the person's own.
- After "No or rarely" the drinks card shows only for a day with a logged drink, or, while the logs aren't read or can't be read, for a day that has a drinks answer. The other days stay unanswered.
- The setup answer doesn't change. Without a valid health agreement, or with the alcohol question skipped, nothing is filled in. Drinks logged before this rule aren't filled in by themselves: a new drink on the same day brings them in, because it fills in the day's total, and so does the next rule.
- **Drinks logged before the alcohol question was answered** (RF-214, ruling 5.10). When the person gives or changes the alcohol answer, "Yes" or "No or rarely", today and the 6 days before it are filled in from the logs: only days with logged alcohol above 0 g and no drinks answer. Each gets the day's total, rounded as for a log, with the same mark. The other days stay unanswered.
  - The answer and these days are stored together or not at all, and the score is worked out only after both. So full points never show first. Scores already saved for past days don't change.
  - Nothing is filled in when the answer arrives from another phone, or for drinks that were logged on another phone.
- A log never replaces the person's own number, also when a download stored that number after the log was made.
- Under 5 g rounds to 0 drinks, so the day counts as a day without drinks, as after "Yes". The safety note still counts it.

### 6.9 Body (6)

**BMI (3)** from height and the latest weight **(provisional; bands to be confirmed by advisors)**:

| BMI | Under 65 years | 65 and over |
|---|---|---|
| Under 18.5 | 1 | 0.5 |
| 18.5-22 | 3 | 2 |
| 22-25 | 3 | 3 |
| 25-30 | 1.5 | 3 |
| 30-35 | 0.5 | 1.5 |
| 35 or more | 0 | 0.5 |

**Waist-to-height (3).** Waist divided by height: `(1 − lerp(ratio, 0.5, 0.6)) × 3`.

Users who chose "hide weight numbers" still get points; the app shows only the level.

### 6.10 Mood (6)

**Mood trend (3).** Average of daily mood taps (1-5) over 30 days, at least 8 taps: `(avg − 1) / 4 × 3`.

**Wellbeing (2).** WHO-5 raw score 0-25, multiplied by 4 to give 0-100: `(who5_percent / 100) × 2`. No thresholds, no alerts and no crisis trigger.

**Practice (1).** Days a week with the user's chosen practice (mindful minutes, yoga, nature time or a "done" tap), averaged over 4 weeks: 3 or more days → 1, 1-2 days → 0.5, 0 → 0.

Mood is never inferred from voice or tone.

### 6.11 Purpose (3)

Two app-written statements, each answered 1-4 (Not really, Somewhat, Mostly, Strongly): "I have a clear sense of purpose in my life" and "Most days I do things that feel meaningful to me." **(provisional wording)**

`(average − 1) / 3 × 3`

## 7. Levels

| Pillar fraction | Level shown |
|---|---|
| Under 0.45 | Getting started |
| 0.45 to under 0.80 | Good |
| 0.80 or more | Great |
| Not measured | — |

Exception: a current smoker, **or a vape-only user before their quit date,** sees "Quit plan" on Smoke-free instead of a level (level `quitPlan`, 6.3; [vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md)).

## 8. Updates, trends and history

- **Recalculation:** on app open and after each check-in or import. All calculations are local. There is no timed run at midnight or at the 04:00 day boundary; the app is usually closed then.
- **Daily snapshot:** one row per **check-in day** (04:00 to 03:59, `checkInDayFor`), the same day key as check-ins and focus days, so a late-evening check-in counts on that day. A row holds the score and every measured pillar's fraction. Days with no number ("Building your score") get no row, and neither do days on which the app wasn't opened. When a past day's row changes is in 8.1. The storage details are in the [snapshot plan](../architecture/rf-23-score-snapshots-plan.md), section 3 and Hirao's decisions in section 10; where the plan says that missed days are filled in, 8.1 replaces it.
  - **Today:** saved after each recalculation, from the same score Home shows. It is final once the check-in day ends; after that only the rules in 8.1 change it.
  - **Today without a number:** when today's score drops below 6 measured areas, today's row is removed, so Progress and the next app start don't show a number that no longer holds. One exception: a row another phone wrote last stays, unless a deletion covers the day (8.1, "Who may remove it"), so Progress can still show it. If the score gets a number again the same day, the row comes back. Nothing is removed while the weekly answers are still loading, or have to be read again after the one-time copy of the setup weight and close people. The row stays if the number is missing only because Health returned no steps or no sleep (8.1, "Health turned off").
- **Weekly score:** the daily snapshot at the end of the user's weekly review day. If that day has no row, because the app wasn't opened that day or the score had no number, there is no weekly comparison for that week. No other day is used instead.
- **Trend:** this week's score minus last week's, shown as "X higher than last week" or "X lower than last week · See why". Hidden until 7 days of data exist ("Building your baseline").
- **Why my score moved:** for each pillar measured both today and in the last weekly score, `100 × weight_p × (fraction_p today − fraction_p at the last weekly score) ÷ Σ weights of the pillars measured today` (one denominator for both weeks), with each fraction rounded to hundredths first ([why your score moved 3.2](../design/why-score-moved.md#32-which-lines-show)), rounded half away from zero per pillar. Show the two largest. Pillars added or paused are listed by name, with no number ("Now counted in your score: {area}." / "Not counted in your score right now: {area}. …"). Built as `scoreMoves` in core-scoring ([why your score moved 3.1-3.4](../design/why-score-moved.md#3-the-area-lines-part-4)).
- **Time zones:** each record keeps its local date; travelling never creates duplicate or missing days.

### 8.1 Past scores: what changes them and what doesn't

A past score shows what was known on that day. It changes only when something about that day arrives late, or when the person deletes something it was based on. The rules for readings follow Dr. Fatima's [ruling of 27 December 2026, section 9](../compliance/rulings-2026-12-27.md#9-past-scores-after-a-reading-is-deleted-or-corrected).

**What is built (31 December 2026).** These are the rules after the whole score history fix (RF-223), which must be merged before anyone outside the team gets the app. All of them are built.

**Which past days are scored again**

- **Only a day that has a row.** A past day without a row stays empty: the app wasn't opened, or the score had no number. It is never filled in later, also not when a late answer arrives for it.
- **Yesterday,** on each load, because Health data can arrive late.
- **A day whose answer is saved later,** also when the app was closed before the past days were scored (RF-243).
- **Days that count a changed weekly review or periodic answer** (a review filed late, or one from another phone): from the review day, or the periodic answer's day, to yesterday. This also holds when the app was closed before the past days were scored (RF-243).
- **Days after a late reading:** a reading that arrives from another phone counts from its own day or the day it was saved, whichever is later, to yesterday. This also holds when the app was closed before the past days were scored.
- **Days that counted something now deleted** (see "Deletions always win").
- **Never:** a day more than 7 days back; before the onboarding day; on or before the calendar date of the Health import floor (set by "Delete my health information"; an erase between 00:00 and 03:59 also skips the check-in day that starts that morning); a day whose row is from an older config version (section 10).
- **When:** after the weekly answers have loaded, after a signed-in phone has finished its first full sync pull (so it never replaces another phone's rows before it has them), and when the floor can be read. If one of these isn't ready, the app tries again later.

A past day is scored as at its end (03:59:59.999 the next morning).

**What a past day keeps**

When a past day is scored again, these areas stay as its row has them. All other areas are worked out again.

| Reason | Areas that stay |
|---|---|
| **An answer without a date was changed after that day** (RF-219) | The areas that answer decides: birth year Activity and Body; sex Alcohol; height Body; wheelchair use Activity; alcohol Alcohol; tobacco and the quit plan Smoke-free; "Leave blood sugar out of my score" Health numbers |
| **A weight from the health app was only replaced by a newer one** (RF-234) | Body |
| **Health returned nothing of that type** in the whole period the app reads | No steps at all: Activity. No nights at all, and no confirmed sleep times to measure how long the person slept: Sleep |
| **No reading was deleted** | Health numbers, if the new score would no longer have it |
| **It isn't known which workouts there were** (Dr. Fatima's ruling of 2 January 2027): an iPhone returned no workout at all in the whole period the app reads, Android has no permission for them, or the reading failed | Activity, only if the new result would be lower. Not when Android has the permission and finished reading: then "none" is a fact |
| **The day is over** (same ruling) | Fitness and strength. It is worked out again only when a weekly answer changes, once per change. Opening the app, or saving a day for the first time, is not a change |
| **The tobacco answer was given after that day** (RF-285). The same answer given again moves only its date | Smoke-free, measured or not |
| **The row has no Food, and Food would only count as a carried value** (section 5, SCO-003), on a day before yesterday | Food stays not measured. Yesterday follows the rule by its own date |

- **A changed answer without a date** counts from the check-in day it is given, also when it corrects a mistake (Dr. Fatima, RF-219). So a changed "No or rarely" or "Yes" for alcohol rewrites no past day. On a phone that scores for the first time (new, reinstalled, or just updated) the day comes from when the answer's row was last written, so for that one day an unrelated edit of the profile, or of a unit for the health numbers, can also keep these areas as they were. An alcohol answer, setup weight or close people with no row yet has no such day (accepted).
- **The wheelchair answer** (31 Dec 2026): a change takes Activity from no past day and gives it to none. Someone who had skipped the question keeps Activity on the days already scored, yesterday included. From today it isn't measured until they answer. Older app versions noted "No" and not answered as the same, so on the first start after this update a "No" gets the day its profile was last written, as on a new phone (above). That changes no saved score. The cost: every day before the last profile write, for any reason, keeps the Activity it has, up to 7 days back and also on later starts. Late steps, or a late sitting or TV answer, for those days don't count in Activity. A phone still on an older version keeps scoring a skipped answer as "No" until it is updated.
- **Late data still counts.** Steps that arrive late, or sleep times confirmed late, change Activity or Sleep as usual. Only "nothing at all" keeps the area.
- **The two rows about workouts** start when recorded workouts are switched on; until then past days are scored as before. Why Fitness and strength stays: each phone knows only its own recorded days, and two phones must not keep overwriting each other. When saved strength days come (6.4), a saved day that changes between yes and no will count as a change too.
- **Accepted for workouts:** someone with an iPhone who deletes the only workouts of the period keeps those points on past days, at most 7 days back. A late answer about sitting or TV can't lower such a day either. A strength workout that arrives after the day is over may count only from the next day's score. The app never says why a result stayed.

**Deletions always win**

- Someone who deletes something doesn't want it used. A deletion wins over every reason in the table above, also when both happen together. Two exceptions: workouts deleted in the health app on an iPhone, when none are left, because the app can't see that ("Accepted for workouts", above); and a past day whose reading was deleted when another reading was corrected as well ("Corrected readings", below).
- **A deleted weight or waist:** Body is worked out again without it, on each of the last 7 days that has a row and could count it. This includes a weight deleted in the health app, and one deleted on another phone.
- **Sleep times the person cleared in the check-in:** Sleep doesn't stay from the row when one of the 7 nights that day counts was cleared, also without any sleep from Health. It is worked out again from the nights that are left, on each of those days that has a row, also when they were cleared on another phone or the whole check-in was deleted. The same holds for keeping today's row.
- **A deleted reading:** Health numbers is worked out with the readings that are left, from the day the deleted reading was saved to yesterday. The area can go, or an older "Yes" can count in its place. This includes imported readings and readings deleted on another phone. A reading without an answer gave no points, so when it arrives, is replaced or is deleted, no past day follows it (its phone storage isn't built yet).
- **If the day then has fewer than 6 areas,** its row is removed.
- To do this after a restart, the phone keeps a short list of the days to score again: dates and the kind of change, no values. Answers that count on a past day are on the same list (RF-243). An entry goes once the day is scored, or at the latest at the first app start more than 7 days after it was added. It never leaves the phone ([compliance 3.4](../compliance/compliance.md#34-data-inventory-and-retention)).

**Corrected readings**

- A new date or another answer marks no past day. The correction counts from the day it is made, and it never takes Health numbers away from a past day, whichever day is scored again and for whatever reason.
- If another reading was deleted as well, the area still stays when a reading that was saved by the end of that day was changed later to "No" or "Not sure", or now counts from a later day.

**Removing a row**

- A row, today's included, is removed when its day is scored again and has fewer than 6 measured areas. A removed past day stays empty.
- **Who may remove it:** the phone that wrote the row last. Any other phone may do it only when a deletion covers that day. A phone that doesn't have all the data yet must not remove a good row.
- On a phone with an account, only after its first full sync pull. Without an account there is nothing to wait for. The removal syncs to the other phones.
- A row is never removed only because Health returned nothing, unless a deletion covers that day. "Only because" means: with the row's Activity and Sleep added where Health returned nothing of that type, the new score would have 6 areas again.

**Two phones**

- Deletions sync, so each phone scores its own past days again and both end with the same areas.
- Otherwise the last write wins, for example when both phones score yesterday again.
- A new phone's first full pull is no reason to score past days again. The rows it pulls are used as they are.

**Health turned off or disconnected**

Past days keep Activity and Sleep, as in the table. If Home has no number today only because of this, the number saved earlier today stays in Progress. Dr. Fatima accepted this on 28 December 2026 with three conditions, each with a test:

1. A deletion that covers that day always wins, also when both happen together.
2. With health consent off, Progress still hides the number.
3. The kept number is never shown as the current score on Home.

**Accepted limits**

- A reading corrected from "No" or "Not sure" to "Yes" can still add Health numbers to a past day that is scored again: yesterday at every start, an earlier day only for another reason, and never a day before the reading was saved. It looks the same as a reading that arrived late.
- If one reading was corrected and another deleted within the 7 days, Health numbers can stay on a past day although the deleted reading gave it. Only the points stay. From the day of the delete the reading never counts.
- If another phone wrote the row last and nothing was deleted, a number that no longer holds stays until that phone is opened.
- When something was deleted, any phone may remove the row, also one that has less data than the phone that wrote it (for example no Health, or no drinks logged there). A past day then stays empty. Today's row comes back when the other phone is opened again that day.
- If a phone removes its own row before it has downloaded a newer score from another phone for that day, the newer score goes too.
- If Health is off and a weight or reading is deleted on the same day, so that Home has no number, today's row is removed for good. Yesterday's row can stay in the same case, with Activity and Sleep from the row.
- If the app closes right after an answer for **today**, before today's score is saved, and isn't opened again until two or more days later, that day keeps the score it had before the answer.
- No weekly comparison for a week in which the review day has no row.
- A late food answer that gives a day before yesterday a carried value for the first time doesn't add Food to that day.
- If a phone on an app version from before "Food in a break" (5) scores yesterday last, Food goes from that row. From the next day the other phones keep it out.
- Scores older than 7 days stay, also after a deletion. "Delete my health information" removes them.
- **The phone's date goes back, or a day repeats after flying east over the date line (RF-281; Dr. Fatima, 1 January 2027).** A day that already has a score is then saved again as today. Answers changed and readings saved since then can count in it, and the row can go if the score has no number. Deleted information never counts in it. This is permanent for each day that repeats. On a review day, the weekly comparison uses that score.
  - On such a day a wheelchair answer can also take Activity from a day that had it. This is an accepted exception to the rule of 31 December.
  - A rule that keeps the finished score was designed and not built: it could keep points after a new "No" (against 6.5) and keep whole areas as they were on normal days.
  - If a past day can change this way without the date going back or a day repeating, it goes back to Dr. Fatima. Before buddies are built, look again at what a buddy sees when a past score changes.
- **The phone's date was too far ahead for a while:** the score saved then stays stored under that later day. When the app is opened on that day, it is saved again as usual. If it isn't opened that day, the row stays.
- **No safety rule reads a saved score, now or later.** That is a condition for these limits. The low-weight protection uses height, weight and age; Need help uses the country.

## 9. Weekly focus

- Candidates: measured pillars, excluding Smoke-free for current smokers **and for anyone with an active quit plan, smoker or vaper** (they get the quit plan instead), pillars the user dismissed in the last 4 weeks, and pillars with no fitting idea after the focus-idea filters (for example every one-off in the pillar done in the last 4 focus weeks); such a pillar is never the fallback (weekly review 8) and is left out of "Choose an area" until an idea comes back ([weekly review 8.2](../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112); Kataoka, 18 Dec 2026). A plan that has finished (stopped with "Yes, keep my quit date", or by itself at the first anniversary, decision 61) is not active. When a plan starts, an existing Smoke-free focus finishes its week; it is not kept or copied into the next week.
- Pick the pillar with the most points to gain: `weight_p × (1 − fraction_p)`. Compared in whole hundredths of a point, so rounding never decides. Ties go to the higher weight.
- Each pillar has a short list of starter actions (in the content file, not the config). The user can change the focus at any time.

## 10. Edge cases

| Case | Rule |
|---|---|
| Fewer than 6 pillars measured | No number; show "Building your score" |
| Health permission denied | Automatic inputs unmeasured; quick inputs still work. On iOS, denied and "no data" look the same, so show one neutral message: "No step data yet" |
| "Yes" to the wheelchair question, or not answered | Activity is not measured, whatever steps arrive (6.1) |
| No step data for 4 or more days in a row | Activity becomes unmeasured; show "No step data. Check your phone or watch settings" |
| Duplicate sources (phone and watch) | Use platform aggregate totals only |
| Data entered for a past date | Recalculate that day and rewrite its snapshot, within the last 7 days and the limits in 8.1. A day without a row stays empty. A row from an older config version is not rewritten (next row) |
| Config version change | Recalculate current score; keep old snapshots with their version; show "Scoring updated" in Progress |
| User changes birth year or sex | Recalculate from the next snapshot |
| Birth year skipped or unknown | Never guess an age. Age-banded rules use the general adult ranges (under 60 for the steps target, the "under 65" BMI bands in 6.9) until a birth year is added, then recalculate. Team decision, Kataoka, 29 Nov 2026 ([onboarding T5](../design/onboarding.md#team-decisions)) |
| Input outside its valid range (for example purpose answer 0, WHO-5 raw 40) | Clamped to the range before scoring (section 6); the component stays between 0 and its maximum |
| Pregnancy | Not supported in Version 1; Body and Activity rules may not fit. The app shows a note in Body settings **(to design)** |

## 11. Config

All weights, thresholds, tables and windows live in one versioned file read by both the scoring engine and the public methodology page. The app and the reminders read the version in use through `currentScoringConfig` (now `v1`), so a new version is switched on in one place.

```json
{
  "version": "v1",
  "releasedOn": "2027-01-01",
  "minPillarsForScore": 6,
  "checkIn": { "dayStartsAt": { "hour": 4, "minute": 0 }, "morningUntil": { "hour": 12, "minute": 0 } },
  "levels": { "good": 0.45, "great": 0.80 },
  "weights": {
    "activity": 15, "food": 15, "smokeFree": 13, "fitness": 10, "healthNumbers": 10, "sleep": 8,
    "familyFriends": 8, "alcohol": 6, "body": 6, "mood": 6, "purpose": 3
  },
  "components": {
    "activity": { "steps": 8, "activeMinutes": 5, "sitting": 1, "tv": 1 },
    "food": { "goodGroups": 10, "limitFoods": 5 },
    "smokeFree": { "tobaccoStatus": 13 },
    "fitness": { "cardio": 5, "strength": 3, "functional": 2 },
    "healthNumbers": { "bloodPressure": 4, "bloodSugar": 3, "cholesterol": 3 },
    "sleep": { "duration": 4, "regularity": 3, "rested": 1 },
    "familyFriends": { "socialDays": 4, "closePeople": 2, "groups": 2 },
    "alcohol": { "pattern": 6 },
    "body": { "bmi": 3, "waistToHeight": 3 },
    "mood": { "trend": 3, "who5": 2, "practice": 1 },
    "purpose": { "purpose": 3 }
  },
  "countries": {
    "default": { "standardDrinkGrams": 10, "weeklyLimitDrinks": { "male": 14, "female": 7 }, "heavyDayDrinks": { "male": 6, "female": 4 } },
    "JP": { "standardDrinkGrams": 10, "weeklyLimitDrinks": { "male": 14, "female": 7 }, "heavyDayDrinks": { "male": 6, "female": 4 } },
    "AZ": { "standardDrinkGrams": 10, "weeklyLimitDrinks": { "male": 14, "female": 7 }, "heavyDayDrinks": { "male": 6, "female": 4 } }
  }
}
```

Every pillar's component maxima add up to its weight, and the weights add up to 100; tests enforce both. Component IDs are typed per pillar, so a misspelt ID does not compile.

The full config also holds every rule and table in section 6, under these keys:

| Rule (section) | Config key |
|---|---|
| The day the config version was locked, shown as "Method version {version} · {date}" (`v1`: 1 Jan 2027, the last change to how scores are calculated: the age of the tobacco answer, RF-285; it moves only if `v1` changes again before launch, and never after) | `releasedOn` |
| What changed in this config version, in plain words (`v1`: quit mode, decision 54; vape-only quit mode, decision 59; 6.3; Alcohol after "No or rarely", 6.8; weight and close people from setup, 5; health readings with "No" or "Not sure", 6.5; Food in a break, 5; Activity and the wheelchair question, 6.1; the age of the tobacco answer, 5) | `releaseNotes` |
| "Never" and "I used to" count for 13 months (5; for team builds). Read through `isTobaccoAnswerCurrent` | `freshness.tobaccoMonths` |
| Food in a break: 14 days from the newest logged day (5; provisional) | `windows.foodCarryDays` |
| The check-in day starts at 04:00; the morning window ends at 12:00 (5). Read through `checkInDayFor` and `isMorningWindow`. Moving it into the config changed no score | `checkIn.dayStartsAt`, `checkIn.morningUntil` |
| Minimum data (5): step days, food days, drink days, nights, rested answers, mood taps, social and strength weeks | `minimumData` |
| Valid input ranges (6) | `inputRanges` |
| Steps: 4,000 to 10,000, or 8,000 from age 60 (6.1) | `activity.steps` (`zeroAt`, `fullAtYounger`, `fullAtOlder`, `olderFromAge`) |
| Active minutes 0 to 150 (6.1) | `activity.activeMinutes` |
| Recorded workouts: how often each kind counts (6.1) | `activity.workouts` (`timesCounted`) |
| A recording of more than 8 hours (480 minutes) is left out (6.1, 6.4) | `workoutMaxMinutes` |
| A strength day: at least 10 recorded minutes (6.4) | `fitness.strengthDayMinMinutes` |
| Sitting and TV bands (6.1) | `activity.sitting`, `activity.tv` |
| Good groups 1 to 4, limit groups 0 to 2 (6.2) | `food.goodGroups`, `food.limitGroups` |
| Smoke-free status points, quit-year bands, home penalty, quit mode (6.3) | `smokeFree` |
| VO2 max percentile 10 to 75, estimate maximum 2 (6.4) | `fitness.vo2maxPercentile`, `fitness.cardioEstimateMax` |
| Strength days full at 2 (6.4) | `fitness.strengthDays` |
| Calls count as half a day; a skipped "in person or by phone?" follow-up scores as 0.5 (6.7; architecture 5.3.4, H1) | `familyFriends.callWeight`, `familyFriends.callShareWhenUnanswered` |
| Validity of weekly and periodic answers (5): sitting and TV 21 days, the 4-week average, WHO-5 60 days, purpose 122 days (4 months), close people and groups 183 days (6 months), weight 90 days, waist 180 days | `freshness` |
| Health numbers: a reading is valid for 365 days (6.5). Full points are the component maxima | `healthNumbers` |
| Sleep duration table, regularity points (6.6) | `sleep.duration`, `sleep.regularity` |
| Social-day bands, close-people points, group points (6.7) | `familyFriends` |
| Alcohol pattern points and the 7-drinks-a-week line (6.8) | `alcohol` |
| BMI bands, age 65 cut-off, waist-to-height 0.5 to 0.6 (6.9) | `body` |
| Practice bands (6.10) | `mood.practiceDays` |

It is implemented in `packages/core-scoring/src/consts/scoringConfig.ts`. Japan and Azerbaijan use the defaults for alcohol by founder decision 31 (stricter limits in every market); the `JP` and `AZ` entries stay in the config so an advisor change is a config edit, not a code change.

## 12. Test cases

The engine must pass these before release (more to add with the advisors).

| # | Situation | Expected |
|---|---|---|
| 1 | Age 52, 7-day average 7,000 steps | Steps = lerp(7000, 4000, 10000) × 8 = 4.00 |
| 2 | Age 63, 7-day average 7,000 steps | Steps = lerp(7000, 4000, 8000) × 8 = 6.00 |
| 3 | Never smoked, someone smokes at home | Smoke-free = 11 |
| 4 | Woman, 8 drinks in 7 days, no heavy day | Alcohol = 0 (over the 7-drink limit) |
| 5 | Blood pressure measured 3 months ago, answer "Not sure" | Blood pressure unmeasured, not 0 |
| 6 | Only 5 pillars measured | No score shown; "Building your score · 5 of 11" |
| 7 | Measured weights add to 73, earned 49.6 | Score = 68 |
| 8 | Sleep 9.5 h average, midpoint SD 40 min | Duration 2; regularity = 2.67 |
| 9 | Food: 3 logged days, average 3 good groups and 1 limit group | Good = lerp(3, 1, 4) × 10 = 6.67; limit = (1 − 0.5) × 5 = 2.5 |
| 10 | Quit date passed 10 days ago, smoked on 1 of the last 7 days | Smoke-free = 6 (quit less than 1 year) |
| 11 | Weight older than 90 days, no waist | Body unmeasured; "Areas to add: weigh yourself" |
| 12 | WHO-5 raw 13 | Wellbeing = 52% × 2 = 1.04; no alert |
| 13 | Vape only, quit date tomorrow | Smoke-free = 3, level `quitPlan` |
| 14 | Vape only, quit date 2 Dec; check-in day 3 Dec (04:00), no slips | Smoke-free = 6 |
| 15 | Vape only, quit date passed 10 days ago, slips on 3 of the last 7 days | Smoke-free = 3 (vape-only again), not 0 |
| 16 | Vape only, quit date 2 years ago, no recent slips | Smoke-free = 9 |
| 17 | Vape and cigarettes, quit date tomorrow | Smoke-free = 0 (smoker rules) |
| 18 | Vape only, slip on the quit date and 2 more in the window | Smoke-free = 6 (the quit-date slip doesn't count) |
| 19 | Blood sugar left out; blood pressure, blood sugar and cholesterol all measured 30 days ago, answer "Yes" | Blood sugar unmeasured, not 0; Health numbers = 7 of 7. If blood sugar is the only number entered, Health numbers is unmeasured |
| 20 | HbA1c measured 30 days ago, "Yes"; fasting glucose measured 10 days ago, "No" | Blood sugar unmeasured (the latest reading across both markers decides) |
| 21 | Two blood pressure readings on the same day: saved 08:00 "Yes", saved 08:10 "Not sure" | Blood pressure unmeasured (the later `saved_at` decides) |
| 22 | Only cholesterol reading measured 366 days before the check-in day | Cholesterol unmeasured |
| 23 | Woman, 2 drinks on each of 6 of the last 7 days, then "No or rarely" | Alcohol = 0, as with "Yes", not 6 |
| 24 | "No or rarely", drinks in the last 7 days, 3 days answered | Alcohol unmeasured, not 0 |
| 25 | "No or rarely", no answers since the last drink: it was 6 days ago; exactly 7 days ago | Alcohol unmeasured; Alcohol = 6 |
| 26 | "No or rarely", then 1 drink in today's check-in, the 6 days before answered with 0 | Alcohol = 4; the 7 days start again |
| 27 | "No or rarely", no answers, then a beer (13 g) confirmed in Snap or say | Today's drinks answer = 1; Alcohol unmeasured, not 6 |
| 28 | As 27, then the person changes the answer to 0; another beer is confirmed after that | The answer stays 0; Alcohol = 6 |
| 29 | Weight from setup, 90 days after setup; 91 days after, no waist | Body measured; Body unmeasured, not 0 |
| 30 | Close people "3-5" from setup, 183 days after setup; 184 days after | Close people = 1.5; close people unmeasured |
| 31 | Setup day not known, first check-in 1 February | Setup weight counts from 1 February |
| 32 | Blood pressure "Yes", then a newer "No", then a newer "Yes" | 4 of 4; unmeasured (the older "Yes" doesn't count again); 4 of 4 |
| 33 | A blood pressure from the health app without an answer: alone; after an older "Yes"; after an older "No" | Unmeasured; 4 of 4; unmeasured (the older answer still decides) |
| 34 | As 33 after an older "Yes", then answered "Yes"; "No"; "Not sure" | 4 of 4; unmeasured; unmeasured |
| 35 | A "Yes" 365 days ago and a newer reading without an answer; the same with 366 days | 4 of 4; unmeasured |
| 36 | An older "Yes"; a reading from the health app of 4 December, answered "No" on 6 December | 5 December still counts the "Yes"; blood pressure unmeasured from 6 December |
| 37 | On one day: from the health app at 07:00 and answered "Yes" at 18:00; typed "No" at 12:00; the same with the typed one at 06:00 | Unmeasured (the typed one is later); 4 of 4 |
| 38 | Yesterday 30 minutes running, 3 days ago 15 minutes walking | 75 active minutes = 2.5 of 5 |
| 39 | Age 50, 7,000 steps (4 of 8), nothing else, and 74, 75 or 76 active minutes | Left out; left out (the same result); 2.53 of 5 |
| 39a | Steps, sitting and TV full, then one recorded walk of 20 minutes | Activity stays 10 of 10; active minutes left out |
| 39b | 150 active minutes, no steps | Activity unmeasured |
| 39c | Any day, with and without active minutes, everything else the same | Activity is never lower with them |
| 40 | Workouts can't be read, or only 6 full days can | Active minutes unmeasured |
| 41 | A walk 10:00-11:00 and a run 10:40-11:40 | 40 + 2 × 60 = 160 active minutes, also when the walk was paused from 10:40 |
| 41a | Sport 10:00-11:00 with weights from 10:40, and a run 10:40-11:40 | 40 + 2 × 40 = 120 active minutes |
| 41b | A walk late yesterday that shares time with a run after midnight today | The walk keeps all of its minutes today |
| 41c | A strength recording of 5 minutes, pauses not known, that shares 35 minutes with a run of 60 | The run keeps 55 minutes, not 25 |
| 41d | The same 5 minutes over a run and a walk | 5 minutes in total, from the run |
| 42 | Strength 4 and 6 minutes on one day; 9 minutes on another | 1 strength day |
| 42a | Weights of 6 and 7 minutes inside one workout | 1 strength day |
| 42b | A week without an answer and without a recorded strength day | Not answered, not 0 |
| 43 | Three strength days recorded, own answer 0 | 0 strength days |
| 44 | A 10-hour recording with a 45-minute run inside it | Only the run counts; exactly 8 hours still counts |
| 45 | Setup on Wednesday 6 January, review day Sunday, "1" in setup, strength recorded in each of the 4 weeks before | 6 January: Fitness and strength unmeasured |
| 45a | As 45, Sunday 10 January, one strength day recorded that week, no answer; then the answer 0 | Measured from 2 weeks (1.5 of 3); that week is 0 (0.75 of 3) |
| 45b | As 45a, but "Not sure" in setup | Unmeasured on 10 January |
| 45c | Setup on a Saturday, strength recorded in the week that ends the next day | That week doesn't count from recordings |
| 45d | First "yes" to the health agreement on 6 January, setup a month earlier | As with setup on 6 January |
| 45e | Two phones with the same recordings, the second set up on 28 November (first review day 6 December), on 2 December | Measured on the first phone, unmeasured on the second |
| 45f | "No" to health information on Monday 1 February, "yes" on Wednesday 24 February, strength recorded in every week | The weeks that end on 7, 14 and 21 February don't count from recordings, those that end on 31 January and 28 February do. An own answer for 14 February counts |
| 45g | As 45f, two pauses, one still going; a pause between two review days | Each pause takes out its own review days; nothing |
| 45h | The answers of 45f arrive from another phone while the app is open | Today's score changes at once |
| 46 | A past day with points from active minutes is scored again, and at least one workout comes back, but not those | Activity without them, on both platforms |
| 46a | The same, no workout at all: on an iPhone; on Android with the permission and a finished reading | Activity stays; Activity without them |
| 46b | The same, Android without the permission, or a failed reading on either platform | Activity stays |
| 46c | As 46a on an iPhone, and late steps give more points than the saved result | Activity goes up |
| 46d | Accepted: as 46a on an iPhone, and a late answer about sitting gives fewer points | Activity stays |
| 46e | In all of 46, today | Never uses a workout that no longer comes back |
| 47 | A finished day, saved with or without Fitness and strength, is scored again with other recorded strength days | It stays as saved, also when it wasn't measured. This is the accepted limit for a workout that arrives late |
| 47a | A weekly answer changes for a week that day counts | Worked out again, once |
| 47b | Two phones with different recorded strength days open the app in turn | The past score doesn't change |

Tests 13-18 come from Dr. Fatima's [vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md) section 3 (decision 59). Hirao adds them to `core-scoring` with the vaper baseline in `tobaccoInputForQuitPlan`; Malik covers them in the quit-plan test cases. The vape-only value (3) is provisional (open item 5): if the advisors change it, the expected values in tests 13 and 15 change with it.

Test 19 comes from Dr. Fatima's [health numbers ruling](../compliance/health-numbers-ruling-2026-12-05.md) section 9 (HN8, RF-13). The `core-scoring` tests for it are tagged "19" in `specRules.test.ts` and `calculateScore.test.ts`.

Tests 20-22 come from Dr. Fatima's [RF-27 ruling](../compliance/review-sprint-rulings-2026-12-06.md#3-rf-27-which-health-reading-the-score-uses) section 3. They are in `core-scoring` `latestHealthNumbers.test.ts`, with the rest of the 6.5 reading rules. The physician confirms "latest across both markers" (open item 11). Test 32 (RF-193) and tests 33-37 (blood pressure from the health app, [rulings of 27 December, section 6](../compliance/rulings-2026-12-27.md#6-blood-pressure-from-the-health-app-without-an-answer-2b)) are in the same file. The results of 5, 20 and 21 changed with RF-193 on 27 Dec 2026.

Tests 23-26 come from Dr. Fatima's [step 1 ruling](../compliance/step1-rulings-2026-12-26.md#53-alcohol-changing-the-answer) section 5.3, and 27 and 28 from 5.10 (in the app's `loggedAlcohol.test.tsx`; drinks logged before the answer in `drinksBeforeAlcoholAnswer.test.tsx`). 23-26 are in `core-scoring` `checkInInputs.test.ts`; the daily snapshots are covered in the app's `scoreSnapshots.test.ts` and `scoreSnapshotWriter.test.tsx`.

Tests 38-44 come from Dr. Fatima's [active minutes ruling](../compliance/rulings-2026-12-27-active-minutes.md). 38 and 40-43 are in `core-scoring` `workoutInputs.test.ts`, 39, 39a and 39b in `specRules.test.ts`, 39c in `properties.test.ts`, and 44 is with the reader in `platform-health` `workouts.test.ts`. Tests 46-47b come from her [ruling of 2 January 2027](../compliance/rulings-2027-01-02-workouts-in-the-score.md), 45-45h from 6.4. They are in the app: 45-45d, 45f, 45g and 45h in `recordedStrengthStart.test.tsx`, 45e and 47b in `recordedWorkoutsTwoPhones.test.tsx`, 46-47a in `recordedWorkouts.test.tsx`.

Tests 29-31 come from Dr. Fatima's [step 1 ruling](../compliance/step1-rulings-2026-12-26.md) section 5.7, item 3. They are in the app's `setupAnswers.test.ts`.

## 13. Open items for advisor sign-off

Proposed answers, evidence and an accept/change box for each item are in the [advisor brief one-sheet](../compliance/advisor-brief.md#7-one-sheet-the-10-provisional-scoring-values). Item 2: no push targets is the build rule since 31 Dec 2026 (6.1). The rest of its proposal, active minutes for these people, isn't built. Item 8's proposal is already the build rule in 6.5 ("Leave blood sugar out of my score", Dr. Fatima's HN8 ruling); the advisors confirm it. If the WHO-5 licence is refused, the recommended fallback is to drop the Mood wellbeing component ([licence requests 6.1](../compliance/licence-requests.md)).

1. VO2 max reference table and percentile bands.
2. Activity and the wheelchair question (6.1, PRD-002; founder and Dr. Fatima, 31 Dec 2026): Activity isn't measured after "Yes" or without an answer, and pushes are never scored. The physician and someone who uses a wheelchair confirm the rule, and say if the question works for people who use one only sometimes. Later: active minutes for these people.
3. BMI bands, especially for adults over 65.
4. Alcohol limits and heavy-day thresholds. The founder chose the stricter defaults for every market, Japan included (decision 31); advisors confirm the values, and any change goes back to the founder.
5. Vaping points (currently 3 of 13). **Added 1 Jan 2027 (Dr. Fatima, RF-285):** may a "Yes" to smoking or vaping count without a time limit (5)?
6. Food groups and the salt rule with local food examples (Azerbaijani and Japanese).
7. Purpose statements and social questions (wording and validation). Dr. Fatima's wording changes, 30 Nov 2026 ([weekly review F4 and F5](../design/weekly-review.md#dr-fatimas-answers-f1-f8-30-nov-2026)), for the advisors to confirm: close people asked as "How many people could you count on if you had a problem?" (no "crisis"; bands and points unchanged; Kataoka applies it in 6.7 and onboarding screen 7); purpose answers "Not really · A little · Mostly · Completely" under "How true is this for you?" (still 1-4). WHO-5 is off for Azerbaijani at launch, so AZ users' wellbeing component stays unmeasured until a usable AZ version is cleared (F1).
8. "Leave blood sugar out of my score" for everyone, with no reason asked, instead of a diabetes question (6.5; [health numbers ruling section 9, HN8](../compliance/health-numbers-ruling-2026-12-05.md#9-answers-to-kataokas-story-questions-storieshealth-numbersmd-pr-206)). The advisor brief's item 8 now describes exactly this rule (RF-92, 12 Dec 2026). It also asks the physician about one risk, that leaving blood sugar out can raise the result for someone who answered "No" or "Not sure"; under RF-193 (6.5) that can no longer happen, so Dr. Fatima updates the brief. Advisors confirm; until then it is acceptable for internal builds.
9. Sleep regularity for phone-only users.
10. Level thresholds (0.45 and 0.80) after testing with real users.
11. Health numbers, which reading counts (Dr. Fatima, 6 Dec 2026, [RF-27](../compliance/review-sprint-rulings-2026-12-06.md#3-rf-27-which-health-reading-the-score-uses)): the single latest reading with an answer per component across both markers (HbA1c or fasting glucose; LDL or non-HDL), by `measured_on`, then the time (`measured_at` for a reading from the health app, `saved_at` for every other); no averaging and no "best of"; valid 365 days from the check-in day. The physician confirms that neither marker should outrank the other. Hirao writes it into 6.5.
12. **Answered: oral nicotine is Coming soon ([decision 76](../product/decisions-log.md), founder, 10 Dec 2026; RF-83 done 18 Dec, #392).** Oral nicotine (nicotine pouches, snus, chewing tobacco) has no answer and no score in 6.3 (RF-83, added by Dr. Fatima 14 Dec 2026). Someone who uses only pouches answers "No" and gets full Smoke-free points. Version 1 does not ask about it or score it, so there is nothing for the advisors to sign here; area detail says only "Vapes count here too." Dr. Fatima's condition stays: if oral nicotine is ever scored, `pillar.smokeFree.why` becomes "Vapes and nicotine pouches count here too." and goes back to her, with the onboarding "Why we ask" line, before it ships; Seima redoes AZ/JA; any points value is provisional and goes to the advisors like item 5 ([rulings 14 Dec, 2](../compliance/rulings-2026-12-14.md#2-rf-84-pillarsmokefreewhy-a-change-to-my-1-dec-ruling)).
13. Health readings with "No" or "Not sure" are left out of the score (6.5, RF-193; Dr. Fatima, 26 Dec 2026). The physician signs the rule, with its result: one "Yes" gives the whole area its full points. **Example to show before signing:** cholesterol "Yes", blood pressure "No" and blood sugar "No" give Health numbers 3 of 3 points, and the area counts with its full weight of 10. A newer "No" lowers the score only when no other "Yes" is left. So the area has all of its points or isn't measured, and it can't show that a reading is outside the target. Team builds only until then. The physician also signs that a blood pressure from the health app without an answer is skipped, and that the last answered reading keeps deciding until the person answers for a newer one or it is 12 months old (6.5). **Example to show before signing:** someone answered "Yes" in January. In June a clearly higher reading arrives from the health app and they don't answer for it. Blood pressure keeps its full points from January's "Yes", for up to 12 months after that reading. The app doesn't react to the number: it says that the new reading isn't answered yet and doesn't count, and shows the same safety lines as at every value. Team builds only until the physician signs this too.
14. Food in a break (5, SCO-003; founder, 31 Dec 2026): the last measured value counts for up to 14 days after its newest logged day. The physician confirms the rule and the 14 days.
15. Active minutes and strength days from recorded workouts (6.1, 6.4; Dr. Fatima, 27 Dec 2026, [ruling, section 5](../compliance/rulings-2026-12-27-active-minutes.md#5-the-physician-must-confirm-before-anyone-outside-the-team)). The physician confirms: running and interval training double and all others once, for every age; every recorded walk counts; whether wheelchair activity counts once or some of it double; that recorded workouts can only raise the Activity result, so someone who records everything and stops exercising doesn't see it there; the 8 hours; the 10 minutes for a strength day, and that a week without an answer and without a recorded strength day is left out, not 0; that recorded strength counts from the week that ends on the first weekly review day, its days before setup too, and no earlier week, and that weeks with a review day while health information was off don't count either (6.4); that a past day may keep points from workouts that no longer come back (8.1); and that a saved strength day may count until its week leaves the 4 weeks. Team builds only until then.
