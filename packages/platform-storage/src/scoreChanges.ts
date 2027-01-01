import { checkInDayFor, currentScoringConfig } from '@tothe100/core-scoring'
import { scoreChangesKey } from './consts/scoreChangesKey'
import { dayBefore } from './dayBefore'
import type { SqlDatabase } from './types'

// What the stored past scores still have to follow (RF-223, RF-236, RF-237): a deleted or late reading, a deleted weight or
// waist, cleared sleep times, and an answer that counts on a past day (RF-243). Stored, not kept in memory, so closing the app before the past days are scored again loses nothing.
// One JSON value in `sync_state`: on this phone only, never queued or sent, not in the export. An entry ends after 7 days. Its class is `health` in
// `syncStateMarkClasses`, so "Delete my health information" removes it, and every wipe deletes it with the database.

// `checkInAnswered`: the check-in of `day`, and only that day. `weeklyAnswered`: a weekly or periodic answer that counts from `day`.
export const scoreChangeKinds = ['readingArrived', 'readingDeleted', 'weightDeleted', 'waistDeleted', 'sleepCleared', 'checkInAnswered', 'weeklyAnswered'] as const

export type ScoreChangeKind = (typeof scoreChangeKinds)[number]

/** "The scores from `day` up to yesterday have to follow this." No value, no row id, no answer. */
export type ScoreChange = {
  kind: ScoreChangeKind
  /** Check-in day, "YYYY-MM-DD". */
  day: string
  /** New each time the entry is added, so a pass never clears a change that came while it ran. */
  token: string
  /**
   * `day` may be one too early (`firstDayOfDeletedReading`). It is scored again, but there the deletion proves nothing: an answer
   * that changed later keeps its area, and another phone's row stays. From the day after it counts like any other.
   */
  isFirstDayGuess?: true
}

const deletionKinds: ReadonlySet<ScoreChangeKind> = new Set(['readingDeleted', 'weightDeleted', 'waistDeleted', 'sleepCleared'])

type NewScoreChange = Omit<ScoreChange, 'token'>

/** As stored. `addedOn`: the check-in day it was added, as past scores go by, for its end (`expireScoreChanges`). Null: not known yet. */
type StoredChange = ScoreChange & { addedOn: string | null }

/**
 * The first day a deleted reading may have been in the score. That is the day it was saved, in the time zone of then, which only
 * `date_set_on` tells. Without it, or with a later one (the date was changed), a flight east can have moved the day this phone
 * works out now one day on. So it starts on the day before, as a guess (RF-283).
 */
export const firstDayOfDeletedReading = ({ savedAt, dateSetOn }: { savedAt: string; dateSetOn: string | null }): Omit<NewScoreChange, 'kind'> => {
  const savedDay = checkInDayFor(new Date(savedAt))
  if (dateSetOn !== null && dateSetOn <= savedDay) return { day: dateSetOn }
  // One nobody can read stays as it is: `addScoreChangeOfRow` leaves it out.
  return isDay(savedDay) ? { day: dayBefore(savedDay), isFirstDayGuess: true } : { day: savedDay }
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
const unreadableChanges: readonly StoredChange[] = scoreChangeKinds.map((kind) => ({ kind, day: unreadableChangesDay, token: unreadableToken, addedOn: null }))

const isDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  // The second check refuses 30 February, which some engines read as 2 March.
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

const isKind = (value: unknown): value is ScoreChangeKind => scoreChangeKinds.some((kind) => kind === value)

const toStoredChange = (entry: unknown): StoredChange | null => {
  if (typeof entry !== 'object' || entry === null || !('kind' in entry) || !('day' in entry) || !('token' in entry)) return null
  const { kind, day, token } = entry
  const addedOn = 'addedOn' in entry && isDay(entry.addedOn) ? entry.addedOn : null
  const guess = 'isFirstDayGuess' in entry && entry.isFirstDayGuess === true ? { isFirstDayGuess: true as const } : {}
  return isKind(kind) && isDay(day) && typeof token === 'string' && token !== '' ? { kind, day, token, addedOn, ...guess } : null
}

const parsed = (value: string): readonly StoredChange[] => {
  try {
    const entries: unknown = JSON.parse(value)
    if (!Array.isArray(entries)) return unreadableChanges
    const changes = entries.map(toStoredChange)
    const readable = changes.filter((change) => change !== null)
    return readable.length === changes.length ? readable : [...readable, ...unreadableChanges]
  } catch {
    return unreadableChanges
  }
}

const isSame = (first: ScoreChange, second: ScoreChange) => first.kind === second.kind && first.day === second.day && first.token === second.token

const write = async (transaction: SqlDatabase, changes: readonly StoredChange[]) => {
  if (changes.length === 0) await transaction.run('DELETE FROM sync_state WHERE key = ?', [scoreChangesKey])
  else
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      scoreChangesKey,
      JSON.stringify(changes),
    ])
}

