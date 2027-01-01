import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import {
  clampTo,
  lerpIn,
  lowerBandPoints,
  piecewisePoints,
  roundTo2,
  scaleFraction,
  toHundredths,
  upperBandPoints,
} from './math'
import type { ComponentId, ComponentResult, HealthNumberInput, PillarId, ScoringInput } from './types'

type Components<P extends PillarId> = ComponentResult<P>[]

/**
 * Builders for one pillar's components. `points` takes earned points; `scaled` takes a 0-1 fraction
 * of the component's maximum. The maximum comes from the config unless overridden.
 */
const componentKit = <P extends PillarId>(pillar: P, config: ScoringConfig) => {
  const maxima: Record<ComponentId<P>, number> = config.components[pillar]
  const points = (id: ComponentId<P>, earned: number | null, max: number = maxima[id]): ComponentResult<P> => ({
    id,
    max,
    earned: earned === null ? null : roundTo2(earned),
  })
  const scaled = (id: ComponentId<P>, fraction: number | null, max: number = maxima[id]): ComponentResult<P> =>
    points(id, fraction === null ? null : fraction * max, max)
  return { points, scaled }
}

export const isPresent = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Counts and amounts can never be negative; bad input is floored at zero. */
export const nonNegative = (value: number): number => Math.max(0, value)

export const scoreActivity = (input: ScoringInput, config: ScoringConfig): Components<'activity'> => {
  const activity = input.activity
  if (!activity) return []

  const { scaled, points } = componentKit('activity', config)
  const rules = config.activity
  const hours = config.inputRanges.hoursPerDay
  const { sittingHoursPerDay, tvHoursPerDay, activeMinutesWeek } = activity

  const steps = scaled('steps', movementFraction(input, config))
  const activeMinutes = scaled('activeMinutes', isPresent(activeMinutesWeek) ? lerpIn(activeMinutesWeek, rules.activeMinutes) : null)
  const sitting = points('sitting', isPresent(sittingHoursPerDay) ? upperBandPoints(clampTo(sittingHoursPerDay, hours), rules.sitting) : null)
  const tv = points('tv', isPresent(tvHoursPerDay) ? upperBandPoints(clampTo(tvHoursPerDay, hours), rules.tv) : null)

  const counts = steps.earned !== null && raisesResult(activeMinutes, [steps, sitting, tv])
  return [steps, counts ? activeMinutes : { ...activeMinutes, earned: null }, sitting, tv]
}

/**
 * True when the result with `part` is higher than without it. Only for active minutes (spec 6.1): few recorded minutes
 * don't show that someone wasn't active. Compares the points as they are added up, in whole hundredths so that equal is
 * exactly equal, before the result is rounded.
 */
const raisesResult = (part: ComponentResult, others: readonly ComponentResult[]): boolean => {
  if (part.earned === null) return false
  const measured = others.filter((other) => other.earned !== null)
  const earned = measured.reduce((sum, other) => sum + toHundredths(other.earned ?? 0), 0)
  const max = measured.reduce((sum, other) => sum + other.max, 0)
  return toHundredths(part.earned) * max > earned * part.max
}

// An unknown age is never treated as older: the general adult range applies (spec section 10).
const isAtLeast = (ageYears: number | null, fromAge: number): boolean => ageYears !== null && ageYears >= fromAge

/** Daily steps that earn full points (scoring spec 6.1). Without an age, the general adult value applies. */
export const stepGoalFor = (ageYears: number | null, config: ScoringConfig = currentScoringConfig): number =>
  isAtLeast(ageYears, config.activity.steps.olderFromAge) ? config.activity.steps.fullAtOlder : config.activity.steps.fullAtYounger

/** Steps say something about activity only for someone who answered that they don't use a wheelchair (scoring spec 6.1). */
export const countsSteps = (wheelchair: boolean | null): boolean => wheelchair === false

/** Steps as a 0-1 fraction; null without enough days of data, or when steps don't count for this person. */
const movementFraction = (input: ScoringInput, config: ScoringConfig): number | null => {
  const activity = input.activity
  if (!countsSteps(input.wheelchair)) return null
  if (!activity || activity.stepDays < config.minimumData.stepDays || !isPresent(activity.avgDailySteps)) return null
  return lerpIn(activity.avgDailySteps, { from: config.activity.steps.zeroAt, to: stepGoalFor(input.ageYears, config) })
}

export const scoreFood = (input: ScoringInput, config: ScoringConfig): Components<'food'> => {
  const { scaled } = componentKit('food', config)
  const { loggedDays = 0, avgGoodGroups, avgLimitGroups } = input.food ?? {}
  const measured = loggedDays >= config.minimumData.foodLoggedDays && isPresent(avgGoodGroups) && isPresent(avgLimitGroups)

  return [
    scaled('goodGroups', measured ? lerpIn(avgGoodGroups, config.food.goodGroups) : null),
    scaled('limitFoods', measured ? 1 - lerpIn(avgLimitGroups, config.food.limitGroups) : null),
  ]
}

