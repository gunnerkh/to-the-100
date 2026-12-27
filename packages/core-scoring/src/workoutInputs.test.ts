import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import { currentScoringConfig } from './consts/scoringConfig'
import type { WorkoutKind } from './types'
import { fitnessFromWeeks, strengthDaysForWeek, type WeeklyAnswerWeek } from './weeklyInputs'
import { activeMinutesFromWorkouts, strengthWeekFromWorkouts, type WorkoutInput } from './workoutInputs'

const today = Date.UTC(2026, 11, 27)

// Starts at 10:00 plus `at` minutes, `daysAgo` days before today.
const workout = (kind: WorkoutKind, daysAgo: number, minutes: number, over: Partial<WorkoutInput> & { at?: number } = {}): WorkoutInput => {
  const { at = 0, ...rest } = over
  const startMs = today - daysAgo * 86_400_000 + (600 + at) * 60_000
  return { kind, daysAgo, minutes, startMs, endMs: startMs + minutes * 60_000, strengthMinutes: kind === 'strength' ? minutes : 0, ...rest }
}

const minutesOf = (workouts: readonly WorkoutInput[], fullDaysRead = 29) => activeMinutesFromWorkouts(workouts, { fullDaysRead })

describe('active minutes from recorded workouts (scoring spec 6.1)', () => {
  it.each<[WorkoutKind, number]>([
    ['running', 60],
    ['interval', 60],
    ['walking', 30],
    ['hiking', 30],
    ['cycling', 30],
    ['swimming', 30],
    ['rowing', 30],
    ['elliptical', 30],
    ['stairs', 30],
    ['dance', 30],
    ['sport', 30],
    ['wheelchair', 30],
  ])('30 minutes of %s count as %i', (kind, expected) => {
    expect(minutesOf([workout(kind, 2, 30)])).toBe(expected)
  })

  it.each<WorkoutKind>(['strength', 'gentle', 'other'])('only %s: not measured, never 0', (kind) => {
    expect(minutesOf([workout(kind, 2, 30)])).toBeNull()
  })

  it('adds the last 7 days; today is still going and waits, as for steps', () => {
    const list = [workout('walking', 0, 100), workout('walking', 1, 20), workout('walking', 7, 30), workout('walking', 8, 50)]
    expect(minutesOf(list)).toBe(50)
  })

  it('someone with one workout a week keeps it every day until the next one', () => {
    for (const daysAgo of [1, 2, 3, 4, 5, 6, 7]) expect(minutesOf([workout('hiking', daysAgo, 90)])).toBe(90)
  })

  it('none in 7 days is 0 while the last one is at most 28 days ago; after that it is not measured', () => {
    expect(minutesOf([workout('walking', 28, 30)])).toBe(0)
    expect(minutesOf([workout('walking', 29, 30)])).toBeNull()
    expect(minutesOf([])).toBeNull()
  })

  it('a first workout today changes nothing yet, so recording it never lowers the score', () => {
    expect(minutesOf([workout('walking', 0, 30)])).toBeNull()
  })

  it('weights inside a longer workout count as strength only', () => {
    expect(minutesOf([workout('sport', 1, 60, { strengthMinutes: 20 })])).toBe(40)
  })

  it('no minimum length', () => {
    expect(minutesOf([workout('walking', 1, 3)])).toBe(3)
  })

  it('without access, or with fewer than 7 full days read: not measured, never 0', () => {
    const list = [workout('walking', 1, 30)]
    expect(activeMinutesFromWorkouts(null, { fullDaysRead: 29 })).toBeNull()
    expect(minutesOf(list, 6)).toBeNull()
    expect(minutesOf(list, 7)).toBe(30)
  })

  it('time that two workouts share counts once, in the kind that counts more, whatever the order', () => {
    const walk = workout('walking', 1, 60)
    const run = workout('running', 1, 60, { at: 40 })
    expect(minutesOf([walk, run])).toBe(40 + 120)
    expect(minutesOf([run, walk])).toBe(40 + 120)
  })

  it('time shared with strength counts as strength only', () => {
    expect(minutesOf([workout('strength', 1, 60), workout('running', 1, 40, { at: 50 })])).toBe(60)
  })

  it('three that share the same minutes: those are taken away once', () => {
    const list = [workout('walking', 1, 60), workout('walking', 1, 60, { at: 40 }), workout('walking', 1, 60, { at: 50 })]
    // 10:00 to 11:50.
    expect(minutesOf(list)).toBe(110)
  })

  it('a workout past midnight shares time with one of the next day', () => {
    const late = workout('walking', 2, 60, { at: 810 })
    const early = workout('walking', 1, 60, { at: -600 })
    expect(minutesOf([late, early])).toBe(90)
  })

  it('pauses stay out, and unusable minutes count as 0', () => {
    const paused = workout('walking', 1, 60)
    expect(minutesOf([{ ...paused, minutes: 40 }])).toBe(40)
    expect(minutesOf([{ ...paused, minutes: Number.NaN }])).toBeNull()
    expect(minutesOf([{ ...paused, minutes: -5 }])).toBeNull()
  })

  it('gives the points of the Activity part', () => {
    const activeMinutesWeek = minutesOf([workout('running', 1, 30), workout('walking', 3, 15)])
    const input = { ageYears: 50, sex: 'female', country: 'GB', wheelchair: false, activity: { stepDays: 7, avgDailySteps: 7000, activeMinutesWeek } } as const
    const activity = calculateScore(input).pillars.find(({ id }) => id === 'activity')
    expect(activity?.components.find(({ id }) => id === 'activeMinutes')?.earned).toBe(2.5)
  })
})

