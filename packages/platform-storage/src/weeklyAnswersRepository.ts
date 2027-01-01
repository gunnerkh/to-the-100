import { onlyWaitingFields, queueChangedFields, queueWholeRowsAgain, type ChangedFieldsRecord } from './changedFields'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { saveFocusIn } from './focusRepository'
import { checkLatestHealthAnswer, requireHealthAgreement, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { weekCountsFrom } from './weekCountsFrom'
import { noteAnswersFromServer } from './answersFromServer'
import { addAnswerChange } from './scoreChanges'
import { createSyncedTable, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type {
  FocusInput,
  RecordChangeHook,
  SqlDatabase,
  SqlValue,
  WeeklyAnswers,
  WeeklyAnswersRecord,
  WeeklyAnswersSyncRecord,
  WriteOptions,
} from './types'

type WeeklyAnswersRow = {
  id: string
  week_start: string
  social_days: number | null
  call_share: number | null
  strength_days: number | null
  sitting_hours: number | null
  tv_hours: number | null
  cigarettes: number | null
  completed_at: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export type RepositoryHooks = {
  // Runs inside every write's transaction after the change was queued for sync (see RecordChangeHook).
  onRecordChanged?: RecordChangeHook
}

/** What goes to the server while a change waits: the sync fields, the week and the changed answers (RF-321). */
export type WeeklyAnswersSentRecord = ChangedFieldsRecord<WeeklyAnswersSyncRecord>

export type WeeklyAnswersRepository = Omit<SyncedTable<WeeklyAnswersSyncRecord>, 'getSyncRecords'> & {
  /** The rows in the wire shape. While a change waits, only what waits (as for `health_number_settings`, RF-251). */
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, WeeklyAnswersSentRecord>>
  // The week's row, or null when nothing was saved for it. Opening the review never creates one (rule 9).
  loadWeek: (weekStart: string) => Promise<WeeklyAnswersRecord | null>
  // Rows with `week_start` from `fromWeekStart` to `toWeekStart` (inclusive), oldest first.
  listWeeks: (fromWeekStart: string, toWeekStart: string) => Promise<WeeklyAnswersRecord[]>
  // Writes only the answers in `answers`; the others keep their stored value. Creates the row at the first answer.
  // Queues them for sync in the same transaction, with what already waits (changedFields.ts, RF-321). This and `markCompleted` throw `healthErased`, nothing written,
  // after an erase since `unlessHealthErasedSince` (WriteOptions), and `healthConsentRequired` without a valid health
  // agreement (RF-250). Only clearing answers always works; it creates no row.
  saveAnswers: (weekStart: string, answers: Partial<WeeklyAnswers>, options: WriteOptions) => Promise<void>
  // "Save my week": sets completed_at once (creating an empty row if needed, H6). A later call keeps the first time
  // and queues nothing. `focus`: next week's, saved in the same transaction, so both are stored or neither.
  markCompleted: (weekStart: string, completedAt: string, options: WriteOptions & { focus?: FocusInput | null }) => Promise<void>
  // Deletes the week's row (a tombstone, so other phones learn about it) and queues the delete.
  deleteWeek: (weekStart: string, options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

export const weeklyAnswersSyncTable = 'weekly_answers'

const columns = {
  socialDays: 'social_days',
  callShare: 'call_share',
  strengthDays: 'strength_days',
  sittingHours: 'sitting_hours',
  tvHours: 'tv_hours',
  cigarettes: 'cigarettes',
} as const satisfies Record<keyof WeeklyAnswers, string>

const answerKeys = Object.keys(columns) as (keyof WeeklyAnswers)[]

const selectColumns = `id, week_start, ${Object.values(columns).join(', ')}, completed_at, updated_at, deleted, device_id`

const toRecord = (row: WeeklyAnswersRow): WeeklyAnswersRecord => ({
  id: row.id,
  weekStart: row.week_start,
  socialDays: row.social_days,
  callShare: row.call_share,
  strengthDays: row.strength_days,
  sittingHours: row.sitting_hours,
  tvHours: row.tv_hours,
  cigarettes: row.cigarettes,
  completedAt: row.completed_at,
  updatedAt: row.updated_at,
})

// The wire record (backend `weekly_answers`, camelCase), including `completedAt` (H5).
export const toWeeklyAnswersSyncRecord = (row: WeeklyAnswersRow): WeeklyAnswersSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  weekStart: row.week_start,
  socialDays: row.social_days,
  callShare: row.call_share,
  strengthDays: row.strength_days,
  sittingHours: row.sitting_hours,
  tvHours: row.tv_hours,
  cigarettes: row.cigarettes,
  completedAt: row.completed_at,
})

const spec: SyncedTableSpec<WeeklyAnswersRow, WeeklyAnswersSyncRecord> = {
  table: weeklyAnswersSyncTable,
  selectColumns,
  toSyncRecord: toWeeklyAnswersSyncRecord,
  columns: ['week_start', ...Object.values(columns), 'completed_at'],
  values: (record) => [record.weekStart, ...answerKeys.map((key) => record[key]), record.completedAt],
  naturalKey: { column: 'week_start', value: (record) => record.weekStart },
}

// The week always goes along: it finds another phone's row. "How much of this was by phone?" was answered for this number of
// days, so the two always go together, or one phone's share would stand next to the other's number.
const changedFieldsOf = (answers: readonly (keyof WeeklyAnswers)[]): (keyof WeeklyAnswersSyncRecord)[] => [
  'weekStart',
  ...answers,
  ...(answers.includes('socialDays') || answers.includes('callShare') ? (['socialDays', 'callShare'] as const) : []),
]

/** After a restore of the server (serverRestore.ts). */
export const queueWholeWeeksAgain = (db: SqlDatabase): Promise<void> => queueWholeRowsAgain(db, spec)

// Without "Save my week" (`completed_at`): it changes no score.
const liveAnswers = async (db: SqlDatabase) => {
  const rows = await db.getAll<{ id: string; week_start: string; answers: string }>(
    `SELECT id, week_start, json_array(${Object.values(columns).join(', ')}) AS answers FROM weekly_answers WHERE deleted = 0`,
  )
  return rows.map((row) => ({ id: row.id, countsFrom: weekCountsFrom(row.week_start), answers: row.answers }))
}

const liveId = async (db: SqlDatabase, weekStart: string) =>
  (await db.getFirst<{ id: string }>('SELECT id FROM weekly_answers WHERE week_start = ? AND deleted = 0', [weekStart]))?.id ?? null

const ensureRow = async (db: SqlDatabase, weekStart: string, { updatedAt, newId, deviceId }: WriteOptions) => {
  const existing = await liveId(db, weekStart)
  if (existing) return { id: existing, created: false }
  const id = newId()
  await db.run('INSERT INTO weekly_answers (id, week_start, updated_at, device_id) VALUES (?, ?, ?, ?)', [
    id,
    weekStart,
    updatedAt,
    deviceId ?? null,
  ])
  return { id, created: true }
}

const stampAssignments = ({ updatedAt, deviceId }: WriteOptions): { sql: string[]; values: SqlValue[] } =>
  deviceId === undefined
    ? { sql: ['updated_at = ?'], values: [updatedAt] }
    : { sql: ['updated_at = ?', 'device_id = ?'], values: [updatedAt, deviceId] }

// Typed reads and writes for `weekly_answers`. Everything stays in the encrypted database on the phone; each change
// is queued in sync_outbox and leaves the phone only through sync (health-data consent required).
export const createWeeklyAnswersRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): WeeklyAnswersRepository => {
  const listWeeks = async (fromWeekStart: string, toWeekStart: string) =>
    (
      await db.getAll<WeeklyAnswersRow>(
        `SELECT ${selectColumns} FROM weekly_answers WHERE deleted = 0 AND week_start BETWEEN ? AND ? ORDER BY week_start`,
        [fromWeekStart, toWeekStart],
      )
    ).map(toRecord)

  const table = createSyncedTable(db, spec, (transaction, apply) => noteAnswersFromServer(transaction, liveAnswers, apply))

  return {
    ...table,
    getSyncRecords: async (ids) => onlyWaitingFields(db, weeklyAnswersSyncTable, await table.getSyncRecords(ids)),
    loadWeek: async (weekStart) => (await listWeeks(weekStart, weekStart))[0] ?? null,
    listWeeks,

    saveAnswers: (weekStart, answers, options) =>
      db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) throw healthErasedError()
        const keys = answerKeys.filter((key) => answers[key] !== undefined)
        const isClearing = keys.every((key) => answers[key] === null)
        if (!isClearing) await requireHealthAgreement(transaction, checkHealthAgreement)
        else if ((await liveId(transaction, weekStart)) === null) return
        const { id, created } = await ensureRow(transaction, weekStart, options)
        const stamp = stampAssignments(options)
        await transaction.run(
          `UPDATE weekly_answers SET ${[...keys.map((key) => `${columns[key]} = ?`), ...stamp.sql].join(', ')} WHERE id = ?`,
          [...keys.map((key) => answers[key] ?? null), ...stamp.values, id],
        )
        if (keys.length > 0) await addAnswerChange(transaction, { kind: 'weeklyAnswered', day: weekCountsFrom(weekStart) }, options.updatedAt)
        await queueChangedFields(transaction, spec, id, changedFieldsOf(keys), created ? 'insert' : 'update', onRecordChanged)
      }),

    markCompleted: (weekStart, completedAt, { focus, unlessHealthErasedSince, ...options }) =>
      saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, async (transaction) => {
        if (focus) await saveFocusIn(transaction, focus, options, onRecordChanged)
        const { id, created } = await ensureRow(transaction, weekStart, options)
        const row = await transaction.getFirst<{ completed_at: string | null }>('SELECT completed_at FROM weekly_answers WHERE id = ?', [id])
        if (row?.completed_at && !created) return
        const stamp = stampAssignments(options)
        await transaction.run(`UPDATE weekly_answers SET completed_at = ?, ${stamp.sql.join(', ')} WHERE id = ?`, [
          completedAt,
          ...stamp.values,
          id,
        ])
        await queueChangedFields(transaction, spec, id, ['weekStart', 'completedAt'], created ? 'insert' : 'update', onRecordChanged)
      }),

    deleteWeek: (weekStart, options) =>
      db.transaction(async (transaction) => {
        const id = await liveId(transaction, weekStart)
        if (id) await tombstoneRow(transaction, spec, id, options, onRecordChanged)
      }),
  }
}
