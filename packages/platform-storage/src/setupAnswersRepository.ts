import { checkInDayFor, closePeopleValueFor, type ClosePeopleAnswer } from '@tothe100/core-scoring'
import { insertPeriodicAnswerIn } from './periodicAnswersRepository'
import { setupAnswersCopiedKey, setupAnswerUnknownKey, setupAnswerValues, setupQuestions, type SetupQuestionId } from './setupAnswersKeys'
import { createSyncedTable, queueRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

/**
 * The setup answers that go to the account (RF-210, docs/architecture/rf210-answers-sync.md section 3; migration 20).
 * `setup_answers` holds the alcohol answer and the main focus, one live row per question. The weight and close people
 * from setup become `periodic_answers`, dated the day setup finished.
 *
 * Until the one-time copy (`settleSetupAnswers`) they stay in `onboarding_state`, also for as long as health information
 * is off. After it `onboarding_state` never holds them again (`saveState` empties them), and the rows are the answers.
 */
export type SetupChoices = Partial<Record<SetupQuestionId, string>>

/** The wire record (backend `setup_answers`; platform-sync's `SetupAnswerSyncRecord` narrows the answers). */
export type SetupAnswerRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  question: SetupQuestionId
  answer: string | null
}

type SetupAnswerRow = {
  id: string
  question: SetupQuestionId
  answer: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export const setupAnswersSyncTable = 'setup_answers'

/**
 * `none`: no copy to make now (setup isn't finished, it was made before, or the weight has no date yet). `copied`: rows
 * were written and queued, or answers moved out of `onboarding_state`: the screens read again.
 */
export type SettleSetupAnswersOutcome = 'none' | 'copied'

export type SetupAnswersRepository = SyncedTable<SetupAnswerRowSyncRecord> & {
  /** The live answers by question. */
  load: () => Promise<SetupChoices>
  /**
   * The one-time copy, after a complete pull of `setup_answers` and `periodic_answers` that held nothing back, with a
   * valid health agreement (the app checks both). In one transaction: what the account doesn't have is written and
   * queued, all four answers leave `onboarding_state`, and the mark is set.
   */
  settleSetupAnswers: (options: WriteOptions) => Promise<SettleSetupAnswersOutcome>
  /** Pulled rows with an answer this app doesn't know: the copy never sends this phone's older answer over them. */
  setUnknownAnswer: (question: SetupQuestionId, isUnknown: boolean) => Promise<void>
}

const selectColumns = 'id, question, answer, updated_at, deleted, device_id'

export const toSetupAnswerRowSyncRecord = (row: SetupAnswerRow): SetupAnswerRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  question: row.question,
  answer: row.answer,
})

const spec: SyncedTableSpec<SetupAnswerRow, SetupAnswerRowSyncRecord> = {
  table: setupAnswersSyncTable,
  selectColumns,
  toSyncRecord: toSetupAnswerRowSyncRecord,
  columns: ['question', 'answer'],
  values: (record) => [record.question, record.answer],
  naturalKey: { column: 'question', value: (record) => record.question },
}

const hasState = async (db: SqlDatabase, key: string): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM sync_state WHERE key = ?', [key])) !== null

const setState = (db: SqlDatabase, key: string) =>
  db.run("INSERT INTO sync_state (key, value) VALUES (?, '1') ON CONFLICT (key) DO UPDATE SET value = excluded.value", [key])

const liveRow = (db: SqlDatabase, question: SetupQuestionId) =>
  db.getFirst<Pick<SetupAnswerRow, 'id' | 'answer'>>('SELECT id, answer FROM setup_answers WHERE question = ? AND deleted = 0', [question])

