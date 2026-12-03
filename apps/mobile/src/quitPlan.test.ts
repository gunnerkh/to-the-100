import type { TobaccoInput } from '@tothe100/platform-storage'
import { checkInRecord } from './checkInTestHarness'
import { emptyTobacco } from './onboardingAnswers'
import {
  anniversaryDayKeys,
  canStartQuitPlan,
  endedQuitPlanRow,
  freeDaysCount,
  quitDateOptionsFor,
  quitDateToSave,
  quitPhaseFor,
  quitProductFor,
  scoringQuitPlanFor,
  tobaccoRowFromOnboarding,
  withoutPlan,
  withPlanKept,
  withQuitDate,
} from './quitPlan'

const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-10', stoppedAgo: null }
const active = (quitDate: string, products: string[] = ['cigarettes']): TobaccoInput => ({ ...smoker, products, status: 'quitting', quitDate })
const slips = (...days: string[]) => days.map((day) => checkInRecord(day, { smokeFree: false }))

describe('the one-time copy from onboarding (architecture 6.3 section 1)', () => {
  it('copies the answer with answered_on = the day onboarding finished', () => {
    expect(tobaccoRowFromOnboarding({ ...emptyTobacco, status: 'yes', products: ['vape'], perDay: 5, smokeAtHome: true }, '2026-11-20')).toEqual({
      status: 'current',
      quitDate: null,
      products: ['vape'],
      smokingAtHome: true,
      answeredOn: '2026-11-20',
      stoppedAgo: null,
    })
    expect(tobaccoRowFromOnboarding({ ...emptyTobacco, status: 'usedTo', stoppedAgo: '1to5', smokeAtHome: false }, '2026-11-20')).toMatchObject({
      status: 'former',
      stoppedAgo: '1to5',
      products: [],
    })
  })

  it('copies nothing when the tobacco question was skipped', () => {
    expect(tobaccoRowFromOnboarding(emptyTobacco, '2026-11-20')).toBeNull()
  })
})

describe('who can start, and smoker or vaper wording (2.1)', () => {
  it('a current smoker or a vape-only user with consent; never with consent off, a never-user, a quitter or a plan', () => {
    expect(canStartQuitPlan(smoker, true)).toBe(true)
    expect(canStartQuitPlan({ ...smoker, products: ['vape'] }, true)).toBe(true)
    expect(canStartQuitPlan(smoker, false)).toBe(false)
    expect(canStartQuitPlan({ ...smoker, status: 'never', products: [] }, true)).toBe(false)
    expect(canStartQuitPlan({ ...smoker, status: 'former', products: [] }, true)).toBe(false)
    expect(canStartQuitPlan(active('2026-12-04'), true)).toBe(false)
    expect(canStartQuitPlan(null, true)).toBe(false)
  })

  it('vape only is a vaper; vape with any tobacco, heated tobacco included, is a smoker', () => {
    expect(quitProductFor({ products: ['vape'] })).toBe('vape')
    expect(quitProductFor({ products: ['vape', 'cigarettes'] })).toBe('smoke')
    expect(quitProductFor({ products: ['vape', 'heated'] })).toBe('smoke')
    expect(quitProductFor({ products: ['heated'] })).toBe('smoke')
  })
})

describe('phase and the dates (4, 3.2)', () => {
  it('ahead before the quit date, day 1 on it, day N after (check-in days)', () => {
    expect(quitPhaseFor('2026-12-04', '2026-12-03')).toEqual({ kind: 'ahead', day: 0 })
    expect(quitPhaseFor('2026-12-04', '2026-12-04')).toEqual({ kind: 'dayOne', day: 1 })
    expect(quitPhaseFor('2026-12-04', '2026-12-15')).toEqual({ kind: 'dayN', day: 12 })
    // Across a month and a year boundary.
    expect(quitPhaseFor('2026-12-31', '2027-01-01')).toEqual({ kind: 'dayN', day: 2 })
  })

  it('Today, Tomorrow and 13 later days, from the check-in day', () => {
    const options = quitDateOptionsFor('2026-12-02')
    expect(options.today).toBe('2026-12-02')
    expect(options.tomorrow).toBe('2026-12-03')
    expect(options.later).toHaveLength(13)
    expect(options.later[0]).toBe('2026-12-04')
    expect(options.later.at(-1)).toBe('2026-12-16')
  })

  it('a quit date is never in the past: "Today" chosen at 03:58 and saved at 04:01 saves the new check-in day', () => {
    expect(quitDateToSave('2026-12-02', '2026-12-03')).toBe('2026-12-03')
    expect(quitDateToSave('2026-12-05', '2026-12-03')).toBe('2026-12-05')
  })
})