export const scoreSmokeFree = (input: ScoringInput, config: ScoringConfig): Components<'smokeFree'> => {
  const { points } = componentKit('smokeFree', config)
  const tobacco = input.tobacco
  if (!tobacco) return [points('tobaccoStatus', null)]

  const rules = config.smokeFree
  const penalty = tobacco.smokingAtHome ? rules.smokingAtHomePenalty : 0
  return [points('tobaccoStatus', nonNegative(smokeFreeStatusPoints(input, config) - penalty))]
}

const smokeFreeStatusPoints = (input: ScoringInput, config: ScoringConfig): number => {
  const rules = config.smokeFree
  const status = input.tobacco?.status
  if (status === 'never') return rules.never
  if (status === 'vapeOnly') return rules.vapeOnly
  if (status === 'current' || isCurrentSmoker(input, config)) return rules.current
  return lowerBandPoints(yearsSinceQuit(input), rules.quitYearBands)
}

const yearsSinceQuit = (input: ScoringInput): number => nonNegative(input.tobacco?.yearsSinceQuit ?? 0)

/** Current smoker, or in quit mode but smoking on enough of the last 7 days to count as current. */
export const isCurrentSmoker = (input: ScoringInput, config: ScoringConfig): boolean => {
  const tobacco = input.tobacco
  if (!tobacco) return false
  if (tobacco.status === 'current') return true
  if (tobacco.status !== 'formerSmoker') return false

  return slipsEndQuitMode(yearsSinceQuit(input), tobacco.smokingDaysLast7 ?? 0, config)
}

/**
 * The 3-of-7 rule (spec 6.3): within the quit-mode year, enough slip days in the last 7 send the user back to their
 * status before the plan (current for a smoker, vape-only for a vaper).
 */
export const slipsEndQuitMode = (yearsSinceQuit: number, slipDays: number, config: ScoringConfig): boolean => {
  const rules = config.smokeFree
  const days = clampTo(slipDays, config.inputRanges.daysPerWeek)
  return yearsSinceQuit < rules.quitModeYears && days >= rules.quitModeSmokingDaysForCurrent
}

/** Level `quitPlan`: a current smoker (quit mode included), or a vape-only user in quit mode (decision 59). */
export const showsQuitPlan = (input: ScoringInput, config: ScoringConfig): boolean => {
  const tobacco = input.tobacco
  if (tobacco?.status === 'vapeOnly' && tobacco.inQuitPlan === true) return true
  return isCurrentSmoker(input, config)
}

export const scoreFitness = (input: ScoringInput, config: ScoringConfig): Components<'fitness'> => {
  const { scaled } = componentKit('fitness', config)
  const fitness = input.fitness
  const rules = config.fitness
  const percentile = fitness?.vo2maxPercentile
  const cardioMax = fitness?.vo2maxSource === 'estimate' ? rules.cardioEstimateMax : undefined
  const cardio = isPresent(percentile)
    ? lerpIn(clampTo(percentile, config.inputRanges.vo2maxPercentile), rules.vo2maxPercentile)
    : null

  return [scaled('cardio', cardio, cardioMax), scaled('strength', strengthFraction(input, config)), scaled('functional', null)]
}

/** Strength days need enough weeks answered (spec section 5), like social days. */
const strengthFraction = (input: ScoringInput, config: ScoringConfig): number | null => {
  const fitness = input.fitness
  if (!fitness || !isPresent(fitness.strengthDaysPerWeek)) return null
  if (fitness.weeksAnswered < config.minimumData.strengthWeeksAnswered) return null
  return lerpIn(clampTo(fitness.strengthDaysPerWeek, config.inputRanges.daysPerWeek), config.fitness.strengthDays)
}

export const scoreHealthNumbers = (input: ScoringInput, config: ScoringConfig): Components<'healthNumbers'> => {
  const { points } = componentKit('healthNumbers', config)
  const maxima = config.components.healthNumbers
  const rules = config.healthNumbers
  const numbers = input.healthNumbers

  // RF-193 (provisional, physician): only a "Yes" counts. Anything else is unmeasured, so it adds and costs nothing.
  const scoreNumber = (value: HealthNumberInput | null | undefined, maxPoints: number): number | null =>
    value && value.inTargetRange === 'yes' && value.measuredDaysAgo <= rules.validDays ? maxPoints : null
  const bloodSugar = numbers?.bloodSugarLeftOut ? null : scoreNumber(numbers?.bloodSugar, maxima.bloodSugar)

  return [
    points('bloodPressure', scoreNumber(numbers?.bloodPressure, maxima.bloodPressure)),
    points('bloodSugar', bloodSugar),
    points('cholesterol', scoreNumber(numbers?.cholesterol, maxima.cholesterol)),
  ]
}

