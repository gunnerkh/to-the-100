import type { ActivityKind, DrinkKind, GoodGroup, LimitGroup, PeopleKind } from '@tothe100/core-ai-extraction'
import type { LabelledOption } from './onboarding'

// Snap or say (docs/design/snap-confirm.md 0.3). Test IDs follow docs/qa/e2e.md: `snap.<screen>.<element>`.

export type SnapLanguage = 'en' | 'az' | 'ja'

// Reading (snap-confirm 2.3): "Still reading" after 5 seconds, "Couldn't read" after 15.
export const snapReading = { slowAfterMs: 5_000, timeoutMs: 15_000 } as const

// Counted AI reads (snap-confirm 6; founder decisions 36 and 37). The server enforces them (ai_log_reserve); the app
// uses them for the limit sheet's text and the fake client. Free: 3 a local day, 6 in any 24 hours. Paid (Plus, the
// free month, family): the fair-use cap of 30 a local day, 60 in any 24 hours.
export const aiLogLimits = { freeDaily: 3, freeRolling24h: 6, paidDaily: 30, paidRolling24h: 60 } as const

// Photos are resized to about 1024 px before upload (architecture 4). Re-encoding drops the metadata.
export const snapPhoto = { maxSidePx: 1024, jpegQuality: 0.7 } as const

// grams = ml × ABV × 0.789 (snap-confirm 5.1, glossary G52). 1 drink = 10 g of pure alcohol.
export const alcoholDensity = 0.789
export const gramsPerDrink = 10

// Fixed strength table in percent (snap-confirm 5.2; labelling guide 3.3). The AI never converts. Chuhai and
// "Something else" default to 5% when the strength wasn't printed or said. All values (verify, Dr. Fatima).
export const drinkStrengthPercent: Record<DrinkKind, number> = {
  water: 0,
  tea: 0,
  coffee: 0,
  milkOrAyran: 0,
  fruitJuice: 0,
  sugaryDrink: 0,
  dietSoftDrink: 0,
  beer: 5,
  wine: 12,
  spirits: 40,
  sake: 15,
  shochu: 25,
  chuhaiOrHighball: 5,
  otherAlcohol: 5,
}

// Local default container when the size wasn't seen or said (snap-confirm 5.2, verify Dr. Fatima).
export const defaultDrinkVolumeMl: Record<SnapLanguage, Partial<Record<DrinkKind, number>>> = {
  en: { beer: 330, wine: 150, spirits: 30, sake: 180, shochu: 50, chuhaiOrHighball: 350, otherAlcohol: 330 },
  az: { beer: 500, wine: 150, spirits: 50, sake: 180, shochu: 50, chuhaiOrHighball: 350, otherAlcohol: 330 },
  ja: { beer: 350, wine: 150, spirits: 30, sake: 180, shochu: 50, chuhaiOrHighball: 350, otherAlcohol: 350 },
}

// Non-alcoholic drinks: a glass. Not scored, shown only on the drink editor.
export const defaultSoftDrinkVolumeMl = 250

// Size chips on the drink editor (snap-confirm 5.3), plus "Other size" with a number pad.
export const drinkSizeOptionsMl: Record<SnapLanguage, Partial<Record<DrinkKind, readonly number[]>>> = {
  en: { beer: [250, 330, 500], wine: [100, 150], spirits: [30, 50], chuhaiOrHighball: [350, 500], otherAlcohol: [250, 330, 500] },
  az: { beer: [250, 500], wine: [100, 150], spirits: [30, 50], chuhaiOrHighball: [350, 500], otherAlcohol: [250, 500] },
  ja: {
    beer: [250, 350, 500],
    wine: [100, 150],
    spirits: [30, 50],
    sake: [80, 180],
    shochu: [50, 100],
    chuhaiOrHighball: [350, 500],
    otherAlcohol: [250, 350, 500],
  },
}

