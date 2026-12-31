// Apart from setupAnswersRepository.ts, so healthErase.ts can list the marks without an import cycle.

export const setupQuestions = ['alcohol', 'main_focus', 'alcohol_days', 'alcohol_usual', 'alcohol_most'] as const

/** Our three alcohol questions (2f, migration 26). Their answers count only while the alcohol answer is "yes". */
export const drinkingSetupQuestions = ['alcohol_days', 'alcohol_usual', 'alcohol_most'] as const satisfies readonly (typeof setupQuestions)[number][]

export type SetupQuestionId = (typeof setupQuestions)[number]

export type DrinkingSetupQuestionId = (typeof drinkingSetupQuestions)[number]

/** The answers the `setup_answers` table takes (migrations 20 and 26), the same as platform-sync's `setupAnswerChoices`. */
export const setupAnswerValues: Readonly<Record<SetupQuestionId, readonly string[]>> = {
  alcohol: ['noOrRarely', 'yes'],
  main_focus: ['energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure'],
  alcohol_days: ['lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure'],
  alcohol_usual: ['upTo1', '2', '3', '4to5', '6plus', 'notSure'],
  alcohol_most: ['none', 'upTo1', '2', '3', '4to5', '6plus', 'notSure'],
}

/** `sync_state` key: the one-time copy is done. Never removed, so it can't bring back what was deleted since. */
export const setupAnswersCopiedKey = 'setupAnswers.copied'

/** `sync_state` key: the account's answer to this question is one this app doesn't know (a newer app's). */
export const setupAnswerUnknownKey = (question: SetupQuestionId) => `setupAnswers.unknown.${question}`

/**
 * `sync_state` key: the answer to the health agreement that the setup answers on this phone have followed
 * (`setupHealthAnswers.ts`): `yes:<id>`, the "yes" they were given under, or `no:<id>`, the last "no" that was handled. Not
 * about health itself; the decision is in `consents`.
 */
export const setupHealthDecisionKey = 'setupAnswers.healthDecision'

/** `sync_state` key: the setup review day was copied, or the account had its own. Never removed. */
export const reviewDayCopiedKey = 'reviewDays.copied'

/** `sync_state` key: the account has a review day this app doesn't know (a newer app's). */
export const reviewDayUnknownKey = 'reviewDays.unknown'
