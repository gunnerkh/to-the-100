import type { TFunction } from 'i18next'
import type { AlcoholDays, AlcoholMost, AlcoholUsual, DrinkingAnswers, DrinkingQuestion } from '../../onboardingAnswers'

export const alcoholQuestionTitleKeys = {
  days: 'alcoholQuestions.days.title',
  usual: 'alcoholQuestions.usual.title',
  most: 'alcoholQuestions.most.title',
} as const satisfies Record<DrinkingQuestion, string>

const dayValues: readonly AlcoholDays[] = ['lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure']
const usualValues: readonly AlcoholUsual[] = ['upTo1', '2', '3', '4to5', '6plus', 'notSure']

// A question with one of its own answers.
export type GivenDrinkingAnswer = { [Question in DrinkingQuestion]: { question: Question; answer: NonNullable<DrinkingAnswers[Question]> } }[DrinkingQuestion]

// In the order they are shown.
export const drinkingAnswerOptions: Record<DrinkingQuestion, readonly GivenDrinkingAnswer[]> = {
  days: dayValues.map((answer) => ({ question: 'days', answer })),
  usual: usualValues.map((answer) => ({ question: 'usual', answer })),
  most: (['none', ...usualValues] as const).map((answer) => ({ question: 'most', answer })),
}

/** The saved answer to one question, with its question; null without one. */
export const givenDrinkingAnswer = ({ days, usual, most }: DrinkingAnswers, question: DrinkingQuestion): GivenDrinkingAnswer | null => {
  switch (question) {
    case 'days':
      return days && { question, answer: days }
    case 'usual':
      return usual && { question, answer: usual }
    case 'most':
      return most && { question, answer: most }
  }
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

const daysText = (t: TFunction, language: string, answer: AlcoholDays): string => {
  if (answer === 'lessThan1') return t('alcoholQuestions.answer.lessThan1')
  if (answer === 'notSure') return t('common.notSure')
  return new Intl.NumberFormat(language).format(Number(answer))
}

/** The answer in words, on its button and in its row of the Alcohol page. */
export const drinkingAnswerText = (t: TFunction, language: string, given: GivenDrinkingAnswer): string =>
  given.question === 'days' ? daysText(t, language, given.answer) : t(amountKeys[given.answer])
