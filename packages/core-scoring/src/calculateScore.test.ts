import { describe, expect, it } from 'vitest'
import { calculateScore, combinePillars, pickFocus, pillarOrder } from './calculateScore'
import { currentScoringConfig, scoringConfigV1 } from './consts/scoringConfig'
import { exactHalfUpScore } from './testing'
import type { ComponentId, PillarId, PillarResult, ScoreResult, ScoringInput } from './types'

const baseInput: ScoringInput = { ageYears: 52, sex: 'female', country: 'AZ', wheelchair: false }

const pillar = (result: ScoreResult, id: PillarId): PillarResult => {
  const found = result.pillars.find((entry) => entry.id === id)
  if (!found) throw new Error(`Missing pillar ${id}`)
  return found
}

const componentEarned = <P extends PillarId>(result: ScoreResult, id: P, componentId: ComponentId<P>): number | null => {
  const found = pillar(result, id).components.find((entry) => entry.id === componentId)
  if (!found) throw new Error(`Missing component ${componentId}`)
  return found.earned
}

/** Six measured pillars at full points, used as a baseline in several tests. */
const fullSix: ScoringInput = {
  ...baseInput,
  tobacco: { status: 'never', smokingAtHome: false },
  alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 },
  food: { loggedDays: 7, avgGoodGroups: 4, avgLimitGroups: 0 },
  activity: { stepDays: 7, avgDailySteps: 12000, activeMinutesWeek: 200 },
  sleep: { nights: 7, avgHours: 7.5, midpointSdMinutes: 20 },
  purpose: { avgAnswer: 4 },
}