export const scoreSleep = (input: ScoringInput, config: ScoringConfig): Components<'sleep'> => {
  const { points, scaled } = componentKit('sleep', config)
  const sleep = input.sleep
  const hasNights = !!sleep && sleep.nights >= config.minimumData.sleepNights && isPresent(sleep.avgHours)
  const duration = hasNights
    ? upperBandPoints(clampTo(sleep.avgHours, config.inputRanges.hoursPerDay), config.sleep.duration)
    : null
  const regularity =
    hasNights && isPresent(sleep.midpointSdMinutes) && sleep.regularityTrusted !== false
      ? piecewisePoints(nonNegative(sleep.midpointSdMinutes), config.sleep.regularity)
      : null
  const hasRested = !!sleep && (sleep.restedAnswers ?? 0) >= config.minimumData.restedAnswers
  const rested =
    hasRested && isPresent(sleep.avgRested) ? scaleFraction(sleep.avgRested, config.inputRanges.restedFace) : null

  return [points('duration', duration), points('regularity', regularity), scaled('rested', rested)]
}

export const scoreFamilyFriends = (input: ScoringInput, config: ScoringConfig): Components<'familyFriends'> => {
  const { points } = componentKit('familyFriends', config)
  const rules = config.familyFriends
  const family = input.familyFriends
  const hasWeeks = !!family && family.weeksAnswered >= config.minimumData.familyWeeksAnswered
  const socialDays =
    hasWeeks && isPresent(family.socialDaysAvg)
      ? lowerBandPoints(clampTo(family.socialDaysAvg, config.inputRanges.daysPerWeek), rules.socialDays)
      : null
  const closePeople = family?.closePeople ? rules.closePeople[family.closePeople] : null
  const inGroup = family?.inGroup
  const groups = typeof inGroup === 'boolean' ? (inGroup ? rules.groups.member : rules.groups.notMember) : null

  return [points('socialDays', socialDays), points('closePeople', closePeople), points('groups', groups)]
}

export const scoreAlcohol = (input: ScoringInput, config: ScoringConfig): Components<'alcohol'> => {
  const { points } = componentKit('alcohol', config)
  return [points('pattern', alcoholPatternPoints(input, config))]
}

const alcoholPatternPoints = (input: ScoringInput, config: ScoringConfig): number | null => {
  const alcohol = input.alcohol
  const rules = config.alcohol
  if (!alcohol) return null
  if (alcohol.nonDrinker) return rules.points.none
  if (alcohol.daysAnswered < config.minimumData.alcoholDaysAnswered) return null

  const country = config.countries[input.country] ?? config.countries.default
  if (!country) return null
  const useMale = input.sex === 'male'
  const weeklyLimit = useMale ? country.weeklyLimitDrinks.male : country.weeklyLimitDrinks.female
  const heavyDay = useMale ? country.heavyDayDrinks.male : country.heavyDayDrinks.female
  const totalDrinks = nonNegative(alcohol.totalDrinks7d)
  const maxDrinksOneDay = nonNegative(alcohol.maxDrinksOneDay)

  if (totalDrinks === 0) return rules.points.none
  if (maxDrinksOneDay >= heavyDay || totalDrinks > weeklyLimit) return rules.points.overLimit
  if (totalDrinks <= rules.lowAverageWeeklyDrinks) return rules.points.lowAverage
  return rules.points.withinLimit
}

export const scoreBody = (input: ScoringInput, config: ScoringConfig): Components<'body'> => {
  const { points, scaled } = componentKit('body', config)
  const body = input.body
  const bmi = isPresent(body?.bmi) ? bmiPoints(body.bmi, input.ageYears, config) : null
  const waist = isPresent(body?.waistToHeight) ? 1 - lerpIn(body.waistToHeight, config.body.waistToHeight) : null
  return [points('bmi', bmi), scaled('waistToHeight', waist)]
}

const bmiPoints = (bmi: number, ageYears: number | null, config: ScoringConfig): number => {
  const band = config.body.bmiBands.find((entry) => bmi >= entry.from && bmi < entry.to)
  if (!band) return 0
  return isAtLeast(ageYears, config.body.bmiOlderFromAge) ? band.older : band.younger
}

export const scoreMood = (input: ScoringInput, config: ScoringConfig): Components<'mood'> => {
  const { points, scaled } = componentKit('mood', config)
  const ranges = config.inputRanges
  const mood = input.mood
  const hasTaps = !!mood && mood.taps30d >= config.minimumData.moodTaps
  const trend = hasTaps && isPresent(mood.avgMood) ? scaleFraction(mood.avgMood, ranges.moodTap) : null
  const who5 = isPresent(mood?.who5Raw) ? scaleFraction(mood.who5Raw, ranges.who5Raw) : null
  const practice = isPresent(mood?.practiceDaysPerWeek)
    ? lowerBandPoints(clampTo(mood.practiceDaysPerWeek, ranges.daysPerWeek), config.mood.practiceDays)
    : null

  return [scaled('trend', trend), scaled('who5', who5), points('practice', practice)]
}

export const scorePurpose = (input: ScoringInput, config: ScoringConfig): Components<'purpose'> => {
  const { scaled } = componentKit('purpose', config)
  const answer = input.purpose?.avgAnswer
  return [scaled('purpose', isPresent(answer) ? scaleFraction(answer, config.inputRanges.purposeAnswer) : null)]
}
