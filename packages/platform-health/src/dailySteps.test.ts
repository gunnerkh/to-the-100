import { describe, expect, it } from 'vitest'
import { toDailySteps } from './dailySteps'
import { createLocalDayRange } from './localDays'

const range = createLocalDayRange(4, new Date(2026, 10, 4, 18))

describe('toDailySteps', () => {
  it('returns one entry per day, oldest first, with null for days without data', () => {
    expect(toDailySteps([{ date: '2026-11-02', steps: 4200 }], range)).toEqual([
      { date: '2026-11-01', steps: null },
      { date: '2026-11-02', steps: 4200 },
      { date: '2026-11-03', steps: null },
      { date: '2026-11-04', steps: null },
    ])
  })

  it('keeps a recorded zero apart from missing data', () => {
    const days = toDailySteps([{ date: '2026-11-01', steps: 0 }, { date: '2026-11-02', steps: null }], range)

    expect(days[0]).toEqual({ date: '2026-11-01', steps: 0 })
    expect(days[1]).toEqual({ date: '2026-11-02', steps: null })
  })

  it('adds buckets that fall on the same local day instead of duplicating the day', () => {
    const days = toDailySteps(
      [
        { date: '2026-11-03', steps: 3000 },
        { date: '2026-11-03', steps: 1500 },
      ],
      range,
    )

    expect(days.filter((day) => day.date === '2026-11-03')).toEqual([{ date: '2026-11-03', steps: 4500 }])
  })

  it('ignores buckets outside the range', () => {
    const days = toDailySteps([{ date: '2026-10-31', steps: 9000 }, { date: '2026-11-05', steps: 9000 }], range)

    expect(days.every((day) => day.steps === null)).toBe(true)
  })

  it('rounds fractional totals and drops invalid counts', () => {
    const days = toDailySteps(
      [
        { date: '2026-11-01', steps: 1234.6 },
        { date: '2026-11-02', steps: -5 },
        { date: '2026-11-03', steps: Number.NaN },
      ],
      range,
    )

    expect(days.map((day) => day.steps)).toEqual([1235, null, null, null])
  })
})
