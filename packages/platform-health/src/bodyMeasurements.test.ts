import { describe, expect, it } from 'vitest'
import { toDailyWeights, toHeightCm } from './bodyMeasurements'
import { createLocalDayRange } from './localDays'

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))
const weight = (day: number, hour: number, kilograms: number) => ({ measuredAt: new Date(2026, 10, day, hour), kilograms, sourceId: 'scale' })

describe('toDailyWeights', () => {
  it('one weight a day, the last one, oldest day first; days without one are left out', () => {
    expect(toDailyWeights([weight(3, 7, 70), weight(1, 20, 71.234567), weight(1, 7, 72)], range).map(({ date, kilograms }) => [date, kilograms])).toEqual([
      ['2026-11-01', 71.23],
      ['2026-11-03', 70],
    ])
  })

  it('leaves out days outside the range and weights the app does not accept', () => {
    expect(toDailyWeights([weight(-1, 7, 70), weight(2, 7, 0), weight(2, 8, 19.9), weight(2, 9, 400.1), weight(2, 10, Number.NaN)], range)).toEqual([])
  })
})

describe('toHeightCm', () => {
  it.each([
    [164.96, 165],
    [50, 50],
    [49.9, null],
    [260.1, null],
    [undefined, null],
  ])('%s is %s', (centimetres, expected) => {
    expect(toHeightCm(centimetres)).toBe(expected)
  })
})
