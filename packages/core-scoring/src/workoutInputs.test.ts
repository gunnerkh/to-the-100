import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import { currentScoringConfig } from './consts/scoringConfig'
import type { WorkoutKind } from './types'
import { fitnessFromWeeks, strengthDaysForWeek, type WeeklyAnswerWeek } from './weeklyInputs'
import { activeMinutesFromWorkouts, strengthDaysFromWorkouts, strengthDaysInWeek, type WorkoutInput } from './workoutInputs'

const today = Date.UTC(2026, 11, 27)

const minuteMs = 60_000

// Starts at 10:00 plus `at` minutes, `daysAgo` days before today, without pauses. `pauses` and `strength` are in minutes
// from the start; strength outside the pauses unless a test says otherwise.
type Over = Partial<WorkoutInput> & { at?: number; pauses?: 'unknown' }
const workout = (kind: WorkoutKind, daysAgo: number, minutes: number, over: Over = {}): WorkoutInput => {
  const { at = 0, pauses, ...rest } = over
  const startMs = today - daysAgo * 86_400_000 + (600 + at) * minuteMs
  const endMs = startMs + minutes * minuteMs
  const whole = pauses === 'unknown' ? null : [{ start: startMs, end: endMs }]
  const strength = kind === 'strength'
  return { kind, daysAgo, minutes, startMs, endMs, active: whole, strengthMinutes: strength ? minutes : 0, strengthActive: strength ? whole : [], strengthBounds: strength ? [{ start: startMs, end: endMs }] : [], ...rest }
}