// Kind chips on the drink editor, per app language (JA adds sake, shochu and chuhai).
export const alcoholKindChoices: Record<SnapLanguage, readonly DrinkKind[]> = {
  en: ['beer', 'wine', 'spirits', 'otherAlcohol'],
  az: ['beer', 'wine', 'spirits', 'otherAlcohol'],
  ja: ['beer', 'wine', 'spirits', 'sake', 'shochu', 'chuhaiOrHighball', 'otherAlcohol'],
}

// "Not alcohol" turns the drink into one of these (snap-confirm 5.3).
export const softDrinkChoices: readonly DrinkKind[] = ['water', 'tea', 'coffee', 'fruitJuice', 'sugaryDrink']

export const drinkCountStepper = { min: 1, max: 20 } as const

export const otherSizeStepper = { min: 10, max: 3000, step: 10 } as const

export const activityChoices: readonly ActivityKind[] = ['walk', 'cycling', 'housework', 'gardening', 'swimming', 'strength', 'other']

// Minutes stepper in 5-minute steps, no slider (snap-confirm 4.4).
export const activityMinutesStepper = { min: 5, max: 600, step: 5, start: 30 } as const

export const peopleChoices: readonly PeopleKind[] = ['family', 'friends', 'call']

// The 12 food group chips, in the check-in Food card's order and words (snap-confirm 4.1).
export const snapGoodGroupOptions: readonly LabelledOption<GoodGroup>[] = [
  { value: 'vegetables', labelKey: 'checkIn.food.vegetables', id: 'vegetables' },
  { value: 'fruit', labelKey: 'checkIn.food.fruit', id: 'fruit' },
  { value: 'wholeGrains', labelKey: 'checkIn.food.wholeGrains', id: 'wholeGrains' },
  { value: 'beansLentilsSoy', labelKey: 'checkIn.food.beansSoy', id: 'beansSoy' },
  { value: 'nutsSeeds', labelKey: 'checkIn.food.nutsSeeds', id: 'nutsSeeds' },
  { value: 'fishSeafood', labelKey: 'checkIn.food.fish', id: 'fish' },
  { value: 'healthyOils', labelKey: 'checkIn.food.healthyOils', id: 'healthyOils' },
]

export const snapLimitGroupOptions: readonly LabelledOption<LimitGroup>[] = [
  { value: 'processedMeat', labelKey: 'checkIn.food.processedMeat', id: 'processedMeat' },
  { value: 'sugaryDrinks', labelKey: 'checkIn.food.sugaryDrinks', id: 'sugaryDrinks' },
  { value: 'friedOrFastFood', labelKey: 'checkIn.food.friedFast', id: 'friedFast' },
  { value: 'sweetsPastries', labelKey: 'checkIn.food.sweets', id: 'sweets' },
  { value: 'verySalty', labelKey: 'checkIn.food.verySalty', id: 'verySalty' },
]

export type DishEntry = {
  name: string
  section: 'food' | 'drink'
  goodGroups: readonly GoodGroup[]
  limitGroups: readonly LimitGroup[]
  // Drinks only.
  drinkKind?: DrinkKind
}

const food = (name: string, goodGroups: readonly GoodGroup[], limitGroups: readonly LimitGroup[] = []): DishEntry => ({
  name,
  section: 'food',
  goodGroups,
  limitGroups,
})

const drink = (name: string, drinkKind: DrinkKind, limitGroups: readonly LimitGroup[] = []): DishEntry => ({
  name,
  section: 'drink',
  goodGroups: [],
  limitGroups,
  drinkKind,
})

