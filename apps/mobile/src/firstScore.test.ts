import { calculateScore, pickFocus } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import {
  areasToAdd,
  bodyMassIndex,
  calculateFirstScore,
  isLowBmiForIdeas,
  knownLines,
  missingAreasForNumber,
  summarizeHealth,
  toScoringInput,
  type HealthSummary,
} from './firstScore'
import { emptyAnswers, emptyBaseline, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { firstStepIdeaFor, poundsToKg } from './weeklyReview'

const now = new Date(2026, 10, 29)
const context = { now, country: 'AZ', health: null }
const answers = (change: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({ ...emptyAnswers, ...change })

describe('toScoringInput', () => {
  it('leaves every unanswered area out, so nothing counts as zero', () => {
    const input = toScoringInput(answers(), context)

    expect(input).toMatchObject({ ageYears: null, sex: 'unspecified', wheelchair: false, country: 'AZ' })
    expect(input.tobacco).toBeUndefined()
    expect(input.alcohol).toBeUndefined()
    expect(input.body).toBeUndefined()
    expect(calculateFirstScore(answers(), context).measuredCount).toBe(0)
  })

  it('uses no default age when the birth year is skipped (Kataoka, 29 Nov)', () => {
    const skipped = answers({ profile: { ...emptyAnswers.profile, birthYear: null, heightCm: 170, weightKg: 70 } })
    const health: HealthSummary = { activity: { stepDays: 7, avgDailySteps: 8000 } }

    expect(toScoringInput(skipped, { ...context, health }).ageYears).toBeNull()
    // The general adult range: 8,000 steps earns 5.33 of 8 (the 60-and-over target would give 8).
    const steps = calculateFirstScore(skipped, { ...context, health }).pillars
      .find((pillar) => pillar.id === 'activity')
      ?.components.find((component) => component.id === 'steps')
    expect(steps?.earned).toBeCloseTo(5.33, 2)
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
    const health: HealthSummary = { activity: { stepDays: 7, avgDailySteps: 8000 }, sleep: { nights: 6, avgHours: 7.5 } }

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
    const health: HealthSummary = { activity: { stepDays: 7, avgDailySteps: 9000 }, sleep: { nights: 7, avgHours: 7.5 } }
    const result = calculateFirstScore(typicalPhoneOnly, { ...context, health })

    expect(result.measuredCount).toBe(6)
    expect(result.score).toEqual(expect.any(Number))
  })

  it('lists at most 3 known areas, strongest first, and activity "from your steps"', () => {
    const health: HealthSummary = { activity: { stepDays: 7, avgDailySteps: 9000 }, sleep: { nights: 7, avgHours: 7.5 } }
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

describe('first step and a low BMI (compliance 6.3, F3; RF-02, Malik B1; RF-33)', () => {
  const adult = (weightKg: number | null, heightCm: number | null = 175, birthYear: number | null = 1980) =>
    answers({
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      profile: { birthYear, sex: 'male', heightCm, weightKg, wheelchair: false, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '1-2' },
    })
  const firstStepFor = (change: OnboardingAnswers) => {
    const input = toScoringInput(change, context)
    const result = calculateScore(input)
    const offer = { wheelchair: false, smokeAtHome: false, hasRecentSteps: false, drinksAlcohol: true, canOfferAlcoholFreeDay: true, tobaccoStatus: null, heldBackIdeas: [], typicalDay: null, excludeAction: null }
    const idea = firstStepIdeaFor(result, { ...offer, lowBmi: isLowBmiForIdeas(input.body?.bmi, input.ageYears) })
    return { result, idea, firstStep: idea?.pillar ?? null }
  }

  it('an adult of 175 cm and 52 kg (BMI 17.0) gets a first step that is not Body, though Body has the most to gain', () => {
    const { result, firstStep } = firstStepFor(adult(52))
    expect(pickFocus(result)).toBe('body')
    expect(firstStep).not.toBe('body')
    expect(firstStep).toEqual(expect.any(String))
  })

  it('a normal or high BMI is unchanged: Body can still be the first step', () => {
    const { result, firstStep } = firstStepFor(adult(100))
    expect(firstStep).toBe(pickFocus(result))
    expect(firstStep).toBe('body')
  })

  it('no height or weight is not low (fail-open, Dr. Fatima)', () => {
    expect(toScoringInput(adult(null, null), context).body).toBeUndefined()
    expect(firstStepFor(adult(null, null)).firstStep).not.toBeNull()
  })

  it('the 65+ band: BMI 21 at age 70 is low', () => {
    const weightKg = 21 * 1.75 ** 2
    expect(firstStepFor(adult(weightKg, 175, 1956)).firstStep).not.toBe('body')
    expect(isLowBmiForIdeas(bodyMassIndex(175, weightKg), 70)).toBe(true)
  })

  it('a weight entered in pounds: 115 lb at 175 cm is BMI 17.0, low', () => {
    const bmi = bodyMassIndex(175, poundsToKg(115))
    expect(bmi).toBeCloseTo(17.03, 1)
    expect(isLowBmiForIdeas(bmi, 46)).toBe(true)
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

    expect(summarizeHealth(report)).toEqual({ activity: { stepDays: 6, avgDailySteps: 6000 }, sleep: { nights: 6, avgHours: 7 } })
  })

  it('falls back to time in bed when only "in bed" is recorded', () => {
    const report = { days: [], nights: [night(28, 0, 480)] } as unknown as HealthCoverageReport

    expect(summarizeHealth(report)).toEqual({ activity: undefined, sleep: { nights: 1, avgHours: 8 } })
  })
})
