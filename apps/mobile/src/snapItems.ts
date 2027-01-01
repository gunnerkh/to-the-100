import type {
  ActivityDetail,
  DrinkDetail,
  GoodGroup,
  ItemSection,
  LimitGroup,
  NotSureReason,
  PeopleDetail,
  PresentedItem,
} from '@tothe100/core-ai-extraction'
import type { FoodDayLog } from '@tothe100/platform-storage'
import type { AnswersPatch, DayAnswers } from './checkInAnswers'
import { dishList, maxDishSuggestions, type DishEntry, type SnapLanguage } from './consts'
import type { AlcoholAnswer } from './onboardingAnswers'
import { alcoholGramsOf, isAlcoholic, nearestDrinksAnswer } from './snapDrinks'

// The confirm screen's list (snap-confirm 3-4). Nothing here is saved until "Looks right" (rule 1).

export type SnapSource = 'photo' | 'voice'

export type SnapItem = {
  id: string
  section: ItemSection
  name: string
  goodGroups: readonly GoodGroup[]
  limitGroups: readonly LimitGroup[]
  drink: DrinkDetail | null
  activity: ActivityDetail | null
  people: PeopleDetail | null
  // Dashed border and "Not sure · check this" (snap-confirm 4.3). Cleared by "Done" in the editor.
  notSure: boolean
  notSureReason: NotSureReason | null
  // Removed items stay in place as "… removed · Undo" until the screen closes (snap-confirm 4.5).
  removed: boolean
}

export const sectionOrder: readonly ItemSection[] = ['food', 'drink', 'activity', 'people']

// "Not sure" items first inside each section, then the AI's order (snap-confirm 3). Sorting is stable.
export const toSnapItems = (items: readonly PresentedItem[], newId: () => string): SnapItem[] => {
  const ordered = [...items].sort((a, b) => Number(b.notSure) - Number(a.notSure))
  return ordered.map((item) => ({
    id: newId(),
    section: item.section,
    name: item.name,
    goodGroups: item.goodGroups,
    limitGroups: item.limitGroups,
    drink: item.drink,
    activity: item.activity,
    people: item.people,
    notSure: item.notSure,
    notSureReason: item.notSureReason,
    removed: false,
  }))
}

// The kinds of item the app can store. Until step 3c an activity and time with people have no table, so they are not
// offered or listed. In 3c: add 'activity' and 'people' here, store them in `confirm` (useMealLogs), count them in
// `hasSomethingToSave`, bring the voice texts back (`snap.voice`), and remove `snap.leftOut` with the `leftOut` failure.
const savedSections: readonly ItemSection[] = ['food', 'drink']

export const canSaveSection = (section: ItemSection): boolean => savedSections.includes(section)

export type SnapSection = { section: ItemSection; items: SnapItem[] }

// Only sections that have items, in the fixed order. Removed rows keep their place.
export const sectionsOf = (items: readonly SnapItem[]): SnapSection[] =>
  sectionOrder
    .map((section) => ({ section, items: items.filter((item) => item.section === section) }))
    .filter((group) => group.items.length > 0)

export const liveItems = (items: readonly SnapItem[]): SnapItem[] => items.filter((item) => !item.removed)

// "1 item to check" (snap-confirm 3, item 3).
export const itemsToCheck = (items: readonly SnapItem[]): number => liveItems(items).filter((item) => item.notSure).length

export const replaceItem = (items: readonly SnapItem[], next: SnapItem): SnapItem[] =>
  items.map((item) => (item.id === next.id ? next : item))

export const setRemoved = (items: readonly SnapItem[], id: string, removed: boolean): SnapItem[] =>
  items.map((item) => (item.id === id ? { ...item, removed } : item))

// "Done" in the editor: the change is kept and the item loses its "Not sure" mark (snap-confirm 4.4).
export const confirmEdit = (item: SnapItem): SnapItem => ({ ...item, notSure: false, notSureReason: null })

// The confirm screen's title (snap-confirm 3, item 1).
export const titleKeyFor = (source: SnapSource, imageKind: 'meal' | 'drinkOnly' | 'notFood') => {
  if (source === 'voice') return 'snap.title.voice' as const
  return imageKind === 'drinkOnly' ? ('snap.title.drink' as const) : ('snap.title.meal' as const)
}

// ---- Adding by hand (snap-confirm 4.6). Never calls the AI. ---------------------------------------------------

const normalise = (text: string): string => text.trim().toLocaleLowerCase()

export const suggestDishes = (query: string, language: SnapLanguage, section: 'food' | 'drink', offersAlcohol = true): DishEntry[] => {
  const typed = normalise(query)
  if (typed.length === 0) return []
  const dishes = dishList[language].filter((dish) => dish.section === section && (offersAlcohol || !dish.drinkKind || !isAlcoholic(dish.drinkKind)))
  const starts = dishes.filter((dish) => normalise(dish.name).startsWith(typed))
  const contains = dishes.filter((dish) => !starts.includes(dish) && normalise(dish.name).includes(typed))
  return [...starts, ...contains].slice(0, maxDishSuggestions)
}

