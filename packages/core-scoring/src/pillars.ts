import type { ScoringConfig } from './consts/scoringConfig'
import { lerp, roundTo2 } from './math'
import type { ClosePeopleAnswer, ComponentResult, HealthNumberInput, ScoringInput } from './types'

type Components = ComponentResult[]

const component = (id: string, max: number, earned: number | null): ComponentResult => ({
  id,
  max,
  earned: earned === null ? null : roundTo2(earned),
})

const isPresent = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

export const scoreActivity = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.activity
  const activity = input.activity
  if (!activity) return []

  const hasEnoughDays = activity.stepDays >= config.minimumData.stepDays
  const stepsFullAt = input.ageYears >= 60 ? config.steps.fullAt60Plus : config.steps.fullAtUnder60
  const movement = input.wheelchair ? activity.avgDailyPushes : activity.avgDailySteps
  const movementFraction = input.wheelchair
    ? lerp(movement ?? 0, config.steps.pushesZeroAt, config.steps.pushesFullAt)
    : lerp(movement ?? 0, config.steps.zeroAt, stepsFullAt)
  const steps = hasEnoughDays && isPresent(movement) ? movementFraction * max.steps : null

  const activeMinutes = isPresent(activity.activeMinutesWeek)
    ? lerp(activity.activeMinutesWeek, 0, config.activeMinutesFullAt) * max.activeMinutes
    : null

  const sitting = isPresent(activity.sittingHoursPerDay) ? bandedHalf(activity.sittingHoursPerDay, 6, 8) * max.sitting : null
  const tv = isPresent(activity.tvHoursPerDay) ? bandedHalf(activity.tvHoursPerDay, 3, 4) * max.tv : null

  return [
    component('steps', max.steps, steps),
    component('activeMinutes', max.activeMinutes, activeMinutes),
    component('sitting', max.sitting, sitting),
    component('tv', max.tv, tv),
  ]
}

/** 1 below `full`, 0.5 up to `half`, 0 above. */
const bandedHalf = (hours: number, full: number, half: number): number => {
  if (hours < full) return 1
  if (hours <= half) return 0.5
  return 0
}

export const scoreFood = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.food
  const food = input.food
  const measured = !!food && food.loggedDays >= config.minimumData.foodLoggedDays
  return [
    component('goodGroups', max.goodGroups, measured ? lerp(food.avgGoodGroups, 1, 4) * max.goodGroups : null),
    component('limitFoods', max.limitFoods, measured ? (1 - lerp(food.avgLimitGroups, 0, 2)) * max.limitFoods : null),
  ]
}

export const scoreSmokeFree = (input: ScoringInput, config: ScoringConfig, weight: number): Components => {
  const tobacco = input.tobacco
  if (!tobacco) return [component('tobaccoStatus', weight, null)]

  const points = config.smokeFree
  const statusPoints = smokeFreeStatusPoints(tobacco, points)
  const penalty = tobacco.smokingAtHome ? points.smokingAtHomePenalty : 0
  return [component('tobaccoStatus', weight, Math.max(0, statusPoints - penalty))]
}

const smokeFreeStatusPoints = (
  tobacco: NonNullable<ScoringInput['tobacco']>,
  points: ScoringConfig['smokeFree'],
): number => {
  if (tobacco.status === 'never') return points.never
  if (tobacco.status === 'vapeOnly') return points.vapeOnly
  if (tobacco.status === 'current') return points.current

  const years = tobacco.yearsSinceQuit ?? 0
  const smokingDays = tobacco.smokingDaysLast7 ?? 0
  if (years < 1 && smokingDays >= points.quitModeSmokingDaysForCurrent) return points.current
  if (years >= 15) return points.quit15Plus
  if (years >= 5) return points.quit5To15
  if (years >= 1) return points.quit1To5
  return points.quitUnder1
}

export const isCurrentSmoker = (input: ScoringInput, config: ScoringConfig): boolean => {
  const tobacco = input.tobacco
  if (!tobacco) return false
  if (tobacco.status === 'current') return true
  if (tobacco.status !== 'formerSmoker') return false
  const years = tobacco.yearsSinceQuit ?? 0
  return years < 1 && (tobacco.smokingDaysLast7 ?? 0) >= config.smokeFree.quitModeSmokingDaysForCurrent
}

export const scoreFitness = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.fitness
  const fitness = input.fitness
  const percentile = fitness?.vo2maxPercentile
  const isEstimate = fitness?.vo2maxSource === 'estimate'
  const cardioMax = isEstimate ? max.cardioEstimateCap : max.cardio
  const cardio = isPresent(percentile) ? lerp(percentile, 10, 75) * cardioMax : null
  const strength = isPresent(fitness?.strengthDaysPerWeek)
    ? lerp(fitness.strengthDaysPerWeek, 0, 2) * max.strength
    : null

  return [
    component('cardio', cardioMax, cardio),
    component('strength', max.strength, strength),
    component('functional', max.functional, null),
  ]
}

export const scoreHealthNumbers = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.healthNumbers
  const numbers = input.healthNumbers
  const scoreNumber = (value: HealthNumberInput | null | undefined, maxPoints: number): number | null => {
    if (!value || value.measuredDaysAgo > max.validDays) return null
    const rangePoints = value.inTargetRange === 'yes' ? maxPoints - max.measuredPoint : 0
    return max.measuredPoint + rangePoints
  }
  const bloodSugar = numbers?.hasDiabetes ? null : scoreNumber(numbers?.bloodSugar, max.bloodSugar)

  return [
    component('bloodPressure', max.bloodPressure, scoreNumber(numbers?.bloodPressure, max.bloodPressure)),
    component('bloodSugar', max.bloodSugar, bloodSugar),
    component('cholesterol', max.cholesterol, scoreNumber(numbers?.cholesterol, max.cholesterol)),
  ]
}

