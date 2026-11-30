/** Public API, math helpers, focus ties and config edge cases (spec sections 3, 9, 10 and 11). */
import { describe, expect, it } from 'vitest'
import * as publicApi from './index'
import { buildPillarResult, calculateScore, combinePillars, pickFocus } from './calculateScore'
import { scoringConfigV1, type ScoringConfig } from './consts/scoringConfig'
import { clamp, lerp, lowerBandPoints, piecewisePoints, upperBandPoints } from './math'
import { baseInput, pillar } from './testing'
import type { PillarId, PillarResult } from './types'

const measuredPillar = (id: PillarId, weight: number, fraction: number | null): PillarResult => ({
  id,
  weight,
  measured: fraction !== null,
  earned: (fraction ?? 0) * weight,
  available: fraction === null ? 0 : weight,
  fraction,
  level: 'good',
  components: [],
  progress: null,
})

describe('public API', () => {
  it('exports the engine and the v1 config from the package entry', () => {
    expect(publicApi.calculateScore).toBe(calculateScore)
    expect(publicApi.combinePillars).toBe(combinePillars)
    expect(publicApi.pickFocus).toBe(pickFocus)
    expect(typeof publicApi.levelFor).toBe('function')
    expect(publicApi.scoringConfigV1.version).toBe('v1')
  })
})

describe('math helpers', () => {
  it('lerp is 0 at or below the start, 1 at or above the end, linear between', () => {
    expect(lerp(-1, 0, 10)).toBe(0)
    expect(lerp(0, 0, 10)).toBe(0)
    expect(lerp(2.5, 0, 10)).toBe(0.25)
    expect(lerp(10, 0, 10)).toBe(1)
    expect(lerp(11, 0, 10)).toBe(1)
  })

  it('clamp keeps a value inside its range', () => {
    expect(clamp(-1, 0, 7)).toBe(0)
    expect(clamp(3, 0, 7)).toBe(3)
    expect(clamp(9, 0, 7)).toBe(7)
  })

  it('upper bands fall through to pointsAbove; an empty table always gives pointsAbove', () => {
    const table = { bands: [{ upTo: 3, inclusive: false, points: 1 }], pointsAbove: 0 }
    expect(upperBandPoints(2, table)).toBe(1)
    expect(upperBandPoints(3, table)).toBe(0)
    expect(upperBandPoints(1, { bands: [], pointsAbove: 0.25 })).toBe(0.25)
  })

  it('lower bands give 0 below the last band', () => {
    expect(lowerBandPoints(-1, [{ atLeast: 0, points: 2 }])).toBe(0)
    expect(lowerBandPoints(0, [{ atLeast: 0, points: 2 }])).toBe(2)
    expect(lowerBandPoints(5, [])).toBe(0)
  })

  it('a piecewise table with no points gives pointsAbove', () => {
    expect(piecewisePoints(10, { points: [], pointsAbove: 1 })).toBe(1)
  })

  it('a piecewise table with one point gives its points at or below it and pointsAbove beyond', () => {
    const table = { points: [{ at: 30, points: 3 }], pointsAbove: 0 }
    expect(piecewisePoints(30, table)).toBe(3)
    expect(piecewisePoints(31, table)).toBe(0)
  })
})

describe('combining pillars', () => {
  it('ignores pillars marked measured without a fraction', () => {
    const pillars = [
      ...(['activity', 'food', 'smokeFree', 'fitness', 'sleep', 'alcohol'] as const).map((id) =>
        measuredPillar(id, 10, 1),
      ),
      { ...measuredPillar('mood', 6, 0), fraction: null },
    ]
    const result = combinePillars(pillars)
    expect(result.measuredCount).toBe(6)
    expect(result.score).toBe(100)
  })

  it('shows no score when measured pillars weigh nothing', () => {
    const pillars = (['activity', 'food', 'smokeFree', 'fitness', 'sleep', 'alcohol'] as const).map((id) =>
      measuredPillar(id, 0, 1),
    )
    expect(combinePillars(pillars).score).toBeNull()
  })

  it('uses minPillarsForScore from the config', () => {
    const config: ScoringConfig = { ...scoringConfigV1, minPillarsForScore: 1 }
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 4 } }, config)
    expect(result.measuredCount).toBe(1)
    expect(result.score).toBe(100)
  })

  it('caps a pillar fraction at 1 if components report more than their maximum', () => {
    const result = buildPillarResult('purpose', 3, [{ id: 'purpose', max: 3, earned: 4 }], scoringConfigV1)
    expect(result.fraction).toBe(1)
  })

  it('a first-day user with no data has no score and 0 of 11 areas measured', () => {
    const result = calculateScore(baseInput)
    expect(result.score).toBeNull()
    expect(result.measuredCount).toBe(0)
    expect(result.totalPillars).toBe(11)
    expect(result.pillars.every((entry) => entry.level === 'notMeasured')).toBe(true)
  })
})

describe('weekly focus (spec section 9)', () => {
  const result = (pillars: PillarResult[]) => combinePillars(pillars)

  it('ties on points to gain go to the higher weight', () => {
    // Both have 6 points to gain: 10 × (1 − 0.4) and 6 × (1 − 0).
    const tied = result([measuredPillar('mood', 6, 0), measuredPillar('fitness', 10, 0.4)])
    expect(pickFocus(tied)).toBe('fitness')
    const reversed = result([measuredPillar('fitness', 10, 0.4), measuredPillar('mood', 6, 0)])
    expect(pickFocus(reversed)).toBe('fitness')
  })

  it('skips unmeasured and dismissed pillars and returns null when nothing is left', () => {
    const pillars = result([measuredPillar('mood', 6, 0), measuredPillar('body', 6, null)])
    expect(pickFocus(pillars)).toBe('mood')
    expect(pickFocus(pillars, ['mood'])).toBeNull()
    expect(pickFocus(calculateScore(baseInput))).toBeNull()
  })

  it('never picks a pillar at full points over one with points to gain', () => {
    const scored = calculateScore({
      ...baseInput,
      tobacco: { status: 'never', smokingAtHome: false },
      purpose: { avgAnswer: 1 },
    })
    expect(pillar(scored, 'smokeFree').fraction).toBe(1)
    expect(pickFocus(scored)).toBe('purpose')
  })
})
