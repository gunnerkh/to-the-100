import { profileFromHealthDetails, profileFromHealthKey, type ProfileFromHealthDetail } from './consts/profileFromHealthKeys'
import { saveHealthInformation, type HealthSaveGuard } from './healthSave'
import type { SqlDatabase } from './types'

// Profile asks once on a phone whether to save a detail found in the health app (docs/design/profile.md 10). The mark says
// "answered" only: no value, and not whether it was "Save" or "Don't save" (Dr. Fatima, 2 Jan 2027). It lives in `sync_state`
// (never queued, never sent) with class `health` (healthErase.ts).

/** Stores the mark, in the caller's transaction. With "Save" that is the one that stores the value (`ProfileRepository.save`). */
export const markProfileDetailAnswered = async (transaction: SqlDatabase, detail: ProfileFromHealthDetail): Promise<void> => {
  await transaction.run("INSERT INTO sync_state (key, value) VALUES (?, 'answered') ON CONFLICT (key) DO NOTHING", [profileFromHealthKey(detail)])
}

/**
 * "Don't save": the mark alone. After a health erase since the card's details were read it throws `healthErased`, and without
 * the health agreement `healthConsentRequired`; no mark then.
 */
export const noteProfileDetailNotSaved = (db: SqlDatabase, detail: ProfileFromHealthDetail, guard: HealthSaveGuard): Promise<void> =>
  saveHealthInformation(db, guard, (transaction) => markProfileDetailAnswered(transaction, detail))

export const readAnsweredProfileDetails = async (db: SqlDatabase): Promise<ProfileFromHealthDetail[]> => {
  const keys = profileFromHealthDetails.map(profileFromHealthKey)
  const stored = await db.getAll<{ key: string }>(`SELECT key FROM sync_state WHERE key IN (${keys.map(() => '?').join(', ')})`, keys)
  return profileFromHealthDetails.filter((detail) => stored.some(({ key }) => key === profileFromHealthKey(detail)))
}
