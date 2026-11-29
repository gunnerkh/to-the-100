import { alcoholicDrinkKinds, variableStrengthDrinkKinds, type DrinkDetail, type DrinkKind } from '@tothe100/core-ai-extraction'
import {
  alcoholDensity,
  defaultDrinkVolumeMl,
  defaultSoftDrinkVolumeMl,
  drinkStrengthPercent,
  gramsPerDrink,
  type SnapLanguage,
} from './consts'

// Drinks on the confirm screen (snap-confirm 5). The phone counts drinks from the fixed table; the AI never converts.

export const isAlcoholic = (kind: DrinkKind): boolean => alcoholicDrinkKinds.includes(kind)

export const hasVariableStrength = (kind: DrinkKind): boolean => variableStrengthDrinkKinds.includes(kind)

// The app language without region or pseudo-locale ("en-XA" -> "en").
export const snapLanguageOf = (language: string): SnapLanguage => {
  const base = language.split('-')[0]
  return base === 'az' || base === 'ja' ? base : 'en'
}

// Size per container: what was seen or said, otherwise the local default (snap-confirm 5.2).
export const volumeOf = (drink: DrinkDetail, language: SnapLanguage): number =>
  drink.volumeMl ?? (isAlcoholic(drink.kind) ? (defaultDrinkVolumeMl[language][drink.kind] ?? 330) : defaultSoftDrinkVolumeMl)

export const strengthOf = (drink: DrinkDetail): number =>
  hasVariableStrength(drink.kind) && drink.strengthPercent !== null ? drink.strengthPercent : drinkStrengthPercent[drink.kind]

// grams = ml × ABV × 0.789, for every container. Stored unrounded (snap-confirm 5.1).
export const alcoholGramsOf = (drink: DrinkDetail, language: SnapLanguage): number =>
  isAlcoholic(drink.kind) ? volumeOf(drink, language) * (strengthOf(drink) / 100) * alcoholDensity * drink.count : 0

// Half up to one decimal. The small epsilon keeps 2.45 from becoming 2.4 through binary rounding.
const roundHalfUp = (value: number, decimals: number): number => {
  const factor = 10 ** decimals
  return Math.floor(value * factor + 0.5 + 1e-9) / factor
}

// "about 1.3 drinks": grams ÷ 10, half up to one decimal; within 0.1 of a whole number shows the whole number, so
// the 9.5-9.9 g "1 drink" sizes read "about 1" and never "0.9" (snap-confirm 5.1).
export const displayDrinkCount = (grams: number): number => {
  const count = roundHalfUp(grams / gramsPerDrink, 1)
  const whole = Math.round(count)
  return Math.abs(count - whole) <= 0.1 + 1e-9 ? whole : count
}

// The check-in Drinks answer nearest to the logged grams, half up (2.6 -> 3; daily check-in card C).
export const nearestDrinksAnswer = (grams: number): number => Math.floor(grams / gramsPerDrink + 0.5 + 1e-9)

// Formats the count with the app language's decimal mark (AZ "1,3", EN and JA "1.3").
export const formatDrinkCount = (count: number, language: string): string =>
  new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(count)
