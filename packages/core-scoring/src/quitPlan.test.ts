import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import type { CheckInDay } from './checkInInputs'
import { scoringConfigV1 } from './consts/scoringConfig'
import { tobaccoStatusFor, type TobaccoProduct } from './inputs'
import {
  quitPlanBaselineFor,
  quitPlanEndingFor,
  tobaccoInputForFinishedQuitPlan,
  tobaccoInputForQuitPlan,
  type QuitPlanBaseline,
  type QuitPlanInput,
} from './quitPlan'
import { baseInput, componentEarned, pillar } from './testing'

// Days are check-in days. The app maps the clock with `checkInDayFor` (04:00 boundary): with a quit date of
// 2 December, 23:00 on 2 December and 03:59 on 3 December are both check-in day 2 December; 04:00 on 3 December is
// check-in day 3 December.
const quitDate = '2026-12-02'

const checkIn = (smokeFree: boolean | null): CheckInDay => ({
  mood: null,
  drinks: null,
  goodGroups: null,
  limitGroups: null,
  rested: null,
  smokeFree,
})

/** Check-in days ending with the scored day: `true` smoke-free, `false` "I slipped", `null` unanswered. */
const days = (...answers: (boolean | null)[]): CheckInDay[] => answers.map(checkIn)

const plan = (checkInDay: string, extra: Partial<QuitPlanInput> = {}): QuitPlanInput => ({
  quitDate,
  checkInDay,
  smokingAtHome: false,
  checkInDays: [],
  ...extra,
})

const smokeFreeResult = (input: QuitPlanInput) => calculateScore({ ...baseInput, tobacco: tobaccoInputForQuitPlan(input) })

const smokeFreePoints = (input: QuitPlanInput): number | null =>
  componentEarned(smokeFreeResult(input), 'smokeFree', 'tobaccoStatus')

describe('tobaccoInputForQuitPlan: the quit date scores 0 (decision 54, spec 6.3)', () => {
  it('counts as smoking before the quit date', () => {
    expect(tobaccoInputForQuitPlan(plan('2026-11-30'))).toEqual({ status: 'current', smokingAtHome: false, smokingDaysLast7: 0 })
    expect(smokeFreePoints(plan('2026-11-30'))).toBe(0)
  })

  it('quit date today: Smoke-free 0 with level quitPlan, at 23:00 and at 03:59 the next morning (same check-in day)', () => {
    const result = smokeFreeResult(plan(quitDate))
    expect(componentEarned(result, 'smokeFree', 'tobaccoStatus')).toBe(0)
    expect(pillar(result, 'smokeFree').level).toBe('quitPlan')
  })

  it('next check-in day from 04:00 with no smoking reported: 6 (quit less than 1 year)', () => {
    const input = plan('2026-12-03', { checkInDays: days(true, true) })
    expect(tobaccoInputForQuitPlan(input)).toEqual({
      status: 'formerSmoker',
      yearsSinceQuit: 0,
      smokingAtHome: false,
      smokingDaysLast7: 0,
    })
    expect(smokeFreePoints(input)).toBe(6)
    expect(pillar(smokeFreeResult(input), 'smokeFree').level).not.toBe('quitPlan')
  })

  it('still counts as smoking with 3 slips after the quit date in the last 7 days, but not with 2', () => {
    // Quit date 2 Dec, scored 8 Dec: the list ends with 2, 3, ... 8 Dec.
    expect(smokeFreePoints(plan('2026-12-08', { checkInDays: days(true, false, true, false, true, false, true) }))).toBe(0)
    expect(smokeFreePoints(plan('2026-12-08', { checkInDays: days(true, false, true, false, true, true, true) }))).toBe(6)
  })

  it("doesn't count a slip on the quit date itself toward the 3-of-7 rule", () => {
    // 2 Dec (quit date) slipped, then 3 and 4 Dec slipped: 2 slips after the quit date.
    const input = plan('2026-12-04', { checkInDays: days(false, false, false) })
    expect(tobaccoInputForQuitPlan(input).smokingDaysLast7).toBe(2)
    expect(smokeFreePoints(input)).toBe(6)
    // A third slip after the quit date makes it current.
    expect(smokeFreePoints(plan('2026-12-05', { checkInDays: days(false, false, false, false) }))).toBe(0)
  })

  it('uses only the last 7 days once the quit date is out of the window', () => {
    const input = plan('2026-12-20', { checkInDays: days(false, false, false, true, true, true, true, true, true, true) })
    expect(tobaccoInputForQuitPlan(input).smokingDaysLast7).toBe(0)
  })

  it('applies the smoking-at-home penalty, never below 0', () => {
    expect(smokeFreePoints(plan('2026-12-03', { smokingAtHome: true }))).toBe(4)
    expect(smokeFreePoints(plan(quitDate, { smokingAtHome: true }))).toBe(0)
  })
})

