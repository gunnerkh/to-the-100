/**
 * Food and drink taxonomy for AI meal logging. The single source is
 * @tothe100/core-ai-extraction (shared with the ai-extract edge function); the food groups mirror
 * scoring spec section 6.2 exactly, and changing them is a scoring change that needs a
 * decisions-log entry.
 */

export {
  confidenceLevels,
  cuisineFileCodes,
  cuisines,
  drinkKinds,
  foodGroups,
  goodGroups,
  imageKinds,
  isOneOf,
  limitGroups,
  taxonomyVersion,
} from '@tothe100/core-ai-extraction'
export type { ConfidenceLevel, Cuisine, DrinkKind, FoodGroup, GoodGroup, ImageKind, LimitGroup } from '@tothe100/core-ai-extraction'
