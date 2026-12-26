// Apart from scoringAnswers.ts, so healthErase.ts can list the key without an import cycle.

/** `sync_state` key: the answers the score was last worked out from, each with the day it changed (RF-219). */
export const scoringAnswersKey = 'scoreSnapshots.answers'
