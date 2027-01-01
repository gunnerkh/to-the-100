# F8 test plan: area detail and How your score works

| | |
|---|---|
| Owner | Malik (QA), 1 Dec 2026 |
| Feature | PRD F8; build spec [pillar-detail.md](../design/pillar-detail.md) 1.0 (Halimat) |
| Rulings covered | Decision 47 (K1-K6); Dr. Fatima F1, F2, F3, F5, F6, F8 ([f8-and-consent-answers](../compliance/f8-and-consent-answers-2026-12-01.md)); **K5 wording replaced by Dr. Fatima on 1 Dec 2026** ([version-scheme-and-lawyer-pack, section 2](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#2-k5-smoke-free-disclosure-scoreinfosmokefreequit), #94); per-area progress (#95, `PillarResult.progress`, `isBuilding`); decision 51 (health off keeps the data; deletion comes with F15) |
| Builds on | Spec section 22 (cases 1-32). This plan adds IDs, levels, the missing edge cases and the automation map. Where this plan and section 22 differ, this plan follows the later ruling (#94) |
| Status | Written before the screens. Sulaman is building F8; the Maestro flows are tagged `pending` |

## 1. Findings before the build (please read first)

| # | Finding | Where | Owner | Blocks |
|---|---|---|---|---|
| Q1 | **Spec still has the K5 wording that Dr. Fatima rejected.** Section 11 (`pillar.smokeFree.pointsFromQuit`: "…and rise each year after."), 14.3 (`scoreInfo.smokeFreeQuit`: "After that, points rise each year.") and test case 25 quote the old text. #94 replaced both: "Points start from your quit date and rise over the years after." and "For people who smoke, this area counts 0 points until their quit date. From that date it gives part of the points, with more after 1, 5 and 15 years." This plan and the flows use the #94 text. | pillar-detail.md 11, 14.3, 22 | Halimat (spec), Seima (AZ, JA; inventory row 523) | Release (HW string) |
| Q2 | **Same "each year" claim in two more strings**, not named in #94: `pillar.smokeFree.risesEachYear` "Your points rise each year after quitting…" (inventory 517, shown to people who quit) and the Smoke-free why line "After quitting, the points rise each year." (section 12). Scoring 6.3 gives steps at 1, 5 and 15 years, so these are inaccurate in the same way. | pillar-detail.md 11, 12; string inventory 517 | Dr. Fatima to rule; then Halimat, Seima | Release (HW) |
| Q3 | **Answered by decision 54 (1 Dec): the quit date is day 1, no points; see [F15 test plan 4.8](f15-test-plan.md#48-quit-day-1-decision-54-pillar-detail-11-test-case-22a).** Was: **Quit date = today: "quit date ahead" or "date passed"?** Section 11 has two quit-mode rows (no points vs all lines, "Quit plan · day 12"). Scoring spec 6.3 says "once the quit date has passed". A plan started "Today" (the first setup choice) falls between them. `area-smoke-free.yaml` accepts "Quit plan" or "Quit plan · day 1" until this is decided. | pillar-detail.md 11; scoring spec 6.3 | Halimat with Hirao (engine) | K5 tests 5-6 |
| Q4 | **A5, FIXED in #112 (Sulaman).** Was: Today's Sleep and Steps rows stayed on Home with health off (score display rules H1 and F6 hide them); with the `sixAreas` data and health off, Home showed "Sleep, 8 h 0 min". Fix: `useHomeView` gives Today no Sleep or Steps row without the health consent, and `TodayCard` leaves them out. The Jest case in `apps/mobile/src/healthOffPromise.test.tsx` is a plain `it` now and passes; `health-off-promise.yaml` and `home-consent-off.yaml` assert it and are expected to pass those checks. Device confirmation: next quiet window ([F15 test plan 7](f15-test-plan.md#7-a5-fixed-in-112-the-device-re-run)). | apps/mobile/src/hooks/useHomeView.ts, components/HomeScreen/TodayCard.tsx | Sulaman (done) | — (was: Dr. Fatima's health-off check 2; F8 case 24) |
| Q5 | `subflows/start-quit-plan.yaml` still opened a separate Smoke-free screen from the Home row (pre-K6). Fixed in this branch: the row opens area detail, "Start a quit plan" starts the setup, the setup closes back to area detail (2.2). | apps/e2e | Malik (done) | — |
| Q6 | The health-off dialog still has the first body text. Dr. Fatima's replacement (#94 section 4) plus decision 51 change it ("…stays on this phone but isn't used. You can turn this back on in Me. To delete everything, use Delete account." until F15 adds "Delete my health information"). The copy PR must update `health-off-promise.yaml` and the Jest test in the same change (`pnpm test` fails otherwise). | core-i18n `me.privacy.healthOff.body` | Halimat, Seima, Sulaman | — |
| Q7 | Progress edge from #95: days with steps but no average count as 0, so they give **Not added**, not Building. Alcohol without country rules has `progress = null`, so it is Not added, never Building. Covered by P5, P6. | core-scoring progress.ts | — | — |

## 2. Scope and approach

**In scope:** area detail for all 11 areas (states S0-S6, Smoke-free S2, Health numbers), Why this matters, How your score works, the change focus and target answer sheets, entry points and deep links, large text, AZ and JA, screen readers, offline, wording.
**Out of scope for v1:** the public method page and its link (K4, hidden), Progress → Why my score moved, the Mood practice picker, the cut-down counter (build note 20.5).

| Level | Tool | What it proves here | Who |
|---|---|---|---|
| Unit | Vitest (`core-scoring`) | Progress counts and `isBuilding` (#95, done); largest-remainder part points (case R2); level from the unrounded score | Hirao (done), Sulaman (rounding helper) |
| Component | Jest + RNTL | Every state per area from a fixed `ScoreResult`; hidden lines (K5, Body hidden, score off); screen-reader labels; fontScale 2.0 layout switch | Sulaman, with the cases marked RNTL below |
| End-to-end | Maestro (`apps/e2e/flows/area-*.yaml`, `scoreinfo-screen.yaml`), tags `area` + `pending` | Navigation, Back and pop rules, seeded states, K2-K6, health off, 200% screenshots | Malik |
| String checks | Vitest (`core-i18n` checks) | Banned words in `pillar.*` and `scoreInfo.*` in EN, AZ, JA (case W1) | Malik with Seima, once the keys exist |
| Manual | Device, VoiceOver and TalkBack, screenshots | Truncation, line breaks, reading order, colour | Malik in the quiet window, then before release |

**Entry criteria for removing `pending`:** F8 merged; the proposed IDs in `apps/e2e/src/areaTestIds.ts` compared with Sulaman's and renamed in one change; `pnpm test` green; one device run of the area flows.
**Exit criteria for F8:** every case below marked Maestro or RNTL passes; manual cases signed in the PR with screenshots (EN, AZ, JA; default and 200%; 390 x 844 and 360 x 800); Dr. Fatima has signed every HW string (F4, F7, F9 and Q1-Q2 open today).

## 3. Test data

| Setup | How | Gives |
|---|---|---|
| D1 `sixAreas` | Seed link (development build, `EXPO_PUBLIC_E2E_SEED=1`) | Number; Sleep (4 confirmed nights, no rested faces) and Food (3 days) measured; Body (BMI 24.5, born 1965), Smoke-free (never, no one smokes at home), Alcohol (non-drinker), Family and friends (close people answer) from onboarding; Activity, Fitness, Mood, Purpose, Health numbers not added |
| D2 `reviewDay` | Seed link | Sleep Building 2 of 4 nights, Food Building 1 of 3 days, drinker, review day today (moved clock) |
| D3 Smoker | `subflows/setup-check-in-user.yaml` with `SMOKER: "true"` | Current smoker (cigarettes), no quit plan, health consent given, Health denied |
| D4 Fresh, health declined | `subflows/complete-onboarding.yaml` | Score off everywhere |
| D5 Needs a new seed or RNTL fixture | Not available as a seed today (the flow tests allow only `sixAreas` and `reviewDay`) | Activity Building, Mood Building (taps), Fitness weeks, Body with hide weight on, BMI under 18.5, ages 50, 67 and no birth year, Health numbers readings (Not sure, 13 months old), quit mode day 12, vape only, someone smokes at home, wheelchair user, scoring update in the last 7 days. **Ask Sulaman:** cover these in RNTL from fixed `ScoreResult` fixtures, or add seed scenarios (and the scenario list in `homeAndHelpFlows.test.ts`) |

## 4. Test cases

Levels: **M** Maestro flow (file), **R** RNTL component test, **U** unit test, **H** manual on a device. "Spec" is the section 22 case number.

### 4.1 Navigation and entry points (spec 2)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| N1 | 1 | D1. Tap each `home.area.<pillarId>` (11). Back each time | `area.detail.pillar.<pillarId>` and exactly one `area.detail.state.*`; Back returns to Home with the same row on screen | M `area-entry-points` |
| N2 | 2 | D1. Tap `home.today.sleepRow` (sleep confirmed today); then `home.today.stepsRow` | Sleep area detail; Activity area detail (Not added, "Connect"; no "Check settings", RF-192) | M `area-entry-points` |
| N3 | — | Sleep not confirmed today: tap the Sleep row | Opens the check-in (Home 4.1), not area detail | R |
| N4 | — | Android system Back and the iOS edge swipe on area detail | Same as `area.back`, scroll kept | H |
| N5 | 3 | Me → How your score works → Purpose → "How your score works" link → Back | Link pops back (no second copy); one Back leaves to Me | M `scoreinfo-screen` |
| N6 | 4 | Deep link `tothe100://area/sleep` (warm), Back; `tothe100://area/nonsense`; `…how-score-works?section=whatChanged` with nothing changed | Sleep, then Home; How your score works; opens at the top | M `scoreinfo-screen` |
| N7 | 4 | Cold start with `tothe100://area/sleep` (app killed) | Sleep opens; Back goes to Home | H (the dev launcher gets in the way of a cold-start link in Maestro, F3) |
| N8 | 4 | Deep link during onboarding (app on onboarding screen 4) | Onboarding where the user left off, never the area | H |
| N9 | — | App lock on (when F15 lands), deep link to an area | Unlock first, then the area | H (after F15) |
| N10 | 2.2 | Area detail → How your score works → another area → Back, Back, Back | Walks the stack: area, How your score works, first area, Home | H |
| N11 | 2.2 | "Start check-in" from Food (Building) → close the sheet | Back on Food area detail, not Home; new state at once after an answer | M `area-building` |
| N12 | 2.1 | Home score card ("How it works") and "See what changed" | How your score works; the second scrolls to What changed when it has items | H, M (case C3) |

### 4.2 States (spec 4, 5)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| S1 | — | First open with no stored `ScoreResult` | Skeleton up to 1 s, "Loading {area}" for the screen reader; never 0 or an empty level | R |
| S2 | — | Stored result can't be read | "Couldn't load this area. Try again." with Try again; Back works; Mood keeps Need help? above it | R |
| S3 | 5 | D1, Purpose | "Not added yet"; "Answer 2 short questions. About 30 seconds." without Add now (hidden until built, RF-192); no Your data; Points: weight line and "Not counted yet. Areas you haven't added don't lower your score." only; no 0 anywhere | M `scoreinfo-screen` |
| S4 | 7 | D2, Sleep | "Building · 2 of 4 nights"; "2 of 4 nights so far. Sleep joins your score at 4."; Points like Not added; Home row still "—" | M `area-building` |
| S5 | 8 | D2, Food, today's check-in open | "Building · 1 of 3 days" and "Start check-in" (opens the check-in at Food) | M `area-building` |
| S6 | 8 | D2 after today's check-in Done | No button; "Nothing more to do today." | H, R |
| S7 | 5.2 | Activity Building from Health (D5) | No button; "This fills in by itself from your phone or watch." | R |
| S8 | 9 | Activity measured, sitting and TV never answered (D5) | Partial; gap lines "Asked in your weekly review"; "Parts you haven't added don't lower this area."; "x of 8 points" (steps only, until active minutes have a source) with the counted-parts line; weight line says 15 | R |
| S9 | 10 | Fitness, phone only, strength measured (D5) | Only the Strength days row: no cardio fitness and no functional test; state Full | R |
| S10 | 12 | Area with all available points (D1 Smoke-free or Alcohol) | "You have all {n} points from the parts measured now.", no primary button | R, H |
| S11 | 5.3 | No focus idea fits | "Nothing to change here right now.", no button | R |
| S12 | 5.1 | Activity and Sleep with Health permission denied | Same copy as no data ("Connect" while not connected, no button once connected (RF-192); Sleep keeps the check-in route); never the word "denied" | R, H (iOS and Android) |
| S13 | 4.1 | Parts that can't be added (functional test; WHO-5 in AZ; blood sugar not scored) | Left out of What counts and Points; still listed in How your score works | R |

### 4.3 Per-area content (spec 9, 10)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| A1 | 23 | D1, Alcohol (non-drinker) | "You told us you don't drink"; no Your data list; no alcohol-free count | M `area-entry-points` |
| A2 | — | Drinker with answers (D2 plus 4 answers) | "{n} drinks, {d} days answered"; never the weekly limit, a heavy-day line, "over", "safe", "within limits", "moderate drinking" (F5) | R, W1 |
| A3 | 16 | Mood in every state (Not added, Building, measured, score off, error) | Need help? is the first control after the header; no mood average, no faces list, WHO-5 shows the date only; AZ has no Wellbeing questions row | M `area-entry-points`, `area-health-off`; R |
| A4 | 17 | Body with "Hide weight numbers" on | No weight or waist number anywhere; "Added {date}"; Points replaced by "Points are hidden because you chose to hide weight numbers."; level pill still shown | R |
| A5 | 18 | Body: BMI under 18.5 at 40; BMI 21 at 67; BMI 21 at 50; BMI 21, no birth year | First two: "Nothing to change here right now.", no button. Last two: an idea with "Make it my focus" (F3; cut-offs read from the config) | R |
| A6 | — | Body, any user | Never BMI, waist-to-height, a band, "healthy weight", "overweight", "underweight", a target weight (F3) | R, W1 |
| A7 | — | Fitness with a watch VO2 max | Only "From your watch, measured {date}"; never the value, percentile or an imported grade ("Low", "Above average") (F3) | R |
| A8 | 19 | Health numbers, blood pressure only, answer Not sure | Value, "Measured …", "In the target range your doctor gave you: Not sure", "Ask your doctor what your target is."; next step "Add your blood sugar from a recent test…"; no colour, range, "high", "low", "normal" | R |
| A9 | 20 | Change the target answer from the row | Sheet with Yes, No, Not sure; Yes saves, closes, points rise, row says Yes | R, H |
| A10 | 21 | Blood pressure 13 months old | "Last added {month year}. Add a reading from the last 12 months."; not counted | R |
| A11 | — | Food: one half answered on a day | Not a logged day. While Food is Building both parts say "Asked in your daily check-in", without "Add" | R |
| A12 | — | Sleep regularity | "…vary by about {minutes} minutes", rounded to 5; never "irregular" | R |
| A13 | — | Family and friends answer 0 | "Your answer: 0" in normal style, never hidden | R |
| A14 | — | Wheelchair question "Yes", or not answered | "Not measured"; the text or the question of [pillar-detail 4.5](../design/pillar-detail.md#45-activity-and-the-wheelchair-question); no steps, no points (`wheelchairActivity.test.tsx`) | R |
| A15 | — | Expired part | "Last added August 2025. Add a new one." (month only, no "expired") | R |

### 4.4 Founder decisions K1-K6 (decision 47)

| ID | Rule | Steps | Expected | Level |
|---|---|---|---|---|
| K1-1 | K1 | D1, Sleep (measured) | Points: "{points} of {max} points" (max = available), part lines, "Sleep is worth up to 8 of the 100 points in your score." | R, H |
| K1-2 | K1 | Any area, any state | Never the area's contribution to today's total (no "adds 9 to your score", no figure that changes when another area is added). Check: add a new area, reopen Sleep: the points line is unchanged | H |
| K2-1 | K2 | D1, no focus, Food → Make it my focus | Saves at once (no sheet); toast "This week's focus: …" (announced, 4 s); card shows "This week's focus", "0 of N days", See your focus | M `area-focus` |
| K2-2 | K2 | Focus exists, Sleep → Make it my focus → Keep current focus | Nothing changes | M `area-focus` |
| K2-3 | K2 | Same → Change focus | New focus counts from today with its normal target ("0 of 5 days" with 4 days left), never a target cut to the days left; old focus days stay in its history | M `area-focus` (target compared by hand) |
| K2-4 | 14a | Smoke-free, someone smokes at home, another focus → change to "Talk with the people you live with about smoking outside" | "0 of 1 day · starts today" (never "1 of 1 days"); yesterday can't be marked; Done today → "1 of 1 day · done for this week"; not offered again this week and the next 4 focus weeks | R, H |
| K2-5 | 15 | Review day after "Save my week" | Sheet says "Your new focus starts tomorrow."; next week's row changes, not this week's | H (D2 then Save my week) |
| K3-1 | K3 | Me | Row "How your score works" (`tabs.me.howScoreWorks`), no "Method and sources" | M `scoreinfo-screen` |
| K4-1 | K4 | How your score works, scrolled to the end, online and offline | No "Full method and sources" link (`scoreInfo.screen.methodLink` absent) | M `scoreinfo-screen`, H offline |
| K5-1 | K5 | D3 Smoke-free | Pill "Quit plan"; "When you're ready, a quit plan helps one day at a time." with Start a quit plan; status "Currently smoking" | M `area-smoke-free` |
| K5-2 | K5, #94 | Same, Points | Weight line, then "Points start the day after your quit date and rise over the years after."; no area points, no part points, no "0 of 13", no "rise each year" | M `area-smoke-free` |
| K5-3 | K5 condition, #94 | How your score works, Smoke-free row, for any user (smoker and non-smoker) | "For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years." The same text for everyone (no personal state) | M `scoreinfo-screen`, `area-smoke-free` |
| K5-4 | K5 | Same smoker | The score still counts 0 for Smoke-free: the Home number equals the engine result for the same input (no display-only change to the total) | U (Hirao's spec cases), H |
| K5-5 | K5 | Quit mode, quit date in 3 days | Same as K5-1/K5-2, next step "Your quit date is {date}." with Open your quit plan | R |
| K5-6 | K5 | Quit mode, day 12 | Pill "Quit plan · day 12"; "Day 12 of your quit plan."; all points lines (quit under 1 year, 6 of 13); see Q3 for day 1 | R, M (day 1, Q3) |
| K5-7 | — | Vape only, no tobacco | Level pill; "A quit plan works for vaping too, when you're ready."; points lines shown | R |
| K6-1 | K6 | Quit mode, Home Smoke-free row | Opens Smoke-free area detail, never the quit plan directly | M `area-smoke-free` |
| K6-2 | K6 | Area detail → Open your quit plan | Quit plan screen; Back returns to area detail | M `area-smoke-free` (open), H (Back) |
| K6-3 | K6 | Start a quit plan from area detail, finish setup | Back on area detail with the new state ("Open your quit plan") | M `area-smoke-free` via `start-quit-plan` |

### 4.5 Building progress (#95)

| ID | Steps | Expected | Level |
|---|---|---|---|
| P1 | Sleep with 0, 3 and 4 nights | 0: Not added; 3: "Building · 3 of 4 nights"; 4: measured (level pill), never "4 of 4" | U (done), R |
| P2 | Mood with 7 taps in 30 days | "Building · 7 of 8 mood check-ins" (unit `taps`) | R |
| P3 | Fitness with 1 week answered in 4 | "Building · 1 of 2 weeks" | R |
| P4 | Areas one answer measures (Smoke-free, Body, Purpose, Health numbers, non-drinker, close people answer, VO2 max, WHO-5) | Never Building (progress null) | U (done), R |
| P5 | Days with steps but no average (Q7) | Not added, not "Building · 3 of 4 days" | U (done), R |
| P6 | Alcohol in a country without rules | Not added, never Building | U (done), R |
| P7 | Plurals in every language: 1 night, 1 week, 1 mood check-in, 2+ | EN "1 of 4 nights" (the "need" plural), AZ and JA counters per section 18; no raw `{…, plural, …}` on Android (A2) | R (Hermes polyfill, #96), M `area-building` |

### 4.6 Points and rounding (spec 8)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| R1 | 7 | Any measured area | Area points = `PillarResult.earned` rounded half up; never decimals or a minus | R |
| R2 | 11 | Parts 3.4 + 3.4 + 3.4 = 10.2 | Area "10 of …"; parts 4 + 3 + 3 by largest remainder (tie order stable); never 3 + 3 + 3 | U (helper), R |
| R3 | — | Partial (available < weight) | Counted-parts line shown; `max` is the available points | R |
| R4 | — | "Latest data" | Time of the newest input in this area ("today at 09:12", "yesterday", a date), not of the recalculation; 24-hour clock where the region uses it | R, H |
| R5 | — | Sources line | `Intl.ListFormat` in the app language ("From Apple Health and your check-ins"; AZ, JA joined their way); brand names never take a suffix in AZ | R, H |

### 4.7 Health off and score off (spec 4.2 S1, 5.4, 14.5; F6; decision 51)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| H1 | 24 | D1, Me → Health information → Turn off → Home | Score off; no review, focus, areas; Today keeps the check-in row and Snap or say, **no Sleep or Steps rows** (A5, fixed in #112) | M `area-health-off`, `health-off-promise`; Jest |
| H2 | 24 | Me → How your score works | "Your score is off · Turn it on"; no What changed; method text and the 11 rows unchanged; rows open area detail | M `area-health-off` |
| H3 | 24 | → Sleep | No level line; "Your score is off" card with the "Turn it on" link (not a primary button); What counts with names and help only; no Your data, part points, Latest data or sources; weight line, Why this matters and How your score works shown | M `area-health-off` |
| H4 | 16 | → Mood | Need help? first | M `area-health-off` |
| H5 | 24, 51 | Sleep → Turn it on → consent → agree | Back on Sleep in its normal state with the same data list as before (decision 51: data kept) | M `area-health-off` |
| H6 | 51 | Before turning off, note the score; turn off; turn on again | The same number (nothing was deleted) | Jest (`healthOffPromise.test.tsx`, decision 51 case), H |
| H7 | — | Score off, Make it my focus | Never shown (S1 has no next step) | M `area-health-off` |
| H8 | — | Score off, screen reader on Sleep | Header reads "Sleep." only (no level) | H |

### 4.8 How your score works (spec 14)

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| C1 | 25 | D1 | "6 of 11 areas measured."; F2 text; groups "Physical · 39 points", "Daily habits · 34 points", "Mind and people · 17 points", "Health numbers · 10 points"; 11 rows "Up to … points · Research: …"; Fitness "Functional test (2 points): coming soon"; K5 line (#94); "Research: Moderate", never "Good" (F1); footer; version line; no primary button | M `scoreinfo-screen` |
| C2 | 26 | 5 areas | "5 of 11 areas measured. Add 1 more to see your score." | R, H |
| C3 | 27 | Scoring config update in the last 7 days | Home "See what changed" opens scrolled to What changed with the release lines; older than 7 days: hidden, opens at the top | R (needs a config fixture), M (top only) |
| C4 | — | New area added / area paused | "Now counted in your score: {area}."; "Not counted in your score right now: {area}. This area counts again once there's recent data for it." Never "dropped", "lost", "expired" | R |
| C5 | 14.2 | Research words | Plain text, no pill, colour, stars or bars; "Moderate" only right after "Research:" | R, W1 |
| C6 | 14.5 | Loading | Never (content ships with the app) | R |

### 4.9 Large text, Azerbaijani and Japanese (spec 15, 17)

Run at 200% (iOS AX accessibility-large is about 194%, Android font scale 2.0) on 390 x 844 and 360 x 800, in EN, AZ and JA.

| ID | Spec | Steps | Expected | Level |
|---|---|---|---|---|
| L1 | 29 | Fitness and strength, Health numbers | Name wraps (never truncates); level pill on its own line; the whole next step card with its button on the first screen | M `area-large-text-az`, `-ja` + screenshot review |
| L2 | 29 | Mood | Need help? and the next step card title on the first screen (button may be below the fold) | M (same) |
| L3 | 15 | All areas | Back is the chevron alone from 150%; buttons full width, labels wrap 2-3 lines; What counts: name, help, status, Add on their own lines, Add end-aligned; Your data: date line then value, no bars; nothing ellipsed | H (screenshots) |
| L4 | 15 | How your score works | Group headings wrap ("Ruh halı və ünsiyyət · 17 xal" 2-3 lines); area rows split "Up to 15 points" and "Research: Strong" when needed; level pills on their own line | M screenshots, H |
| L5 | 17 | AZ strings with placeholders | `{area}` never takes a suffix (weight line, building line, why title); "15 xaldan 11" pattern; dates without a suffix ("Week to {date}") | H, Seima |
| L6 | 17 | JA | Line height 1.6, breaks only between phrases; the gap helper's "part" word is not 項目; research word 中程度, never 適度; health numbers never 目標 | H, Seima, W1 |
| L7 | 15 | fontScale 1.5 exactly | Layout switches (pill and list layouts) at 1.5, not only at 2.0 | R (`useWindowDimensions` fontScale 1.5) |
| L8 | — | Long AZ area name at default text | "Sağlamlıq göstəriciləri" wraps to 2 lines in the title; Home row unaffected | H |

### 4.10 Screen readers (spec 16)

| ID | Steps | Expected | Level |
|---|---|---|---|
| V1 | VoiceOver and TalkBack through Sleep (measured) | Order and labels of 16.1: "Sleep. Good." heading; next step; each part row one element ("Sleep length. 7 h 10 min a night on average, last 7 nights."); Add links "Add {part}, button"; data rows "Saturday 28 November, …"; missing "nothing recorded"; bars hidden | H, R (labels) |
| V2 | Make it my focus | Button reads "Make it my focus: {action}, button"; toast announced | H, R |
| V3 | Return from an Add flow | Focus lands on the next step card | H |
| V4 | Health numbers row | "Blood pressure. 128 over 82 millimetres of mercury. Measured 3 November 2026. In the target range your doctor gave you: Yes." | R, H |
| V5 | How your score works | 16.2 order; rows "Activity. Up to 15 points. Research: strong. Button." | H |
| V6 | Reduced motion | No animation; sheets appear without sliding | H |

### 4.11 Offline (spec 4.4, 28)

| ID | Steps | Expected | Level |
|---|---|---|---|
| O1 | Airplane mode, open any area and How your score works | Everything works; no Offline banner on these screens | H (Android emulator: airplane mode; iOS: by hand) |
| O2 | Airplane mode, Why this matters | Source links show "Needs internet" and do nothing when tapped | H |
| O3 | Airplane mode, How your score works | No method link at all (K4) | H (also M online) |

Not automated yet: `snapFlows.test.ts` allows airplane mode only in `snap-offline.yaml`; adding an `area-offline` flow needs that check widened first (follow-up, Malik).

### 4.12 Wording and colour (spec 31, 32)

| ID | Steps | Expected | Level |
|---|---|---|---|
| W1 | String scan over `pillar.*` and `scoreInfo.*` in EN, AZ, JA | None of: "missing", "no data", "high", "low", "normal", "abnormal", "predict" (except the F2 sentence "doesn't … predict how long you'll live"), "risk", disease names, "goal", "please", "!", "addiction", "treatment", "therapy", "cure"; in alcohol strings no "safe", "within limits", "moderate drinking"; "Moderate" only after "Research:"; AZ no "norma", JA no 目標 in health-number strings; no "rise each year" (Q1, Q2) | U (add to `core-i18n` checks when the keys land) |
| W2 | Automated colour check | No red or amber on either screen, in light and dark | R (style scan), H |
| W3 | Any missing value | Never shown as 0, "no data", "missing" or with a warning; each gap has the "don't lower" line | R, M (S3, S4) |

### 4.13 Test IDs (spec 19)

| ID | Check | Level |
|---|---|---|
| T1 | Every ID the flows use is in `apps/e2e/src/areaTestIds.ts` and listed in pillar-detail 19 | U (`areaFlows.test.ts`) |
| T2 | No test ID equals a translation key (`scoreInfo.measured`, `.version`, `.footer`, `.methodLink` are keys; the screen uses `scoreInfo.screen.*`) | U (`appTestIds.ts` reader, once the screens exist) |
| T3 | `area.detail.pillar.<pillarId>` is an empty marker view, not an accessibility element | R |
| T4 | Home flows that assert `home.notBuilt.target.area.*`, `.howScoreWorks`, `.whatChanged` change in the same PR as the routes (2.3) | Review of Sulaman's PR |

## 5. Automation map

| Flow (`apps/e2e/flows/`) | Tags | Data | Cases |
|---|---|---|---|
| `area-entry-points.yaml` | area, seed, pending | D1 | N1, N2, A1, A3 (in part), S10 (in part) |
| `scoreinfo-screen.yaml` | area, seed, pending | D1 | N5, N6, S3, K3-1, K4-1, K5-3, C1 |
| `area-building.yaml` | area, seed, pending | D2 | S4, S5, N11, P7 |
| `area-smoke-free.yaml` | area, pending | D3 | K5-1, K5-2, K5-3, K6-1, K6-2, K6-3 |
| `area-health-off.yaml` | area, seed, pending | D1 | H1-H5, H7, A3 |
| `area-focus.yaml` | area, seed, pending | D1 | K2-1, K2-2, K2-3 |
| `area-large-text-az.yaml`, `area-large-text-ja.yaml` | area, largeText, pending | D4 + health on in Me | L1, L2, L4 |
| `health-off-promise.yaml`, `home-consent-off.yaml` (changed) | home (+ seed) | — | H1 (A5, fixed in #112; expected to pass) |

`apps/e2e/src/areaFlows.test.ts` (runs in `pnpm test`): the area flows stay `pending`; they use only the proposed IDs; every proposed ID is used, valid, unique and in spec 19; all 11 areas are opened from Home and from How your score works; the K5 (#94) and F2 texts are the approved ones; retired wording ("rise each year", "Research: Good") and the K4 link appear only under `assertNotVisible`.

## 6. Questions for Sulaman (for the F8 PR)

1. Please use the IDs in `apps/e2e/src/areaTestIds.ts` where they fit; tell me the ones that differ and I rename them in one change.
2. The pointsFromQuit line has no test ID in section 19; the flows find it by text. An ID (`area.detail.pointsFromQuit`) would make the K5 check language-free.
3. RNTL fixtures for D5 (section 3), or two more seed scenarios: `quitDay12` and `bodyHidden` would cover the most compliance-sensitive cases on a device.