describe('scoring spec section 12 test cases', () => {
  it('1: age 52, 7,000 steps gives 4 step points', () => {
    const result = calculateScore({ ...baseInput, activity: { stepDays: 7, avgDailySteps: 7000 } })
    expect(componentEarned(result, 'activity', 'steps')).toBe(4)
  })

  it('2: age 63, 7,000 steps gives 6 step points', () => {
    const result = calculateScore({ ...baseInput, ageYears: 63, activity: { stepDays: 7, avgDailySteps: 7000 } })
    expect(componentEarned(result, 'activity', 'steps')).toBe(6)
  })

  it('3: never smoked, someone smokes at home gives 11', () => {
    const result = calculateScore({ ...baseInput, tobacco: { status: 'never', smokingAtHome: true } })
    expect(pillar(result, 'smokeFree').earned).toBe(11)
  })

  it('4: woman with 8 drinks in 7 days and no heavy day gives 0', () => {
    const result = calculateScore({
      ...baseInput,
      alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 8, maxDrinksOneDay: 2 },
    })
    expect(pillar(result, 'alcohol').earned).toBe(0)
    expect(pillar(result, 'alcohol').measured).toBe(true)
  })

  it('5: blood pressure 3 months ago, answer not sure is unmeasured, not 0', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { bloodPressure: { measuredDaysAgo: 90, inTargetRange: 'notSure' } },
    })
    const healthNumbers = pillar(result, 'healthNumbers')
    expect(healthNumbers.measured).toBe(false)
    expect(healthNumbers.fraction).toBeNull()
    expect(healthNumbers.available).toBe(0)
  })

  it('6: only 5 pillars measured shows no score', () => {
    const { purpose: _purpose, ...fiveMeasured } = fullSix
    const result = calculateScore(fiveMeasured)
    expect(result.measuredCount).toBe(5)
    expect(result.score).toBeNull()
  })

  it('7: measured weights add to 73 with 49.6 earned gives 68 (8 pillars through calculateScore)', () => {
    // Food (15), Body (6) and Mood (6) are left unmeasured, so the measured weights add to 73.
    const result = calculateScore({
      ...baseInput,
      activity: { stepDays: 7, avgDailySteps: 12000 }, // 1.00 × 15 = 15
      tobacco: { status: 'never', smokingAtHome: false }, // 1.00 × 13 = 13
      fitness: { strengthDaysPerWeek: 0.2, weeksAnswered: 4 }, // 0.10 × 10 = 1
      healthNumbers: {
        bloodPressure: { measuredDaysAgo: 30, inTargetRange: 'yes' },
        bloodSugar: { measuredDaysAgo: 30, inTargetRange: 'notSure' },
        cholesterol: { measuredDaysAgo: 30, inTargetRange: 'notSure' },
      }, // only the "Yes" counts: 1.00 × 10 = 10
      sleep: { nights: 7, avgHours: 9 }, // 0.75 × 8 = 6
      familyFriends: { weeksAnswered: 0, closePeople: '1-2' }, // 0.50 × 8 = 4
      alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 8, maxDrinksOneDay: 2 }, // 0 × 6 = 0
      purpose: { avgAnswer: 1.6 }, // 0.20 × 3 = 0.6
    })
    const measured = result.pillars.filter((entry) => entry.measured)
    const weightSum = measured.reduce((sum, entry) => sum + entry.weight, 0)
    const earned = measured.reduce((sum, entry) => sum + (entry.fraction ?? 0) * entry.weight, 0)

    expect(result.measuredCount).toBe(8)
    expect(weightSum).toBe(73)
    expect(earned).toBeCloseTo(49.6, 10)
    expect(result.score).toBe(68)
  })

  it('7b: combinePillars gives the same 68 for any pillars with weights adding to 73 and 49.6 earned', () => {
    // Kept as a direct check of the combining formula with a fraction (49.6 / 73) no real input produces.
    const weights: Array<[PillarId, number]> = [
      ['activity', 15],
      ['food', 15],
      ['smokeFree', 13],
      ['fitness', 10],
      ['sleep', 8],
      ['alcohol', 6],
      ['mood', 6],
    ]
    const fraction = 49.6 / 73
    const pillars: PillarResult[] = weights.map(([id, weight]) => ({
      id,
      weight,
      measured: true,
      earned: fraction * weight,
      available: weight,
      fraction,
      level: 'good',
      components: [],
      progress: null,
    }))
    expect(combinePillars(pillars).score).toBe(68)
  })

  it('8: 9.5 h sleep with 40 min midpoint SD gives duration 2 and regularity 2.67', () => {
    const result = calculateScore({ ...baseInput, sleep: { nights: 7, avgHours: 9.5, midpointSdMinutes: 40 } })
    expect(componentEarned(result, 'sleep', 'duration')).toBe(2)
    expect(componentEarned(result, 'sleep', 'regularity')).toBe(2.67)
  })

  it('9: food with 3 logged days, 3 good and 1 limit group', () => {
    const result = calculateScore({ ...baseInput, food: { loggedDays: 3, avgGoodGroups: 3, avgLimitGroups: 1 } })
    expect(componentEarned(result, 'food', 'goodGroups')).toBe(6.67)
    expect(componentEarned(result, 'food', 'limitFoods')).toBe(2.5)
  })

  it('10: quit 10 days ago, smoked on 1 of the last 7 days gives 6', () => {
    const result = calculateScore({
      ...baseInput,
      tobacco: { status: 'formerSmoker', yearsSinceQuit: 10 / 365, smokingAtHome: false, smokingDaysLast7: 1 },
    })
    expect(pillar(result, 'smokeFree').earned).toBe(6)
    expect(pillar(result, 'smokeFree').level).not.toBe('quitPlan')
  })

  it('11: no current weight or waist leaves Body unmeasured', () => {
    const result = calculateScore({ ...baseInput, body: { bmi: null, waistToHeight: null } })
    expect(pillar(result, 'body').measured).toBe(false)
    expect(pillar(result, 'body').level).toBe('notMeasured')
  })

  it('12: WHO-5 raw 13 gives 1.04 wellbeing points', () => {
    const result = calculateScore({ ...baseInput, mood: { taps30d: 0, who5Raw: 13 } })
    expect(componentEarned(result, 'mood', 'who5')).toBe(1.04)
  })
})

