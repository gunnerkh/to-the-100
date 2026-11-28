import type { DrinkKind } from './taxonomy'

/**
 * Standard-drink conversion. The model only names the drink kind and an
 * estimated volume; strength and grams of alcohol are always computed here,
 * never by the model (architecture section 7, AI rules).
 */

/** Default alcohol by volume per drink kind (provisional, per-country config later). */
export const defaultAlcoholByVolume: Record<DrinkKind, number> = {
  water: 0,
  tea: 0,
  coffee: 0,
  milkOrAyran: 0,
  fruitJuice: 0,
  sugaryDrink: 0,
  dietSoftDrink: 0,
  beer: 0.05,
  wine: 0.12,
  spirits: 0.4,
  sake: 0.15,
  shochu: 0.25,
  chuhaiOrHighball: 0.07,
  otherAlcohol: 0.12,
}

const ethanolGramsPerMl = 0.789

/** Scoring spec section 6.8: one standard drink is 10 g of pure alcohol. */
export const gramsPerStandardDrink = 10

export const isAlcoholic = (kind: DrinkKind): boolean => defaultAlcoholByVolume[kind] > 0

export const toStandardDrinks = (kind: DrinkKind, volumeMl: number): number =>
  (volumeMl * defaultAlcoholByVolume[kind] * ethanolGramsPerMl) / gramsPerStandardDrink
