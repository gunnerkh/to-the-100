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
const noneFromHealthApp = { healthWeights: [] }

describe('measureListFor', () => {
  it('newest first, one kind only, and the weight from setup in its place without a date', () => {
    const periodic = [row('2026-10-01', 74), row('2026-12-14', 172), row('2026-11-15', 72), row('2026-12-01', 80, 'waist')]
    expect(shown(measureListFor('weight', { periodic, setupWeightKg: 73, setupDay, ...noneFromHealthApp }))).toEqual([
      [172, '2026-12-14'],
      [72, '2026-11-15'],
      [73, null],
      [74, '2026-10-01'],
    ])
    expect(shown(measureListFor('waist', { periodic, setupWeightKg: 73, setupDay, ...noneFromHealthApp }))).toEqual([[80, '2026-12-01']])
  })

  it('a weight just copied is in both places for a moment: listed once, with its date', () => {
    const [entry, ...others] = measureListFor('weight', { periodic: [row(setupDay, 73)], setupWeightKg: 73, setupDay, ...noneFromHealthApp })
    expect(others).toEqual([])
    expect(entry).toMatchObject({ day: setupDay, isHeldFromSetup: true })
  })

  it('the same number on another day, or another number on that day, is another weight', () => {
    expect(measureListFor('weight', { periodic: [row('2026-11-15', 73)], setupWeightKg: 73, setupDay, ...noneFromHealthApp })).toHaveLength(2)
    expect(measureListFor('weight', { periodic: [row(setupDay, 80)], setupWeightKg: 73, setupDay, ...noneFromHealthApp })).toHaveLength(2)
  })
})

// Profile 6.1. By date with the others; on one day the typed one first, because that one counts.
describe('weights from the health app', () => {
  const from = (periodic: PeriodicAnswerRecord[], healthWeights: { day: string; kg: number }[], setupWeightKg: number | null = null) =>
    measureListFor('weight', { periodic, setupWeightKg, setupDay, healthWeights })
  const sources = (entries: ReturnType<typeof measureListFor>) => entries.map(({ value, day, isFromHealthApp }) => [value, day, isFromHealthApp])

  it('stand by date with the typed ones', () => {
    expect(sources(from([row('2026-12-01', 73), row('2026-12-24', 72)], [{ day: '2026-12-23', kg: 72.8 }, { day: '2026-12-26', kg: 72.4 }]))).toEqual([
      [72.4, '2026-12-26', true],
      [72, '2026-12-24', false],
      [72.8, '2026-12-23', true],
      [73, '2026-12-01', false],
    ])
  })

  it('on one day come after the typed one, and after the one from setup', () => {
    expect(sources(from([row('2026-12-26', 73)], [{ day: '2026-12-26', kg: 72.4 }]))).toEqual([[73, '2026-12-26', false], [72.4, '2026-12-26', true]])
    expect(sources(from([], [{ day: setupDay, kg: 72.4 }, { day: '2026-10-30', kg: 74 }], 73))).toEqual([[73, null, false], [72.4, setupDay, true], [74, '2026-10-30', true]])
  })

  it('each row has its own key, and none is in the list of waists', () => {
    const entries = from([row('2026-12-26', 73, 'weight', '')], [{ day: '2026-12-26', kg: 73 }])
    expect(new Set(entries.map(({ key }) => key)).size).toBe(2)
    expect(measureListFor('waist', { periodic: [], setupWeightKg: null, setupDay, healthWeights: [{ day: '2026-12-26', kg: 73 }] })).toEqual([])
  })

  it('count for 90 days, whatever the source of the others', () => {
    const current = (periodic: PeriodicAnswerRecord[], kg: number, day: string) => currentMeasure('weight', from(periodic, [{ day, kg }]), setupDay, '2026-12-26')?.value ?? null
    expect(current([row('2026-12-20', 73)], 72.4, '2026-12-25')).toBe(72.4)
    expect(current([row('2026-12-25', 73)], 72.4, '2026-12-25')).toBe(73)
    expect(current([], 72.4, '2026-09-27')).toBe(72.4)
    expect(current([], 72.4, '2026-09-26')).toBeNull()
  })
})

describe('currentMeasure', () => {
  const current = (periodic: PeriodicAnswerRecord[], setupWeightKg: number | null, today: string, day: string | null = setupDay) =>
    currentMeasure('weight', measureListFor('weight', { periodic, setupWeightKg, setupDay: day, ...noneFromHealthApp }), day, today)?.value ?? null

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
