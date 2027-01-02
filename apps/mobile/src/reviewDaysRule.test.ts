import { planReminders } from '@tothe100/platform-notifications'
import type { FocusRecord, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { focusIdeaById } from './consts'
import { focusWeekFor } from './focusDays'
import type { ReviewDay } from './onboardingAnswers'
import { pastReviewDaysFor, pastWeeksFor } from './pastWeeks'
import { reminderSettingsFor, reminderStateFor } from './reminders'
import { delayedReviewDay, historyFromSetup, isReviewDay, lastReviewDay, nextReviewDay, nextReviewWeekday, reviewDayEntryFor, usableHistory, withReviewDay, type ReviewDayHistory } from './reviewDays'
import { lastReviewDayBefore } from './scoreTrend'
import { currentReviewWeekFor, firstReviewDayFor, lastWeekValue, onboardingStrengthWeekStart, skippedWeekFor } from './weeklyReview'

const choices: ReviewDay[] = ['sat', 'sun', 'mon']
const weekdays: Record<ReviewDay, number> = { sat: 6, sun: 0, mon: 1 }
const daysFrom = (from: string, count: number) => Array.from({ length: count }, (_, index) => addDays(from, index))
const between = (from: string, to: string) => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000)
const change = (history: ReviewDayHistory, today: string, day: ReviewDay) => withReviewDay(history, reviewDayEntryFor(history, today, day))
const reviewsBetween = (history: ReviewDayHistory, from: string, to: string) => daysFrom(from, between(from, to) + 1).filter((day) => isReviewDay(history, day))

// Two weeks over the end of a year and of a month, and two over the end of February: every weekday in each.
const todays = [...daysFrom('2026-12-21', 14), ...daysFrom('2027-02-22', 14)]
const pairs = choices.flatMap((from) => choices.map((to) => [from, to] as const))
const changedPairs = pairs.filter(([from, to]) => from !== to)

describe('with only the day from setup, everything is as before RF-201', () => {
  // The rules before the history, from one weekday (weeklyReview.ts, focusDays.ts and scoreTrend.ts).
  const latestOnOrBefore = (day: string, review: ReviewDay) => addDays(day, -((dateOf(day).getDay() - weekdays[review] + 7) % 7))
  const nextOnOrAfter = (day: string, review: ReviewDay) => addDays(day, (weekdays[review] - dateOf(day).getDay() + 7) % 7)
  const lastBefore = (day: string, review: ReviewDay) => {
    const back = (dateOf(day).getDay() - weekdays[review] + 7) % 7
    return addDays(day, -(back === 0 ? 7 : back))
  }
  const firstReview = (onboardingDay: string, review: ReviewDay) => {
    const candidate = latestOnOrBefore(addDays(onboardingDay, 8), review)
    return between(onboardingDay, candidate) + 1 >= 3 ? candidate : addDays(candidate, 7)
  }

  it.each(choices)('%s, on every day of 13 months', (review) => {
    const history = historyFromSetup(review)
    for (const day of daysFrom('2026-12-01', 396)) {
      expect(isReviewDay(history, day)).toBe(dateOf(day).getDay() === weekdays[review])
      expect(lastReviewDay(history, day)).toBe(latestOnOrBefore(day, review))
      expect(nextReviewDay(history, day)).toBe(nextOnOrAfter(day, review))
      expect(lastReviewDayBefore(day, history)).toBe(lastBefore(day, review))
      expect(currentReviewWeekFor(day, history).reviewDay).toBe(latestOnOrBefore(addDays(day, 6), review))
      expect(firstReviewDayFor(day, history)).toBe(firstReview(day, review))
      expect(onboardingStrengthWeekStart(day, history)).toBe(addDays(latestOnOrBefore(addDays(day, 6), review), -13))
      expect(pastReviewDaysFor(day, history)).toEqual(Array.from({ length: 25 }, (_, index) => addDays(lastBefore(day, review), -7 * index)))
      expect(nextReviewWeekday(history, day)).toBe(review)
      expect(delayedReviewDay(history, day)).toBeNull()
    }
  })
})

