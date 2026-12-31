/** Building progress counts (pillar detail 4.3, build note 20.3) against the minimum-data rules (spec section 5). */
import { describe, expect, it } from 'vitest'
import * as publicApi from './index'
import { calculateScore } from './calculateScore'
import { scoringConfigV1 } from './consts/scoringConfig'
import { isBuilding, pillarProgress } from './progress'
import { baseInput, pillar } from './testing'
import type { PillarId, ProgressUnit, ScoringInput } from './types'

type CountedCase = {
  name: string
  id: PillarId
  unit: ProgressUnit
  need: number
  withCount: (count: number) => ScoringInput
}

const min = scoringConfigV1.minimumData

const countedCases: CountedCase[] = [
  {
    name: 'Activity: days with steps (daily habit from Health)',
    id: 'activity',
    unit: 'days',
    need: min.stepDays,
    withCount: (stepDays) => ({ ...baseInput, activity: { stepDays, avgDailySteps: 7000 } }),
  },
  {
    name: 'Activity: days with pushes (wheelchair)',
    id: 'activity',
    unit: 'days',
    need: min.stepDays,
    withCount: (stepDays) => ({ ...baseInput, wheelchair: true, activity: { stepDays, avgDailyPushes: 2000 } }),
  },
  {
    name: 'Food: logged days (daily habit)',
    id: 'food',
    unit: 'days',
    need: min.foodLoggedDays,
    withCount: (loggedDays) => ({ ...baseInput, food: { loggedDays, avgGoodGroups: 4, avgLimitGroups: 1 } }),
  },
  {
    name: 'Alcohol: answered days (daily habit)',
    id: 'alcohol',
    unit: 'days',
    need: min.alcoholDaysAnswered,
    withCount: (daysAnswered) => ({
      ...baseInput,
      alcohol: { nonDrinker: false, daysAnswered, totalDrinks7d: 3, maxDrinksOneDay: 1 },
    }),
  },
  {
    name: 'Sleep: nights',
    id: 'sleep',
    unit: 'nights',
    need: min.sleepNights,
    withCount: (nights) => ({ ...baseInput, sleep: { nights, avgHours: 7.5 } }),
  },
  {
    name: 'Mood: taps in 30 days (no WHO-5)',
    id: 'mood',
    unit: 'taps',
    need: min.moodTaps,
    withCount: (taps30d) => ({ ...baseInput, mood: { taps30d, avgMood: 4 } }),
  },
  {
    name: 'Fitness: weeks with a strength answer (no VO2 max)',
    id: 'fitness',
    unit: 'weeks',
    need: min.strengthWeeksAnswered,
    withCount: (weeksAnswered) => ({ ...baseInput, fitness: { strengthDaysPerWeek: 2, weeksAnswered } }),
  },
  {
    name: 'Family and friends: weeks answered (no close-people answer)',
    id: 'familyFriends',
    unit: 'weeks',
    need: min.familyWeeksAnswered,
    withCount: (weeksAnswered) => ({ ...baseInput, familyFriends: { weeksAnswered, socialDaysAvg: 3 } }),
  },
]

describe('pillarProgress: counted pillars at 0, need - 1 and need', () => {
  describe.each(countedCases)('$name', ({ id, unit, need, withCount }) => {
    it('0 is Not added: no progress yet', () => {
      const result = calculateScore(withCount(0))
      expect(pillarProgress(id, withCount(0))).toEqual({ have: 0, need, unit })
      expect(pillar(result, id).measured).toBe(false)
      expect(isBuilding(pillar(result, id))).toBe(false)
    })

    it('need - 1 is Building and not yet in the score', () => {
      const result = calculateScore(withCount(need - 1))
      expect(pillar(result, id).progress).toEqual({ have: need - 1, need, unit })
      expect(pillar(result, id).measured).toBe(false)
      expect(isBuilding(pillar(result, id))).toBe(true)
    })

    it('need is measured and no longer Building', () => {
      const result = calculateScore(withCount(need))
      expect(pillar(result, id).progress).toEqual({ have: need, need, unit })
      expect(pillar(result, id).measured).toBe(true)
      expect(isBuilding(pillar(result, id))).toBe(false)
    })
  })

  it('uses the config minimums, not fixed numbers', () => {
    const config = { ...scoringConfigV1, minimumData: { ...min, stepDays: 6 } }
    const input = { ...baseInput, activity: { stepDays: 5, avgDailySteps: 9000 } }
    expect(pillarProgress('activity', input, config)).toEqual({ have: 5, need: 6, unit: 'days' })
    expect(pillar(calculateScore(input, config), 'activity').measured).toBe(false)
  })
})

