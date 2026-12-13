import { describe, expect, it } from 'vitest'
import { checkInDayFor, isMorningWindow } from './checkInDay'
import {
  automaticFocusDays,
  countedFocusDays,
  focusCountsFrom,
  focusDayView,
  focusDaysToUndo,
  focusProgress,
  markableFocusDays,
  markFocusDay,
  undoableFocusDays,
  type FocusCheck,
  type FocusClock,
  type FocusDay,
  type FocusWeek,
} from './focusDays'

// Days are check-in days (04:00 to 03:59). The focus week below runs Tuesday 1 to Monday 7 December 2026 (review day
// Monday 30 November, so week_start = 1 December and the next review day, 7 December, is the last day).
const week: FocusWeek = {
  weekStart: '2026-12-01',
  lastDay: '2026-12-07',
  action: 'activity.walkAfterDinner',
  countsFrom: null,
  targetDays: 5,
}

const oneOff: FocusWeek = { ...week, action: 'smokeFree.smokeFreeHome', targetDays: 1 }

const afternoon = (today: string): FocusClock => ({ today, inMorningWindow: false })
const morning = (today: string): FocusClock => ({ today, inMorningWindow: true })

let nextId = 0
const row = (day: string, extra: Partial<FocusDay> = {}): FocusDay => {
  nextId += 1
  return { id: `row-${nextId}`, weekStart: week.weekStart, day, action: week.action, source: 'tap', markedOn: day, ...extra }
}

const steps: FocusCheck = { type: 'automatic', measure: { kind: 'steps', atLeast: 7000 } }

describe('countedFocusDays and focusProgress: each check-in day counts once (K6)', () => {
  it('counts nothing for a new focus', () => {
    expect(focusProgress(week, [])).toEqual({ done: 0, target: 5, reached: false })
  })

  it('counts a day once, however many rows and sources it has (two phones, a tap and the steps)', () => {
    const days = [row('2026-12-02'), row('2026-12-02', { markedOn: '2026-12-02' }), row('2026-12-02', { source: 'automatic' })]
    expect(countedFocusDays(week, days)).toEqual(['2026-12-02'])
    expect(focusProgress(week, days).done).toBe(1)
  })

  it('lists the days oldest first', () => {
    expect(countedFocusDays(week, [row('2026-12-04'), row('2026-12-01'), row('2026-12-03')])).toEqual([
      '2026-12-01',
      '2026-12-03',
      '2026-12-04',
    ])
  })

  it('is reached at the target, and later days still count ("5 of 5 days" stays the line)', () => {
    const five = ['01', '02', '03', '04', '05'].map((day) => row(`2026-12-${day}`))
    expect(focusProgress(week, five)).toEqual({ done: 5, target: 5, reached: true })
    expect(focusProgress(week, [...five, row('2026-12-06')])).toEqual({ done: 6, target: 5, reached: true })
  })

  it('leaves out rows of another week, another action and days outside the week', () => {
    const days = [
      row('2026-11-30', { weekStart: '2026-11-24' }),
      row('2026-12-02', { action: 'sleep.sameBedtime' }),
      row('2026-11-30'),
      row('2026-12-08'),
    ]
    expect(focusProgress(week, days).done).toBe(0)
  })

  it('counts a 10-day week (review day moved, H8) up to its last day', () => {
    const long: FocusWeek = { ...week, lastDay: '2026-12-10' }
    expect(countedFocusDays(long, [row('2026-12-10')])).toEqual(['2026-12-10'])
  })
})

describe('mid-week change (K2): the new focus counts from its own first day', () => {
  const changed: FocusWeek = { ...week, action: 'sleep.sameBedtime', countsFrom: '2026-12-04', targetDays: 5 }

  it('starts at the change day', () => {
    expect(focusCountsFrom(changed)).toBe('2026-12-04')
    expect(focusCountsFrom(week)).toBe('2026-12-01')
  })

  it('ignores a counts_from before the week start', () => {
    expect(focusCountsFrom({ ...week, countsFrom: '2026-11-28' })).toBe('2026-12-01')
  })

  it('counts the new action from that day only; the old action keeps its days (its history)', () => {
    const days = [
      row('2026-12-02'),
      row('2026-12-03', { action: 'sleep.sameBedtime' }),
      row('2026-12-04', { action: 'sleep.sameBedtime' }),
    ]
    expect(countedFocusDays(changed, days)).toEqual(['2026-12-04'])
    expect(countedFocusDays(week, days)).toEqual(['2026-12-02'])
  })

  it('cannot mark yesterday when the focus was chosen today', () => {
    expect(markableFocusDays(changed, [], morning('2026-12-04'))).toEqual(['2026-12-04'])
  })

  it('can mark yesterday the morning after the change', () => {
    expect(markableFocusDays(changed, [], morning('2026-12-05'))).toEqual(['2026-12-05', '2026-12-04'])
  })
})

