import { describe, expect, it } from 'vitest'
import { measuredFrom, toBloodPressureReadings, toMmHg } from './bloodPressure'
import { createLocalDayRange } from './localDays'

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))
const reading = (day: number, hour: number, systolic: number, diastolic: number, sourceId = 'cuff', second = 0) => ({
  measuredAt: new Date(2026, 10, day, hour, 0, second),
  systolic,
  diastolic,
  sourceId,
})

describe('toBloodPressureReadings', () => {
  it('keeps every reading of a day, oldest first, in whole mmHg', () => {
    expect(toBloodPressureReadings([reading(3, 7, 118, 76), reading(1, 20, 129.6, 80.4), reading(1, 7, 135, 85)], range)).toEqual([
      { date: '2026-11-01', measuredAt: new Date(2026, 10, 1, 7), systolic: 135, diastolic: 85, sourceId: 'cuff' },
      { date: '2026-11-01', measuredAt: new Date(2026, 10, 1, 20), systolic: 130, diastolic: 80, sourceId: 'cuff' },
      { date: '2026-11-03', measuredAt: new Date(2026, 10, 3, 7), systolic: 118, diastolic: 76, sourceId: 'cuff' },
    ])
  })

  it('counts a reading two apps wrote once, and keeps a second measurement', () => {
    const readings = [reading(2, 7, 120, 80), reading(2, 7, 120, 80, 'copy', 59), reading(2, 7, 121, 80, 'cuff', 59), reading(2, 7, 120, 80, 'cuff', 60)]
    expect(toBloodPressureReadings(readings, range).map(({ sourceId, systolic }) => [sourceId, systolic])).toEqual([
      ['cuff', 120],
      ['cuff', 121],
      ['cuff', 120],
    ])
  })

  it('leaves out days outside the range', () => {
    expect(toBloodPressureReadings([reading(-1, 7, 120, 80), reading(4, 7, 120, 80)], range)).toEqual([])
  })

  it.each([
    [49, 30, false],
    [50, 30, true],
    [300, 100, true],
    [301, 100, false],
    [120, 19, false],
    [120, 20, true],
    [250, 200, true],
    [250, 201, false],
    [80, 80, false],
    [80, 120, false],
    [Number.NaN, 80, false],
    [120, Number.NaN, false],
  ])('%s over %s: accepted is %s', (systolic, diastolic, accepted) => {
    expect(toBloodPressureReadings([reading(2, 7, systolic, diastolic)], range)).toHaveLength(accepted ? 1 : 0)
  })
})

describe('measuredFrom', () => {
  it('leaves out what was measured before, and keeps the moment itself', () => {
    const readings = [reading(2, 6, 120, 80), reading(2, 7, 121, 80), reading(2, 8, 122, 80)]
    expect(measuredFrom(readings, new Date(2026, 10, 2, 7)).map(({ systolic }) => systolic)).toEqual([121, 122])
  })

  it.each([null, undefined])('without a deletion (%s) everything stays', (since) => {
    const readings = [reading(2, 6, 120, 80)]
    expect(measuredFrom(readings, since)).toEqual(readings)
  })
})

describe('toMmHg', () => {
  it('leaves mmHg as it is and converts kPa', () => {
    expect(toMmHg(120, 'mmHg')).toBe(120)
    expect(toMmHg(16, 'kPa')).toBeCloseTo(120.01, 2)
  })

  it('refuses a unit it does not know', () => {
    expect(() => toMmHg(16, 'cmAq')).toThrow('Unknown blood pressure unit')
  })
})
