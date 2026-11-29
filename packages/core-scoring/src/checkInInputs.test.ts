import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import {
  alcoholFromCheckIns,
  foodFromCheckIns,
  moodFromCheckIns,
  restedFromCheckIns,
  smokingDaysFromCheckIns,
  type CheckInDay,
} from './checkInInputs'

const blank: CheckInDay = { mood: null, drinks: null, goodGroups: null, limitGroups: null, rested: null, smokeFree: null }

const day = (answers: Partial<CheckInDay>): CheckInDay => ({ ...blank, ...answers })

const blanks = (count: number): CheckInDay[] => Array.from({ length: count }, () => blank)

describe('unanswered is never "no"', () => {
  it('leaves every check-in pillar unmeasured when nothing was answered', () => {
    const days = blanks(30)

    expect(foodFromCheckIns(days)).toBeUndefined()
    expect(alcoholFromCheckIns(days, { nonDrinker: false })).toBeUndefined()
    expect(moodFromCheckIns(days)).toBeUndefined()
    expect(restedFromCheckIns(days)).toBeUndefined()
    expect(smokingDaysFromCheckIns(days)).toBe(0)
  })

  it('scores a blank week as unmeasured, not as zero drinks or no limit foods', () => {
    const days = blanks(7)
    const result = calculateScore({
      ageYears: 50,
      sex: 'female',
      country: 'AZ',
      wheelchair: false,
      food: foodFromCheckIns(days),
      alcohol: alcoholFromCheckIns(days, { nonDrinker: false }),
    })

    expect(result.pillars.find((pillar) => pillar.id === 'food')?.measured).toBe(false)
    expect(result.pillars.find((pillar) => pillar.id === 'alcohol')?.measured).toBe(false)
  })

  it('does not count a food day when "Any of these today?" was not answered', () => {
    const days = [day({ goodGroups: 3, limitGroups: null }), day({ goodGroups: 2, limitGroups: 0 })]

    expect(foodFromCheckIns(days)).toEqual({ loggedDays: 1, avgGoodGroups: 2, avgLimitGroups: 0 })
  })

  it('does not count a food day when only the limit question was answered', () => {
    expect(foodFromCheckIns([day({ goodGroups: null, limitGroups: 0 })])).toBeUndefined()
  })

  it('counts "None of these" and "No" as real answers', () => {
    expect(foodFromCheckIns([day({ goodGroups: 0, limitGroups: 0 })])).toEqual({
      loggedDays: 1,
      avgGoodGroups: 0,
      avgLimitGroups: 0,
    })
  })

  it('counts "None" drinks as an answered day and a blank day not at all', () => {
    const days = [day({ drinks: 0 }), blank, day({ drinks: 2 })]

    expect(alcoholFromCheckIns(days, { nonDrinker: false })).toEqual({
      nonDrinker: false,
      daysAnswered: 2,
      totalDrinks7d: 2,
      maxDrinksOneDay: 2,
    })
  })

  it('counts only "I slipped" as a smoking day', () => {
    const days = [day({ smokeFree: false }), blank, day({ smokeFree: true }), day({ smokeFree: false })]

    expect(smokingDaysFromCheckIns(days)).toBe(2)
  })
})

describe('windows end with today', () => {
  it('averages food over the last 7 days including today', () => {
    const old = day({ goodGroups: 7, limitGroups: 5 })
    const days = [old, ...blanks(5), day({ goodGroups: 4, limitGroups: 1 }), day({ goodGroups: 2, limitGroups: 1 })]

    expect(foodFromCheckIns(days)).toEqual({ loggedDays: 2, avgGoodGroups: 3, avgLimitGroups: 1 })
  })

  it('totals drinks over the last 7 days', () => {
    const days = [day({ drinks: 9 }), ...Array.from({ length: 7 }, () => day({ drinks: 1 }))]

    expect(alcoholFromCheckIns(days, { nonDrinker: false })).toEqual({
      nonDrinker: false,
      daysAnswered: 7,
      totalDrinks7d: 7,
      maxDrinksOneDay: 1,
    })
  })

  it('averages mood over 30 days', () => {
    const days = [day({ mood: 1 }), ...blanks(27), day({ mood: 4 }), day({ mood: 5 })]

    expect(moodFromCheckIns(days)).toEqual({ taps30d: 3, avgMood: 10 / 3 })
    expect(moodFromCheckIns([day({ mood: 1 }), ...days])).toEqual({ taps30d: 3, avgMood: 10 / 3 })
  })

  it('averages rested answers over 7 days', () => {
    const days = [day({ rested: 1 }), ...blanks(5), day({ rested: 3 }), day({ rested: 5 })]

    expect(restedFromCheckIns(days)).toEqual({ restedAnswers: 2, avgRested: 4 })
  })

  it('counts slips over the last 7 days only', () => {
    const days = [day({ smokeFree: false }), ...Array.from({ length: 7 }, () => day({ smokeFree: true }))]

    expect(smokingDaysFromCheckIns(days)).toBe(0)
  })
})

describe('non-drinkers', () => {
  it('are always measured as alcohol-free', () => {
    expect(alcoholFromCheckIns(blanks(7), { nonDrinker: true })).toEqual({
      nonDrinker: true,
      daysAnswered: 0,
      totalDrinks7d: 0,
      maxDrinksOneDay: 0,
    })
  })
})
