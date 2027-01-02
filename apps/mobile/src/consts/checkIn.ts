import type { ExtraType, GoodGroup, LimitGroup, MoodTag, SleepTimes } from '../checkInAnswers'
import type { LabelledOption } from './onboarding'

// Test IDs follow docs/qa/e2e.md: `checkIn.<card>.<element>`. `id` is the camelCase meaning, never the label, and
// matches Malik's proposed IDs (apps/e2e/src/checkInTestIds.ts on i18n-health-word-checks). `value` is the stored
// chip ID (tools/ai-eval/src/taxonomy.ts, scoring spec 6.2).

export const goodGroupOptions: readonly LabelledOption<GoodGroup>[] = [
  { value: 'vegetables', labelKey: 'checkIn.food.vegetables', id: 'vegetables' },
  { value: 'fruit', labelKey: 'checkIn.food.fruit', id: 'fruit' },
  { value: 'wholeGrains', labelKey: 'checkIn.food.wholeGrains', id: 'wholeGrains' },
  { value: 'beansLentilsSoy', labelKey: 'checkIn.food.beansSoy', id: 'beansSoy' },
  { value: 'nutsSeeds', labelKey: 'checkIn.food.nutsSeeds', id: 'nutsSeeds' },
  { value: 'fishSeafood', labelKey: 'checkIn.food.fish', id: 'fish' },
  { value: 'healthyOils', labelKey: 'checkIn.food.healthyOils', id: 'healthyOils' },
]

export const limitGroupOptions: readonly LabelledOption<LimitGroup>[] = [
  { value: 'processedMeat', labelKey: 'checkIn.food.processedMeat', id: 'processedMeat' },
  { value: 'sugaryDrinks', labelKey: 'checkIn.food.sugaryDrinks', id: 'sugaryDrinks' },
  { value: 'friedOrFastFood', labelKey: 'checkIn.food.friedFast', id: 'friedFast' },
  { value: 'sweetsPastries', labelKey: 'checkIn.food.sweets', id: 'sweets' },
  { value: 'verySalty', labelKey: 'checkIn.food.verySalty', id: 'verySalty' },
]

export const moodTagOptions: readonly LabelledOption<MoodTag>[] = [
  { value: 'work', labelKey: 'checkIn.mood.work', id: 'work' },
  { value: 'sleep', labelKey: 'checkIn.mood.sleep', id: 'sleep' },
  { value: 'family', labelKey: 'checkIn.mood.family', id: 'family' },
  { value: 'health', labelKey: 'checkIn.mood.health', id: 'health' },
  { value: 'money', labelKey: 'checkIn.mood.money', id: 'money' },
  { value: 'other', labelKey: 'checkIn.mood.other', id: 'other' },
]

// In this order in the check-in and among the badges. The app never suggests one, or says what counts (decision 109).
export const extraOptions: readonly LabelledOption<ExtraType>[] = [
  { value: 'waterGoal', labelKey: 'checkIn.extras.water', id: 'waterGoal' },
  { value: 'sunscreen', labelKey: 'checkIn.extras.sunscreen', id: 'sunscreen' },
  { value: 'timeOutdoors', labelKey: 'checkIn.extras.outdoors', id: 'timeOutdoors' },
  { value: 'sauna', labelKey: 'checkIn.extras.sauna', id: 'sauna' },
  { value: 'mindfulMinutes', labelKey: 'checkIn.extras.mindful', id: 'mindfulMinutes' },
  { value: 'hobby', labelKey: 'checkIn.extras.hobby', id: 'hobby' },
  { value: 'adventure', labelKey: 'checkIn.extras.adventures', id: 'adventure' },
]

// Rested scale (glossary G85). The middle face shares "Okay" with mood face 3 on purpose.
export const restedFaceOptions: readonly LabelledOption<1 | 2 | 3 | 4 | 5>[] = [
  { value: 1, labelKey: 'checkIn.sleep.rested1', id: '1' },
  { value: 2, labelKey: 'checkIn.sleep.rested2', id: '2' },
  { value: 3, labelKey: 'checkIn.sleep.rested3', id: '3' },
  { value: 4, labelKey: 'checkIn.sleep.rested4', id: '4' },
  { value: 5, labelKey: 'checkIn.sleep.rested5', id: '5' },
]

// The five answer faces, as drawn (Morning Garden).
export const faceSize = 44

// Card A suggestion, never stored until "Yes". TODO(Halimat, Hirao): the user's usual times once they are known.
export const defaultSleepTimes: SleepTimes = { fellAsleep: 23 * 60 + 30, wokeUp: 7 * 60 }

// "Change" opens two time steppers in 15-minute steps (no sliders, design README 3).
export const sleepTimeStepMinutes = 15
export const lastMinuteOfDay = 24 * 60 - sleepTimeStepMinutes

// From 150% text the faces become a vertical list of 56 pt buttons; from 200% two-answer rows stack full width.
export const largeTextFontScale = 1.5
export const largestTextFontScale = 2
export const largeFaceButtonHeight = 56

// How long a toast stays before it goes by itself.
export const toastDurationMs = 4000
// "That wasn't saved…" is longer, and it isn't good news (design README 7.1).
export const notSavedToastDurationMs = 10_000
// Until the page under the closed one has the screen reader's focus: its title would cut the message off.
export const notSavedToastReadDelayMs = 1000

// Card C: "3 or more" opens a stepper from 3 to 20 (daily check-in 1.0). The record allows up to 50.
export const checkInDrinksStepper = { start: 3, max: 20 } as const
