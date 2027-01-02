import { currentScoringConfig } from '@tothe100/core-scoring'
import { strengthDayKeptDays } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { reviewDayOptions } from './consts'
import { daysBetween } from './homeState'
import type { ReviewDay } from './onboardingAnswers'
import { chosenReviewDay, delayedReviewDay, historyFromSetup, lastReviewDay, nextReviewDay, reviewDayEntryFor, reviewDayOn, withReviewDay, type ReviewDayHistory } from './reviewDays'
import { pastDayCount } from './scoreSnapshots'

// December 2026: Sunday 6, 13, 20; Monday 7, 14, 21; Saturday 5, 12, 19.
const changed = (history: ReviewDayHistory, today: string, day: ReviewDay) => withReviewDay(history, reviewDayEntryFor(history, today, day))

const reviewsAfter = (history: ReviewDayHistory, from: string, count: number): string[] => {
  const days: string[] = []
  let day = from
  while (days.length < count) {
    day = nextReviewDay(history, `${day.slice(0, 8)}${String(Number(day.slice(8)) + 1).padStart(2, '0')}`)
    days.push(day)
  }
  return days
}

describe('the review day from setup', () => {
  it('counts for every date', () => {
    const history = historyFromSetup('sun')
    expect(reviewDayOn(history, '2020-01-01')).toBe('sun')
    expect([lastReviewDay(history, '2026-12-12'), nextReviewDay(history, '2026-12-12')]).toEqual(['2026-12-06', '2026-12-13'])
    expect([lastReviewDay(history, '2026-12-13'), nextReviewDay(history, '2026-12-13')]).toEqual(['2026-12-13', '2026-12-13'])
    expect(delayedReviewDay(history, '2026-12-12')).toBeNull()
  })
})

// Weekly review 2: the new day applies from the first one at least 4 days after the last review day.
describe('a changed review day (the 4-day rule)', () => {
  it.each<[ReviewDay, ReviewDay, string, string, string | null]>([
    // from, to, today, the next review, the date in "Your next review is on {date}."
    ['sun', 'mon', '2026-12-09', '2026-12-14', '2026-12-14'],
    ['sun', 'sat', '2026-12-09', '2026-12-12', null],
    ['sat', 'sun', '2026-12-09', '2026-12-13', '2026-12-13'],
    ['sat', 'mon', '2026-12-09', '2026-12-14', '2026-12-14'],
    ['mon', 'sun', '2026-12-09', '2026-12-13', null],
    ['mon', 'sat', '2026-12-09', '2026-12-12', null],
  ])('%s to %s', (from, to, today, next, line) => {
    const history = changed(historyFromSetup(from), today, to)
    expect(nextReviewDay(history, today)).toBe(next)
    expect(delayedReviewDay(history, today)).toBe(line)
    expect(chosenReviewDay(history)).toBe(to)
  })

  it('days before the change keep the old day, so past weeks stay (RF-201)', () => {
    const history = changed(historyFromSetup('sun'), '2026-12-09', 'mon')
    expect(reviewDayOn(history, '2026-12-09')).toBe('sun')
    expect(lastReviewDay(history, '2026-12-09')).toBe('2026-12-06')
    expect(reviewDayOn(history, '2026-12-10')).toBe('mon')
  })

  it("on a review day, today's review stays", () => {
    const history = changed(historyFromSetup('sun'), '2026-12-06', 'mon')
    expect(nextReviewDay(history, '2026-12-06')).toBe('2026-12-06')
    expect(reviewsAfter(history, '2026-12-06', 2)).toEqual(['2026-12-14', '2026-12-21'])
  })

  it('the line goes on the date it names', () => {
    const history = changed(historyFromSetup('sun'), '2026-12-09', 'mon')
    expect(delayedReviewDay(history, '2026-12-13')).toBe('2026-12-14')
    expect(delayedReviewDay(history, '2026-12-14')).toBeNull()
  })

  it('a second choice takes the place of the first; the old day again is as if nothing changed', () => {
    const first = changed(historyFromSetup('sun'), '2026-12-07', 'mon')
    const second = changed(first, '2026-12-11', 'sat')
    expect(second).toHaveLength(2)
    expect(nextReviewDay(second, '2026-12-11')).toBe('2026-12-12')
    const back = changed(first, '2026-12-08', 'sun')
    expect(nextReviewDay(back, '2026-12-08')).toBe('2026-12-13')
    expect(delayedReviewDay(back, '2026-12-08')).toBeNull()
  })
})

// Dr. Fatima's ruling of 2 Jan 2027, 2.2: saved strength days are kept 49 days, and a score never needs one older than 41.
describe('the oldest strength day a score can need', () => {
  const strengthWindowDays = currentScoringConfig.freshness.weeklyAverageWeeks * 7
  /** In days before `calendarDay`, before 04:00: the day before still counts as today, and its 7 past days can be scored again. */
  const oldestNeeded = (history: ReviewDayHistory, calendarDay: string): number => {
    const scoredDay = addDays(calendarDay, -1 - pastDayCount)
    let weekEnd = lastReviewDay(history, scoredDay)
    while (daysBetween(lastReviewDay(history, addDays(weekEnd, -1)), scoredDay) < strengthWindowDays) weekEnd = lastReviewDay(history, addDays(weekEnd, -1))
    return daysBetween(addDays(weekEnd, -6), calendarDay)
  }
  const calendarDays = Array.from({ length: 70 }, (_, index) => addDays('2026-12-07', index))
  const oldestOf = (history: ReviewDayHistory) => Math.max(...calendarDays.map((day) => oldestNeeded(history, day)))

  it('is 41 days ago', () => {
    expect(oldestOf(historyFromSetup('sun'))).toBe(41)
  })

  it('is no older after any change of the review day, and is still saved', () => {
    const changes = reviewDayOptions.flatMap(({ value: from }) =>
      reviewDayOptions.flatMap(({ value: to }) => calendarDays.slice(0, 7).map((day) => changed(historyFromSetup(from), day, to))),
    )
    expect(Math.max(...changes.map(oldestOf))).toBe(41)
    expect(strengthDayKeptDays).toBeGreaterThanOrEqual(41)
  })
})