export const itemFromDish = (dish: DishEntry, id: string): SnapItem => ({
  id,
  section: dish.section,
  name: dish.name,
  goodGroups: dish.goodGroups,
  limitGroups: dish.limitGroups,
  drink: dish.drinkKind ? { kind: dish.drinkKind, volumeMl: null, count: 1, strengthPercent: null } : null,
  activity: null,
  people: null,
  notSure: false,
  notSureReason: null,
  removed: false,
})

export const blankItem = (section: ItemSection, id: string, name = ''): SnapItem => ({
  id,
  section,
  name,
  goodGroups: [],
  limitGroups: [],
  drink: section === 'drink' ? { kind: 'beer', volumeMl: null, count: 1, strengthPercent: null } : null,
  activity: section === 'activity' ? { kind: 'walk', minutes: null } : null,
  people: section === 'people' ? { kind: 'family' } : null,
  notSure: false,
  notSureReason: null,
  removed: false,
})

// ---- Saving ("Looks right") -------------------------------------------------------------------------------

export type ConfirmedLog = FoodDayLog & {
  // True when at least one alcoholic drink is in the log (0 g included), so the Alcohol answer is touched.
  hasAlcohol: boolean
}

const union = <Group extends string>(...lists: readonly (readonly Group[])[]): Group[] => [...new Set(lists.flat())]

// Whether there is anything to store: water or a food in no group gives nothing.
export const hasSomethingToSave = (log: ConfirmedLog): boolean => log.goodGroups.length > 0 || log.limitGroups.length > 0 || log.hasAlcohol

// The day's food groups are the union of the confirmed items' groups (snap-confirm 9). Drinks only add
// "Sugary drinks"; activity and people carry no groups.
export const confirmedLogOf = (items: readonly SnapItem[], source: SnapSource, language: SnapLanguage): ConfirmedLog => {
  const live = liveItems(items)
  const food = live.filter((item) => item.section === 'food')
  const drinks = live.filter((item) => item.section === 'drink')
  const alcoholic = drinks.filter((item) => item.drink && isAlcoholic(item.drink.kind))
  return {
    goodGroups: union(...food.map((item) => item.goodGroups)),
    limitGroups: union(...food.map((item) => item.limitGroups), ...drinks.map((item) => item.limitGroups)),
    alcoholGrams: alcoholic.reduce((sum, item) => sum + (item.drink ? alcoholGramsOf(item.drink, language) : 0), 0),
    source,
    hasAlcohol: alcoholic.length > 0,
  }
}

// The check-in `drinks` column allows 0-50.
const maxDrinksAnswer = 50

/** The drinks answer for a day's logged grams of alcohol. */
export const drinksAnswerFor = (grams: number): number => Math.min(maxDrinksAnswer, nearestDrinksAnswer(grams))

// Whether a confirmed log fills in the day's drinks answer. After "No or rarely" only a log with alcohol above 0 g, also on
// a day with an older drink: a 0% beer must not become an answer to a question the person isn't asked (Dr. Fatima, RF-211).
export const fillsDrinksAnswer = (alcohol: AlcoholAnswer | null, logGrams: number): boolean =>
  alcohol === 'yes' || (alcohol === 'noOrRarely' && logGrams > 0)

export type CheckInMerge = {
  log: ConfirmedLog
  // Grams from the day's earlier confirmed logs, before this one.
  previousGrams: number
  // The health agreement is on and `fillsDrinksAnswer` says so. Otherwise no drinks answer is written.
  writesDrinks: boolean
}

// What a confirmed log writes into the day's check-in (daily check-in card C and D; snap-confirm 5.4 and 14):
// - logged good groups switch those chips on ("None of these" gives way to them);
// - a logged limit group switches question 2 to "Yes" with that chip on; a log without limit groups leaves
//   question 2 alone (a photo of lunch says nothing about the rest of the day);
// - confirmed drinks set the Drinks answer to the nearest answer for the day's logged total, unless the user
//   answered the card themselves, also with the same number: the card answer wins (RF-212).
export const checkInPatchFor = (answers: DayAnswers, { log, previousGrams, writesDrinks }: CheckInMerge): AnswersPatch => {
  const patch: AnswersPatch = {}
  if (log.goodGroups.length > 0) patch.goodGroups = union(answers.goodGroups ?? [], log.goodGroups)
  if (log.limitGroups.length > 0) {
    patch.limitAnswer = true
    patch.limitGroups = union(answers.limitAnswer === true ? (answers.limitGroups ?? []) : [], log.limitGroups)
  }
  if (writesDrinks && log.hasAlcohol) {
    const isUntouched = answers.drinks === null || answers.drinksFromLog === true
    if (isUntouched) patch.drinks = drinksAnswerFor(previousGrams + log.alcoholGrams)
  }
  return patch
}
