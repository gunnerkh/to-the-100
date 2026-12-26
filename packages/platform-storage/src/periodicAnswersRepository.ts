import { healthErasedError, isHealthErasedSince } from './healthErase'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { PeriodicAnswer, PeriodicAnswerRecord, PeriodicAnswerSyncRecord, SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

// answer_type, answered_on and value are null only on a tombstone (CHECK (deleted = 1 OR ... IS NOT NULL), migration 10).
type PeriodicAnswerRow = {
  id: string
  answer_type: PeriodicAnswer['answerType'] | null
  answered_on: string | null
  value: number | null
  item_answers: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

type LivePeriodicAnswerRow = PeriodicAnswerRow & {
  answer_type: PeriodicAnswer['answerType']
  answered_on: string
  value: number
}

export type PeriodicAnswersRepository = SyncedTable<PeriodicAnswerSyncRecord> & {
  // Live answers answered on or after `fromDay`, newest first.
  listAnswers: (fromDay: string) => Promise<PeriodicAnswerRecord[]>
  // The newest live answer of one type, however old, or null.
  latestAnswer: (answerType: PeriodicAnswer['answerType']) => Promise<PeriodicAnswerRecord | null>
  // Saves a complete answer. Answering the same type again on the same day (changing answers after done) updates
  // that day's row instead of adding a second one. Queues the row for sync in the same transaction.
  // Throws `healthErased`, nothing written, after an erase since `unlessHealthErasedSince` (WriteOptions).
  saveAnswer: (answer: PeriodicAnswer, options: WriteOptions) => Promise<void>
  // Deletes one answer (a tombstone, so other phones learn about it) and queues the delete.
  deleteAnswer: (id: string, options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

export const periodicAnswersSyncTable = 'periodic_answers'

const selectColumns = 'id, answer_type, answered_on, value, item_answers, updated_at, deleted, device_id'

const parseItems = (value: string | null): number[] | null => {
  if (value === null) return null
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is number => typeof item === 'number') : null
}

const toRecord = (row: LivePeriodicAnswerRow): PeriodicAnswerRecord => ({
  id: row.id,
  answerType: row.answer_type,
  answeredOn: row.answered_on,
  value: row.value,
  itemAnswers: parseItems(row.item_answers),
  updatedAt: row.updated_at,
})

// The wire record (backend `periodic_answers`, camelCase). `itemAnswers` is the smallint[] column.
export const toPeriodicAnswerSyncRecord = (row: PeriodicAnswerRow): PeriodicAnswerSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  answerType: row.answer_type,
  answeredOn: row.answered_on,
  value: row.value,
  itemAnswers: parseItems(row.item_answers),
})

// No natural key: the server keeps every answer as its own row (sync_natural_key is null for this table).
const spec: SyncedTableSpec<PeriodicAnswerRow, PeriodicAnswerSyncRecord> = {
  table: periodicAnswersSyncTable,
  selectColumns,
  toSyncRecord: toPeriodicAnswerSyncRecord,
  columns: ['answer_type', 'answered_on', 'value', 'item_answers'],
  values: (record) => [
    record.answerType,
    record.answeredOn,
    record.value,
    record.itemAnswers === null ? null : JSON.stringify(record.itemAnswers),
  ],
  naturalKey: null,
}

// A new answer in the caller's transaction, queued for sync. Also for the one-time copy of the setup answers.
export const insertPeriodicAnswerIn = async (
  transaction: SqlDatabase,
  answer: PeriodicAnswer,
  { updatedAt, newId, deviceId }: WriteOptions,
  onRecordChanged?: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const id = newId()
  await transaction.run(
    'INSERT INTO periodic_answers (id, answer_type, answered_on, value, item_answers, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, answer.answerType, answer.answeredOn, answer.value, answer.itemAnswers === null ? null : JSON.stringify(answer.itemAnswers), updatedAt, deviceId ?? null],
  )
  await queueRow(transaction, spec, id, 'insert', onRecordChanged)
}

// Typed reads and writes for `periodic_answers` (WHO-5, purpose, close people, groups, waist, typed weight). Each
// change is queued in sync_outbox in the same transaction.
export const createPeriodicAnswersRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): PeriodicAnswersRepository => ({
  ...createSyncedTable(db, spec),

  listAnswers: async (fromDay) =>
    (
      await db.getAll<LivePeriodicAnswerRow>(
        `SELECT ${selectColumns} FROM periodic_answers WHERE deleted = 0 AND answered_on >= ? ORDER BY answered_on DESC, updated_at DESC`,
        [fromDay],
      )
    ).map(toRecord),

  latestAnswer: async (answerType) => {
    const row = await db.getFirst<LivePeriodicAnswerRow>(
      `SELECT ${selectColumns} FROM periodic_answers WHERE deleted = 0 AND answer_type = ? ORDER BY answered_on DESC, updated_at DESC LIMIT 1`,
      [answerType],
    )
    return row ? toRecord(row) : null
  },

  saveAnswer: (answer, { updatedAt, newId, deviceId, unlessHealthErasedSince }) =>
    db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
      const items = answer.itemAnswers === null ? null : JSON.stringify(answer.itemAnswers)
      const existing = await transaction.getFirst<{ id: string }>(
        'SELECT id FROM periodic_answers WHERE answer_type = ? AND answered_on = ? AND deleted = 0',
        [answer.answerType, answer.answeredOn],
      )
      if (!existing) {
        await insertPeriodicAnswerIn(transaction, answer, { updatedAt, newId, deviceId }, onRecordChanged)
        return
      }
      await transaction.run(
        `UPDATE periodic_answers SET value = ?, item_answers = ?, updated_at = ?${deviceId === undefined ? '' : ', device_id = ?'} WHERE id = ?`,
        [answer.value, items, updatedAt, ...(deviceId === undefined ? [] : [deviceId]), existing.id],
      )
      await queueRow(transaction, spec, existing.id, 'update', onRecordChanged)
    }),

  deleteAnswer: (id, options) =>
    db.transaction(async (transaction) => {
      const row = await transaction.getFirst<{ answer_type: string }>('SELECT answer_type FROM periodic_answers WHERE id = ? AND deleted = 0', [id])
      const setupPath = row?.answer_type === 'weight' ? '$.profile.weightKg' : row?.answer_type === 'close_people' ? '$.baseline.closePeople' : null
      // The value from setup goes too, or its one-time copy would bring a deleted answer back (RF-210).
      if (setupPath) await transaction.run('UPDATE onboarding_state SET answers = json_replace(answers, ?, NULL) WHERE json_valid(answers)', [setupPath])
      await tombstoneRow(transaction, spec, id, options, onRecordChanged)
    }),
})
