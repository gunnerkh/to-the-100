import type { SqlDatabase } from './types'

// The score writer's count of loads where Health was connected but returned nothing (RF-113 12, mobile
// `scoreSnapshots.ts`). Past score rows wait while Health is empty (RF-113 3); after enough such loads on more than one
// day they are written anyway, so a person with truly no steps or sleep still gets missed days filled. The count lives
// here so it survives an app restart. It holds a number and two check-in days ("YYYY-MM-DD", the earliest and the
// latest empty load's), nothing read from Health. It lives in `sync_state` (a sync internal: never queued, never sent,
// not in `phone.tables`) and its class is `health` in `syncStateMarkClasses` (healthErase.ts), so "Delete my health
// information" removes it in the erase's transaction, like `tobacco.copyPending`; every wipe deletes it with the
// database.

/** `sync_state` key: the empty-Health load count, JSON `{ "loads": n, "firstDay": "YYYY-MM-DD", "lastDay": "YYYY-MM-DD" }`. */
export const healthEmptyLoadsKey = 'scoreSnapshots.healthEmptyLoads'

/**
 * Loads in a row where Health was connected but returned nothing, with the earliest and the latest check-in day among
 * them (they differ once the loads were on more than one day, whatever order the days came in).
 */
export type HealthEmptyLoads = { loads: number; firstDay: string; lastDay: string }

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const parsed = (value: string | null | undefined): HealthEmptyLoads | null => {
  if (!value) return null
  try {
    const data: unknown = JSON.parse(value)
    if (typeof data !== 'object' || data === null) return null
    const { loads, firstDay, lastDay } = data as Record<string, unknown>
    if (typeof loads !== 'number' || !Number.isInteger(loads) || loads < 1) return null
    if (typeof firstDay !== 'string' || !dayPattern.test(firstDay) || typeof lastDay !== 'string' || !dayPattern.test(lastDay)) return null
    return { loads, firstDay, lastDay }
  } catch {
    // An unreadable value counts as no empty load yet: the past days keep waiting, never written early.
    return null
  }
}

/** The stored count, or null when there is none (or it can't be read). */
export const readHealthEmptyLoads = async (db: SqlDatabase): Promise<HealthEmptyLoads | null> =>
  parsed((await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEmptyLoadsKey]))?.value)

/** Counts one more empty load on `checkInDay` and returns the new count. */
export const recordHealthEmptyLoad = async (db: SqlDatabase, checkInDay: string): Promise<HealthEmptyLoads> => {
  let next: HealthEmptyLoads = { loads: 1, firstDay: checkInDay, lastDay: checkInDay }
  await db.transaction(async (transaction) => {
    const current = parsed((await transaction.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEmptyLoadsKey]))?.value)
    next = current
      ? {
          loads: current.loads + 1,
          firstDay: checkInDay < current.firstDay ? checkInDay : current.firstDay,
          lastDay: checkInDay > current.lastDay ? checkInDay : current.lastDay,
        }
      : { loads: 1, firstDay: checkInDay, lastDay: checkInDay }
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      healthEmptyLoadsKey,
      JSON.stringify(next),
    ])
  })
  return next
}

/** Health returned data: the count starts again. */
export const clearHealthEmptyLoads = async (db: SqlDatabase): Promise<void> => {
  await db.run('DELETE FROM sync_state WHERE key = ?', [healthEmptyLoadsKey])
}
