import type { FocusWeek, PillarId } from '@tothe100/core-scoring'
import type { FocusRecord, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { focusRowsOn } from './carriedFocus'
import { addDays, dateOf } from './checkInAnswers'
import { focusIdeaById, pillarLabelKeys } from './consts'
import { focusWeekFor } from './focusDays'
import { dateFormat } from './locale'
import type { ReviewDayHistory } from './reviewDays'
import type { PastScore } from './scoreSnapshots'
import { lastReviewDayBefore } from './scoreTrend'
import { currentFocusFor, firstReviewDayFor } from './weeklyReview'

// Progress, the list of past weeks (docs/design/looks-2026-12-25/notes.md 1 and 2). Read only.

export type PastWeek = {
  // The 7 days of the review week.
  firstDay: string
  // The review day.
  lastDay: string
  // The daily score stored for the review day, as it was stored. Null without one: never another day's, never worked
  // out again.
  score: number | null
  // The scoring rules of that score: two weeks compare only with the same ones. Null without a score.
  configVersion: string | null
  // The stored part of each measured area, as it was stored; an area that isn't in it was not measured.
  pillarFractions: PastScore['pillarFractions']
  pillar: PillarId | null
  // The days of that week's focus that count, up to the review day, as the review counted them. Null without a focus, or
  // with an idea this app doesn't know any more.
  focus: FocusWeek | null
}

// The chart on Progress: the newest of the past weeks.
export const historyWeeksMax = 8

// The weekly review reads the focus rows of the last 189 days (weeklyReviewStore). Today can be 7 days after the newest
// week's last day, so the 25th week starts up to 181 days back, or 183 after a change from Saturday to Monday. A 26th
// could start 190 days back, and would lose its focus.
export const pastWeeksMax = 25

export type PastWeeksInput = {
  today: string
  history: ReviewDayHistory
  // The first day anything counts from: onboarding, the first stored score, or the day after a health erase.
  startDay: string | null
  scores: ReadonlyMap<string, PastScore>
  focus: readonly FocusRecord[]
  // A saved review ends the focus of its week.
  reviews: readonly Pick<WeeklyAnswersRecord, 'weekStart' | 'completedAt'>[]
}

const isPillar = (pillar: string): pillar is PillarId => pillar in pillarLabelKeys

/** The last finished review days, newest first, each found from the one after it: the review day may have changed. */
export const pastReviewDaysFor = (today: string, history: ReviewDayHistory): string[] => {
  const days: string[] = []
  while (days.length < pastWeeksMax) days.push(lastReviewDayBefore(days.at(-1) ?? today, history))
  return days
}

// Newest first: every finished week, with or without a review. This week is not over, so it is never in the list. Only a
// saved focus that ran on the review day is named, not one that started again by itself (RF-295).
export const pastWeeksFor = ({ today, history, startDay, scores, focus, reviews }: PastWeeksInput): PastWeek[] => {
  if (startDay === null) return []
  const firstReviewDay = firstReviewDayFor(startDay, history)
  return pastReviewDaysFor(today, history)
    .filter((day) => day >= firstReviewDay)
    .map((lastDay) => {
      const rows = focusRowsOn({ focus, weeks: reviews }, lastDay, history, null)
      const current = currentFocusFor(rows, lastDay, history)
      // A focus changed after the review day, in its own week, took the place of the one that ran then: that one isn't known.
      const row = current && (current.countsFrom ?? current.weekStart) <= lastDay ? current : null
      const idea = row ? focusIdeaById(row.action) : undefined
      const focusWeek = row && idea ? focusWeekFor(row, rows, history, idea) : null
      const stored = scores.get(lastDay)
      return {
        firstDay: addDays(lastDay, -6),
        lastDay,
        score: stored?.score ?? null,
        configVersion: stored?.configVersion ?? null,
        pillarFractions: stored?.pillarFractions ?? {},
        pillar: row && isPillar(row.pillar) ? row.pillar : null,
        // A focus that started just before the review day goes on after it: those days belong to the next week.
        focus: focusWeek && focusWeek.lastDay > lastDay ? { ...focusWeek, lastDay } : focusWeek,
      }
    })
}

// "7 – 13 Dec", "30 Nov – 6 Dec"; US "Dec 7 – 13"; JA 「12月7日〜13日」. Written by hand: Hermes has no `formatRange`.
export const weekDatesLabel = ({ firstDay, lastDay }: Pick<PastWeek, 'firstDay' | 'lastDay'>, locale: string, month: 'short' | 'long' = 'short'): string => {
  const [first, last] = [dateOf(firstDay), dateOf(lastDay)]
  const isOneMonth = first.getMonth() === last.getMonth()
  if (locale.startsWith('ja')) {
    const end = isOneMonth ? `${last.getDate()}日` : `${last.getMonth() + 1}月${last.getDate()}日`
    return `${first.getMonth() + 1}月${first.getDate()}日〜${end}`
  }
  const format = dateFormat(locale, { day: 'numeric', month })
  if (!isOneMonth) return `${format.format(first)} – ${format.format(last)}`
  return format
    .formatToParts(last)
    .map((part) => (part.type === 'day' ? `${first.getDate()} – ${part.value}` : part.value))
    .join('')
}
