import type { SyncRecord } from './types'

// The setup answers in the sync wire format (RF-210; backend `setup_answers`, migration
// 20270106100000_setup_answers_and_review_days; the three alcohol questions: 20270117100000_alcohol_questions). One row per question, `edit` mode, natural key `question`: the same
// question answered on a second phone is rekeyed onto the one live row, and the last change wins. A health table: it syncs
// only under the health-data consent and goes with "Delete my health information". The shape must not change without the
// backend.

export const setupAnswersSyncTable = 'setup_answers'

/** The questions and their answers: the server's `setup_answers_choice_check`. */
export const setupAnswerChoices = {
  alcohol: ['noOrRarely', 'yes'],
  main_focus: ['energy', 'sleep', 'stress', 'fitness', 'eating', 'quitSmoking', 'drinkLess', 'notSure'],
  alcohol_days: ['lessThan1', '1', '2', '3', '4', '5', '6', '7', 'notSure'],
  alcohol_usual: ['upTo1', '2', '3', '4to5', '6plus', 'notSure'],
  alcohol_most: ['none', 'upTo1', '2', '3', '4to5', '6plus', 'notSure'],
} as const

export type SetupQuestion = keyof typeof setupAnswerChoices

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

type SetupChoice = { [Question in SetupQuestion]: { question: Question; answer: (typeof setupAnswerChoices)[Question][number] } }[SetupQuestion]

/** One `setup_answers` row. A tombstone keeps its question (the natural key) and no answer (architecture 5.3.5). */
export type SetupAnswerSyncRecord = SyncMetadataFields & (SetupChoice | { question: SetupQuestion; answer: null })

const isSetupQuestion = (value: unknown): value is SetupQuestion => typeof value === 'string' && Object.hasOwn(setupAnswerChoices, value)

const isSetupChoice = (choice: { question: SetupQuestion; answer: unknown }): choice is SetupChoice =>
  (setupAnswerChoices[choice.question] as readonly unknown[]).includes(choice.answer)

/**
 * A pulled (or push-returned) `setup_answers` row to the wire record. Returns null, so the row is not stored, for a
 * question or an answer this app doesn't know (a newer app's). A tombstone is returned without its answer. Unknown fields
 * are ignored.
 */
export const toSetupAnswerSyncRecord = (record: SyncRecord): SetupAnswerSyncRecord | null => {
  const { question, answer }: Record<string, unknown> = record
  if (!isSetupQuestion(question)) return null
  const metadata = { id: record.id, updatedAt: record.updatedAt, deleted: record.deleted, deviceId: record.deviceId }
  if (record.deleted) return { ...metadata, question, answer: null }
  const choice = { question, answer }
  return isSetupChoice(choice) ? { ...metadata, ...choice } : null
}
