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
  const setup = { setupWeightKg: 80, completedAt: '2026-11-30T09:00:00.000Z', healthWeights: [], isHealthOn: true }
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

  // Dr. Fatima, 28 December 2026 (rulings-2026-12-27.md, section 5, condition 1).
  it('is the one from the health app when that is newer; on the same day the typed one', () => {
    const healthWeights = [{ day: '2026-12-03', kg: 72.4 }, { day: '2026-12-01', kg: 72.8 }]
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [weight('2026-12-02', 79)], healthWeights })).toEqual({ value: 72.4, ageDays: 2 })
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [weight('2026-12-03', 78)], healthWeights })).toEqual({ value: 78, ageDays: 2 })
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [], healthWeights })).toEqual({ value: 72.4, ageDays: 2 })
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [], healthWeights: [{ day: '2026-11-30', kg: 72.4 }] })).toEqual({ value: 80, ageDays: 5 })
    expect(lastWeightFor('2026-12-05', { ...setup, setupWeightKg: null, periodic: [], healthWeights })).toEqual({ value: 72.4, ageDays: 2 })
  })

  // The clock or the time zone changed since. Without a comparison, pounds typed as kg would be saved without a question.
  it('is never one from the health app dated after today: 100 is asked about, next to 70 typed yesterday', () => {
    const last = lastWeightFor('2026-12-15', { ...setup, periodic: [weight('2026-12-14', 70)], healthWeights: [{ day: '2026-12-16', kg: 70 }] })
    expect(last).toEqual({ value: 70, ageDays: 1 })
    expect(outcome('weight', 100, last)).toBe('ask')
    const healthWeights = [{ day: '2026-12-16', kg: 71 }, { day: '2026-12-15', kg: 72 }]
    expect(lastWeightFor('2026-12-15', { ...setup, periodic: [weight('2026-12-14', 70)], healthWeights })).toEqual({ value: 72, ageDays: 0 })
  })

  // RF-277.
  it('is never one typed for a day after today: the health app\'s, an older typed one or the one from setup is compared with', () => {
    const later = weight('2027-03-01', 100)
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [later], healthWeights: [{ day: '2026-12-03', kg: 72.4 }] })).toEqual({ value: 72.4, ageDays: 2 })
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [later, weight('2026-12-04', 79)] })).toEqual({ value: 79, ageDays: 1 })
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [later] })).toEqual({ value: 80, ageDays: 5 })
  })

  // RF-244: setup was done while the phone's clock was ahead.
  it('is never the one from setup dated after today: 160 is asked about, next to 72.4 from the health app', () => {
    const ahead = { ...setup, completedAt: '2027-03-01T09:00:00.000Z', periodic: [] }
    const last = lastWeightFor('2026-12-05', { ...ahead, healthWeights: [{ day: '2026-12-03', kg: 72.4 }] })
    expect(last).toEqual({ value: 72.4, ageDays: 2 })
    expect(outcome('weight', 160, last)).toBe('ask')
    expect(lastWeightFor('2026-12-05', ahead)).toBeNull()
    expect(lastWeightFor('2026-12-05', { ...ahead, completedAt: '2026-12-05T09:00:00.000Z' })).toEqual({ value: 80, ageDays: 0 })
  })

  it('is never one from the health app without a valid health agreement', () => {
    const healthWeights = [{ day: '2026-12-03', kg: 72.4 }]
    expect(lastWeightFor('2026-12-05', { ...setup, periodic: [], healthWeights, isHealthOn: false })).toEqual({ value: 80, ageDays: 5 })
    expect(lastWeightFor('2026-12-05', { ...setup, setupWeightKg: null, periodic: [], healthWeights, isHealthOn: false })).toBeNull()
  })
})
