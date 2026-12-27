import { describe, expect, it } from 'vitest'
import { createLocalDayRange } from './localDays'
import type { RecordedWorkout } from './types'
import { toWorkouts } from './workouts'

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))

/** A recording on 2 November from `from` to `to` (minutes after 08:00). */
const recording = (from: number, to: number, overrides: Partial<RecordedWorkout> = {}): RecordedWorkout => ({
  start: new Date(2026, 10, 2, 8, from),
  end: new Date(2026, 10, 2, 8, to),
  minutes: to - from,
  kind: 'walking',
  sourceId: 'watch',
  ...overrides,
})

const strength = (from: number, to: number, overrides: Partial<RecordedWorkout> = {}) =>
  recording(from, to, { kind: 'strength', sourceId: 'gym', ...overrides })

describe('toWorkouts', () => {
  it('a watch and a phone recorded the same walk: once, with the longest recording\'s minutes, whatever the order', () => {
    const watch = recording(0, 40)
    const phone = recording(3, 38, { sourceId: 'phone' })

    for (const recordings of [[watch, phone], [phone, watch]]) {
      expect(toWorkouts(recordings, range)).toEqual([{ date: '2026-11-02', start: watch.start, end: watch.end, minutes: 40, kind: 'walking', strengthMinutes: 0, sourceIds: ['phone', 'watch'] }])
    }
  })

  it('also when both came through the same app', () => {
    expect(toWorkouts([recording(0, 40), recording(1, 40)], range)).toHaveLength(1)
  })

  it('a phone that split the walk in two adds nothing', () => {
    expect(toWorkouts([recording(0, 60), recording(0, 25, { sourceId: 'phone' }), recording(30, 60, { sourceId: 'phone' })], range)).toMatchObject([{ minutes: 60 }])
  })

  it('two workouts one after the other stay two, also when the clocks overlap a little', () => {
    expect(toWorkouts([recording(0, 40), recording(38, 70, { kind: 'strength' })], range).map(({ kind }) => kind)).toEqual(['walking', 'strength'])
  })

  it('a chain of overlapping workouts does not become one', () => {
    // The second shares half with the first, and the third half with the second but nothing with the first.
    expect(toWorkouts([recording(0, 60), recording(40, 80), recording(65, 95)], range).map(({ minutes }) => minutes)).toEqual([60, 30])
  })

  it('strength from another app counts as strength when it covers at least half of the workout', () => {
    const watch = recording(0, 60, { kind: 'interval' })
    expect(toWorkouts([watch, recording(10, 45, { kind: 'strength', sourceId: 'gym' })], range)).toMatchObject([{ kind: 'strength', minutes: 60 }])
    expect(toWorkouts([watch, recording(10, 20, { kind: 'strength', sourceId: 'gym' })], range)).toMatchObject([{ kind: 'interval' }])
  })

  it.each<[string, RecordedWorkout[], number]>([
    ['20 minutes of weights inside a 60-minute "other" workout', [strength(20, 40)], 20],
    ['two apps that recorded the same weights: once', [strength(20, 40), strength(25, 45)], 25],
    ['weights at the start and at the end: added', [strength(0, 15), strength(45, 60)], 30],
    ['weights with a pause: without the pause', [strength(20, 40, { minutes: 14 })], 14],
    ['weights that ran on after the workout: at most the workout', [strength(5, 63), strength(-4, 50)], 50],
    ['no weights', [recording(20, 40, { sourceId: 'phone' })], 0],
  ])('strength minutes: %s', (_name, others, strengthMinutes) => {
    const watch = recording(0, 60, { kind: 'other', minutes: 50 })
    expect(toWorkouts([watch, ...others], range)).toMatchObject([{ minutes: 50, strengthMinutes }])
  })

  it('a strength workout is strength for all its minutes', () => {
    expect(toWorkouts([recording(0, 40, { kind: 'strength', minutes: 33 })], range)).toMatchObject([{ minutes: 33, strengthMinutes: 33 }])
  })

  it('a known kind replaces "other"', () => {
    expect(toWorkouts([recording(0, 60, { kind: 'other' }), recording(5, 55, { sourceId: 'phone' })], range)).toMatchObject([{ kind: 'walking' }])
  })

  it('belongs to the local day it started; one that started outside the range is left out', () => {
    const overMidnight = recording(0, 0, { start: new Date(2026, 10, 2, 23, 30), end: new Date(2026, 10, 3, 0, 30), minutes: 60 })
    const before = recording(0, 0, { start: new Date(2026, 9, 31, 23, 30), end: new Date(2026, 10, 1, 0, 30), minutes: 60 })

    expect(toWorkouts([before, overMidnight], range).map(({ date }) => date)).toEqual(['2026-11-02'])
  })

  it('a recording without a length is left out', () => {
    expect(toWorkouts([recording(10, 10), recording(20, 10)], range)).toEqual([])
  })
})
