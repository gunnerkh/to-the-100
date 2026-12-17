/**
 * QA edge cases for the local reminders (Malik, round 26; stories NT1-NT5 in docs/product/stories/notifications.md).
 * The 04:00 day boundary, the quiet-hours edges, daylight-saving and time-zone changes, cancel-all twice and the
 * onboarding day 1-2 rule. Known bugs are `it.fails` until fixed, then become `it` (as in core-scoring knownBugs).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { addDays, reminderDate, weekdayOf } from './localTime'
import { createMemoryNotifier } from './memoryNotifier'
import { isInQuietHours, outsideQuietHours, planReminders } from './planReminders'
import { cancelAllReminders, syncReminders } from './reminderSync'
import type { LocalNotifier, ReminderSettings, ReminderState } from './types'

// Friday 4 Dec 2026. Saturday 5, Sunday 6, Monday 7.
const state = (overrides: Partial<ReminderState> = {}): ReminderState => ({
  today: '2026-12-04',
  now: '09:00',
  checkInDoneDays: [],
  reviewDoneDays: [],
  onboardingDay: '2026-11-01',
  ...overrides,
})

const checkInOnly = (time: string): ReminderSettings => ({ checkIn: { time }, weeklyReview: null })
const reviewOnly = (weeklyReview: ReminderSettings['weeklyReview']): ReminderSettings => ({ checkIn: null, weeklyReview })
const days = (settings: ReminderSettings, at: ReminderState) => planReminders(settings, at).map((reminder) => reminder.day)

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

describe('the 04:00 check-in day boundary', () => {
  it('puts 03:59 and midnight in the check-in day before, 04:00 in the same day, across a month and a year', () => {
    expect(checkInDayOfReminder('2026-12-05', '03:59')).toBe('2026-12-04')
    expect(checkInDayOfReminder('2026-12-05', '00:00')).toBe('2026-12-04')
    expect(checkInDayOfReminder('2026-12-05', '04:00')).toBe('2026-12-05')
    expect(checkInDayOfReminder('2027-01-01', '03:00')).toBe('2026-12-31')
    expect(checkInDayOfReminder('2027-03-01', '01:00')).toBe('2027-02-28')
  })

  it('at 02:00, with yesterday\'s check-in done, skips tonight\'s 03:59 reminder but keeps a 04:00 one', () => {
    // At 02:00 on Friday it is still check-in day Thursday 3 Dec, and that check-in is done.
    const night = state({ now: '02:00', checkInDoneDays: ['2026-12-03'] })
    expect(days(checkInOnly('03:59'), night)[0]).toBe('2026-12-05')
    expect(days(checkInOnly('04:00'), night)[0]).toBe('2026-12-04')
  })

  it('a check-in done on Friday silences the 03:59 reminder early on Saturday, not the one on Sunday', () => {
    const plan = days(checkInOnly('03:59'), state({ now: '05:00', checkInDoneDays: ['2026-12-04'] }))
    expect(plan.slice(0, 2)).toEqual(['2026-12-06', '2026-12-07'])
  })

  it('a check-in done on Friday does not silence a 04:00 reminder on Saturday', () => {
    const plan = days(checkInOnly('04:00'), state({ now: '05:00', checkInDoneDays: ['2026-12-04'] }))
    expect(plan[0]).toBe('2026-12-05')
  })

  it('follows another day start from the scoring config', () => {
    const plan = planReminders(checkInOnly('04:30'), state({ now: '06:00', checkInDoneDays: ['2026-12-04'] }), {
      dayStartsAt: '05:00',
    })
    expect(plan[0]?.day).toBe('2026-12-06')
  })

  it('a weekly review time in the night stays on the review day (08:00), never the day before', () => {
    expect(planReminders(reviewOnly({ weekday: 'sat', time: '03:00' }), state())[0]).toMatchObject({
      day: '2026-12-05',
      time: '08:00',
    })
  })
})

describe('quiet hours edges (NT3: 21:29 fires, 21:30 does not; 07:59 does not, 08:00 fires)', () => {
  const edges = [
    ['21:29', false, '21:29'],
    ['21:30', true, '08:00'],
    ['07:59', true, '08:00'],
    ['08:00', false, '08:00'],
  ] as const

  it.each(edges)('%s: in quiet hours %s, review moves to %s', (time, quiet, moved) => {
    expect(isInQuietHours(time)).toBe(quiet)
    expect(outsideQuietHours(time)).toBe(moved)
    expect(planReminders(reviewOnly({ weekday: 'sat', time }), state())[0]).toMatchObject({ day: '2026-12-05', time: moved })
  })

  it.each(edges)('%s: a check-in time the user set stays as set', (time) => {
    const saturday = planReminders(checkInOnly(time), state()).find((reminder) => reminder.day === '2026-12-05')
    expect(saturday).toMatchObject({ day: '2026-12-05', time })
  })

  it('nothing the planner moves lands inside quiet hours: every review time of the day', () => {
    for (let minutes = 0; minutes < 24 * 60; minutes += 1) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
      const [first] = planReminders(reviewOnly({ weekday: 'sat', time }), state())
      expect(isInQuietHours(first!.time)).toBe(false)
      expect(first!.day).toBe('2026-12-05')
    }
  })

  it('on the review day, a review moved to 08:00 is planned at 07:59 and not at 08:00 or later', () => {
    const settings = reviewOnly({ weekday: 'sat', time: '22:00' })
    expect(days(settings, state({ today: '2026-12-05', now: '07:59' }))[0]).toBe('2026-12-05')
    expect(days(settings, state({ today: '2026-12-05', now: '08:00' }))[0]).toBe('2026-12-12')
  })
})

describe('daylight saving (NT1: still fires at the chosen clock time)', () => {
  // Node reads a changed TZ at once. Through globalThis, because this package has no Node types; the precondition
  // below fails loudly if the zone did not take.
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const originalTz = env.TZ
  beforeAll(() => {
    env.TZ = 'Europe/Berlin'
  })
  afterAll(() => {
    if (originalTz === undefined) delete env.TZ
    else env.TZ = originalTz
  })

  it('precondition: the test runs in Berlin time (CET in winter, CEST in summer)', () => {
    expect(new Date(2027, 0, 15, 12).getTimezoneOffset()).toBe(-60)
    expect(new Date(2027, 6, 15, 12).getTimezoneOffset()).toBe(-120)
  })

  it('plans the same clock time every day across the spring-forward Sunday (28 Mar 2027), one per day', () => {
    const plan = planReminders(
      { checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sun' } },
      state({ today: '2027-03-22', onboardingDay: '2027-01-01' }),
    )
    const checkIns = plan.filter((reminder) => reminder.kind === 'checkIn')
    expect(checkIns.map((reminder) => reminder.day)).toEqual(Array.from({ length: 14 }, (_, index) => addDays('2027-03-22', index)))
    expect(new Set(checkIns.map((reminder) => reminder.time))).toEqual(new Set(['19:00']))
    expect(plan.filter((reminder) => reminder.kind === 'weeklyReview').map((reminder) => reminder.day)).toEqual(['2027-03-28', '2027-04-04'])
    expect(new Set(plan.map((reminder) => reminder.id)).size).toBe(plan.length)
  })

  it('the adapter date keeps 19:00 local: 23 hours between Saturday and Sunday in spring, 25 in autumn', () => {
    const hour = 60 * 60 * 1000
    const spring = [reminderDate({ day: '2027-03-27', time: '19:00' }), reminderDate({ day: '2027-03-28', time: '19:00' })]
    expect(spring.map((date) => date.getHours())).toEqual([19, 19])
    expect(spring[1]!.getTime() - spring[0]!.getTime()).toBe(23 * hour)
    const autumn = [reminderDate({ day: '2026-10-24', time: '19:00' }), reminderDate({ day: '2026-10-25', time: '19:00' })]
    expect(autumn.map((date) => date.getHours())).toEqual([19, 19])
    expect(autumn[1]!.getTime() - autumn[0]!.getTime()).toBe(25 * hour)
  })

  it('a check-in time in the skipped hour (02:30 on 28 Mar 2027) fires once, just after the change (03:30)', () => {
    const date = reminderDate({ day: '2027-03-28', time: '02:30' })
    expect(date.toISOString()).toBe('2027-03-28T01:30:00.000Z')
    expect([date.getHours(), date.getMinutes()]).toEqual([3, 30])
  })

  it('RF-95: a 02:30 reminder on the spring-forward Sunday fires at 03:30 and still counts toward Saturday', () => {
    expect(checkInDayOfReminder('2027-03-28', '02:30')).toBe('2027-03-27')
    expect(checkInDayOfReminder('2027-03-28', '03:59')).toBe('2027-03-27')
    expect(checkInDayOfReminder('2027-03-28', '04:00')).toBe('2027-03-28')
  })

  it('a check-in time in the repeated hour (02:30 on 25 Oct 2026) has one id and one date, the first 02:30', () => {
    const plan = planReminders(checkInOnly('02:30'), state({ today: '2026-10-24', now: '12:00' }), { horizonDays: 3 })
    expect(plan.filter((reminder) => reminder.day === '2026-10-25')).toHaveLength(1)
    expect(reminderDate({ day: '2026-10-25', time: '02:30' }).toISOString()).toBe('2026-10-25T00:30:00.000Z')
  })
})

// RF-95: the one place the shared `checkInDayFor` differs from the reminders' old string copy. In Eastern European
// time the spring-forward change skips 03:00 to 04:00, so a 03:30 reminder fires at 04:30, in Sunday's check-in day.
// The old copy counted it toward Saturday and dropped it if Saturday's check-in was done.
describe('daylight saving across 04:00 (Helsinki, 28 Mar 2027)', () => {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const originalTz = env.TZ
  beforeAll(() => {
    env.TZ = 'Europe/Helsinki'
  })
  afterAll(() => {
    if (originalTz === undefined) delete env.TZ
    else env.TZ = originalTz
  })

  it('precondition: 03:30 on 28 Mar 2027 is skipped and becomes 04:30', () => {
    expect(reminderDate({ day: '2027-03-28', time: '03:30' }).getHours()).toBe(4)
  })

  it('a 03:30 reminder that fires at 04:30 belongs to Sunday, so Saturday\'s check-in does not drop it', () => {
    expect(checkInDayOfReminder('2027-03-28', '03:30')).toBe('2027-03-28')
    expect(checkInDayOfReminder('2027-03-28', '02:59')).toBe('2027-03-27')
    expect(checkInDayOfReminder('2027-03-29', '03:30')).toBe('2027-03-28')
  })
})

describe('time-zone change (NT1; the app calls syncReminders with the new local today and now)', () => {
  const checkIn = checkInOnly('19:00')

  it('flying east (Baku 20:00 Friday to Tokyo 01:00 Saturday): one reminder a day at 19:00 Tokyo time, nothing doubled', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, checkIn, state({ now: '20:00', checkInDoneDays: ['2026-12-04'] }))
    const plan = await syncReminders(notifier, checkIn, state({ today: '2026-12-05', now: '01:00', checkInDoneDays: ['2026-12-04'] }))
    expect(notifier.waiting()).toEqual(plan)
    expect(plan.map((reminder) => reminder.day)).toEqual(Array.from({ length: 14 }, (_, index) => addDays('2026-12-05', index)))
    expect(new Set(plan.map((reminder) => reminder.time))).toEqual(new Set(['19:00']))
  })

  it('flying west (Tokyo 10:00 Saturday to New York 20:00 Friday): Friday 19:00 has passed, no reminder for it', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, checkIn, state({ today: '2026-12-05', now: '10:00' }))
    await syncReminders(notifier, checkIn, state({ today: '2026-12-04', now: '20:00' }))
    const waiting = notifier.waiting()
    expect(waiting.some((reminder) => reminder.day === '2026-12-04')).toBe(false)
    expect(waiting[0]?.day).toBe('2026-12-05')
    expect(new Set(waiting.map((reminder) => reminder.id)).size).toBe(waiting.length)
  })

  // Was a known bug (Malik, 4 Dec 2026): syncReminders cancelled ids only from the new "today" on, so after the local
  // day went back the old plan's last day (checkIn:2026-12-18 here) stayed waiting. Fixed: it also cancels as many
  // days before today as the horizon (reminderIdsToCancel).
  it('flying west, then turning the check-in reminder off, leaves nothing waiting', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, checkIn, state({ today: '2026-12-05', now: '10:00' }))
    await syncReminders(notifier, { checkIn: null, weeklyReview: null }, state({ today: '2026-12-04', now: '20:00' }))
    expect(notifier.waiting()).toEqual([])
  })
})

describe('cancel all (NT5)', () => {
  const counting = () => {
    const notifier = createMemoryNotifier()
    let cancelAllCalls = 0
    const wrapped: LocalNotifier & { calls: () => number } = {
      ...notifier,
      cancelAll: async () => {
        cancelAllCalls += 1
        await notifier.cancelAll()
      },
      calls: () => cancelAllCalls,
    }
    return { notifier, wrapped }
  }

  it('twice in a row (a wipe finished again at start) asks the phone twice, does not throw and leaves nothing', async () => {
    const { notifier, wrapped } = counting()
    await syncReminders(wrapped, { checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sun' } }, state())
    await cancelAllReminders(wrapped)
    await expect(cancelAllReminders(wrapped)).resolves.toBeUndefined()
    expect(wrapped.calls()).toBe(2)
    expect(notifier.waiting()).toEqual([])
  })

  it('on a phone with nothing scheduled is fine', async () => {
    const notifier = createMemoryNotifier()
    await cancelAllReminders(notifier)
    await cancelAllReminders(notifier)
    expect(notifier.waiting()).toEqual([])
  })

  it('passes an adapter failure on, so the wipe marker stays and the cancel runs again on the next start', async () => {
    const failing: LocalNotifier = {
      schedule: async () => undefined,
      cancel: async () => undefined,
      cancelAll: async () => {
        throw new Error('notifications unavailable')
      },
    }
    await expect(cancelAllReminders(failing)).rejects.toThrow('notifications unavailable')
  })

  it('after sign-out and a new onboarding, only the new times are scheduled', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, { checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sun' } }, state())
    await cancelAllReminders(notifier)
    await cancelAllReminders(notifier)
    const plan = await syncReminders(notifier, { checkIn: { time: '08:00' }, weeklyReview: { weekday: 'mon' } }, state({ onboardingDay: '2026-12-04' }))
    expect(notifier.waiting()).toEqual(plan)
    expect(new Set(plan.filter((reminder) => reminder.kind === 'checkIn').map((reminder) => reminder.time))).toEqual(new Set(['08:00']))
    // Monday 7 Dec is onboarding day 4, so its review is planned.
    expect(plan.filter((reminder) => reminder.kind === 'weeklyReview').map((reminder) => reminder.day)).toEqual(['2026-12-07', '2026-12-14'])
  })
})

describe('onboarding day 1 and 2 (NT2: no review reminder when the review day is onboarding day 1 or 2)', () => {
  // For each review weekday, onboarding (and the sync) on the review day (day 1), the day before (day 2) and two days
  // before (day 3), at 07:00.
  const cases = [
    ['sat', '2026-12-05'],
    ['sun', '2026-12-06'],
    ['mon', '2026-12-07'],
  ] as const

  it.each(cases)('%s: none on day 1 or day 2, one on day 3', (weekday, reviewDay) => {
    const settings = reviewOnly({ weekday, time: '18:00' })
    const firstReview = (onboardingDay: string) =>
      days(settings, state({ today: onboardingDay, now: '07:00', onboardingDay }))[0]
    expect(firstReview(reviewDay)).toBe(addDays(reviewDay, 7))
    expect(firstReview(addDays(reviewDay, -1))).toBe(addDays(reviewDay, 7))
    expect(firstReview(addDays(reviewDay, -2))).toBe(reviewDay)
    expect(weekdayOf(reviewDay)).toBe({ sat: 6, sun: 0, mon: 1 }[weekday])
  })

  it('onboarding on the review day itself, in the morning before the review time: no review that day', () => {
    const sunday = state({ today: '2026-12-06', now: '08:30', onboardingDay: '2026-12-06' })
    expect(days(reviewOnly({ weekday: 'sun' }), sunday)).toEqual(['2026-12-13'])
  })

  it('check-in reminders are not held back on day 1 and day 2', () => {
    const onboarded = state({ now: '08:30', onboardingDay: '2026-12-04' })
    expect(days(checkInOnly('20:00'), onboarded).slice(0, 2)).toEqual(['2026-12-04', '2026-12-05'])
  })

  // Was open (Malik, 4 Dec 2026): NT1 says "Nothing is sent on days before onboarding is finished". The package now
  // holds check-in reminders back while onboardingDay is null, so the app can't get it wrong.
  it('sends no check-in reminder before onboarding is done', () => {
    expect(planReminders(checkInOnly('20:00'), state({ onboardingDay: null }))).toEqual([])
  })
})
