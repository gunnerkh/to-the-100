import { describe, expect, it } from 'vitest'
import { calculateScore, combinePillars, pickFocus } from './calculateScore'
import { scoringConfigV1 } from './consts/scoringConfig'
import type { PillarId, PillarResult, ScoreResult, ScoringInput } from './types'

const baseInput: ScoringInput = { ageYears: 52, sex: 'female', country: 'AZ', wheelchair: false }

const pillar = (result: ScoreResult, id: PillarId): PillarResult => {
  const found = result.pillars.find((entry) => entry.id === id)
  if (!found) throw new Error(`Missing pillar ${id}`)
  return found
}

const componentEarned = (result: ScoreResult, id: PillarId, componentId: string): number | null => {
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

  it('5: blood pressure 3 months ago, answer not sure gives 1 of 4', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { bloodPressure: { measuredDaysAgo: 90, inTargetRange: 'notSure' } },
    })
    const healthNumbers = pillar(result, 'healthNumbers')
    expect(healthNumbers.measured).toBe(true)
    expect(healthNumbers.earned).toBe(1)
    expect(healthNumbers.available).toBe(4)
  })

  it('6: only 5 pillars measured shows no score', () => {
    const { purpose: _purpose, ...fiveMeasured } = fullSix
    const result = calculateScore(fiveMeasured)
    expect(result.measuredCount).toBe(5)
    expect(result.score).toBeNull()
  })

  it('7: measured weights add to 73 with 49.6 earned gives 68', () => {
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

  it('does not score blood sugar for people with diabetes', () => {
    const result = calculateScore({
      ...baseInput,
      healthNumbers: { bloodSugar: { measuredDaysAgo: 10, inTargetRange: 'yes' }, hasDiabetes: true },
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

  it('uses the config version', () => {
    expect(calculateScore(baseInput).configVersion).toBe(scoringConfigV1.version)
  })
})