describe('missing data and overall score', () => {
  it('scores 100 when six measured pillars are at full points', () => {
    const result = calculateScore(fullSix)
    expect(result.measuredCount).toBe(6)
    expect(result.score).toBe(100)
  })

  it('rounds an exact half up (99.5 gives 100)', () => {
    // Six pillars weighing 60: five at full points (57) + Purpose 0.9 × 3 = 2.7, so 100 × 59.7 / 60 = 99.5.
    const result = calculateScore({ ...fullSix, purpose: { avgAnswer: 3.7 } })
    expect(pillar(result, 'purpose').fraction).toBe(0.9)
    expect(exactHalfUpScore(result)).toBe(100)
    expect(result.score).toBe(100)
  })

  it('rounds just below a half down (99.33 gives 99)', () => {
    // Purpose 0.8 × 3 = 2.4, so 100 × 59.4 / 60 = 99.
    const atWhole = calculateScore({ ...fullSix, purpose: { avgAnswer: 3.4 } })
    expect(atWhole.score).toBe(99)
    // Purpose 0.87 × 3 = 2.61, so 100 × 59.61 / 60 = 99.35.
    const belowHalf = calculateScore({ ...fullSix, purpose: { avgAnswer: 3.61 } })
    expect(pillar(belowHalf, 'purpose').fraction).toBe(0.87)
    expect(belowHalf.score).toBe(99)
  })

  it('combinePillars rounds an exact half up (12.5 gives 13)', () => {
    // 0.125 is exact in binary, so 100 × (6 × 0.125 × 10) / 60 = 12.5 with no floating-point error.
    const pillars: PillarResult[] = pillarOrder.slice(0, 6).map((id) => ({
      id,
      weight: 10,
      measured: true,
      earned: 1.25,
      available: 10,
      fraction: 0.125,
      level: 'gettingStarted',
      components: [],
      progress: null,
    }))
    expect(combinePillars(pillars).score).toBe(13)
  })

  it('an unmeasured pillar does not change the score', () => {
    const withEmptyBody = calculateScore({ ...fullSix, body: { bmi: null, waistToHeight: null } })
    expect(withEmptyBody.score).toBe(calculateScore(fullSix).score)
  })

  it('unmeasured components inside a pillar do not lower it', () => {
    const result = calculateScore({ ...baseInput, activity: { stepDays: 7, avgDailySteps: 12000 } })
    const activity = pillar(result, 'activity')
    expect(activity.available).toBe(8)
    expect(activity.fraction).toBe(1)
  })

  it('steps need at least 4 days of data', () => {
    const result = calculateScore({ ...baseInput, activity: { stepDays: 3, avgDailySteps: 9000 } })
    expect(pillar(result, 'activity').measured).toBe(false)
  })

  it('score always stays between 0 and 100', () => {
    const worst = calculateScore({
      ...baseInput,
      tobacco: { status: 'current', smokingAtHome: true },
      alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 30, maxDrinksOneDay: 8 },
      food: { loggedDays: 7, avgGoodGroups: 0, avgLimitGroups: 4 },
      activity: { stepDays: 7, avgDailySteps: 1000, activeMinutesWeek: 0 },
      sleep: { nights: 7, avgHours: 4, midpointSdMinutes: 180 },
      purpose: { avgAnswer: 1 },
    })
    expect(worst.score).toBe(0)
    expect(pillar(worst, 'smokeFree').level).toBe('quitPlan')
  })
})

describe('levels', () => {
  it('maps fractions to Getting started, Good and Great', () => {
    const result = calculateScore({
      ...baseInput,
      food: { loggedDays: 7, avgGoodGroups: 2, avgLimitGroups: 1 },
      sleep: { nights: 7, avgHours: 6.5, midpointSdMinutes: 30 },
      tobacco: { status: 'never', smokingAtHome: false },
    })
    expect(pillar(result, 'food').level).toBe('gettingStarted')
    expect(pillar(result, 'sleep').level).toBe('good')
    expect(pillar(result, 'smokeFree').level).toBe('great')
  })
})

describe('health numbers', () => {
  it('ignores values older than 12 months', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { cholesterol: { measuredDaysAgo: 400, inTargetRange: 'yes' } },
    })
    expect(pillar(result, 'healthNumbers').measured).toBe(false)
  })

  it('gives full points when the user says it is in their target range', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { bloodPressure: { measuredDaysAgo: 10, inTargetRange: 'yes' } },
    })
    expect(pillar(result, 'healthNumbers').fraction).toBe(1)
  })

  it('19: blood sugar left out (HN8) and the only number entered: Health numbers unmeasured', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { bloodSugar: { measuredDaysAgo: 10, inTargetRange: 'yes' }, bloodSugarLeftOut: true },
    })
    expect(pillar(result, 'healthNumbers').measured).toBe(false)
  })
})

