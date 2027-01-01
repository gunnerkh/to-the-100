import { healthErasedError, isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { writeProfile } from './profileRepository'
import type { SqlDatabase, WriteOptions } from './types'

export type WeeklyReviewStateRepository = {
  // The app's own JSON for `key`, or null. Local only, never synced.
  get: (key: string) => Promise<string | null>
  // `unlessHealthErasedSince`: as WriteOptions' (RF-101), checked in the write's own transaction; throws `healthErased`.
  set: (key: string, value: string, updatedAt: string, guard?: Pick<WriteOptions, 'unlessHealthErasedSince' | 'needsHealthConsent'>) => Promise<void>
  remove: (key: string) => Promise<void>
  // `profile.typical_day` (Build notes): a stable id, never translated. Kept in local state when no profile row exists.
  getTypicalDay: () => Promise<string | null>
  setTypicalDay: (typicalDay: string, updatedAt: string) => Promise<void>
}

const typicalDayKey = 'typicalDay'

// Local-only review state (migration 6, `weekly_review_state`) and the typical day on the profile. A typical day written
// to the profile is a real profile write: queued for sync in the same transaction (RF-89), and `onRecordChanged` runs.
export const createWeeklyReviewStateRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): WeeklyReviewStateRepository => {
  const get = async (key: string) => (await db.getFirst<{ value: string }>('SELECT value FROM weekly_review_state WHERE key = ?', [key]))?.value ?? null
  const set = (key: string, value: string, updatedAt: string, guard: Pick<WriteOptions, 'unlessHealthErasedSince' | 'needsHealthConsent'> = {}) =>
    db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, guard.unlessHealthErasedSince)) throw healthErasedError()
      if (guard.needsHealthConsent) await requireHealthAgreement(transaction, checkHealthAgreement)
      await transaction.run(
        'INSERT INTO weekly_review_state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
        [key, value, updatedAt],
      )
    })

  return {
    get,
    set,
    remove: (key) => db.run('DELETE FROM weekly_review_state WHERE key = ?', [key]),
    getTypicalDay: async () => {
      const profile = await db.getFirst<{ typical_day: string | null }>('SELECT typical_day FROM profile WHERE deleted = 0 LIMIT 1')
      return profile?.typical_day ?? (await get(typicalDayKey))
    },
    setTypicalDay: (typicalDay, updatedAt) =>
      db.transaction(async (transaction) => {
        const profile = await transaction.getFirst<{ id: string }>('SELECT id FROM profile WHERE deleted = 0 LIMIT 1')
        if (profile) {
          await writeProfile(transaction, profile.id, { typicalDay }, { updatedAt, onRecordChanged })
          return
        }
        await transaction.run(
          'INSERT INTO weekly_review_state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
          [typicalDayKey, typicalDay, updatedAt],
        )
      }),
  }
}
