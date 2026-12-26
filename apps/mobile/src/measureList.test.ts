import type { PeriodicAnswerRecord } from '@tothe100/platform-storage'
import { currentMeasure, measureDay, measureListFor, measureWeekday } from './measureList'

// The lists of weights and waists in Profile (docs/design/profile.md 6).

const row = (answeredOn: string, value: number, answerType: PeriodicAnswerRecord['answerType'] = 'weight', id = answeredOn): PeriodicAnswerRecord => ({
  id,
  answerType,
  answeredOn,
  value,
  itemAnswers: null,
  updatedAt: 't',
})
const shown = (entries: ReturnType<typeof measureListFor>) => entries.map(({ value, day }) => [value, day])
const setupDay = '2026-11-01'

describe('measureListFor', () => {
  it('newest first, one kind only, and the weight from setup in its place without a date', () => {
    const periodic = [row('2026-10-01', 74), row('2026-12-14', 172), row('2026-11-15', 72), row('2026-12-01', 80, 'waist')]
    expect(shown(measureListFor('weight', { periodic, setupWeightKg: 73, setupDay }))).toEqual([
      [172, '2026-12-14'],
      [72, '2026-11-15'],
      [73, null],
      [74, '2026-10-01'],
    ])
    expect(shown(measureListFor('waist', { periodic, setupWeightKg: 73, setupDay }))).toEqual([[80, '2026-12-01']])
  })

  it('a weight just copied is in both places for a moment: listed once, with its date', () => {
    const [entry, ...others] = measureListFor('weight', { periodic: [row(setupDay, 73)], setupWeightKg: 73, setupDay })
    expect(others).toEqual([])
    expect(entry).toMatchObject({ day: setupDay, isHeldFromSetup: true })
  })

  it('the same number on another day, or another number on that day, is another weight', () => {
    expect(measureListFor('weight', { periodic: [row('2026-11-15', 73)], setupWeightKg: 73, setupDay })).toHaveLength(2)
    expect(measureListFor('weight', { periodic: [row(setupDay, 80)], setupWeightKg: 73, setupDay })).toHaveLength(2)
  })
})

describe('currentMeasure', () => {
  const current = (periodic: PeriodicAnswerRecord[], setupWeightKg: number | null, today: string, day: string | null = setupDay) =>
    currentMeasure('weight', measureListFor('weight', { periodic, setupWeightKg, setupDay: day }), day, today)?.value ?? null

  it('is the newest within 90 days, the one from setup too', () => {
    expect(current([row('2026-12-14', 72)], 73, '2026-12-26')).toBe(72)
    expect(current([], 73, '2027-01-30')).toBe(73)
    expect(current([], 73, '2027-01-31')).toBeNull()
    expect(current([row('2026-06-01', 72)], null, '2026-12-26')).toBeNull()
  })

  it('without a setup day the weight from setup has no age, so it does not count', () => {
    expect(current([], 73, '2026-12-26', null)).toBeNull()
  })
})

it('dates: the year only when it is not this one', () => {
  expect(measureDay('2026-11-15', '2026-12-26', 'en-GB')).toBe('15 November')
  expect(measureDay('2025-11-15', '2026-12-26', 'en-GB')).toBe('15 November 2025')
  expect(measureWeekday('2026-12-14', '2026-12-26', 'en-GB')).toBe('Monday 14 December')
  expect(measureWeekday('2025-12-14', '2026-12-26', 'en-GB')).toMatch(/^Sunday,? 14 December 2025$/)
})
