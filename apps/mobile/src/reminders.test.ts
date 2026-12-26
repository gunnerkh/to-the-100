import { createMemoryNotifier, syncReminders } from '@tothe100/platform-notifications'
import { defaultReminders } from './onboardingAnswers'
import { reminderSettingsFor, reminderStateFor, reminderSyncKey, type ReminderInputs } from './reminders'
import { historyFromSetup } from './reviewDays'

// Monday 30 Nov 2026, 15:00 local. Onboarding finished on 20 Nov; review day Sunday.
const inputs = (change: Partial<ReminderInputs> = {}): ReminderInputs => ({
  now: new Date(2026, 10, 30, 15, 0),
  onboardingCompletedAt: new Date(2026, 10, 20, 10, 0).toISOString(),
  rhythm: { checkInTime: '20:00' },
  reminders: defaultReminders,
  reviewDayHistory: historyFromSetup('sun'),
  hasScoreConsent: true,
  checkInDay: '2026-11-30',
  isCheckInDone: false,
  savedReviewWeekStarts: [],
  ...change,
})

const sync = async (change: Partial<ReminderInputs> = {}) => {
  const notifier = createMemoryNotifier()
  const current = inputs(change)
  await syncReminders(notifier, reminderSettingsFor(current), reminderStateFor(current))
  return notifier.waiting().map((reminder) => reminder.id)
}

describe('reminder settings from the app (NT1, NT2)', () => {
  it('the check-in time and the review day in effect, at the default review time', () => {
    expect(reminderSettingsFor(inputs())).toEqual({ checkIn: { time: '20:00' }, weeklyReview: { weekday: 'sun', time: '18:00' } })
    expect(reminderSettingsFor(inputs({ rhythm: { checkInTime: '08:00' }, reviewDayHistory: historyFromSetup('mon') }))).toEqual({
      checkIn: { time: '08:00' },
      weeklyReview: { weekday: 'mon', time: '18:00' },
    })
  })

  it('score consent off: no weekly review, so no review reminder; the check-in reminder stays', () => {
    expect(reminderSettingsFor(inputs({ hasScoreConsent: false }))).toEqual({ checkIn: { time: '20:00' }, weeklyReview: null })
  })

  it('off is null for each on its own; the other one stays (NT7)', () => {
    expect(reminderSettingsFor(inputs({ reminders: { ...defaultReminders, checkInReminderOn: false } }))).toEqual({ checkIn: null, weeklyReview: { weekday: 'sun', time: '18:00' } })
    expect(reminderSettingsFor(inputs({ reminders: { ...defaultReminders, weeklyReviewReminderOn: false } }))).toEqual({ checkIn: { time: '20:00' }, weeklyReview: null })
  })

  it('a review day that changes later: the old day until then', () => {
    const reviewDayHistory = [...historyFromSetup('sun'), { fromDay: '2026-12-03', day: 'mon' as const }]
    expect(reminderSettingsFor(inputs({ reviewDayHistory })).weeklyReview).toEqual({ weekday: 'mon', time: '18:00', changed: { from: '2026-12-03', before: 'sun' } })
    expect(reminderSettingsFor(inputs({ reviewDayHistory, now: new Date(2026, 11, 3, 9, 0) })).weeklyReview).toEqual({ weekday: 'mon', time: '18:00' })
  })

  it('before onboarding is done nothing is planned', () => {
    expect(reminderSettingsFor(inputs({ onboardingCompletedAt: null }))).toEqual({ checkIn: null, weeklyReview: null })
  })
})

describe('reminder state from the app', () => {
  it('today, now, the onboarding day and the saved review days (week start + 6)', () => {
    expect(reminderStateFor(inputs({ isCheckInDone: true, savedReviewWeekStarts: ['2026-11-23'] }))).toEqual({
      today: '2026-11-30',
      now: '15:00',
      checkInDoneDays: ['2026-11-30'],
      reviewDoneDays: ['2026-11-29'],
      onboardingDay: '2026-11-20',
    })
  })

  it('at 02:00 the calendar day is today and the check-in day is yesterday', () => {
    const state = reminderStateFor(inputs({ now: new Date(2026, 11, 1, 2, 0), checkInDay: '2026-11-30', isCheckInDone: true }))
    expect(state).toMatchObject({ today: '2026-12-01', now: '02:00', checkInDoneDays: ['2026-11-30'] })
  })
})

