import { allowsAlcoholFreeDay, drinkingOf, needsCautionForDrinking } from './drinking'
import { emptyAnswers, emptyDrinking, parseAnswers, serializeAnswers, type AlcoholAnswer, type DrinkingAnswers, type Sex } from './onboardingAnswers'

// The rules of compliance/alcohol-questions-2026-12-27.md 2 and 3.
const light: DrinkingAnswers = { days: '2', usual: '2', most: '3' }
const drinker = (drinking: Partial<DrinkingAnswers> = {}, sex: Sex | null = 'male', alcohol: AlcoholAnswer | null = 'yes') => ({
  ...emptyAnswers,
  alcohol,
  drinking: { ...light, ...drinking },
  profile: { ...emptyAnswers.profile, sex },
})

describe('the safety note and "An alcohol-free day" after our three questions', () => {
  it.each<[string, Partial<DrinkingAnswers>, { note: boolean; offered: boolean }]>([
    ['2 days, 2 drinks, 3 at most', {}, { note: false, offered: true }],
    ['less than 1 day, 1 drink or less, none in 4 weeks', { days: 'lessThan1', usual: 'upTo1', most: 'none' }, { note: false, offered: true }],
    ['5 days', { days: '5' }, { note: false, offered: true }],
    ['6 days', { days: '6' }, { note: true, offered: false }],
    ['7 days', { days: '7' }, { note: true, offered: false }],
    ['"Not sure" on days', { days: 'notSure' }, { note: false, offered: false }],
    ['"Not sure" on a usual day', { usual: 'notSure' }, { note: false, offered: false }],
    ['"Not sure" on the most', { most: 'notSure' }, { note: false, offered: false }],
    ['no answer on days', { days: null }, { note: false, offered: false }],
    ['no answer on a usual day', { usual: null }, { note: false, offered: false }],
    ['no answer on the most', { most: null }, { note: false, offered: false }],
    ['someone who said "Yes" before these questions', emptyDrinking, { note: false, offered: false }],
    ['6 days and nothing else', { ...emptyDrinking, days: '6' }, { note: true, offered: false }],
  ])('%s', (_name, drinking, { note, offered }) => {
    expect(needsCautionForDrinking(drinker(drinking))).toBe(note)
    expect(allowsAlcoholFreeDay(drinker(drinking))).toBe(offered)
  })

  it.each<[Sex | null, { four: boolean; six: boolean }]>([
    ['male', { four: false, six: true }],
    ['female', { four: true, six: true }],
    ['unspecified', { four: true, six: true }],
    [null, { four: true, six: true }],
  ])('a heavy day for %s, on a usual day or as the most', (sex, { four, six }) => {
    for (const question of ['usual', 'most'] as const) {
      expect(needsCautionForDrinking(drinker({ [question]: '3' }, sex))).toBe(false)
      expect(needsCautionForDrinking(drinker({ [question]: '4to5' }, sex))).toBe(four)
      expect(needsCautionForDrinking(drinker({ [question]: '6plus' }, sex))).toBe(six)
      expect(allowsAlcoholFreeDay(drinker({ [question]: '4to5' }, sex))).toBe(!four)
    }
  })

  it.each(['noOrRarely', null] as const)('with the alcohol answer %s nothing counts, also when it is still saved', (alcohol) => {
    const late = drinker({ days: '6', most: '6plus' }, 'female', alcohol)
    expect(drinkingOf(late)).toEqual(emptyDrinking)
    expect(needsCautionForDrinking(late)).toBe(false)
  })
})

it('the answers are read back, and a document from before them has none', () => {
  const saved = drinker({ days: 'notSure' })
  expect(parseAnswers(serializeAnswers(saved)).drinking).toEqual({ ...light, days: 'notSure' })
  const { drinking: _drinking, ...older } = saved
  expect(parseAnswers(JSON.stringify(older)).drinking).toEqual(emptyDrinking)
})
