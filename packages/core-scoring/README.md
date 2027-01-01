# @tothe100/core-scoring

The To-the-100 score engine. Pure TypeScript with no platform or network code, so it runs on the phone, on a server, or in tests. It implements the [scoring spec](../../docs/scoring/scoring-spec.md).

## Usage

```ts
import { calculateScore, pickFocus } from '@tothe100/core-scoring'

const result = calculateScore({
  ageYears: 52,
  sex: 'female',
  country: 'AZ',
  wheelchair: false,
  activity: { stepDays: 7, avgDailySteps: 7400, activeMinutesWeek: 120 },
  tobacco: { status: 'never', smokingAtHome: false },
  // ...other pillars
})

result.score // number 0-100, or null when fewer than 6 pillars are measured
result.measuredCount // "8 of 11 areas measured"
result.pillars // per-pillar earned, available, fraction, level and components
pickFocus(result) // pillar with the most points to gain
```

## Responsibilities

The engine expects **pre-aggregated** input for one day. The input builder in the app (not in this package) must:

- read the local database and apply the rolling windows (7 days, 30 days, last 4 weeks) from spec section 5;
- drop values that are past their validity period (weight 90 days, waist 180 days, WHO-5 60 days, and so on) before passing them in;
- pass the counts (step days, logged food days, nights, mood taps, weeks answered) so the engine can apply the minimum-data rules.

For daily check-ins the windows are applied here, not in the app: `foodFromCheckIns`, `alcoholFromCheckIns`, `moodFromCheckIns`, `restedFromCheckIns` and `smokingDaysFromCheckIns` take one `CheckInDay` per local day (oldest first, ending today) and use `config.windows`. A `null` answer is "not answered" and is never read as 0 or "no"; a food day counts only when both food questions were answered. In a break `foodFromCheckIns` keeps the last measured value (`windows.foodCarryDays`, spec section 5), so pass at least 21 days. After "No or rarely", `alcoholFromCheckIns` still counts days with drinks until they leave the 7-day window (spec 6.8).

The engine applies everything else: component rules, the 12-month rule for health numbers, missing-data handling, levels, the overall score and focus selection.

## Building progress

Each `PillarResult` carries `progress: { have, need, unit } | null` (pillar detail 4.3, build note 20.3). It is the count behind "Building · 2 of 4 days". `unit` is `'days' | 'nights' | 'taps' | 'weeks'`.

```ts
import { calculateScore, isBuilding, pillarProgress } from '@tothe100/core-scoring'

const sleep = calculateScore(input).pillars.find((entry) => entry.id === 'sleep')
sleep.progress // { have: 2, need: 4, unit: 'nights' }
isBuilding(sleep) // true: not measured, 0 < have < need

pillarProgress('sleep', input) // the same count, straight from the input
```

- It reads the same input counts and `config.minimumData` the score uses, so `have >= need` is true exactly when the pillar is measured. A count without its value (step days with no average) counts as 0.
- `have = 0` is Not added (S3), `0 < have < need` is Building (S4). Food at 0 that was logged before has `hasEarlierAnswers` and is Building too.
- `null` when one answer measures the pillar for this user, so it is never Building: Smoke-free (quit mode included), Body, Purpose, Health numbers, non-drinkers, a close-people answer, a VO2 max value, a WHO-5 answer.
- Screens read `progress` from the stored `ScoreResult`; call `pillarProgress` directly only where the input is at hand (tests, the input builder).

| Pillar | Counted | Unit | Need (v1) |
|---|---|---|---|
| Activity | days with steps in the last 7 (only after "No" to the wheelchair question) | days | 4 |
| Food | logged days in the last 7 | days | 3 |
| Alcohol | answered days in the last 7 | days | 4 |
| Sleep | nights in the last 7 | nights | 4 |
| Mood | mood taps in the last 30 days | taps | 8 |
| Fitness and strength | weeks with a strength answer in the last 4 | weeks | 2 |
| Family and friends | weeks answered in the last 4 | weeks | 2 |

## Quit plan (spec 6.3, decisions 54, 59 and 61)

All days are check-in days (`YYYY-MM-DD`, from `checkInDayFor`, 04:00 boundary). Anything else throws.

| Plan state | Call | Result |
|---|---|---|
| Active | `tobaccoInputForQuitPlan({ quitDate, checkInDay, smokingAtHome, checkInDays, baseline })` | Up to the quit date: the baseline with level `quitPlan` (smoker 0, vaper 3). From the next check-in day: former user, years from the quit date. 3 or more slips in the last 7 (quit date not counted) in the first year: back to the baseline, never below it |
| Finished ("Yes, keep my quit date", or the first anniversary) | `tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay, smokingAtHome })` | Former user, years from the quit date, no slip rule |
| Has the active plan ended? | `quitPlanEndingFor({ quitDate, checkInDay, checkInDays })` | `{ ended: false }` before the anniversary `quitModeYears` after the quit date; from it, `{ ended: true, endedOn, outcome }`: `keepQuitDate`, or `removeQuitDate` when the 7 days before the anniversary (the plan's last 7; the anniversary itself not counted) have 3 or more slips (decision 61, ruling section 7). No message either way |

`baseline` is `quitPlanBaselineFor(tobaccoStatusFor(use, products))`: `vapeOnly` when the only product is a vape, `current` otherwise; `null` means no plan can start. It defaults to `current`. A vaper in quit mode who still counts as vape-only carries `tobacco.inQuitPlan: true`, which is what gives level `quitPlan` at 3 points.

## Config

All weights, thresholds and tables are in `src/consts/scoringConfig.ts` (`scoringConfigV1`). Change values there, bump `version`, and keep the spec in sync. Values marked provisional in the spec still need clinical-advisor sign-off. Each config lists its scoring changes in `releaseNotes` (plain English, for the team; the translated "Scoring updated" lines live in the content file) and the day it was locked in `releasedOn`.

## Tests

```bash
pnpm --filter @tothe100/core-scoring test
```

Covers the 12 test cases in spec section 12 plus missing-data, level, health-number, focus, input-clamping and strength-weeks rules. `src/consts/scoringConfig.test.ts` checks config integrity: component maxima add up to each pillar weight, weights add up to 100, and point tables top out at their component maximum.

## Public API

`index.ts` exports only what apps need: `calculateScore`, `combinePillars`, `pickFocus`, `levelFor`, `pillarProgress`, `isBuilding`, the check-in and weekly input builders, the quit-plan functions above, `scoringConfigV1` and the input, result, progress and config types. Pillar scorers and math helpers are internal; tests import them directly from `src/`.
