import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import { roundTo2 } from './math'
import {
  scoreActivity,
  scoreAlcohol,
  scoreBody,
  scoreFamilyFriends,
  scoreFitness,
  scoreFood,
  scoreHealthNumbers,
  scoreMood,
  scorePurpose,
  scoreSleep,
  scoreSmokeFree,
  showsQuitPlan,
} from './pillars'
import { pillarProgress } from './progress'
import type {
  ComponentId,
  ComponentResult,
  Level,
  PillarId,
  PillarProgress,
  PillarResult,
  ScoreResult,
  ScoringInput,
} from './types'

/** Components that must be measured for the pillar to count (any one of them). */
const requiredComponents: { [P in PillarId]: ComponentId<P>[] } = {
  activity: ['steps'],
  food: ['goodGroups'],
  smokeFree: ['tobaccoStatus'],
  fitness: ['cardio', 'strength'],
  healthNumbers: ['bloodPressure', 'bloodSugar', 'cholesterol'],
  sleep: ['duration'],
  familyFriends: ['socialDays', 'closePeople'],
  alcohol: ['pattern'],
  body: ['bmi', 'waistToHeight'],
  mood: ['trend', 'who5'],
  purpose: ['purpose'],
}

export const pillarOrder: PillarId[] = [
  'activity',
  'food',
  'smokeFree',
  'fitness',
  'healthNumbers',
  'sleep',
  'familyFriends',
  'alcohol',
  'body',
  'mood',
  'purpose',
]

export const levelFor = (fraction: number | null, config: ScoringConfig = currentScoringConfig): Level => {
  if (fraction === null) return 'notMeasured'
  if (fraction >= config.levels.great) return 'great'
  if (fraction >= config.levels.good) return 'good'
  return 'gettingStarted'
}

export const buildPillarResult = (
  id: PillarId,
  weight: number,
  components: ComponentResult[],
  config: ScoringConfig,
  progress: PillarProgress | null = null,
): PillarResult => {
  const measuredComponents = components.filter((entry) => entry.earned !== null)
  const required: ComponentId[] = requiredComponents[id]
  const measured = required.some((requiredId) => measuredComponents.some((entry) => entry.id === requiredId))
  const available = measured ? measuredComponents.reduce((sum, entry) => sum + entry.max, 0) : 0
  const earned = measured ? measuredComponents.reduce((sum, entry) => sum + (entry.earned ?? 0), 0) : 0
  // The level and the score both use the reported 2-decimal fraction (spec sections 3 and 7).
  const fraction = measured && available > 0 ? roundTo2(Math.min(1, earned / available)) : null

  return {
    id,
    weight,
    measured,
    earned: roundTo2(earned),
    available: roundTo2(available),
    fraction,
    level: levelFor(fraction, config),
    components,
    progress,
  }
}

/** A 2-decimal fraction as a whole number of hundredths, so sums are exact integers. */
/** A fraction as whole hundredths, the precision the score is added up in. */
export const toHundredths = (fraction: number): number => Math.round(fraction * 100)

/**
 * Combines pillar results into the overall score:
 * round half up (100 × Σ fraction × weight / Σ weight) over measured pillars.
 * Sums run in integer hundredths so an exact .5 is never lost to floating-point error.
 * Returns null when fewer than `minPillarsForScore` pillars are measured.
 */
/** A pillar the score counts: measured, with a fraction. */
export type MeasuredPillar = PillarResult & { fraction: number }

/** The pillars a score counts. The one test of "measured" for the score, the stored snapshot and Why my score moved. */
export const measuredPillars = (pillars: readonly PillarResult[]): MeasuredPillar[] =>
  pillars.filter((pillar): pillar is MeasuredPillar => pillar.measured && pillar.fraction !== null)

export const combinePillars = (pillars: PillarResult[], config: ScoringConfig = currentScoringConfig): ScoreResult => {
  const measured = measuredPillars(pillars)
  const weightSum = measured.reduce((sum, pillar) => sum + pillar.weight, 0)
  const weightedHundredths = measured.reduce((sum, pillar) => sum + toHundredths(pillar.fraction) * pillar.weight, 0)
  const hasEnough = measured.length >= config.minPillarsForScore && weightSum > 0

  return {
    score: hasEnough ? Math.round(weightedHundredths / weightSum) : null,
    measuredCount: measured.length,
    totalPillars: pillars.length,
    pillars,
    configVersion: config.version,
  }
}

const componentsFor = (id: PillarId, input: ScoringInput, config: ScoringConfig): ComponentResult[] => {
  switch (id) {
    case 'activity':
      return scoreActivity(input, config)
    case 'food':
      return scoreFood(input, config)
    case 'smokeFree':
      return scoreSmokeFree(input, config)
    case 'fitness':
      return scoreFitness(input, config)
    case 'healthNumbers':
      return scoreHealthNumbers(input, config)
    case 'sleep':
      return scoreSleep(input, config)
    case 'familyFriends':
      return scoreFamilyFriends(input, config)
    case 'alcohol':
      return scoreAlcohol(input, config)
    case 'body':
      return scoreBody(input, config)
    case 'mood':
      return scoreMood(input, config)
    case 'purpose':
      return scorePurpose(input, config)
  }
}

/** Calculates the To-the-100 score for one day of pre-aggregated inputs. */
export const calculateScore = (input: ScoringInput, config: ScoringConfig = currentScoringConfig): ScoreResult => {
  const pillars = pillarOrder.map((id) => {
    const components = componentsFor(id, input, config)
    const result = buildPillarResult(id, config.weights[id], components, config, pillarProgress(id, input, config))
    const showQuitPlan = id === 'smokeFree' && showsQuitPlan(input, config)
    return showQuitPlan ? { ...result, level: 'quitPlan' as const } : result
  })
  return combinePillars(pillars, config)
}

/** Picks the measured pillar with the most points to gain; ties go to the higher weight. */
export const pickFocus = (result: ScoreResult, excluded: PillarId[] = []): PillarId | null => {
  const candidates = result.pillars.filter(
    (pillar) => pillar.measured && pillar.level !== 'quitPlan' && !excluded.includes(pillar.id),
  )
  const ranked = [...candidates].sort((a, b) => {
    const gainA = a.weight * (1 - (a.fraction ?? 0))
    const gainB = b.weight * (1 - (b.fraction ?? 0))
    return gainB - gainA || b.weight - a.weight
  })
  return ranked[0]?.id ?? null
}