describe('tobaccoInputForQuitPlan: years from the quit date', () => {
  it.each([
    ['2027-12-01', 0, 6],
    ['2027-12-02', 1, 9],
    ['2031-12-01', 4, 9],
    ['2031-12-02', 5, 11],
    ['2041-12-01', 14, 11],
    ['2041-12-02', 15, 13],
  ])('on %s it is %i full years, %i points', (checkInDay, years, points) => {
    expect(tobaccoInputForQuitPlan(plan(checkInDay)).yearsSinceQuit).toBe(years)
    expect(smokeFreePoints(plan(checkInDay))).toBe(points)
  })

  it('ignores slips once past the quit-mode year', () => {
    expect(smokeFreePoints(plan('2027-12-02', { checkInDays: days(false, false, false, false, false, false, false) }))).toBe(9)
  })

  it('crosses month and year ends', () => {
    expect(tobaccoInputForQuitPlan({ ...plan('2027-01-01'), quitDate: '2026-12-31' }).status).toBe('formerSmoker')
    expect(tobaccoInputForQuitPlan({ ...plan('2026-12-31'), quitDate: '2026-12-31' }).status).toBe('current')
  })

  it('gives a 29 February quit date its anniversary on 1 March', () => {
    const leap = { quitDate: '2028-02-29', smokingAtHome: false, checkInDays: [] }
    expect(tobaccoInputForQuitPlan({ ...leap, checkInDay: '2028-03-01' }).yearsSinceQuit).toBe(0)
    expect(tobaccoInputForQuitPlan({ ...leap, checkInDay: '2029-02-28' }).yearsSinceQuit).toBe(0)
    expect(tobaccoInputForQuitPlan({ ...leap, checkInDay: '2029-03-01' }).yearsSinceQuit).toBe(1)
  })

  it.each(['2026-2-03', '2026-02-30', '03/12/2026', ''])('refuses %j as a day', (day) => {
    expect(() => tobaccoInputForQuitPlan(plan(day))).toThrow(/checkInDay/)
    expect(() => tobaccoInputForQuitPlan({ ...plan('2026-12-03'), quitDate: day })).toThrow(/quitDate/)
  })
})

const isoDayOf = (date: Date): string => date.toISOString().slice(0, 10)

const dayAfter = (day: Date, count: number): Date => new Date(day.getTime() + count * 24 * 60 * 60 * 1000)

describe('tobaccoInputForQuitPlan properties', () => {
  const quitDay = fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2060-12-31T00:00:00Z'), noInvalidDate: true })
  const params = { seed: 54, numRuns: 500 }

  const at = (quit: Date, offset: number): QuitPlanInput => ({
    quitDate: isoDayOf(quit),
    checkInDay: isoDayOf(dayAfter(quit, offset)),
    smokingAtHome: false,
    checkInDays: [],
  })

  it('is current up to the quit date and a former smoker from the next day', async () => {
    await fc.assert(
      fc.property(quitDay, fc.integer({ min: -400, max: 400 }), (quit, offset) => {
        expect(tobaccoInputForQuitPlan(at(quit, offset)).status).toBe(offset <= 0 ? 'current' : 'formerSmoker')
      }),
      params,
    )
  })

  it('never lowers the points as days pass without slips', async () => {
    await fc.assert(
      fc.property(quitDay, fc.integer({ min: -10, max: 7000 }), (quit, offset) => {
        expect(smokeFreePoints(at(quit, offset + 1))).toBeGreaterThanOrEqual(smokeFreePoints(at(quit, offset)) ?? 0)
      }),
      params,
    )
  })
})

