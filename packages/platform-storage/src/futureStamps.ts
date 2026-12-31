import { healthDailySyncTable } from './healthWeightRepository'
import { isPhoneStamp, toMicroseconds } from './serverInstant'
import type { SqlDatabase } from './types'

const weights = `
  SELECT '${healthDailySyncTable}' AS tableName, id, updated_at AS updatedAt FROM ${healthDailySyncTable} WHERE deleted = 0 AND weight_kg IS NOT NULL
  UNION ALL SELECT 'periodic_answers', id, updated_at FROM periodic_answers WHERE deleted = 0 AND answer_type = 'weight'`

const readFutureWeights = async (db: SqlDatabase, now: Date) => {
  const rows = await db.getAll<{ tableName: string; id: string; updatedAt: string }>(weights)
  return rows.filter(({ updatedAt }) => isPhoneStamp(updatedAt) && (toMicroseconds(updatedAt) ?? 0) > now.getTime() * 1000)
}

/**
 * For app start, before the sync client exists: a weight this phone saved "later than now" was saved while its clock was ahead,
 * so its time becomes now, in the row and in its record that waits for the server. Without it `isSavedEarly` can't tell until
 * the server has written its own time, and without an account never (RF-279). Both together, or the sync client takes the
 * difference for a new edit. Queues nothing, and leaves the order, the operation and the original stamp of a waiting record.
 * Every start waits for this, so it is one read when there is nothing to correct.
 */
export const correctFutureStamps = async (db: SqlDatabase, now: Date): Promise<void> => {
  if ((await readFutureWeights(db, now)).length === 0) return
  await db.transaction(async (transaction) => {
    const nowStamp = now.toISOString()
    for (const { tableName, id } of await readFutureWeights(transaction, now)) {
      await transaction.run(`UPDATE ${tableName} SET updated_at = ? WHERE id = ?`, [nowStamp, id])
      await transaction.run("UPDATE sync_outbox SET record = json_set(record, '$.updatedAt', ?) WHERE table_name = ? AND record_id = ?", [nowStamp, tableName, id])
    }
  })
}
