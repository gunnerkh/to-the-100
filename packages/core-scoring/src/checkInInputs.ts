import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { ScoringInput } from './types'

/**
 * One local day of daily check-in answers. Every field is null when that question was not answered:
 * a blank answer is "not answered", never "no" or zero (daily check-in rules). So 0 drinks, 0 good groups
 * ("None of these") and 0 limit groups ("No") are real answers, and null is not.
 */
export type CheckInDay = {
  /** Mood face 1-5. */
  mood: number | null
  /** Drinks that day, 10 g of pure alcohol each. */
  drinks: number | null
  /** How many good food groups were eaten. */
  goodGroups: number | null
  /** How many limit food groups were eaten. */
  limitGroups: number | null
  /** "How rested do you feel?" face 1-5. */
  rested: number | null
  /** Quit mode: true for a smoke-free day, false for "I slipped". */
  smokeFree: boolean | null
}

// Check-in windows end with today (the last entry), so today's answers change today's score.
const lastDays = (days: readonly CheckInDay[], count: number): readonly CheckInDay[] => days.slice(-count)

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

/**
 * Food input from check-ins, oldest first. A day counts as logged only when both food questions were answered,
 * so an unanswered "Any of these today?" is never read as "No". Undefined when no day in the window is logged.
 */
export const foodFromCheckIns = (
  days: readonly CheckInDay[],
  config: ScoringConfig = currentScoringConfig,
): ScoringInput['food'] => {
  const logged = lastDays(days, config.windows.foodDays).flatMap((day) =>
    day.goodGroups === null || day.limitGroups === null ? [] : [{ good: day.goodGroups, limit: day.limitGroups }],
  )
  if (logged.length === 0) return undefined
  return {
    loggedDays: logged.length,
    avgGoodGroups: average(logged.map((day) => day.good)),
    avgLimitGroups: average(logged.map((day) => day.limit)),
  }
}

export type AlcoholFromCheckInsOptions = {
  /** "No or rarely". Counts as alcohol-free only when no answered day in the drinks window has a drink. */
  nonDrinker: boolean
}

/**
 * Alcohol input from check-ins, oldest first. Unanswered days are left out, never counted as 0 drinks. After "No or
 * rarely", days with drinks still in the window count as for anyone who drinks (scoring spec 6.8), so changing the
 * answer never gives full points for a week of drinks.
 */
export const alcoholFromCheckIns = (
  days: readonly CheckInDay[],
  { nonDrinker }: AlcoholFromCheckInsOptions,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput['alcohol'] => {
  const answered = lastDays(days, config.windows.drinkDays).flatMap((day) => (day.drinks === null ? [] : [day.drinks]))
  const hasDrinks = answered.some((drinks) => drinks > 0)
  if (nonDrinker && !hasDrinks) return { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 }
  if (answered.length === 0) return undefined
  return {
    nonDrinker: false,
    daysAnswered: answered.length,
    totalDrinks7d: answered.reduce((sum, drinks) => sum + drinks, 0),
    maxDrinksOneDay: Math.max(...answered),
  }
}

/** Mood taps over the mood window (30 days), oldest first. Undefined without any tap. */
export const moodFromCheckIns = (
  days: readonly CheckInDay[],
  config: ScoringConfig = currentScoringConfig,
): ScoringInput['mood'] => {
  const taps = lastDays(days, config.windows.moodDays).flatMap((day) => (day.mood === null ? [] : [day.mood]))
  return taps.length === 0 ? undefined : { taps30d: taps.length, avgMood: average(taps) }
}

export type RestedInput = { restedAnswers: number; avgRested: number }

/** "How rested do you feel?" answers over the last 7 days. Undefined without any answer. */
export const restedFromCheckIns = (
  days: readonly CheckInDay[],
  config: ScoringConfig = currentScoringConfig,
): RestedInput | undefined => {
  const answers = lastDays(days, config.windows.restedNights).flatMap((day) => (day.rested === null ? [] : [day.rested]))
  return answers.length === 0 ? undefined : { restedAnswers: answers.length, avgRested: average(answers) }
}

/** Quit mode: days with "I slipped" in the last 7. Unanswered days count as neither smoke-free nor smoking. */
export const smokingDaysFromCheckIns = (days: readonly CheckInDay[], config: ScoringConfig = currentScoringConfig): number =>
  lastDays(days, config.windows.smokingDays).filter((day) => day.smokeFree === false).length
