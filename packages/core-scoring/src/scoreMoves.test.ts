import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { combinePillars, pillarOrder } from './calculateScore'
import { pillarChanges, scoreMoves, type PillarFractionMap } from './scoreMoves'
import type { PillarId, PillarResult, ScoreResult } from './types'

// docs/design/why-score-moved.md 3.1-3.4 (Hirao, #425).

const pillarResult = (id: PillarId, weight: number, fraction: number | null): PillarResult => ({
  id,
  weight,
  measured: fraction !== null,
  earned: 0,
  available: weight,
  fraction,
  level: 'good',
  components: [],
  progress: null,
})

type Today = Partial<Record<PillarId, { weight: number; fraction: number | null }>>

const today = (pillars: Today): ScoreResult =>
  combinePillars(pillarOrder.flatMap((id) => (pillars[id] ? [pillarResult(id, pillars[id].weight, pillars[id].fraction)] : [])))

// W = 100: the six pillars below weigh 15 + 15 + 13 + 10 + 8 + 39.
const filler = { weight: 39, fraction: 0.5 }
const base: Today = {
  activity: { weight: 15, fraction: 0.6 },
  food: { weight: 15, fraction: 0.5 },
  smokeFree: { weight: 13, fraction: 0.5 },
  fitness: { weight: 10, fraction: 0.5 },
  sleep: { weight: 8, fraction: 0.5 },
  purpose: filler,
}
const fractionsOf = (pillars: Today): PillarFractionMap =>
  Object.fromEntries(Object.entries(pillars).flatMap(([id, entry]) => (entry && entry.fraction !== null ? [[id, entry.fraction]] : [])))

const pointsOf = (result: ScoreResult, lastWeek: PillarFractionMap) =>
  Object.fromEntries(scoreMoves(result, lastWeek).moves.map((move) => [move.pillarId, move.points]))

describe('scoreMoves: Hirao\'s vectors (W = 100)', () => {
  it('Activity w15 0.60 -> 0.70 is 2 higher', () => {
    expect(pointsOf(today({ ...base, activity: { weight: 15, fraction: 0.7 } }), fractionsOf(base))).toEqual({ activity: 2 })
  })

  it('Sleep w8 0.50 -> 0.44 is no move (2 x 48 = 96, under W)', () => {
    expect(scoreMoves(today({ ...base, sleep: { weight: 8, fraction: 0.44 } }), fractionsOf(base)).moves).toEqual([])
  })

  it('Fitness w10 0.50 -> 0.55 is 1 higher, and 0.55 -> 0.50 is 1 lower (half away from zero)', () => {
    const higher = { ...base, fitness: { weight: 10, fraction: 0.55 } }
    expect(pointsOf(today(higher), fractionsOf(base))).toEqual({ fitness: 1 })
    expect(pointsOf(today(base), fractionsOf(higher))).toEqual({ fitness: -1 })
  })

  it('never returns 0 or -0', () => {
    const lastWeek = fractionsOf({ ...base, sleep: { weight: 8, fraction: 0.5 }, activity: { weight: 15, fraction: 0.61 } })
    expect(scoreMoves(today(base), lastWeek).moves).toEqual([])
    for (const move of scoreMoves(today({ ...base, fitness: { weight: 10, fraction: 0.4 } }), fractionsOf(base)).moves) {
      expect(move.points).not.toBe(0)
      expect(Object.is(move.points, -0)).toBe(false)
    }
  })
})

