import { describe, expect, it } from 'vitest'
import { bucketStartToLocalDateKey, createLocalDayRange, sleepQueryStart, toLocalDateKey } from './localDays'

describe('test environment', () => {
  it('runs in Europe/London so DST cases are real', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/London')
  })
})

describe('toLocalDateKey', () => {
  it('uses the local calendar day, not the UTC day', () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in London (BST, UTC+1).
    expect(toLocalDateKey(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01')
  })

  it('pads month and day', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
  })
})

describe('bucketStartToLocalDateKey', () => {
  it('reads Health Connect local date-times without an offset as they are', () => {
    expect(bucketStartToLocalDateKey('2026-11-01T00:00')).toBe('2026-11-01')
    expect(bucketStartToLocalDateKey('2026-03-29T00:00:00')).toBe('2026-03-29')
  })

  it('converts instants with an offset to the local day', () => {
    expect(bucketStartToLocalDateKey('2026-06-30T23:30:00Z')).toBe('2026-07-01')
    expect(bucketStartToLocalDateKey('2026-07-01T01:00:00+04:00')).toBe('2026-06-30')
  })

  it('accepts HealthKit Date objects', () => {
    expect(bucketStartToLocalDateKey(new Date(2026, 10, 3))).toBe('2026-11-03')
  })
})

describe('createLocalDayRange', () => {
  const now = new Date(2026, 10, 10, 15, 45)

  it('returns 30 consecutive local days ending today', () => {
    const range = createLocalDayRange(30, now)

    expect(range.dateKeys).toHaveLength(30)
    expect(range.dateKeys[0]).toBe('2026-10-12')
    expect(range.dateKeys.at(-1)).toBe('2026-11-10')
    expect(new Set(range.dateKeys).size).toBe(30)
    expect(range.start).toEqual(new Date(2026, 9, 12))
    expect(range.end).toBe(now)
  })

  it('keeps one entry per day across the end of daylight saving time (25 October)', () => {
    const range = createLocalDayRange(30, now)

    expect(range.dateKeys).toContain('2026-10-25')
    expect(range.dateKeys.filter((key) => key === '2026-10-25')).toHaveLength(1)
  })

  it('keeps one entry per day across the start of daylight saving time (29 March)', () => {
    const range = createLocalDayRange(3, new Date(2026, 2, 30, 0, 30))

    expect(range.dateKeys).toEqual(['2026-03-28', '2026-03-29', '2026-03-30'])
  })

  it('works across a year boundary', () => {
    expect(createLocalDayRange(3, new Date(2027, 0, 1, 8)).dateKeys).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects a day count of %s', (dayCount) => {
    expect(() => createLocalDayRange(dayCount, now)).toThrow(RangeError)
  })
})

describe('sleepQueryStart', () => {
  it('starts one local day before the range', () => {
    expect(sleepQueryStart(createLocalDayRange(30, new Date(2026, 10, 10, 9)))).toEqual(new Date(2026, 9, 11))
  })
})