describe('the row in each state (architecture 6.3 table)', () => {
  it('setting or moving a date keeps answered_on; stop and "No" remove the date and keep it; "Yes" moves it', () => {
    expect(withQuitDate(smoker, '2026-12-04')).toEqual({ ...smoker, status: 'quitting', quitDate: '2026-12-04' })
    expect(withoutPlan(active('2026-12-04'))).toEqual({ ...smoker, status: 'current', quitDate: null })
    expect(withPlanKept(active('2026-11-01'), '2026-12-10')).toEqual({ ...smoker, status: 'former', quitDate: '2026-11-01', answeredOn: '2026-12-10' })
  })

  it('scores an active plan, a finished one, or none', () => {
    expect(scoringQuitPlanFor(active('2026-12-04'))).toEqual({ status: 'active', quitDate: '2026-12-04' })
    expect(scoringQuitPlanFor(withPlanKept(active('2026-11-01'), '2026-12-10'))).toEqual({ status: 'finished', quitDate: '2026-11-01' })
    expect(scoringQuitPlanFor(smoker)).toBeNull()
    expect(scoringQuitPlanFor(null)).toBeNull()
  })
})

describe('the first anniversary ends the plan quietly (6.3, decision 61, ruling 7)', () => {
  const quitDate = '2026-12-02'

  it('still active on the day before the anniversary', () => {
    expect(endedQuitPlanRow(active(quitDate), '2027-12-01', [])).toBeNull()
  })

  it('fewer than 3 slip days in the 7 days before: finished as "Yes", the quit date kept, answered_on = the anniversary', () => {
    const row = endedQuitPlanRow(active(quitDate), '2027-12-02', slips('2027-11-30', '2027-12-01'))
    expect(row).toEqual({ ...smoker, status: 'former', quitDate, answeredOn: '2027-12-02' })
  })

  it('3 or more slip days: removed as "No, not right now", answered_on unchanged (the guard)', () => {
    const row = endedQuitPlanRow(active(quitDate), '2027-12-02', slips('2027-11-25', '2027-11-28', '2027-12-01'))
    expect(row).toEqual({ ...smoker, status: 'current', quitDate: null, answeredOn: '2026-11-10' })
  })

  it('a slip on the anniversary day itself is not in the window (QF3, Q61-7)', () => {
    const row = endedQuitPlanRow(active(quitDate), '2027-12-02', slips('2027-11-30', '2027-12-01', '2027-12-02'))
    expect(row?.status).toBe('former')
  })

  it('a slip 8 days before the anniversary is outside the window', () => {
    const row = endedQuitPlanRow(active(quitDate), '2027-12-02', slips('2027-11-24', '2027-11-30', '2027-12-01'))
    expect(row?.status).toBe('former')
  })

  it('opened 20 days late: the same outcome and the same answered_on as on the day', () => {
    const records = slips('2027-11-30', '2027-12-01')
    expect(endedQuitPlanRow(active(quitDate), '2027-12-22', records)).toEqual(endedQuitPlanRow(active(quitDate), '2027-12-02', records))
  })

  it('unanswered days are not slips: a plan with no check-ins for months finishes as "Yes"', () => {
    expect(endedQuitPlanRow(active(quitDate), '2027-12-02', [])?.status).toBe('former')
  })

  it('a 29 February quit date is still active on 28 February and ends on 1 March', () => {
    expect(endedQuitPlanRow(active('2028-02-29'), '2029-02-28', [])).toBeNull()
    expect(endedQuitPlanRow(active('2028-02-29'), '2029-03-01', [])).toMatchObject({ status: 'former', answeredOn: '2029-03-01' })
  })

  it('works the same for a vaper, and stores nothing else (no flag, reason or count)', () => {
    const row = endedQuitPlanRow(active(quitDate, ['vape']), '2027-12-02', slips('2027-11-26', '2027-11-27', '2027-11-28'))
    expect(row).toEqual({ ...smoker, products: ['vape'], status: 'current', quitDate: null })
    expect(Object.keys(row ?? {}).sort()).toEqual(Object.keys(smoker).sort())
  })

  it('reads the days from a little before the guard window to today', () => {
    expect(anniversaryDayKeys(quitDate, '2027-11-23')).toEqual([])
    const keys = anniversaryDayKeys(quitDate, '2027-12-02')
    expect(keys[0]).toBe('2027-11-24')
    expect(keys.at(-1)).toBe('2027-12-02')
  })

  it('a plan that is not active never ends', () => {
    expect(endedQuitPlanRow(smoker, '2030-01-01', [])).toBeNull()
  })
})

describe('smoke-free days so far (5.1 D)', () => {
  it('counts "Yes" from the quit date to today; never slips, never days before the plan', () => {
    const records = [
      checkInRecord('2026-11-30', { smokeFree: true }),
      checkInRecord('2026-12-02', { smokeFree: true }),
      checkInRecord('2026-12-03', { smokeFree: false }),
      checkInRecord('2026-12-04', { smokeFree: true }),
      checkInRecord('2026-12-05', { mood: 3 }),
    ]
    expect(freeDaysCount(records, '2026-12-02', '2026-12-05')).toBe(2)
  })
})
