// Focus days (PRD F5, team decision K6, story WR11; storage H9, architecture 5.3.6). A focus day is a check-in day
// ("YYYY-MM-DD", 04:00 to 03:59, `checkInDayFor`) inside the focus week on which the action was done. Each
// day counts once, whatever the source and however many phones marked it.
//
// The phone stores one `focus_days` row per counted day (never just a count), so two phones merge by keeping both rows
// and a tap can be undone. These functions only read those rows and say what to add or remove; the repository writes.
// Focus progress never changes the score: nothing here reads or returns a ScoringInput or a ScoreResult.

export type FocusDaySource = 'tap' | 'automatic'

/** What the phone can see for an `automatic` action (K6): steps, a walk, a night in a band. Numbers come from the library. */
export type FocusMeasure =
  | { kind: 'steps'; atLeast: number }
  | { kind: 'walkMinutes'; atLeast: number }
  | { kind: 'sleepHours'; atLeast: number; atMost: number }

/** The library action's check type (weekly review 8.1). Every action also has "Done today". */
export type FocusCheck = { type: 'tap' } | { type: 'automatic'; measure: FocusMeasure }

/** This week's focus, from the live `focus` row and the library. */
export type FocusWeek = {
  /** The focus row's `week_start` (review day + 1). */
  weekStart: string
  /** The last check-in day of the focus week (the next review day), inclusive. 4 to 10 days after `weekStart` (H8). */
  lastDay: string
  /** The library action id in `focus.action`. */
  action: string
  /** `focus.counts_from`: the day a mid-week change took effect (K2). Null = the whole week counts. */
  countsFrom: string | null
  /** The action's library target, 1 to 7. A 1-day target is a one-off idea (weekly review 8.1). */
  targetDays: number
}

/** A live `focus_days` row. */
export type FocusDay = {
  id: string
  weekStart: string
  day: string
  action: string
  source: FocusDaySource
  /** The check-in day the row was written on: the day itself for automatic rows, today for a tap (Undo, K6). */
  markedOn: string
}

/** A row for the repository to insert (it adds the id). */
export type NewFocusDay = Omit<FocusDay, 'id'>

export type FocusClock = {
  /** Today's check-in day (`checkInDayFor(now)`). */
  today: string
  /** 04:00 to 11:59 (`checkIn.morningUntil`): "Done today" may also mark yesterday (K6). */
  inMorningWindow: boolean
}

/** One check-in day of Health totals. Missing or null means no data, never 0. */
export type FocusDayMeasures = {
  day: string
  steps?: number | null
  walkMinutes?: number | null
  sleepHours?: number | null
}

export type FocusProgress = {
  /** Counted days, 0 up to the length of the week. "3 of 5 days". */
  done: number
  target: number
  /** done >= target. Later days still count; the line stays "done for this week". */
  reached: boolean
}

const millisecondsPerDay = 24 * 60 * 60 * 1000

const previousDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - millisecondsPerDay).toISOString().slice(0, 10)

/** The first day that counts: the week start, or the day of a mid-week change. */
export const focusCountsFrom = (week: FocusWeek): string =>
  week.countsFrom !== null && week.countsFrom > week.weekStart ? week.countsFrom : week.weekStart

const isInCountingRange = (week: FocusWeek, day: string): boolean => day >= focusCountsFrom(week) && day <= week.lastDay

/** Rows of this focus (same week, same action) on a day it counts. Rows of an earlier action stay in its history. */
const rowsOfThisFocus = (week: FocusWeek, days: readonly FocusDay[]): FocusDay[] =>
  days.filter((row) => row.weekStart === week.weekStart && row.action === week.action && isInCountingRange(week, row.day))

/** The counted days of this focus, oldest first, each once. */
export const countedFocusDays = (week: FocusWeek, days: readonly FocusDay[]): string[] =>
  [...new Set(rowsOfThisFocus(week, days).map((row) => row.day))].sort()

export const focusProgress = (week: FocusWeek, days: readonly FocusDay[]): FocusProgress => {
  const done = countedFocusDays(week, days).length
  return { done, target: week.targetDays, reached: done >= week.targetDays }
}

const isOneOff = (week: FocusWeek): boolean => week.targetDays === 1

/**
 * The days "Done today" can mark, today first: today, and yesterday before 12:00 (K6), each only inside this focus's
 * counting range and not counted yet. A one-off idea that is done offers nothing more that week (weekly review 8.1).
 */
