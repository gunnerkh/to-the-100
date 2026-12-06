import { describe, expect, it } from 'vitest'
import { checkInDayFor, isMorningWindow } from './checkInDay'
import { scoringConfigV1 } from './consts/scoringConfig'

// RF-26: the 04:00 day boundary and the 12:00 morning window come from the versioned config (scoring spec 5). The same
// cases as the app's checkInAnswers tests, so switching the call sites changes nothing.
describe('check-in day (RF-26, scoring spec 5)', () => {
  it('the config holds the day start and the end of the morning window', () => {
    expect(scoringConfigV1.checkIn).toEqual({ dayStartsAt: { hour: 4, minute: 0 }, morningUntil: { hour: 12, minute: 0 } })
  })

  it.each([
    [new Date(2026, 10, 30, 0, 30), '2026-11-29'],
    [new Date(2026, 10, 30, 3, 59), '2026-11-29'],
    [new Date(2026, 10, 30, 4, 0), '2026-11-30'],
    [new Date(2026, 10, 30, 23, 59), '2026-11-30'],
    [new Date(2026, 11, 1, 2, 0), '2026-11-30'],
    [new Date(2027, 0, 1, 1, 0), '2026-12-31'],
    [new Date(2028, 2, 1, 3, 0), '2028-02-29'],
  ])('%s belongs to the check-in day %s', (now, day) => {
    expect(checkInDayFor(now)).toBe(day)
  })

  it.each([
    [3, 59, false],
    [4, 0, true],
    [11, 59, true],
    [12, 0, false],
    [23, 0, false],
  ])('%i:%i is in the morning window: %s', (hour, minute, expected) => {
    expect(isMorningWindow(new Date(2026, 10, 30, hour, minute))).toBe(expected)
  })

  it('a config change moves both times without a code change', () => {
    const config = { ...scoringConfigV1, checkIn: { dayStartsAt: { hour: 5, minute: 30 }, morningUntil: { hour: 11, minute: 0 } } }
    expect(checkInDayFor(new Date(2026, 10, 30, 5, 29), config)).toBe('2026-11-29')
    expect(checkInDayFor(new Date(2026, 10, 30, 5, 30), config)).toBe('2026-11-30')
    expect(isMorningWindow(new Date(2026, 10, 30, 10, 59), config)).toBe(true)
    expect(isMorningWindow(new Date(2026, 10, 30, 11, 0), config)).toBe(false)
  })
})
