/**
 * Property tests (fast-check) for focus days: docs/qa/focus-days-test-plan.md section 4.7, items 1 to 6 (RF-37, M-08).
 * Hirao's `focusDays.test.ts` holds the examples; these check the rules for any week, rows and clock.
 *
 * Runs use a fixed seed so CI is deterministic. To explore further locally:
 *   FC_SEED=$RANDOM FC_RUNS=20000 pnpm --filter @tothe100/core-scoring exec vitest run src/focusDays.properties.test.ts
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import {
  automaticFocusDays,
  countedFocusDays,
  focusCountsFrom,
  focusDaysToUndo,
  focusDayView,
  focusProgress,
  markableFocusDays,
  markFocusDay,
  undoableFocusDays,
  type FocusCheck,
  type FocusClock,
  type FocusDay,
  type FocusDayMeasures,
  type FocusWeek,
} from './focusDays'
import { baseInput } from './testing'
import type { ScoringInput } from './types'

// Read env vars without depending on @types/node (this package has no Node types).
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const runs = Number(env.FC_RUNS ?? 500)
const seed = env.FC_SEED === undefined ? 20261217 : Number(env.FC_SEED)
const params = { numRuns: runs, seed }

const millisecondsPerDay = 24 * 60 * 60 * 1000
const addDays = (day: string, count: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * millisecondsPerDay).toISOString().slice(0, 10)
const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / millisecondsPerDay)

/** Check-in days of this focus's counting range, oldest first (empty when a change starts after the last day). */
const rangeDays = (week: FocusWeek): string[] => {
  // Written out here, not taken from `focusCountsFrom`, so a broken mid-week change (K2) can't agree with itself.
  const from = week.countsFrom !== null && week.countsFrom > week.weekStart ? week.countsFrom : week.weekStart
  expect(focusCountsFrom(week)).toBe(from)
  const length = daysBetween(from, week.lastDay) + 1
  return Array.from({ length: Math.max(0, length) }, (_, index) => addDays(from, index))
}
const inRange = (week: FocusWeek, day: string): boolean => rangeDays(week).includes(day)

const otherAction = 'food.fruitSnack'

/** A focus week of 4 to 10 days (H8), across year and month ends, with or without a mid-week change (K2). */
const weekArb: fc.Arbitrary<FocusWeek> = fc
  .record({
    startOffset: fc.integer({ min: 0, max: 800 }),
    length: fc.integer({ min: 4, max: 10 }),
    changeOffset: fc.option(fc.integer({ min: -2, max: 11 }), { nil: null }),
    action: fc.constantFrom('activity.walkAfterDinner', 'activity.steps', 'smokeFree.smokeFreeHome'),
    targetDays: fc.integer({ min: 1, max: 7 }),
  })
  .map(({ startOffset, length, changeOffset, action, targetDays }) => {
    const weekStart = addDays('2026-01-01', startOffset)
    return {
      weekStart,
      lastDay: addDays(weekStart, length - 1),
      action,
      countsFrom: changeOffset === null ? null : addDays(weekStart, changeOffset),
      targetDays,
    }
  })

/** Rows around the week: this focus, an earlier action, another week; days before, inside and after the range. */
const rowsArb = (week: FocusWeek): fc.Arbitrary<FocusDay[]> =>
  fc.array(
    fc
      .record({
        dayOffset: fc.integer({ min: -3, max: 13 }),
        markedLater: fc.integer({ min: 0, max: 2 }),
        source: fc.constantFrom<FocusDay['source']>('tap', 'automatic'),
        sameWeek: fc.boolean(),
        sameAction: fc.boolean(),
      })
      .map(({ dayOffset, markedLater, source, sameWeek, sameAction }) => {
        const day = addDays(week.weekStart, dayOffset)
        return {
          weekStart: sameWeek ? week.weekStart : addDays(week.weekStart, -7),
          day,
          action: sameAction ? week.action : otherAction,
          source,
          markedOn: source === 'automatic' ? day : addDays(day, markedLater),
        }
      }),
    { maxLength: 25 },
  ).map((rows) => rows.map((entry, index) => ({ id: `row-${index}`, ...entry })))

const clockArb = (week: FocusWeek): fc.Arbitrary<FocusClock> =>
  fc.record({
    today: fc.integer({ min: -2, max: 12 }).map((offset) => addDays(week.weekStart, offset)),
    inMorningWindow: fc.boolean(),
  })

const measuresArb = (week: FocusWeek): fc.Arbitrary<FocusDayMeasures[]> =>
  fc.array(
    fc.record({
      day: fc.integer({ min: -3, max: 13 }).map((offset) => addDays(week.weekStart, offset)),
      steps: fc.option(fc.integer({ min: 0, max: 20000 }), { nil: null }),
      walkMinutes: fc.option(fc.integer({ min: 0, max: 120 }), { nil: undefined }),
      sleepHours: fc.option(fc.double({ min: 0, max: 14, noNaN: true }), { nil: null }),
    }),
    { maxLength: 15 },
  )

