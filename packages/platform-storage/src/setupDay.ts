import { checkInDayFor } from '@tothe100/core-scoring'
import type { SqlDatabase } from './types'

// Apart from setupAnswersRepository.ts, so periodicAnswersRepository.ts can use it without an import cycle.

/** The day setup finished, or the first check-in day when that isn't known; null when neither is. The app's `setupDayFor`. */
export const setupDayIn = async (transaction: SqlDatabase, completedAt: string): Promise<string | null> => {
  const finished = new Date(completedAt)
  if (!Number.isNaN(finished.getTime())) return checkInDayFor(finished)
  return (await transaction.getFirst<{ day: string | null }>('SELECT min(day) AS day FROM checkins WHERE deleted = 0'))?.day ?? null
}
