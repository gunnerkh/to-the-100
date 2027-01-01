import type { PillarId, PillarResult, ScoreResult } from '@tothe100/core-scoring'
import type { ScoreSnapshotRecord } from '@tothe100/platform-storage'
import { historyFromSetup } from './reviewDays'
import { homeViewFor, type HomeInput } from './homeState'
import {
  areaChangesFor,
  isSameWeeklyScore,
  lastReviewDayBefore,
  lastWeeklyScoreFor,
  readWeeklyScore,
  weeklyMovesFor,
  type WeeklyRecalculationCache,
} from './scoreTrend'

// RF-23 reader 1: the weekly score Home's trend compares with (score display rules rows 4b, 7 and 8).

const pillar = (id: PillarId, fraction: number | null): PillarResult =>
  ({ id, weight: 1, measured: fraction !== null, earned: 0, available: 0, fraction, level: 'good', components: [], progress: null }) as PillarResult

const result = (score: number | null, measured: PillarId[], configVersion = 'v1'): ScoreResult => ({
  score,
  measuredCount: measured.length,
  totalPillars: 11,
  pillars: measured.map((id) => pillar(id, 0.5)),
  configVersion,
})

const sixPillars: PillarId[] = ['activity', 'food', 'sleep', 'alcohol', 'body', 'mood']
const halves = (ids: PillarId[]) => Object.fromEntries(ids.map((id) => [id, 0.5]))

const row = (day: string, score: number, configVersion: string, measured: PillarId[] = sixPillars): ScoreSnapshotRecord => ({
  id: `row-${day}`,
  day,
  score,
  measuredCount: measured.length,
  configVersion,
  pillarFractions: Object.fromEntries(measured.map((id) => [id, 0.5])),
  updatedAt: 't',
})

const storeWith = (rows: ScoreSnapshotRecord[]) => ({ rowFor: async (day: string) => rows.find((stored) => stored.day === day) ?? null })

describe('lastReviewDayBefore', () => {
  it('is the latest review day before today; on review day itself, the one a week back (today is not final)', () => {
    // Monday 30 November 2026.
    expect(lastReviewDayBefore('2026-11-30', historyFromSetup('sun'))).toBe('2026-11-29')
    expect(lastReviewDayBefore('2026-11-30', historyFromSetup('sat'))).toBe('2026-11-28')
    expect(lastReviewDayBefore('2026-11-30', historyFromSetup('mon'))).toBe('2026-11-23')
    expect(lastReviewDayBefore('2026-11-29', historyFromSetup('sun'))).toBe('2026-11-22')
  })
})

