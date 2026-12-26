import type { MeasureKind } from './consts'
import { checkMeasure, lastWeightFor, type LastWeight, type MeasureCheck } from './measureCheck'

// Dr. Fatima's step 1 rulings, 3.1, in kg and cm.
const outcome = (kind: MeasureKind, typed: number, last: LastWeight | null = null): MeasureCheck['outcome'] => checkMeasure(kind, typed, last).outcome

describe('the shared check for height, weight and waist', () => {
  it.each<[MeasureKind, number, number, number, number]>([
    ['height', 50, 130, 210, 260],
    ['weight', 20, 35, 200, 400],
    ['waist', 30, 50, 180, 250],
  ])('%s: refused outside %d and %d-%d without a question, up to %d', (kind, lowest, unaskedFrom, unaskedTo, highest) => {
    expect(outcome(kind, lowest - 0.1)).toBe('refused')
    expect(outcome(kind, lowest)).toBe('ask')
    expect(outcome(kind, unaskedFrom - 0.1)).toBe('ask')
    expect(outcome(kind, unaskedFrom)).toBe('save')
    expect(outcome(kind, unaskedTo)).toBe('save')
    expect(outcome(kind, unaskedTo + 0.1)).toBe('ask')
    expect(outcome(kind, highest)).toBe('ask')
    expect(outcome(kind, highest + 0.1)).toBe('refused')
  })

  it('rounds to one decimal first, and checks that number', () => {
    expect(checkMeasure('weight', 34.96)).toEqual({ value: 35, outcome: 'save' })
    expect(checkMeasure('weight', 72.12)).toEqual({ value: 72.1, outcome: 'save' })
    expect(outcome('weight', Number.NaN)).toBe('refused')
  })

  it('asks about a weight more than a quarter from the last one of the past 90 days', () => {
    expect(outcome('weight', 100, { value: 80, ageDays: 10 })).toBe('save')
    expect(outcome('weight', 100.1, { value: 80, ageDays: 10 })).toBe('ask')
    expect(outcome('weight', 60, { value: 80, ageDays: 90 })).toBe('save')
    expect(outcome('weight', 59.9, { value: 80, ageDays: 90 })).toBe('ask')
    expect(outcome('weight', 159, { value: 72, ageDays: 91 })).toBe('save')
  })

  it('the last weight says nothing about a height or a waist', () => {
    expect(outcome('waist', 90, { value: 180, ageDays: 1 })).toBe('save')
    expect(outcome('height', 165, { value: 72, ageDays: 1 })).toBe('save')
  })
})

describe('the last weight on this phone', () => {
  const setup = { setupWeightKg: 80, completedAt: '2026-11-30T09:00:00.000Z' }
  const weight = (answeredOn: string, value: number) => ({ answerType: 'weight' as const, answeredOn, value })

  it('is the newest one typed, not the one from setup, whatever the order of the rows', () => {
    const periodic = [weight('2026-12-01', 79), weight('2026-12-03', 78), { answerType: 'waist' as const, answeredOn: '2026-12-04', value: 90 }]
    expect(lastWeightFor('2026-12-05', { periodic, ...setup })).toEqual({ value: 78, ageDays: 2 })
  })

  it('is the one from setup until then, dated the day setup was finished', () => {
    expect(lastWeightFor('2026-12-05', { periodic: [], ...setup })).toEqual({ value: 80, ageDays: 5 })
    expect(lastWeightFor('2026-12-05', { periodic: [], ...setup, completedAt: null })).toBeNull()
    expect(lastWeightFor('2026-12-05', { periodic: [], ...setup, setupWeightKg: null })).toBeNull()
  })
})