describe('"Done today" (K6): today, and yesterday until 12:00', () => {
  it('marks today in the afternoon, never yesterday', () => {
    expect(markableFocusDays(week, [], afternoon('2026-12-03'))).toEqual(['2026-12-03'])
  })

  it('marks today and yesterday in the morning window', () => {
    expect(markableFocusDays(week, [], morning('2026-12-03'))).toEqual(['2026-12-03', '2026-12-02'])
  })

  it('does not offer a day that is already counted', () => {
    expect(markableFocusDays(week, [row('2026-12-02')], morning('2026-12-03'))).toEqual(['2026-12-03'])
    expect(markableFocusDays(week, [row('2026-12-03')], afternoon('2026-12-03'))).toEqual([])
  })

  it('offers nothing on review day after "Save my week" for a focus that starts tomorrow', () => {
    const nextWeek: FocusWeek = { ...week, weekStart: '2026-12-08', lastDay: '2026-12-14' }
    expect(markableFocusDays(nextWeek, [], afternoon('2026-12-07'))).toEqual([])
  })

  it('does not reach back before the week (first morning of the week)', () => {
    expect(markableFocusDays(week, [], morning('2026-12-01'))).toEqual(['2026-12-01'])
  })

  it('crosses a month boundary for yesterday', () => {
    const december: FocusWeek = { ...week, weekStart: '2026-11-28', lastDay: '2026-12-04' }
    expect(markableFocusDays(december, [], morning('2026-12-01'))).toEqual(['2026-12-01', '2026-11-30'])
  })

  it('only days of the focus it is given: the app passes the focus live today (Home, H8)', () => {
    // On 8 December next week's focus is live and its range starts that day, so 7 December can't be marked for it.
    const nextWeek: FocusWeek = { ...week, weekStart: '2026-12-08', lastDay: '2026-12-14' }
    expect(markableFocusDays(nextWeek, [], morning('2026-12-08'))).toEqual(['2026-12-08'])
  })

  it('a one-off idea that is done offers nothing more that week (weekly review 8.1)', () => {
    expect(markableFocusDays(oneOff, [], afternoon('2026-12-03'))).toEqual(['2026-12-03'])
    const done = [row('2026-12-03', { action: oneOff.action })]
    expect(markableFocusDays(oneOff, done, morning('2026-12-04'))).toEqual([])
    expect(focusProgress(oneOff, done)).toEqual({ done: 1, target: 1, reached: true })
  })

  it('returns the tap row to insert, marked on today', () => {
    expect(markFocusDay(week, [], '2026-12-02', morning('2026-12-03'))).toEqual({
      weekStart: '2026-12-01',
      day: '2026-12-02',
      action: 'activity.walkAfterDinner',
      source: 'tap',
      markedOn: '2026-12-03',
    })
  })

  it('returns null for a day that cannot be marked (twice on one day counts once; yesterday after 12:00)', () => {
    expect(markFocusDay(week, [row('2026-12-03')], '2026-12-03', afternoon('2026-12-03'))).toBeNull()
    expect(markFocusDay(week, [], '2026-12-02', afternoon('2026-12-03'))).toBeNull()
    expect(markFocusDay(week, [], '2026-12-01', morning('2026-12-03'))).toBeNull()
  })
})