describe('readWeeklyScore', () => {
  const noRecalculation = async (): Promise<ScoreResult> => {
    throw new Error('should not recalculate')
  }

  it("reads the review day's row as it is when it is from the current scoring config", async () => {
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v1', recalculate: noRecalculation })
    expect(weekly).toEqual({ day: '2026-11-29', score: 64, fractions: halves(sixPillars) })
  })

  it('is null with no row that day (no number, or erased): Home shows the waiting line', async () => {
    expect(await readWeeklyScore(storeWith([row('2026-11-28', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v1', recalculate: noRecalculation })).toBeNull()
  })

  it('row 7: recalculates a row from another config in memory, under the current one', async () => {
    const recalculate = jest.fn(async () => result(61, [...sixPillars, 'purpose'], 'v2'))
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v2', recalculate })
    expect(recalculate).toHaveBeenCalledWith('2026-11-29', row('2026-11-29', 64, 'v1'))
    expect(weekly).toEqual({ day: '2026-11-29', score: 61, fractions: halves([...sixPillars, 'purpose']) })
  })

  it('row 7: a recalculation with fewer than 6 areas has no number, so there is nothing to compare with', async () => {
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), {
      day: '2026-11-29',
      configVersion: 'v2',
      recalculate: async () => result(null, ['activity'], 'v2'),
    })
    expect(weekly).toBeNull()
  })

  it('row 7: recalculates once per key and row config version, not on every read (Hirao, #423 review 3)', async () => {
    const recalculate = jest.fn(async () => result(61, sixPillars, 'v2'))
    const entry: WeeklyRecalculationCache = { current: null }
    const rows = [row('2026-11-29', 64, 'v1')]
    const read = (key: string) => readWeeklyScore(storeWith(rows), { day: '2026-11-29', configVersion: 'v2', recalculate, cache: { key, entry } })

    expect(await read('1|2026-11-29')).toMatchObject({ score: 61 })
    expect(await read('1|2026-11-29')).toMatchObject({ score: 61 })
    expect(recalculate).toHaveBeenCalledTimes(1)

    // The row came back from another config (a pull from the other phone): recalculated again.
    rows[0] = row('2026-11-29', 64, 'v0')
    await read('1|2026-11-29')
    expect(recalculate).toHaveBeenCalledTimes(2)

    // A new load or another review day: recalculated again.
    await read('2|2026-11-29')
    expect(recalculate).toHaveBeenCalledTimes(3)
  })

  it('row 7: a new current config recalculates again under the same key (Hirao, #460 review)', async () => {
    const recalculate = jest.fn(async (): Promise<ScoreResult> => result(61, sixPillars, 'v2'))
    const entry: WeeklyRecalculationCache = { current: null }
    const read = (configVersion: string) =>
      readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion, recalculate, cache: { key: 'k', entry } })
    await read('v2')
    await read('v3')
    expect(recalculate).toHaveBeenCalledTimes(2)
  })

  it('row 7: a cached recalculation with no number stays null without recalculating', async () => {
    const recalculate = jest.fn(async () => result(null, ['activity'], 'v2'))
    const entry: WeeklyRecalculationCache = { current: null }
    const read = () => readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v2', recalculate, cache: { key: 'k', entry } })
    expect(await read()).toBeNull()
    expect(await read()).toBeNull()
    expect(recalculate).toHaveBeenCalledTimes(1)
  })

  it('row 7: a recalculation that was refused (RF-250) gives nothing to compare with, and the next read tries again', async () => {
    const recalculate = jest.fn(async (): Promise<ScoreResult | null> => result(61, sixPillars, 'v2')).mockResolvedValueOnce(null)
    const entry: WeeklyRecalculationCache = { current: null }
    const read = () => readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v2', recalculate, cache: { key: 'k', entry } })
    expect(await read()).toBeNull()
    expect(await read()).toMatchObject({ score: 61 })
  })
})

describe('lastWeeklyScoreFor', () => {
  const weekly = { day: '2026-11-29', score: 64, fractions: halves(sixPillars) }

  it('row 7: the same areas measured, so no area change', () => {
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, [...sixPillars].reverse()))).toEqual({ status: 'ready', weekly: { score: 64, areasChanged: false } })
  })

  it('row 8: an area added or dropped since the review day', () => {
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, [...sixPillars, 'healthNumbers']))).toEqual({ status: 'ready', weekly: { score: 64, areasChanged: true } })
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, ['activity', 'food', 'sleep', 'alcohol', 'body', 'purpose']))).toEqual({
      status: 'ready',
      weekly: { score: 64, areasChanged: true },
    })
  })

  it('passes on "pending" and "none" as the same tagged union (Hirao\'s #423 nit)', () => {
    expect(lastWeeklyScoreFor({ status: 'pending' }, result(67, sixPillars))).toEqual({ status: 'pending' })
    expect(lastWeeklyScoreFor({ status: 'ready', weekly: null }, result(67, sixPillars))).toEqual({ status: 'ready', weekly: null })
  })
})

describe('areaChangesFor (What changed this week, pillar-detail 14.4)', () => {
  const weekly = { day: '2026-11-29', score: 64, fractions: halves(sixPillars) }

  it('lists the areas measured now and not at the weekly score, and the ones no longer counted', () => {
    expect(areaChangesFor({ status: 'ready', weekly }, result(67, ['activity', 'food', 'sleep', 'alcohol', 'body', 'healthNumbers']))).toEqual({
      added: ['healthNumbers'],
      paused: ['mood'],
    })
  })

  it('never lists an area at 0 points as not counted: 0 is measured (Dr. Fatima, #424)', () => {
    const current = result(40, sixPillars)
    const atZero = { ...current, pillars: current.pillars.map((item) => (item.id === 'mood' ? { ...item, fraction: 0 } : item)) }
    expect(areaChangesFor({ status: 'ready', weekly }, atZero)).toEqual({ added: [], paused: [] })
  })

  it('is empty when the same areas are measured, in any order', () => {
    expect(areaChangesFor({ status: 'ready', weekly }, result(67, [...sixPillars].reverse()))).toEqual({ added: [], paused: [] })
  })

  it('still lists the changes when today has fewer than 6 areas (no number)', () => {
    expect(areaChangesFor({ status: 'ready', weekly }, result(null, ['activity', 'food', 'sleep', 'alcohol', 'body']))).toEqual({
      added: [],
      paused: ['mood'],
    })
  })

  it('is empty while the weekly score is read and when there is none (nothing to compare with)', () => {
    expect(areaChangesFor({ status: 'pending' }, result(67, ['healthNumbers']))).toEqual({ added: [], paused: [] })
    expect(areaChangesFor({ status: 'ready', weekly: null }, result(67, ['healthNumbers']))).toEqual({ added: [], paused: [] })
  })
})

