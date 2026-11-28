import { describe, expect, it } from 'vitest'
import { computeSleepCoverage, computeStepsCoverage, coveragePercent } from './coverage'
import type { DailySteps, SleepNight } from './types'

describe('coveragePercent', () => {
  it.each([
    [24, 30, 80],
    [1, 3, 33],
    [2, 3, 67],
    [1, 8, 13],
    [30, 30, 100],
    [0, 30, 0],
  ])('%i of %i is %i%%', (count, total, expected) => {
    expect(coveragePercent(count, total)).toBe(expected)
  })

  it('is 0 for an empty range and clamps out-of-range counts', () => {
    expect(coveragePercent(0, 0)).toBe(0)
    expect(coveragePercent(5, 3)).toBe(100)
    expect(coveragePercent(-1, 3)).toBe(0)
  })
})

describe('computeStepsCoverage', () => {
  const days: DailySteps[] = [
    { date: '2026-11-01', steps: null },
    { date: '2026-11-02', steps: 0 },
    { date: '2026-11-03', steps: 120 },
    { date: '2026-11-04', steps: 499 },
    { date: '2026-11-05', steps: 500 },
    { date: '2026-11-06', steps: 8000 },
  ]

  it('counts days with any steps and days at or above 500', () => {
    expect(computeStepsCoverage(days)).toEqual({
      totalDays: 6,
      daysWithSteps: 4,
      daysAtLeastThreshold: 2,
      threshold: 500,
      percentWithSteps: 67,
      percentAtLeastThreshold: 33,
    })
  })

  it('accepts another threshold', () => {
    expect(computeStepsCoverage(days, 100).daysAtLeastThreshold).toBe(4)
  })

  it('handles no days', () => {
    expect(computeStepsCoverage([])).toMatchObject({ totalDays: 0, percentWithSteps: 0, percentAtLeastThreshold: 0 })
  })
})

describe('computeSleepCoverage', () => {
  const night = (date: string, sessionCount: number): SleepNight => ({
    date,
    sessionCount,
    asleepMinutes: sessionCount * 400,
    inBedMinutes: 0,
    sourceIds: [],
  })

  it('counts nights with at least one session', () => {
    expect(computeSleepCoverage([night('2026-11-01', 1), night('2026-11-02', 0), night('2026-11-03', 2)])).toEqual({
      totalNights: 3,
      nightsWithSleep: 2,
      percentWithSleep: 67,
    })
  })
})
