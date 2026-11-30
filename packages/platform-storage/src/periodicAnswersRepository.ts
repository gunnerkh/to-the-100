import type { RecordChangeHook, PeriodicAnswer, PeriodicAnswerRecord, SqlDatabase, SyncPayload, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

type PeriodicAnswerRow = {
  id: string
  answer_type: PeriodicAnswer['answerType']
  answered_on: string
  value: number
  item_answers: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export type PeriodicAnswersRepository = {
  // Live answers answered on or after `fromDay`, newest first.
  listAnswers: (fromDay: string) => Promise<PeriodicAnswerRecord[]>
  // Saves a complete answer. Answering the same type again on the same day (changing answers after done) updates
  // that day's row instead of adding a second one.
  saveAnswer: (answer: PeriodicAnswer, options: WriteOptions) => Promise<void>
}

export const periodicAnswersSyncTable = 'periodic_answers'

const selectColumns = 'id, answer_type, answered_on, value, item_answers, updated_at, deleted, device_id'

const parseItems = (value: string | null): number[] | null => {
  if (value === null) return null
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is number => typeof item === 'number') : null
}

const toRecord = (row: PeriodicAnswerRow): PeriodicAnswerRecord => ({
  id: row.id,
  answerType: row.answer_type,
  answeredOn: row.answered_on,
  value: row.value,
  itemAnswers: parseItems(row.item_answers),
  updatedAt: row.updated_at,
})

// The wire record (backend `periodic_answers`, camelCase). `itemAnswers` is the smallint[] column.
export const toPeriodicAnswerSyncRecord = (row: PeriodicAnswerRow): SyncPayload => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  answerType: row.answer_type,
  answeredOn: row.answered_on,
  value: row.value,
  itemAnswers: parseItems(row.item_answers),
})

const noHook: RecordChangeHook = async () => undefined

// Typed reads and writes for `periodic_answers` (WHO-5, purpose, close people, groups, waist, typed weight).
export const createPeriodicAnswersRepository = (
  db: SqlDatabase,
  { onRecordChanged = noHook }: RepositoryHooks = {},
): PeriodicAnswersRepository => ({
  listAnswers: async (fromDay) =>
    (
      await db.getAll<PeriodicAnswerRow>(
        `SELECT ${selectColumns} FROM periodic_answers WHERE deleted = 0 AND answered_on >= ? ORDER BY answered_on DESC, updated_at DESC`,
        [fromDay],
      )
    ).map(toRecord),

  saveAnswer: (answer, { updatedAt, newId, deviceId }) =>
    db.transaction(async (transaction) => {
      const items = answer.itemAnswers === null ? null : JSON.stringify(answer.itemAnswers)
      const existing = await transaction.getFirst<{ id: string }>(
        'SELECT id FROM periodic_answers WHERE answer_type = ? AND answered_on = ? AND deleted = 0',
        [answer.answerType, answer.answeredOn],
      )
      const id = existing?.id ?? newId()
      if (existing) {
        await transaction.run(
          `UPDATE periodic_answers SET value = ?, item_answers = ?, updated_at = ?${deviceId === undefined ? '' : ', device_id = ?'} WHERE id = ?`,
          [answer.value, items, updatedAt, ...(deviceId === undefined ? [] : [deviceId]), id],
        )
      } else {
        await transaction.run(
          'INSERT INTO periodic_answers (id, answer_type, answered_on, value, item_answers, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [id, answer.answerType, answer.answeredOn, answer.value, items, updatedAt, deviceId ?? null],
        )
      }
      const row = await transaction.getFirst<PeriodicAnswerRow>(`SELECT ${selectColumns} FROM periodic_answers WHERE id = ?`, [id])
      if (row) {
        await onRecordChanged(transaction, {
          table: periodicAnswersSyncTable,
          record: toPeriodicAnswerSyncRecord(row),
          operation: existing ? 'update' : 'insert',
        })
      }
    }),
})
