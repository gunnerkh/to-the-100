import { checkLatestHealthAnswer, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { writeProfile } from './profileRepository'
import type { SqlDatabase, WriteOptions } from './types'

export type WeeklyReviewStateRepository = {
  // The app's own JSON for `key`, or null. Local only, never synced.
  get: (key: string) => Promise<string | null>
  // `unlessHealthErasedSince`: as WriteOptions' (RF-101), checked in the write's own transaction; throws `healthErased`. This
  // and `setTypicalDay` throw `healthConsentRequired` without a valid health agreement (RF-250).
  set: (key: string, value: string, updatedAt: string, guard?: Pick<WriteOptions, 'unlessHealthErasedSince'>) => Promise<void>
  remove: (key: string) => Promise<void>
  // `profile.typical_day` (Build notes): a stable id, never translated. Kept in local state when no profile row exists.
  getTypicalDay: () => Promise<string | null>
  setTypicalDay: (typicalDay: string, updatedAt: string) => Promise<void>
}

const typicalDayKey = 'typicalDay'

export type ReviewStateEntry = { key: string; value: string }

// In the caller's transaction, which has checked the health agreement.
export const writeReviewStateIn = async (transaction: SqlDatabase, { key, value }: ReviewStateEntry, updatedAt: string): Promise<void> => {
  await transaction.run(
    'INSERT INTO weekly_review_state (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, value, updatedAt],
  )
}

// Local-only review state (migration 6, `weekly_review_state`) and the typical day on the profile. A typical day written
// to the profile is a real profile write: queued for sync in the same transaction (RF-89), and `onRecordChanged` runs.
export const createWeeklyReviewStateRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): WeeklyReviewStateRepository => {
  const get = async (key: string) => (await db.getFirst<{ value: string }>('SELECT value FROM weekly_review_state WHERE key = ?', [key]))?.value ?? null
  const set = (key: string, value: string, updatedAt: string, { unlessHealthErasedSince }: Pick<WriteOptions, 'unlessHealthErasedSince'> = {}) =>
    saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, (transaction) => writeReviewStateIn(transaction, { key, value }, updatedAt))

  return {
    get,
    set,
    remove: (key) => db.run('DELETE FROM weekly_review_state WHERE key = ?', [key]),
    getTypicalDay: async () => {
      const profile = await db.getFirst<{ typical_day: string | null }>('SELECT typical_day FROM profile WHERE deleted = 0 LIMIT 1')
      return profile?.typical_day ?? (await get(typicalDayKey))
    },
    setTypicalDay: (typicalDay, updatedAt) =>
      saveHealthInformation(db, { checkHealthAgreement }, async (transaction) => {
        const profile = await transaction.getFirst<{ id: string }>('SELECT id FROM profile WHERE deleted = 0 LIMIT 1')
        if (profile) {
          await writeProfile(transaction, profile.id, { typicalDay }, { updatedAt, onRecordChanged })
          return
        }
        await writeReviewStateIn(transaction, { key: typicalDayKey, value: typicalDay }, updatedAt)
      }),
  }
}
