import { calculateScore, pickFocus, scoringConfigV1 } from '@tothe100/core-scoring'
import type { Level, PillarId, ScoreResult, ScoringInput, TobaccoStatus } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { MainFocus, OnboardingAnswers, StoppedAgo, TobaccoAnswers } from './onboardingAnswers'

// Steps and sleep from the 30-day import, reduced to the rolling 7-day window the score uses (scoring spec 5).
export type HealthSummary = {
  stepDays: number
  avgDailySteps: number | null
  sleepNights: number
  avgSleepHours: number | null
}

const scoringWindowDays = 7

// Used when the birth year was skipped. TODO(Kataoka): confirm the default age (spec gap).
export const defaultAgeYears = 55

const average = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length

export const summarizeHealth = (report: HealthCoverageReport): HealthSummary => {
  // Today is still going, so steps use the 7 full days before it. Sleep is dated by the wake-up day,
  // so last night (ending today) counts.
  const steps = report.days
    .slice(-(scoringWindowDays + 1), -1)
    .map((day) => day.steps)
    .filter((value): value is number => value !== null)
  const sleepHours = report.nights
    .slice(-scoringWindowDays)
    .filter((night) => night.sessionCount > 0)
    .map((night) => (night.asleepMinutes > 0 ? night.asleepMinutes : night.inBedMinutes) / 60)
  return {
    stepDays: steps.length,
    avgDailySteps: average(steps),
    sleepNights: sleepHours.length,
    avgSleepHours: average(sleepHours),
  }
}

// Lower bound of each answer, matching the quit-year bands in the scoring config.
const yearsSinceQuit: Record<StoppedAgo, number> = { under1: 0, '1to5': 1, '5to15': 5, over15: 15 }

const scoringTobaccoStatus = (tobacco: TobaccoAnswers): TobaccoStatus | null => {
  switch (tobacco.status) {
    case 'never':
      return 'never'
    case 'usedTo':
      return 'formerSmoker'
    case 'yes':
      return tobacco.products.length > 0 && tobacco.products.every((product) => product === 'vape') ? 'vapeOnly' : 'current'
    default:
      return null
  }
}

const tobaccoInput = (tobacco: TobaccoAnswers): ScoringInput['tobacco'] => {
  const status = scoringTobaccoStatus(tobacco)
  if (!status) return undefined
  return {
    status,
    yearsSinceQuit: tobacco.stoppedAgo ? yearsSinceQuit[tobacco.stoppedAgo] : null,
    smokingAtHome: tobacco.smokeAtHome === true,
  }
}

const strengthDays = { '0': 0, '1': 1, '2+': 2 } as const

const alcoholInput = (answers: OnboardingAnswers): ScoringInput['alcohol'] => {
  if (answers.alcohol === 'noOrRarely') {
    return { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 }
  }
  if (answers.alcohol !== 'yes') return undefined
  const drinks = answers.checkIn.drinksToday
  return { nonDrinker: false, daysAnswered: drinks === null ? 0 : 1, totalDrinks7d: drinks ?? 0, maxDrinksOneDay: drinks ?? 0 }
}

const bodyMassIndex = (heightCm: number | null, weightKg: number | null): number | null =>
  heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : null

export type ScoringContext = {
  now: Date
  country: string
  health: HealthSummary | null
}

// Builds the score input from onboarding answers. Unanswered or "Not sure" items are left out, so they
// stay unmeasured (never zero). The minimum-data rules in core-scoring decide what counts on day 1.
export const toScoringInput = (answers: OnboardingAnswers, { now, country, health }: ScoringContext): ScoringInput => {
  const { profile, baseline, checkIn } = answers
  const bmi = bodyMassIndex(profile.heightCm, profile.weightKg)
  const strength = baseline.strengthDays && baseline.strengthDays !== 'notSure' ? strengthDays[baseline.strengthDays] : null
  const closePeople = baseline.closePeople && baseline.closePeople !== 'notSure' ? baseline.closePeople : null

  return {
    ageYears: profile.birthYear ? now.getFullYear() - profile.birthYear : defaultAgeYears,
    sex: profile.sex ?? 'unspecified',
    country,
    wheelchair: profile.wheelchair === true,
    activity: health && health.stepDays > 0 ? { stepDays: health.stepDays, avgDailySteps: health.avgDailySteps } : undefined,
    tobacco: tobaccoInput(answers.tobacco),
    fitness: strength === null ? undefined : { strengthDaysPerWeek: strength, weeksAnswered: 1 },
    familyFriends: closePeople ? { weeksAnswered: 0, closePeople } : undefined,
    alcohol: alcoholInput(answers),
    body: bmi === null ? undefined : { bmi },
    sleep: health && health.sleepNights > 0 ? { nights: health.sleepNights, avgHours: health.avgSleepHours ?? 0 } : undefined,
    mood: checkIn.mood === null ? undefined : { taps30d: 1, avgMood: checkIn.mood },
  }
}

export const calculateFirstScore = (answers: OnboardingAnswers, context: ScoringContext): ScoreResult =>
  calculateScore(toScoringInput(answers, context))

export const minimumAreasForNumber = scoringConfigV1.minPillarsForScore

export const missingAreasForNumber = (result: ScoreResult): number =>
  Math.max(0, minimumAreasForNumber - result.measuredCount)

type ShownLevel = Extract<Level, 'gettingStarted' | 'good' | 'great'>

export type KnownLine = { pillar: PillarId; level: ShownLevel } | { pillar: 'activity'; fromSteps: true }

const isShownLevel = (level: Level): level is ShownLevel =>
  level === 'gettingStarted' || level === 'good' || level === 'great'

// "What we know so far": 2-3 measured areas, strongest first, so the reveal starts with something kind.
export const knownLines = (result: ScoreResult, limit = 3): KnownLine[] =>
  result.pillars
    .filter((pillar) => pillar.measured && isShownLevel(pillar.level))
    .sort((a, b) => (b.fraction ?? 0) - (a.fraction ?? 0))
    .slice(0, limit)
    .map((pillar): KnownLine =>
      pillar.id === 'activity' ? { pillar: 'activity', fromSteps: true } : { pillar: pillar.id, level: pillar.level as ShownLevel },
    )

// One action from the measured area with the most to gain (Home and scoring spec 9).
export const firstStepPillar = (result: ScoreResult): PillarId | null => pickFocus(result)

const focusPillarFor: Record<MainFocus, PillarId | null> = {
  energy: 'activity',
  sleep: 'sleep',
  stress: 'mood',
  fitness: 'fitness',
  eating: 'food',
  quitSmoking: 'smokeFree',
  drinkLess: 'alcohol',
  notSure: null,
}

// Areas to add: every unmeasured area, with the one matching the main focus first (onboarding screen 2).
export const areasToAdd = (result: ScoreResult, mainFocus: MainFocus | null): PillarId[] => {
  const unmeasured = result.pillars.filter((pillar) => !pillar.measured).map((pillar) => pillar.id)
  const first = mainFocus ? focusPillarFor[mainFocus] : null
  return first && unmeasured.includes(first) ? [first, ...unmeasured.filter((id) => id !== first)] : unmeasured
}
