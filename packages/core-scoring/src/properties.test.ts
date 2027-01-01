/**
 * Property-based tests (fast-check) for invariants in scoring spec sections 1, 3 and 6.
 *
 * Runs use a fixed seed so CI is deterministic. To explore further locally:
 *   FC_SEED=$RANDOM FC_RUNS=20000 pnpm --filter @tothe100/core-scoring exec vitest run src/properties.test.ts
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { calculateScore, pillarOrder } from './calculateScore'
import { scoringConfigV1 } from './consts/scoringConfig'
import { isBuilding, pillarProgress } from './progress'
import type { ClosePeopleAnswer, HealthNumberInput, PillarId, ScoringInput } from './types'

// Read env vars without depending on @types/node (this package has no Node types).
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const runs = Number(env.FC_RUNS ?? 500)
const seed = env.FC_SEED === undefined ? 20261128 : Number(env.FC_SEED)
const params = { numRuns: runs, seed }

/** Finite numbers well outside every valid range, plus the exact band edges used by the config. */
const anyNumber = (min: number, max: number) =>
  fc.oneof(
    fc.double({ min, max, noNaN: true, noDefaultInfinity: true }),
    fc.integer({ min: Math.ceil(min), max: Math.floor(max) }),
    fc.constantFrom(0, 0.45, 0.5, 0.6, 1, 2, 3, 4, 5, 6, 7, 8, 9, 18.5, 22, 25, 30, 35, 60, 65, 90, 150, 365, 366),
  )
/** Finite numbers strictly inside [min, max] (no extra edge values). */
const within = (min: number, max: number) => fc.double({ min, max, noNaN: true, noDefaultInfinity: true })
const maybe = <T>(arb: fc.Arbitrary<T>) => fc.option(arb, { nil: null })
const optional = <T>(arb: fc.Arbitrary<T>) => fc.option(arb, { nil: undefined })
const count = (max: number) => fc.integer({ min: 0, max })

const healthNumber: fc.Arbitrary<HealthNumberInput> = fc.record({
  measuredDaysAgo: anyNumber(-10, 800),
  inTargetRange: fc.constantFrom('yes', 'no', 'notSure'),
})

const closePeople = fc.constantFrom<ClosePeopleAnswer>('0', '1-2', '3-5', '6+')