/** Part of a workout, in minutes from its start. */
const part = ({ startMs }: WorkoutInput, from: number, until: number) => ({ start: startMs + from * minuteMs, end: startMs + until * minuteMs })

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

  it.each<WorkoutKind>(['strength', 'gentle', 'other'])('only %s: no active minutes', (kind) => {
    expect(minutesOf([workout(kind, 2, 30)])).toBe(0)
  })

  it('adds the last 7 days; today is still going and waits, as for steps', () => {
    const list = [workout('walking', 0, 100), workout('walking', 1, 20), workout('walking', 7, 30), workout('walking', 8, 50)]
    expect(minutesOf(list)).toBe(50)
  })

  it('someone with one workout a week keeps it every day until the next one', () => {
    for (const daysAgo of [1, 2, 3, 4, 5, 6, 7]) expect(minutesOf([workout('hiking', daysAgo, 90)])).toBe(90)
  })

  it('read completely without a workout: 0 minutes, however long ago the last one was', () => {
    expect(minutesOf([])).toBe(0)
    expect(minutesOf([workout('walking', 8, 30)])).toBe(0)
  })

  it('weights inside a longer workout count as strength only', () => {
    const sport = workout('sport', 1, 60, { pauses: 'unknown' })
    expect(minutesOf([{ ...sport, strengthMinutes: 20, strengthActive: null, strengthBounds: [part(sport, 10, 40)] }])).toBe(40)
  })

  it('no minimum length', () => {
    expect(minutesOf([workout('walking', 1, 3)])).toBe(3)
  })

  it('without access, or with fewer than 7 full days read: not measured, never 0', () => {
    const list = [workout('walking', 1, 30)]
    expect(activeMinutesFromWorkouts(null, { fullDaysRead: 29 })).toBeNull()
    expect(minutesOf(list, 6)).toBeNull()
    expect(minutesOf(list, Number.NaN)).toBeNull()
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

  it('a workout in the pause of another one shares no time with it', () => {
    const walk = workout('walking', 1, 60)
    const paused = { ...walk, minutes: 40, active: [part(walk, 0, 40)] }
    expect(minutesOf([paused, workout('running', 1, 60, { at: 40 })])).toBe(40 + 120)
  })

  it('weights at the end of a workout, with a run over the same minutes: those are strength only', () => {
    const sport = workout('sport', 1, 60)
    const withWeights = { ...sport, strengthMinutes: 20, strengthActive: [part(sport, 40, 60)] }
    expect(minutesOf([withWeights, workout('running', 1, 60, { at: 40 })])).toBe(40 + 80)
  })

  it('weights in the pause of a watch take nothing off its minutes', () => {
    const sport = workout('sport', 1, 60)
    const watchPaused = { ...sport, minutes: 40, active: [part(sport, 0, 40)], strengthMinutes: 20, strengthActive: [part(sport, 40, 60)] }
    expect(minutesOf([watchPaused])).toBe(40)
  })

  it('today takes no time from a workout of yesterday while it does not count itself', () => {
    const late = workout('walking', 1, 60, { at: 810 })
    const runToday = workout('running', 0, 60, { at: -600 })
    const weightsToday = workout('strength', 0, 60, { at: -600 })
    expect(minutesOf([late, runToday])).toBe(60)
    expect(minutesOf([late, weightsToday])).toBe(60)
  })

  it('without known pauses, the whole time from start to end is shared', () => {
    const walk = { ...workout('walking', 1, 60, { pauses: 'unknown' }), minutes: 40 }
    expect(minutesOf([walk])).toBe(40)
    expect(minutesOf([walk, workout('running', 1, 60, { at: 40 })])).toBe(20 + 120)
  })

  it('without known pauses but with known weights, minutes that a run shares with the weights are taken off once', () => {
    const sport = workout('sport', 1, 60, { pauses: 'unknown' })
    const withWeights = { ...sport, strengthMinutes: 20, strengthActive: [part(sport, 40, 60)] }
    expect(minutesOf([withWeights, workout('running', 1, 60, { at: 40 })])).toBe(40 + 80)
  })

  it('without known pauses, only the weights inside the workout are taken off, not those before it', () => {
    const sport = { ...workout('sport', 1, 60, { pauses: 'unknown' }), minutes: 40 }
    const weights = [part(sport, -10, 10)]
    expect(minutesOf([{ ...sport, strengthMinutes: 20, strengthActive: weights, strengthBounds: weights }])).toBe(30)
  })

  describe('a recording without known pauses takes at most its own minutes from the others', () => {
    // 5 real minutes, somewhere in 60.
    const shortIn60 = (kind: WorkoutKind, at: number) =>
      workout(kind, 1, 60, { at, pauses: 'unknown', minutes: 5, ...(kind === 'strength' ? { strengthMinutes: 5 } : {}) })

    it('a run that shares 35 minutes with it loses 5, not 35', () => {
      expect(minutesOf([workout('running', 1, 60), shortIn60('strength', 25)])).toBe(2 * 55)
      // With known pauses, the real shared time.
      expect(minutesOf([workout('running', 1, 60), workout('strength', 1, 60, { at: 25 })])).toBe(2 * 25)
    })

    it('in total, not per workout, and first from the kind that counts more', () => {
      const list = [workout('walking', 1, 40, { at: 40 }), workout('running', 1, 40), shortIn60('strength', 10)]
      expect(minutesOf(list)).toBe(2 * 35 + 40)
      expect(minutesOf([...list].reverse())).toBe(2 * 35 + 40)
    })

    it('what the first one could not give, the next one does', () => {
      // It shares 2 minutes with the run, so 3 are left for the walk.
      expect(minutesOf([workout('running', 1, 12), workout('walking', 1, 60, { at: 12 }), shortIn60('strength', 10)])).toBe(2 * 10 + 57)
    })

    it('for any two kinds: a run without known pauses and a walk', () => {
      expect(minutesOf([shortIn60('running', 0), workout('walking', 1, 60)])).toBe(2 * 5 + 55)
    })

    it('two such recordings over one run: together their own minutes, and never more than they cover', () => {
      expect(minutesOf([workout('running', 1, 60), shortIn60('strength', 0), shortIn60('strength', 10)])).toBe(2 * 50)
      const covering = { pauses: 'unknown', minutes: 18, strengthMinutes: 18 } as const
      expect(minutesOf([workout('running', 1, 60), workout('strength', 1, 20, covering), workout('strength', 1, 20, covering)])).toBe(2 * 40)
    })

    it('minutes it is known to share already are not taken from the others again', () => {
      const unknown = (at: number, length: number) => workout('strength', 1, length, { at, pauses: 'unknown', minutes: 5, strengthMinutes: 5 })
      // The run loses 20 to the known strength. The first short one fits in those, the second takes its 5.
      expect(minutesOf([workout('running', 1, 60), workout('strength', 1, 20), unknown(0, 20), unknown(30, 30)])).toBe(2 * 35)
    })

    it('minutes already taken from it are not taken by it again', () => {
      // 30 minutes somewhere in 60, 20 of them under known strength: 10 are left. The walk over the same hour loses 20 + 10.
      const run = workout('running', 1, 60, { pauses: 'unknown', minutes: 30 })
      expect(minutesOf([run, workout('strength', 1, 20), workout('walking', 1, 60)])).toBe(2 * 10 + 30)
    })

    it('strength days too: one over two others takes its own minutes once', () => {
      const unknown = (at: number, length: number, minutes: number) => workout('strength', 1, length, { at, pauses: 'unknown', minutes, strengthMinutes: minutes })
      // 8 + 6 + 6, and 8 of them can be the same: 12.
      expect(strengthDaysFromWorkouts([unknown(0, 60, 8), unknown(0, 12, 6), unknown(30, 12, 6)], { fullDaysRead: 1 })?.[1]).toEqual({ daysAgo: 1, hasStrength: true })
      // 8 + 6, and 6 can be the same: 8.
      expect(strengthDaysFromWorkouts([unknown(0, 60, 8), unknown(0, 12, 6)], { fullDaysRead: 1 })?.[1]).toEqual({ daysAgo: 1, hasStrength: false })
    })
  })

  it('unusable minutes count as 0', () => {
    const walk = workout('walking', 1, 60)
    expect(minutesOf([{ ...walk, minutes: Number.NaN }])).toBe(0)
    expect(minutesOf([{ ...walk, minutes: -5 }])).toBe(0)
  })

  it('gives the points of the Activity part', () => {
    const activeMinutesWeek = minutesOf([workout('running', 1, 30), workout('walking', 3, 15)])
    const input = { ageYears: 50, sex: 'female', country: 'GB', wheelchair: false, activity: { stepDays: 7, avgDailySteps: 5000, activeMinutesWeek } } as const
    const activity = calculateScore(input).pillars.find(({ id }) => id === 'activity')
    expect(activity?.components.find(({ id }) => id === 'activeMinutes')?.earned).toBe(2.5)
  })
})

