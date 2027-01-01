import { checkLatestHealthAnswer, type HealthRepositoryOptions } from './healthSave'
import { closePeopleValueFor, type ClosePeopleAnswer } from '@tothe100/core-scoring'
import { setupCopyStamp } from './knownRestores'
import { insertPeriodicAnswerIn } from './periodicAnswersRepository'
import {
  drinkingSetupQuestions,
  setupAnswersCopiedKey,
  setupAnswerUnknownKey,
  setupAnswerValues,
  setupQuestions,
  type DrinkingSetupQuestionId,
  type SetupQuestionId,
} from './setupAnswersKeys'
import { setupDayIn } from './setupDay'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

/**
 * The setup answers that go to the account (RF-210, docs/architecture/rf210-answers-sync.md section 3; migrations 20 and
 * 26). `setup_answers` holds the alcohol answer, the main focus and our three alcohol questions, one live row per question;
 * a question without a row isn't answered. The weight and close people
 * from setup become `periodic_answers`, dated the day setup finished.
 *
 * Until the one-time copy (`settleSetupAnswers`) they stay in `onboarding_state`, also for as long as health information
 * is off. After it `onboarding_state` never holds them again (`saveState` empties them), and the rows are the answers.
 */
export type SetupChoices = Partial<Record<SetupQuestionId, string>>

/**
 * What the person gave or removed now. `null` removes an answer, also in the account. Only the three alcohol questions can
 * be removed one by one; "No or rarely" removes all three by itself.
 */