const pillarInputs = {
  activity: fc.record({
    stepDays: count(7),
    avgDailySteps: maybe(anyNumber(-1000, 40000)),
    activeMinutesWeek: maybe(anyNumber(-100, 2000)),
    sittingHoursPerDay: maybe(anyNumber(-5, 40)),
    tvHoursPerDay: maybe(anyNumber(-5, 40)),
  }),
  // As `foodFromCheckIns` gives it: averages with a logged day, none without. The last one never comes from there: a count
  // of 0 isn't measured, whatever the averages say.
  food: fc.oneof(
    fc.record({ loggedDays: fc.integer({ min: 1, max: 7 }), avgGoodGroups: anyNumber(-2, 10), avgLimitGroups: anyNumber(-2, 8), carriedDaysLeft: optional(count(14)) }),
    fc.record({ loggedDays: fc.constant(0), avgGoodGroups: fc.constant(null), avgLimitGroups: fc.constant(null), hasEarlierAnswers: optional(fc.boolean()) }),
    fc.record({ loggedDays: fc.constant(0), avgGoodGroups: anyNumber(-2, 10), avgLimitGroups: anyNumber(-2, 8) }),
  ),
  tobacco: fc.record({
    status: fc.constantFrom('never', 'formerSmoker', 'vapeOnly', 'current'),
    yearsSinceQuit: maybe(anyNumber(-5, 80)),
    smokingAtHome: fc.boolean(),
    smokingDaysLast7: maybe(anyNumber(-3, 14)),
  }),
  fitness: fc.record({
    vo2maxPercentile: maybe(anyNumber(-50, 200)),
    vo2maxSource: optional(fc.constantFrom('measured', 'estimate')),
    strengthDaysPerWeek: maybe(anyNumber(-3, 14)),
    weeksAnswered: count(4),
  }),
  healthNumbers: fc.record({
    bloodPressure: maybe(healthNumber),
    bloodSugar: maybe(healthNumber),
    cholesterol: maybe(healthNumber),
    bloodSugarLeftOut: fc.boolean(),
  }),
  sleep: fc.record({
    nights: count(7),
    avgHours: anyNumber(-5, 30),
    midpointSdMinutes: maybe(anyNumber(-60, 400)),
    regularityTrusted: optional(fc.boolean()),
    restedAnswers: optional(count(7)),
    avgRested: maybe(anyNumber(-3, 10)),
  }),
  familyFriends: fc.record({
    weeksAnswered: count(4),
    socialDaysAvg: maybe(anyNumber(-3, 14)),
    closePeople: maybe(closePeople),
    inGroup: maybe(fc.boolean()),
  }),
  alcohol: fc.record({
    nonDrinker: fc.boolean(),
    daysAnswered: count(7),
    totalDrinks7d: anyNumber(-10, 100),
    maxDrinksOneDay: anyNumber(-5, 30),
  }),
  body: fc.record({ bmi: maybe(anyNumber(-10, 80)), waistToHeight: maybe(anyNumber(-1, 2)) }),
  mood: fc.record({
    taps30d: count(30),
    avgMood: maybe(anyNumber(-3, 12)),
    who5Raw: maybe(anyNumber(-10, 60)),
    practiceDaysPerWeek: maybe(anyNumber(-3, 14)),
  }),
  purpose: fc.record({ avgAnswer: maybe(anyNumber(-3, 10)) }),
} satisfies { [K in keyof ScoringInput]?: fc.Arbitrary<unknown> }

type PillarInputKey = keyof typeof pillarInputs

const scoringInput: fc.Arbitrary<ScoringInput> = fc.record(
  {
    ageYears: fc.option(fc.integer({ min: 18, max: 110 }), { nil: null }),
    sex: fc.constantFrom('female', 'male', 'unspecified'),
    country: fc.constantFrom('AZ', 'JP', 'default', 'GB'),
    wheelchair: fc.constantFrom(true, false, null),
    ...pillarInputs,
  },
  { requiredKeys: ['ageYears', 'sex', 'country', 'wheelchair'] },
) as fc.Arbitrary<ScoringInput>

/**
 * Input for each pillar that can never make it measured (spec section 5 minimums, missing required component).
 * Smoke-free is left out: any tobacco answer measures it, and no answer is the same as leaving it out.
 */
type UnmeasurableKey = Exclude<PillarInputKey, 'tobacco'>
const unmeasuredInputs: { [K in UnmeasurableKey]: fc.Arbitrary<NonNullable<ScoringInput[K]>> } = {
  activity: fc.record({
    stepDays: count(3),
    avgDailySteps: maybe(within(0, 20000)),
    activeMinutesWeek: maybe(within(0, 300)),
    sittingHoursPerDay: maybe(within(0, 24)),
    tvHoursPerDay: maybe(within(0, 24)),
  }),
  food: fc.record({ loggedDays: count(2), avgGoodGroups: within(0, 7), avgLimitGroups: within(0, 5) }),
  fitness: fc.record({
    vo2maxPercentile: fc.constant(null),
    strengthDaysPerWeek: maybe(within(0, 7)),
    weeksAnswered: count(1),
  }),
  healthNumbers: fc.record({
    bloodPressure: maybe(fc.record({ measuredDaysAgo: within(366, 800), inTargetRange: fc.constant('yes' as const) })),
    bloodSugar: maybe(healthNumber), // never scored when left out (HN8, spec test 19)
    cholesterol: fc.constant(null),
    bloodSugarLeftOut: fc.constant(true),
  }),
  sleep: fc.record({
    nights: count(3),
    avgHours: within(0, 12),
    midpointSdMinutes: maybe(within(0, 120)),
    restedAnswers: count(7),
    avgRested: maybe(within(1, 5)),
  }),
  familyFriends: fc.record({
    weeksAnswered: count(1),
    socialDaysAvg: maybe(within(0, 7)),
    closePeople: fc.constant(null),
    inGroup: maybe(fc.boolean()),
  }),
  alcohol: fc.record({
    nonDrinker: fc.constant(false),
    daysAnswered: count(3),
    totalDrinks7d: within(0, 40),
    maxDrinksOneDay: within(0, 10),
  }),
  body: fc.record({ bmi: fc.constant(null), waistToHeight: fc.constant(null) }),
  mood: fc.record({
    taps30d: count(7),
    avgMood: maybe(within(1, 5)),
    who5Raw: fc.constant(null),
    practiceDaysPerWeek: maybe(within(0, 7)),
  }),
  purpose: fc.record({ avgAnswer: fc.constant(null) }),
}

