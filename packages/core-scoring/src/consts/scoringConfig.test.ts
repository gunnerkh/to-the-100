import { describe, expect, it } from 'vitest'
import { pillarOrder as pillarIds } from '../calculateScore'
import * as scoringPackage from '../index'
import { scoringConfigV1, type ScoringConfig } from './scoringConfig'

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

const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/

const isRealIsoDay = (value: string): boolean => {
  const match = isoDay.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** Today as "YYYY-MM-DD" on the earliest clock on Earth (UTC+14), so a config locked today never reads as future. */
const latestTodayOnEarth = (): string => new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10)

/** Every scoring config the package exports (`scoringConfigV1`, later `scoringConfigV2`, ...). */
const exportedConfigs = Object.entries(scoringPackage).filter(
  (entry): entry is [string, ScoringConfig] => /^scoringConfigV\d+$/.test(entry[0]),
)

describe('releasedOn', () => {
  it('finds the exported configs', () => {
    expect(exportedConfigs.map(([name]) => name)).toContain('scoringConfigV1')
  })

  it.each(exportedConfigs)('%s has a real ISO day that is not in the future', (_name, config) => {
    expect(isRealIsoDay(config.releasedOn)).toBe(true)
    expect(config.releasedOn <= latestTodayOnEarth()).toBe(true)
  })

  it.each(exportedConfigs)('%s lists its scoring changes in release notes', (_name, config) => {
    expect(config.releaseNotes.length).toBeGreaterThan(0)
    expect(config.releaseNotes.every((note) => note.trim().length > 0)).toBe(true)
  })

  it('rejects days that are not real ISO days', () => {
    expect(['2026-02-30', '2026-13-01', '2026-1-05', '30/11/2026', ''].map(isRealIsoDay)).toEqual([false, false, false, false, false])
    expect(isRealIsoDay('2028-02-29')).toBe(true)
  })
})
