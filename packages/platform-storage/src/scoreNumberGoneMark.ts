import { isHealthErasedSince } from './healthErase'
import { scoreNumberGoneKey } from './consts/scoreNumberGoneKey'
import type { SqlDatabase, WriteOptions } from './types'

// The score last had no number (fewer than 6 measured areas), after a day that had one. A day without a number writes no
// `score_snapshots` row, so the latest row still holds the old number, and Home would show it for a moment on a cold start.
// It says yes only, no score and no area. It lives in `sync_state` (never queued, never sent) with class `health`
// (healthErase.ts), so "Delete my health information" removes it. `noteScoreNumber` leaves the rows as they are; `saveShownScore`
// (scoreSnapshotRepository.ts) changes the row and the mark together.

/** Stores or removes the mark, in the caller's transaction (`saveShownScore`: together with the day's row). */
export const setScoreNumberGone = async (transaction: SqlDatabase, isGone: boolean): Promise<void> => {
  if (isGone) await transaction.run("INSERT INTO sync_state (key, value) VALUES (?, 'yes') ON CONFLICT (key) DO NOTHING", [scoreNumberGoneKey])
  else await transaction.run('DELETE FROM sync_state WHERE key = ?', [scoreNumberGoneKey])
}

/** Stores or removes the mark. Nothing is written after a health erase since the score's data was read (RF-131). */
export const noteScoreNumber = async (db: SqlDatabase, hasNumber: boolean, { unlessHealthErasedSince }: Pick<WriteOptions, 'unlessHealthErasedSince'> = {}): Promise<void> => {
  await db.transaction(async (transaction) => {
    if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
    await setScoreNumberGone(transaction, !hasNumber)
  })
}

export const isScoreNumberGone = async (db: SqlDatabase): Promise<boolean> =>
  Boolean(await db.getFirst('SELECT 1 AS gone FROM sync_state WHERE key = ?', [scoreNumberGoneKey]))
