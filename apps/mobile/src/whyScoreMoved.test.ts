import { combinePillars, scoreMoves, type PillarFractionMap, type PillarId, type PillarResult, type ScoreResult } from '@tothe100/core-scoring'
import type { ScoreCardView, ScoreStatus } from './homeState'
import type { WeeklyScoreState } from './scoreTrend'
import { areaLinesFor, skippedPillarsFor, whyViewFor } from './whyScoreMoved'

// Why your score moved (docs/design/why-score-moved.md 3.2-5; Dr. Fatima's rulings, compliance 6.4).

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

// Config order (core-scoring `pillarOrder`, not exported).
const pillarOrder: readonly PillarId[] = ['activity', 'food', 'smokeFree', 'fitness', 'healthNumbers', 'sleep', 'familyFriends', 'alcohol', 'body', 'mood', 'purpose']

type Areas = Partial<Record<PillarId, { weight: number; fraction: number }>>

const resultOf = (areas: Areas): ScoreResult =>
  combinePillars(pillarOrder.flatMap((id) => (areas[id] ? [pillarResult(id, areas[id].weight, areas[id].fraction)] : [])))

const fractionsOf = (areas: Areas): PillarFractionMap => Object.fromEntries(Object.entries(areas).map(([id, entry]) => [id, entry!.fraction]))

// W = 100 (as Hirao's vectors): 15 + 15 + 13 + 10 + 8 + 39.
const base: Areas = {
  activity: { weight: 15, fraction: 0.6 },
  food: { weight: 15, fraction: 0.5 },
  smokeFree: { weight: 13, fraction: 0.5 },
  fitness: { weight: 10, fraction: 0.5 },
  sleep: { weight: 8, fraction: 0.5 },
  purpose: { weight: 39, fraction: 0.5 },
}

const none = skippedPillarsFor({ tobaccoStatus: 'never', inQuitPlan: false, hideWeight: false })

const numberCard = (score: number, status: ScoreStatus): ScoreCardView => ({ kind: 'number', score, measured: 6, total: 11, status })
const trend = (change: number, areasChanged = false): ScoreStatus => ({ kind: 'trend', change, seeWhy: change < 0 || areasChanged, areasChanged })
const weeklyOf = (score: number, areas: Areas): WeeklyScoreState => ({ status: 'ready', weekly: { day: '2026-12-13', score, fractions: fractionsOf(areas) } })

const numberView = (today: Areas, lastWeek: Areas, change: number, skipped = none) =>
  whyViewFor({ card: numberCard(60, trend(change)), weekly: weeklyOf(60 - change, lastWeek), result: resultOf(today), skipped, expiredSince: () => ({}) })

describe('skippedPillarsFor (3.3)', () => {
  it('skips Smoke-free for a current smoker and for anyone in a quit plan, vapers included', () => {
    expect([...skippedPillarsFor({ tobaccoStatus: 'current', inQuitPlan: false, hideWeight: false })]).toEqual(['smokeFree'])
    expect([...skippedPillarsFor({ tobaccoStatus: 'vapeOnly', inQuitPlan: true, hideWeight: false })]).toEqual(['smokeFree'])
    expect([...skippedPillarsFor({ tobaccoStatus: 'formerSmoker', inQuitPlan: true, hideWeight: false })]).toEqual(['smokeFree'])
  })

  it('keeps Smoke-free for a vape-only user not in a plan, and for never and former smokers', () => {
    for (const tobaccoStatus of ['vapeOnly', 'never', 'formerSmoker', null] as const) {
      expect(skippedPillarsFor({ tobaccoStatus, inQuitPlan: false, hideWeight: false }).has('smokeFree')).toBe(false)
    }
  })

  it('skips Body only with "Hide weight numbers" on', () => {
    expect([...skippedPillarsFor({ tobaccoStatus: null, inQuitPlan: false, hideWeight: true })]).toEqual(['body'])
    expect(skippedPillarsFor({ tobaccoStatus: null, inQuitPlan: false, hideWeight: false }).has('body')).toBe(false)
  })
})