const newMark = async (db: SqlDatabase): Promise<{ token: string; addedOn: string }> => {
  const row = await db.getFirst<{ token: string }>('SELECT lower(hex(randomblob(16))) AS token')
  if (!row) throw new Error('score changes: no token')
  return { token: row.token, addedOn: checkInDayFor(new Date()) }
}

const readStored = async (db: SqlDatabase): Promise<readonly StoredChange[]> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [scoreChangesKey])
  return row ? parsed(row.value) : []
}

/**
 * The changes still to follow. A value that can't be read gives every kind from `unreadableChangesDay`.
 * Read this first and the readings and weights after it: a change that is in the list is then also in the rows.
 */
export const readScoreChanges = async (db: SqlDatabase): Promise<readonly ScoreChange[]> =>
  (await readStored(db)).map(({ addedOn: _addedOn, ...change }) => change)

/**
 * Adds a change, in the caller's transaction: the one that deletes or stores the row. One entry per kind and day; adding it
 * again gives it a new token. A guess stays one only while every change of that kind and day is a guess. Throws for a day that
 * isn't a date, so the change itself is not made either.
 */
export const addScoreChange = async (transaction: SqlDatabase, { kind, day, isFirstDayGuess }: NewScoreChange): Promise<void> => {
  if (!isDay(day)) throw new RangeError('score changes: the day is not a date')
  const stored = await readStored(transaction)
  const isSameDay = (change: ScoreChange) => change.kind === kind && change.day === day
  const isGuess = isFirstDayGuess === true && stored.filter(isSameDay).every((change) => change.isFirstDayGuess)
  await write(transaction, [...stored.filter((change) => !isSameDay(change)), { kind, day, ...(await newMark(transaction)), ...(isGuess ? { isFirstDayGuess: true } : {}) }])
}

/**
 * `addScoreChange` for the day of a stored row, which nobody checked: a day that isn't a date is left out. It counted in no
 * score, and it must stop neither the sync nor a delete.
 */
export const addScoreChangeOfRow = async (transaction: SqlDatabase, { day, ...change }: Omit<NewScoreChange, 'day'> & { day: string | null }): Promise<void> => {
  if (isDay(day)) await addScoreChange(transaction, { ...change, day })
}

/**
 * `addScoreChangeOfRow` for an answer saved at `savedAt`: only when it counts on a day before the check-in day of then that can
 * still be scored again.
 */
export const addAnswerChange = async (transaction: SqlDatabase, { kind, day }: { kind: 'checkInAnswered' | 'weeklyAnswered'; day: string | null }, savedAt: string): Promise<void> => {
  const savedDay = checkInDayFor(new Date(savedAt))
  if (day === null || day >= savedDay || (kind === 'checkInAnswered' && daysFromTo(day, savedDay) > scoreChangeDays)) return
  await addScoreChangeOfRow(transaction, { kind, day })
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
    const stored = await readStored(transaction)
    const left = stored.filter((change) => !seen.some((other) => isSame(change, other)))
    if (left.length < stored.length) await write(transaction, left)
  })
}

const daysFromTo = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

/** Past scores follow a change for this many days: older days are never scored again. */
export const scoreChangeDays = 7

/**
 * Ends the entries that were added more than `scoreChangeDays` check-in days ago (RF-272, Dr. Fatima's ruling of 1 January 2027). At
 * every start of the app, also without a valid health agreement: then no score follows them, and they would stay. One without a
 * date, or with a later one than now (the clock was set back), counts from this start.
 */
export const expireScoreChanges = (db: SqlDatabase, now: Date): Promise<void> =>
  db.transaction(async (transaction) => {
    const today = checkInDayFor(now)
    const stored = await readStored(transaction)
    const left = stored
      .map((change) => ({ ...change, addedOn: change.addedOn === null || change.addedOn > today ? today : change.addedOn }))
      .filter(({ addedOn }) => daysFromTo(addedOn, today) <= scoreChangeDays)
    if (JSON.stringify(left) !== JSON.stringify(stored)) await write(transaction, left)
  })

/** Whether the score of `day` may count what changed. A night counts for a few days only; a list that can't be read for every day. */
export const isChangeOnDay = ({ kind, day: from }: ScoreChange, day: string): boolean =>
  from <= day &&
  (from === unreadableChangesDay ||
    ((kind !== 'sleepCleared' || daysFromTo(from, day) < currentScoringConfig.windows.sleepNights) && (kind !== 'checkInAnswered' || from === day)))

/** Whether something was deleted that the score of `day` may have used. A day that is only a guess proves nothing. */
export const isDeletionOnDay = (changes: readonly ScoreChange[], day: string): boolean =>
  changes.some((change) => deletionKinds.has(change.kind) && change.token !== unreadableToken && isChangeOnDay(change, day) && !(change.isFirstDayGuess && change.day === day))