describe('scoreMoves: added and paused', () => {
  it('lists the pillars measured today and not last week, and the other way round, in config order, with no number', () => {
    const now: Today = { ...base, mood: { weight: 5, fraction: 0.2 }, healthNumbers: { weight: 12, fraction: 0.9 } }
    const lastWeek = fractionsOf({ ...base, body: { weight: 9, fraction: 0.4 }, alcohol: { weight: 8, fraction: 0.7 } })
    const result = scoreMoves(today(now), lastWeek)
    expect(result.added).toEqual(['healthNumbers', 'mood'])
    expect(result.paused).toEqual(['alcohol', 'body'])
    expect(result.moves).toEqual([])
  })

  it('counts a pillar at 0 as measured, never added or paused', () => {
    const now = { ...base, sleep: { weight: 8, fraction: 0 } }
    const result = scoreMoves(today(now), fractionsOf(now))
    expect(result).toEqual({ added: [], paused: [], moves: [] })
  })

  it('treats a pillar measured with a null fraction as not measured', () => {
    const now = today(base)
    const odd = { ...now, pillars: now.pillars.map((entry) => (entry.id === 'sleep' ? { ...entry, measured: true, fraction: null } : entry)) }
    expect(scoreMoves(odd, fractionsOf(base)).paused).toEqual(['sleep'])
  })

  it('uses only the weights measured today: an added pillar shrinks every other move', () => {
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.7 }, healthNumbers: { weight: 50, fraction: 0.5 } }
    // n = 150, W = 150: exactly 1 point, not 2.
    expect(pointsOf(today(now), fractionsOf(base))).toEqual({ activity: 1 })
  })

  it('a paused pillar never grows the denominator: last week\'s weights are not used', () => {
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.7 }, healthNumbers: { weight: 50, fraction: null } }
    const lastWeek = { ...fractionsOf(base), healthNumbers: 0.5 }
    // n = 150, W = 100 (today): 2 points, not 1 (W = 150 with last week's healthNumbers).
    expect(scoreMoves(today(now), lastWeek)).toEqual({ added: [], paused: ['healthNumbers'], moves: [{ pillarId: 'activity', points: 2 }] })
  })

  it('an empty last week: everything measured today is added, nothing moved', () => {
    const result = scoreMoves(today(base), {})
    expect(result.added).toEqual(['activity', 'food', 'smokeFree', 'fitness', 'sleep', 'purpose'])
    expect(result.paused).toEqual([])
    expect(result.moves).toEqual([])
  })

  it('nothing measured today: everything last week is paused, nothing moved', () => {
    expect(scoreMoves(today({}), fractionsOf(base))).toEqual({
      added: [],
      paused: ['activity', 'food', 'smokeFree', 'fitness', 'sleep', 'purpose'],
      moves: [],
    })
  })

  it('no moves when the pillars measured in both weeks weigh nothing (no division by zero)', () => {
    const now: Today = { activity: { weight: 0, fraction: 0.9 } }
    expect(scoreMoves(today(now), { activity: 0.1 }).moves).toEqual([])
  })
})

describe('scoreMoves: order', () => {
  it('biggest |n| first, whatever the sign', () => {
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.7 }, sleep: { weight: 8, fraction: 0.2 } }
    // activity n = 150, sleep n = -240.
    expect(scoreMoves(today(now), fractionsOf(base)).moves).toEqual([
      { pillarId: 'sleep', points: -2 },
      { pillarId: 'activity', points: 2 },
    ])
  })

  it('equal |n|: the bigger weight first', () => {
    // fitness w10 +0.12 -> n = 120; activity w15 -0.08 -> n = -120.
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.52 }, fitness: { weight: 10, fraction: 0.62 } }
    expect(scoreMoves(today(now), fractionsOf(base)).moves.map((move) => move.pillarId)).toEqual(['activity', 'fitness'])
  })

  it('equal |n| and weight: config order', () => {
    // activity and food both w15, both n = 150 in opposite directions.
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.7 }, food: { weight: 15, fraction: 0.4 } }
    expect(scoreMoves(today(now), fractionsOf(base)).moves).toEqual([
      { pillarId: 'activity', points: 2 },
      { pillarId: 'food', points: -2 },
    ])
    const swapped: Today = { ...base, activity: { weight: 15, fraction: 0.5 }, food: { weight: 15, fraction: 0.6 } }
    expect(scoreMoves(today(swapped), fractionsOf(base)).moves).toEqual([
      { pillarId: 'activity', points: -2 },
      { pillarId: 'food', points: 2 },
    ])
  })
})

describe('scoreMoves: the same pillars in both weeks', () => {
  const weightedHundredths = (result: ScoreResult): number =>
    result.pillars.reduce((sum, entry) => (entry.measured && entry.fraction !== null ? sum + Math.round(entry.fraction * 100) * entry.weight : sum), 0)

  it('the unrounded moves add up to the unrounded score change', async () => {
    const fraction = fc.integer({ min: 0, max: 100 }).map((value) => value / 100)
    const weight = fc.integer({ min: 1, max: 20 })
    const week = fc.tuple(...pillarOrder.map(() => fc.tuple(weight, fraction, fraction)))
    await fc.assert(
      fc.property(week, (entries) => {
        const now: Today = {}
        const before: Today = {}
        pillarOrder.forEach((id, index) => {
          const [w, todayFraction, lastFraction] = entries[index]!
          now[id] = { weight: w, fraction: todayFraction }
          before[id] = { weight: w, fraction: lastFraction }
        })
        const todayResult = today(now)
        const { changes, weightSum } = pillarChanges(todayResult, fractionsOf(before))
        const movesTotal = changes.reduce((sum, change) => sum + change.n, 0)
        expect(movesTotal / weightSum).toBe((weightedHundredths(todayResult) - weightedHundredths(today(before))) / weightSum)
      }),
      { numRuns: 300 },
    )
  })

  it('each move is the change rounded half away from zero', () => {
    const now: Today = { ...base, activity: { weight: 15, fraction: 0.63 }, sleep: { weight: 8, fraction: 0.31 } }
    const { changes, weightSum } = pillarChanges(today(now), fractionsOf(base))
    for (const move of scoreMoves(today(now), fractionsOf(base)).moves) {
      const n = changes.find((change) => change.pillarId === move.pillarId)!.n
      expect(move.points).toBe(Math.sign(n) * Math.round(Math.abs(n) / weightSum))
    }
  })
})