describe('area lines (3.2) and part 6 (4)', () => {
  it("Hirao's vectors: Activity 2 higher, Fitness 1 higher, Sleep 0.50 -> 0.44 no line", () => {
    const today = { ...base, activity: { weight: 15, fraction: 0.7 }, fitness: { weight: 10, fraction: 0.55 }, sleep: { weight: 8, fraction: 0.44 } }
    expect(numberView(today, base, 3)).toMatchObject({ lines: [{ pillarId: 'activity', points: 2 }, { pillarId: 'fitness', points: 1 }], small: false })
  })

  it('Fitness 0.55 -> 0.50 is 1 lower', () => {
    expect(numberView(base, { ...base, fitness: { weight: 10, fraction: 0.55 } }, -1)).toMatchObject({ lines: [{ pillarId: 'fitness', points: -1 }] })
  })

  it('three whole-point movers: two lines, biggest |n| first, then the bigger weight, then config order', () => {
    // Activity n = 15 x 10 = 150; Food n = 15 x -10 = -150 (tie, same weight: config order, Activity first); Sleep n = 8 x 20 = 160.
    const today = { ...base, activity: { weight: 15, fraction: 0.7 }, food: { weight: 15, fraction: 0.4 }, sleep: { weight: 8, fraction: 0.7 } }
    const view = numberView(today, base, 0)
    expect(view).toMatchObject({ lines: [{ pillarId: 'sleep', points: 2 }, { pillarId: 'activity', points: 2 }] })
    expect(view.kind === 'number' && view.lines).toHaveLength(2)
  })

  it('a skipped area gives its place to the next one, in both directions', () => {
    const today = { ...base, smokeFree: { weight: 13, fraction: 0.8 }, activity: { weight: 15, fraction: 0.7 }, fitness: { weight: 10, fraction: 0.4 } }
    const skipped = skippedPillarsFor({ tobaccoStatus: 'current', inQuitPlan: false, hideWeight: false })
    expect(numberView(today, base, 4, skipped)).toMatchObject({ lines: [{ pillarId: 'activity', points: 2 }, { pillarId: 'fitness', points: -1 }] })
    const lower = { ...base, smokeFree: { weight: 13, fraction: 0.2 } }
    expect(numberView(lower, base, -4, skipped)).toMatchObject({ lines: [], small: false })
  })

  it("Dr. Fatima's case: quit plan, Smoke-free moves 3, every other area under 1, trend lower: no area lines and no part 6", () => {
    // Smoke-free n = 13 x -23 = -299: 3 lower. Sleep n = 8 x -6 = -48: under half a point. Others unchanged.
    const today = { ...base, smokeFree: { weight: 13, fraction: 0.27 }, sleep: { weight: 8, fraction: 0.44 } }
    expect(scoreMoves(resultOf(today), fractionsOf(base)).moves).toEqual([{ pillarId: 'smokeFree', points: -3 }])
    const skipped = skippedPillarsFor({ tobaccoStatus: 'current', inQuitPlan: true, hideWeight: false })
    expect(numberView(today, base, -3, skipped)).toMatchObject({ kind: 'number', lines: [], small: false })
  })

  it('Body with "Hide weight numbers" gets no line; a vape-only user not in a plan keeps the Smoke-free line', () => {
    const withBody = { ...base, purpose: { weight: 28, fraction: 0.5 }, body: { weight: 11, fraction: 0.5 } }
    const today = { ...withBody, body: { weight: 11, fraction: 0.8 }, smokeFree: { weight: 13, fraction: 0.7 } }
    const hidden = skippedPillarsFor({ tobaccoStatus: 'vapeOnly', inQuitPlan: false, hideWeight: true })
    expect(numberView(today, withBody, 5, hidden)).toMatchObject({ lines: [{ pillarId: 'smokeFree', points: 3 }] })
  })

  it('trend lower, no area moves 1 or more: part 6', () => {
    expect(numberView({ ...base, sleep: { weight: 8, fraction: 0.44 } }, base, -1)).toMatchObject({ lines: [], small: true })
  })

  it('trend same and nothing moved: summary only (no part 6)', () => {
    expect(numberView(base, base, 0)).toMatchObject({ lines: [], small: false })
  })

  it('trend same with Activity 2 higher and Sleep 2 lower: both lines', () => {
    const today = { ...base, activity: { weight: 15, fraction: 0.7 }, sleep: { weight: 8, fraction: 0.3 } }
    expect(numberView(today, base, 0)).toMatchObject({ lines: [{ pillarId: 'sleep', points: -2 }, { pillarId: 'activity', points: 2 }], small: false })
  })

  it('an added area: part 3, no part 6, and no line for the other areas caused by the new one (3.1)', () => {
    const today = { ...base, purpose: { weight: 31, fraction: 0.5 }, healthNumbers: { weight: 8, fraction: 0.9 } }
    const lastWeek = { ...base, purpose: { weight: 31, fraction: 0.5 } }
    const view = numberView(today, lastWeek, 3)
    expect(view).toMatchObject({ changes: { added: ['healthNumbers'], paused: [] }, lines: [], small: false })
  })

  it('areaLinesFor: the whole-point check counts the skipped areas (direct)', () => {
    const moves = [{ pillarId: 'body' as const, points: 2 }]
    const changes = { updated: false, added: [], paused: [] }
    expect(areaLinesFor(moves, new Set(['body']), { trend: { kind: 'trend', change: -2 }, changes })).toEqual({ lines: [], small: false })
    expect(areaLinesFor([], new Set(), { trend: { kind: 'trend', change: -2 }, changes })).toEqual({ lines: [], small: true })
    expect(areaLinesFor([], new Set(), { trend: { kind: 'updated' }, changes: { ...changes, updated: true } })).toEqual({ lines: [], small: false })
  })
})

