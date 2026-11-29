/**
 * Fixed vocabularies for AI logging. The food groups mirror scoring spec section 6.2 exactly;
 * changing them is a scoring change and needs a decisions-log entry. Every value the model may
 * return is listed here, so the output schemas never contain open-ended categories.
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

export const limitGroups = ['processedMeat', 'sugaryDrinks', 'friedOrFastFood', 'sweetsPastries', 'verySalty'] as const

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

/**
 * Drink kinds whose strength varies enough that the user may pick it (snap-confirm 5.3). For
 * every other kind the strength comes from the fixed table in code, never from the model.
 */
export const variableStrengthDrinkKinds: readonly DrinkKind[] = ['chuhaiOrHighball', 'otherAlcohol']

/** Strength choices on the drink editor (snap-confirm 5.3), in percent alcohol by volume. */
export const drinkStrengthsPercent = [5, 7, 9] as const

export type DrinkStrengthPercent = (typeof drinkStrengthsPercent)[number]

export const alcoholicDrinkKinds: readonly DrinkKind[] = [
  'beer',
  'wine',
  'spirits',
  'sake',
  'shochu',
  'chuhaiOrHighball',
  'otherAlcohol',
]

/** Activity chips on the item editor (snap-confirm 4.4). Minutes only; MET values live in code. */
export const activityKinds = ['walk', 'cycling', 'housework', 'gardening', 'swimming', 'strength', 'other'] as const

export type ActivityKind = (typeof activityKinds)[number]

/** "Time with people" chips (snap-confirm 4.4). */
export const peopleKinds = ['family', 'friends', 'call'] as const

export type PeopleKind = (typeof peopleKinds)[number]

export const itemSections = ['food', 'drink', 'activity', 'people'] as const

export type ItemSection = (typeof itemSections)[number]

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

/** The kinds of AI read the server knows (private.ai_log_attempts.kind). */
export const aiLogKinds = ['meal_photo', 'voice', 'lab_report'] as const

export type AiLogKind = (typeof aiLogKinds)[number]

export const appLocales = ['en', 'az', 'ja'] as const

export type AppLocale = (typeof appLocales)[number]

/** Lab markers read from report text (architecture 7.3). Units are as printed; the phone converts. */
export const labMarkers = ['bpSystolic', 'bpDiastolic', 'hba1c', 'fastingGlucose', 'ldl', 'nonHdl'] as const

export type LabMarker = (typeof labMarkers)[number]

export const labUnits = ['mmHg', 'percent', 'mmolPerMol', 'mgPerDl', 'mmolPerL'] as const

export type LabUnit = (typeof labUnits)[number]

export const labUnitsByMarker: Record<LabMarker, readonly LabUnit[]> = {
  bpSystolic: ['mmHg'],
  bpDiastolic: ['mmHg'],
  hba1c: ['percent', 'mmolPerMol'],
  fastingGlucose: ['mgPerDl', 'mmolPerL'],
  ldl: ['mgPerDl', 'mmolPerL'],
  nonHdl: ['mgPerDl', 'mmolPerL'],
}

export const isOneOf = <T extends string | number>(allowed: readonly T[], value: unknown): value is T =>
  (typeof value === 'string' || typeof value === 'number') && (allowed as readonly (string | number)[]).includes(value)
