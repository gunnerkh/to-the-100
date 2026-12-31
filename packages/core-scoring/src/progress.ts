import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import { countsSteps, isPresent, nonNegative } from './pillars'
import type { PillarId, PillarProgress, PillarResult, ProgressUnit, ScoringInput } from './types'

/**
 * Counts only entries the engine can score: a count without its value (days with steps but no
 * average) is 0, and a non-finite count is 0. This keeps `have >= need` equal to "measured".
 */
const progressOf = (count: number | undefined, hasValue: boolean, need: number, unit: ProgressUnit): PillarProgress => {
  const usable = hasValue && typeof count === 'number' && Number.isFinite(count)
  return { have: usable ? nonNegative(count) : 0, need, unit }
}

/** More days of steps never measure Activity while steps don't count for this person. */
const activityProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress | null => {
  if (!countsSteps(input.wheelchair)) return null
  const activity = input.activity
  return progressOf(activity?.stepDays, isPresent(activity?.avgDailySteps), config.minimumData.stepDays, 'days')
}

const foodProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress => {
  const food = input.food
  const hasValue = isPresent(food?.avgGoodGroups) && isPresent(food?.avgLimitGroups)
  const progress = progressOf(food?.loggedDays, hasValue, config.minimumData.foodLoggedDays, 'days')
  return food?.hasEarlierAnswers ? { ...progress, hasEarlierAnswers: true } : progress
}

/** Non-drinkers are measured from their answer, and without country rules no count can measure it. */
const alcoholProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress | null => {
  const alcohol = input.alcohol
  if (alcohol?.nonDrinker) return null
  if (!(config.countries[input.country] ?? config.countries.default)) return null
  return progressOf(alcohol?.daysAnswered, true, config.minimumData.alcoholDaysAnswered, 'days')
}

const sleepProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress => {
  const sleep = input.sleep
  return progressOf(sleep?.nights, isPresent(sleep?.avgHours), config.minimumData.sleepNights, 'nights')
}

/** A WHO-5 answer measures Mood on its own. */
const moodProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress | null => {
  const mood = input.mood
  if (isPresent(mood?.who5Raw)) return null
  return progressOf(mood?.taps30d, isPresent(mood?.avgMood), config.minimumData.moodTaps, 'taps')
}

/** A VO2 max value measures Fitness on its own; otherwise strength days need enough weeks. */
const fitnessProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress | null => {
  const fitness = input.fitness
  if (isPresent(fitness?.vo2maxPercentile)) return null
  const hasValue = isPresent(fitness?.strengthDaysPerWeek)
  return progressOf(fitness?.weeksAnswered, hasValue, config.minimumData.strengthWeeksAnswered, 'weeks')
}

/** A close-people answer measures Family and friends on its own. */
const familyFriendsProgress = (input: ScoringInput, config: ScoringConfig): PillarProgress | null => {
  const family = input.familyFriends
  if (family?.closePeople) return null
  const hasValue = isPresent(family?.socialDaysAvg)
  return progressOf(family?.weeksAnswered, hasValue, config.minimumData.familyWeeksAnswered, 'weeks')
}

/**
 * Progress toward the minimum data of a pillar's required part (scoring spec 5, pillar detail 4.3),
 * from the same pre-aggregated input and `minimumData` config the score uses.
 * Returns null when one answer measures the pillar for this user, or no count can: it is then never Building.
 */
export const pillarProgress = (
  pillarId: PillarId,
  input: ScoringInput,
  config: ScoringConfig = currentScoringConfig,
): PillarProgress | null => {
  switch (pillarId) {
    case 'activity':
      return activityProgress(input, config)
    case 'food':
      return foodProgress(input, config)
    case 'alcohol':
      return alcoholProgress(input, config)
    case 'sleep':
      return sleepProgress(input, config)
    case 'mood':
      return moodProgress(input, config)
    case 'fitness':
      return fitnessProgress(input, config)
    case 'familyFriends':
      return familyFriendsProgress(input, config)
    case 'smokeFree':
    case 'healthNumbers':
    case 'body':
    case 'purpose':
      return null
  }
}

/**
 * Pillar detail state S4: not measured, with some but not enough data for the required part.
 * Not measured with `have = 0` (or no progress) is Not added (S3), except Food that was logged before.
 */
export const isBuilding = (pillar: PillarResult): boolean => {
  const progress = pillar.progress
  return !pillar.measured && progress !== null && (progress.have > 0 || progress.hasEarlierAnswers === true) && progress.have < progress.need
}