describe('whyViewFor states (section 5)', () => {
  const weekly = weeklyOf(60, base)
  const result = resultOf(base)

  it('loading and Home pending: the skeleton', () => {
    expect(whyViewFor({ card: { kind: 'loading' }, weekly, result: null, skipped: none, expiredSince: () => ({}) })).toEqual({ kind: 'loading' })
    expect(whyViewFor({ card: numberCard(60, { kind: 'pending', afterBaseline: true, scoringUpdated: false }), weekly: { status: 'pending' }, result, skipped: none, expiredSince: () => ({}) })).toEqual({ kind: 'loading' })
  })

  it('score off, building, baseline and waiting', () => {
    expect(whyViewFor({ card: { kind: 'off' }, weekly, result: null, skipped: none, expiredSince: () => ({}) })).toEqual({ kind: 'scoreOff' })
    expect(whyViewFor({ card: { kind: 'building', measured: 4, total: 11, missing: 2 }, weekly: { status: 'ready', weekly: null }, result, skipped: none, expiredSince: () => ({}) })).toEqual({
      kind: 'building',
      measured: 4,
      total: 11,
      missing: 2,
      changes: { updated: false, added: [], paused: [] },
      expired: {},
    })
    expect(whyViewFor({ card: numberCard(60, { kind: 'baseline', day: 4, total: 7 }), weekly, result, skipped: none, expiredSince: () => ({}) })).toEqual({ kind: 'baseline', day: 4, total: 7 })
    // A failed read gives `weekly: null`, so Home and this screen show the waiting line (no error state).
    expect(whyViewFor({ card: numberCard(60, { kind: 'waiting', reviewDay: 'sun' }), weekly: { status: 'ready', weekly: null }, result, skipped: none, expiredSince: () => ({}) })).toEqual({
      kind: 'waiting',
      reviewDay: 'sun',
    })
  })

  it('building lists a paused area in part 3 (often why the number went away)', () => {
    const { purpose: _paused, ...today } = base
    expect(whyViewFor({ card: { kind: 'building', measured: 5, total: 11, missing: 1 }, weekly, result: resultOf(today), skipped: none, expiredSince: () => ({}) })).toMatchObject({
      changes: { paused: ['purpose'] },
    })
  })

  it('scoring updated: part 4 as normal, the update is recorded in the changes (not shown in part 3 yet), no part 6', () => {
    const today = { ...base, activity: { weight: 15, fraction: 0.7 } }
    expect(whyViewFor({ card: numberCard(62, { kind: 'updated' }), weekly, result: resultOf(today), skipped: none, expiredSince: () => ({}) })).toMatchObject({
      kind: 'number',
      trend: { kind: 'updated' },
      changes: { updated: true },
      lines: [{ pillarId: 'activity', points: 2 }],
      small: false,
    })
  })

  it('number: now is Home\'s score, then is the weekly score row', () => {
    expect(whyViewFor({ card: numberCard(66, trend(-2)), weekly: weeklyOf(68, base), result, skipped: none, expiredSince: () => ({}) })).toMatchObject({
      now: 66,
      then: { score: 68, day: '2026-12-13' },
      trend: { kind: 'trend', change: -2 },
    })
  })
})
