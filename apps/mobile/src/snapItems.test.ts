import type { PresentedItem } from '@tothe100/core-ai-extraction'
import { emptyAnswers } from './checkInAnswers'
import { dishList } from './consts'
import {
  checkInPatchFor,
  confirmedLogOf,
  fillsDrinksAnswer,
  confirmEdit,
  itemsToCheck,
  sectionsOf,
  setRemoved,
  suggestDishes,
  titleKeyFor,
  toSnapItems,
  type SnapItem,
} from './snapItems'

const presented = (change: Partial<PresentedItem>): PresentedItem => ({
  section: 'food',
  name: 'Item',
  goodGroups: [],
  limitGroups: [],
  drink: null,
  activity: null,
  people: null,
  confidence: 0.9,
  notSure: false,
  notSureReason: null,
  ...change,
})

let ids = 0
const newId = () => `i${(ids += 1)}`

const lunch = (): SnapItem[] =>
  toSnapItems(
    [
      presented({ name: 'Lentil soup', goodGroups: ['beansLentilsSoy', 'vegetables'] }),
      presented({ name: 'Bread', confidence: 0.55, notSure: true, notSureReason: 'lowConfidence' }),
      presented({
        section: 'drink',
        name: 'Cola',
        limitGroups: ['sugaryDrinks'],
        drink: { kind: 'sugaryDrink', volumeMl: 330, count: 1, strengthPercent: null },
      }),
      presented({ section: 'drink', name: 'Beer', drink: { kind: 'beer', volumeMl: null, count: 2, strengthPercent: null }, notSure: true, notSureReason: 'sizeUnknown' }),
    ],
    newId,
  )

beforeEach(() => {
  ids = 0
})

describe('the confirm list', () => {
  it('puts "Not sure" items first inside each section, then the AI order (snap-confirm 3)', () => {
    const sections = sectionsOf(lunch())
    expect(sections.map((section) => section.section)).toEqual(['food', 'drink'])
    expect(sections[0]?.items.map((item) => item.name)).toEqual(['Bread', 'Lentil soup'])
    expect(sections[1]?.items.map((item) => item.name)).toEqual(['Beer', 'Cola'])
  })

  it('counts the items to check, without removed ones', () => {
    const items = lunch()
    expect(itemsToCheck(items)).toBe(2)
    const bread = items.find((item) => item.name === 'Bread')
    expect(itemsToCheck(setRemoved(items, bread?.id ?? '', true))).toBe(1)
  })

  it('"Done" in the editor clears the "Not sure" mark', () => {
    const bread = lunch().find((item) => item.name === 'Bread')
    expect(bread && confirmEdit(bread)).toMatchObject({ notSure: false, notSureReason: null })
  })

  it('titles: "Your meal", "Your drink" for a drink-only photo, "What you told us" for voice', () => {
    expect(titleKeyFor('photo', 'meal')).toBe('snap.title.meal')
    expect(titleKeyFor('photo', 'drinkOnly')).toBe('snap.title.drink')
    expect(titleKeyFor('voice', 'meal')).toBe('snap.title.voice')
  })
})

