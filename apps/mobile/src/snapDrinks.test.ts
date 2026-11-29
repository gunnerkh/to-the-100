import type { DrinkDetail } from '@tothe100/core-ai-extraction'
import { alcoholGramsOf, displayDrinkCount, formatDrinkCount, nearestDrinksAnswer, snapLanguageOf, volumeOf } from './snapDrinks'

const drink = (change: Partial<DrinkDetail>): DrinkDetail => ({ kind: 'beer', volumeMl: null, count: 1, strengthPercent: null, ...change })

// snap-confirm 5.1, 5.2 and test cases 8 and 9.
describe('drink count from the fixed 10 g table', () => {
  it('"Two beers" in English: 330 ml each, about 2.6 drinks', () => {
    const twoBeers = drink({ count: 2 })
    expect(volumeOf(twoBeers, 'en')).toBe(330)
    expect(displayDrinkCount(alcoholGramsOf(twoBeers, 'en'))).toBe(2.6)
  })

  it('changing the size to 500 ml gives about 4 (39.5 g)', () => {
    const grams = alcoholGramsOf(drink({ count: 2, volumeMl: 500 }), 'en')
    expect(grams).toBeCloseTo(39.45, 2)
    expect(displayDrinkCount(grams)).toBe(4)
  })

  it('a single spirits shot (30 ml at 40%, 9.5 g) is "about 1", never 0.9', () => {
    const grams = alcoholGramsOf(drink({ kind: 'spirits', volumeMl: 30 }), 'en')
    expect(grams).toBeCloseTo(9.47, 2)
    expect(displayDrinkCount(grams)).toBe(1)
  })

  it('chuhai 350 ml at 9% (Japanese): about 2.5', () => {
    expect(displayDrinkCount(alcoholGramsOf(drink({ kind: 'chuhaiOrHighball', volumeMl: 350, strengthPercent: 9 }), 'ja'))).toBe(2.5)
  })

  it('chuhai without a strength uses 5%: about 1.4', () => {
    expect(displayDrinkCount(alcoholGramsOf(drink({ kind: 'chuhaiOrHighball' }), 'ja'))).toBe(1.4)
  })

  it('uses the local default container: AZ 0.5 l beer about 2, JA 350 ml can about 1.4, sake 1 gō about 2', () => {
    expect(displayDrinkCount(alcoholGramsOf(drink({}), 'az'))).toBe(2)
    expect(displayDrinkCount(alcoholGramsOf(drink({}), 'ja'))).toBe(1.4)
    expect(displayDrinkCount(alcoholGramsOf(drink({ kind: 'sake' }), 'ja'))).toBe(2)
    expect(displayDrinkCount(alcoholGramsOf(drink({ kind: 'spirits' }), 'az'))).toBe(1.6)
  })

  it('ignores a strength for fixed-strength kinds and counts soft drinks as 0 g', () => {
    expect(alcoholGramsOf(drink({ strengthPercent: 9, volumeMl: 250 }), 'en')).toBeCloseTo(9.86, 2)
    expect(alcoholGramsOf(drink({ kind: 'sugaryDrink', volumeMl: 330 }), 'en')).toBe(0)
  })

  it('pre-selects the nearest check-in answer, half up (2.6 -> 3, 1.3 -> 1)', () => {
    expect(nearestDrinksAnswer(26.04)).toBe(3)
    expect(nearestDrinksAnswer(13.02)).toBe(1)
    expect(nearestDrinksAnswer(25)).toBe(3)
    expect(nearestDrinksAnswer(0)).toBe(0)
  })

  it('formats with the language decimal mark', () => {
    expect(formatDrinkCount(1.3, 'az')).toBe('1,3')
    expect(formatDrinkCount(1.3, 'en')).toBe('1.3')
    expect(formatDrinkCount(2, 'ja')).toBe('2')
  })

  it('maps the app language to the drink table language', () => {
    expect(snapLanguageOf('en-XA')).toBe('en')
    expect(snapLanguageOf('az')).toBe('az')
    expect(snapLanguageOf('ja-JP')).toBe('ja')
    expect(snapLanguageOf('de')).toBe('en')
  })
})
