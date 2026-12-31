import { checkInDayFor } from '@tothe100/core-scoring'
import { isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, type CheckHealthAgreement } from './healthSave'
import { scoringAnswersKey } from './scoringAnswersKey'
import { setupAnswersCopiedKey } from './setupAnswersKeys'
import type { SqlDatabase } from './types'

// The answers the score is worked out from, as this phone last scored with them, and the check-in day each one changed
// (RF-219, mobile `scoringAnswers.ts`): a changed answer counts from that day, and earlier days keep the score they have.
// One JSON value in `sync_state`: on this phone only, never queued or sent. Its class is `health` in
// `syncStateMarkClasses`, so "Delete my health information" removes it, and every wipe deletes it with the database.

export const scoringAnswerNames = ['birthYear', 'sex', 'heightCm', 'wheelchair', 'alcohol', 'tobacco', 'setupWeight', 'setupClosePeople', 'bloodSugarLeftOut'] as const

export type ScoringAnswerName = (typeof scoringAnswerNames)[number]

/** Each answer as text, to compare with the last one. */
export type ScoringAnswerValues = Readonly<Record<ScoringAnswerName, string>>

/** The check-in day each answer changed, or its row was last written before this phone's first note; left out when neither is known. */
export type ScoringAnswerChanges = Readonly<Partial<Record<ScoringAnswerName, string>>>

export type NoteScoringAnswersOptions = {
  /** Today's check-in day. */
  day: string
  /** Nothing is stored after a health erase since this count: the answers were read before it. */
  unlessHealthErasedSince?: number
  /** The app's own check, with text versions and countries. Left out: the latest answer has to be a "yes". */
  checkHealthAgreement?: CheckHealthAgreement
}

type NotedAnswer = { value: string; changedOn: string | null }

type AnswerNotes = Partial<Record<ScoringAnswerName, NotedAnswer>>

const profileWrite = 'SELECT updated_at FROM profile WHERE deleted = 0'

// When the row that holds an answer was last written: another phone's answer can arrive a day after it was given. The
// time is never earlier than the answer's own. Without a row (the alcohol answer before its copy) the day is the one the
// change is seen on.
const lastWriteQueries: Readonly<Partial<Record<ScoringAnswerName, string>>> = {
  birthYear: profileWrite,
  sex: profileWrite,
  heightCm: profileWrite,
  wheelchair: profileWrite,
  alcohol: "SELECT updated_at FROM setup_answers WHERE question = 'alcohol' AND deleted = 0",
  tobacco: 'SELECT updated_at FROM tobacco WHERE deleted = 0',
  // Left out has its own day. Turned back on has none; the row also holds the units, so a later change of a unit can
  // only make the day later, as for the profile.
  bloodSugarLeftOut: 'SELECT updated_at, blood_sugar_left_out_on AS answered_on FROM health_number_settings WHERE deleted = 0',
}

// The one-time copy moves these to dated answers (setupAnswersRepository.ts): gone from the setup answers is then no change.
const movedByCopy: readonly ScoringAnswerName[] = ['setupWeight', 'setupClosePeople']

const isNotedAnswer = (entry: unknown): entry is NotedAnswer => {
  if (typeof entry !== 'object' || entry === null) return false
  const { value, changedOn } = entry as Record<string, unknown>
  return typeof value === 'string' && (changedOn === null || typeof changedOn === 'string')
}

const parsed = (stored: string | undefined): AnswerNotes => {
  if (stored === undefined) return {}
  try {
    const data: unknown = JSON.parse(stored)
    if (typeof data !== 'object' || data === null) return {}
    return Object.fromEntries(Object.entries(data).filter(([, entry]) => isNotedAnswer(entry)))
  } catch {
    // Unreadable: as on the first start.
    return {}
  }
}

const readState = async (db: SqlDatabase, key: string): Promise<string | undefined> =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value

const noLaterThan = (day: string, writtenOn: string | null): string | null => (writtenOn !== null && writtenOn > day ? day : writtenOn)

const lastWriteDay = async (db: SqlDatabase, name: ScoringAnswerName): Promise<string | null> => {
  const query = lastWriteQueries[name]
  const row = query === undefined ? null : await db.getFirst<{ updated_at: string; answered_on?: string | null }>(query)
  const answeredOn = row?.answered_on ?? null
  const writtenAt = new Date(row?.updated_at ?? '')
  if (Number.isNaN(writtenAt.getTime())) return answeredOn
  // An answer given after midnight can have the new calendar date: it belongs to the check-in day of its write.
  const writtenOn = checkInDayFor(writtenAt)
  return answeredOn === null ? writtenOn : noLaterThan(writtenOn, answeredOn)
}

/**
 * Notes the answers as they are now, and returns the day each last changed. Null, with nothing noted: the health agreement
 * doesn't count (RF-250), so no score may be worked out.
 */
export const noteScoringAnswers = async (
  db: SqlDatabase,
  answers: ScoringAnswerValues,
  { day, unlessHealthErasedSince, checkHealthAgreement = checkLatestHealthAnswer }: NoteScoringAnswersOptions,
): Promise<ScoringAnswerChanges | null> => {
  const next: AnswerNotes = {}
  let isRefused = false
  await db.transaction(async (transaction) => {
    if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
    isRefused = (await checkHealthAgreement(transaction)) !== null
    if (isRefused) return
    const stored = await readState(transaction, scoringAnswersKey)
    const known = parsed(stored)
    for (const name of scoringAnswerNames) {
      const value = answers[name]
      const before = known[name]
      if (before === undefined) {
        // The first note (a new phone, or the first start after the update): the answer may have changed today.
        next[name] = { value, changedOn: noLaterThan(day, await lastWriteDay(transaction, name)) }
        continue
      }
      if (before.value === value) {
        next[name] = before
        continue
      }
      if (movedByCopy.includes(name) && (await readState(transaction, setupAnswersCopiedKey)) !== undefined) {
        next[name] = { value, changedOn: before.changedOn }
        continue
      }
      const changedOn = noLaterThan(day, await lastWriteDay(transaction, name)) ?? day
      next[name] = { value, changedOn: before.changedOn !== null && before.changedOn > changedOn ? before.changedOn : changedOn }
    }
    const text = JSON.stringify(next)
    if (text === stored) return
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [scoringAnswersKey, text])
  })
  if (isRefused) return null
  return Object.fromEntries(Object.entries(next).flatMap(([name, { changedOn }]) => (changedOn === null ? [] : [[name, changedOn]])))
}
