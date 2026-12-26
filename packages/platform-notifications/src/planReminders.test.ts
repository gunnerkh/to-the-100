import { describe, expect, it } from 'vitest'

import { addDays, reminderDate, weekdayOf } from './localTime'
import { isInQuietHours, outsideQuietHours, planReminders, reminderIdsInHorizon, reminderIdsToCancel } from './planReminders'
import type { ReminderSettings, ReminderState } from './types'

// Friday 4 Dec 2026. Saturday 5, Sunday 6, Monday 7.
const today = '2026-12-04'

const state = (overrides: Partial<ReminderState> = {}): ReminderState => ({
  today,
  now: '09:00',
  checkInDoneDays: [],
  reviewDoneDays: [],
  onboardingDay: '2026-11-01',
  ...overrides,
})

const checkInOnly = (time: string): ReminderSettings => ({ checkIn: { time }, weeklyReview: null })
const reviewOnly = (weeklyReview: ReminderSettings['weeklyReview']): ReminderSettings => ({ checkIn: null, weeklyReview })

// The check-in day a reminder at `day` and `time` belongs to, read through the plan (RF-95: the reminders use
// core-scoring's `checkInDayFor`, no copy of their own): the one done check-in day that drops that reminder.
const checkInDayOfReminder = (day: string, time: string, options: { dayStartsAt?: string } = {}): string => {
  const silencing = [addDays(day, -1), day].filter((done) => {
    const at = state({ today: addDays(day, -1), now: '23:59', checkInDoneDays: [done] })
    return !planReminders(checkInOnly(time), at, { horizonDays: 2, ...options }).some((reminder) => reminder.day === day)
  })
  expect(silencing).toHaveLength(1)
  return silencing[0]!
}

describe('local days', () => {
  it('knows the weekday and adds days across months, years and daylight-saving dates', () => {
    expect(weekdayOf(today)).toBe(5)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24')
  })

  it('refuses days and times that are not real', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError)
    expect(() => planReminders(checkInOnly('24:00'), state())).toThrow(RangeError)
    expect(() => planReminders(checkInOnly('8:00'), state())).toThrow(RangeError)
    expect(() => planReminders(checkInOnly('08:00'), state({ today: '04/12/2026' }))).toThrow(RangeError)
  })

  it('builds the phone-local date for the adapter', () => {
    const date = reminderDate({ day: '2026-12-05', time: '07:30' })
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()]).toEqual([2026, 11, 5, 7, 30])
  })
})

describe('a review day that changes later', () => {
  it('the old day counts before the change, the new one from it on', () => {
    // Sunday until 9 Dec, Monday from 10 Dec: Sunday 6, then Monday 14. Not Monday 7, not Sunday 13.
    const settings = reviewOnly({ weekday: 'mon', changed: { from: '2026-12-10', before: 'sun' } })
    expect(planReminders(settings, state()).map((reminder) => reminder.id)).toEqual(['weeklyReview:2026-12-06', 'weeklyReview:2026-12-14'])
  })

  it('refuses a start that is not a day', () => {
    expect(() => planReminders(reviewOnly({ weekday: 'mon', changed: { from: 'soon', before: 'sun' } }), state())).toThrow(RangeError)
  })
})

describe('quiet hours', () => {
  it('runs from 21:30 to 08:00', () => {
    expect(['21:30', '23:59', '00:00', '07:59'].map(isInQuietHours)).toEqual([true, true, true, true])
    expect(['21:29', '08:00', '18:00'].map(isInQuietHours)).toEqual([false, false, false])
  })

  it('moves a time inside them to 08:00 the same day', () => {
    expect(outsideQuietHours('22:15')).toBe('08:00')
    expect(outsideQuietHours('06:00')).toBe('08:00')
    expect(outsideQuietHours('21:29')).toBe('21:29')
  })
})

describe('planReminders: check-in', () => {
  it('plans one reminder a day at the user time over the horizon, ids per day', () => {
    const plan = planReminders(checkInOnly('19:00'), state())
    expect(plan).toHaveLength(14)
    expect(plan[0]).toEqual({ id: 'checkIn:2026-12-04', kind: 'checkIn', day: today, time: '19:00', bodyKey: 'notifications.checkIn.body' })
    expect(plan.at(-1)?.day).toBe('2026-12-17')
  })

  it('skips today when the time has passed or is now', () => {
    expect(planReminders(checkInOnly('09:00'), state())[0]?.day).toBe('2026-12-05')
    expect(planReminders(checkInOnly('08:59'), state())[0]?.day).toBe('2026-12-05')
    expect(planReminders(checkInOnly('09:01'), state())[0]?.day).toBe(today)
  })

  it('skips a day whose check-in is done', () => {
    const plan = planReminders(checkInOnly('19:00'), state({ checkInDoneDays: [today, '2026-12-06'] }))
    expect(plan.map((reminder) => reminder.day).slice(0, 3)).toEqual(['2026-12-05', '2026-12-07', '2026-12-08'])
  })

  it('keeps a check-in time the user set in quiet hours', () => {
    expect(planReminders(checkInOnly('22:30'), state())[0]).toMatchObject({ day: today, time: '22:30' })
    expect(planReminders(checkInOnly('06:45'), state())[0]).toMatchObject({ day: '2026-12-05', time: '06:45' })
  })

  it('counts a reminder before 04:00 toward the check-in day before', () => {
    expect(checkInDayOfReminder('2026-12-05', '01:30')).toBe(today)
    expect(checkInDayOfReminder('2026-12-05', '04:00')).toBe('2026-12-05')
    const plan = planReminders(checkInOnly('01:30'), state({ checkInDoneDays: [today] }))
    expect(plan[0]?.day).toBe('2026-12-06')
  })

  it('plans nothing when the reminder is off', () => {
    expect(planReminders({ checkIn: null, weeklyReview: null }, state())).toEqual([])
  })
})