// Decision 59 and Dr. Fatima's vape quit-plan ruling (2 Dec 2026). Tests 13-18 are the ruling's section 3 table.
describe('tobaccoInputForQuitPlan for vape-only users (decision 59)', () => {
  const vaper = (checkInDay: string, extra: Partial<QuitPlanInput> = {}): QuitPlanInput =>
    plan(checkInDay, { baseline: 'vapeOnly', ...extra })

  const baselineOf = (products: TobaccoProduct[]): QuitPlanBaseline => {
    const baseline = quitPlanBaselineFor(tobaccoStatusFor('current', products))
    if (!baseline) throw new Error('A current user always has a baseline')
    return baseline
  }

  it('13: vape only, quit date tomorrow: Smoke-free 3, level quitPlan', () => {
    const input = vaper('2026-12-01')
    expect(tobaccoInputForQuitPlan(input)).toEqual({ status: 'vapeOnly', inQuitPlan: true, smokingAtHome: false })
    expect(smokeFreePoints(input)).toBe(3)
    expect(pillar(smokeFreeResult(input), 'smokeFree').level).toBe('quitPlan')
  })

  it('14: vape only, quit date 2 Dec; check-in day 3 Dec (04:00), no slips: 6', () => {
    const input = vaper('2026-12-03', { checkInDays: days(true, true) })
    expect(smokeFreePoints(input)).toBe(6)
    expect(pillar(smokeFreeResult(input), 'smokeFree').level).not.toBe('quitPlan')
  })

  it('15: vape only, quit date 10 days ago, slips on 3 of the last 7 days: 3 (vape-only again), not 0', () => {
    // 2 to 12 Dec; the last 7 days (6 to 12 Dec) have slips on 6, 8 and 10 Dec.
    const input = vaper('2026-12-12', { checkInDays: days(true, true, true, true, false, true, false, true, false, true, true) })
    expect(tobaccoInputForQuitPlan(input)).toEqual({ status: 'vapeOnly', inQuitPlan: true, smokingAtHome: false })
    expect(smokeFreePoints(input)).toBe(3)
    expect(pillar(smokeFreeResult(input), 'smokeFree').level).toBe('quitPlan')
  })

  it('16: vape only, quit date 2 years ago, no recent slips: 9', () => {
    expect(smokeFreePoints(vaper('2028-12-02', { checkInDays: days(true, true, true, true, true, true, true) }))).toBe(9)
  })

  it('17: vape and cigarettes, quit date tomorrow: 0 (smoker rules)', () => {
    const input = plan('2026-12-01', { baseline: baselineOf(['vape', 'cigarettes']) })
    expect(input.baseline).toBe('current')
    expect(smokeFreePoints(input)).toBe(0)
    expect(pillar(smokeFreeResult(input), 'smokeFree').level).toBe('quitPlan')
  })

  it("18: vape only, slip on the quit date and 2 more in the window: 6 (the quit-date slip doesn't count)", () => {
    expect(smokeFreePoints(vaper('2026-12-04', { checkInDays: days(false, false, false) }))).toBe(6)
  })

  it('heated tobacco is tobacco: a heated-tobacco user follows the smoker rules', () => {
    expect(baselineOf(['heated'])).toBe('current')
    expect(baselineOf(['vape'])).toBe('vapeOnly')
  })

  it('quit date 2 Dec: 3 on check-in day 2 Dec (23:00, and 03:59 on 3 Dec), 6 on check-in day 3 Dec (04:00)', () => {
    expect(smokeFreePoints(vaper(quitDate))).toBe(3)
    expect(pillar(smokeFreeResult(vaper(quitDate)), 'smokeFree').level).toBe('quitPlan')
    expect(smokeFreePoints(vaper('2026-12-03'))).toBe(6)
  })

  it('ignores slips up to the quit date: still 3, never 0', () => {
    expect(smokeFreePoints(vaper(quitDate, { checkInDays: days(false, false, false, false, false, false, false) }))).toBe(3)
  })

  it('goes back up to 6 once the slips leave the window', () => {
    // Slips on 3, 4 and 5 Dec; by 11 Dec the window is 5 to 11 Dec, one slip left.
    expect(smokeFreePoints(vaper('2026-12-05', { checkInDays: days(true, false, false, false) }))).toBe(3)
    expect(smokeFreePoints(vaper('2026-12-11', { checkInDays: days(true, false, false, false, true, true, true, true, true, true) }))).toBe(6)
  })

  it('ignores slips once past the quit-mode year', () => {
    expect(smokeFreePoints(vaper('2027-12-02', { checkInDays: days(false, false, false, false, false, false, false) }))).toBe(9)
  })

  it('applies the smoking-at-home penalty to the vape-only points, never below 0', () => {
    expect(smokeFreePoints(vaper(quitDate, { smokingAtHome: true }))).toBe(1)
    expect(smokeFreePoints(vaper('2026-12-03', { smokingAtHome: true }))).toBe(4)
  })

  it('follows the config: a changed vape-only value moves the points before the quit date and after slips', () => {
    const config = { ...scoringConfigV1, smokeFree: { ...scoringConfigV1.smokeFree, vapeOnly: 5 } }
    const points = (input: QuitPlanInput) =>
      componentEarned(calculateScore({ ...baseInput, tobacco: tobaccoInputForQuitPlan(input, config) }, config), 'smokeFree', 'tobaccoStatus')
    expect(points(vaper(quitDate))).toBe(5)
    expect(points(vaper('2026-12-06', { checkInDays: days(true, false, false, false, false) }))).toBe(5)
  })
})

