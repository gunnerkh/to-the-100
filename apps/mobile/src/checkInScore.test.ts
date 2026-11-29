import type { HealthCoverageReport } from '@tothe100/platform-health'
import { checkInRecord } from './checkInTestHarness'
import { addDays } from './checkInAnswers'
import { calculateCheckInScore, hasSleepForLastNight, nightlyHours, toCheckInDay } from './checkInScore'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'

const today = '2026-11-30'
const dateKeys = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29))
const context = { now: new Date(2026, 10, 30, 15, 0), country: 'AZ', dateKeys, health: null }
const drinker: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes' }

const pillar = (result: ReturnType<typeof calculateCheckInScore>, id: string) => result.pillars.find((entry) => entry.id === id)

describe('toCheckInDay', () => {
  it('keeps every unanswered question null', () => {
    expect(toCheckInDay(checkInRecord(today))).toEqual({
      mood: null,
      drinks: null,
      goodGroups: null,
      limitGroups: null,
      rested: null,
      smokeFree: null,
    })
    expect(toCheckInDay(undefined).drinks).toBeNull()
  })

  it('reads "Yes" without a chip as unanswered and "No" as zero', () => {
    expect(toCheckInDay(checkInRecord(today, { limitAnswer: true, limitGroups: [] })).limitGroups).toBeNull()
    expect(toCheckInDay(checkInRecord(today, { limitAnswer: false })).limitGroups).toBe(0)
    expect(toCheckInDay(checkInRecord(today, { limitAnswer: true, limitGroups: ['sweetsPastries', 'verySalty'] })).limitGroups).toBe(2)
    expect(toCheckInDay(checkInRecord(today, { goodGroups: [] })).goodGroups).toBe(0)
  })
})

describe('calculateCheckInScore', () => {
  const foodDay = (day: string) => checkInRecord(day, { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false })

  it('measures Food once today brings the logged days to 3', () => {
    const twoDays = [foodDay(addDays(today, -2)), foodDay(addDays(today, -1))]
    expect(pillar(calculateCheckInScore(drinker, twoDays, context), 'food')?.measured).toBe(false)
    expect(pillar(calculateCheckInScore(drinker, [...twoDays, foodDay(today)], context), 'food')?.measured).toBe(true)
  })

  it('never scores food from a day with only question 1 answered', () => {
    const records = [-2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), { goodGroups: ['vegetables'] }))
    expect(pillar(calculateCheckInScore(drinker, records, context), 'food')?.measured).toBe(false)
  })

  it('scores alcohol from answered days only', () => {
    const records = [-3, -2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), { drinks: 0 }))
    expect(pillar(calculateCheckInScore(drinker, records, context), 'alcohol')?.measured).toBe(true)
    expect(pillar(calculateCheckInScore(drinker, records.slice(1), context), 'alcohol')?.measured).toBe(false)
  })

  it('uses confirmed sleep when the phone has none', () => {
    const records = [-3, -2, -1, 0].map((offset) =>
      checkInRecord(addDays(today, offset), {
        sleepStart: new Date(2026, 10, 29 + offset, 23, 0).toISOString(),
        sleepEnd: new Date(2026, 10, 30 + offset, 7, 0).toISOString(),
      }),
    )
    expect(nightlyHours(dateKeys, records, null).slice(-4)).toEqual([8, 8, 8, 8])
    expect(pillar(calculateCheckInScore(drinker, records, context), 'sleep')?.measured).toBe(true)
  })
})

describe('sleep from the phone', () => {
  const report = (sessionCount: number) =>
    ({ nights: [{ date: today, sessionCount, asleepMinutes: 420, inBedMinutes: 480, sourceIds: [] }], days: [] }) as unknown as HealthCoverageReport

  it('asks for sleep only when no night arrived for last night', () => {
    expect(hasSleepForLastNight(null, today)).toBe(false)
    expect(hasSleepForLastNight(report(0), today)).toBe(false)
    expect(hasSleepForLastNight(report(1), today)).toBe(true)
  })

  it('prefers the phone over the check-in for the same night', () => {
    const confirmed = checkInRecord(today, { sleepStart: '2026-11-29T22:00:00.000Z', sleepEnd: '2026-11-30T08:00:00.000Z' })
    expect(nightlyHours([today], [confirmed], report(1))).toEqual([7])
  })
})
