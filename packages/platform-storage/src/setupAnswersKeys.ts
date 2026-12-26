// Apart from setupAnswersRepository.ts, so healthErase.ts can list the marks without an import cycle.

export const setupQuestions = ['alcohol', 'main_focus'] as const

export type SetupQuestionId = (typeof setupQuestions)[number]

/** `sync_state` key: the one-time copy is done. Never removed, so it can't bring back what was deleted since. */
export const setupAnswersCopiedKey = 'setupAnswers.copied'

/** `sync_state` key: the account's answer to this question is one this app doesn't know (a newer app's). */
export const setupAnswerUnknownKey = (question: SetupQuestionId) => `setupAnswers.unknown.${question}`