export type SetupChoiceChanges = Partial<Record<Exclude<SetupQuestionId, DrinkingSetupQuestionId>, string>> & Partial<Record<DrinkingSetupQuestionId, string | null>>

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
  /** The one-time copy was made: from then on a question without a row isn't answered. */
  isCopied: () => Promise<boolean>
  /**
   * The one-time copy, after a complete pull of `setup_answers` and `periodic_answers` that held nothing back, with a
   * valid health agreement (the app checks both). In one transaction: what the account doesn't have is written and
   * queued, all the answers leave `onboarding_state`, and the mark is set.
   */
  settleSetupAnswers: (options: WriteOptions) => Promise<SettleSetupAnswersOutcome>
  /** Pulled rows with an answer this app doesn't know: the copy never sends this phone's older answer over them. */
  setUnknownAnswer: (question: SetupQuestionId, isUnknown: boolean) => Promise<void>
  /**
   * Whether answers to the three alcohol questions are left that count for nothing, because the alcohol answer isn't
   * "yes": a phone that was offline can send them after another one saved "No or rarely". False while that isn't sure: the
   * account's alcohol answer is one this app doesn't know, or a "yes" still waits in `onboarding_state`.
   */
  hasUncountedDrinking: () => Promise<boolean>
  /** Deletes them, here and in the account, after a complete pull of `setup_answers` and the one-time copy. True: some went. */
  deleteUncountedDrinking: (options: Omit<WriteOptions, 'newId'>) => Promise<boolean>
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
  originalStamp: string | null = null,
) => {
  const id = newId()
  await transaction.run('INSERT INTO setup_answers (id, question, answer, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [id, question, answer, updatedAt, deviceId ?? null])
  await queueRow(transaction, spec, id, 'insert', onRecordChanged, originalStamp)
}

/** The answers setup keeps in `onboarding_state` until the copy. */
type HeldSetupAnswers = { choices: SetupChoices; weightKg: number | null; closePeople: string | null; completedAt: string | null }

const heldChoicePaths: Readonly<Record<SetupQuestionId, string>> = {
  alcohol: '$.alcohol',
  main_focus: '$.mainFocus',
  alcohol_days: '$.drinking.days',
  alcohol_usual: '$.drinking.usual',
  alcohol_most: '$.drinking.most',
}

const readHeldSetupAnswers = async (db: SqlDatabase): Promise<HeldSetupAnswers | null> => {
  const row = await db.getFirst<Record<SetupQuestionId, string | null> & { weight: number | null; close_people: string | null; completed_at: string | null }>(
    `SELECT ${setupQuestions.map((question) => `json_extract(answers, '${heldChoicePaths[question]}') AS ${question}`).join(', ')},
       json_extract(answers, '$.profile.weightKg') AS weight, json_extract(answers, '$.baseline.closePeople') AS close_people, completed_at
     FROM onboarding_state WHERE id = 1 AND json_valid(answers)`,
  )
  if (!row) return null
  return {
    choices: Object.fromEntries(setupQuestions.flatMap((question) => (row[question] === null ? [] : [[question, row[question]]]))),
    weightKg: row.weight,
    closePeople: row.close_people,
    completedAt: row.completed_at,
  }
}

const isDrinkingQuestion = (question: SetupQuestionId): question is DrinkingSetupQuestionId => drinkingSetupQuestions.some((drinking) => drinking === question)

/** The held answers the copy may send: the three alcohol questions only when the alcohol answer, the account's first, is "yes". */
const choicesThatCount = ({ choices }: HeldSetupAnswers, accountAlcohol: string | null | undefined): SetupQuestionId[] =>
  setupQuestions.filter((question) => choices[question] !== undefined && (!isDrinkingQuestion(question) || (accountAlcohol ?? choices.alcohol) === 'yes'))

/**
 * How many setup answers still wait in `onboarding_state` for the copy. A sign-out deletes them, so its check counts
 * them (Dr. Fatima, RF-210 ruling 4.2), also when the main focus is the only one. A question with a row isn't held: the
 * account has its answer.
 */
export const countHeldSetupAnswers = async (db: SqlDatabase): Promise<number> => {
  const held = await readHeldSetupAnswers(db)
  if (held === null) return 0
  const rows = await db.getAll<{ question: SetupQuestionId; answer: string }>('SELECT question, answer FROM setup_answers WHERE deleted = 0')
  const accountAlcohol = rows.find(({ question }) => question === 'alcohol')?.answer
  const waiting = choicesThatCount(held, accountAlcohol).filter((question) => !rows.some((row) => row.question === question))
  return waiting.length + (held.weightKg === null ? 0 : 1) + (held.closePeople === null ? 0 : 1)
}

const allHeldPaths: readonly string[] = [...Object.values(heldChoicePaths), '$.profile.weightKg', '$.baseline.closePeople']

const emptyHeldAnswers = async (transaction: SqlDatabase, paths: readonly string[] = allHeldPaths) => {
  if (paths.length === 0) return
  // `json_replace`: only where the path exists.
  await transaction.run(
    `UPDATE onboarding_state SET answers = json_replace(answers, ${paths.map((path) => `'${path}', NULL`).join(', ')})
     WHERE id = 1 AND json_valid(answers)`,
  )
}

/**
 * Setup saves every answer it shows, also those it took over from the account. The account's row is enough for these: a held
 * one would come back with the copy after another phone cleared it. A different answer is the person's own and stays.
 */
const emptyAnswersTheAccountHas = async (transaction: SqlDatabase) => {
  const held = await readHeldSetupAnswers(transaction)
  if (held === null) return
  const rows = await transaction.getAll<{ question: SetupQuestionId; answer: string }>('SELECT question, answer FROM setup_answers WHERE deleted = 0')
  await emptyHeldAnswers(transaction, rows.filter(({ question, answer }) => held.choices[question] === answer).map(({ question }) => heldChoicePaths[question]))
}

/**
 * After `onboarding_state` was saved, in the same transaction. `choices` are the answers the person gave now: they go to
 * their row once there is one for the question (the account's, pulled during setup), the account has an answer only a
 * newer app knows (the copy would skip the question, and this choice is newer), or the copy was made. Before that they
 * wait for the copy. A removed answer's row is deleted at once, and "No or rarely" deletes those of the three alcohol
 * questions, also when the alcohol row already says so. After the copy the answers never stay in `onboarding_state`: a
 * screen may still hold an old weight in memory, and saving it here would bring back a deleted one. Before it, an answer that
 * the account's row has too doesn't stay either.
 */
export const applySetupChoicesIn = async (
  transaction: SqlDatabase,
  choices: SetupChoiceChanges,
  options: WriteOptions | undefined,
  onRecordChanged?: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const isCopied = await hasState(transaction, setupAnswersCopiedKey)
  const removesDrinking = choices.alcohol !== undefined && choices.alcohol !== 'yes'
  for (const question of setupQuestions) {
    const answer = removesDrinking && isDrinkingQuestion(question) ? null : choices[question]
    if (answer === undefined || options === undefined) continue
    const live = await liveRow(transaction, question)
    if (answer === null) {
      if (live) await tombstoneRow(transaction, spec, live.id, options, onRecordChanged)
      continue
    }
    if (live?.answer === answer) continue
    if (live) {
      const device = options.deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [options.deviceId] }
      await transaction.run(`UPDATE setup_answers SET answer = ?, updated_at = ?${device.sql} WHERE id = ?`, [answer, options.updatedAt, ...device.values, live.id])
      await queueRow(transaction, spec, live.id, 'update', onRecordChanged)
    } else if (isCopied || (await hasState(transaction, setupAnswerUnknownKey(question)))) await insertChoice(transaction, question, answer, options, onRecordChanged)
  }
  await (isCopied ? emptyHeldAnswers(transaction) : emptyAnswersTheAccountHas(transaction))
}

