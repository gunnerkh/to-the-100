/**
 * One test per rule and boundary in docs/scoring/scoring-spec.md section 6 (component rules)
 * and section 7 (levels). Section 12 cases live in calculateScore.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { calculateScore, levelFor, pickFocus } from './calculateScore'
import { scoringConfigV1, type ScoringConfig } from './consts/scoringConfig'
import { baseInput, component, componentEarned, pillar } from './testing'
import type { ClosePeopleAnswer, ScoringInput, Sex } from './types'

const score = (input: Partial<ScoringInput>, config?: ScoringConfig) => calculateScore({ ...baseInput, ...input }, config)

describe('6.1 Activity: steps', () => {
  it.each([
    [59, 3000, 0],
    [59, 4000, 0],
    [59, 8000, 5.33],
    [59, 10000, 8],
    [59, 15000, 8],
    [60, 4000, 0],
    [60, 6000, 4],
    [60, 8000, 8],
    [60, 10000, 8],
  ])('age %i with %i steps gives %d points', (ageYears, avgDailySteps, expected) => {
    const result = score({ ageYears, activity: { stepDays: 7, avgDailySteps } })
    expect(componentEarned(result, 'activity', 'steps')).toBe(expected)
  })

  it('switches to the 8,000-step target exactly at age 60', () => {
    const at59 = score({ ageYears: 59, activity: { stepDays: 7, avgDailySteps: 8000 } })
    const at60 = score({ ageYears: 60, activity: { stepDays: 7, avgDailySteps: 8000 } })
    expect(componentEarned(at59, 'activity', 'steps')).toBe(5.33)
    expect(componentEarned(at60, 'activity', 'steps')).toBe(8)
  })

  it('uses the general adult 10,000-step target when the age is unknown', () => {
    const unknownAge = score({ ageYears: null, activity: { stepDays: 7, avgDailySteps: 8000 } })
    expect(componentEarned(unknownAge, 'activity', 'steps')).toBe(5.33)
  })

  it('measures steps with exactly 4 days of data', () => {
    const result = score({ activity: { stepDays: 4, avgDailySteps: 10000 } })
    expect(pillar(result, 'activity').measured).toBe(true)
  })

  it('leaves Activity unmeasured without a step average, even with active minutes', () => {
    const result = score({ activity: { stepDays: 7, avgDailySteps: null, activeMinutesWeek: 150 } })
    expect(componentEarned(result, 'activity', 'steps')).toBeNull()
    expect(componentEarned(result, 'activity', 'activeMinutes')).toBeNull()
    expect(pillar(result, 'activity').measured).toBe(false)
    expect(pillar(result, 'activity').fraction).toBeNull()
  })
})

describe('6.1 Activity: the wheelchair answer', () => {
  const activity = { stepDays: 7, avgDailySteps: 10000, activeMinutesWeek: 150, sittingHoursPerDay: 3, tvHoursPerDay: 1 }
  const activityFor = (wheelchair: boolean | null, ageYears = 52) => pillar(score({ wheelchair, ageYears, activity }), 'activity')

  it.each([
    ['yes', true],
    ['not answered', null],
  ])('%s: Activity is not measured, also with a full week of steps, at any age', (_name, wheelchair) => {
    for (const ageYears of [52, 70]) {
      expect(activityFor(wheelchair, ageYears)).toMatchObject({ measured: false, fraction: null })
    }
  })

  it.each([
    ['yes', true],
    ['not answered', null],
  ])('%s: recorded active minutes do not count either', (_name, wheelchair) => {
    const result = score({ wheelchair, activity })
    expect(componentEarned(result, 'activity', 'activeMinutes')).toBeNull()
  })

  it('no: the same days of steps count', () => {
    expect(activityFor(false).measured).toBe(true)
  })

  it.each([
    ['yes', true],
    ['not answered', null],
  ])('%s: the other areas give the score they give without Activity, never a 0', (_name, wheelchair) => {
    const others: Partial<ScoringInput> = {
      food: { loggedDays: 5, avgGoodGroups: 4, avgLimitGroups: 1 },
      tobacco: { status: 'never', smokingAtHome: false },
      sleep: { nights: 7, avgHours: 7.5, restedAnswers: 0, avgRested: null },
      body: { bmi: 23, waistToHeight: null },
      purpose: { avgAnswer: 4 },
      alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 },
    }
    const result = score({ ...others, wheelchair, activity })
    expect(result.score).not.toBeNull()
    expect(result.score).toBe(score(others).score)
  })
})

describe('6.1 Activity: active minutes, sitting and TV', () => {
  const activity = (extra: NonNullable<ScoringInput['activity']>) =>
    score({ activity: { ...extra, stepDays: 7, avgDailySteps: 10000 } })

  // Next to steps without points, so every active minute raises the result.
  it.each([
    [1, 0.03],
    [75, 2.5],
    [150, 5],
    [300, 5],
  ])('%i active minutes give %d points', (activeMinutesWeek, expected) => {
    const result = score({ activity: { stepDays: 7, avgDailySteps: 4000, activeMinutesWeek } })
    expect(componentEarned(result, 'activity', 'activeMinutes')).toBe(expected)
  })

  it('active minutes count only if they raise the result; the same or lower, and they are left out', () => {
    const at = (avgDailySteps: number, activeMinutesWeek: number) =>
      componentEarned(score({ activity: { stepDays: 7, avgDailySteps, activeMinutesWeek } }), 'activity', 'activeMinutes')
    // 7,000 steps are half of the points, as 75 minutes are.
    expect(at(7000, 74)).toBeNull()
    expect(at(7000, 75)).toBeNull()
    expect(at(7000, 76)).toBe(2.53)
    expect(at(10000, 150)).toBeNull()
    expect(at(4000, 0)).toBeNull()
  })

  it('compares with sitting and TV too, not only with steps', () => {
    const extra = { stepDays: 7, avgDailySteps: 7000, activeMinutesWeek: 80 }
    // 80 minutes are 53%. Steps alone are 50%; with both halves full, 60%.
    expect(componentEarned(score({ activity: extra }), 'activity', 'activeMinutes')).toBe(2.67)
    expect(componentEarned(score({ activity: { ...extra, sittingHoursPerDay: 1, tvHoursPerDay: 1 } }), 'activity', 'activeMinutes')).toBeNull()
  })

  it('a first recorded walk of 20 minutes never takes anything from a full Activity', () => {
    const result = activity({ stepDays: 7, activeMinutesWeek: 20, sittingHoursPerDay: 1, tvHoursPerDay: 1 })
    expect(pillar(result, 'activity').earned).toBe(10)
    expect(pillar(result, 'activity').available).toBe(10)
  })

  it.each([
    [0, 1],
    [5.99, 1],
    [6, 0.5],
    [7, 0.5],
    [8, 0.5],
    [8.01, 0],
    [30, 0],
  ])('sitting %d h a day gives %d points', (sittingHoursPerDay, expected) => {
    expect(componentEarned(activity({ stepDays: 7, sittingHoursPerDay }), 'activity', 'sitting')).toBe(expected)
  })

  it.each([
    [0, 1],
    [2.99, 1],
    [3, 0.5],
    [4, 0.5],
    [4.01, 0],
    [30, 0],
  ])('TV %d h a day gives %d points', (tvHoursPerDay, expected) => {
    expect(componentEarned(activity({ stepDays: 7, tvHoursPerDay }), 'activity', 'tv')).toBe(expected)
  })

  it('scores sitting and TV as separate halves; a missing half is left out of available points', () => {
    const result = activity({ stepDays: 7, sittingHoursPerDay: 4, tvHoursPerDay: null })
    expect(componentEarned(result, 'activity', 'tv')).toBeNull()
    expect(pillar(result, 'activity').available).toBe(9)
    expect(pillar(result, 'activity').earned).toBe(9)
  })
})

describe('6.2 Food', () => {
  const food = (avgGoodGroups: number, avgLimitGroups: number, loggedDays = 7) =>
    score({ food: { loggedDays, avgGoodGroups, avgLimitGroups } })

  it.each([
    [0, 0],
    [1, 0],
    [2.5, 5],
    [4, 10],
    [6, 10],
  ])('%d good groups give %d points', (good, expected) => {
    expect(componentEarned(food(good, 0), 'food', 'goodGroups')).toBe(expected)
  })

  it.each([
    [0, 5],
    [0.5, 3.75],
    [1, 2.5],
    [2, 0],
    [4, 0],
  ])('%d limit groups give %d points', (limit, expected) => {
    expect(componentEarned(food(4, limit), 'food', 'limitFoods')).toBe(expected)
  })

  it('needs at least 3 logged days', () => {
    expect(pillar(food(4, 0, 2), 'food').measured).toBe(false)
    expect(pillar(food(4, 0, 3), 'food').measured).toBe(true)
  })
})

describe('6.3 Smoke-free', () => {
  const former = (yearsSinceQuit: number, extra: Partial<NonNullable<ScoringInput['tobacco']>> = {}) =>
    score({ tobacco: { status: 'formerSmoker', yearsSinceQuit, smokingAtHome: false, ...extra } })

  it.each([
    [0, 6],
    [0.99, 6],
    [1, 9],
    [4.99, 9],
    [5, 11],
    [14.99, 11],
    [15, 13],
    [40, 13],
  ])('quit %d years ago gives %d points', (years, expected) => {
    expect(pillar(former(years), 'smokeFree').earned).toBe(expected)
  })

  it('never used tobacco gives 13 and Great', () => {
    const result = score({ tobacco: { status: 'never', smokingAtHome: false } })
    expect(pillar(result, 'smokeFree').earned).toBe(13)
    expect(pillar(result, 'smokeFree').level).toBe('great')
  })

  it('vaping only gives 3, and 1 with smoking at home', () => {
    const vape = score({ tobacco: { status: 'vapeOnly', smokingAtHome: false } })
    const vapeHome = score({ tobacco: { status: 'vapeOnly', smokingAtHome: true } })
    expect(pillar(vape, 'smokeFree').earned).toBe(3)
    expect(pillar(vape, 'smokeFree').level).not.toBe('quitPlan')
    expect(pillar(vapeHome, 'smokeFree').earned).toBe(1)
  })

  it('a current smoker gets 0 and Quit plan, and smoking at home never goes below 0', () => {
    const result = score({ tobacco: { status: 'current', smokingAtHome: true } })
    expect(pillar(result, 'smokeFree').earned).toBe(0)
    expect(pillar(result, 'smokeFree').measured).toBe(true)
    expect(pillar(result, 'smokeFree').level).toBe('quitPlan')
  })

  it('smoking at home takes 2 off a quit-year band', () => {
    expect(pillar(former(5, { smokingAtHome: true }), 'smokeFree').earned).toBe(9)
    expect(pillar(former(15, { smokingAtHome: true }), 'smokeFree').earned).toBe(11)
  })

  it('without a tobacco answer Smoke-free is unmeasured', () => {
    expect(pillar(score({}), 'smokeFree').measured).toBe(false)
  })

  describe('quit mode (quit less than 1 year)', () => {
    it.each([
      [null, 6, false],
      [0, 6, false],
      [1, 6, false],
      [2, 6, false],
      [3, 0, true],
      [7, 0, true],
      [12, 0, true],
    ])('smoking on %s of the last 7 days gives %d points (quit plan: %s)', (smokingDaysLast7, expected, quitPlan) => {
      const result = former(0.1, { smokingDaysLast7 })
      expect(pillar(result, 'smokeFree').earned).toBe(expected)
      expect(pillar(result, 'smokeFree').level === 'quitPlan').toBe(quitPlan)
    })

    it('a quit date that has not passed a full day yet still counts as quit less than 1 year', () => {
      expect(pillar(former(0, { smokingDaysLast7: 0 }), 'smokeFree').earned).toBe(6)
    })

    it('after the first year the 3-day rule no longer applies (config quitModeYears = 1)', () => {
      // Spec 6.3 does not say what happens to slips after year 1; current behaviour keeps the band.
      // Raised with Hirao and Dr. Fatima as an open question, not a bug.
      const result = former(1, { smokingDaysLast7: 5 })
      expect(pillar(result, 'smokeFree').earned).toBe(9)
      expect(pillar(result, 'smokeFree').level).not.toBe('quitPlan')
    })

    it('the weekly focus never picks Smoke-free for someone on a quit plan', () => {
      const result = score({
        tobacco: { status: 'formerSmoker', yearsSinceQuit: 0.2, smokingAtHome: false, smokingDaysLast7: 4 },
        purpose: { avgAnswer: 3 },
      })
      expect(pickFocus(result)).toBe('purpose')
    })
  })
})

describe('6.4 Fitness and strength', () => {
  const fitness = (extra: Partial<NonNullable<ScoringInput['fitness']>>) =>
    score({ fitness: { weeksAnswered: 4, ...extra } })

  it.each([
    [0, 0],
    [10, 0],
    [42.5, 2.5],
    [75, 5],
    [100, 5],
  ])('measured VO2 max percentile %d gives %d of 5 cardio points', (vo2maxPercentile, expected) => {
    const cardio = component(fitness({ vo2maxPercentile, vo2maxSource: 'measured' }), 'fitness', 'cardio')
    expect(cardio).toEqual({ id: 'cardio', max: 5, earned: expected })
  })

  it.each([
    [10, 0],
    [42.5, 1],
    [75, 2],
    [100, 2],
  ])('estimated VO2 max percentile %d gives %d of 2 cardio points', (vo2maxPercentile, expected) => {
    const cardio = component(fitness({ vo2maxPercentile, vo2maxSource: 'estimate' }), 'fitness', 'cardio')
    expect(cardio).toEqual({ id: 'cardio', max: 2, earned: expected })
  })

  it('an estimate only counts 2 points towards available, so it lowers the pillar less than a measured value', () => {
    const estimate = pillar(fitness({ vo2maxPercentile: 10, vo2maxSource: 'estimate', strengthDaysPerWeek: 2 }), 'fitness')
    const measured = pillar(fitness({ vo2maxPercentile: 10, vo2maxSource: 'measured', strengthDaysPerWeek: 2 }), 'fitness')
    expect(estimate.available).toBe(5)
    expect(measured.available).toBe(8)
    expect(estimate.fraction ?? 0).toBeGreaterThan(measured.fraction ?? 0)
  })

  it('a VO2 max without a source counts as measured', () => {
    expect(component(fitness({ vo2maxPercentile: 75 }), 'fitness', 'cardio').max).toBe(5)
  })

  it.each([
    [0, 0],
    [0.5, 0.75],
    [1, 1.5],
    [2, 3],
    [5, 3],
  ])('%d strength days a week give %d points', (strengthDaysPerWeek, expected) => {
    expect(componentEarned(fitness({ strengthDaysPerWeek }), 'fitness', 'strength')).toBe(expected)
  })

  it.each([
    [0, false],
    [1, false],
    [2, true],
    [4, true],
  ])('strength with %i weeks answered is measured: %s', (weeksAnswered, measured) => {
    const result = fitness({ strengthDaysPerWeek: 2, weeksAnswered })
    expect(componentEarned(result, 'fitness', 'strength') !== null).toBe(measured)
    expect(pillar(result, 'fitness').measured).toBe(measured)
  })

  it('functional test is unmeasured in Version 1 and left out of available points', () => {
    const result = fitness({ vo2maxPercentile: 75, vo2maxSource: 'measured', strengthDaysPerWeek: 2 })
    expect(componentEarned(result, 'fitness', 'functional')).toBeNull()
    expect(pillar(result, 'fitness').available).toBe(8)
    expect(pillar(result, 'fitness').fraction).toBe(1)
  })

  it('users without VO2 max are scored on strength days only', () => {
    const result = fitness({ strengthDaysPerWeek: 1 })
    expect(pillar(result, 'fitness').available).toBe(3)
    expect(pillar(result, 'fitness').fraction).toBe(0.5)
  })
})

describe('6.5 Health numbers', () => {
  it('a value measured exactly 365 days ago still counts; 366 days does not', () => {
    const at365 = score({ healthNumbers: { bloodPressure: { measuredDaysAgo: 365, inTargetRange: 'yes' } } })
    const at366 = score({ healthNumbers: { bloodPressure: { measuredDaysAgo: 366, inTargetRange: 'yes' } } })
    expect(componentEarned(at365, 'healthNumbers', 'bloodPressure')).toBe(4)
    expect(componentEarned(at366, 'healthNumbers', 'bloodPressure')).toBeNull()
  })

  it.each([
    ['yes', 3],
    ['no', null],
    ['notSure', null],
  ] as const)('cholesterol with answer %s gives %s of 3', (inTargetRange, expected) => {
    const result = score({ healthNumbers: { cholesterol: { measuredDaysAgo: 30, inTargetRange } } })
    expect(componentEarned(result, 'healthNumbers', 'cholesterol')).toBe(expected)
  })

  it('no answer is never treated as good', () => {
    const unanswered = { measuredDaysAgo: 30 }
    // @ts-expect-error a reading without an answer isn't valid input; saved data could still hold one
    const result = score({ healthNumbers: { cholesterol: unanswered } })
    expect(componentEarned(result, 'healthNumbers', 'cholesterol')).toBeNull()
  })

  it('one "Yes" gives the area its full points, also with two "No"', () => {
    const result = score({
      healthNumbers: {
        bloodPressure: { measuredDaysAgo: 30, inTargetRange: 'no' },
        bloodSugar: { measuredDaysAgo: 30, inTargetRange: 'no' },
        cholesterol: { measuredDaysAgo: 30, inTargetRange: 'yes' },
      },
    })
    expect(pillar(result, 'healthNumbers').earned / pillar(result, 'healthNumbers').available).toBe(1)
  })

  it('all three numbers in range give 10 of 10', () => {
    const fresh = { measuredDaysAgo: 30, inTargetRange: 'yes' } as const
    const result = score({ healthNumbers: { bloodPressure: fresh, bloodSugar: fresh, cholesterol: fresh } })
    expect(pillar(result, 'healthNumbers').earned).toBe(10)
    expect(pillar(result, 'healthNumbers').available).toBe(10)
  })

  it('19: blood sugar left out (HN8): unmeasured, not 0; still scored on blood pressure and cholesterol', () => {
    const fresh = { measuredDaysAgo: 30, inTargetRange: 'yes' } as const
    const result = score({ healthNumbers: { bloodPressure: fresh, bloodSugar: fresh, cholesterol: fresh, bloodSugarLeftOut: true } })
    expect(componentEarned(result, 'healthNumbers', 'bloodSugar')).toBeNull()
    expect(pillar(result, 'healthNumbers').available).toBe(7)
  })
})

describe('6.6 Sleep', () => {
  const sleep = (extra: Partial<NonNullable<ScoringInput['sleep']>>) =>
    score({ sleep: { nights: 7, avgHours: 7.5, ...extra } })

  it.each([
    [0, 0],
    [4.99, 0],
    [5, 1],
    [5.99, 1],
    [6, 2.5],
    [6.99, 2.5],
    [7, 4],
    [8, 4],
    [8.01, 3],
    [9, 3],
    [9.01, 2],
    [12, 2],
    [30, 2],
  ])('%d h average sleep gives %d duration points', (avgHours, expected) => {
    // Spec table "7-8 h: 4 · 8-9 h: 3" overlaps at 8 h; the config gives 8 h to the 7-8 band (4 points).
    expect(componentEarned(sleep({ avgHours }), 'sleep', 'duration')).toBe(expected)
  })

  it('needs at least 4 nights', () => {
    expect(pillar(sleep({ nights: 3 }), 'sleep').measured).toBe(false)
    expect(pillar(sleep({ nights: 4 }), 'sleep').measured).toBe(true)
  })

  it.each([
    [0, 3],
    [30, 3],
    [45, 2.5],
    [60, 2],
    [75, 1.5],
    [90, 1],
    [90.5, 0],
    [240, 0],
  ])('midpoint SD %d min gives %d regularity points', (midpointSdMinutes, expected) => {
    expect(componentEarned(sleep({ midpointSdMinutes }), 'sleep', 'regularity')).toBe(expected)
  })

  it('regularity from an untrusted phone schedule is unmeasured', () => {
    const result = sleep({ midpointSdMinutes: 20, regularityTrusted: false })
    expect(componentEarned(result, 'sleep', 'regularity')).toBeNull()
    expect(pillar(result, 'sleep').available).toBe(4)
  })

  it('regularity is unmeasured with fewer than 4 nights', () => {
    expect(componentEarned(sleep({ nights: 3, midpointSdMinutes: 20 }), 'sleep', 'regularity')).toBeNull()
  })

  it('feeling rested needs 3 answers and scores (avg - 1) / 4', () => {
    expect(componentEarned(sleep({ restedAnswers: 2, avgRested: 5 }), 'sleep', 'rested')).toBeNull()
    expect(componentEarned(sleep({ restedAnswers: 3, avgRested: 3 }), 'sleep', 'rested')).toBe(0.5)
    expect(componentEarned(sleep({ restedAnswers: 3, avgRested: 1 }), 'sleep', 'rested')).toBe(0)
  })

  it('rested answers alone do not measure Sleep', () => {
    const result = score({ sleep: { nights: 2, avgHours: 7.5, restedAnswers: 5, avgRested: 5 } })
    expect(componentEarned(result, 'sleep', 'rested')).toBe(1)
    expect(pillar(result, 'sleep').measured).toBe(false)
  })
})

describe('6.7 Family and friends', () => {
  const family = (extra: Partial<NonNullable<ScoringInput['familyFriends']>>) =>
    score({ familyFriends: { weeksAnswered: 4, ...extra } })

  it.each([
    [0, 0],
    [0.5, 0],
    [1, 1.5],
    [2, 1.5],
    [2.5, 1.5],
    [3, 3],
    [4, 3],
    [4.5, 3],
    [5, 4],
    [7, 4],
    [9, 4],
  ])('%d social days a week give %d points', (socialDaysAvg, expected) => {
    // Calls count as half a day, so averages can fall between the spec's whole-day bands; they round down.
    expect(componentEarned(family({ socialDaysAvg }), 'familyFriends', 'socialDays')).toBe(expected)
  })

  it('social days need 2 weeks answered', () => {
    expect(componentEarned(family({ socialDaysAvg: 5, weeksAnswered: 1 }), 'familyFriends', 'socialDays')).toBeNull()
    expect(componentEarned(family({ socialDaysAvg: 5, weeksAnswered: 2 }), 'familyFriends', 'socialDays')).toBe(4)
  })

  it.each([
    ['0', 0],
    ['1-2', 1],
    ['3-5', 1.5],
    ['6+', 2],
  ] as Array<[ClosePeopleAnswer, number]>)('close people %s gives %d points', (closePeople, expected) => {
    const result = family({ closePeople, weeksAnswered: 0 })
    expect(componentEarned(result, 'familyFriends', 'closePeople')).toBe(expected)
    // Close people alone measures the pillar, even with an answer of 0.
    expect(pillar(result, 'familyFriends').measured).toBe(true)
  })

  it('group belonging gives 2 for yes and 0 for no', () => {
    expect(componentEarned(family({ inGroup: true }), 'familyFriends', 'groups')).toBe(2)
    expect(componentEarned(family({ inGroup: false }), 'familyFriends', 'groups')).toBe(0)
    expect(componentEarned(family({ inGroup: null }), 'familyFriends', 'groups')).toBeNull()
  })

  it('group belonging alone does not measure the pillar', () => {
    const result = family({ inGroup: true, weeksAnswered: 0 })
    expect(pillar(result, 'familyFriends').measured).toBe(false)
  })

  it('all three at full give 8 of 8', () => {
    const result = family({ socialDaysAvg: 6, closePeople: '6+', inGroup: true })
    expect(pillar(result, 'familyFriends').earned).toBe(8)
    expect(pillar(result, 'familyFriends').fraction).toBe(1)
  })
})

describe('6.8 Alcohol', () => {
  const drinks = (sex: Sex, totalDrinks7d: number, maxDrinksOneDay: number, country = 'AZ') =>
    pillar(
      score({ sex, country, alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d, maxDrinksOneDay } }),
      'alcohol',
    ).earned

  it.each([
    [0, 0, 6],
    [7, 1, 4],
    [8, 2, 2],
    [14, 2, 2],
    [15, 3, 0],
    [10, 5, 2],
    [10, 6, 0],
  ])('man with %i drinks (max %i in a day) gets %d', (total, max, expected) => {
    expect(drinks('male', total, max)).toBe(expected)
  })

  it.each([
    [0, 0, 6],
    [7, 1, 4],
    [7, 3, 4],
    [8, 2, 0],
    [4, 4, 0],
  ])('woman with %i drinks (max %i in a day) gets %d', (total, max, expected) => {
    expect(drinks('female', total, max)).toBe(expected)
  })

  it.each([
    [7, 3, 4],
    [8, 2, 0],
    [4, 4, 0],
  ])('prefer not to say uses the women\'s thresholds: %i drinks (max %i) gets %d', (total, max, expected) => {
    expect(drinks('unspecified', total, max)).toBe(expected)
  })

  it('the heavy-day rule applies even within the weekly limit', () => {
    expect(drinks('male', 6, 6)).toBe(0)
    expect(drinks('female', 4, 4)).toBe(0)
  })

  it('needs 4 days answered unless the user is a non-drinker', () => {
    const three = score({ alcohol: { nonDrinker: false, daysAnswered: 3, totalDrinks7d: 0, maxDrinksOneDay: 0 } })
    const four = score({ alcohol: { nonDrinker: false, daysAnswered: 4, totalDrinks7d: 0, maxDrinksOneDay: 0 } })
    const nonDrinker = score({ alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } })
    expect(pillar(three, 'alcohol').measured).toBe(false)
    expect(pillar(four, 'alcohol').earned).toBe(6)
    expect(pillar(nonDrinker, 'alcohol').earned).toBe(6)
  })

  it('Japan and unknown countries use the default thresholds', () => {
    expect(drinks('female', 8, 2, 'JP')).toBe(0)
    expect(drinks('male', 8, 2, 'XX')).toBe(2)
  })

  it('uses the country config thresholds', () => {
    const strict: ScoringConfig = {
      ...scoringConfigV1,
      countries: {
        ...scoringConfigV1.countries,
        JP: { standardDrinkGrams: 10, weeklyLimitDrinks: { male: 10, female: 5 }, heavyDayDrinks: { male: 5, female: 3 } },
      },
    }
    const result = score(
      { sex: 'male', country: 'JP', alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 11, maxDrinksOneDay: 2 } },
      strict,
    )
    expect(pillar(result, 'alcohol').earned).toBe(0)
  })

  it('leaves Alcohol unmeasured when neither the country nor a default is configured', () => {
    const noDefault: ScoringConfig = { ...scoringConfigV1, countries: {} }
    const result = score(
      { alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 2, maxDrinksOneDay: 1 } },
      noDefault,
    )
    expect(pillar(result, 'alcohol').measured).toBe(false)
  })
})

describe('6.9 Body', () => {
  const bmi = (ageYears: number | null, value: number) => componentEarned(score({ ageYears, body: { bmi: value } }), 'body', 'bmi')

  it.each([
    [10, 1],
    [18.49, 1],
    [18.5, 3],
    [21.99, 3],
    [22, 3],
    [24.99, 3],
    [25, 1.5],
    [29.99, 1.5],
    [30, 0.5],
    [34.99, 0.5],
    [35, 0],
    [50, 0],
  ])('under 65 (age 64): BMI %d gives %d', (value, expected) => {
    expect(bmi(64, value)).toBe(expected)
  })

  it.each([
    [10, 0.5],
    [18.49, 0.5],
    [18.5, 2],
    [21.99, 2],
    [22, 3],
    [24.99, 3],
    [25, 3],
    [29.99, 3],
    [30, 1.5],
    [34.99, 1.5],
    [35, 0.5],
    [50, 0.5],
  ])('65 and over (age 65): BMI %d gives %d', (value, expected) => {
    expect(bmi(65, value)).toBe(expected)
  })

  it.each([
    [27, 1.5],
    [31, 0.5],
    [20, 3],
  ])('unknown age: BMI %d uses the under-65 bands (%d)', (value, expected) => {
    expect(bmi(null, value)).toBe(expected)
  })

  it('a BMI below every band scores 0', () => {
    expect(bmi(40, -1)).toBe(0)
  })

  it.each([
    [0.4, 3],
    [0.5, 3],
    [0.55, 1.5],
    [0.6, 0],
    [0.7, 0],
  ])('waist-to-height %d gives %d', (waistToHeight, expected) => {
    expect(componentEarned(score({ body: { waistToHeight } }), 'body', 'waistToHeight')).toBe(expected)
  })

  it('either BMI or waist-to-height measures Body', () => {
    expect(pillar(score({ body: { bmi: 23 } }), 'body').available).toBe(3)
    expect(pillar(score({ body: { waistToHeight: 0.45 } }), 'body').available).toBe(3)
    expect(pillar(score({ body: { bmi: 23, waistToHeight: 0.45 } }), 'body').available).toBe(6)
  })
})

describe('6.10 Mood', () => {
  it('mood trend needs 8 taps and scores (avg - 1) / 4 × 3', () => {
    expect(componentEarned(score({ mood: { taps30d: 7, avgMood: 5 } }), 'mood', 'trend')).toBeNull()
    expect(componentEarned(score({ mood: { taps30d: 8, avgMood: 3 } }), 'mood', 'trend')).toBe(1.5)
    expect(componentEarned(score({ mood: { taps30d: 8, avgMood: 5 } }), 'mood', 'trend')).toBe(3)
  })

  it.each([
    [0, 0],
    [0.5, 0],
    [1, 0.5],
    [2, 0.5],
    [3, 1],
    [7, 1],
  ])('practice %d days a week gives %d', (practiceDaysPerWeek, expected) => {
    expect(componentEarned(score({ mood: { taps30d: 0, practiceDaysPerWeek } }), 'mood', 'practice')).toBe(expected)
  })

  it('practice alone does not measure Mood; WHO-5 alone does', () => {
    expect(pillar(score({ mood: { taps30d: 0, practiceDaysPerWeek: 5 } }), 'mood').measured).toBe(false)
    expect(pillar(score({ mood: { taps30d: 0, who5Raw: 25 } }), 'mood').measured).toBe(true)
  })
})

describe('6.11 Purpose', () => {
  it.each([
    [1, 0],
    [2, 1],
    [2.5, 1.5],
    [3, 2],
    [4, 3],
  ])('average answer %d gives %d of 3', (avgAnswer, expected) => {
    expect(componentEarned(score({ purpose: { avgAnswer } }), 'purpose', 'purpose')).toBe(expected)
  })

  it('no answer leaves Purpose unmeasured', () => {
    expect(pillar(score({ purpose: { avgAnswer: null } }), 'purpose').measured).toBe(false)
  })
})

describe('7 Levels', () => {
  it.each([
    [null, 'notMeasured'],
    [0, 'gettingStarted'],
    [0.4499, 'gettingStarted'],
    [0.45, 'good'],
    [0.7999, 'good'],
    [0.8, 'great'],
    [1, 'great'],
  ] as const)('fraction %s is %s', (fraction, level) => {
    expect(levelFor(fraction)).toBe(level)
  })

  it('a pillar at exactly 0.45 is Good and at exactly 0.80 is Great (Sleep, through calculateScore)', () => {
    const rested = { restedAnswers: 3, avgRested: 1 } // measured, 0 of 1 point, so 8 points are available
    // 1 duration point (5.5 h) + 2.6 regularity (42 min) + 0 rested = 3.6 of 8 = 0.45
    const good = score({ sleep: { nights: 7, avgHours: 5.5, midpointSdMinutes: 42, ...rested } })
    // 4 duration points (7.5 h) + 2.4 regularity (48 min) + 0 rested = 6.4 of 8 = 0.80
    const great = score({ sleep: { nights: 7, avgHours: 7.5, midpointSdMinutes: 48, ...rested } })
    expect(pillar(good, 'sleep').fraction).toBe(0.45)
    expect(pillar(good, 'sleep').level).toBe('good')
    expect(pillar(great, 'sleep').fraction).toBe(0.8)
    expect(pillar(great, 'sleep').level).toBe('great')
  })

  it('uses the thresholds from the config', () => {
    const config: ScoringConfig = { ...scoringConfigV1, levels: { good: 0.5, great: 0.9 } }
    expect(levelFor(0.45, config)).toBe('gettingStarted')
    expect(levelFor(0.85, config)).toBe('good')
    expect(levelFor(0.9, config)).toBe('great')
  })
})