export const markableFocusDays = (week: FocusWeek, days: readonly FocusDay[], clock: FocusClock): string[] => {
  const counted = countedFocusDays(week, days)
  if (isOneOff(week) && counted.length >= week.targetDays) return []
  const candidates = clock.inMorningWindow ? [clock.today, previousDay(clock.today)] : [clock.today]
  return candidates.filter((day) => isInCountingRange(week, day) && !counted.includes(day))
}

/** The row to insert for "Done today" on `day`, or null when that day can't be marked now. */
export const markFocusDay = (week: FocusWeek, days: readonly FocusDay[], day: string, clock: FocusClock): NewFocusDay | null =>
  markableFocusDays(week, days, clock).includes(day)
    ? { weekStart: week.weekStart, day, action: week.action, source: 'tap', markedOn: clock.today }
    : null

/** Today's Undo lasts the whole check-in day; yesterday's ends with the morning window at 12:00 (T-SP1). */
const isInUndoWindow = (day: string, clock: FocusClock): boolean => day === clock.today || clock.inMorningWindow

/**
 * Counted days that Undo can take back: counted only by taps, with a tap made today (K6: "undone the same day"), and
 * yesterday only until 12:00 (T-SP1, focus-detail 13.1), so the screen holds no time rules. A day the phone also
 * counted automatically stays counted.
 */
export const undoableFocusDays = (week: FocusWeek, days: readonly FocusDay[], clock: FocusClock): string[] => {
  const rows = rowsOfThisFocus(week, days)
  const automatic = new Set(rows.filter((row) => row.source === 'automatic').map((row) => row.day))
  const tappedToday = rows.filter((row) => row.source === 'tap' && row.markedOn === clock.today).map((row) => row.day)
  return [...new Set(tappedToday)].filter((day) => !automatic.has(day) && isInUndoWindow(day, clock)).sort()
}

/** The rows to delete (tombstone) for Undo on `day`: every tap row of this focus for that day. Empty when not allowed. */
export const focusDaysToUndo = (week: FocusWeek, days: readonly FocusDay[], day: string, clock: FocusClock): FocusDay[] =>
  undoableFocusDays(week, days, clock).includes(day) ? rowsOfThisFocus(week, days).filter((row) => row.day === day) : []

const meetsMeasure = (measure: FocusMeasure, values: FocusDayMeasures): boolean => {
  switch (measure.kind) {
    case 'steps':
      return typeof values.steps === 'number' && values.steps >= measure.atLeast
    case 'walkMinutes':
      return typeof values.walkMinutes === 'number' && values.walkMinutes >= measure.atLeast
    case 'sleepHours':
      return typeof values.sleepHours === 'number' && values.sleepHours >= measure.atLeast && values.sleepHours <= measure.atMost
  }
}

/**
 * Rows to insert for an automatic action when Health data arrives: one per day in the counting range, up to today,
 * that meets the measure and has no automatic row yet. A day already counted by a tap gets an automatic row too, so it
 * can no longer be undone. Never removes anything: a counted day stays counted when the data later changes (K6).
 */
export const automaticFocusDays = (
  week: FocusWeek,
  check: FocusCheck,
  measures: readonly FocusDayMeasures[],
  days: readonly FocusDay[],
  clock: FocusClock,
): NewFocusDay[] => {
  if (check.type !== 'automatic') return []
  const counted = new Set(rowsOfThisFocus(week, days).filter((row) => row.source === 'automatic').map((row) => row.day))
  const newDays = measures
    .filter((values) => values.day <= clock.today && isInCountingRange(week, values.day))
    .filter((values) => meetsMeasure(check.measure, values))
    .map((values) => values.day)
    .filter((day) => !counted.has(day))
  return [...new Set(newDays)]
    .sort()
    .map((day) => ({ weekStart: week.weekStart, day, action: week.action, source: 'automatic', markedOn: day }))
}

/** Everything focus detail and the Home card need for one render (focus-detail 13 question 3). */
export type FocusDayView = FocusProgress & {
  countedDays: string[]
  /** Days "Done today" can mark now, today first. */
  markableDays: string[]
  /** Days Undo can take back now. */
  undoableDays: string[]
}

/**
 * One call per render. The app builds `clock` from the screen's last refresh time (`checkInDayFor`, morning window),
 * so the answer stays the same until the screen refreshes, also across 04:00 and 12:00.
 */
export const focusDayView = (week: FocusWeek, days: readonly FocusDay[], clock: FocusClock): FocusDayView => ({
  ...focusProgress(week, days),
  countedDays: countedFocusDays(week, days),
  markableDays: markableFocusDays(week, days, clock),
  undoableDays: undoableFocusDays(week, days, clock),
})
