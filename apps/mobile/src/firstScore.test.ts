import type { HealthCoverageReport } from '@tothe100/platform-health'
import {
  areasToAdd,
  calculateFirstScore,
  defaultAgeYears,
  knownLines,
  missingAreasForNumber,
  summarizeHealth,
  toScoringInput,
  type HealthSummary,
} from './firstScore'
import { emptyAnswers, emptyBaseline, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'

const now = new Date(2026, 10, 29)
const context = { now, country: 'AZ', health: null }
const answers = (change: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({ ...emptyAnswers, healthConsent: 'granted', ...change })

describe('toScoringInput', () => {
  it('leaves every unanswered area out, so nothing counts as zero', () => {
    const input = toScoringInput(answers(), context)

    expect(input).toMatchObject({ ageYears: defaultAgeYears, sex: 'unspecified', wheelchair: false, country: 'AZ' })
    expect(input.tobacco).toBeUndefined()
    expect(input.alcohol).toBeUndefined()
    expect(input.body).toBeUndefined()
    expect(calculateFirstScore(answers(), context).measuredCount).toBe(0)
  })

  it('maps a never-smoker with smoke at home', () => {
    const input = toScoringInput(answers({ tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: true } }), context)

    expect(input.tobacco).toEqual({ status: 'never', yearsSinceQuit: null, smokingAtHome: true })
  })

  it('maps a former smoker to the lower bound of their quit range', () => {
    const input = toScoringInput(answers({ tobacco: { ...emptyTobacco, status: 'usedTo', stoppedAgo: '5to15' } }), context)

    expect(input.tobacco).toMatchObject({ status: 'formerSmoker', yearsSinceQuit: 5 })
  })

  it('tells vape-only use apart from smoking', () => {
    const vapeOnly = answers({ tobacco: { ...emptyTobacco, status: 'yes', products: ['vape'] } })
    const both = answers({ tobacco: { ...emptyTobacco, status: 'yes', products: ['vape', 'cigarettes'] } })

    expect(toScoringInput(vapeOnly, context).tobacco?.status).toBe('vapeOnly')
    expect(toScoringInput(both, context).tobacco?.status).toBe('current')
  })

  it('measures non-drinkers from onboarding straight away (scoring spec 5)', () => {
    const result = calculateFirstScore(answers({ alcohol: 'noOrRarely' }), context)

    expect(result.pillars.find((pillar) => pillar.id === 'alcohol')?.measured).toBe(true)
  })

  it('leaves "Not sure" baseline answers out', () => {
    const input = toScoringInput(
      answers({ baseline: { ...emptyBaseline, closePeople: 'notSure', strengthDays: 'notSure' } }),
      context,
    )

    expect(input.familyFriends).toBeUndefined()
    expect(input.fitness).toBeUndefined()
  })

  it('uses age, BMI and close people from the answers', () => {
    const input = toScoringInput(
      answers({
        profile: { birthYear: 1960, sex: 'female', heightCm: 160, weightKg: 64, wheelchair: true, hideWeight: true },
        baseline: { ...emptyBaseline, closePeople: '3-5' },
      }),
      context,
    )

    expect(input).toMatchObject({ ageYears: 66, sex: 'female', wheelchair: true, familyFriends: { closePeople: '3-5' } })
    expect(input.body?.bmi).toBeCloseTo(25)
  })

  it('adds steps and sleep from Health', () => {
    const health: HealthSummary = { stepDays: 7, avgDailySteps: 8000, sleepNights: 6, avgSleepHours: 7.5 }

    expect(toScoringInput(answers(), { ...context, health })).toMatchObject({
      activity: { stepDays: 7, avgDailySteps: 8000 },
      sleep: { nights: 6, avgHours: 7.5 },
    })
  })
})

describe('first score reveal', () => {
  const typicalPhoneOnly = answers({
    tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
    alcohol: 'noOrRarely',
    profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
    baseline: { ...emptyBaseline, closePeople: '3-5' },
  })

  it('shows "Building your score" with fewer than 6 areas', () => {
    const result = calculateFirstScore(typicalPhoneOnly, context)

    expect(result.score).toBeNull()
    expect(result.measuredCount).toBe(4)
    expect(missingAreasForNumber(result)).toBe(2)
  })

  it('shows a number once Health adds steps and sleep', () => {
    const health: HealthSummary = { stepDays: 7, avgDailySteps: 9000, sleepNights: 7, avgSleepHours: 7.5 }
    const result = calculateFirstScore(typicalPhoneOnly, { ...context, health })

    expect(result.measuredCount).toBe(6)
    expect(result.score).toEqual(expect.any(Number))
  })

  it('lists at most 3 known areas, strongest first, and activity "from your steps"', () => {
    const health: HealthSummary = { stepDays: 7, avgDailySteps: 9000, sleepNights: 7, avgSleepHours: 7.5 }
    const lines = knownLines(calculateFirstScore(typicalPhoneOnly, { ...context, health }))

    expect(lines).toHaveLength(3)
    expect(lines[0]).toEqual({ pillar: 'activity', fromSteps: true })
  })

  it('puts the area matching the main focus first in Areas to add', () => {
    const result = calculateFirstScore(typicalPhoneOnly, context)

    expect(areasToAdd(result, 'sleep')[0]).toBe('sleep')
    expect(areasToAdd(result, 'sleep')).not.toContain('smokeFree')
    expect(areasToAdd(result, null)).toEqual(areasToAdd(result, 'notSure'))
  })
})

describe('summarizeHealth', () => {
  const day = (index: number, steps: number | null) => ({ date: `2026-11-${String(index).padStart(2, '0')}`, steps })
  const night = (index: number, asleepMinutes: number, inBedMinutes = asleepMinutes) => ({
    date: `2026-11-${String(index).padStart(2, '0')}`,
    sessionCount: asleepMinutes + inBedMinutes > 0 ? 1 : 0,
    asleepMinutes,
    inBedMinutes,
    sourceIds: [],
  })

  it('uses the 7 full days before today and the last 7 nights, skipping days without data', () => {
    const days = [day(20, 1), ...Array.from({ length: 7 }, (_, index) => day(21 + index, index === 0 ? null : 6000)), day(28, 99)]
    const nights = [night(21, 600), ...Array.from({ length: 7 }, (_, index) => night(22 + index, index === 0 ? 0 : 420))]
    const report = { days, nights } as unknown as HealthCoverageReport

    expect(summarizeHealth(report)).toEqual({ stepDays: 6, avgDailySteps: 6000, sleepNights: 6, avgSleepHours: 7 })
  })

  it('falls back to time in bed when only "in bed" is recorded', () => {
    const report = { days: [], nights: [night(28, 0, 480)] } as unknown as HealthCoverageReport

    expect(summarizeHealth(report)).toMatchObject({ sleepNights: 1, avgSleepHours: 8, stepDays: 0, avgDailySteps: null })
  })
})
