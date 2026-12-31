import { describeStorageFailure, StorageError } from '@tothe100/platform-storage'
import type { FailedWipe } from './wipeState'

/**
 * Why the database didn't open at the start, when that has its own screen (RF-191, MOB-006). `keyMissing`: its key is gone.
 * `damaged`: it can't be read, or its key has the wrong format. `needsUpdate`: a newer app made it, or its update failed.
 */
export type StartFault = 'keyMissing' | 'damaged' | 'needsUpdate' | 'phoneFull'

const startFaults: readonly unknown[] = ['keyMissing', 'damaged', 'needsUpdate', 'phoneFull'] satisfies StartFault[]

export const isStartFault = (mode: FailedWipe | null): mode is StartFault => startFaults.includes(mode)

/** Only these two offer "Delete and start again". */
export const canStartOver = (mode: FailedWipe | null): mode is 'keyMissing' | 'damaged' => mode === 'keyMissing' || mode === 'damaged'

// SQLite's words, because expo-sqlite gives no number for a migration's statements. They only choose a text, never a deletion.
const phoneFullPattern = /Error code 13\b|database or disk is full/
const notTheAppPattern = /malformed|not a database|is locked|disk I\/O error|out of memory|readonly database|unable to open database|locking protocol|authorization denied/

/** Null: no screen of its own, so the general error view shows, which only says to try again. */
export const startFaultOf = (error: unknown): StartFault | null => {
  const code = error instanceof StorageError ? error.code : null
  if (code === 'keyMissing') return 'keyMissing'
  if (code === 'databaseDamaged' || code === 'invalidStoredKey') return 'damaged'
  if (code === 'databaseNewerThanApp') return 'needsUpdate'
  const words = describeStorageFailure(error)
  if (phoneFullPattern.test(words)) return 'phoneFull'
  return code === 'migrationFailed' && !notTheAppPattern.test(words) ? 'needsUpdate' : null
}