describe('focus', () => {
  it('picks the measured pillar with the most points to gain', () => {
    const result = calculateScore({
      ...fullSix,
      food: { loggedDays: 7, avgGoodGroups: 1, avgLimitGroups: 2 },
    })
    expect(pickFocus(result)).toBe('food')
    expect(pickFocus(result, ['food'])).not.toBe('food')
  })

  it('the same points to gain: the higher weight, whatever decimal rounding does (RF-308)', () => {
    const areas = calculateScore(fullSix).pillars
    const hundredths = Array.from({ length: 100 }, (_, value) => value)
    const ties = areas.flatMap((high) =>
      areas
        .filter((low) => low.weight < high.weight)
        .flatMap((low) =>
          hundredths.flatMap((highValue) =>
            hundredths
              .filter((lowValue) => high.weight * (100 - highValue) === low.weight * (100 - lowValue))
              .map((lowValue) => ({ high: { ...high, measured: true, fraction: highValue / 100 }, low: { ...low, measured: true, fraction: lowValue / 100 } })),
          ),
        ),
    )
    expect(ties.length).toBeGreaterThan(200)
    const wrong = ties.filter(({ high, low }) => pickFocus({ ...calculateScore(fullSix), pillars: [low, high] }) !== high.id)
    expect(wrong).toHaveLength(0)
  })

  it('records the current config version by default', () => {
    expect(calculateScore(baseInput).configVersion).toBe(currentScoringConfig.version)
  })
})

describe('input clamping (bug 1)', () => {
  it('purpose answer below the 1-4 scale scores 0, not negative', () => {
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 0 } })
    expect(componentEarned(result, 'purpose', 'purpose')).toBe(0)
    expect(pillar(result, 'purpose').fraction).toBe(0)
  })

  it('purpose answer above the scale scores full points only', () => {
    const result = calculateScore({ ...baseInput, purpose: { avgAnswer: 9 } })
    expect(componentEarned(result, 'purpose', 'purpose')).toBe(3)
  })

  it('mood average below the 1-5 scale scores 0, not negative', () => {
    const result = calculateScore({ ...baseInput, mood: { taps30d: 10, avgMood: 0 } })
    expect(componentEarned(result, 'mood', 'trend')).toBe(0)
  })

  it('WHO-5 raw above 25 is capped at the 2-point maximum', () => {
    const result = calculateScore({ ...baseInput, mood: { taps30d: 0, who5Raw: 40 } })
    expect(componentEarned(result, 'mood', 'who5')).toBe(2)
  })

  it('WHO-5 raw below 0 scores 0', () => {
    const result = calculateScore({ ...baseInput, mood: { taps30d: 0, who5Raw: -5 } })
    expect(componentEarned(result, 'mood', 'who5')).toBe(0)
  })

  it('rested faces outside 1-5 stay within 0 and 1 point', () => {
    const low = calculateScore({ ...baseInput, sleep: { nights: 7, avgHours: 7.5, restedAnswers: 5, avgRested: 0 } })
    const high = calculateScore({ ...baseInput, sleep: { nights: 7, avgHours: 7.5, restedAnswers: 5, avgRested: 8 } })
    expect(componentEarned(low, 'sleep', 'rested')).toBe(0)
    expect(componentEarned(high, 'sleep', 'rested')).toBe(1)
  })

  it('negative years since quitting count as quit less than 1 year', () => {
    const result = calculateScore({
      ...baseInput,
      tobacco: { status: 'formerSmoker', yearsSinceQuit: -2, smokingAtHome: false },
    })
    expect(pillar(result, 'smokeFree').earned).toBe(6)
  })

  it('negative drink counts are treated as no drinks', () => {
    const result = calculateScore({
      ...baseInput,
      alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: -3, maxDrinksOneDay: 0 },
    })
    expect(pillar(result, 'alcohol').earned).toBe(6)
  })

  it('keeps every component between 0 and its maximum with out-of-range input', () => {
    const result = calculateScore({
      ...baseInput,
      activity: { stepDays: 7, avgDailySteps: -100, activeMinutesWeek: 9999, sittingHoursPerDay: -1, tvHoursPerDay: 30 },
      food: { loggedDays: 7, avgGoodGroups: 12, avgLimitGroups: -2 },
      fitness: { vo2maxPercentile: 140, strengthDaysPerWeek: 12, weeksAnswered: 4 },
      sleep: { nights: 7, avgHours: -3, midpointSdMinutes: -10, restedAnswers: 5, avgRested: 9 },
      familyFriends: { weeksAnswered: 4, socialDaysAvg: 20, closePeople: '6+', inGroup: true },
      body: { bmi: -4, waistToHeight: 2 },
      mood: { taps30d: 30, avgMood: 11, who5Raw: 99, practiceDaysPerWeek: 14 },
      purpose: { avgAnswer: -1 },
    })
    const measured = result.pillars.flatMap((entry) => entry.components).filter((entry) => entry.earned !== null)
    expect(measured.length).toBeGreaterThan(0)
    for (const component of measured) {
      expect(component.earned).toBeGreaterThanOrEqual(0)
      expect(component.earned).toBeLessThanOrEqual(component.max)
    }
  })
})

