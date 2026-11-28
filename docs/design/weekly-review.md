# Weekly review

| | |
|---|---|
| Goal | A rewarding 1-minute look back, the slower-changing answers, and one focus for next week |
| Entry points | Review-day reminder; Home review card; Progress tab |
| Related | [PRD F5](../product/prd.md), [scoring spec 5, 6, 9](../scoring/scoring-spec.md) |

## Structure
A short sequence of full-screen steps with a progress bar and "Skip" on every question step. Back is allowed.

### Step 1: Your week (always first)
- Score ring with this week's score and "3 higher than last week" (neutral wording).
- "What went well": up to two lines ("Steps: 5 of 7 days over 8,000" · "3 alcohol-free days").
- "One thing we noticed": one personal insight drawn from the data ("You slept 40 minutes longer on alcohol-free nights."). No insight if there is not enough data; never a negative or medical insight.
- Focus result: "Your focus: walk after lunch · 4 of 5 days".
- Primary: "Continue".

### Step 2: This week's questions (2-4, only those that apply)
| Question | Shown to | Input |
|---|---|---|
| "On how many days did you have a real conversation with someone you care about?" then "Mostly in person or by phone?" | Everyone | Stepper 0-7; two buttons |
| "On how many days did you do strength exercise?" | Users without automatic strength workouts | Stepper 0-7 |
| "On a typical day, how many hours did you sit outside work?" and "How many hours of TV or videos?" | Phone-only users (no watch stand data) | Steppers in half hours |
| "Roughly how many cigarettes a day this week?" | Smokers not in quit mode | Stepper; then a soft offer if lower than last time: "You're smoking less. Want a quit plan?" |
| "Any days we missed?" | Users with fewer than 4 check-ins this week | List of missed days with quick food and drinks taps per day |

### Step 3: Monthly add-on (first review of each month)
- WHO-5: five statements, each with six answers (At no time … All of the time), one statement per screen with large buttons. Intro: "Five quick questions about the last two weeks." shown as a line on the first statement, not as its own screen.
- Tapping an answer saves it and moves on after about 300 ms (instant with reduced motion), so these screens have no Continue button. Back shows the earlier answer ticked.
- Use the official WHO-5 wording in each language; don't shorten the answers to fit.
- Weight (users without a smart scale): number pad, or "Skip". Respects "hide weight numbers" (shows only "Saved").
- No result screen for WHO-5, no score, no alerts. The Mood pillar updates silently.

### Step 4: Quarterly add-on (every 13 weeks)
- Purpose: two statements, four answers each.
- Close people: "How many people could you call in a crisis?"
- Groups: "Are you part of a club, team, volunteer group, class or community that meets regularly?"
- First review only: "Your typical day" (Mostly sitting · Mostly on my feet · Physically hard work · Shift or night work · Not working right now).
- Waist (users who added it): illustration + number pad.
- Coming soon: fitness tests (chair stand, walk test) with safety questions first.

### Step 5: Next week's focus
- Title: "Next week's focus" (same word as the Home card "This week's focus"; [glossary G41](../process/glossary.md#6-navigation-and-screens). The review never says "goal" for this).
- Three suggested actions from the pillar with the most points to gain, plus "Keep this week's focus" and "Choose another area". Shown under the line "Ideas for [area]"; points are never mentioned. Nothing is pre-selected; saving or skipping without a choice keeps this week's focus.
- Primary: "Save my week".
- Closing line: "See you next [Sunday]."

## Rules
- Normal week: under 1 minute. Month with WHO-5: under 2 minutes. Quarter: under 4 minutes.
- Never more than one add-on block that is longer than 1 minute in the same review; if both monthly and quarterly are due, the quarterly items move to the next week.
- Skipped review: its questions move into the next daily check-ins, one per day, as a small extra card. No reminder after the second day.
- Answers save as the user goes; closing halfway keeps them.
- The step line says where the user is in words ("2 of 3", "Monthly questions · 1 of 6", "Every 3 months · 1 of 4"), not only with the bar. "Skip" shows only on question steps.
- Steppers start empty ("—"), not at 0, so an untouched stepper is "not answered".

## Large text (150% and up)
- Back becomes the chevron alone (screen reader still says "Back"); the step line drops "about 1 minute"; the score card stacks as on Home.
- When a step has two questions, the second appears only after the first is answered, and the screen scrolls to it.
- If a question's answers don't all fit, show "More answers below" at the bottom edge until the list is scrolled, so no answer is favoured by position (WHO-5 at 200% on both sizes).
- Step 5: "See you next [Sunday]." moves into the confirmation toast so the footer keeps one button.

## States
| State | Rule |
|---|---|
| First week | Step 1 says "Your first week · here's your baseline" and shows the score without a trend |
| No data this week | Step 1: "A quiet week. That's okay." and goes to questions |
| Quit mode | Step 1 adds "Smoke-free days: 6 of 7" |
| Offline | Works fully; syncs later |

## Wireframes
[check-in-and-review.html](wireframes/check-in-and-review.html), section 3: normal, monthly and quarterly reviews at 390 x 844 and 360 x 800, default and 200% text.

## Acceptance
- A tester aged 60+ completes a normal-week review in under 60 seconds.
- No negative or clinical wording in any insight (checked against the copy checklist in [design foundations](README.md)).
