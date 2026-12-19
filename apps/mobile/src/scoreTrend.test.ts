import type { PillarId, PillarResult, ScoreResult } from '@tothe100/core-scoring'
import type { ScoreSnapshotRecord } from '@tothe100/platform-storage'
import { homeViewFor, type HomeInput } from './homeState'
import { areaChangesFor, lastReviewDayBefore, lastWeeklyScoreFor, readWeeklyScore } from './scoreTrend'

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
    expect(lastReviewDayBefore('2026-11-30', 'sun')).toBe('2026-11-29')
    expect(lastReviewDayBefore('2026-11-30', 'sat')).toBe('2026-11-28')
    expect(lastReviewDayBefore('2026-11-30', 'mon')).toBe('2026-11-23')
    expect(lastReviewDayBefore('2026-11-29', 'sun')).toBe('2026-11-22')
  })
})

describe('readWeeklyScore', () => {
  const noRecalculation = async (): Promise<ScoreResult> => {
    throw new Error('should not recalculate')
  }

  it("reads the review day's row as it is when it is from the current scoring config", async () => {
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v1', recalculate: noRecalculation })
    expect(weekly).toEqual({ day: '2026-11-29', score: 64, measured: sixPillars })
  })

  it('is null with no row that day (no number, or erased): Home shows the waiting line', async () => {
    expect(await readWeeklyScore(storeWith([row('2026-11-28', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v1', recalculate: noRecalculation })).toBeNull()
  })

  it('row 7: recalculates a row from another config in memory, under the current one', async () => {
    const recalculate = jest.fn(async () => result(61, [...sixPillars, 'purpose'], 'v2'))
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), { day: '2026-11-29', configVersion: 'v2', recalculate })
    expect(recalculate).toHaveBeenCalledWith('2026-11-29')
    expect(weekly).toEqual({ day: '2026-11-29', score: 61, measured: [...sixPillars, 'purpose'] })
  })

  it('row 7: a recalculation with fewer than 6 areas has no number, so there is nothing to compare with', async () => {
    const weekly = await readWeeklyScore(storeWith([row('2026-11-29', 64, 'v1')]), {
      day: '2026-11-29',
      configVersion: 'v2',
      recalculate: async () => result(null, ['activity'], 'v2'),
    })
    expect(weekly).toBeNull()
  })
})

describe('lastWeeklyScoreFor', () => {
  const weekly = { day: '2026-11-29', score: 64, measured: sixPillars }

  it('row 7: the same areas measured, so no area change', () => {
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, [...sixPillars].reverse()))).toEqual({ score: 64, areasChanged: false })
  })

  it('row 8: an area added or dropped since the review day', () => {
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, [...sixPillars, 'healthNumbers']))).toEqual({ score: 64, areasChanged: true })
    expect(lastWeeklyScoreFor({ status: 'ready', weekly }, result(67, ['activity', 'food', 'sleep', 'alcohol', 'body', 'purpose']))).toEqual({
      score: 64,
      areasChanged: true,
    })
  })

  it('passes on "pending" and "none"', () => {
    expect(lastWeeklyScoreFor({ status: 'pending' }, result(67, sixPillars))).toBe('pending')
    expect(lastWeeklyScoreFor({ status: 'ready', weekly: null }, result(67, sixPillars))).toBeNull()
  })
})

describe('areaChangesFor (What changed this week, pillar-detail 14.4)', () => {
  const weekly = { day: '2026-11-29', score: 64, measured: sixPillars }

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

describe('Home status while the weekly score is read', () => {
  const input = (change: Partial<HomeInput>): HomeInput => ({
    now: new Date(2026, 10, 30, 15, 0),
    score: { status: 'ready', result: result(68, sixPillars) },
    baselineStart: '2026-11-10',
    onboardingDay: '2026-11-10',
    lastWeeklyScore: 'pending',
    scoringUpdated: false,
    reviewDay: 'sun',
    reviewSavedToday: false,
    lastActiveDay: '2026-11-29',
    isOffline: false,
    hasBackend: true,
    fontScale: 1,
    ...change,
  })

  it('shows the number with the status line pending after day 7, never the waiting line first', () => {
    expect(homeViewFor(input({})).scoreCard).toMatchObject({ kind: 'number', score: 68, status: { kind: 'pending' } })
  })

  it('keeps the baseline line in the first 7 days, read or not', () => {
    expect(homeViewFor(input({ baselineStart: '2026-11-28' })).scoreCard).toMatchObject({ status: { kind: 'baseline', day: 3 } })
  })
})
