import type { CheckInAnswers, CheckInRecord, SqlDatabase, SqlValue } from './types'

type CheckInRow = {
  id: string
  day: string
  mood: number | null
  mood_tags: string | null
  rested: number | null
  drinks: number | null
  smoke_free: 0 | 1 | null
  good_groups: string | null
  limit_answer: 0 | 1 | null
  limit_groups: string | null
  extras: string | null
  sleep_start: string | null
  sleep_end: string | null
  done_at: string | null
  updated_at: string
}

export type SaveCheckInOptions = {
  updatedAt: string
  // The ID for a day's first record. An existing live record keeps its ID.
  newId: () => string
}

export type CheckInRepository = {
  // The day's record, or null when nothing was ever saved for it.
  loadDay: (day: string) => Promise<CheckInRecord | null>
  // Saved days from `fromDay` to `toDay` (inclusive, "YYYY-MM-DD"), oldest first.
  listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]>
  // Writes only the answers in `answers`; the others keep their stored value. Called on every tap.
  // When this leaves every answer empty, the day is no longer "done".
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>, options: SaveCheckInOptions) => Promise<void>
  // Done tapped (a time) or undone (null).
  setDoneAt: (day: string, doneAt: string | null, options: SaveCheckInOptions) => Promise<void>
}

// Answer fields and their columns. Arrays are JSON text, booleans 0 or 1.
const columns = {
  mood: 'mood',
  moodTags: 'mood_tags',
  rested: 'rested',
  drinks: 'drinks',
  smokeFree: 'smoke_free',
  goodGroups: 'good_groups',
  limitAnswer: 'limit_answer',
  limitGroups: 'limit_groups',
  extras: 'extras',
  sleepStart: 'sleep_start',
  sleepEnd: 'sleep_end',
} as const satisfies Record<keyof CheckInAnswers, string>

const answerKeys = Object.keys(columns) as (keyof CheckInAnswers)[]

const toSql = (value: CheckInAnswers[keyof CheckInAnswers]): SqlValue => {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  return JSON.stringify(value)
}

const fromJson = (value: string | null): string[] | null => {
  if (value === null) return null
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : null
}

const fromFlag = (value: 0 | 1 | null): boolean | null => (value === null ? null : value === 1)

const toRecord = (row: CheckInRow): CheckInRecord => ({
  id: row.id,
  day: row.day,
  mood: row.mood,
  moodTags: fromJson(row.mood_tags),
  rested: row.rested,
  drinks: row.drinks,
  smokeFree: fromFlag(row.smoke_free),
  goodGroups: fromJson(row.good_groups),
  limitAnswer: fromFlag(row.limit_answer),
  limitGroups: fromJson(row.limit_groups),
  extras: fromJson(row.extras),
  sleepStart: row.sleep_start,
  sleepEnd: row.sleep_end,
  doneAt: row.done_at,
  updatedAt: row.updated_at,
})

const selectColumns = `id, day, ${Object.values(columns).join(', ')}, done_at, updated_at`

const liveId = async (db: SqlDatabase, day: string): Promise<string | null> =>
  (await db.getFirst<{ id: string }>('SELECT id FROM checkins WHERE day = ? AND deleted = 0', [day]))?.id ?? null

// Inserts the day's record if there is none yet and returns its ID.
const ensureRecord = async (db: SqlDatabase, day: string, { updatedAt, newId }: SaveCheckInOptions): Promise<string> => {
  const existing = await liveId(db, day)
  if (existing) return existing
  const id = newId()
  await db.run('INSERT INTO checkins (id, day, updated_at) VALUES (?, ?, ?)', [id, day, updatedAt])
  return id
}

// Typed reads and writes for the daily check-in. Everything stays in the encrypted database on the phone.
export const createCheckInRepository = (db: SqlDatabase): CheckInRepository => {
  const listDays = async (fromDay: string, toDay: string): Promise<CheckInRecord[]> => {
    const rows = await db.getAll<CheckInRow>(
      `SELECT ${selectColumns} FROM checkins WHERE deleted = 0 AND day BETWEEN ? AND ? ORDER BY day`,
      [fromDay, toDay],
    )
    return rows.map(toRecord)
  }

  return {
    loadDay: async (day) => (await listDays(day, day))[0] ?? null,
    listDays,

    saveAnswers: (day, answers, options) =>
      db.transaction(async (transaction) => {
        const keys = answerKeys.filter((key) => answers[key] !== undefined)
        const id = await ensureRecord(transaction, day, options)
        // CHECKs run on the finished row, so "No" can clear limit_groups and set limit_answer in one write.
        const assignments = [...keys.map((key) => `${columns[key]} = ?`), 'updated_at = ?']
        const values = keys.map((key) => toSql(answers[key] ?? null))
        await transaction.run(`UPDATE checkins SET ${assignments.join(', ')} WHERE id = ?`, [...values, options.updatedAt, id])
        // Clearing every answer makes the day "not answered" again (daily check-in 5).
        await transaction.run(
          `UPDATE checkins SET done_at = NULL WHERE id = ? AND ${Object.values(columns)
            .map((column) => `${column} IS NULL`)
            .join(' AND ')}`,
          [id],
        )
      }),

    setDoneAt: (day, doneAt, options) =>
      db.transaction(async (transaction) => {
        const id = await ensureRecord(transaction, day, options)
        await transaction.run('UPDATE checkins SET done_at = ?, updated_at = ? WHERE id = ?', [doneAt, options.updatedAt, id])
      }),
  }
}
