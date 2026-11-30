import type { RecordChangeHook, SqlDatabase, SqlValue, SyncOperation, SyncPayload, WeeklyAnswers, WeeklyAnswersRecord, WriteOptions } from './types'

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
  // Runs inside every write's transaction (see RecordChangeHook). Defaults to nothing.
  onRecordChanged?: RecordChangeHook
}

export type WeeklyAnswersRepository = {
  // The week's row, or null when nothing was saved for it. Opening the review never creates one (rule 9).
  loadWeek: (weekStart: string) => Promise<WeeklyAnswersRecord | null>
  // Rows with `week_start` from `fromWeekStart` to `toWeekStart` (inclusive), oldest first.
  listWeeks: (fromWeekStart: string, toWeekStart: string) => Promise<WeeklyAnswersRecord[]>
  // Writes only the answers in `answers`; the others keep their stored value. Creates the row at the first answer.
  saveAnswers: (weekStart: string, answers: Partial<WeeklyAnswers>, options: WriteOptions) => Promise<void>
  // "Save my week": sets completed_at once (creating an empty row if needed, H6). A later call keeps the first time.
  markCompleted: (weekStart: string, completedAt: string, options: WriteOptions) => Promise<void>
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
export const toWeeklyAnswersSyncRecord = (row: WeeklyAnswersRow): SyncPayload => ({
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

const noHook: RecordChangeHook = async () => undefined

const ensureRow = async (db: SqlDatabase, weekStart: string, { updatedAt, newId, deviceId }: WriteOptions) => {
  const existing = await db.getFirst<{ id: string }>('SELECT id FROM weekly_answers WHERE week_start = ? AND deleted = 0', [weekStart])
  if (existing) return { id: existing.id, created: false }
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

// Typed reads and writes for `weekly_answers`. Everything stays in the encrypted database on the phone.
export const createWeeklyAnswersRepository = (db: SqlDatabase, { onRecordChanged = noHook }: RepositoryHooks = {}): WeeklyAnswersRepository => {
  const listWeeks = async (fromWeekStart: string, toWeekStart: string) =>
    (
      await db.getAll<WeeklyAnswersRow>(
        `SELECT ${selectColumns} FROM weekly_answers WHERE deleted = 0 AND week_start BETWEEN ? AND ? ORDER BY week_start`,
        [fromWeekStart, toWeekStart],
      )
    ).map(toRecord)

  const notify = async (transaction: SqlDatabase, id: string, operation: SyncOperation) => {
    const row = await transaction.getFirst<WeeklyAnswersRow>(`SELECT ${selectColumns} FROM weekly_answers WHERE id = ?`, [id])
    if (row) await onRecordChanged(transaction, { table: weeklyAnswersSyncTable, record: toWeeklyAnswersSyncRecord(row), operation })
  }

  return {
    loadWeek: async (weekStart) => (await listWeeks(weekStart, weekStart))[0] ?? null,
    listWeeks,

    saveAnswers: (weekStart, answers, options) =>
      db.transaction(async (transaction) => {
        const keys = answerKeys.filter((key) => answers[key] !== undefined)
        const { id, created } = await ensureRow(transaction, weekStart, options)
        const stamp = stampAssignments(options)
        await transaction.run(
          `UPDATE weekly_answers SET ${[...keys.map((key) => `${columns[key]} = ?`), ...stamp.sql].join(', ')} WHERE id = ?`,
          [...keys.map((key) => answers[key] ?? null), ...stamp.values, id],
        )
        await notify(transaction, id, created ? 'insert' : 'update')
      }),

    markCompleted: (weekStart, completedAt, options) =>
      db.transaction(async (transaction) => {
        const { id, created } = await ensureRow(transaction, weekStart, options)
        const row = await transaction.getFirst<{ completed_at: string | null }>('SELECT completed_at FROM weekly_answers WHERE id = ?', [id])
        if (row?.completed_at && !created) return
        const stamp = stampAssignments(options)
        await transaction.run(`UPDATE weekly_answers SET completed_at = ?, ${stamp.sql.join(', ')} WHERE id = ?`, [
          completedAt,
          ...stamp.values,
          id,
        ])
        await notify(transaction, id, created ? 'insert' : 'update')
      }),
  }
}