describe('what waits on the phone', () => {
  it('RF-53 follow-up: onboarding at 02:00 on Saturday is check-in day Friday, so Sunday (day 3) gets the review reminder', async () => {
    const atTwo = { onboardingCompletedAt: new Date(2026, 10, 28, 2, 0).toISOString(), now: new Date(2026, 10, 28, 15, 0), checkInDay: '2026-11-28' }
    expect(reminderStateFor(inputs(atTwo)).onboardingDay).toBe('2026-11-27')
    expect(await sync(atTwo)).toContain('weeklyReview:2026-11-29')
  })

  it("today's check-in at 20:00 and Sunday's review", async () => {
    const ids = await sync()
    expect(ids).toContain('checkIn:2026-11-30')
    expect(ids).toContain('weeklyReview:2026-12-06')
  })

  it("a done check-in day has no reminder; tomorrow's still waits", async () => {
    const ids = await sync({ isCheckInDone: true })
    expect(ids).not.toContain('checkIn:2026-11-30')
    expect(ids).toContain('checkIn:2026-12-01')
  })

  it('a saved review has no reminder', async () => {
    const ids = await sync({ now: new Date(2026, 11, 6, 9, 0), checkInDay: '2026-12-06', savedReviewWeekStarts: ['2026-11-30'] })
    expect(ids).not.toContain('weeklyReview:2026-12-06')
    expect(ids).toContain('weeklyReview:2026-12-13')
  })

  it('score consent off: check-ins only', async () => {
    const ids = await sync({ hasScoreConsent: false })
    expect(ids.some((id) => id.startsWith('weeklyReview:'))).toBe(false)
    expect(ids.length).toBeGreaterThan(0)
  })

  it('before onboarding is done: nothing', async () => {
    expect(await sync({ onboardingCompletedAt: null })).toEqual([])
  })
})

describe('when to sync again', () => {
  const context = { language: 'en', timeZone: 'Asia/Baku' }

  it('not for a new minute', () => {
    expect(reminderSyncKey(inputs({ now: new Date(2026, 10, 30, 15, 1) }), context)).toBe(reminderSyncKey(inputs(), context))
  })

  it.each<[string, Partial<ReminderInputs>]>([
    ['a check-in done', { isCheckInDone: true }],
    ['a review saved', { savedReviewWeekStarts: ['2026-11-23'] }],
    ['a new check-in time', { rhythm: { checkInTime: '08:00' } }],
    ['a new review day', { reviewDayHistory: historyFromSetup('sat') }],
    ['a review day that changes later', { reviewDayHistory: [...historyFromSetup('sun'), { fromDay: '2026-12-03', day: 'mon' }] }],
    ['the check-in reminder off', { reminders: { ...defaultReminders, checkInReminderOn: false } }],
    ['a new review time', { reminders: { ...defaultReminders, weeklyReviewTime: '10:00' } }],
    ['score consent off', { hasScoreConsent: false }],
    ['a new day', { now: new Date(2026, 11, 1, 9, 0) }],
  ])('for %s', (_name, change) => {
    expect(reminderSyncKey(inputs(change), context)).not.toBe(reminderSyncKey(inputs(), context))
  })

  it('for a new app language or time zone', () => {
    expect(reminderSyncKey(inputs(), { ...context, language: 'ja' })).not.toBe(reminderSyncKey(inputs(), context))
    expect(reminderSyncKey(inputs(), { ...context, timeZone: 'Asia/Tokyo' })).not.toBe(reminderSyncKey(inputs(), context))
  })
})