describe('tobaccoInputForQuitPlan with a current baseline is unchanged (decision 54 regression)', () => {
  it.each([
    ['2026-11-30', [], 0],
    [quitDate, [false], 0],
    ['2026-12-03', [true, true], 6],
    ['2026-12-08', [true, false, true, false, true, false, true], 0],
    ['2026-12-04', [false, false, false], 6],
    ['2027-12-02', [], 9],
  ] as const)('on %s gives the same result with and without baseline current', (checkInDay, answers, points) => {
    const withDefault = plan(checkInDay, { checkInDays: days(...answers) })
    const explicit = plan(checkInDay, { checkInDays: days(...answers), baseline: 'current' })
    expect(tobaccoInputForQuitPlan(explicit)).toEqual(tobaccoInputForQuitPlan(withDefault))
    expect(tobaccoInputForQuitPlan(explicit)).not.toHaveProperty('inQuitPlan')
    expect(smokeFreePoints(explicit)).toBe(points)
  })
})

describe('quitPlanBaselineFor', () => {
  it.each([
    ['current', 'current'],
    ['vapeOnly', 'vapeOnly'],
    ['never', null],
    ['formerSmoker', null],
  ] as const)('%s gives %s', (status, baseline) => {
    expect(quitPlanBaselineFor(status)).toBe(baseline)
  })
})

describe('a finished plan (quit-plan 6.2 "Yes, keep my quit date", or the first anniversary, decision 61)', () => {
  const finishedPoints = (checkInDay: string, smokingAtHome = false): number | null =>
    componentEarned(
      calculateScore({ ...baseInput, tobacco: tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay, smokingAtHome }) }),
      'smokeFree',
      'tobaccoStatus',
    )

  it('is a former user with years from the quit date and no slip rule', () => {
    expect(tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: '2026-12-10', smokingAtHome: false })).toEqual({
      status: 'formerSmoker',
      yearsSinceQuit: 0,
      smokingAtHome: false,
      smokingDaysLast7: 0,
    })
    expect(finishedPoints('2026-12-10')).toBe(6)
    expect(finishedPoints('2027-12-02')).toBe(9)
    expect(finishedPoints('2031-12-02')).toBe(11)
    expect(finishedPoints('2041-12-02')).toBe(13)
    expect(finishedPoints('2026-12-10', true)).toBe(4)
  })

  it('never shows level quitPlan', () => {
    const tobacco = tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: '2026-12-10', smokingAtHome: false })
    expect(pillar(calculateScore({ ...baseInput, tobacco }), 'smokeFree').level).not.toBe('quitPlan')
  })

  it('counts a check-in day on or before the quit date as 0 years', () => {
    expect(tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: '2026-11-01', smokingAtHome: false }).yearsSinceQuit).toBe(0)
  })

  it('"Yes" with 3 slips in the last 7 days lifts that day\'s score: smoker 0 to 6, vaper 3 to 6 (ruling 7.4 D)', () => {
    // Quit date 2 Dec, scored 8 Dec, slips on 4, 6 and 8 Dec: the 3-of-7 rule puts both back at their baseline.
    const slipped = days(true, true, false, true, false, true, false)
    expect(smokeFreePoints(plan('2026-12-08', { checkInDays: slipped }))).toBe(0)
    expect(smokeFreePoints(plan('2026-12-08', { checkInDays: slipped, baseline: 'vapeOnly' }))).toBe(3)
    expect(finishedPoints('2026-12-08')).toBe(6)
  })

  it.each(['2026-12-03', '2027-06-01', '2027-12-02', '2032-01-01'])(
    'on %s scores the same as an active plan with no slips, for smokers and vapers',
    (checkInDay) => {
      expect(finishedPoints(checkInDay)).toBe(smokeFreePoints(plan(checkInDay)))
      expect(finishedPoints(checkInDay)).toBe(smokeFreePoints(plan(checkInDay, { baseline: 'vapeOnly' })))
    },
  )
})