describe('Undo (K6): a tap can be undone the same check-in day', () => {
  it('offers Undo for a day tapped today, also when the tap marked yesterday (in the morning)', () => {
    const days = [row('2026-12-03', { markedOn: '2026-12-03' }), row('2026-12-02', { markedOn: '2026-12-03' })]
    expect(undoableFocusDays(week, days, morning('2026-12-03'))).toEqual(['2026-12-02', '2026-12-03'])
  })

  it('no Undo the next check-in day', () => {
    expect(undoableFocusDays(week, [row('2026-12-03', { markedOn: '2026-12-03' })], morning('2026-12-04'))).toEqual([])
  })

  it('no Undo for a day the phone counted automatically (a counted day stays counted)', () => {
    const days = [row('2026-12-03', { markedOn: '2026-12-03' }), row('2026-12-03', { source: 'automatic' })]
    expect(undoableFocusDays(week, days, afternoon('2026-12-03'))).toEqual([])
    expect(focusDaysToUndo(week, days, '2026-12-03', afternoon('2026-12-03'))).toEqual([])
  })

  it('returns every tap row of that day, from both phones, so the day is no longer counted', () => {
    const phoneA = row('2026-12-03', { markedOn: '2026-12-03' })
    const phoneB = row('2026-12-03', { markedOn: '2026-12-03' })
    const other = row('2026-12-02', { markedOn: '2026-12-02' })
    const days = [phoneA, phoneB, other]
    const toUndo = focusDaysToUndo(week, days, '2026-12-03', afternoon('2026-12-03'))
    expect(toUndo).toEqual([phoneA, phoneB])
    const left = days.filter((entry) => !toUndo.includes(entry))
    expect(countedFocusDays(week, left)).toEqual(['2026-12-02'])
    expect(markableFocusDays(week, left, afternoon('2026-12-03'))).toEqual(['2026-12-03'])
  })

  it('returns nothing for a day that is not undoable', () => {
    expect(focusDaysToUndo(week, [row('2026-12-02')], '2026-12-02', afternoon('2026-12-03'))).toEqual([])
  })

  it('a one-off brought back by Undo reads 0 of 1 day and can be done again', () => {
    const done = [row('2026-12-03', { action: oneOff.action, markedOn: '2026-12-03' })]
    const toUndo = focusDaysToUndo(oneOff, done, '2026-12-03', afternoon('2026-12-03'))
    expect(toUndo).toHaveLength(1)
    expect(focusProgress(oneOff, [])).toEqual({ done: 0, target: 1, reached: false })
    expect(markableFocusDays(oneOff, [], afternoon('2026-12-03'))).toEqual(['2026-12-03'])
  })
})

describe("Undo for yesterday ends at 12:00 (T-SP1, focus-detail 13.1 and case 8)", () => {
  // "Done yesterday" tapped at 10:00 on Thursday 3 December marks Wednesday 2 December, made on the 3rd.
  const doneYesterdayAt10 = [row('2026-12-02', { markedOn: '2026-12-03' })]
  const clockAt = (hour: number, minute: number): FocusClock => {
    const now = new Date(2026, 11, 3, hour, minute)
    return { today: checkInDayFor(now), inMorningWindow: isMorningWindow(now) }
  }

  it('at 11:59 Undo is still offered for yesterday', () => {
    expect(undoableFocusDays(week, doneYesterdayAt10, clockAt(11, 59))).toEqual(['2026-12-02'])
    expect(focusDaysToUndo(week, doneYesterdayAt10, '2026-12-02', clockAt(11, 59))).toEqual(doneYesterdayAt10)
  })

  it('at 12:00 no Undo for yesterday, and nothing to delete', () => {
    expect(undoableFocusDays(week, doneYesterdayAt10, clockAt(12, 0))).toEqual([])
    expect(focusDaysToUndo(week, doneYesterdayAt10, '2026-12-02', clockAt(12, 0))).toEqual([])
    expect(countedFocusDays(week, doneYesterdayAt10)).toEqual(['2026-12-02'])
  })

  it("at 12:00 a tap on today keeps its Undo until the check-in day ends", () => {
    const doneTodayAt10 = [row('2026-12-03', { markedOn: '2026-12-03' })]
    expect(undoableFocusDays(week, doneTodayAt10, clockAt(12, 0))).toEqual(['2026-12-03'])
  })
})

