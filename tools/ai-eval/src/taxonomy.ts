/**
 * Food and drink taxonomy for AI meal logging. The food groups mirror scoring
 * spec section 6.2 exactly; changing them is a scoring change and needs a
 * decisions-log entry.
 */

export const taxonomyVersion = 'scoring-spec-v1-6.2'

export const goodGroups = [
  'vegetables',
  'fruit',
  'wholeGrains',
  'beansLentilsSoy',
  'nutsSeeds',
  'fishSeafood',
  'healthyOils',
] as const

export type GoodGroup = (typeof goodGroups)[number]

export const limitGroups = [
  'processedMeat',
  'sugaryDrinks',
  'friedOrFastFood',
  'sweetsPastries',
  'verySalty',
] as const

export type LimitGroup = (typeof limitGroups)[number]

export type FoodGroup = GoodGroup | LimitGroup

export const foodGroups: readonly FoodGroup[] = [...goodGroups, ...limitGroups]

export const drinkKinds = [
  'water',
  'tea',
  'coffee',
  'milkOrAyran',
  'fruitJuice',
  'sugaryDrink',
  'dietSoftDrink',
  'beer',
  'wine',
  'spirits',
  'sake',
  'shochu',
  'chuhaiOrHighball',
  'otherAlcohol',
] as const

export type DrinkKind = (typeof drinkKinds)[number]

export const imageKinds = ['meal', 'drinkOnly', 'notFood'] as const

export type ImageKind = (typeof imageKinds)[number]

export const confidenceLevels = ['low', 'medium', 'high'] as const

export type ConfidenceLevel = (typeof confidenceLevels)[number]

export const cuisines = ['azerbaijani', 'japanese', 'international'] as const

export type Cuisine = (typeof cuisines)[number]

/** Prefix used in item ids and image file names (labelling guide section 8). */
export const cuisineFileCodes: Record<Cuisine, string> = {
  azerbaijani: 'az',
  japanese: 'ja',
  international: 'intl',
}

export const isOneOf = <T extends string>(allowed: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value)