const insertChoice = async (
  transaction: SqlDatabase,
  question: SetupQuestionId,
  answer: string,
  { updatedAt, newId, deviceId }: WriteOptions,
  onRecordChanged: RepositoryHooks['onRecordChanged'],
) => {
  const id = newId()
  await transaction.run('INSERT INTO setup_answers (id, question, answer, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [id, question, answer, updatedAt, deviceId ?? null])
  await queueRow(transaction, spec, id, 'insert', onRecordChanged)
}

/** The answers setup keeps in `onboarding_state` until the copy. */
type HeldSetupAnswers = { choices: SetupChoices; weightKg: number | null; closePeople: string | null; completedAt: string | null }

const readHeldSetupAnswers = async (db: SqlDatabase): Promise<HeldSetupAnswers | null> => {
  const row = await db.getFirst<{ alcohol: string | null; main_focus: string | null; weight: number | null; close_people: string | null; completed_at: string | null }>(
    `SELECT json_extract(answers, '$.alcohol') AS alcohol, json_extract(answers, '$.mainFocus') AS main_focus,
       json_extract(answers, '$.profile.weightKg') AS weight, json_extract(answers, '$.baseline.closePeople') AS close_people, completed_at
     FROM onboarding_state WHERE id = 1 AND json_valid(answers)`,
  )
  if (!row) return null
  return {
    choices: { ...(row.alcohol === null ? {} : { alcohol: row.alcohol }), ...(row.main_focus === null ? {} : { main_focus: row.main_focus }) },
    weightKg: row.weight,
    closePeople: row.close_people,
    completedAt: row.completed_at,
  }
}

/**
 * How many setup answers still wait in `onboarding_state` for the copy. A sign-out deletes them, so its check counts
 * them (Dr. Fatima, RF-210 ruling 4.2), also when the main focus is the only one. A question with a row isn't held: the
 * account has its answer.
 */
export const countHeldSetupAnswers = async (db: SqlDatabase): Promise<number> => {
  const held = await readHeldSetupAnswers(db)
  if (held === null) return 0
  const rows = await db.getAll<{ question: SetupQuestionId }>('SELECT question FROM setup_answers WHERE deleted = 0')
  const waiting = setupQuestions.filter((question) => held.choices[question] !== undefined && !rows.some((row) => row.question === question))
  return waiting.length + (held.weightKg === null ? 0 : 1) + (held.closePeople === null ? 0 : 1)
}

const emptyHeldAnswers = (transaction: SqlDatabase) =>
  // `json_replace`: only where the path exists.
  transaction.run(
    `UPDATE onboarding_state SET answers = json_replace(answers, '$.alcohol', NULL, '$.mainFocus', NULL, '$.profile.weightKg', NULL, '$.baseline.closePeople', NULL)
     WHERE id = 1 AND json_valid(answers)`,
  )

/**
 * After `onboarding_state` was saved, in the same transaction. `choices` are the answers the person gave now: they go to
 * their row once there is one for the question (the account's, pulled during setup), the account has an answer only a
 * newer app knows (the copy would skip the question, and this choice is newer), or the copy was made. Before that they
 * wait for the copy. After the copy the four answers never stay in `onboarding_state`: a screen may still hold an
 * old weight in memory, and saving it here would bring back a deleted one.
 */
export const applySetupChoicesIn = async (
  transaction: SqlDatabase,
  choices: SetupChoices,
  options: WriteOptions | undefined,
  onRecordChanged?: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const isCopied = await hasState(transaction, setupAnswersCopiedKey)
  for (const question of setupQuestions) {
    const answer = choices[question]
    if (answer === undefined || options === undefined) continue
    const live = await liveRow(transaction, question)
    if (live?.answer === answer) continue
    if (live) {
      const device = options.deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [options.deviceId] }
      await transaction.run(`UPDATE setup_answers SET answer = ?, updated_at = ?${device.sql} WHERE id = ?`, [answer, options.updatedAt, ...device.values, live.id])
      await queueRow(transaction, spec, live.id, 'update', onRecordChanged)
    } else if (isCopied || (await hasState(transaction, setupAnswerUnknownKey(question)))) await insertChoice(transaction, question, answer, options, onRecordChanged)
  }
  if (isCopied) await emptyHeldAnswers(transaction)
}

const closePeopleAnswers: readonly string[] = ['0', '1-2', '3-5', '6+'] satisfies readonly ClosePeopleAnswer[]

// The `periodic_answers` check. An older build may have left a value outside it, or of another type.
const isStorableWeight = (value: unknown): value is number => typeof value === 'number' && value >= 20 && value <= 400

const isClosePeopleAnswer = (value: string | null): value is ClosePeopleAnswer => value !== null && closePeopleAnswers.includes(value)

// The day setup finished, or the first check-in day when that isn't known; null when neither is. The app's `setupDayFor`.
export const setupDayIn = async (transaction: SqlDatabase, completedAt: string): Promise<string | null> => {
  const finished = new Date(completedAt)
  if (!Number.isNaN(finished.getTime())) return checkInDayFor(finished)
  return (await transaction.getFirst<{ day: string | null }>('SELECT min(day) AS day FROM checkins WHERE deleted = 0'))?.day ?? null
}

export const createSetupAnswersRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): SetupAnswersRepository => ({
  ...createSyncedTable(db, spec),

  load: async () => {
    const rows = await db.getAll<{ question: SetupQuestionId; answer: string }>('SELECT question, answer FROM setup_answers WHERE deleted = 0')
    return Object.fromEntries(rows.map(({ question, answer }) => [question, answer]))
  },

  settleSetupAnswers: (options) => {
    let outcome: SettleSetupAnswersOutcome = 'none'
    return db
      .transaction(async (transaction) => {
        if (await hasState(transaction, setupAnswersCopiedKey)) return
        const held = await readHeldSetupAnswers(transaction)
        if (held === null || held.completedAt === null) return
        const { choices, weightKg, closePeople, completedAt } = held
        const dated = [
          // An answer the table refuses is left out: it would stop the copy of the others on every pass.
          ...(isStorableWeight(weightKg) ? [{ answerType: 'weight' as const, value: weightKg }] : []),
          // "Not sure" isn't an answer the score uses.
          ...(isClosePeopleAnswer(closePeople) ? [{ answerType: 'close_people' as const, value: closePeopleValueFor(closePeople) }] : []),
        ]
        const setupDay = await setupDayIn(transaction, completedAt)
        if (dated.length > 0 && setupDay === null) return

        for (const question of setupQuestions) {
          const answer = choices[question]
          if (answer === undefined || !setupAnswerValues[question].includes(answer) || (await liveRow(transaction, question)) || (await hasState(transaction, setupAnswerUnknownKey(question)))) continue
          await insertChoice(transaction, question, answer, options, onRecordChanged)
        }
        for (const { answerType, value } of dated) {
          if (setupDay === null) continue
          const newer = await transaction.getFirst('SELECT 1 AS found FROM periodic_answers WHERE deleted = 0 AND answer_type = ? AND answered_on >= ?', [answerType, setupDay])
          if (!newer) await insertPeriodicAnswerIn(transaction, { answerType, answeredOn: setupDay, value, itemAnswers: null }, options, onRecordChanged)
        }
        await emptyHeldAnswers(transaction)
        await setState(transaction, setupAnswersCopiedKey)
        if (Object.keys(choices).length > 0 || weightKg !== null || closePeople !== null) outcome = 'copied'
      })
      .then(() => outcome)
  },

  setUnknownAnswer: async (question, isUnknown) => {
    const key = setupAnswerUnknownKey(question)
    if (isUnknown) await setState(db, key)
    else await db.run('DELETE FROM sync_state WHERE key = ?', [key])
  },
})
