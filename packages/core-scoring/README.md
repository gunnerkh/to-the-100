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

For daily check-ins the windows are applied here, not in the app: `foodFromCheckIns`, `alcoholFromCheckIns`, `moodFromCheckIns`, `restedFromCheckIns` and `smokingDaysFromCheckIns` take one `CheckInDay` per local day (oldest first, ending today) and use `config.windows`. A `null` answer is "not answered" and is never read as 0 or "no"; a food day counts only when both food questions were answered.

The engine applies everything else: component rules, the 12-month rule for health numbers, missing-data handling, levels, the overall score and focus selection.

## Config

All weights, thresholds and tables are in `src/consts/scoringConfig.ts` (`scoringConfigV1`). Change values there, bump `version`, and keep the spec in sync. Values marked provisional in the spec still need clinical-advisor sign-off.

## Tests

```bash
pnpm --filter @tothe100/core-scoring test
```

Covers the 12 test cases in spec section 12 plus missing-data, level, health-number, focus, input-clamping and strength-weeks rules. `src/consts/scoringConfig.test.ts` checks config integrity: component maxima add up to each pillar weight, weights add up to 100, and point tables top out at their component maximum.

## Public API

`index.ts` exports only what apps need: `calculateScore`, `combinePillars`, `pickFocus`, `levelFor`, `scoringConfigV1` and the input, result and config types. Pillar scorers and math helpers are internal; tests import them directly from `src/`.
