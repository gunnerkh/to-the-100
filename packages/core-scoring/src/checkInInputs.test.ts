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

describe('"No or rarely" (scoring spec 6.8, Dr. Fatima 26 Dec 2026)', () => {
  const alcoholFree = { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 }
  const drinkDays = (...drinks: (number | null)[]) => drinks.map((count) => day({ drinks: count }))
  const alcoholOf = (days: CheckInDay[], nonDrinker = true) =>
    calculateScore({ ageYears: 50, sex: 'female', country: 'AZ', wheelchair: false, alcohol: alcoholFromCheckIns(days, { nonDrinker }) }).pillars.find(
      (pillar) => pillar.id === 'alcohol',
    )

  it('test 23: after drinks on 6 of the last 7 days, scores exactly as "Yes" does: 0, not 6', () => {
    const days = drinkDays(2, 2, 2, 0, 2, 2, 2)

    expect(alcoholFromCheckIns(days, { nonDrinker: true })).toEqual(alcoholFromCheckIns(days, { nonDrinker: false }))
    expect(alcoholOf(days)?.earned).toBe(0)
  })

  it('test 24: a drink in the window and fewer than 4 answered days: not measured, never 0', () => {
    const result = alcoholOf(drinkDays(null, null, 2, 0, 2, null, null))

    expect(result?.measured).toBe(false)
    expect(result?.progress).toEqual({ have: 3, need: 4, unit: 'days' })
  })

  it('test 25: the last drink 6 days ago still counts; exactly 7 days ago gives full points', () => {
    const lastDrinkDaysAgo = (count: number) => [...blanks(3), day({ drinks: 2 }), ...blanks(count)]

    expect(alcoholOf(lastDrinkDaysAgo(6))?.measured).toBe(false)
    expect(alcoholFromCheckIns(lastDrinkDaysAgo(7), { nonDrinker: true })).toEqual(alcoholFree)
    expect(alcoholOf(lastDrinkDaysAgo(7))?.earned).toBe(6)
  })

  it('test 26: a check-in with a drink after the answer counts again, and starts the 7 days again', () => {
    expect(alcoholFromCheckIns([...blanks(6), day({ drinks: 1 })], { nonDrinker: true })).toEqual({
      nonDrinker: false,
      daysAnswered: 1,
      totalDrinks7d: 1,
      maxDrinksOneDay: 1,
    })
    expect(alcoholOf(drinkDays(0, 0, 0, 0, 0, 0, 1))?.earned).toBe(4)
  })

  it('answered days with 0 drinks change nothing, however few', () => {
    expect(alcoholFromCheckIns([...blanks(6), day({ drinks: 0 })], { nonDrinker: true })).toEqual(alcoholFree)
  })

  it('with no drinks saved, always measured as alcohol-free', () => {
    expect(alcoholFromCheckIns(blanks(7), { nonDrinker: true })).toEqual({
      nonDrinker: true,
      daysAnswered: 0,
      totalDrinks7d: 0,
      maxDrinksOneDay: 0,
    })
  })
})