describe('what "Looks right" saves', () => {
  it('joins the groups of the items left, adds sugary drinks and counts grams of alcohol', () => {
    const log = confirmedLogOf(lunch(), 'photo', 'en')
    expect(log.goodGroups).toEqual(['beansLentilsSoy', 'vegetables'])
    expect(log.limitGroups).toEqual(['sugaryDrinks'])
    expect(log.alcoholGrams).toBeCloseTo(26.04, 2)
    expect(log.hasAlcohol).toBe(true)
  })

  it('leaves removed items out', () => {
    const items = lunch()
    const withoutSoup = setRemoved(items, items.find((item) => item.name === 'Lentil soup')?.id ?? '', true)
    expect(confirmedLogOf(withoutSoup, 'photo', 'en').goodGroups).toEqual([])
  })

  it('switches the logged chips on; "None of these" gives way to them', () => {
    const log = confirmedLogOf(lunch(), 'photo', 'en')
    expect(checkInPatchFor({ ...emptyAnswers, goodGroups: [] }, { log, previousGrams: 0, writesDrinks: false }).goodGroups).toEqual([
      'beansLentilsSoy',
      'vegetables',
    ])
    expect(
      checkInPatchFor({ ...emptyAnswers, goodGroups: ['fruit'] }, { log, previousGrams: 0, writesDrinks: false }).goodGroups,
    ).toEqual(['fruit', 'beansLentilsSoy', 'vegetables'])
  })

  it('a logged limit group switches question 2 to "Yes", even after "No"', () => {
    const log = confirmedLogOf(lunch(), 'photo', 'en')
    expect(checkInPatchFor({ ...emptyAnswers, limitAnswer: false }, { log, previousGrams: 0, writesDrinks: false })).toMatchObject({
      limitAnswer: true,
      limitGroups: ['sugaryDrinks'],
    })
  })

  it('a log without limit groups never answers question 2 (a photo of lunch says nothing about the rest of the day)', () => {
    const items = toSnapItems([presented({ name: 'Salad', goodGroups: ['vegetables'] })], newId)
    const patch = checkInPatchFor(emptyAnswers, { log: confirmedLogOf(items, 'photo', 'en'), previousGrams: 0, writesDrinks: true })
    expect(patch).toEqual({ goodGroups: ['vegetables'] })
  })

  it('drinks fill the Alcohol answer with the nearest answer, only for a drinker with consent', () => {
    const log = confirmedLogOf(lunch(), 'photo', 'en')
    expect(checkInPatchFor(emptyAnswers, { log, previousGrams: 0, writesDrinks: true }).drinks).toBe(3)
    expect(checkInPatchFor(emptyAnswers, { log, previousGrams: 0, writesDrinks: false }).drinks).toBeUndefined()
  })

  it('after "No or rarely" only alcohol above 0 g fills it; a skipped question never does', () => {
    expect(fillsDrinksAnswer('yes', 0)).toBe(true)
    expect(fillsDrinksAnswer('noOrRarely', 13)).toBe(true)
    expect(fillsDrinksAnswer('noOrRarely', 0)).toBe(false)
    expect(fillsDrinksAnswer(null, 13)).toBe(false)
  })

  it('a later log adds to the day total; an answer the user changed wins', () => {
    const log = confirmedLogOf(lunch(), 'voice', 'en')
    // Earlier log of 13 g pre-selected 1; this log brings the day to 39 g -> 4.
    expect(checkInPatchFor({ ...emptyAnswers, drinks: 1, drinksFromLog: true }, { log, previousGrams: 13.02, writesDrinks: true }).drinks).toBe(4)
    // The user changed the card to 2 after the earlier log: their answer stays.
    expect(checkInPatchFor({ ...emptyAnswers, drinks: 2 }, { log, previousGrams: 13.02, writesDrinks: true }).drinks).toBeUndefined()
    // The same number, tapped by the user, stays too (RF-212).
    expect(checkInPatchFor({ ...emptyAnswers, drinks: 1 }, { log, previousGrams: 13.02, writesDrinks: true }).drinks).toBeUndefined()
    // "None" answered by hand before any log also stays.
    expect(checkInPatchFor({ ...emptyAnswers, drinks: 0 }, { log, previousGrams: 0, writesDrinks: true }).drinks).toBeUndefined()
  })
})

describe('the on-phone dish list', () => {
  it('suggests dishes that start with the typed text first, per language', () => {
    expect(suggestDishes('sal', 'en', 'food').map((dish) => dish.name)).toEqual(['Salad', 'Salad with olive oil'])
    expect(suggestDishes('dol', 'az', 'food')[0]).toMatchObject({ name: 'Dolma', goodGroups: ['vegetables'] })
    expect(suggestDishes('味噌', 'ja', 'food')[0]).toMatchObject({ name: '味噌汁', goodGroups: ['beansLentilsSoy'] })
    expect(suggestDishes('tea', 'en', 'drink')[0]).toMatchObject({ name: 'Tea', drinkKind: 'tea' })
    expect(suggestDishes('', 'en', 'food')).toEqual([])
  })

  // RF-47 (Dr. Fatima's ruling 4.1; labelling guide line 141): a sweet takes sweetsPastries only, in every language, so
  // nuts or fruit inside it never raise the Food score.
  it('no dish mapped to sweetsPastries also carries a good group, in any language', () => {
    const sweetsWithGoodGroups = Object.entries(dishList).flatMap(([language, dishes]) =>
      dishes.filter((dish) => dish.limitGroups.includes('sweetsPastries') && dish.goodGroups.length > 0).map((dish) => `${language}: ${dish.name}`),
    )
    expect(sweetsWithGoodGroups).toEqual([])
  })

  it('Paxlava and Şəkərbura are sweetsPastries only', () => {
    for (const name of ['Paxlava', 'Şəkərbura']) {
      expect(dishList.az.find((dish) => dish.name === name)).toMatchObject({ goodGroups: [], limitGroups: ['sweetsPastries'] })
    }
  })
})
