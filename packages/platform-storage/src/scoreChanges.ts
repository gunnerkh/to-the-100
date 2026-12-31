import { currentScoringConfig } from '@tothe100/core-scoring'
import { scoreChangesKey } from './consts/scoreChangesKey'
import type { SqlDatabase } from './types'

// What the stored past scores still have to follow (RF-223, RF-236, RF-237): a deleted or late reading, a deleted weight or
// waist, cleared sleep times. Stored, not kept in memory, so closing the app before the past days are scored again loses nothing.
// One JSON value in `sync_state`: on this phone only, never queued or sent, not in the export. Its class is `health` in
// `syncStateMarkClasses`, so "Delete my health information" removes it, and every wipe deletes it with the database.

export const scoreChangeKinds = ['readingArrived', 'readingDeleted', 'weightDeleted', 'waistDeleted', 'sleepCleared'] as const

export type ScoreChangeKind = (typeof scoreChangeKinds)[number]

/** "The scores from `day` up to yesterday have to follow this." No value, no row id, no answer. */
export type ScoreChange = {
  kind: ScoreChangeKind
  /** Check-in day, "YYYY-MM-DD". */
  day: string
  /** New each time the entry is added, so a pass never clears a change that came while it ran. */
  token: string
}

/**
 * The day of the entries for a list that can't be read: earlier than any score. Callers keep to their own bounds and don't
 * walk the days from here.
 */
export const unreadableChangesDay = '2000-01-01'

// Not random, so the pass that followed these entries can clear them.
const unreadableToken = 'unreadable'

// A change may be lost here, and nobody would notice. So it counts as every change on every day: scoring a day again that
// needn't be is harmless, a deleted reading that stays in a score is not. It never proves a deletion (`isDeletionOnDay`),
// because another phone's row can't be brought back.
const unreadableChanges: readonly ScoreChange[] = scoreChangeKinds.map((kind) => ({ kind, day: unreadableChangesDay, token: unreadableToken }))

const isDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  // The second check refuses 30 February, which some engines read as 2 March.
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

const isKind = (value: unknown): value is ScoreChangeKind => scoreChangeKinds.some((kind) => kind === value)

const toScoreChange = (entry: unknown): ScoreChange | null => {
  if (typeof entry !== 'object' || entry === null || !('kind' in entry) || !('day' in entry) || !('token' in entry)) return null
  const { kind, day, token } = entry
  return isKind(kind) && isDay(day) && typeof token === 'string' && token !== '' ? { kind, day, token } : null
}

const parsed = (value: string): readonly ScoreChange[] => {
  try {
    const entries: unknown = JSON.parse(value)
    if (!Array.isArray(entries)) return unreadableChanges
    const changes = entries.map(toScoreChange)
    const readable = changes.filter((change) => change !== null)
    return readable.length === changes.length ? readable : [...readable, ...unreadableChanges]
  } catch {
    return unreadableChanges
  }
}

const isSame = (first: ScoreChange, second: ScoreChange) => first.kind === second.kind && first.day === second.day && first.token === second.token

const write = async (transaction: SqlDatabase, changes: readonly ScoreChange[]) => {
  if (changes.length === 0) await transaction.run('DELETE FROM sync_state WHERE key = ?', [scoreChangesKey])
  else
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      scoreChangesKey,
      JSON.stringify(changes),
    ])
}

const newToken = async (db: SqlDatabase): Promise<string> => {
  const row = await db.getFirst<{ token: string }>('SELECT lower(hex(randomblob(16))) AS token')
  if (!row) throw new Error('score changes: no token')
  return row.token
}

/**
 * The changes still to follow. A value that can't be read gives every kind from `unreadableChangesDay`.
 * Read this first and the readings and weights after it: a change that is in the list is then also in the rows.
 */
export const readScoreChanges = async (db: SqlDatabase): Promise<readonly ScoreChange[]> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [scoreChangesKey])
  return row ? parsed(row.value) : []
}

/**
 * Adds a change, in the caller's transaction: the one that deletes or stores the row. One entry per kind and day; adding it
 * again gives it a new token. Throws for a day that isn't a date, so the change itself is not made either.
 */
export const addScoreChange = async (transaction: SqlDatabase, { kind, day }: Pick<ScoreChange, 'kind' | 'day'>): Promise<void> => {
  if (!isDay(day)) throw new RangeError('score changes: the day is not a date')
  const others = (await readScoreChanges(transaction)).filter((change) => change.kind !== kind || change.day !== day)
  await write(transaction, [...others, { kind, day, token: await newToken(transaction) }])
}

/**
 * `addScoreChange` for the day of a stored row, which nobody checked: a day that isn't a date is left out. It counted in no
 * score, and it must stop neither the sync nor a delete.
 */
export const addScoreChangeOfRow = async (transaction: SqlDatabase, { kind, day }: { kind: ScoreChangeKind; day: string | null }): Promise<void> => {
  if (isDay(day)) await addScoreChange(transaction, { kind, day })
}

/** Those of `seen` that are still stored: not cleared, and not added again since. For a pass that works from an older read. */
export const keepStoredScoreChanges = async (db: SqlDatabase, seen: readonly ScoreChange[]): Promise<readonly ScoreChange[]> => {
  if (seen.length === 0) return []
  const stored = await readScoreChanges(db)
  return seen.filter((change) => stored.some((other) => isSame(change, other)))
}

/**
 * Removes the changes of a pass that worked to its end: the past days and today's row. One that was added again since `seen`
 * was read has another token and stays.
 */
export const clearScoreChanges = async (db: SqlDatabase, seen: readonly ScoreChange[]): Promise<void> => {
  if (seen.length === 0) return
  await db.transaction(async (transaction) => {
    const stored = await readScoreChanges(transaction)
    const left = stored.filter((change) => !seen.some((other) => isSame(change, other)))
    if (left.length < stored.length) await write(transaction, left)
  })
}

const daysFromTo = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

/** Whether the score of `day` may count what changed. A night counts for a few days only; a list that can't be read for every day. */
export const isChangeOnDay = ({ kind, day: from }: ScoreChange, day: string): boolean =>
  from <= day && (kind !== 'sleepCleared' || from === unreadableChangesDay || daysFromTo(from, day) < currentScoringConfig.windows.sleepNights)

/** Whether something was deleted that the score of `day` may have used. */
export const isDeletionOnDay = (changes: readonly ScoreChange[], day: string): boolean =>
  changes.some((change) => change.kind !== 'readingArrived' && change.token !== unreadableToken && isChangeOnDay(change, day))
