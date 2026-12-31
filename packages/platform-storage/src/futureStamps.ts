import { healthDailySyncTable } from './healthWeightRepository'
import { isPhoneStamp, toMicroseconds } from './serverInstant'
import type { SqlDatabase } from './types'

const weightTables = [
  { table: healthDailySyncTable, isWeight: 'weight_kg IS NOT NULL' },
  { table: 'periodic_answers', isWeight: "answer_type = 'weight'" },
]

/**
 * For app start, before the sync client exists: a weight this phone saved "later than now" was saved while its clock was ahead,
 * so its time becomes now, in the row and in its record that waits for the server. Without it `isSavedEarly` can't tell until
 * the server has written its own time, and without an account never (RF-279). Both together, or the sync client takes the
 * difference for a new edit. Queues nothing, and leaves the order, the operation and the original stamp of a waiting record.
 */
export const correctFutureStamps = (db: SqlDatabase, now: Date): Promise<void> =>
  db.transaction(async (transaction) => {
    const nowStamp = now.toISOString()
    const isFuture = (stamp: string) => isPhoneStamp(stamp) && (toMicroseconds(stamp) ?? 0) > now.getTime() * 1000
    for (const { table, isWeight } of weightTables) {
      const rows = await transaction.getAll<{ id: string; updatedAt: string }>(`SELECT id, updated_at AS updatedAt FROM ${table} WHERE deleted = 0 AND ${isWeight}`)
      for (const { id } of rows.filter(({ updatedAt }) => isFuture(updatedAt))) {
        await transaction.run(`UPDATE ${table} SET updated_at = ? WHERE id = ?`, [nowStamp, id])
        await transaction.run("UPDATE sync_outbox SET record = json_set(record, '$.updatedAt', ?) WHERE table_name = ? AND record_id = ?", [nowStamp, table, id])
      }
    }
  })