const closePeopleAnswers: readonly string[] = ['0', '1-2', '3-5', '6+'] satisfies readonly ClosePeopleAnswer[]

// The `periodic_answers` check. An older build may have left a value outside it, or of another type.
const isStorableWeight = (value: unknown): value is number => typeof value === 'number' && value >= 20 && value <= 400

const isClosePeopleAnswer = (value: string | null): value is ClosePeopleAnswer => value !== null && closePeopleAnswers.includes(value)

// See `hasUncountedDrinking`.
const uncountedDrinkingIds = async (db: SqlDatabase): Promise<string[]> => {
  if (await hasState(db, setupAnswerUnknownKey('alcohol'))) return []
  if ((await liveRow(db, 'alcohol'))?.answer === 'yes' || (await readHeldSetupAnswers(db))?.choices.alcohol === 'yes') return []
  const rows = await Promise.all(drinkingSetupQuestions.map((question) => liveRow(db, question)))
  return rows.flatMap((row) => (row === null ? [] : [row.id]))
}

export const createSetupAnswersRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): SetupAnswersRepository => ({
  ...createSyncedTable(db, spec),

  load: async () => {
    const rows = await db.getAll<{ question: SetupQuestionId; answer: string }>('SELECT question, answer FROM setup_answers WHERE deleted = 0')
    return Object.fromEntries(rows.map(({ question, answer }) => [question, answer]))
  },

  isCopied: () => hasState(db, setupAnswersCopiedKey),

  settleSetupAnswers: (options) => {
    let outcome: SettleSetupAnswersOutcome = 'none'
    return db
      .transaction(async (transaction) => {
        if (await hasState(transaction, setupAnswersCopiedKey)) return
        const held = await readHeldSetupAnswers(transaction)
        if (held === null || held.completedAt === null) return
        // They stay where they are, unused, until a pass after a "yes" (RF-250).
        if ((await checkHealthAgreement(transaction)) !== null) return
        const { choices, weightKg, closePeople, completedAt } = held
        const dated = [
          // An answer the table refuses is left out: it would stop the copy of the others on every pass.
          ...(isStorableWeight(weightKg) ? [{ answerType: 'weight' as const, value: weightKg }] : []),
          // "Not sure" isn't an answer the score uses.
          ...(isClosePeopleAnswer(closePeople) ? [{ answerType: 'close_people' as const, value: closePeopleValueFor(closePeople) }] : []),
        ]
        const setupDay = await setupDayIn(transaction, completedAt)
        if (dated.length > 0 && setupDay === null) return

        for (const question of choicesThatCount(held, (await liveRow(transaction, 'alcohol'))?.answer)) {
          const answer = choices[question]
          if (answer === undefined || !setupAnswerValues[question].includes(answer) || (await liveRow(transaction, question)) || (await hasState(transaction, setupAnswerUnknownKey(question)))) continue
          await insertChoice(transaction, question, answer, options, onRecordChanged, setupCopyStamp)
        }
        for (const { answerType, value } of dated) {
          if (setupDay === null) continue
          // Every weight is in the person's list and export, so a newer one doesn't replace the one from setup: only one on the
          // same day does. The score uses the latest. For close people, shown nowhere as a list, a newer answer is enough.
          const known = await transaction.getFirst(
            `SELECT 1 AS found FROM periodic_answers WHERE deleted = 0 AND answer_type = ? AND answered_on ${answerType === 'weight' ? '=' : '>='} ?`,
            [answerType, setupDay],
          )
          if (!known) await insertPeriodicAnswerIn(transaction, { answerType, answeredOn: setupDay, value, itemAnswers: null }, options, onRecordChanged)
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

  hasUncountedDrinking: async () => (await uncountedDrinkingIds(db)).length > 0,

  deleteUncountedDrinking: async (options) => {
    let deleted = 0
    await db.transaction(async (transaction) => {
      const ids = await uncountedDrinkingIds(transaction)
      for (const id of ids) await tombstoneRow(transaction, spec, id, options, onRecordChanged)
      deleted = ids.length
    })
    return deleted > 0
  },
})