describe('strength days from recorded workouts (scoring spec 6.4)', () => {
  const week = (list: readonly WorkoutInput[] | null, weekAgeDays = 0, fullDaysRead = 60) => strengthDaysInWeek(strengthDaysFromWorkouts(list, { fullDaysRead }), weekAgeDays)

  it('a day needs 10 minutes of strength, added together', () => {
    expect(week([workout('strength', 1, 9)])).toEqual([])
    expect(week([workout('strength', 1, 10)])).toEqual([1])
    expect(week([workout('strength', 1, 4), workout('strength', 1, 6, { at: 120 })])).toEqual([1])
    expect(week([workout('strength', 1, 5), workout('strength', 2, 5)])).toEqual([])
  })

  it('weights inside another workout count, and a day counts once', () => {
    const sport = workout('other', 1, 60)
    const withWeights = { ...sport, strengthMinutes: 12, strengthActive: [part(sport, 0, 12)] }
    expect(week([workout('strength', 3, 30), withWeights, workout('strength', 1, 30, { at: 200 })])).toEqual([1, 3])
  })

  it('two parts of one workout count with their real time, also when the watch had fewer minutes', () => {
    const watch = workout('strength', 1, 30)
    const twoParts = { ...watch, minutes: 7, active: [part(watch, 0, 7)], strengthMinutes: 7, strengthActive: [part(watch, 0, 7), part(watch, 20, 26)] }
    expect(week([twoParts])).toEqual([1])
  })

  it('minutes that two strength workouts share count once, also without known pauses', () => {
    expect(week([workout('strength', 1, 6), workout('strength', 1, 6, { at: 3 })])).toEqual([])
    expect(week([workout('strength', 1, 6, { pauses: 'unknown' }), workout('strength', 1, 6, { at: 3 })])).toEqual([])
  })

  it('without known pauses, the strength minutes count', () => {
    const other = workout('other', 1, 60, { pauses: 'unknown' })
    expect(week([{ ...other, strengthMinutes: 12, strengthActive: null, strengthBounds: [part(other, 0, 20)] }])).toEqual([1])
  })

  it('without known pauses, inside a sport workout: the minutes it shares with other strength count once', () => {
    // 5 minutes of strength between 10:57 and 11:03, pauses not known, and 6 minutes from 11:01: 2 minutes are shared.
    const alone = workout('strength', 1, 6, { at: 57, pauses: 'unknown', minutes: 5, strengthMinutes: 5 })
    const sport = workout('sport', 1, 60)
    const insideSport = { ...sport, strengthMinutes: 5, strengthActive: null, strengthBounds: [part(sport, 57, 63)] }
    const next = workout('strength', 1, 6, { at: 61 })
    expect(week([alone, next])).toEqual([])
    expect(week([insideSport, next])).toEqual([])
  })

  it('without known pauses, a few minutes in a long recording do not take away a real strength workout', () => {
    const long = workout('strength', 1, 60, { pauses: 'unknown', minutes: 5, strengthMinutes: 5 })
    const real = workout('strength', 1, 30, { at: 40, pauses: 'unknown', minutes: 22, strengthMinutes: 22 })
    expect(week([long, real])).toEqual([1])
    expect(week([real, long])).toEqual([1])
  })

  it('whole minutes, as in the reader: 9 minutes 40 seconds are 10', () => {
    const short = workout('strength', 1, 10)
    expect(week([{ ...short, strengthActive: [part(short, 0, 9 + 40 / 60)] }])).toEqual([1])
  })

  it('takes the 7 days of its own week, the last one included', () => {
    const list = [0, 6, 7, 13, 14].map((daysAgo) => workout('strength', daysAgo, 30))
    expect(week(list, 0)).toEqual([0, 6])
    expect(week(list, 7)).toEqual([7, 13])
  })

  it('a week that was not read to its first day, or no access: nothing is known', () => {
    const list = [workout('strength', 25, 30)]
    expect(week(list, 21, 27)).toEqual([25])
    expect(week(list, 21, 26)).toBeNull()
    expect(week(list, 21, Number.NaN)).toBeNull()
    expect(week(null)).toBeNull()
  })

  it('says for each day that was read whether it had strength; a day that was not read is missing', () => {
    expect(strengthDaysFromWorkouts([workout('strength', 2, 30), workout('strength', 4, 30)], { fullDaysRead: 2 })).toEqual([
      { daysAgo: 0, hasStrength: false },
      { daysAgo: 1, hasStrength: false },
      { daysAgo: 2, hasStrength: true },
    ])
    expect(strengthDaysFromWorkouts([], { fullDaysRead: 1 })).toHaveLength(2)
    expect(strengthDaysFromWorkouts(null, { fullDaysRead: 1 })).toBeNull()
  })

  it('one day of the week missing, from any source: the week is not known', () => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((daysAgo) => ({ daysAgo, hasStrength: daysAgo === 3 }))
    expect(strengthDaysInWeek(days, 0)).toEqual([3])
    expect(strengthDaysInWeek(days.filter(({ daysAgo }) => daysAgo !== 5), 0)).toBeNull()
  })

  const answered = (list: readonly WorkoutInput[], ageDays: number, strengthDays: number | null): WeeklyAnswerWeek => ({
    ageDays,
    socialDays: null,
    callShare: null,
    strengthDays,
    strengthLoggedDays: week(list, ageDays)?.length ?? null,
    sittingHours: null,
    tvHours: null,
  })

  it('the own answer wins, also 0; without one the recorded days count; without both it is not answered', () => {
    const list = [workout('strength', 1, 30), workout('strength', 3, 30), workout('strength', 8, 30)]
    expect(strengthDaysForWeek(answered(list, 0, 0))).toBe(0)
    expect(strengthDaysForWeek(answered(list, 0, null))).toBe(2)
    expect(strengthDaysForWeek(answered(list, 14, null))).toBeNull()
    expect(fitnessFromWeeks([0, 7, 14].map((ageDays) => answered(list, ageDays, null)))).toEqual({ strengthDaysPerWeek: 1.5, weeksAnswered: 2 })
  })
})

describe('the values (provisional until Dr. Fatima and a physician sign)', () => {
  it('are in the config', () => {
    expect(currentScoringConfig.workoutMaxMinutes).toBe(480)
    expect(currentScoringConfig.fitness.strengthDayMinMinutes).toBe(10)
  })
})