// The on-phone dish list for "Add an item" (snap-confirm 4.6, PRD F4): everyday dishes per language, mapped to food
// groups with the labelling guide rules. Typing never calls the AI and works offline. DRAFT (Sulaman): Halimat and
// Seima to check the dishes and names, Gunduz the group mapping against the labelling guide; NEEDS NATIVE REVIEW.
export const dishList: Record<SnapLanguage, readonly DishEntry[]> = {
  en: [
    food('Lentil soup', ['beansLentilsSoy', 'vegetables']),
    food('Salad', ['vegetables']),
    food('Salad with olive oil', ['vegetables', 'healthyOils']),
    food('Porridge', ['wholeGrains']),
    food('Wholegrain bread', ['wholeGrains']),
    food('White bread', []),
    food('Apple', ['fruit']),
    food('Banana', ['fruit']),
    food('Grilled fish', ['fishSeafood']),
    food('Nuts', ['nutsSeeds']),
    food('Beans on toast', ['beansLentilsSoy']),
    food('Eggs', []),
    food('Rice', []),
    food('Chicken', []),
    food('Yogurt', []),
    food('Sausage', [], ['processedMeat']),
    food('Ham sandwich', [], ['processedMeat']),
    food('Chips', [], ['friedOrFastFood']),
    food('Burger', [], ['friedOrFastFood']),
    food('Pizza', [], ['friedOrFastFood']),
    food('Cake', [], ['sweetsPastries']),
    food('Biscuits', [], ['sweetsPastries']),
    drink('Tea', 'tea'),
    drink('Coffee', 'coffee'),
    drink('Water', 'water'),
    drink('Orange juice', 'fruitJuice'),
    drink('Cola', 'sugaryDrink', ['sugaryDrinks']),
    drink('Beer', 'beer'),
    drink('Wine', 'wine'),
  ],
  az: [
    food('Mərci şorbası', ['beansLentilsSoy', 'vegetables']),
    food('Dolma', ['vegetables']),
    food('Salat', ['vegetables']),
    food('Göyərti', ['vegetables']),
    // Vegetables only: it's often made with sunflower oil. An oil counts when the dish's name says olive, rapeseed or
    // sesame oil, or when the person adds it (Dr. Fatima, 2 Jan 2027).
    food('Çoban salatı', ['vegetables']),
    food('Plov', []),
    food('Çörək', []),
    food('Qutab', []),
    food('Düşbərə', []),
    food('Kabab', []),
    food('Pendir', []),
    food('Yumurta', []),
    food('Balıq', ['fishSeafood']),
    food('Qoz-fındıq', ['nutsSeeds']),
    food('Meyvə', ['fruit']),
    food('Alma', ['fruit']),
    food('Kolbasa', [], ['processedMeat']),
    // A sweet is sweetsPastries only: the nuts inside don't count as nutsSeeds (labelling guide line 141; Dr. Fatima's
    // review-sprint ruling 4.1, RF-47).
    food('Paxlava', [], ['sweetsPastries']),
    food('Şəkərbura', [], ['sweetsPastries']),
    food('Kartof qızartması', [], ['friedOrFastFood']),
    drink('Çay', 'tea'),
    drink('Ayran', 'milkOrAyran'),
    drink('Su', 'water'),
    drink('Kompot', 'sugaryDrink', ['sugaryDrinks']),
    drink('Pivə', 'beer'),
    drink('Şərab', 'wine'),
    drink('Araq', 'spirits'),
  ],
  ja: [
    food('味噌汁', ['beansLentilsSoy']),
    food('納豆', ['beansLentilsSoy']),
    food('豆腐', ['beansLentilsSoy']),
    food('ご飯', []),
    food('玄米', ['wholeGrains']),
    food('焼き魚', ['fishSeafood']),
    food('刺身', ['fishSeafood']),
    food('サラダ', ['vegetables']),
    food('野菜炒め', ['vegetables']),
    food('おひたし', ['vegetables']),
    food('果物', ['fruit']),
    food('みかん', ['fruit']),
    food('ナッツ', ['nutsSeeds']),
    food('卵焼き', []),
    food('唐揚げ', [], ['friedOrFastFood']),
    food('ラーメン', [], ['verySalty']),
    food('漬物', ['vegetables'], ['verySalty']),
    food('ハム', [], ['processedMeat']),
    food('菓子パン', [], ['sweetsPastries']),
    drink('緑茶', 'tea'),
    drink('コーヒー', 'coffee'),
    drink('水', 'water'),
    drink('ジュース', 'fruitJuice'),
    drink('ビール', 'beer'),
    drink('日本酒', 'sake'),
    drink('焼酎', 'shochu'),
    drink('チューハイ', 'chuhaiOrHighball'),
  ],
}

// At most this many suggestions under the "Type it" field.
export const maxDishSuggestions = 6
