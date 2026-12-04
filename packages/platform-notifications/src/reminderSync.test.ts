import { describe, expect, it } from 'vitest'

import { createMemoryNotifier } from './memoryNotifier'
import { cancelAllReminders, syncReminders } from './reminderSync'
import type { LocalNotifier, ReminderSettings, ReminderState } from './types'

const state = (overrides: Partial<ReminderState> = {}): ReminderState => ({
  today: '2026-12-04',
  now: '09:00',
  checkInDoneDays: [],
  reviewDoneDays: [],
  onboardingDay: '2026-11-01',
  ...overrides,
})

const both: ReminderSettings = { checkIn: { time: '19:00' }, weeklyReview: { weekday: 'sun' } }
const options = { horizonDays: 7 }

describe('syncReminders', () => {
  it('schedules the plan', async () => {
    const notifier = createMemoryNotifier()
    const plan = await syncReminders(notifier, both, state(), options)
    expect(notifier.waiting()).toEqual(plan)
    expect(plan.filter((reminder) => reminder.kind === 'checkIn')).toHaveLength(7)
    expect(plan.filter((reminder) => reminder.kind === 'weeklyReview').map((reminder) => reminder.day)).toEqual(['2026-12-06'])
  })

  it('cancels today after the check-in is done, and keeps the rest', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, both, state(), options)
    await syncReminders(notifier, both, state({ checkInDoneDays: ['2026-12-04'] }), options)
    expect(notifier.waiting().some((reminder) => reminder.id === 'checkIn:2026-12-04')).toBe(false)
    expect(notifier.waiting().filter((reminder) => reminder.kind === 'checkIn')).toHaveLength(6)
  })

  it('moves every reminder when the time changes (same ids, replaced)', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, both, state(), options)
    await syncReminders(notifier, { ...both, checkIn: { time: '07:30' } }, state(), options)
    const checkIns = notifier.waiting().filter((reminder) => reminder.kind === 'checkIn')
    expect(new Set(checkIns.map((reminder) => reminder.time))).toEqual(new Set(['07:30']))
    // 07:30 today has passed at 09:00, so today has none.
    expect(checkIns[0]?.day).toBe('2026-12-05')
  })

  it('cancels the old review day when the review day changes', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, both, state(), options)
    await syncReminders(notifier, { ...both, weeklyReview: { weekday: 'mon' } }, state(), options)
    expect(notifier.waiting().filter((reminder) => reminder.kind === 'weeklyReview').map((reminder) => reminder.id)).toEqual([
      'weeklyReview:2026-12-07',
    ])
  })

  it('cancels a reminder the user turns off, and the review when the score consent is off (null)', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, both, state(), options)
    await syncReminders(notifier, { checkIn: null, weeklyReview: null }, state(), options)
    expect(notifier.waiting()).toEqual([])
  })

  it('cancels before it schedules, so a failed schedule never leaves a stale reminder', async () => {
    const calls: string[] = []
    const notifier: LocalNotifier = {
      schedule: async (request) => {
        calls.push(`schedule ${request.id}`)
      },
      cancel: async (id) => {
        calls.push(`cancel ${id}`)
      },
      cancelAll: async () => {
        calls.push('cancelAll')
      },
    }
    await syncReminders(notifier, { checkIn: { time: '19:00' }, weeklyReview: null }, state(), { horizonDays: 1 })
    expect(calls).toEqual(['cancel weeklyReview:2026-12-04', 'schedule checkIn:2026-12-04'])
  })
})

describe('cancelAllReminders', () => {
  it('leaves nothing waiting, and can run again (a wipe finished at start)', async () => {
    const notifier = createMemoryNotifier()
    await syncReminders(notifier, both, state(), options)
    await cancelAllReminders(notifier)
    expect(notifier.waiting()).toEqual([])
    await cancelAllReminders(notifier)
    expect(notifier.waiting()).toEqual([])
  })
})
