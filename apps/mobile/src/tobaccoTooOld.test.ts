import { type ScoreResult } from '@tothe100/core-scoring'
import { checkInRecord } from './checkInTestHarness'
import { checkInHistoryFor, checkInScoringInputFor } from './checkInScore'
import { emptyAnswers, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { scoringQuitPlanFor, type TobaccoRowValues } from './quitPlan'
import { noSavedReadings } from './savedReadings'
import { followDeletions, scoreAgainForDay, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { expiredBetween } from './setupAnswers'

// RF-285: "Never" and "I used to" stop counting 13 months after the day they were given (scoring spec 5). Answered on
// 2 November 2025, so they count up to 1 December 2026.
const lastDay = '2026-12-01'
const firstDayWithout = '2026-12-02'

const row = (values: Partial<TobaccoRowValues> = {}): TobaccoRowValues => ({
  status: 'never',
  quitDate: null,
  products: [],
  smokingAtHome: false,
  answeredOn: '2025-11-02',
  stoppedAgo: null,
  ...values,
})
const setupNever: OnboardingAnswers = { ...emptyAnswers, tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false } }

const sourcesFor = (tobaccoRow: TobaccoRowValues | null, change: Partial<DayScoringSources> = {}): DayScoringSources => ({
  answers: emptyAnswers,
  records: [],
  country: 'GB',
  health: null,
  weekly: null,
  quitPlan: scoringQuitPlanFor(tobaccoRow),
  tobaccoRow,
  readings: null,
  setupDay: null,
  ...change,
})
// Null: not measured.
const pointsOf = (result: ScoreResult): number | null => {
  const smokeFree = result.pillars.find(({ id }) => id === 'smokeFree')!
  return smokeFree.measured ? Math.round(smokeFree.fraction! * smokeFree.weight) : null
}
const pointsOn = (day: string, tobaccoRow: TobaccoRowValues | null, change: Partial<DayScoringSources> = {}) => pointsOf(scoreForDay(day, sourcesFor(tobaccoRow, change)))

describe('the score', () => {
  it.each<[string, TobaccoRowValues, number, number | null]>([
    ['"Never"', row(), 13, null],
    ['"I used to"', row({ status: 'former', stoppedAgo: '1to5' }), 9, null],
    ['"I used to", with an exact quit date', row({ status: 'former', quitDate: '2023-05-01' }), 9, null],
    ['"Yes"', row({ status: 'current', products: ['cigarettes'] }), 0, 0],
    ['"Yes", vapes only', row({ status: 'current', products: ['vape'] }), 3, 3],
    ['a running quit plan', row({ status: 'quitting', quitDate: '2026-11-20', products: ['cigarettes'] }), 6, 6],
  ])('%s: the last day, and the first day after it', (_name, tobaccoRow, before, after) => {
    expect([pointsOn(lastDay, tobaccoRow), pointsOn(firstDayWithout, tobaccoRow)]).toEqual([before, after])
  })

  it('a range gets no step by itself; an exact quit date keeps its steps while the answer counts', () => {
    const range = row({ status: 'former', stoppedAgo: 'under1' })
    expect([pointsOn('2025-11-03', range), pointsOn(lastDay, range)]).toEqual([6, 6])
    const exact = row({ status: 'former', quitDate: '2025-11-20' })
    expect([pointsOn('2026-11-19', exact), pointsOn('2026-11-20', exact), pointsOn(firstDayWithout, exact)]).toEqual([6, 9, null])
  })

  it('an answer of an unknown day counts from the day setup finished; without that it keeps counting', () => {
    const undated = row({ answeredOn: null })
    expect([pointsOn(lastDay, undated, { setupDay: '2025-11-02' }), pointsOn(firstDayWithout, undated, { setupDay: '2025-11-02' })]).toEqual([13, null])
    expect(pointsOn(firstDayWithout, undated)).toBe(13)
  })

  it("setup's own answer too, before there is a row", () => {
    const change = { answers: setupNever, setupDay: '2025-11-02' }
    expect([pointsOn(lastDay, null, change), pointsOn(firstDayWithout, null, change)]).toEqual([13, null])
  })

  it('leaves the other areas as they are', () => {
    const input = checkInScoringInputFor(emptyAnswers, [checkInRecord('2026-12-02', { mood: 4 })], {
      now: new Date(2026, 11, 2, 15),
      country: 'GB',
      dateKeys: checkInHistoryFor('2026-12-02'),
      setupDay: null,
      health: null,
      tobaccoRow: row(),
    })
    expect(input.tobacco).toBeUndefined()
    expect(input.mood).toBeDefined()
  })
})

describe('a past day scored again (scoring spec 8.1)', () => {
  const again = (day: string, tobaccoRow: TobaccoRowValues, stored: { smokeFree?: number }) => pointsOf(scoreAgainForDay(day, sourcesFor(tobaccoRow), { pillarFractions: stored }, {}, '2026-12-05'))
  const answeredAgain = row({ answeredOn: '2026-12-05' })

  it('before the expiry it keeps its Smoke-free score', () => {
    expect(again(lastDay, row(), { smokeFree: 1 })).toBe(13)
    expect(again(firstDayWithout, row(), {})).toBeNull()
  })

  // Only the date moved, so no changed answer is noted (RF-219).
  it('the same answer given again changes no day before it: measured stays measured, not measured stays that', () => {
    expect(again(lastDay, answeredAgain, { smokeFree: 1 })).toBe(13)
    expect(again(firstDayWithout, answeredAgain, {})).toBeNull()
    expect(again('2026-12-04', answeredAgain, {})).toBeNull()
  })

  it('another answer from another phone changes none either', () => {
    const { pillarFractions } = toScoreSnapshotInput(scoreForDay(lastDay, sourcesFor(row({ status: 'former', stoppedAgo: '1to5' }))))
    expect(again(lastDay, answeredAgain, pillarFractions as { smokeFree?: number })).toBe(9)
  })

  // RF-283: the day before a reading was saved, on which it may never have counted.
  it('a reading deleted too, its first day only a guess: Health numbers goes from that day on, and Smoke-free stays', () => {
    const areasOn = (day: string, tobaccoRow: TobaccoRowValues) => {
      const sources = followDeletions(sourcesFor(tobaccoRow, { readings: noSavedReadings }), [{ kind: 'readingDeleted', day: '2026-12-03', token: 'a', isFirstDayGuess: true }], day, true)
      const { pillars } = scoreAgainForDay(day, { ...sources, records: [] }, { pillarFractions: { smokeFree: 1, healthNumbers: 1 } }, {}, '2026-12-05')
      return pillars.filter(({ measured }) => measured).map(({ id }) => id).filter((id) => id === 'smokeFree' || id === 'healthNumbers')
    }
    expect(areasOn(firstDayWithout, answeredAgain).sort()).toEqual(['healthNumbers', 'smokeFree'])
    expect(areasOn('2026-12-03', answeredAgain)).toEqual(['smokeFree'])
    expect(areasOn('2026-12-04', answeredAgain)).toEqual(['smokeFree'])
  })

  it('a day from the answer on follows it', () => {
    expect(again('2026-12-04', row({ answeredOn: '2026-12-04' }), {})).toBe(13)
  })
})

describe('"Why your score moved"', () => {
  const between = (from: string, to: string, tobaccoRow: TobaccoRowValues | null = row()) =>
    expiredBetween(emptyAnswers, { periodic: [], healthWeights: [], setupDay: null, tobaccoRow, from, to })

  it('gives the day of the answer that became too old in between', () => {
    expect(between('2026-11-29', lastDay)).toEqual({})
    expect(between('2026-11-29', firstDayWithout)).toEqual({ smokeFree: '2025-11-02' })
    expect(between(firstDayWithout, '2026-12-05')).toEqual({})
    expect(between('2026-11-29', firstDayWithout, row({ status: 'current', products: ['vape'] }))).toEqual({})
  })
})