describe('quitPlanEndingFor (decision 61 and ruling section 7: the plan ends quietly at the first anniversary)', () => {
  const ending = (checkInDay: string, checkInDays: CheckInDay[] = []) => quitPlanEndingFor({ quitDate, checkInDay, checkInDays })

  it.each(['2026-12-02', '2027-06-01', '2027-12-01'])('is still running on check-in day %s', (checkInDay) => {
    expect(ending(checkInDay)).toEqual({ ended: false })
  })

  it('ends on the check-in day a full year after the quit date (from 04:00), keeping the quit date', () => {
    expect(ending('2027-12-02', days(true, true, true, true, true, true, true))).toEqual({
      ended: true,
      endedOn: '2027-12-02',
      outcome: 'keepQuitDate',
    })
  })

  it('ends on the anniversary, not day 365, across a 29 February', () => {
    // 1 Mar 2027 to 29 Feb 2028 is 365 days; the anniversary is 1 Mar 2028.
    expect(quitPlanEndingFor({ quitDate: '2027-03-01', checkInDay: '2028-02-29', checkInDays: [] })).toEqual({ ended: false })
    expect(quitPlanEndingFor({ quitDate: '2027-03-01', checkInDay: '2028-03-01', checkInDays: [] })).toMatchObject({
      endedOn: '2028-03-01',
    })
  })

  it('ends a 29 February plan on 1 March', () => {
    expect(quitPlanEndingFor({ quitDate: '2028-02-29', checkInDay: '2029-02-28', checkInDays: [] })).toEqual({ ended: false })
    expect(quitPlanEndingFor({ quitDate: '2028-02-29', checkInDay: '2029-03-01', checkInDays: [] })).toMatchObject({
      endedOn: '2029-03-01',
    })
  })

  // Lists below end with the scored day; the guard window is the 7 check-in days before the anniversary
  // (25 Nov to 1 Dec 2027 for a 2 Dec 2026 quit date), ruling 7.4 A.
  it('removes the quit date when slips were reported on 3 or more of the 7 days before the anniversary', () => {
    expect(ending('2027-12-02', days(true, false, true, false, true, true, false, true))).toMatchObject({ outcome: 'removeQuitDate' })
    expect(ending('2027-12-02', days(true, false, true, false, true, true, true, true))).toMatchObject({ outcome: 'keepQuitDate' })
  })

  it("doesn't count a slip on the anniversary itself: the plan ended at 04:00 and no question is asked", () => {
    expect(ending('2027-12-02', days(true, true, true, true, true, false, false, false))).toMatchObject({ outcome: 'keepQuitDate' })
    expect(ending('2027-12-03', days(true, true, true, true, false, false, false, false))).toMatchObject({ outcome: 'keepQuitDate' })
  })

  it("doesn't count a slip 8 days before the anniversary", () => {
    // 24 Nov slipped, then 2 slips in 25 Nov to 1 Dec.
    expect(ending('2027-12-02', days(false, true, true, true, true, true, false, false, true))).toMatchObject({ outcome: 'keepQuitDate' })
  })

  it('opened later: judges the 7 days before the anniversary, not the days since, and keeps endedOn', () => {
    // 26 Nov to 1 Dec 2027 have 3 slips; 2 to 12 Dec 2027 have none.
    const slippedBefore = days(false, false, false, true, true, true, true, ...Array<boolean>(10).fill(true))
    expect(ending('2027-12-12', slippedBefore)).toEqual({ ended: true, endedOn: '2027-12-02', outcome: 'removeQuitDate' })
    // No slips before 2 Dec 2027; slips from 3 Dec on don't count.
    const slippedAfter = days(...Array<boolean>(7).fill(true), ...Array<boolean>(10).fill(false))
    expect(ending('2027-12-12', slippedAfter)).toEqual({ ended: true, endedOn: '2027-12-02', outcome: 'keepQuitDate' })
  })

  it('counts days missing from a short list as no slip', () => {
    expect(ending('2028-06-01', days(false, false, false))).toMatchObject({ outcome: 'keepQuitDate' })
  })

  it('follows config quitModeYears and the slip threshold', () => {
    const config = {
      ...scoringConfigV1,
      smokeFree: { ...scoringConfigV1.smokeFree, quitModeYears: 2, quitModeSmokingDaysForCurrent: 2 },
    }
    expect(quitPlanEndingFor({ quitDate, checkInDay: '2027-12-02', checkInDays: [] }, config)).toEqual({ ended: false })
    expect(quitPlanEndingFor({ quitDate, checkInDay: '2028-12-02', checkInDays: days(false, false, true) }, config)).toEqual({
      ended: true,
      endedOn: '2028-12-02',
      outcome: 'removeQuitDate',
    })
  })

  it('refuses days that are not real check-in days', () => {
    expect(() => quitPlanEndingFor({ quitDate: '2026-02-30', checkInDay: '2026-12-03', checkInDays: [] })).toThrow(/quitDate/)
  })

  it('agrees with the score: the plan ends on the first day yearsSinceQuit reaches quitModeYears', async () => {
    await fc.assert(
      fc.property(
        fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2060-12-31T00:00:00Z'), noInvalidDate: true }),
        fc.integer({ min: 300, max: 400 }),
        (quit, offset) => {
          const input = { quitDate: isoDayOf(quit), checkInDay: isoDayOf(dayAfter(quit, offset)), smokingAtHome: false, checkInDays: [] }
          const years = tobaccoInputForQuitPlan(input).yearsSinceQuit ?? 0
          expect(quitPlanEndingFor(input).ended).toBe(years >= scoringConfigV1.smokeFree.quitModeYears)
        },
      ),
      { seed: 61, numRuns: 500 },
    )
  })
})

