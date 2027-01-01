import { checkLatestHealthAnswer, requireHealthAgreement, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { noteAnswersFromServer } from './answersFromServer'
import { addAnswerChange, addScoreChangeOfRow, type ScoreChangeKind } from './scoreChanges'
import { setupDayIn } from './setupDay'
import { createSyncedTable, queueRow, tombstoneRow, type AroundServerChange, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { PeriodicAnswer, PeriodicAnswerRecord, PeriodicAnswerSyncRecord, SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'
import { writeReviewStateIn, type ReviewStateEntry } from './weeklyReviewStateRepository'

// answer_type, answered_on and value are null only on a tombstone (CHECK (deleted = 1 OR ... IS NOT NULL), migration 10).
type PeriodicAnswerRow = {
  id: string
  answer_type: PeriodicAnswer['answerType'] | null
  answered_on: string | null
  value: number | null
  item_answers: string | null
  date_was_wrong: 0 | 1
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
  // Every live answer of these types, however old, newest first.
  listAnswersOf: (answerTypes: readonly PeriodicAnswer['answerType'][]) => Promise<PeriodicAnswerRecord[]>
  // Saves a complete answer. Answering the same type again on the same day (changing answers after done) updates
  // that day's row instead of adding a second one. Queues the row for sync in the same transaction.
  // Throws `healthErased`, nothing written, after an erase since `unlessHealthErasedSince` (WriteOptions).
  // `reviewState`: the review's own state without the draft of this answer, in the same transaction.
  saveAnswer: (answer: PeriodicAnswer, options: WriteOptions & { reviewState?: ReviewStateEntry }) => Promise<void>
  /** For an answer that was dropped before it came to `saveAnswer`: rejects with the reason when the health agreement doesn't count. */
  requireAgreement: () => Promise<void>
  // Deletes one answer (a tombstone, so other phones learn about it) and queues the delete. A weight takes the one still
  // held from setup with it only when that is the same weight: the list shows another one on its own row (RF-210).
  deleteAnswer: (id: string, options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

export const periodicAnswersSyncTable = 'periodic_answers'

const selectColumns = 'id, answer_type, answered_on, value, item_answers, date_was_wrong, updated_at, deleted, device_id'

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
  ...(row.date_was_wrong === 1 ? { dateWasWrong: true } : {}),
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
  ...(row.date_was_wrong === 1 ? { dateWasWrong: true } : {}),
})

// No natural key: the server keeps every answer as its own row (sync_natural_key is null for this table).
export const periodicAnswersSpec: SyncedTableSpec<PeriodicAnswerRow, PeriodicAnswerSyncRecord> = {
  table: periodicAnswersSyncTable,
  selectColumns,
  toSyncRecord: toPeriodicAnswerSyncRecord,
  columns: ['answer_type', 'answered_on', 'value', 'item_answers', 'date_was_wrong'],
  values: (record) => [
    record.answerType,
    record.answeredOn,
    record.value,
    record.itemAnswers === null ? null : JSON.stringify(record.itemAnswers),
    record.dateWasWrong === true && record.answerType === 'weight' ? 1 : 0,
  ],
  // A yes on either side stays, as long as it is a weight (RF-286).
  onUpdate: {
    date_was_wrong:
      "CASE WHEN excluded.deleted = 0 AND excluded.answer_type = 'weight' THEN max(periodic_answers.date_was_wrong, excluded.date_was_wrong) ELSE 0 END",
  },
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
  await queueRow(transaction, periodicAnswersSpec, id, 'insert', onRecordChanged)
}

// The answers whose delete the past scores follow (scoreChanges.ts).
const deletedKinds: Partial<Record<PeriodicAnswer['answerType'], ScoreChangeKind>> = { weight: 'weightDeleted', waist: 'waistDeleted' }

const liveMeasures = (db: SqlDatabase) =>
  db.getAll<Pick<LivePeriodicAnswerRow, 'id' | 'answer_type' | 'answered_on'>>(
    "SELECT id, answer_type, answered_on FROM periodic_answers WHERE deleted = 0 AND answer_type IN ('weight', 'waist') ORDER BY answered_on, id",
  )

const noteDeleted = async (transaction: SqlDatabase, { answer_type, answered_on }: Pick<LivePeriodicAnswerRow, 'answer_type' | 'answered_on'>) => {
  const kind = deletedKinds[answer_type]
  if (kind) await addScoreChangeOfRow(transaction, { kind, day: answered_on })
}

const liveAnswers = async (db: SqlDatabase) => {
  const rows = await db.getAll<{ id: string; answered_on: string; answers: string }>(
    'SELECT id, answered_on, json_array(answer_type, value, item_answers) AS answers FROM periodic_answers WHERE deleted = 0',
  )
  return rows.map(({ id, answered_on, answers }) => ({ id, countsFrom: answered_on, answers }))
}

// Only a row this phone held: one it never had is in none of its scores, and a new phone's first pull is no deletion.
const noteMeasuresDeletedByServer: AroundServerChange = async (transaction, apply) => {
  const before = await liveMeasures(transaction)
  await noteAnswersFromServer(transaction, liveAnswers, apply)
  const left = new Set((await liveMeasures(transaction)).map(({ id }) => id))
  for (const row of before) if (!left.has(row.id)) await noteDeleted(transaction, row)
}

type DeletedAnswer = Pick<LivePeriodicAnswerRow, 'answer_type' | 'answered_on' | 'value'>

const clearHeldAnswer = (transaction: SqlDatabase, path: string) =>
  transaction.run('UPDATE onboarding_state SET answers = json_replace(answers, ?, NULL) WHERE json_valid(answers)', [path])

// The same number on the day setup finished: what the one-time copy would write.
const isHeldSetupWeight = async (transaction: SqlDatabase, { answered_on, value }: DeletedAnswer): Promise<boolean> => {
  const held = await transaction.getFirst<{ weight: number | null; completed_at: string | null }>(
    "SELECT json_extract(answers, '$.profile.weightKg') AS weight, completed_at FROM onboarding_state WHERE id = 1 AND json_valid(answers)",
  )
  if (!held || held.weight !== value || held.completed_at === null) return false
  return (await setupDayIn(transaction, held.completed_at)) === answered_on
}

/**
 * The person deleted the weight from setup, in the transaction that saves `onboarding_state` without it. Its one-time copy
 * may have run a moment before, while the screen still showed it as not copied: that row is deleted too (RF-210).
 */
export const deleteCopiedSetupWeightIn = async (
  transaction: SqlDatabase,
  { weightKg, completedAt }: { weightKg: number; completedAt: string },
  options: Omit<WriteOptions, 'newId'>,
  onRecordChanged?: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const setupDay = await setupDayIn(transaction, completedAt)
  if (setupDay === null) return
  // Also when it had no row yet: past scores used the weight held from setup.
  await addScoreChangeOfRow(transaction, { kind: 'weightDeleted', day: setupDay })
  const copies = await transaction.getAll<{ id: string }>(
    "SELECT id FROM periodic_answers WHERE deleted = 0 AND answer_type = 'weight' AND answered_on = ? AND value = ?",
    [setupDay, weightKg],
  )
  for (const { id } of copies) await tombstoneRow(transaction, periodicAnswersSpec, id, options, onRecordChanged)
}

// Typed reads and writes for `periodic_answers` (WHO-5, purpose, close people, groups, waist, typed weight). Each
// change is queued in sync_outbox in the same transaction.
export const createPeriodicAnswersRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): PeriodicAnswersRepository => ({
  ...createSyncedTable(db, periodicAnswersSpec, noteMeasuresDeletedByServer),

  listAnswers: async (fromDay) =>
    (
      await db.getAll<LivePeriodicAnswerRow>(
        `SELECT ${selectColumns} FROM periodic_answers WHERE deleted = 0 AND answered_on >= ? ORDER BY answered_on DESC, updated_at DESC`,
        [fromDay],
      )
    ).map(toRecord),

  listAnswersOf: async (answerTypes) =>
    (
      await db.getAll<LivePeriodicAnswerRow>(
        `SELECT ${selectColumns} FROM periodic_answers WHERE deleted = 0 AND answer_type IN (${answerTypes.map(() => '?').join(', ')})
         ORDER BY answered_on DESC, updated_at DESC`,
        [...answerTypes],
      )
    ).map(toRecord),

  requireAgreement: () => requireHealthAgreement(db, checkHealthAgreement),

  saveAnswer: (answer, { updatedAt, newId, deviceId, unlessHealthErasedSince, reviewState }) =>
    saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, async (transaction) => {
      if (reviewState) await writeReviewStateIn(transaction, reviewState, updatedAt)
      await addAnswerChange(transaction, { kind: 'weeklyAnswered', day: answer.answeredOn }, updatedAt)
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
      await queueRow(transaction, periodicAnswersSpec, existing.id, 'update', onRecordChanged)
    }),

  deleteAnswer: (id, options) =>
    db.transaction(async (transaction) => {
      const row = await transaction.getFirst<DeletedAnswer>('SELECT answer_type, answered_on, value FROM periodic_answers WHERE id = ? AND deleted = 0', [id])
      // The value from setup goes too, or its one-time copy would bring a deleted answer back (RF-210).
      if (row?.answer_type === 'close_people') await clearHeldAnswer(transaction, '$.baseline.closePeople')
      if (row?.answer_type === 'weight' && (await isHeldSetupWeight(transaction, row))) await clearHeldAnswer(transaction, '$.profile.weightKg')
      await tombstoneRow(transaction, periodicAnswersSpec, id, options, onRecordChanged)
      if (row) await noteDeleted(transaction, row)
    }),
})