const pillarIdFor: Record<PillarInputKey, PillarId> = {
  activity: 'activity',
  food: 'food',
  tobacco: 'smokeFree',
  fitness: 'fitness',
  healthNumbers: 'healthNumbers',
  sleep: 'sleep',
  familyFriends: 'familyFriends',
  alcohol: 'alcohol',
  body: 'body',
  mood: 'mood',
  purpose: 'purpose',
}

const isTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6

describe('score invariants (property-based)', () => {
  it('the score is always null or a whole number from 0 to 100', async () => {
    await fc.assert(
      fc.property(scoringInput, (input) => {
        const { score, measuredCount } = calculateScore(input)
        if (score === null) {
          expect(measuredCount).toBeLessThan(scoringConfigV1.minPillarsForScore)
          return
        }
        expect(measuredCount).toBeGreaterThanOrEqual(scoringConfigV1.minPillarsForScore)
        expect(Number.isInteger(score)).toBe(true)
        expect(score).toBeGreaterThanOrEqual(0)
        expect(score).toBeLessThanOrEqual(100)
      }),
      params,
    )
  })

  it('every pillar fraction is null or between 0 and 1, and matches its level', async () => {
    await fc.assert(
      fc.property(scoringInput, (input) => {
        const result = calculateScore(input)
        expect(result.pillars.map((entry) => entry.id)).toEqual(pillarOrder)
        expect(result.totalPillars).toBe(11)
        for (const entry of result.pillars) {
          expect(entry.weight).toBe(scoringConfigV1.weights[entry.id])
          if (entry.fraction === null) {
            expect(entry.measured).toBe(false)
            expect(entry.level).toBe('notMeasured')
            expect(entry.earned).toBe(0)
            expect(entry.available).toBe(0)
            continue
          }
          expect(entry.measured).toBe(true)
          expect(entry.level).not.toBe('notMeasured')
          expect(entry.fraction).toBeGreaterThanOrEqual(0)
          expect(entry.fraction).toBeLessThanOrEqual(1)
          expect(isTwoDecimals(entry.fraction)).toBe(true)
          expect(entry.available).toBeGreaterThan(0)
          expect(entry.available).toBeLessThanOrEqual(entry.weight)
          expect(entry.earned).toBeLessThanOrEqual(entry.available)
        }
      }),
      params,
    )
  })

  it('every component earned is null or between 0 and its maximum, kept to 2 decimals', async () => {
    await fc.assert(
      fc.property(scoringInput, (input) => {
        for (const entry of calculateScore(input).pillars) {
          const maxima: Record<string, number> = scoringConfigV1.components[entry.id]
          for (const part of entry.components) {
            expect(part.max).toBeLessThanOrEqual(maxima[part.id] ?? Number.NaN)
            if (part.earned === null) continue
            expect(part.earned).toBeGreaterThanOrEqual(0)
            expect(part.earned).toBeLessThanOrEqual(part.max)
            expect(isTwoDecimals(part.earned)).toBe(true)
          }
        }
      }),
      params,
    )
  })

  it('adding an unmeasured pillar never changes the score or the other pillars', async () => {
    const keys = Object.keys(unmeasuredInputs) as UnmeasurableKey[]
    const scenario = fc
      .tuple(scoringInput, fc.constantFrom(...keys))
      .chain(([input, key]) => (unmeasuredInputs[key] as fc.Arbitrary<unknown>).map((extra) => ({ input, key, extra })))

    await fc.assert(
      fc.property(scenario, ({ input, key, extra }) => {
        const { [key]: _removed, ...without } = input
        const before = calculateScore(without as ScoringInput)
        const after = calculateScore({ ...without, [key]: extra } as ScoringInput)

        expect(after.score).toBe(before.score)
        expect(after.measuredCount).toBe(before.measuredCount)
        const id = pillarIdFor[key]
        expect(after.pillars.find((entry) => entry.id === id)?.measured).toBe(false)
        const others = (result: typeof after) => result.pillars.filter((entry) => entry.id !== id)
        expect(others(after)).toEqual(others(before))
      }),
      params,
    )
  })

  it('Building and the progress count never disagree: have >= need exactly when measured', async () => {
    const oneAnswerPillars: PillarId[] = ['smokeFree', 'healthNumbers', 'body', 'purpose']
    await fc.assert(
      fc.property(scoringInput, (input) => {
        for (const entry of calculateScore(input).pillars) {
          const { progress } = entry
          expect(progress).toEqual(pillarProgress(entry.id, input))
          if (oneAnswerPillars.includes(entry.id)) expect(progress).toBeNull()
          if (progress === null) {
            expect(isBuilding(entry)).toBe(false)
            continue
          }
          expect(progress.have).toBeGreaterThanOrEqual(0)
          expect(progress.have >= progress.need).toBe(entry.measured)
          expect(isBuilding(entry)).toBe((progress.have > 0 || progress.hasEarlierAnswers === true) && progress.have < progress.need)
        }
      }),
      params,
    )
  })

  it('6.5 (RF-193): readings answered "No" or "Not sure" change nothing, whatever else is measured', async () => {
    const notYes = fc.record({ measuredDaysAgo: anyNumber(0, 800), inTargetRange: fc.constantFrom('no' as const, 'notSure' as const) })
    await fc.assert(
      fc.property(scoringInput, fc.constantFrom('bloodPressure' as const, 'bloodSugar' as const, 'cholesterol' as const), notYes, (input, number, reading) => {
        const without = { ...input, healthNumbers: { ...input.healthNumbers, [number]: null } }
        const added = { ...input, healthNumbers: { ...input.healthNumbers, [number]: reading } }
        expect(calculateScore(added)).toEqual(calculateScore(without))
      }),
      params,
    )
  })

  it('6.1: Activity and the score with active minutes are never below the same day without them', async () => {
    await fc.assert(
      fc.property(scoringInput, pillarInputs.activity, anyNumber(-100, 400), (input, activity, activeMinutesWeek) => {
        const activityOf = (minutes: number | null) => {
          const result = calculateScore({ ...input, activity: { ...activity, activeMinutesWeek: minutes } })
          return { score: result.score, pillar: result.pillars.find(({ id }) => id === 'activity') }
        }
        const withMinutes = activityOf(activeMinutesWeek)
        const without = activityOf(null)
        expect(withMinutes.pillar?.measured).toBe(without.pillar?.measured)
        expect(withMinutes.pillar?.fraction ?? 0).toBeGreaterThanOrEqual(without.pillar?.fraction ?? 0)
        expect(withMinutes.score ?? 0).toBeGreaterThanOrEqual(without.score ?? 0)
      }),
      { numRuns: 3000 },
    )
  })

  it('is deterministic: the same input always gives the same result', async () => {
    await fc.assert(
      fc.property(scoringInput, (input) => {
        expect(calculateScore(structuredClone(input))).toEqual(calculateScore(input))
      }),
      params,
    )
  })
})
