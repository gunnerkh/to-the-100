import { createI18n } from '@tothe100/core-i18n'
import type { DrinkingQuestion } from '../../onboardingAnswers'
import { drinkingAnswerText, givenDrinkingAnswer } from './answers'

const { t } = createI18n({ language: 'en' })

it('the same value reads as days or as drinks, by its question', () => {
  expect(drinkingAnswerText(t, 'en', { question: 'days', answer: '2' })).toBe('2')
  expect(drinkingAnswerText(t, 'en', { question: 'usual', answer: '2' })).toBe('2 drinks')
})

it('a saved answer comes with its own question', () => {
  const drinking = { days: '6', usual: null, most: 'none' } as const
  expect(givenDrinkingAnswer(drinking, 'days')).toEqual({ question: 'days', answer: '6' })
  expect(givenDrinkingAnswer(drinking, 'usual')).toBeNull()
  expect(givenDrinkingAnswer(drinking, 'most')).toEqual({ question: 'most', answer: 'none' })
})

// Only the type check reads this: each line must be an error.
export const wrongPairs = (question: DrinkingQuestion) => [
  // @ts-expect-error 6 days isn't an amount
  drinkingAnswerText(t, 'en', { question: 'usual', answer: '6' }),
  // @ts-expect-error "None" is only an answer to the third question
  drinkingAnswerText(t, 'en', { question: 'usual', answer: 'none' }),
  // @ts-expect-error a question that may be any of the three doesn't go with a days answer
  drinkingAnswerText(t, 'en', { question, answer: '6' }),
]
