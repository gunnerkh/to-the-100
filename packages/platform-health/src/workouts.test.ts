import { describe, expect, it } from 'vitest'
import { createLocalDayRange } from './localDays'
import type { RecordedWorkout } from './types'
import { toWorkouts } from './workouts'

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))
// The app passes `workoutMaxMinutes` of the scoring config.
const maxMinutes = 480

const at = (minute: number) => new Date(2026, 10, 2, 8, minute)
const active = (from: number, to: number) => ({ start: at(from).getTime(), end: at(to).getTime() })

/** A recording on 2 November from `from` to `to` (minutes after 08:00), without a pause. */
const recording = (from: number, to: number, overrides: Partial<RecordedWorkout> = {}): RecordedWorkout => ({
  start: at(from),
  end: at(to),
  minutes: to - from,
  active: [active(from, to)],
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
      expect(toWorkouts(recordings, range, maxMinutes)).toEqual([{ date: '2026-11-02', start: watch.start, end: watch.end, minutes: 40, active: [active(0, 40)], kind: 'walking', strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['phone', 'watch'] }])
    }
  })

  it('also when both came through the same app', () => {
    expect(toWorkouts([recording(0, 40), recording(1, 40)], range, maxMinutes)).toHaveLength(1)
  })

  it('a phone that split the walk in two adds nothing', () => {
    expect(toWorkouts([recording(0, 60), recording(0, 25, { sourceId: 'phone' }), recording(30, 60, { sourceId: 'phone' })], range, maxMinutes)).toMatchObject([{ minutes: 60 }])
  })

  it('two workouts one after the other stay two, also when the clocks overlap a little', () => {
    expect(toWorkouts([recording(0, 40), recording(38, 70, { kind: 'strength' })], range, maxMinutes).map(({ kind }) => kind)).toEqual(['walking', 'strength'])
  })

  it('a chain of overlapping workouts does not become one', () => {
    // The second shares half with the first, and the third half with the second but nothing with the first.
    expect(toWorkouts([recording(0, 60), recording(40, 80), recording(65, 95)], range, maxMinutes).map(({ minutes }) => minutes)).toEqual([60, 30])
  })

  it('strength from another app counts as strength when it covers at least half of the workout', () => {
    const watch = recording(0, 60, { kind: 'interval' })
    expect(toWorkouts([watch, recording(10, 45, { kind: 'strength', sourceId: 'gym' })], range, maxMinutes)).toMatchObject([{ kind: 'strength', minutes: 60 }])
    expect(toWorkouts([watch, recording(10, 20, { kind: 'strength', sourceId: 'gym' })], range, maxMinutes)).toMatchObject([{ kind: 'interval' }])
  })

  it.each<[string, RecordedWorkout[], number]>([
    ['20 minutes of weights inside a 60-minute "other" workout', [strength(20, 40)], 20],
    ['two apps that recorded the same weights: once', [strength(20, 40), strength(25, 45)], 25],
    ['weights at the start and at the end: added', [strength(0, 15), strength(45, 60)], 30],
    ['weights with a pause: without the pause', [strength(20, 40, { minutes: 14, active: [active(20, 30), active(36, 40)] })], 14],
    ['two apps, the same pause: without the pause', [strength(20, 40, { minutes: 14, active: [active(20, 30), active(36, 40)] }), strength(20, 40, { minutes: 14, active: [active(20, 30), active(36, 40)] })], 14],
    ['two apps, pauses not known: the longest one', [strength(20, 40, { minutes: 14, active: null }), strength(22, 42, { minutes: 12, active: null })], 14],
    ['two apps, one with known pauses: at most one of them', [strength(20, 40, { minutes: 14, active: null }), strength(20, 40, { minutes: 15, active: [active(20, 35)] })], 15],
    ['pauses not known, two separate parts: added', [strength(0, 15, { minutes: 10, active: null }), strength(45, 60, { minutes: 12, active: null })], 22],
    ['more minutes than its own length: at most its length', [strength(20, 40, { minutes: 45, active: null })], 20],
    ['weights that ran on after the workout: at most the workout', [strength(5, 63), strength(-4, 50)], 50],
    ['no weights', [recording(20, 40, { sourceId: 'phone' })], 0],
  ])('strength minutes: %s', (_name, others, strengthMinutes) => {
    const watch = recording(0, 60, { kind: 'other', minutes: 50 })
    expect(toWorkouts([watch, ...others], range, maxMinutes)).toMatchObject([{ minutes: 50, strengthMinutes }])
  })

  it('a strength workout is strength for all its minutes', () => {
    expect(toWorkouts([recording(0, 40, { kind: 'strength', minutes: 33 })], range, maxMinutes)).toMatchObject([{ minutes: 33, strengthMinutes: 33 }])
  })

  it('a known kind replaces "other"', () => {
    expect(toWorkouts([recording(0, 60, { kind: 'other' }), recording(5, 55, { sourceId: 'phone' })], range, maxMinutes)).toMatchObject([{ kind: 'walking' }])
  })

  it('belongs to the local day it started; one that started outside the range is left out', () => {
    const overMidnight = recording(0, 0, { start: new Date(2026, 10, 2, 23, 30), end: new Date(2026, 10, 3, 0, 30), minutes: 60 })
    const before = recording(0, 0, { start: new Date(2026, 9, 31, 23, 30), end: new Date(2026, 10, 1, 0, 30), minutes: 60 })

    expect(toWorkouts([before, overMidnight], range, maxMinutes).map(({ date }) => date)).toEqual(['2026-11-02'])
  })

  // Dr. Fatima, 27 Dec 2026: a forgotten watch. Test 44 of the scoring spec, with the next one.
  it('more than 8 hours is left out, before the merge: the real workout inside it stays', () => {
    const forgotten = recording(0, 600)
    const run = recording(100, 145, { kind: 'running', sourceId: 'phone' })
    expect(toWorkouts([forgotten], range, maxMinutes)).toEqual([])
    expect(toWorkouts([forgotten, run], range, maxMinutes)).toMatchObject([{ minutes: 45, kind: 'running', sourceIds: ['phone'] }])
    expect(toWorkouts([strength(0, 600), run], range, maxMinutes)).toMatchObject([{ kind: 'running', strengthMinutes: 0 }])
  })

  it('exactly 8 hours stays; pauses are not part of the length', () => {
    expect(toWorkouts([recording(0, 480)], range, maxMinutes)).toMatchObject([{ minutes: 480 }])
    expect(toWorkouts([recording(0, 481)], range, maxMinutes)).toEqual([])
    expect(toWorkouts([recording(0, 600, { minutes: 400, active: [active(0, 400)] })], range, maxMinutes)).toMatchObject([{ minutes: 400 }])
  })

  it('the limit is the one that was passed in', () => {
    expect(toWorkouts([recording(0, 61)], range, 60)).toEqual([])
    expect(toWorkouts([recording(0, 60)], range, 60)).toHaveLength(1)
  })

  it('keeps when it was going on, from the longest recording; null when its pauses are not known', () => {
    const paused = { minutes: 50, active: [active(0, 30), active(40, 60)] }
    expect(toWorkouts([recording(0, 60, paused), recording(5, 55, { sourceId: 'phone' })], range, maxMinutes)).toMatchObject([{ active: paused.active }])
    expect(toWorkouts([recording(0, 60, { minutes: 50, active: null }), recording(5, 55, { sourceId: 'phone' })], range, maxMinutes)).toMatchObject([{ active: null }])
  })

  it.each<[string, RecordedWorkout[], RecordedWorkout['active']]>([
    ['weights at the start and at the end: two parts', [strength(45, 60), strength(0, 15)], [active(0, 15), active(45, 60)]],
    ['two apps that recorded the same weights: joined', [strength(20, 40), strength(25, 45)], [active(20, 45)]],
    ['a pause in the weights stays out', [strength(20, 40, { minutes: 14, active: [active(20, 30), active(36, 40)] })], [active(20, 30), active(36, 40)]],
    ['begun before the workout: with its real start', [strength(-9, 9)], [active(-9, 9)]],
    ['weights while the watch was paused: kept', [strength(32, 38)], [active(32, 38)]],
    ['pauses of one of them not known', [strength(0, 15), strength(20, 40, { minutes: 14, active: null })], null],
    ['no weights', [recording(20, 40, { sourceId: 'phone' })], []],
  ])('when the strength was: %s', (_name, others, strengthActive) => {
    const watch = recording(0, 60, { kind: 'other', minutes: 50, active: [active(0, 30), active(40, 60)] })
    expect(toWorkouts([watch, ...others], range, maxMinutes)).toMatchObject([{ strengthActive }])
  })

  it('strength without known pauses keeps its start and end, also inside another kind', () => {
    const gym = [strength(57, 63, { minutes: 5, active: null }), strength(0, 20, { minutes: 14, active: [active(0, 10), active(16, 20)] })]
    expect(toWorkouts([recording(0, 60, { kind: 'sport' }), ...gym], range, maxMinutes)).toMatchObject([
      { kind: 'sport', strengthActive: null, strengthBounds: [active(0, 10), active(16, 20), active(57, 63)] },
    ])
  })

  it('a recording without a length is left out', () => {
    expect(toWorkouts([recording(10, 10), recording(20, 10)], range, maxMinutes)).toEqual([])
  })
})
