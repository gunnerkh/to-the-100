// Apart from setupAnswersRepository.ts, so healthErase.ts can list the marks without an import cycle.

export const setupQuestions = ['alcohol', 'main_focus'] as const

export type SetupQuestionId = (typeof setupQuestions)[number]

/** The answers the `setup_answers` table takes (migration 20), the same as platform-sync's `setupAnswerChoices`. */
export const setupAnswerValues: Readonly<Record<SetupQuestionId, readonly string[]>> = {
  alcohol: ['noOrRarely', 'yes'],
  main_focus: ['energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure'],
}

/** `sync_state` key: the one-time copy is done. Never removed, so it can't bring back what was deleted since. */
export const setupAnswersCopiedKey = 'setupAnswers.copied'

/** `sync_state` key: the account's answer to this question is one this app doesn't know (a newer app's). */
export const setupAnswerUnknownKey = (question: SetupQuestionId) => `setupAnswers.unknown.${question}`

/** `sync_state` key: the setup review day was copied, or the account had its own. Never removed. */
export const reviewDayCopiedKey = 'reviewDays.copied'

/** `sync_state` key: the account has a review day this app doesn't know (a newer app's). */
export const reviewDayUnknownKey = 'reviewDays.unknown'
