import { isPeriodicAnswerCurrent } from '@tothe100/core-scoring'
import { fromMicroseconds, isPhoneStamp, toMicroseconds } from './serverInstant'
import { moveToEndOfQueue } from './syncOutboxRepository'
import { queueRow, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, SyncPayload } from './types'

// RF-279 and RF-286: a weight saved before its own day has a wrong date (the phone's clock was ahead). It keeps that as a yes,
// `date_was_wrong`, because its time says nothing any more once the server has written its own (architecture 5.3.4).

const hourMs = 3_600_000
// Nowhere on earth does a day begin earlier than this before it begins in UTC.
const earliestZoneHours = 14

/**
 * Whether `at` is certainly before `day` had begun anywhere. Moments are compared, not local dates: a weigh-in in the morning
 * in Tokyo and then a flight west is not early. False for a time that can't be read. Only sets the yes; the server has the
 * same limit (migration 20270131100000).
 */
export const isSavedEarly = (day: string, at: string): boolean => {
  const moment = toMicroseconds(at)
  return moment !== null && moment < (Date.parse(`${day}T00:00:00Z`) - earliestZoneHours * hourMs) * 1000
}

/**
 * The phone's time, or the latest time of the server this phone holds when that is later: with the clock behind, a right
 * weight would get a yes.
 */
const latestKnownTime = async (db: SqlDatabase, phoneTime: string): Promise<string> => {
  const positions = await db.getAll<{ value: string }>("SELECT value FROM sync_state WHERE key LIKE 'cursor.%'")
  const stamps = await db.getAll<{ at: string }>(
    "SELECT updated_at AS at FROM health_daily UNION SELECT updated_at FROM periodic_answers WHERE answer_type = 'weight'",
  )
  // `<last row's time>,<its id>,<when the server last answered>`. The third part may be missing (migration 20270120100000).
  const fromPositions = positions.flatMap(({ value }) => {
    const [lastRowAt = '', , answeredAt = ''] = value.split(',')
    return [lastRowAt, answeredAt]
  })
  const fromServer = [...fromPositions, ...stamps.map(({ at }) => at).filter((at) => !isPhoneStamp(at))]
  const times = [phoneTime, ...fromServer].map(toMicroseconds).filter((time) => time !== null)
  return times.length === 0 ? phoneTime : fromMicroseconds(Math.max(...times))
}

type WeightRow = { id: string; deleted: 0 | 1 }

/**
 * Gives each weight of one table that is too far ahead its yes, in the caller's transaction, and sends it: in the record that
 * waits, which goes behind all others so that a push on its way doesn't take it for sent, or in a new one. Whether any did.
 */
export const markWrongDates = async <TRow extends WeightRow, TRecord extends SyncPayload>(
  transaction: SqlDatabase,
  spec: Pick<SyncedTableSpec<TRow, TRecord>, 'table' | 'selectColumns' | 'toSyncRecord'>,
  { weights, phoneTime }: { weights: string; phoneTime: string },
): Promise<boolean> => {
  const at = await latestKnownTime(transaction, phoneTime)
  const early = (await transaction.getAll<{ id: string; day: string }>(weights)).filter(({ day }) => isSavedEarly(day, at))
  for (const { id } of early) {
    await transaction.run(`UPDATE ${spec.table} SET date_was_wrong = 1 WHERE id = ?`, [id])
    const waiting = await transaction.getFirst('SELECT 1 AS waiting FROM sync_outbox WHERE table_name = ? AND record_id = ?', [spec.table, id])
    if (!waiting) {
      await queueRow(transaction, spec, id, 'update')
      continue
    }
    await transaction.run("UPDATE sync_outbox SET record = json_set(record, '$.dateWasWrong', json('true')) WHERE table_name = ? AND record_id = ?", [spec.table, id])
    await moveToEndOfQueue(transaction, { table: spec.table, id })
  }
  return early.length > 0
}

/**
 * Whether the real weight before the newest one from the health app stays: the date of the newest was wrong, up to day 90
 * after it, or until a weight is typed for a later day. One typed with a wrong date itself doesn't count.
 */
export const keepsWeightBefore = async (db: SqlDatabase, { day, dateWasWrong }: { day: string; dateWasWrong: 0 | 1 }, today: string): Promise<boolean> => {
  const ageDays = Math.round((Date.parse(today) - Date.parse(day)) / (24 * hourMs))
  if (!dateWasWrong || !isPeriodicAnswerCurrent('weight', ageDays)) return false
  const typedLater = await db.getFirst(
    "SELECT 1 AS later FROM periodic_answers WHERE deleted = 0 AND answer_type = 'weight' AND date_was_wrong = 0 AND answered_on > ? AND answered_on <= ?",
    [day, today],
  )
  return typedLater === null
}
