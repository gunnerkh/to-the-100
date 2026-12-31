import type { TFunction } from 'i18next'
import type { AlcoholDays, AlcoholMost, AlcoholUsual, DrinkingAnswer, DrinkingAnswers, DrinkingQuestion } from '../../onboardingAnswers'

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

type AnswerOf<Question extends DrinkingQuestion> = NonNullable<DrinkingAnswers[Question]>

const daysText = (t: TFunction, language: string, answer: AlcoholDays): string => {
  if (answer === 'lessThan1') return t('alcoholQuestions.answer.lessThan1')
  if (answer === 'notSure') return t('common.notSure')
  return new Intl.NumberFormat(language).format(Number(answer))
}

const amountText = (t: TFunction, _language: string, answer: AlcoholMost): string => t(amountKeys[answer])

const answerTexts: { [Question in DrinkingQuestion]: (t: TFunction, language: string, answer: AnswerOf<Question>) => string } = {
  days: daysText,
  usual: amountText,
  most: amountText,
}

/** The answer in words, on its button and in its row of the Alcohol page. */
export const drinkingAnswerText = <Question extends DrinkingQuestion>(t: TFunction, language: string, question: Question, answer: AnswerOf<Question>): string =>
  answerTexts[question](t, language, answer)
