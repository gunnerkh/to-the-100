import { checkInDayFor } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import { checkInRecord } from './checkInTestHarness'
import { addDays, quitDateForToday } from './checkInAnswers'
import { calculateCheckInScore, checkInScoringInputFor, hasSleepForLastNight, nightlyHours, toCheckInDay } from './checkInScore'
import { emptyAnswers, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'

const today = '2026-11-30'
const dateKeys = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29))
const context = { now: new Date(2026, 10, 30, 15, 0), country: 'AZ', dateKeys, setupDay: '2026-11-20', health: null }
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

  it("uses the mood and drinks of setup only while it is still the day setup finished, never for a past day", () => {
    const answers: OnboardingAnswers = { ...drinker, checkIn: { mood: 4, drinksToday: 1 } }
    const used = (changes: Partial<typeof context & { readingsSavedBy: Date }>) => {
      const { mood, alcohol } = checkInScoringInputFor(answers, [], { ...context, ...changes })
      return { hasMood: mood !== undefined, daysWithDrinksAnswer: alcohol?.daysAnswered }
    }
    expect(used({ setupDay: today })).toEqual({ hasMood: true, daysWithDrinksAnswer: 1 })
    expect(used({ setupDay: addDays(today, -1) })).toEqual({ hasMood: false, daysWithDrinksAnswer: 0 })
    expect(used({ setupDay: today, readingsSavedBy: context.now })).toEqual({ hasMood: false, daysWithDrinksAnswer: 0 })
  })

  it('"No or rarely" after a week of drinks: the drinks count until 7 days have passed (scoring spec 6.8)', () => {
    const nonDrinker: OnboardingAnswers = { ...drinker, alcohol: 'noOrRarely' }
    const lastDrink = '2026-11-30'
    const records = [-6, -5, -4, -3, -2, -1, 0].map((offset) => checkInRecord(addDays(lastDrink, offset), { drinks: offset === -3 ? 0 : 6 }))
    const alcoholAfter = (days: number) => {
      const day = addDays(lastDrink, days)
      return pillar(
        calculateCheckInScore(nonDrinker, records, {
          ...context,
          now: new Date(2026, 10, 30 + days, 15, 0),
          dateKeys: Array.from({ length: 30 }, (_, index) => addDays(day, index - 29)),
        }),
        'alcohol',
      )
    }
    // The day of the change: 0, as before it. Then too few answered days: not measured, never the full points of the answer.
    expect(alcoholAfter(0)?.earned).toBe(0)
    expect(alcoholAfter(3)?.earned).toBe(0)
    expect(alcoholAfter(4)?.measured).toBe(false)
    expect(alcoholAfter(6)?.measured).toBe(false)
    expect(alcoholAfter(7)?.earned).toBe(6)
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

// Decision 54 (scoring spec 6.3): the clock-to-check-in-day step with the real checkInDayFor (the day starts at 04:00).
describe('quit mode: the quit date scores 0, points start on the next check-in day', () => {
  const smoker: OnboardingAnswers = { ...emptyAnswers, tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], smokeAtHome: false } }
  const vaper: OnboardingAnswers = { ...emptyAnswers, tobacco: { ...emptyTobacco, status: 'yes', products: ['vape'], smokeAtHome: false } }
  const quitDate = '2026-12-02'

  const scoreAt = (
    answers: OnboardingAnswers,
    now: Date,
    plan: string | null = quitDate,
    { status = 'active', records = [] }: { status?: 'active' | 'finished'; records?: ReturnType<typeof checkInRecord>[] } = {},
  ) => {
    const checkInDay = checkInDayFor(now)
    const keys = Array.from({ length: 30 }, (_, index) => addDays(checkInDay, index - 29))
    return calculateCheckInScore(answers, records, { now, country: 'AZ', dateKeys: keys, setupDay: '2026-11-20', health: null, quitPlan: plan ? { status, quitDate: plan } : null })
  }
  const slips = (...days: string[]) => days.map((day) => checkInRecord(day, { smokeFree: false }))
  const smokeFree = (result: ReturnType<typeof calculateCheckInScore>) => ({
    points: pillar(result, 'smokeFree')?.components.find((part) => part.id === 'tobaccoStatus')?.earned,
    level: pillar(result, 'smokeFree')?.level,
  })

  it('23:00 on the quit date: 0 points, level quitPlan', () => {
    expect(smokeFree(scoreAt(smoker, new Date(2026, 11, 2, 23, 0)))).toEqual({ points: 0, level: 'quitPlan' })
  })

  it('03:59 the next morning is still the quit date: 0 points, level quitPlan', () => {
    expect(smokeFree(scoreAt(smoker, new Date(2026, 11, 3, 3, 59)))).toEqual({ points: 0, level: 'quitPlan' })
  })

  it('04:00 the next morning: quit under 1 year, with no slips', () => {
    const result = smokeFree(scoreAt(smoker, new Date(2026, 11, 3, 4, 0)))
    expect(result.points).toBe(6)
    expect(result.level).not.toBe('quitPlan')
  })

  it('a quit date ahead still scores as smoking', () => {
    expect(smokeFree(scoreAt(smoker, new Date(2026, 11, 1, 12, 0)))).toEqual({ points: 0, level: 'quitPlan' })
  })

  it('without a quit date the onboarding answer is used as before', () => {
    expect(smokeFree(scoreAt(smoker, new Date(2026, 11, 3, 4, 0), null)).points).toBe(0)
  })

  // Decision 59, architecture 6.2 wiring tests: a vaper's plan goes through core-scoring with the vape-only baseline.
  it('a vaper keeps 3 at 23:00 on the quit date and at 03:59, level quitPlan; 6 from 04:00', () => {
    expect(smokeFree(scoreAt(vaper, new Date(2026, 11, 2, 23, 0)))).toEqual({ points: 3, level: 'quitPlan' })
    expect(smokeFree(scoreAt(vaper, new Date(2026, 11, 3, 3, 59)))).toEqual({ points: 3, level: 'quitPlan' })
    expect(smokeFree(scoreAt(vaper, new Date(2026, 11, 3, 4, 0))).points).toBe(6)
  })

  it('3 slip days in 7 send a vaper back to 3, never 0, and a smoker back to 0', () => {
    const now = new Date(2026, 11, 12, 15, 0)
    const records = slips('2026-12-09', '2026-12-10', '2026-12-11')
    expect(smokeFree(scoreAt(vaper, now, quitDate, { records }))).toEqual({ points: 3, level: 'quitPlan' })
    expect(smokeFree(scoreAt(smoker, now, quitDate, { records }))).toEqual({ points: 0, level: 'quitPlan' })
  })

  it('heated tobacco is tobacco: a vaper who also uses it gets the smoker rules', () => {
    const both: OnboardingAnswers = { ...vaper, tobacco: { ...vaper.tobacco, products: ['vape', 'heated'] } }
    expect(smokeFree(scoreAt(both, new Date(2026, 11, 2, 23, 0)))).toEqual({ points: 0, level: 'quitPlan' })
  })

  it('a finished plan ("Yes, keep my quit date") is a former user with no slip rule: smoker 0 → 6, vaper 3 → 6', () => {
    const now = new Date(2026, 11, 12, 15, 0)
    const records = slips('2026-12-09', '2026-12-10', '2026-12-11')
    expect(smokeFree(scoreAt(smoker, now, quitDate, { status: 'finished', records })).points).toBe(6)
    expect(smokeFree(scoreAt(vaper, now, quitDate, { status: 'finished', records })).points).toBe(6)
  })

  it('a finished plan steps up at the first anniversary, as the score always does', () => {
    expect(smokeFree(scoreAt(smoker, new Date(2027, 11, 2, 4, 0), quitDate, { status: 'finished' })).points).toBe(9)
  })

  it('"Today" chosen at 02:00 on 3 December sets the quit date to 2 December (the check-in day)', () => {
    expect(quitDateForToday(new Date(2026, 11, 3, 2, 0))).toBe('2026-12-02')
    expect(quitDateForToday(new Date(2026, 11, 3, 4, 0))).toBe('2026-12-03')
  })
})