export const scoreSleep = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.sleep
  const sleep = input.sleep
  const hasNights = !!sleep && sleep.nights >= config.minimumData.sleepNights

  const duration = hasNights ? sleepDurationPoints(sleep.avgHours, config) : null
  const regularity =
    hasNights && isPresent(sleep.midpointSdMinutes) && sleep.regularityTrusted !== false
      ? regularityPoints(sleep.midpointSdMinutes)
      : null
  const rested =
    !!sleep && (sleep.restedAnswers ?? 0) >= config.minimumData.restedAnswers && isPresent(sleep.avgRested)
      ? ((sleep.avgRested - 1) / 4) * max.rested
      : null

  return [
    component('duration', max.duration, duration),
    component('regularity', max.regularity, regularity),
    component('rested', max.rested, rested),
  ]
}

const sleepDurationPoints = (hours: number, config: ScoringConfig): number => {
  const band = config.sleepDuration.find((entry) => (entry.inclusive ? hours <= entry.upTo : hours < entry.upTo))
  return band ? band.points : config.sleepDurationAbove
}

/** 3 points up to 30 min SD, linear to 2 at 60, to 1 at 90, 0 above 90. */
const regularityPoints = (sdMinutes: number): number => {
  if (sdMinutes <= 30) return 3
  if (sdMinutes <= 60) return 3 - (sdMinutes - 30) / 30
  if (sdMinutes <= 90) return 2 - (sdMinutes - 60) / 30
  return 0
}

const closePeoplePoints: Record<ClosePeopleAnswer, number> = { '0': 0, '1-2': 1, '3-5': 1.5, '6+': 2 }

export const scoreFamilyFriends = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.familyFriends
  const family = input.familyFriends
  const hasWeeks = !!family && family.weeksAnswered >= config.minimumData.familyWeeksAnswered
  const socialDays = hasWeeks && isPresent(family.socialDaysAvg) ? socialDaysPoints(family.socialDaysAvg) : null
  const closePeople = family?.closePeople ? closePeoplePoints[family.closePeople] : null
  const groups = typeof family?.inGroup === 'boolean' ? (family.inGroup ? max.groups : 0) : null

  return [
    component('socialDays', max.socialDays, socialDays),
    component('closePeople', max.closePeople, closePeople),
    component('groups', max.groups, groups),
  ]
}

const socialDaysPoints = (days: number): number => {
  if (days >= 5) return 4
  if (days >= 3) return 3
  if (days >= 1) return 1.5
  return 0
}

export const scoreAlcohol = (input: ScoringInput, config: ScoringConfig, weight: number): Components => {
  const alcohol = input.alcohol
  if (!alcohol) return [component('pattern', weight, null)]
  if (alcohol.nonDrinker) return [component('pattern', weight, weight)]
  if (alcohol.daysAnswered < config.minimumData.alcoholDaysAnswered) return [component('pattern', weight, null)]

  const country = config.countries[input.country] ?? config.countries.default
  if (!country) return [component('pattern', weight, null)]
  const useMale = input.sex === 'male'
  const weeklyLimit = useMale ? country.weeklyLimitDrinks.male : country.weeklyLimitDrinks.female
  const heavyDay = useMale ? country.heavyDayDrinks.male : country.heavyDayDrinks.female

  if (alcohol.totalDrinks7d === 0) return [component('pattern', weight, weight)]
  if (alcohol.maxDrinksOneDay >= heavyDay || alcohol.totalDrinks7d > weeklyLimit) return [component('pattern', weight, 0)]
  if (alcohol.totalDrinks7d <= 7) return [component('pattern', weight, 4)]
  return [component('pattern', weight, 2)]
}

export const scoreBody = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.body
  const body = input.body
  const bmi = isPresent(body?.bmi) ? bmiPoints(body.bmi, input.ageYears, config) : null
  const waist = isPresent(body?.waistToHeight) ? (1 - lerp(body.waistToHeight, 0.5, 0.6)) * max.waistToHeight : null
  return [component('bmi', max.bmi, bmi), component('waistToHeight', max.waistToHeight, waist)]
}

const bmiPoints = (bmi: number, ageYears: number, config: ScoringConfig): number => {
  const band = config.bmiBands.find((entry) => bmi >= entry.from && bmi < entry.to)
  if (!band) return 0
  return ageYears >= 65 ? band.age65Plus : band.under65
}

export const scoreMood = (input: ScoringInput, config: ScoringConfig): Components => {
  const max = config.components.mood
  const mood = input.mood
  const trend =
    !!mood && mood.taps30d >= config.minimumData.moodTaps && isPresent(mood.avgMood)
      ? ((mood.avgMood - 1) / 4) * max.trend
      : null
  const who5 = isPresent(mood?.who5Raw) ? ((mood.who5Raw * 4) / 100) * max.who5 : null
  const practice = isPresent(mood?.practiceDaysPerWeek) ? practicePoints(mood.practiceDaysPerWeek) * max.practice : null
  return [component('trend', max.trend, trend), component('who5', max.who5, who5), component('practice', max.practice, practice)]
}

const practicePoints = (days: number): number => {
  if (days >= 3) return 1
  if (days >= 1) return 0.5
  return 0
}

export const scorePurpose = (input: ScoringInput, weight: number): Components => {
  const answer = input.purpose?.avgAnswer
  return [component('purpose', weight, isPresent(answer) ? ((answer - 1) / 3) * weight : null)]
}