describe('a changed day: every pair, on every weekday, over the end of a month and a year (weekly review 2)', () => {
  it.each(changedPairs)('%s to %s', (from, to) => {
    for (const today of todays) {
      const before = historyFromSetup(from)
      const after = change(before, today, to)
      const context = `${from} to ${to} on ${today}`
      const last = lastReviewDay(before, today)
      const coming = nextReviewDay(before, addDays(last, 1))
      const firstNew = daysFrom(addDays(last, 4), 7).find((day) => dateOf(day).getDay() === weekdays[to])!
      const next = nextReviewDay(after, addDays(last, 1))

      // Everything up to yesterday, and a review that is today, stays.
      const start = addDays(today, -60)
      expect([context, reviewsBetween(after, start, addDays(today, -1))]).toEqual([context, reviewsBetween(before, start, addDays(today, -1))])
      if (last === today) expect([context, isReviewDay(after, today)]).toEqual([context, true])

      // The next review is the first new day at least 4 days after the last one, or the old one when that has passed.
      expect([context, next]).toEqual([context, firstNew >= today ? firstNew : coming])
      const reviews = reviewsBetween(after, last, addDays(today, 40))
      const gaps = reviews.slice(1).map((day, index) => between(reviews[index]!, day))
      expect([context, gaps.every((gap) => gap >= 4 && gap <= 10)]).toEqual([context, true])
      // From then on every review is on the new day.
      expect([context, reviews.filter((day) => day > next).every((day) => dateOf(day).getDay() === weekdays[to])]).toEqual([context, true])

      // The line names the next review when that is later than a week or on the old day, until that date.
      const hasLine = between(last, next) > 7 || firstNew < today
      for (const day of daysFrom(today, 20)) expect([context, day, delayedReviewDay(after, day)]).toEqual([context, day, hasLine && day < next ? next : null])

      // The old day again, before the next review: as if nothing was changed.
      for (const day of daysFrom(today, between(today, coming)).filter((date) => date < next)) {
        const back = change(after, day, from)
        expect([context, day, reviewsBetween(back, start, addDays(today, 40))]).toEqual([context, day, reviewsBetween(before, start, addDays(today, 40))])
        expect([context, day, delayedReviewDay(back, day)]).toEqual([context, day, null])
      }
    }
  })

  it.each(changedPairs)('%s to %s: the reminders come on the same days', (from, to) => {
    for (const today of todays) {
      const history = change(historyFromSetup(from), today, to)
      const inputs = {
        now: new Date(`${today}T09:00:00`),
        onboardingCompletedAt: '2026-11-01T10:00:00.000Z',
        rhythm: { checkInTime: '20:00' },
        reminders: { checkInReminderOn: false, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00' },
        reviewDayHistory: history,
        hasScoreConsent: true,
        checkInDay: today,
        isCheckInDone: false,
        savedReviewWeekStarts: [],
      }
      const planned = planReminders(reminderSettingsFor(inputs), reminderStateFor(inputs), { horizonDays: 21 }).map(({ day }) => day)
      expect([today, planned]).toEqual([today, reviewsBetween(history, today, addDays(today, 20))])
    }
  })

  it('a second change before the first one starts: never more than 10 days between two reviews', () => {
    for (const [from, to] of changedPairs)
      for (const second of choices)
        for (const today of todays.slice(0, 7))
          for (const later of daysFrom(today, 12)) {
            const history = change(change(historyFromSetup(from), today, to), later, second)
            const reviews = reviewsBetween(history, addDays(today, -14), addDays(today, 60))
            const gaps = reviews.slice(1).map((day, index) => between(reviews[index]!, day))
            expect([from, to, second, today, later, Math.max(...gaps) <= 10 && Math.min(...gaps) >= 4]).toEqual([from, to, second, today, later, true])
          }
  })

  // The founder-facing example in weekly review 2: the last review was on Monday 21 December.
  it('Monday to Saturday on Sunday 27 December: Monday 28 stays, then Saturday 2 January', () => {
    const history = change(historyFromSetup('mon'), '2026-12-27', 'sat')
    expect(reviewsBetween(history, '2026-12-21', '2027-01-09')).toEqual(['2026-12-21', '2026-12-28', '2027-01-02', '2027-01-09'])
    expect([delayedReviewDay(history, '2026-12-27'), delayedReviewDay(history, '2026-12-28')]).toEqual(['2026-12-28', null])
  })

  it('the same change on Saturday 26: the review is that day, and no line', () => {
    const history = change(historyFromSetup('mon'), '2026-12-26', 'sat')
    expect(nextReviewDay(history, '2026-12-26')).toBe('2026-12-26')
    expect(delayedReviewDay(history, '2026-12-26')).toBeNull()
  })

  it('the line never names a day without a review: onboarding day 1 or 2', () => {
    // Setup finished on Sunday 27, so Monday 28 is day 2.
    const history = change(historyFromSetup('mon'), '2026-12-27', 'sat')
    expect(delayedReviewDay(history, '2026-12-27', '2026-12-27')).toBeNull()
    expect(delayedReviewDay(history, '2026-12-27', '2026-12-26')).toBe('2026-12-28')
  })
})

describe('what is stored', () => {
  const setup = { fromDay: '2026-11-20', day: 'sun' } as const

  it('a row more than 14 days ahead is left out; one 14 days ahead counts', () => {
    const stored = [setup, { fromDay: '2026-12-15', day: 'sat' }, { fromDay: '2036-01-01', day: 'mon' }] as const
    expect(usableHistory(stored, '2026-12-01', 'sun')).toEqual(stored.slice(0, 2))
    expect(usableHistory(stored, '2026-11-30', 'sun')).toEqual([setup])
  })

  it('nothing stored, or only rows too far ahead: the day from setup', () => {
    expect(usableHistory([], '2026-12-01', 'mon')).toEqual(historyFromSetup('mon'))
    expect(usableHistory([{ fromDay: '2036-01-01', day: 'sat' }], '2026-12-01', 'mon')).toEqual(historyFromSetup('mon'))
  })

  it('changes from two phones that met: a next and a last review day are always found', () => {
    const met: ReviewDayHistory = [setup, { fromDay: '2026-12-06', day: 'sat' }, { fromDay: '2026-12-12', day: 'sun' }, { fromDay: '2026-12-13', day: 'mon' }, { fromDay: '2026-12-14', day: 'sat' }]
    for (const day of daysFrom('2026-12-01', 30)) {
      expect(isReviewDay(met, nextReviewDay(met, day))).toBe(true)
      expect(isReviewDay(met, lastReviewDay(met, day))).toBe(true)
    }
  })
})

describe('the weeks around a changed day', () => {
  // Reviews on Sunday 6 and 13 December, then Monday 21 and 28.
  const later = change(historyFromSetup('sun'), '2026-12-15', 'mon')
  // Reviews on Sunday 6 and 13 December, then Saturday 19 and 26.
  const sooner = change(historyFromSetup('sun'), '2026-12-15', 'sat')
  const week = (weekStart: string, strengthDays: number | null): WeeklyAnswersRecord => ({
    id: weekStart, weekStart, strengthDays, socialDays: null, callShare: null, sittingHours: null, tvHours: null, cigarettes: null, completedAt: null, updatedAt: 't',
  })

  it('Progress lists the real review days', () => {
    const weeks = (history: ReviewDayHistory) =>
      pastWeeksFor({ today: '2026-12-30', history, startDay: '2026-12-01', scores: new Map([['2026-12-13', { score: 60, configVersion: 'v1', pillarFractions: {} }]]), focus: [], reviews: [] }).map(({ firstDay, lastDay, score }) => [firstDay, lastDay, score])
    expect(weeks(later)).toEqual([['2026-12-22', '2026-12-28', null], ['2026-12-15', '2026-12-21', null], ['2026-12-07', '2026-12-13', 60], ['2026-11-30', '2026-12-06', null]])
    expect(weeks(sooner)).toEqual([['2026-12-20', '2026-12-26', null], ['2026-12-13', '2026-12-19', null], ['2026-12-07', '2026-12-13', 60], ['2026-11-30', '2026-12-06', null]])
  })

  const sunday = historyFromSetup('sun')
  // Strength days added on Wednesday 16 December, for the week that ends on Sunday 20; then the review day changes.
  const early = week('2026-12-14', 3)

  it('"Same as last week" is the week of the review before, 6 to 8 days earlier', () => {
    const before = week('2026-12-07', 3)
    expect(lastWeekValue([before], later, currentReviewWeekFor('2026-12-16', later).weekStart, 'strengthDays')).toBe(3)
    expect(lastWeekValue([week('2026-11-30', 1), before], sooner, currentReviewWeekFor('2026-12-16', sooner).weekStart, 'strengthDays')).toBe(3)
  })

  it('"Same as last week" is never this week\'s own answer, given in Areas to add before the day moved to Monday', () => {
    const lastWeek = { ...week('2026-12-07', 2), socialDays: 4 }
    const { weekStart } = currentReviewWeekFor('2026-12-16', later)
    expect([currentReviewWeekFor('2026-12-16', sunday).weekStart, weekStart]).toEqual([early.weekStart, '2026-12-15'])
    expect(lastWeekValue([lastWeek, early], later, weekStart, 'socialDays')).toBe(4)
    expect(lastWeekValue([lastWeek, early], later, weekStart, 'strengthDays')).toBe(2)
    expect(lastWeekValue([early], later, weekStart, 'strengthDays')).toBeNull()
  })

  it('"Same as last week" is the last review, not the half-filled week that ends after it, when the day moved to Saturday', () => {
    const reviewed = { ...week('2026-12-13', 5), socialDays: 4 }
    const { weekStart } = currentReviewWeekFor('2026-12-20', sooner)
    expect(weekStart).toBe('2026-12-20')
    expect(lastWeekValue([reviewed, early], sooner, weekStart, 'strengthDays')).toBe(5)
    expect(lastWeekValue([reviewed, early], sooner, weekStart, 'socialDays')).toBe(4)
    expect(lastWeekValue([{ ...reviewed, strengthDays: null }, early], sooner, weekStart, 'strengthDays')).toBeNull()
  })

  it('"Same as last week" gives nothing after a skipped review, whatever other weeks are stored', () => {
    expect(lastWeekValue([week('2026-12-07', 2), early], sooner, '2026-12-20', 'strengthDays')).toBeNull()
    const others = daysFrom('2026-11-20', 40).filter((weekStart) => weekStart !== '2026-12-07').map((weekStart) => week(weekStart, 1))
    expect(lastWeekValue(others, sunday, '2026-12-14', 'strengthDays')).toBeNull()
  })

  it('"Same as last week" has the strength answer from setup in the first review', () => {
    for (const day of choices) {
      const history = historyFromSetup(day)
      for (const onboardingDay of todays) {
        const { reviewDay, weekStart } = currentReviewWeekFor(onboardingDay, history)
        // Set up on the review day or the day before: that week has no review.
        if (reviewDay !== firstReviewDayFor(onboardingDay, history)) continue
        expect(lastWeekValue([week(onboardingStrengthWeekStart(onboardingDay, history), 2)], history, weekStart, 'strengthDays')).toBe(2)
      }
    }
  })

  it('the strength answer from setup goes to the week of the last review day, also when the day changed before it was stored', () => {
    expect([later, sooner].map((history) => onboardingStrengthWeekStart('2026-12-16', history))).toEqual(['2026-12-07', '2026-12-07'])
  })

  it('"Same as last week" has the strength answer from setup when the day changed in the week of setup', () => {
    for (const history of [later, sooner]) {
      const row = week(onboardingStrengthWeekStart('2026-12-16', history), 2)
      expect(lastWeekValue([row], history, currentReviewWeekFor('2026-12-16', history).weekStart, 'strengthDays')).toBe(2)
    }
  })

  it("a skipped week's questions come for 6 days, also when the next review is later", () => {
    const skippedOn = (today: string) => skippedWeekFor({ today, history: later, onboardingDay: '2026-11-01', weeks: [] })?.reviewDay ?? null
    expect(daysFrom('2026-12-14', 9).map(skippedOn)).toEqual([...Array<string>(6).fill('2026-12-13'), null, null, '2026-12-21'])
  })

  it('the focus week runs to the next review', () => {
    const idea = focusIdeaById('activity.walkAfterLunch')!
    const row: FocusRecord = { id: 'f', weekStart: '2026-12-14', pillar: 'activity', action: idea.id, progressDays: 0, dismissedPillars: [], updatedAt: 't' }
    expect([focusWeekFor(row, [row], later, idea).lastDay, focusWeekFor(row, [row], sooner, idea).lastDay]).toEqual(['2026-12-21', '2026-12-19'])
  })
})
