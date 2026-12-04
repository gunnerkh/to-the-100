import type { FocusClock, FocusDay, FocusDayMeasures, FocusWeek, NewFocusDay } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInAnswers, FocusRecord } from '@tothe100/platform-storage'
import { addDays, checkInDayFor, dateOf, isMorningWindow } from './checkInAnswers'
import { alcoholCaution, focusIdeaById, reviewDayOptions, weeklyReviewConfig, type FocusIdea } from './consts'
import type { ReviewDay } from './onboardingAnswers'
import { currentFocusFor } from './weeklyReview'

/**
 * Where the phone keeps counted focus days (architecture 5.3.6). The names match Gunduz's `focusDaysRepository` in
 * platform-storage, so the app switches to it without changing callers. Each write is queued for sync there.
 */
export type FocusDaysStore = {
  /** The live rows of one focus week. */
  listFocusDays: (weekStart: string) => Promise<FocusDay[]>
  /** Inserts the rows (the store adds the ids) and returns them as stored. */
  insertFocusDays: (rows: readonly NewFocusDay[]) => Promise<FocusDay[]>
  /** Undo: tombstones the rows. */
  tombstoneFocusDays: (ids: readonly string[]) => Promise<void>
}

export type MemoryFocusDaysStore = FocusDaysStore & { rows: FocusDay[]; failNextWrite: boolean }

/** In-memory store, for tests and until the phone storage lands (gunduz-focus-days-phone). */
export const createMemoryFocusDaysStore = (initial: readonly FocusDay[] = [], newId: () => string = createCounterId()): MemoryFocusDaysStore => {
  const store: MemoryFocusDaysStore = {
    rows: [...initial],
    failNextWrite: false,
    listFocusDays: async (weekStart) => store.rows.filter((row) => row.weekStart === weekStart),
    insertFocusDays: async (rows) => {
      failIfAsked()
      const stored = rows.map((row) => ({ ...row, id: newId() }))
      store.rows = [...store.rows, ...stored]
      return stored
    },
    tombstoneFocusDays: async (ids) => {
      failIfAsked()
      store.rows = store.rows.filter((row) => !ids.includes(row.id))
    },
  }
  const failIfAsked = () => {
    if (!store.failNextWrite) return
    store.failNextWrite = false
    throw new Error('write failed')
  }
  return store
}

function createCounterId(): () => string {
  let count = 0
  return () => `focus-day-${(count += 1)}`
}

/** The focus rule's clock from the screen's last refresh time (5.3.6): the buttons never change under a finger. */
export const focusClockFor = (refreshedAt: Date): FocusClock => ({ today: checkInDayFor(refreshedAt), inMorningWindow: isMorningWindow(refreshedAt) })

const weekdayOf = (reviewDay: ReviewDay): number => reviewDayOptions.find((option) => option.value === reviewDay)?.weekday ?? 0

/** The first review day on or after `day`. */
export const nextReviewDayOnOrAfter = (day: string, reviewDay: ReviewDay): string => addDays(day, (weekdayOf(reviewDay) - dateOf(day).getDay() + 7) % 7)

/**
 * The focus week of a live focus row (architecture 5.3.6): from its start to the day before the next row starts, else
 * to the next review day; at most 10 days (H8). `countsFrom` stays null until the phone stores `focus.counts_from`
 * (Gunduz); a change of focus writes a new row that starts today, so nothing counts twice meanwhile.
 */
export const focusWeekFor = (row: FocusRecord, rows: readonly FocusRecord[], reviewDay: ReviewDay, idea: FocusIdea): FocusWeek => {
  const nextStart = rows
    .map((other) => other.weekStart)
    .filter((start) => start > row.weekStart)
    .sort()[0]
  const lastDay = nextStart ? addDays(nextStart, -1) : nextReviewDayOnOrAfter(row.weekStart, reviewDay)
  const maxLastDay = addDays(row.weekStart, weeklyReviewConfig.focusWeekMaxDays - 1)
  return { weekStart: row.weekStart, lastDay: lastDay < maxLastDay ? lastDay : maxLastDay, action: row.action, countsFrom: null, targetDays: idea.targetDays }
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
