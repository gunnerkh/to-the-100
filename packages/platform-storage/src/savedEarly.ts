import { isPeriodicAnswerCurrent } from '@tothe100/core-scoring'
import { toMicroseconds } from './serverInstant'
import type { SqlDatabase } from './types'

// RF-279: a weight saved before its own day has a wrong date (the phone's clock was ahead). Told from the time it was last
// saved, so there is no column for it (architecture 5.3.4).

const hourMs = 3_600_000
// Nowhere on earth does a day begin earlier than this before it begins in UTC.
const earliestZoneHours = 14

/**
 * Whether a weight of `day` was certainly saved before that day had begun anywhere. Moments are compared, not local dates: a
 * weigh-in in the morning in Tokyo and then a flight west is not early. False for a time that can't be read.
 */
export const isSavedEarly = (day: string, updatedAt: string): boolean => {
  const saved = toMicroseconds(updatedAt)
  return saved !== null && saved < (Date.parse(`${day}T00:00:00Z`) - earliestZoneHours * hourMs) * 1000
}

type StoredWeight = { day: string; updatedAt: string }

/**
 * Whether the newest weight from the health app was saved early, so the real one before it stays: up to day 90 after its
 * date, or until a weight is typed for a later day. One typed too early itself doesn't count.
 */
export const keepsWeightBefore = async (db: SqlDatabase, { day, updatedAt }: StoredWeight, today: string): Promise<boolean> => {
  const ageDays = Math.round((Date.parse(today) - Date.parse(day)) / (24 * hourMs))
  if (!isSavedEarly(day, updatedAt) || !isPeriodicAnswerCurrent('weight', ageDays)) return false
  const typedLater = await db.getAll<StoredWeight>(
    "SELECT answered_on AS day, updated_at AS updatedAt FROM periodic_answers WHERE deleted = 0 AND answer_type = 'weight' AND answered_on > ? AND answered_on <= ?",
    [day, today],
  )
  return typedLater.every((typed) => isSavedEarly(typed.day, typed.updatedAt))
}