describe('planReminders: weekly review', () => {
  it('plans the review day at 18:00 by default, with its own text key', () => {
    const plan = planReminders(reviewOnly({ weekday: 'sun' }), state())
    expect(plan).toEqual([
      { id: 'weeklyReview:2026-12-06', kind: 'weeklyReview', day: '2026-12-06', time: '18:00', bodyKey: 'notifications.weeklyReview.body' },
      { id: 'weeklyReview:2026-12-13', kind: 'weeklyReview', day: '2026-12-13', time: '18:00', bodyKey: 'notifications.weeklyReview.body' },
    ])
  })

  it('uses the user time and maps sat, sun and mon to the right weekdays', () => {
    for (const [weekday, number] of [['sat', 6], ['sun', 0], ['mon', 1]] as const) {
      const [first] = planReminders(reviewOnly({ weekday, time: '10:00' }), state())
      expect(weekdayOf(first!.day)).toBe(number)
      expect(first!.time).toBe('10:00')
    }
  })

  it('moves a review time in quiet hours to 08:00 on the review day', () => {
    expect(planReminders(reviewOnly({ weekday: 'sat', time: '22:00' }), state())[0]).toMatchObject({ day: '2026-12-05', time: '08:00' })
    expect(planReminders(reviewOnly({ weekday: 'sat', time: '06:00' }), state())[0]).toMatchObject({ day: '2026-12-05', time: '08:00' })
  })

  it('skips a saved review and a review day already past its time today', () => {
    const saturday = state({ today: '2026-12-05', now: '19:00' })
    expect(planReminders(reviewOnly({ weekday: 'sat' }), saturday)[0]?.day).toBe('2026-12-12')
    const saved = state({ reviewDoneDays: ['2026-12-05'] })
    expect(planReminders(reviewOnly({ weekday: 'sat' }), saved)[0]?.day).toBe('2026-12-12')
  })

  it('sends none on onboarding day 1 or 2, and from day 3 on', () => {
    // Onboarding on Friday: Saturday is day 2 (no reminder), the next Saturday is day 9.
    expect(planReminders(reviewOnly({ weekday: 'sat' }), state({ onboardingDay: today })).map((reminder) => reminder.day)).toEqual(['2026-12-12'])
    // Onboarding on Thursday: Saturday is day 3.
    expect(planReminders(reviewOnly({ weekday: 'sat' }), state({ onboardingDay: '2026-12-03' }))[0]?.day).toBe('2026-12-05')
    // Onboarding on Saturday morning: that Saturday is day 1.
    const onboardedToday = state({ today: '2026-12-05', now: '08:30', onboardingDay: '2026-12-05' })
    expect(planReminders(reviewOnly({ weekday: 'sat' }), onboardedToday)[0]?.day).toBe('2026-12-12')
  })

  it('sends none before onboarding is done', () => {
    expect(planReminders(reviewOnly({ weekday: 'sat' }), state({ onboardingDay: null }))).toEqual([])
    expect(planReminders({ checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sat' } }, state({ onboardingDay: null }))).toEqual([])
  })
})

describe('planReminders: both and options', () => {
  it('orders reminders by day, then time', () => {
    const plan = planReminders({ checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sat', time: '10:00' } }, state(), { horizonDays: 2 })
    expect(plan.map((reminder) => reminder.id)).toEqual(['checkIn:2026-12-04', 'weeklyReview:2026-12-05', 'checkIn:2026-12-05'])
  })

  it('takes another horizon and day start, and refuses a horizon outside 1 to 28', () => {
    expect(planReminders(checkInOnly('19:00'), state(), { horizonDays: 3 })).toHaveLength(3)
    expect(checkInDayOfReminder('2026-12-05', '04:30', { dayStartsAt: '05:00' })).toBe(today)
    expect(() => planReminders(checkInOnly('19:00'), state(), { horizonDays: 0 })).toThrow(RangeError)
    expect(() => planReminders(checkInOnly('19:00'), state(), { horizonDays: 29 })).toThrow(RangeError)
  })

  it('cancels from two days before today to one more horizon after this one (plans made before a time-zone change)', () => {
    expect(reminderIdsToCancel('2026-12-04', { horizonDays: 2 })).toEqual(
      ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].flatMap((day) => [
        `checkIn:${day}`,
        `weeklyReview:${day}`,
      ]),
    )
    expect(() => reminderIdsToCancel('2026-12-04', { horizonDays: 29 })).toThrow(RangeError)
  })

  it('lists every id the horizon can hold, for cancelling', () => {
    expect(reminderIdsInHorizon(today, { horizonDays: 2 })).toEqual([
      'checkIn:2026-12-04',
      'weeklyReview:2026-12-04',
      'checkIn:2026-12-05',
      'weeklyReview:2026-12-05',
    ])
  })

  it('never puts user data in a request: only ids, kinds, days, times and text keys', () => {
    const plan = planReminders({ checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sun' } }, state())
    for (const reminder of plan) {
      expect(Object.keys(reminder).sort()).toEqual(['bodyKey', 'day', 'id', 'kind', 'time'])
      expect(reminder.bodyKey).toMatch(/^notifications\.[a-zA-Z]+\.body$/)
    }
    expect(addDays(today, 13)).toBe(plan.filter((reminder) => reminder.kind === 'checkIn').at(-1)?.day)
  })
})
