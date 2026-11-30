import type { FocusInput, FocusRecord, RecordChangeHook, SqlDatabase, SyncPayload, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

type FocusRow = {
  id: string
  week_start: string
  pillar: string
  action: string
  progress_days: number
  dismissed_pillars: string
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export type FocusRepository = {
  // Live focus rows with `week_start` from `fromWeekStart` to `toWeekStart` (inclusive), oldest first.
  listFocus: (fromWeekStart: string, toWeekStart: string) => Promise<FocusRecord[]>
  // Writes the focus for its week, replacing that week's live row if there is one.
  saveFocus: (focus: FocusInput, options: WriteOptions) => Promise<void>
}

export const focusSyncTable = 'focus'

const selectColumns = 'id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, deleted, device_id'

const parseList = (value: string): string[] => {
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: FocusRow): FocusRecord => ({
  id: row.id,
  weekStart: row.week_start,
  pillar: row.pillar,
  action: row.action,
  progressDays: row.progress_days,
  dismissedPillars: parseList(row.dismissed_pillars),
  updatedAt: row.updated_at,
})

// The wire record (backend `focus`, camelCase).
export const toFocusSyncRecord = (row: FocusRow): SyncPayload => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  weekStart: row.week_start,
  pillar: row.pillar,
  action: row.action,
  progressDays: row.progress_days,
  dismissedPillars: parseList(row.dismissed_pillars),
})

const noHook: RecordChangeHook = async () => undefined

// Typed reads and writes for `focus` (weekly review step 5 and the focus picker).
export const createFocusRepository = (db: SqlDatabase, { onRecordChanged = noHook }: RepositoryHooks = {}): FocusRepository => ({
  listFocus: async (fromWeekStart, toWeekStart) =>
    (
      await db.getAll<FocusRow>(`SELECT ${selectColumns} FROM focus WHERE deleted = 0 AND week_start BETWEEN ? AND ? ORDER BY week_start`, [
        fromWeekStart,
        toWeekStart,
      ])
    ).map(toRecord),

  saveFocus: (focus, { updatedAt, newId, deviceId }) =>
    db.transaction(async (transaction) => {
      const dismissed = JSON.stringify([...new Set(focus.dismissedPillars)])
      const existing = await transaction.getFirst<{ id: string }>('SELECT id FROM focus WHERE week_start = ? AND deleted = 0', [focus.weekStart])
      const id = existing?.id ?? newId()
      if (existing) {
        await transaction.run(
          `UPDATE focus SET pillar = ?, action = ?, progress_days = ?, dismissed_pillars = ?, updated_at = ?${
            deviceId === undefined ? '' : ', device_id = ?'
          } WHERE id = ?`,
          [focus.pillar, focus.action, focus.progressDays, dismissed, updatedAt, ...(deviceId === undefined ? [] : [deviceId]), id],
        )
      } else {
        await transaction.run(
          'INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [id, focus.weekStart, focus.pillar, focus.action, focus.progressDays, dismissed, updatedAt, deviceId ?? null],
        )
      }
      const row = await transaction.getFirst<FocusRow>(`SELECT ${selectColumns} FROM focus WHERE id = ?`, [id])
      if (row) await onRecordChanged(transaction, { table: focusSyncTable, record: toFocusSyncRecord(row), operation: existing ? 'update' : 'insert' })
    }),
})
