import { describe, expect, it } from 'vitest'
import { isTobaccoAnswerCurrent, isTobaccoAnswerOld } from './tobaccoAnswer'

describe('a tobacco answer counts for 13 months (scoring spec 5)', () => {
  it.each([
    ['the day before', '2025-11-02', '2026-12-01', false],
    ['the same day of the month, 13 months later', '2025-11-02', '2026-12-02', true],
    ['the day after', '2025-11-02', '2026-12-03', true],
    ['over the new year', '2025-12-15', '2027-01-15', true],
    // February has no 31st, so 1 March.
    ['a day the month lacks: its last day', '2026-01-31', '2027-02-28', false],
    ['a day the month lacks: the day after it', '2026-01-31', '2027-03-01', true],
    ['an answer of a later day', '2026-12-05', '2026-12-02', false],
  ])('%s', (_name, answeredOn, day, isOld) => {
    expect(isTobaccoAnswerOld(answeredOn, day)).toBe(isOld)
    expect(isTobaccoAnswerCurrent({ use: 'never', answeredOn }, day)).toBe(!isOld)
    expect(isTobaccoAnswerCurrent({ use: 'former', answeredOn }, day)).toBe(!isOld)
  })

  it('"Yes" keeps counting, and so does an answer of an unknown day', () => {
    expect(isTobaccoAnswerCurrent({ use: 'current', answeredOn: '2020-01-01' }, '2026-12-02')).toBe(true)
    expect(isTobaccoAnswerCurrent({ use: 'never', answeredOn: null }, '2026-12-02')).toBe(true)
  })
})
