import { saveAnswersIn } from './checkInRepository'
import { requireHealthAgreement, type CheckHealthAgreement } from './healthSave'
import type { SqlDatabase, WriteOptions } from './types'

export type DrinksFromLogs = {
  /** Today's check-in day: it and the 6 days before it are filled in. */
  today: string
  /** The number of drinks for a day's logged grams, rounded as for a log. */
  drinksFor: (alcoholGrams: number) => number
}

/**
 * The alcohol question was answered now: days with alcohol logged before get their drinks answer, marked as from a log (RF-214,
 * Dr. Fatima's step 1 ruling 5.10). Only days without a number; a day without logged alcohol stays unanswered. In the
 * transaction that stores the alcohol answer, so "No or rarely" never counts without them. Saved scores of past days stay, so
 * nothing goes on the list of scores to follow. Without a valid health agreement it throws, and the alcohol answer isn't stored either.
 */
export const fillDrinksFromLogsIn = async (
  transaction: SqlDatabase,
  { today, drinksFor }: DrinksFromLogs,
  options: WriteOptions,
  checkHealthAgreement: CheckHealthAgreement,
): Promise<void> => {
  const unanswered = await transaction.getAll<{ day: string; alcohol_grams: number }>(
    `SELECT food_days.day, food_days.alcohol_grams FROM food_days LEFT JOIN checkins ON checkins.day = food_days.day AND checkins.deleted = 0
     WHERE food_days.deleted = 0 AND food_days.alcohol_grams > 0 AND food_days.day BETWEEN date(?, '-6 days') AND ? AND checkins.drinks IS NULL
     ORDER BY food_days.day`,
    [today, today],
  )
  if (unanswered.length === 0) return
  await requireHealthAgreement(transaction, checkHealthAgreement)
  for (const { day, alcohol_grams } of unanswered) await saveAnswersIn(transaction, day, { drinks: drinksFor(alcohol_grams) }, { ...options, isFromLog: true })
}