describe('automaticFocusDays: counts when the data arrives (K6)', () => {
  it('adds a day when steps meet the action, marked on that day', () => {
    expect(automaticFocusDays(week, steps, [{ day: '2026-12-02', steps: 7000 }], [], afternoon('2026-12-03'))).toEqual([
      { weekStart: '2026-12-01', day: '2026-12-02', action: 'activity.walkAfterDinner', source: 'automatic', markedOn: '2026-12-02' },
    ])
  })

  it('adds nothing below the number, with no data, or for a tap action', () => {
    const measures = [
      { day: '2026-12-01', steps: 6999 },
      { day: '2026-12-02', steps: null },
      { day: '2026-12-03' },
    ]
    expect(automaticFocusDays(week, steps, measures, [], afternoon('2026-12-03'))).toEqual([])
    expect(automaticFocusDays(week, { type: 'tap' }, [{ day: '2026-12-02', steps: 20000 }], [], afternoon('2026-12-03'))).toEqual([])
  })

  it('adds nothing twice: a day with an automatic row is skipped, duplicates in the data are merged', () => {
    const measures = [
      { day: '2026-12-02', steps: 9000 },
      { day: '2026-12-02', steps: 9500 },
      { day: '2026-12-03', steps: 8000 },
    ]
    const existing = [row('2026-12-03', { source: 'automatic' })]
    expect(automaticFocusDays(week, steps, measures, existing, afternoon('2026-12-03')).map((entry) => entry.day)).toEqual([
      '2026-12-02',
    ])
  })

  it('adds an automatic row to a tapped day, which ends its Undo', () => {
    const tapped = [row('2026-12-03', { markedOn: '2026-12-03' })]
    const added = automaticFocusDays(week, steps, [{ day: '2026-12-03', steps: 8000 }], tapped, afternoon('2026-12-03'))
    expect(added).toHaveLength(1)
    const all = [...tapped, ...added.map((entry) => ({ ...entry, id: 'auto-1' }))]
    expect(undoableFocusDays(week, all, afternoon('2026-12-03'))).toEqual([])
    expect(focusProgress(week, all).done).toBe(1)
  })

  it('stays inside the counting range and never counts a future day', () => {
    const changed: FocusWeek = { ...week, countsFrom: '2026-12-03' }
    const measures = [
      { day: '2026-11-30', steps: 9000 },
      { day: '2026-12-02', steps: 9000 },
      { day: '2026-12-03', steps: 9000 },
      { day: '2026-12-04', steps: 9000 },
      { day: '2026-12-08', steps: 9000 },
    ]
    expect(automaticFocusDays(changed, steps, measures, [], afternoon('2026-12-03')).map((entry) => entry.day)).toEqual([
      '2026-12-03',
    ])
  })

  it('returns new days oldest first', () => {
    const measures = [
      { day: '2026-12-03', steps: 9000 },
      { day: '2026-12-01', steps: 9000 },
    ]
    expect(automaticFocusDays(week, steps, measures, [], afternoon('2026-12-03')).map((entry) => entry.day)).toEqual([
      '2026-12-01',
      '2026-12-03',
    ])
  })

  it('a walk of at least the action minutes', () => {
    const walk: FocusCheck = { type: 'automatic', measure: { kind: 'walkMinutes', atLeast: 10 } }
    const measures = [
      { day: '2026-12-01', walkMinutes: 10 },
      { day: '2026-12-02', walkMinutes: 9 },
      { day: '2026-12-03', walkMinutes: null },
    ]
    expect(automaticFocusDays(week, walk, measures, [], afternoon('2026-12-03')).map((entry) => entry.day)).toEqual([
      '2026-12-01',
    ])
  })

  it('a night in the 7-9 hour band, both ends included', () => {
    const night: FocusCheck = { type: 'automatic', measure: { kind: 'sleepHours', atLeast: 7, atMost: 9 } }
    const measures = [
      { day: '2026-12-01', sleepHours: 7 },
      { day: '2026-12-02', sleepHours: 9 },
      { day: '2026-12-03', sleepHours: 6.9 },
      { day: '2026-12-04', sleepHours: 9.1 },
      { day: '2026-12-05' },
    ]
    expect(automaticFocusDays(week, night, measures, [], afternoon('2026-12-05')).map((entry) => entry.day)).toEqual([
      '2026-12-01',
      '2026-12-02',
    ])
  })

  it('never removes a counted day when the data later drops below the number (counted days stay counted)', () => {
    const counted = [row('2026-12-02', { source: 'automatic' })]
    expect(automaticFocusDays(week, steps, [{ day: '2026-12-02', steps: 100 }], counted, afternoon('2026-12-03'))).toEqual([])
    expect(focusProgress(week, counted).done).toBe(1)
  })
})

describe('focusDayView: one call for focus detail', () => {
  it('returns progress, counted, markable and undoable days together', () => {
    const days = [row('2026-12-02', { markedOn: '2026-12-03' })]
    expect(focusDayView(week, days, morning('2026-12-03'))).toEqual({
      done: 1,
      target: 5,
      reached: false,
      countedDays: ['2026-12-02'],
      markableDays: ['2026-12-03'],
      undoableDays: ['2026-12-02'],
    })
  })
})