describe('the tobacco row is the scoring base (architecture 6.3; Hirao, #167 review)', () => {
  const cigarettes: OnboardingAnswers = { ...emptyAnswers, tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], smokeAtHome: false } }
  const tobaccoPoints = (result: ReturnType<typeof calculateCheckInScore>) =>
    pillar(result, 'smokeFree')?.components.find((part) => part.id === 'tobaccoStatus')?.earned
  const vapeOnlyRow = { status: 'current' as const, quitDate: null, products: ['vape'], smokingAtHome: false, answeredOn: '2026-11-25', stoppedAgo: null }

  it('a pulled vape-only row scores 3 on a phone whose onboarding said cigarettes', () => {
    expect(tobaccoPoints(calculateCheckInScore(cigarettes, [], context))).toBe(0)
    expect(tobaccoPoints(calculateCheckInScore(cigarettes, [], { ...context, tobaccoRow: vapeOnlyRow }))).toBe(3)
  })

  it('reads the years since quitting from stopped_ago and smoking at home from the row', () => {
    const former = { ...vapeOnlyRow, status: 'former' as const, products: [], stoppedAgo: 'over15', smokingAtHome: true }
    const fromRow = calculateCheckInScore(cigarettes, [], { ...context, tobaccoRow: former })
    const fromAnswer = calculateCheckInScore(
      { ...emptyAnswers, tobacco: { ...emptyTobacco, status: 'usedTo', stoppedAgo: 'over15', smokeAtHome: true } },
      [],
      context,
    )
    expect(pillar(fromRow, 'smokeFree')?.components).toEqual(pillar(fromAnswer, 'smokeFree')?.components)
  })

  it('without a row (before the first pull, or no health-data consent) the onboarding answer stays the base', () => {
    expect(tobaccoPoints(calculateCheckInScore(cigarettes, [], { ...context, tobaccoRow: null }))).toBe(0)
  })
})