describe('readWeeklyScore fractions (Why your score moved)', () => {
  it("keeps the row's own fractions under the same config", async () => {
    const stored = { ...row('2026-11-29', 64, 'v1'), pillarFractions: { activity: 0.7, food: 0.42, sleep: 0, alcohol: 1, body: 0.5, mood: 0.33 } }
    const weekly = await readWeeklyScore(storeWith([stored]), { day: '2026-11-29', configVersion: 'v1', recalculate: async () => result(1, []) })
    expect(weekly?.fractions).toEqual(stored.pillarFractions)
  })

  it("takes the recalculated fractions under another config, never the old row's", async () => {
    const recalculated = result(61, [...sixPillars, 'purpose'], 'v2')
    const withValues = {
      ...recalculated,
      pillars: [...recalculated.pillars.map((item) => (item.id === 'sleep' ? { ...item, fraction: 0.81 } : item)), pillar('fitness', null)],
    }
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v2', recalculate: async () => withValues })
    expect(weekly?.fractions).toEqual({ ...halves([...sixPillars, 'purpose']), sleep: 0.81 })
  })
})

describe('isSameWeeklyScore', () => {
  const weekly = { day: '2026-11-29', score: 64, fractions: halves(sixPillars) }

  it('is the same for an equal re-read, in any key order', () => {
    expect(isSameWeeklyScore(weekly, { ...weekly, fractions: halves([...sixPillars].reverse()) })).toBe(true)
    expect(isSameWeeklyScore(null, null)).toBe(true)
  })

  it('differs when a fraction, the set of pillars, the score or the day changes', () => {
    expect(isSameWeeklyScore(weekly, { ...weekly, fractions: { ...weekly.fractions, sleep: 0.51 } })).toBe(false)
    expect(isSameWeeklyScore(weekly, { ...weekly, fractions: halves([...sixPillars, 'purpose']) })).toBe(false)
    expect(isSameWeeklyScore(weekly, { ...weekly, fractions: halves(sixPillars.slice(1)) })).toBe(false)
    expect(isSameWeeklyScore(weekly, { ...weekly, fractions: { ...halves(sixPillars.slice(1)), purpose: 0.5 } })).toBe(false)
    expect(isSameWeeklyScore(weekly, { ...weekly, score: 65 })).toBe(false)
    expect(isSameWeeklyScore(weekly, { ...weekly, day: '2026-11-22' })).toBe(false)
    expect(isSameWeeklyScore(weekly, null)).toBe(false)
  })
})

describe('weeklyMovesFor', () => {
  const weekly = { day: '2026-11-29', score: 64, fractions: halves(sixPillars) }

  it("is scoreMoves against the weekly score's fractions", () => {
    const current = result(67, [...sixPillars, 'purpose'])
    const moved = { ...current, pillars: current.pillars.map((item) => (item.id === 'activity' ? { ...item, fraction: 1 } : item)) }
    // Weight 1 each, W = 7: activity n = 50, 50 / 7 = 7.14 -> 7.
    expect(weeklyMovesFor({ status: 'ready', weekly }, moved)).toEqual({ added: ['purpose'], paused: [], moves: [{ pillarId: 'activity', points: 7 }] })
  })

  it('is null while the weekly score is read or when there is none', () => {
    expect(weeklyMovesFor({ status: 'pending' }, result(67, sixPillars))).toBeNull()
    expect(weeklyMovesFor({ status: 'ready', weekly: null }, result(67, sixPillars))).toBeNull()
  })
})

describe('Home status while the weekly score is read', () => {
  const input = (change: Partial<HomeInput>): HomeInput => ({
    now: new Date(2026, 10, 30, 15, 0),
    score: { status: 'ready', result: result(68, sixPillars) },
    baselineStart: { status: 'ready', day: '2026-11-10' },
    onboardingDay: '2026-11-10',
    lastWeeklyScore: { status: 'pending' },
    scoringUpdated: false,
    reviewDays: historyFromSetup('sun'),
    reviewSavedToday: false,
    lastActiveDay: '2026-11-29',
    isOffline: false,
    hasBackend: true,
    fontScale: 1,
    ...change,
  })

  it('shows the number with the status line pending after day 7, never the waiting line first', () => {
    expect(homeViewFor(input({})).scoreCard).toMatchObject({ kind: 'number', score: 68, status: { kind: 'pending', afterBaseline: true } })
  })

  it('keeps the baseline line in the first 7 days, read or not', () => {
    expect(homeViewFor(input({ baselineStart: { status: 'ready', day: '2026-11-28' } })).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 3 } })
  })
})
