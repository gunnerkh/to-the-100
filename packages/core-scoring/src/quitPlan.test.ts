import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import type { CheckInDay } from './checkInInputs'
import { tobaccoInputForQuitPlan, type QuitPlanInput } from './quitPlan'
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

  it('is current up to the quit date and a former smoker from the next day', () => {
    fc.assert(
      fc.property(quitDay, fc.integer({ min: -400, max: 400 }), (quit, offset) => {
        expect(tobaccoInputForQuitPlan(at(quit, offset)).status).toBe(offset <= 0 ? 'current' : 'formerSmoker')
      }),
      params,
    )
  })

  it('never lowers the points as days pass without slips', () => {
    fc.assert(
      fc.property(quitDay, fc.integer({ min: -10, max: 7000 }), (quit, offset) => {
        expect(smokeFreePoints(at(quit, offset + 1))).toBeGreaterThanOrEqual(smokeFreePoints(at(quit, offset)) ?? 0)
      }),
      params,
    )
  })
})
