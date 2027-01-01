import {
  activityFromDailySteps,
  calculateScore,
  currentScoringConfig,
  isBuilding,
  sleepFromNightlyHours,
  strengthDaysForOnboardingAnswer,
  tobaccoStatusFor,
  yearsSinceQuitFor,
} from '@tothe100/core-scoring'
import type { Level, PillarId, ScoreResult, ScoringConfig, ScoringInput, TobaccoStatus as ScoringTobaccoStatus, TobaccoUse } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { MainFocus, OnboardingAnswers, TobaccoAnswers, TobaccoStatus } from './onboardingAnswers'

// Steps and sleep from the 30-day import. The rolling windows are core-scoring rules; this only reads
// the platform report into plain numbers.
export type HealthSummary = Pick<ScoringInput, 'activity' | 'sleep'>

export const summarizeHealth = (report: HealthCoverageReport): HealthSummary => ({
  // The report ends with today, which is still going.
  activity: activityFromDailySteps(report.days.map((day) => day.steps), { lastDayIsToday: true }),
  // Nights are dated by the wake-up day, so last night (ending today) is the last entry.
  sleep: sleepFromNightlyHours(
    report.nights.map((night) =>
      night.sessionCount > 0 ? (night.asleepMinutes > 0 ? night.asleepMinutes : night.inBedMinutes) / 60 : null,
    ),
  ),
})

const tobaccoUse: Record<TobaccoStatus, TobaccoUse> = { never: 'never', usedTo: 'former', yes: 'current' }

/** The scoring tobacco status from the onboarding answers, or null when the question was skipped. */
export const onboardingTobaccoStatus = (tobacco: TobaccoAnswers): ScoringTobaccoStatus | null =>
  tobacco.status ? tobaccoStatusFor(tobaccoUse[tobacco.status], tobacco.products) : null

export const tobaccoUseOf = ({ status }: TobaccoAnswers): TobaccoUse | null => (status ? tobaccoUse[status] : null)

const tobaccoInput = (tobacco: TobaccoAnswers, config: ScoringConfig): ScoringInput['tobacco'] => {
  if (!tobacco.status) return undefined
  return {
    status: tobaccoStatusFor(tobaccoUse[tobacco.status], tobacco.products),
    yearsSinceQuit: tobacco.stoppedAgo ? yearsSinceQuitFor(tobacco.stoppedAgo, config) : null,
    smokingAtHome: tobacco.smokeAtHome === true,
  }
}



const alcoholInput = (answers: OnboardingAnswers): ScoringInput['alcohol'] => {
  if (answers.alcohol === 'noOrRarely') {
    return { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 }
  }
  if (answers.alcohol !== 'yes') return undefined
  const drinks = answers.checkIn.drinksToday
  return { nonDrinker: false, daysAnswered: drinks === null ? 0 : 1, totalDrinks7d: drinks ?? 0, maxDrinksOneDay: drinks ?? 0 }
}

export const bodyMassIndex = (heightCm: number | null, weightKg: number | null): number | null =>
  heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : null

export type ScoringContext = {
  now: Date
  country: string
  health: HealthSummary | null
}

// Builds the score input from onboarding answers. Unanswered or "Not sure" items are left out, so they
// stay unmeasured (never zero). The minimum-data rules in core-scoring decide what counts on day 1. `config` is the
// scoring config the input is derived under (the quit-year bands); the current one unless a caller compares versions.
export const toScoringInput = (
  answers: OnboardingAnswers,
  { now, country, health }: ScoringContext,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput => {
  const { profile, baseline, checkIn } = answers
  const bmi = bodyMassIndex(profile.heightCm, profile.weightKg)
  const strength = baseline.strengthDays && baseline.strengthDays !== 'notSure' ? strengthDaysForOnboardingAnswer(baseline.strengthDays) : null
  const closePeople = baseline.closePeople && baseline.closePeople !== 'notSure' ? baseline.closePeople : null

  return {
    // No default age when the birth year was skipped: core-scoring then uses the general adult ranges.
    ageYears: profile.birthYear ? now.getFullYear() - profile.birthYear : null,
    sex: profile.sex ?? 'unspecified',
    country,
    wheelchair: profile.wheelchair,
    activity: health?.activity,
    tobacco: tobaccoInput(answers.tobacco, config),
    fitness: strength === null ? undefined : { strengthDaysPerWeek: strength, weeksAnswered: 1 },
    familyFriends: closePeople ? { weeksAnswered: 0, closePeople } : undefined,
    alcohol: alcoholInput(answers),
    body: bmi === null ? undefined : { bmi },
    sleep: health?.sleep,
    mood: checkIn.mood === null ? undefined : { taps30d: 1, avgMood: checkIn.mood },
  }
}

export const calculateFirstScore = (answers: OnboardingAnswers, context: ScoringContext): ScoreResult =>
  calculateScore(toScoringInput(answers, context))

export const minimumAreasForNumber = currentScoringConfig.minPillarsForScore

export const missingAreasForNumber = (result: ScoreResult): number =>
  Math.max(0, minimumAreasForNumber - result.measuredCount)

// One answer measures these areas at once. The others need more days, or a second week; a health reading counts only when
// it is in the doctor's target range (RF-193), so it is never promised.
export const countsAtOnce = (pillar: PillarId): boolean =>
  pillar === 'smokeFree' || pillar === 'familyFriends' || pillar === 'body' || pillar === 'purpose'

/**
 * The number in "add {missing} more", or null when that would not be true: fewer than that many areas are left that one
 * answer measures (score display rules, "Too few areas that count at once"). Every building-state text reads this.
 */
export const promisedAreasFor = (result: ScoreResult): number | null => {
  const missing = missingAreasForNumber(result)
  const left = result.pillars.filter((pillar) => countsAtOnce(pillar.id) && !pillar.measured && pillar.level !== 'quitPlan' && !isBuilding(pillar))
  return left.length >= missing ? missing : null
}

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

// F3 (Dr. Fatima, 1 Dec 2026): no Body idea in a BMI band the config scores lower for being low. Read from the
// config's bands: below the lowest band with full points for the age group. No birth year: the under-65 rule.
export const isLowBmiForIdeas = (bmi: number | null | undefined, ageYears: number | null, config: ScoringConfig = currentScoringConfig): boolean => {
  if (bmi === null || bmi === undefined) return false
  const older = ageYears !== null && ageYears >= config.body.bmiOlderFromAge
  const pointsOf = (band: ScoringConfig['body']['bmiBands'][number]) => (older ? band.older : band.younger)
  const best = Math.max(...config.body.bmiBands.map(pointsOf))
  const fullFrom = Math.min(...config.body.bmiBands.filter((band) => pointsOf(band) === best).map((band) => band.from))
  return bmi < fullFrom
}

export const focusPillarFor: Record<MainFocus, PillarId | null> = {
  energy: 'activity',
  sleep: 'sleep',
  stress: 'mood',
  fitness: 'fitness',
  eating: 'food',
  quitSmoking: 'smokeFree',
  drinkLess: 'alcohol',
  notSure: null,
}