describe('pillarProgress: not added', () => {
  it.each<[PillarId, ProgressUnit, number]>([
    ['activity', 'days', min.stepDays],
    ['food', 'days', min.foodLoggedDays],
    ['alcohol', 'days', min.alcoholDaysAnswered],
    ['sleep', 'nights', min.sleepNights],
    ['mood', 'taps', min.moodTaps],
    ['fitness', 'weeks', min.strengthWeeksAnswered],
    ['familyFriends', 'weeks', min.familyWeeksAnswered],
  ])('%s with no input is 0 of its need', (id, unit, need) => {
    expect(pillar(calculateScore(baseInput), id).progress).toEqual({ have: 0, need, unit })
  })

  it.each<PillarId>(['smokeFree', 'healthNumbers', 'body', 'purpose'])(
    '%s is made of one answer: no progress count, never Building',
    (id) => {
      const result = calculateScore(baseInput)
      expect(pillar(result, id).progress).toBeNull()
      expect(isBuilding(pillar(result, id))).toBe(false)
    },
  )

  it('a count without its value does not count (days with steps but no average)', () => {
    const input = { ...baseInput, activity: { stepDays: 5, avgDailySteps: null } }
    expect(pillarProgress('activity', input)).toEqual({ have: 0, need: min.stepDays, unit: 'days' })
    expect(pillar(calculateScore(input), 'activity').measured).toBe(false)
  })

  it('a wheelchair user counts pushes, not steps', () => {
    const input = { ...baseInput, wheelchair: true, activity: { stepDays: 3, avgDailySteps: 8000 } }
    expect(pillarProgress('activity', input)?.have).toBe(0)
  })

  it('a negative count is floored at 0', () => {
    const input = { ...baseInput, sleep: { nights: -2, avgHours: 7 } }
    expect(pillarProgress('sleep', input)?.have).toBe(0)
  })
})

describe('pillarProgress: quit mode and other one-answer routes', () => {
  it.each<[string, ScoringInput['tobacco']]>([
    ['current smoker', { status: 'current', smokingAtHome: false }],
    ['quit mode, smoking on 3 of the last 7 days', { status: 'formerSmoker', yearsSinceQuit: 0, smokingAtHome: false, smokingDaysLast7: 3 }],
    ['quit mode, quit date passed', { status: 'formerSmoker', yearsSinceQuit: 0, smokingAtHome: false, smokingDaysLast7: 0 }],
  ])('Smoke-free, %s: no progress count (own layout, section 11)', (_name, tobacco) => {
    const result = calculateScore({ ...baseInput, tobacco })
    expect(pillar(result, 'smokeFree').progress).toBeNull()
    expect(isBuilding(pillar(result, 'smokeFree'))).toBe(false)
  })

  it.each<[PillarId, ScoringInput]>([
    ['alcohol', { ...baseInput, alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } }],
    ['mood', { ...baseInput, mood: { taps30d: 2, avgMood: 4, who5Raw: 15 } }],
    ['fitness', { ...baseInput, fitness: { vo2maxPercentile: 50, strengthDaysPerWeek: 1, weeksAnswered: 1 } }],
    ['familyFriends', { ...baseInput, familyFriends: { weeksAnswered: 1, socialDaysAvg: 3, closePeople: '3-5' } }],
  ])('%s measured by one answer has no progress count', (id, input) => {
    const result = calculateScore(input)
    expect(pillar(result, id).progress).toBeNull()
    expect(pillar(result, id).measured).toBe(true)
  })

  it('Alcohol without country rules has no progress count (no count can measure it)', () => {
    const { default: _default, ...withoutDefault } = scoringConfigV1.countries
    const config = { ...scoringConfigV1, countries: withoutDefault }
    const input = { ...baseInput, country: 'XX', alcohol: { nonDrinker: false, daysAnswered: 5, totalDrinks7d: 2, maxDrinksOneDay: 1 } }
    expect(pillarProgress('alcohol', input, config)).toBeNull()
    expect(pillar(calculateScore(input, config), 'alcohol').measured).toBe(false)
  })
})

describe('public API', () => {
  it('exports pillarProgress and isBuilding from the package entry', () => {
    expect(publicApi.pillarProgress).toBe(pillarProgress)
    expect(publicApi.isBuilding).toBe(isBuilding)
  })
})

describe('Food with only older answers', () => {
  it('is building at 0 of 3, not "not added"', () => {
    const food = pillar(calculateScore({ ...baseInput, food: { loggedDays: 0, avgGoodGroups: null, avgLimitGroups: null, hasEarlierAnswers: true } }), 'food')
    expect(food.progress).toEqual({ have: 0, need: min.foodLoggedDays, unit: 'days', hasEarlierAnswers: true })
    expect(food.measured).toBe(false)
    expect(isBuilding(food)).toBe(true)
  })
})