describe('strength days need 2 weeks answered (bug 2)', () => {
  it('leaves strength unmeasured with only 1 week answered', () => {
    const result = calculateScore({ ...baseInput, fitness: { strengthDaysPerWeek: 2, weeksAnswered: 1 } })
    expect(componentEarned(result, 'fitness', 'strength')).toBeNull()
    expect(pillar(result, 'fitness').measured).toBe(false)
  })

  it('scores strength once 2 weeks are answered', () => {
    const result = calculateScore({ ...baseInput, fitness: { strengthDaysPerWeek: 1, weeksAnswered: 2 } })
    expect(componentEarned(result, 'fitness', 'strength')).toBe(1.5)
    expect(pillar(result, 'fitness').measured).toBe(true)
  })

  it('still scores cardio when strength weeks are missing', () => {
    const result = calculateScore({
      ...baseInput,
      fitness: { vo2maxPercentile: 75, vo2maxSource: 'measured', strengthDaysPerWeek: 3, weeksAnswered: 0 },
    })
    expect(componentEarned(result, 'fitness', 'cardio')).toBe(5)
    expect(componentEarned(result, 'fitness', 'strength')).toBeNull()
  })

  it('caps a non-exercise estimate at 2 cardio points', () => {
    const result = calculateScore({
      ...baseInput,
      fitness: { vo2maxPercentile: 90, vo2maxSource: 'estimate', weeksAnswered: 0 },
    })
    const cardio = pillar(result, 'fitness').components.find((entry) => entry.id === 'cardio')
    expect(cardio).toEqual({ id: 'cardio', max: 2, earned: 2 })
  })
})

describe('config-driven rules', () => {
  it('uses the config age cut-off for the step target', () => {
    const steps = { ...scoringConfigV1.activity.steps, olderFromAge: 50 }
    const config = { ...scoringConfigV1, activity: { ...scoringConfigV1.activity, steps } }
    const result = calculateScore({ ...baseInput, activity: { stepDays: 7, avgDailySteps: 7000 } }, config)
    expect(componentEarned(result, 'activity', 'steps')).toBe(6)
  })

  it('switches BMI bands at age 65', () => {
    const younger = calculateScore({ ...baseInput, ageYears: 64, body: { bmi: 27 } })
    const older = calculateScore({ ...baseInput, ageYears: 65, body: { bmi: 27 } })
    expect(componentEarned(younger, 'body', 'bmi')).toBe(1.5)
    expect(componentEarned(older, 'body', 'bmi')).toBe(3)
  })

  it('gives men with 10 drinks and no heavy day the within-limit points', () => {
    const result = calculateScore({
      ...baseInput,
      sex: 'male',
      alcohol: { nonDrinker: false, daysAnswered: 7, totalDrinks7d: 10, maxDrinksOneDay: 3 },
    })
    expect(pillar(result, 'alcohol').earned).toBe(2)
  })

  it('scores sitting and TV bands', () => {
    const result = calculateScore({
      ...baseInput,
      activity: { stepDays: 7, avgDailySteps: 10000, sittingHoursPerDay: 7, tvHoursPerDay: 5 },
    })
    expect(componentEarned(result, 'activity', 'sitting')).toBe(0.5)
    expect(componentEarned(result, 'activity', 'tv')).toBe(0)
  })

  it('scores social days, close people, groups and practice from the config tables', () => {
    const result = calculateScore({
      ...baseInput,
      familyFriends: { weeksAnswered: 4, socialDaysAvg: 3.5, closePeople: '3-5', inGroup: false },
      mood: { taps30d: 0, practiceDaysPerWeek: 2 },
    })
    expect(componentEarned(result, 'familyFriends', 'socialDays')).toBe(3)
    expect(componentEarned(result, 'familyFriends', 'closePeople')).toBe(1.5)
    expect(componentEarned(result, 'familyFriends', 'groups')).toBe(0)
    expect(componentEarned(result, 'mood', 'practice')).toBe(0.5)
  })

  it('scores sleep regularity 0 above 90 minutes', () => {
    const result = calculateScore({ ...baseInput, sleep: { nights: 7, avgHours: 7.5, midpointSdMinutes: 91 } })
    expect(componentEarned(result, 'sleep', 'regularity')).toBe(0)
  })

  it('rejects a misspelled component ID at compile time', () => {
    const result = calculateScore(baseInput)
    // @ts-expect-error 'stepz' is not an Activity component
    expect(() => componentEarned(result, 'activity', 'stepz')).toThrow()
  })
})