describe('vape-only quit plan properties', () => {
  const quitDay = fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2060-12-31T00:00:00Z'), noInvalidDate: true })
  const answers = fc.array(fc.option(fc.boolean(), { nil: null }), { maxLength: 30 })
  const params = { seed: 59, numRuns: 500 }

  const vaperAt = (quit: Date, offset: number, checkInDays: CheckInDay[]): QuitPlanInput => ({
    quitDate: isoDayOf(quit),
    checkInDay: isoDayOf(dayAfter(quit, offset)),
    smokingAtHome: false,
    checkInDays,
    baseline: 'vapeOnly',
  })

  it('never scores a vaper below the vape-only points and never as current, whatever the slips', async () => {
    await fc.assert(
      fc.property(quitDay, fc.integer({ min: -400, max: 7000 }), answers, (quit, offset, slips) => {
        const input = vaperAt(quit, offset, slips.map(checkIn))
        expect(tobaccoInputForQuitPlan(input).status).not.toBe('current')
        expect(smokeFreePoints(input)).toBeGreaterThanOrEqual(scoringConfigV1.smokeFree.vapeOnly)
      }),
      params,
    )
  })

  it('never lowers the points as days pass without slips', async () => {
    await fc.assert(
      fc.property(quitDay, fc.integer({ min: -10, max: 7000 }), (quit, offset) => {
        expect(smokeFreePoints(vaperAt(quit, offset + 1, []))).toBeGreaterThanOrEqual(smokeFreePoints(vaperAt(quit, offset, [])) ?? 0)
      }),
      params,
    )
  })

  it('shows level quitPlan exactly while the vaper still counts as vape-only', async () => {
    await fc.assert(
      fc.property(quitDay, fc.integer({ min: -400, max: 800 }), answers, (quit, offset, slips) => {
        const input = vaperAt(quit, offset, slips.map(checkIn))
        const isVapeOnly = tobaccoInputForQuitPlan(input).status === 'vapeOnly'
        expect(pillar(smokeFreeResult(input), 'smokeFree').level === 'quitPlan').toBe(isVapeOnly)
      }),
      params,
    )
  })
})
