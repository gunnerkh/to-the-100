import type { SqlDatabase, WriteOptions } from './types'

/**
 * The tobacco answer and the quit plan (architecture 6.3, migration 11): one live row, the local copy of the server's
 * `public.tobacco`. The quit plan is two fields of it, `status` and `quit_date`; nothing else is stored for a plan (no
 * plan id, no "finished" or "auto-finished" flag, no slip count: Dr. Fatima's ruling 7).
 *
 * | State                                   | status     | quit_date | answered_on            |
 * | No plan                                 | `current`  | null      | the answer's day       |
 * | Plan active                             | `quitting` | the date  | unchanged              |
 * | Finished ("Yes", or the anniversary)     | `former`   | kept      | that day / anniversary |
 * | Stopped, "No", or the anniversary guard | `current`  | null      | unchanged              |
 *
 * Local only for now. TODO(Sulaman, Gunduz): the sync adapter (platform-sync's `tobaccoSyncTable`, `TobaccoSyncRecord`,
 * `toTobaccoSyncRecord` from #165) and queueing each write in sync_outbox come once #165 (the server's `answered_on` and
 * `stopped_ago`) merges. That change also queues the live row stored before it, as migrations 7 and 8 did for theirs.
 */
export type TobaccoRowStatus = 'never' | 'former' | 'current' | 'quitting'

export type TobaccoInput = {
  status: TobaccoRowStatus
  /** A check-in day, "YYYY-MM-DD"; only with `quitting` (the plan's quit date) or `former` (a finished plan). */
  quitDate: string | null
  /** The onboarding product ids (`cigarettes`, `vape`, …), never translated text. */
  products: readonly string[]
  smokingAtHome: boolean | null
  /** The check-in day of the last real tobacco answer: only a real answer moves it (ruling 7.4 B). */
  answeredOn: string | null
  /** The onboarding "when did you stop" bucket (`under1`, `1to5`, …) for a former user without a plan. */
  stoppedAgo: string | null
}

export type TobaccoRecord = TobaccoInput & {
  id: string
  updatedAt: string
}

export type TobaccoRepository = {
  /** The live row, or null when there is none yet (or after "Delete my health information"). */
  load: () => Promise<TobaccoRecord | null>
  /** Writes the one live row: updates it in place, or creates it with `newId` the first time. */
  save: (input: TobaccoInput, options: WriteOptions) => Promise<void>
}

type TobaccoRow = {
  id: string
  status: TobaccoRowStatus
  quit_date: string | null
  products: string
  smoking_at_home: 0 | 1 | null
  answered_on: string | null
  stopped_ago: string | null
  updated_at: string
}

const selectColumns = 'id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at'

const parseProducts = (stored: string): string[] => {
  const parsed: unknown = JSON.parse(stored)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: TobaccoRow): TobaccoRecord => ({
  id: row.id,
  status: row.status,
  quitDate: row.quit_date,
  products: parseProducts(row.products),
  smokingAtHome: row.smoking_at_home === null ? null : row.smoking_at_home === 1,
  answeredOn: row.answered_on,
  stoppedAgo: row.stopped_ago,
  updatedAt: row.updated_at,
})

const valuesOf = (input: TobaccoInput) => [
  input.status,
  input.quitDate,
  JSON.stringify(input.products),
  input.smokingAtHome === null ? null : input.smokingAtHome ? 1 : 0,
  input.answeredOn,
  input.stoppedAgo,
]

export const createTobaccoRepository = (db: SqlDatabase): TobaccoRepository => ({
  load: async () => {
    const row = await db.getFirst<TobaccoRow>(`SELECT ${selectColumns} FROM tobacco WHERE deleted = 0`)
    return row ? toRecord(row) : null
  },

  save: (input, { updatedAt, newId, deviceId }) =>
    db.transaction(async (transaction) => {
      const live = await transaction.getFirst<{ id: string }>('SELECT id FROM tobacco WHERE deleted = 0')
      const device = deviceId === undefined ? null : deviceId
      if (live) {
        const deviceSql = deviceId === undefined ? '' : ', device_id = ?'
        await transaction.run(
          `UPDATE tobacco SET status = ?, quit_date = ?, products = ?, smoking_at_home = ?, answered_on = ?, stopped_ago = ?,
             updated_at = ?${deviceSql} WHERE id = ?`,
          [...valuesOf(input), updatedAt, ...(deviceId === undefined ? [] : [device]), live.id],
        )
        return
      }
      await transaction.run(
        `INSERT INTO tobacco (id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at, device_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), ...valuesOf(input), updatedAt, device],
      )
    }),
})
