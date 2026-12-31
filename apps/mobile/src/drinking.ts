import { currentScoringConfig } from '@tothe100/core-scoring'
import { emptyDrinking, type AlcoholDays, type AlcoholMost, type DrinkingAnswers, type DrinkingQuestion, type OnboardingAnswers } from './onboardingAnswers'

// Our three alcohol questions (docs/design/alcohol-questions.md; rules: compliance/alcohol-questions-2026-12-27.md).

export const alcoholSteps = [
  { id: 'alcoholDays', question: 'days' },
  { id: 'alcoholUsual', question: 'usual' },
  { id: 'alcoholMost', question: 'most' },
] as const satisfies readonly { id: string; question: DrinkingQuestion }[]

export type AlcoholStepId = (typeof alcoholSteps)[number]['id']

export const drinkingQuestions: readonly DrinkingQuestion[] = alcoholSteps.map(({ question }) => question)

export const isDrinkingQuestion = (value: unknown): value is DrinkingQuestion => drinkingQuestions.some((question) => question === value)

type Drinker = Pick<OnboardingAnswers, 'alcohol' | 'drinking'> & { profile: Pick<OnboardingAnswers['profile'], 'sex'> }

/** The three answers that count: none without "Yes", also when another phone sent them later. */
export const drinkingOf = ({ alcohol, drinking }: Pick<Drinker, 'alcohol' | 'drinking'>): DrinkingAnswers => (alcohol === 'yes' ? drinking : emptyDrinking)

const nearlyEveryDay: readonly (AlcoholDays | null)[] = ['6', '7']

// The fewest drinks an answer means.
const fewestDrinks: Record<AlcoholMost, number> = { none: 0, upTo1: 0, '2': 2, '3': 3, '4to5': 4, '6plus': 6, notSure: 0 }

// The limit of scoring spec 6.8, worked out when it is needed and never saved or shown. Everyone who
// didn't answer "man" gets the lower one.
const isHeavyDay = (answer: AlcoholMost | null, sex: Drinker['profile']['sex']): boolean => {
  const limit = currentScoringConfig.countries.default?.heavyDayDrinks[sex === 'male' ? 'male' : 'female'] ?? 0
  return answer !== null && fewestDrinks[answer] >= limit
}

/**
 * Whether the three answers bring up the safety note: drinks on 6 or 7 days, or a heavy day. Never only because of "Not
 * sure" or a missing answer.
 */
export const needsCautionForDrinking = (drinker: Drinker): boolean => {
  const { days, usual, most } = drinkingOf(drinker)
  const { sex } = drinker.profile
  return nearlyEveryDay.includes(days) || isHeavyDay(usual, sex) || isHeavyDay(most, sex)
}

/**
 * Whether the three answers leave "An alcohol-free day" open. They can only block it: also with any of them "Not sure" or
 * not answered, so for everyone who said "Yes" before these questions existed.
 */
export const allowsAlcoholFreeDay = (drinker: Drinker): boolean =>
  Object.values(drinkingOf(drinker)).every((answer) => answer !== null && answer !== 'notSure') && !needsCautionForDrinking(drinker)
