import type { TFunction } from 'i18next'
import type { AlcoholDays, AlcoholMost, AlcoholUsual, DrinkingAnswer, DrinkingQuestion } from '../../onboardingAnswers'

export const alcoholQuestionTitleKeys = {
  days: 'alcoholQuestions.days.title',
  usual: 'alcoholQuestions.usual.title',
  most: 'alcoholQuestions.most.title',
} as const satisfies Record<DrinkingQuestion, string>

const dayValues: readonly AlcoholDays[] = ['lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure']
const usualValues: readonly AlcoholUsual[] = ['upTo1', '2', '3', '4to5', '6plus', 'notSure']

// In the order they are shown.
export const drinkingAnswerValues: Record<DrinkingQuestion, readonly DrinkingAnswer[]> = {
  days: dayValues,
  usual: usualValues,
  most: ['none', ...usualValues],
}

const amountKeys = {
  none: 'alcoholQuestions.answer.none',
  upTo1: 'alcoholQuestions.answer.upTo1',
  '2': 'alcoholQuestions.answer.two',
  '3': 'alcoholQuestions.answer.three',
  '4to5': 'alcoholQuestions.answer.fourTo5',
  '6plus': 'alcoholQuestions.answer.sixPlus',
  notSure: 'common.notSure',
} as const satisfies Record<AlcoholMost, string>

const daysText = (t: TFunction, answer: AlcoholDays, language: string): string => {
  if (answer === 'lessThan1') return t('alcoholQuestions.answer.lessThan1')
  if (answer === 'notSure') return t('common.notSure')
  return new Intl.NumberFormat(language).format(Number(answer))
}

/** The answer in words, on its button and in its row of the Alcohol page. */
export const drinkingAnswerText = (t: TFunction, language: string, question: DrinkingQuestion, answer: DrinkingAnswer): string =>
  question === 'days' ? daysText(t, answer as AlcoholDays, language) : t(amountKeys[answer as AlcoholMost])