const checkArb: fc.Arbitrary<FocusCheck> = fc.constantFrom<FocusCheck>(
  { type: 'tap' },
  { type: 'automatic', measure: { kind: 'steps', atLeast: 7000 } },
  { type: 'automatic', measure: { kind: 'walkMinutes', atLeast: 20 } },
  { type: 'automatic', measure: { kind: 'sleepHours', atLeast: 7, atMost: 9 } },
)

/** Everything one render or one Health import needs. */
const scenarioArb = weekArb.chain((week) =>
  fc.record({
    week: fc.constant(week),
    rows: rowsArb(week),
    clock: clockArb(week),
    measures: measuresArb(week),
    check: checkArb,
  }),
)

const sameSet = (a: readonly string[], b: readonly string[]): void => expect([...a].sort()).toEqual([...b].sort())

describe('focus days properties (focus-days test plan 4.7)', () => {
  it('1. done is the number of distinct counted days in the range, and 0 <= done <= days in range <= 10 (FD-O6)', async () => {
    await fc.assert(
      fc.property(scenarioArb, ({ week, rows }) => {
        const expectedDays = new Set(
          rows
            .filter((entry) => entry.weekStart === week.weekStart && entry.action === week.action && inRange(week, entry.day))
            .map((entry) => entry.day),
        )
        const { done, target, reached } = focusProgress(week, rows)
        expect(done).toBe(expectedDays.size)
        sameSet(countedFocusDays(week, rows), [...expectedDays])
        expect(done).toBeGreaterThanOrEqual(0)
        expect(done).toBeLessThanOrEqual(rangeDays(week).length)
        expect(rangeDays(week).length).toBeLessThanOrEqual(10)
        expect(target).toBe(week.targetDays)
        expect(reached).toBe(done >= week.targetDays)
      }),
      params,
    )
  })

  it('2. the same row twice, or the same day from another phone, gives the same done', async () => {
    await fc.assert(
      fc.property(
        scenarioArb.chain((scenario) =>
          fc.record({
            scenario: fc.constant(scenario),
            copies: fc.array(fc.nat(), { maxLength: 6 }),
            otherPhone: fc.record({ source: fc.constantFrom<FocusDay['source']>('tap', 'automatic'), markedLater: fc.nat(1) }),
          }),
        ),
        ({ scenario: { week, rows, clock }, copies, otherPhone }) => {
          if (rows.length === 0) return
          const repeated = copies.map((index) => rows[index % rows.length] as FocusDay)
          // Another phone marked the same day: a new id, maybe the other source, maybe marked a day later.
          const fromOtherPhone = repeated.map((entry, index) => ({
            ...entry,
            id: `other-phone-${index}`,
            source: otherPhone.source,
            markedOn: otherPhone.source === 'automatic' ? entry.day : addDays(entry.day, otherPhone.markedLater),
          }))
          const before = focusProgress(week, rows)
          expect(focusProgress(week, [...rows, ...repeated])).toEqual(before)
          expect(focusProgress(week, [...rows, ...fromOtherPhone])).toEqual(before)
          expect(countedFocusDays(week, [...rows, ...repeated, ...fromOtherPhone])).toEqual(countedFocusDays(week, rows))
          // The same row twice changes nothing on the screen either.
          expect(focusDayView(week, [...rows, ...repeated], clock)).toEqual(focusDayView(week, rows, clock))
        },
      ),
      params,
    )
  })

  it('3. row order changes neither countedFocusDays nor focusDayView', async () => {
    await fc.assert(
      fc.property(
        scenarioArb.chain((scenario) => fc.record({ scenario: fc.constant(scenario), order: fc.shuffledSubarray(scenario.rows, { minLength: scenario.rows.length }) })),
        ({ scenario: { week, rows, clock }, order }) => {
          expect(countedFocusDays(week, order)).toEqual(countedFocusDays(week, rows))
          expect(focusDayView(week, order, clock)).toEqual(focusDayView(week, rows, clock))
          expect(focusDayView(week, [...rows].reverse(), clock)).toEqual(focusDayView(week, rows, clock))
        },
      ),
      params,
    )
  })

  it('4. automaticFocusDays and markFocusDay never return a day outside the range or after today', async () => {
    await fc.assert(
      fc.property(
        scenarioArb.chain((scenario) =>
          fc.record({ scenario: fc.constant(scenario), tapOffset: fc.integer({ min: -4, max: 13 }) }),
        ),
        ({ scenario: { week, rows, clock, measures, check }, tapOffset }) => {
          for (const added of automaticFocusDays(week, check, measures, rows, clock)) {
            expect(inRange(week, added.day)).toBe(true)
            expect(added.day <= clock.today).toBe(true)
            expect(added).toMatchObject({ weekStart: week.weekStart, action: week.action, source: 'automatic', markedOn: added.day })
          }
          const tapped = markFocusDay(week, rows, addDays(week.weekStart, tapOffset), clock)
          if (tapped !== null) {
            expect(inRange(week, tapped.day)).toBe(true)
            expect(tapped.day <= clock.today).toBe(true)
            // Today, or yesterday only in the morning window (K6).
            const yesterday = addDays(clock.today, -1)
            expect(tapped.day === clock.today || (clock.inMorningWindow && tapped.day === yesterday)).toBe(true)
            expect(tapped).toMatchObject({ weekStart: week.weekStart, action: week.action, source: 'tap', markedOn: clock.today })
          }
          for (const day of markableFocusDays(week, rows, clock)) {
            expect(inRange(week, day)).toBe(true)
            expect(day <= clock.today).toBe(true)
          }
          // Undo never reaches a day before yesterday, nor yesterday from 12:00 (T-SP1).
          for (const day of undoableFocusDays(week, rows, clock)) {
            expect(day === clock.today || (clock.inMorningWindow && day === addDays(clock.today, -1))).toBe(true)
          }
        },
      ),
      params,
    )
  })

  // FD-S1: focusDays.ts never reads or returns a ScoringInput or ScoreResult. Two halves: every focus function leaves
  // its inputs alone and returns only focus fields, and the score of a day is the same whatever focus rows sit with it.
  const scoringInputs: ScoringInput[] = [
    baseInput,
    {
      ...baseInput,
      ageYears: 67,
      sex: 'male',
      tobacco: { status: 'current', smokingAtHome: true, smokingDaysLast7: 3 },
      food: { loggedDays: 5, avgGoodGroups: 3, avgLimitGroups: 1 },
      activity: { stepDays: 6, avgDailySteps: 7400, activeMinutesWeek: 120 },
      sleep: { nights: 5, avgHours: 7.2, midpointSdMinutes: 35 },
      purpose: { avgAnswer: 3 },
    },
  ]

  const deepFreeze = <T>(value: T): T => {
    if (value !== null && typeof value === 'object') {
      Object.values(value as object).forEach(deepFreeze)
      Object.freeze(value)
    }
    return value
  }

  it('5. the score never depends on the focus rows (FD-S1)', async () => {
    await fc.assert(
      fc.property(
        scenarioArb,
        fc.constantFrom(...scoringInputs),
        ({ week, rows, clock, measures, check }, input) => {
          const scoreBefore = calculateScore(input)
          deepFreeze({ week, rows, clock, measures, check, input })
          const view = focusDayView(week, rows, clock)
          expect(Object.keys(view).sort()).toEqual(['countedDays', 'done', 'markableDays', 'reached', 'target', 'undoableDays'])
          automaticFocusDays(week, check, measures, rows, clock)
          for (const day of view.undoableDays) focusDaysToUndo(week, rows, day, clock)
          for (const day of view.markableDays) markFocusDay(week, rows, day, clock)
          // Rows riding along on the input (as a careless caller might pass them) change nothing.
          const withRows = { ...input, focusDays: rows, focus: week, focusProgress: view } as unknown as ScoringInput
          expect(calculateScore(withRows)).toEqual(scoreBefore)
          expect(calculateScore(input)).toEqual(scoreBefore)
        },
      ),
      { ...params, numRuns: Math.min(runs, 200) },
    )
  })

  it('6. automaticFocusDays only adds: never a day that already has an automatic row of this focus', async () => {
    await fc.assert(
      fc.property(scenarioArb, ({ week, rows, clock, measures, check }) => {
        const added = automaticFocusDays(week, check, measures, rows, clock)
        const automaticAlready = new Set(
          rows
            .filter((entry) => entry.weekStart === week.weekStart && entry.action === week.action && entry.source === 'automatic')
            .map((entry) => entry.day),
        )
        for (const entry of added) expect(automaticAlready.has(entry.day)).toBe(false)
        expect(new Set(added.map((entry) => entry.day)).size).toBe(added.length)
        // Running the import again with its own rows added gives nothing more, and nothing counted is lost.
        const afterImport = [...rows, ...added.map((entry, index) => ({ ...entry, id: `auto-${index}` }))]
        expect(automaticFocusDays(week, check, measures, afterImport, clock)).toEqual([])
        const countedBefore = countedFocusDays(week, rows)
        const countedAfter = countedFocusDays(week, afterImport)
        for (const day of countedBefore) expect(countedAfter).toContain(day)
      }),
      params,
    )
  })
})
