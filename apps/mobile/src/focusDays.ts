import { checkInDayFor, isMorningWindow } from '@tothe100/core-scoring'
import type { FocusClock, FocusDayMeasures, FocusWeek } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInAnswers, FocusRecord } from '@tothe100/platform-storage'
import { addDays, dateOf } from './checkInAnswers'
import { alcoholCaution, focusIdeaById, reviewDayOptions, weeklyReviewConfig, type FocusIdea } from './consts'
import type { ReviewDay } from './onboardingAnswers'
import { currentFocusFor } from './weeklyReview'

/** The focus rule's clock from the screen's last refresh time (5.3.6): the buttons never change under a finger. */
export const focusClockFor = (refreshedAt: Date): FocusClock => ({ today: checkInDayFor(refreshedAt), inMorningWindow: isMorningWindow(refreshedAt) })

const weekdayOf = (reviewDay: ReviewDay): number => reviewDayOptions.find((option) => option.value === reviewDay)?.weekday ?? 0

/** The first review day on or after `day`. */
export const nextReviewDayOnOrAfter = (day: string, reviewDay: ReviewDay): string => addDays(day, (weekdayOf(reviewDay) - dateOf(day).getDay() + 7) % 7)

/**
 * The focus week of a live focus row (architecture 5.3.6): from its start to the day before the next row starts, else
 * to the next review day; at most 10 days (H8). `countsFrom` is set by a change of focus ("Make it my focus").
 */
export const focusWeekFor = (row: FocusRecord, rows: readonly FocusRecord[], reviewDay: ReviewDay, idea: FocusIdea): FocusWeek => {
  const nextStart = rows
    .map((other) => other.weekStart)
    .filter((start) => start > row.weekStart)
    .sort()[0]
  const lastDay = nextStart ? addDays(nextStart, -1) : nextReviewDayOnOrAfter(row.weekStart, reviewDay)
  const maxLastDay = addDays(row.weekStart, weeklyReviewConfig.focusWeekMaxDays - 1)
  return { weekStart: row.weekStart, lastDay: lastDay < maxLastDay ? lastDay : maxLastDay, action: row.action, countsFrom: row.countsFrom ?? null, targetDays: idea.targetDays }
}

/** What focus detail and Home show for "this week's focus" today (H8 and focus-detail S7, S8). */
export type FocusToday =
  // S8: no live row on or before today, or a row whose idea is no longer in the library (10.4 item 3).
  | { kind: 'none' }
  // S7: next week's row starts tomorrow (review day after "Save my week", or a change for tomorrow).
  | { kind: 'startsTomorrow'; row: FocusRecord; idea: FocusIdea; current: { row: FocusRecord; idea: FocusIdea } | null }
  | { kind: 'active'; row: FocusRecord; idea: FocusIdea }

export const focusTodayFor = (rows: readonly FocusRecord[], today: string): FocusToday => {
  const withIdea = (row: FocusRecord | null | undefined) => {
    const idea = row ? focusIdeaById(row.action) : undefined
    return row && idea ? { row, idea } : null
  }
  const current = withIdea(currentFocusFor(rows, today))
  const tomorrow = withIdea(rows.find((row) => row.weekStart === addDays(today, 1)))
  if (tomorrow) return { kind: 'startsTomorrow', ...tomorrow, current }
  return current ? { kind: 'active', ...current } : { kind: 'none' }
}

/** Step totals per check-in day for the automatic rule: Health's total for date D counts for check-in day D (5.3.6). */
export const stepMeasuresFor = (health: HealthCoverageReport | null): FocusDayMeasures[] =>
  (health?.days ?? []).map((day) => ({ day: day.date, steps: day.steps }))

/** 10.3: a Health step total on at least one of the last 7 check-in days. */
export const hasRecentStepsFor = (health: HealthCoverageReport | null, today: string): boolean => {
  const from = addDays(today, -6)
  return (health?.days ?? []).some((day) => day.date >= from && day.date <= today && day.steps !== null)
}

/** Dr. Fatima 5.4: drinks logged on 6 or 7 of the last 7 check-in days (draft condition, advisor item D4). */
export const needsAlcoholCautionFor = (answersFor: (day: string) => Pick<CheckInAnswers, 'drinks'> | null, today: string): boolean => {
  const days = Array.from({ length: alcoholCaution.windowDays }, (_, index) => addDays(today, -index))
  return days.filter((day) => (answersFor(day)?.drinks ?? 0) > 0).length >= alcoholCaution.minDrinkDays
}

/**
 * Where a focus chosen outside the weekly review is saved (focus-detail 7, area detail 13, architecture 5.3.6). With a
 * focus already running this week its row is replaced and counting starts today (`countsFrom`); the old action's days
 * stay stored but no longer count. `forTomorrow` (S7) replaces next week's row, which has nothing counted yet.
 */
export const focusSlotFor = (
  rows: readonly FocusRecord[],
  today: string,
  forTomorrow = false,
): { weekStart: string; countsFrom: string | null; current: FocusRecord | null } => {
  if (forTomorrow) {
    const tomorrow = addDays(today, 1)
    return { weekStart: tomorrow, countsFrom: null, current: rows.find((row) => row.weekStart === tomorrow) ?? null }
  }
  const current = currentFocusFor(rows, today)
  if (!current) return { weekStart: today, countsFrom: null, current: null }
  return { weekStart: current.weekStart, countsFrom: current.weekStart < today ? today : null, current }
}
