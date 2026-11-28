import { describe, expect, it } from 'vitest'
import { pillarOrder as pillarIds } from '../calculateScore'
import { scoringConfigV1 } from './scoringConfig'

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0)

const topOf = (values: number[]): number => Math.max(...values)

const isStrictly = (values: number[], direction: 'ascending' | 'descending'): boolean =>
  values.every((value, index) => {
    const previous = values[index - 1]
    if (previous === undefined) return true
    return direction === 'ascending' ? value > previous : value < previous
  })

describe('scoringConfigV1 integrity', () => {
  it('pillar weights add up to 100', () => {
    expect(sum(Object.values(scoringConfigV1.weights))).toBe(100)
  })

  it('has component maxima for every weighted pillar', () => {
    expect(Object.keys(scoringConfigV1.components).sort()).toEqual([...pillarIds].sort())
  })

  it.each(pillarIds)('%s component maxima add up to its weight (cardio uses the measured maximum)', (id) => {
    const maxima: Record<string, number> = scoringConfigV1.components[id]
    expect(sum(Object.values(maxima))).toBe(scoringConfigV1.weights[id])
  })

  it('a cardio estimate is never worth more than a measured value', () => {
    expect(scoringConfigV1.fitness.cardioEstimateMax).toBeLessThanOrEqual(scoringConfigV1.components.fitness.cardio)
  })

  it('point tables top out at their component maximum', () => {
    const { components: max, activity, sleep, familyFriends, mood, smokeFree, alcohol, body } = scoringConfigV1

    expect(topOf(activity.sitting.bands.map((band) => band.points))).toBe(max.activity.sitting)
    expect(topOf(activity.tv.bands.map((band) => band.points))).toBe(max.activity.tv)
    expect(topOf(sleep.duration.bands.map((band) => band.points))).toBe(max.sleep.duration)
    expect(topOf(sleep.regularity.points.map((point) => point.points))).toBe(max.sleep.regularity)
    expect(topOf(familyFriends.socialDays.map((band) => band.points))).toBe(max.familyFriends.socialDays)
    expect(topOf(Object.values(familyFriends.closePeople))).toBe(max.familyFriends.closePeople)
    expect(familyFriends.groups.member).toBe(max.familyFriends.groups)
    expect(topOf(mood.practiceDays.map((band) => band.points))).toBe(max.mood.practice)
    expect(smokeFree.never).toBe(max.smokeFree.tobaccoStatus)
    expect(topOf(smokeFree.quitYearBands.map((band) => band.points))).toBe(max.smokeFree.tobaccoStatus)
    expect(alcohol.points.none).toBe(max.alcohol.pattern)
    expect(topOf(body.bmiBands.flatMap((band) => [band.younger, band.older]))).toBe(max.body.bmi)
  })

  it('band tables are ordered so the first matching band is the right one', () => {
    const { activity, sleep, familyFriends, mood, smokeFree } = scoringConfigV1

    expect(isStrictly(smokeFree.quitYearBands.map((band) => band.atLeast), 'descending')).toBe(true)
    expect(isStrictly(familyFriends.socialDays.map((band) => band.atLeast), 'descending')).toBe(true)
    expect(isStrictly(mood.practiceDays.map((band) => band.atLeast), 'descending')).toBe(true)
    expect(isStrictly(sleep.duration.bands.map((band) => band.upTo), 'ascending')).toBe(true)
    expect(isStrictly(sleep.regularity.points.map((point) => point.at), 'ascending')).toBe(true)
    expect(isStrictly(activity.sitting.bands.map((band) => band.upTo), 'ascending')).toBe(true)
    expect(isStrictly(activity.tv.bands.map((band) => band.upTo), 'ascending')).toBe(true)
  })
})
