import { enqueueSyncChange } from './syncOutboxRepository'
import type { SqlDatabase, SyncPayload } from './types'

// The "first score seen" mark (RF-100, docs/product/stories/first-score-seen.md FS1; Dr. Fatima's ruling of 14 Dec
// 2026). Onboarding screen 8 shows the first score before an account exists, and nothing is queued before sign-in
// (RF-22). The phone keeps this mark instead: the check-in day only ("YYYY-MM-DD"), no score, level, answer or time of
// day. It lives in `sync_state` (a sync internal: never queued, never sent, so not in `phone.tables`; the export shows it
// as `phone.firstScoreSeen` while it exists, mobile `exportFlow.ts`) and its class is `health` in `syncStateMarkClasses`
// (healthErase.ts), so "Delete my health information" removes it in the erase's transaction. A product-improvement "no"
// removes it with the queued events (consents.ts); every wipe deletes it with the database. The app sends
// `first_score_seen` from it once, after sign-in, with both consents (mobile `appSync.ts`).

/** `sync_state` key: the check-in day the first score was seen, while the event waits for an account. */
export const firstScoreMarkKey = 'firstScore.seenDay'

/** Stores the mark. A mark already stored keeps its day: the 7-day limit counts from the first reveal. */
export const storeFirstScoreMark = async (db: SqlDatabase, checkInDay: string): Promise<void> => {
  await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING', [firstScoreMarkKey, checkInDay])
}

/** The mark's check-in day, or null without one. */
export const readFirstScoreMark = async (db: SqlDatabase): Promise<string | null> =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [firstScoreMarkKey]))?.value ?? null

export const clearFirstScoreMark = async (db: SqlDatabase): Promise<void> => {
  await db.run('DELETE FROM sync_state WHERE key = ?', [firstScoreMarkKey])
}

export type QueueFirstScoreEventInput = {
  /** The `events` record to queue (a name and a time only). */
  event: SyncPayload
  /** The once-per-install mark set with it, and its value. */
  sentKey: string
  sentAt: string
}

/**
 * Turns the mark into the queued event in ONE transaction: the event, the once-per-install mark, the mark removed.
 * Nothing is queued when the mark went in the meantime (an erase or a "no"), or the event was already sent: then the
 * mark is only removed. Answers whether the event was queued.
 */
export const queueFirstScoreEvent = async (db: SqlDatabase, { event, sentKey, sentAt }: QueueFirstScoreEventInput): Promise<boolean> => {
  let queued = false
  await db.transaction(async (transaction) => {
    if ((await readFirstScoreMark(transaction)) === null) return
    await clearFirstScoreMark(transaction)
    if (await transaction.getFirst('SELECT 1 AS sent FROM sync_state WHERE key = ?', [sentKey])) return
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [sentKey, sentAt])
    await enqueueSyncChange(transaction, 'events', event, 'insert')
    queued = true
  })
  return queued
}
