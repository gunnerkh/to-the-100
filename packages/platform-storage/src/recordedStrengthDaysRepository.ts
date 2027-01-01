import { healthEraseStateKeys, isHealthErasedSince, localDayOf } from './healthErase'
import type { CheckHealthAgreement } from './healthSave'
import type { SqlDatabase } from './types'

// Which finished days had recorded strength, for the weeks the health app can no longer give (scoring spec 6.4). The rules are
// Dr. Fatima's ruling of 2 January 2027, section 2 (docs/compliance/rulings-2027-01-02-workouts-in-the-score.md). Only on this
// phone: never sent, never for buddies, AI, notifications, events or crash reports, and no screen shows a single day.

/** A calendar day ("YYYY-MM-DD") and whether it had at least 10 minutes of recorded strength (core-scoring). */
export type StrengthDay = { day: string; hasStrength: boolean }

/** A reading of the health app's workouts that finished. */
export type StrengthDaysReading = {
  /** The calendar day it was read on, which was still going. */
  readOn: string
  /** Whether workouts may be read. Null: not known, as always on an iPhone. */
  canRead: boolean | null
  /** Whether any workout, of any kind, came back in the whole period. */
  hasWorkouts: boolean
  /** Every day read from its midnight on, and `readOn` as far as it had gone. A day that was read only in part isn't here. */
  days: readonly StrengthDay[]
}

/** A row is deleted at the first app start more than this many days after its day. */
export const strengthDayKeptDays = 49

const daysPerWeek = 7

export type SaveStrengthDaysOptions = {
  /**
   * Whether the day is in at least one review week that may count from recordings (Dr. Fatima, 2 January 2027,
   * rulings-2027-01-02-step3.md, section 5): not before the first weekly review, and not in a week whose review day fell
   * between a "no" to health information and the new "yes". Other days get no row, and a row they have is deleted. Null: not
   * known, so nothing is saved or deleted. Give null while an answer to the agreement may still be missing here: a row
   * older than the health app's own days can't be read again.
   */
  mayCount: ((day: string) => boolean) | null
  /** The erase count from before the reading (`readHealthEraseCount`). */
  unlessHealthErasedSince: number
}

export type RecordedStrengthDaysRepository = {
  /**
   * Saves every finished day of the reading, all or none, and corrects saved ones both ways. Null (no access, or the reading
   * failed) changes nothing, and neither does a reading from before a health erase or without a valid health agreement: nobody
   * waits for this save, so it says nothing (as `healthWeightRepository.settleReading`).
   *
   * Gives the saved days that changed between yes and no, and the strength days deleted because they may not count, oldest first:
   * past scores follow those, once per change (ruling, section 1). A day saved for the first time isn't a change.
   */
  saveReading: (reading: StrengthDaysReading | null, options: SaveStrengthDaysOptions) => Promise<string[]>
  /**
   * Every saved day from `firstDay` on, oldest first, in one read: the caller keeps it for all the weeks and past days it works out
   * (`strengthDaysOfWeek`). Empty while the health agreement doesn't count.
   */
  listDays: (firstDay: string) => Promise<StrengthDay[]>
  /** For every app start, with health information off too. */
  deleteExpired: (today: string) => Promise<void>
}

const addDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

/** An iPhone never says whether workouts may be read, so there "none at all" can also mean that they may not. */
const isKnown = ({ canRead, hasWorkouts }: StrengthDaysReading): boolean => canRead === true || (canRead === null && hasWorkouts)

type StrengthDayRow = { day: string; has_strength: number }

const toStrengthDay = ({ day, has_strength: hasStrength }: StrengthDayRow): StrengthDay => ({ day, hasStrength: hasStrength === 1 })

/**
 * The strength days of the 7 days that end on `weekEnd`, oldest first. Null is "not answered": a day isn't known, or the week has no
 * strength day. `today` comes only from `reading`, every other day only from `saved` (`listDays`). The person's own answer
 * wins over this (core-scoring `strengthDaysForWeek`).
 *
 * `today` is the calendar day now, or the day of `reading` if that is earlier. Never the past day that is being scored: that day's
 * saved row would then be ignored, and after a failed reading the whole week would be missing.
 */
export const strengthDaysOfWeek = (
  weekEnd: string,
  { saved, today, reading }: { saved: readonly StrengthDay[]; today: string; reading: StrengthDaysReading | null },
): string[] | null => {
  const firstDay = addDays(weekEnd, 1 - daysPerWeek)
  // After a flight west, today can have a row from before: the day is going on again.
  const finished = saved.filter(({ day }) => day !== today)
  const going = reading && isKnown(reading) ? reading.days.filter(({ day }) => day === today) : []
  const week = [...finished, ...going].filter(({ day }) => day >= firstDay && day <= weekEnd)
  if (week.length < daysPerWeek) return null
  const strengthDays = week.filter(({ hasStrength }) => hasStrength).map(({ day }) => day)
  return strengthDays.length > 0 ? strengthDays.sort() : null
}

/** The last day that "Delete my health information" covers. It is never filled in again. */
const lastErasedDay = async (db: SqlDatabase): Promise<string | null> => {
  const row = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEraseStateKeys.importSince])
  return row ? localDayOf(row.value) : null
}

export const createRecordedStrengthDaysRepository = (
  db: SqlDatabase,
  { checkHealthAgreement }: { checkHealthAgreement: CheckHealthAgreement },
): RecordedStrengthDaysRepository => {
  return {
    saveReading: async (reading, { mayCount, unlessHealthErasedSince }) => {
      if (!reading || !isKnown(reading) || mayCount === null) return []
      const firstDay = addDays(reading.readOn, -strengthDayKeptDays)
      const changedDays: string[] = []
      await db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
        if ((await checkHealthAgreement(transaction)) !== null) return
        const erasedDay = await lastErasedDay(transaction)
        const rows = await transaction.getAll<StrengthDayRow>('SELECT day, has_strength FROM recorded_strength_days')
        const saved = new Map(rows.map(toStrengthDay).map(({ day, hasStrength }) => [day, hasStrength]))
        for (const { day, hasStrength } of reading.days) {
          const isFinished = day < reading.readOn
          if (!isFinished || day < firstDay || (erasedDay !== null && day <= erasedDay) || !mayCount(day)) continue
          await transaction.run(
            'INSERT INTO recorded_strength_days (day, has_strength) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET has_strength = excluded.has_strength',
            [day, hasStrength ? 1 : 0],
          )
          if (saved.has(day) && saved.get(day) !== hasStrength) changedDays.push(day)
        }
        for (const [day, hadStrength] of saved) {
          if (mayCount(day)) continue
          await transaction.run('DELETE FROM recorded_strength_days WHERE day = ?', [day])
          if (hadStrength) changedDays.push(day)
        }
      })
      return changedDays.sort()
    },

    listDays: async (firstDay) => {
      if ((await checkHealthAgreement(db)) !== null) return []
      const rows = await db.getAll<StrengthDayRow>('SELECT day, has_strength FROM recorded_strength_days WHERE day >= ? ORDER BY day', [firstDay])
      return rows.map(toStrengthDay)
    },

    deleteExpired: (today) => db.run('DELETE FROM recorded_strength_days WHERE day < ?', [addDays(today, -strengthDayKeptDays)]),
  }
}
