import type { FoodDayLog, FoodDayRecord, SqlDatabase } from './types'

type FoodDayRow = {
  id: string
  day: string
  good_groups: string
  limit_groups: string
  source: FoodDayRecord['source']
  alcohol_grams: number
  log_count: number
  updated_at: string
}

export type SaveFoodDayOptions = {
  updatedAt: string
  // The ID for a day's first record. An existing live record keeps its ID.
  newId: () => string
}

export type FoodDayRepository = {
  // The day's confirmed AI results, or null when nothing was confirmed that day.
  loadDay: (day: string) => Promise<FoodDayRecord | null>
  // Days from `fromDay` to `toDay` (inclusive, "YYYY-MM-DD"), oldest first.
  listDays: (fromDay: string, toDay: string) => Promise<FoodDayRecord[]>
  // One confirmed log ("Looks right"): its groups join the day's groups and its grams are added. Returns the day.
  addLog: (day: string, log: FoodDayLog, options: SaveFoodDayOptions) => Promise<FoodDayRecord>
}

const fromJson = (value: string): string[] => {
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: FoodDayRow): FoodDayRecord => ({
  id: row.id,
  day: row.day,
  goodGroups: fromJson(row.good_groups),
  limitGroups: fromJson(row.limit_groups),
  source: row.source,
  alcoholGrams: row.alcohol_grams,
  logCount: row.log_count,
  updatedAt: row.updated_at,
})

const union = (current: readonly string[], added: readonly string[]): string[] => [...new Set([...current, ...added])]

// Grams are kept unrounded (snap-confirm 5.1), only bounded so one wrong value cannot break the CHECK.
const maxAlcoholGrams = 2000

const selectColumns = 'id, day, good_groups, limit_groups, source, alcohol_grams, log_count, updated_at'

// Typed reads and writes for the AI meal results. Everything stays in the encrypted database on the phone.
export const createFoodDayRepository = (db: SqlDatabase): FoodDayRepository => {
  const listDays = async (fromDay: string, toDay: string): Promise<FoodDayRecord[]> => {
    const rows = await db.getAll<FoodDayRow>(
      `SELECT ${selectColumns} FROM food_days WHERE deleted = 0 AND day BETWEEN ? AND ? ORDER BY day`,
      [fromDay, toDay],
    )
    return rows.map(toRecord)
  }
  const loadDay = async (day: string) => (await listDays(day, day))[0] ?? null

  return {
    loadDay,
    listDays,
    addLog: async (day, log, { updatedAt, newId }) => {
      if (!Number.isFinite(log.alcoholGrams) || log.alcoholGrams < 0) throw new Error('alcoholGrams must be a number of 0 or more')
      await db.transaction(async (transaction) => {
        const existing = await transaction.getFirst<FoodDayRow>(`SELECT ${selectColumns} FROM food_days WHERE day = ? AND deleted = 0`, [day])
        if (!existing) {
          await transaction.run(
            `INSERT INTO food_days (id, day, good_groups, limit_groups, source, alcohol_grams, log_count, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
            [
              newId(),
              day,
              JSON.stringify(union([], log.goodGroups)),
              JSON.stringify(union([], log.limitGroups)),
              log.source,
              Math.min(maxAlcoholGrams, log.alcoholGrams),
              updatedAt,
            ],
          )
          return
        }
        const current = toRecord(existing)
        await transaction.run(
          `UPDATE food_days SET good_groups = ?, limit_groups = ?, source = ?, alcohol_grams = ?, log_count = ?, updated_at = ?
           WHERE id = ?`,
          [
            JSON.stringify(union(current.goodGroups, log.goodGroups)),
            JSON.stringify(union(current.limitGroups, log.limitGroups)),
            log.source,
            Math.min(maxAlcoholGrams, current.alcoholGrams + log.alcoholGrams),
            current.logCount + 1,
            updatedAt,
            current.id,
          ],
        )
      })
      const saved = await loadDay(day)
      if (!saved) throw new Error('food day was not saved')
      return saved
    },
  }
}