describe('strength days from recorded workouts (scoring spec 6.4)', () => {
  const week = (list: readonly WorkoutInput[] | null, weekAgeDays = 0, fullDaysRead = 60) => strengthWeekFromWorkouts(list, { weekAgeDays, fullDaysRead })

  it('a day needs 10 minutes of strength, added together', () => {
    expect(week([workout('strength', 1, 9)]).strengthLoggedDays).toBe(0)
    expect(week([workout('strength', 1, 10)]).strengthLoggedDays).toBe(1)
    expect(week([workout('strength', 1, 4), workout('strength', 1, 6, { at: 120 })]).strengthLoggedDays).toBe(1)
    expect(week([workout('strength', 1, 5), workout('strength', 2, 5)]).strengthLoggedDays).toBe(0)
  })

  it('weights inside another workout count, and a day counts once', () => {
    const list = [workout('other', 1, 60, { strengthMinutes: 12 }), workout('strength', 1, 30, { at: 200 }), workout('strength', 3, 30)]
    expect(week(list).strengthLoggedDays).toBe(2)
  })

  it('minutes that two strength workouts share count once', () => {
    expect(week([workout('strength', 1, 6), workout('strength', 1, 6, { at: 3.5 })]).strengthLoggedDays).toBe(0)
  })

  it('takes the 7 days of its own week', () => {
    const list = [6, 7, 13, 14].map((daysAgo) => workout('strength', daysAgo, 30))
    expect(week(list, 0).strengthLoggedDays).toBe(1)
    expect(week(list, 7).strengthLoggedDays).toBe(2)
  })

  it('automatic: a strength day at most 28 days before the end of the week, not after it', () => {
    expect(week([workout('strength', 28, 30)]).strengthAutomatic).toBe(true)
    expect(week([workout('strength', 29, 30)]).strengthAutomatic).toBe(false)
    expect(week([workout('strength', 3, 30)], 7).strengthAutomatic).toBe(false)
    // Too short for a strength day: the weekly question stays.
    expect(week([workout('strength', 3, 5)]).strengthAutomatic).toBe(false)
  })

  it('a week that was not read to its first day says nothing, so it never counts as 0 days', () => {
    const list = [workout('strength', 25, 30)]
    expect(week(list, 21, 27)).toEqual({ strengthLoggedDays: 1, strengthAutomatic: true })
    expect(week(list, 21, 26)).toEqual({ strengthLoggedDays: null, strengthAutomatic: false })
    expect(week(null)).toEqual({ strengthLoggedDays: null, strengthAutomatic: false })
  })

  const answered = (list: readonly WorkoutInput[], ageDays: number, strengthDays: number | null): WeeklyAnswerWeek => ({
    ageDays,
    socialDays: null,
    callShare: null,
    strengthDays,
    sittingHours: null,
    tvHours: null,
    ...week(list, ageDays),
  })

  it('the own answer wins, also 0; without one the recorded days count', () => {
    const list = [workout('strength', 1, 30), workout('strength', 3, 30), workout('strength', 8, 30)]
    expect(strengthDaysForWeek(answered(list, 0, 0))).toBe(0)
    expect(strengthDaysForWeek(answered(list, 0, null))).toBe(2)
    expect(fitnessFromWeeks([answered(list, 0, null), answered(list, 7, null)])).toEqual({ strengthDaysPerWeek: 1.5, weeksAnswered: 2 })
  })
})

describe('the values (provisional until Dr. Fatima and a physician sign)', () => {
  it('are in the config', () => {
    expect(currentScoringConfig.activity.workouts.measuredWithinDays).toBe(28)
    expect(currentScoringConfig.workoutMaxMinutes).toBe(480)
    expect(currentScoringConfig.fitness.strengthDayMinMinutes).toBe(10)
  })
})
