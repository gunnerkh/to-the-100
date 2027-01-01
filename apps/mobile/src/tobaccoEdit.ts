import { tobaccoInputForFinishedQuitPlan, yearsSinceQuitFor, type QuitAgoAnswer } from '@tothe100/core-scoring'
import { stoppedAgoOptions } from './consts'
import type { TobaccoAnswers, TobaccoProduct, TobaccoStatus } from './onboardingAnswers'
import { tobaccoRowFromOnboarding, type TobaccoRowValues } from './quitPlan'
import { isRowAnswerOld } from './tobaccoAge'

// The tobacco answer in Me → Profile (docs/design/profile.md 7.2, 7.3; architecture 6.3): what the screen starts with, and
// what a Save writes to the one tobacco row.

const answerStatus: Record<TobaccoRowValues['status'], TobaccoStatus> = { never: 'never', former: 'usedTo', current: 'yes', quitting: 'yes' }

const isSameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((item) => b.includes(item))

/** The answer to "When did you stop?" that fits an exact quit date. The whole years are core-scoring's. */
const stoppedAgoFrom = (quitDate: string, today: string): QuitAgoAnswer | null => {
  const { yearsSinceQuit } = tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: today, smokingAtHome: false })
  return stoppedAgoOptions.findLast(({ value }) => yearsSinceQuitFor(value) <= (yearsSinceQuit ?? 0))?.value ?? null
}

/**
 * "When did you stop?" as it was answered. Empty once the answer is too old, unless it was "More than 15 years ago": more
 * than a year has passed since, so the next range may be the right one (Halimat, 1 Jan 2027).
 */
const savedRangeOf = (row: TobaccoRowValues, setupDay: string | null, today: string): QuitAgoAnswer | null => {
  const range = row.stoppedAgo as QuitAgoAnswer | null
  return range !== 'over15' && isRowAnswerOld(row, setupDay, today) ? null : range
}

/** The screen's first answers: from the row, and the number a day from this phone's own answers, where it stays. */
export const tobaccoAnswersFrom = (row: TobaccoRowValues, onThisPhone: TobaccoAnswers, today: string, setupDay: string | null): TobaccoAnswers => {
  const status = answerStatus[row.status]
  const stoppedAgo = row.quitDate === null ? savedRangeOf(row, setupDay, today) : stoppedAgoFrom(row.quitDate, today)
  return {
    status,
    stoppedAgo: status === 'usedTo' ? stoppedAgo : null,
    products: status === 'yes' ? [...(row.products as TobaccoProduct[])] : [],
    perDay: status === 'yes' ? onThisPhone.perDay : null,
    wantsQuitPlan: status === 'yes' ? onThisPhone.wantsQuitPlan : null,
    smokeAtHome: row.smokingAtHome,
  }
}

const isSameAnswer = (a: TobaccoAnswers, b: TobaccoAnswers): boolean =>
  a.status === b.status && a.stoppedAgo === b.stoppedAgo && isSameSet(a.products, b.products)

const isSameRowAnswer = (a: TobaccoRowValues, b: TobaccoRowValues): boolean =>
  a.status === b.status && a.quitDate === b.quitDate && a.stoppedAgo === b.stoppedAgo && isSameSet(a.products, b.products)

export type TobaccoEdit = {
  /** The row the screen shows, and the answers it started with from it. */
  row: TobaccoRowValues
  shown: TobaccoAnswers
  answers: TobaccoAnswers
  /** The day of an answer whose own day isn't known (`setupDayFor`). */
  setupDay: string | null
}

/** `write`: the new row. `unchanged`: it says this already. `changedElsewhere`: another phone's plan or answer came between. */
export type TobaccoEditResult = { outcome: 'write'; row: TobaccoRowValues } | { outcome: 'unchanged' | 'changedElsewhere' }

/** What a Save does to the row as it is now (`current`), on the check-in day `today`. */
export const tobaccoEditFor = ({ row, shown, answers, setupDay }: TobaccoEdit, current: TobaccoRowValues, today: string): TobaccoEditResult => {
  if ((row.status === 'quitting') !== (current.status === 'quitting')) return { outcome: 'changedElsewhere' }
  const smokingAtHome = answers.smokeAtHome === shown.smokeAtHome ? current.smokingAtHome : answers.smokeAtHome
  const result = (next: TobaccoRowValues): TobaccoEditResult =>
    isSameRowAnswer(next, current) && next.smokingAtHome === current.smokingAtHome && next.answeredOn === current.answeredOn
      ? { outcome: 'unchanged' }
      : { outcome: 'write', row: next }

  // A change here never stops, moves or restarts a running plan (ruling 5.1).
  if (current.status === 'quitting') {
    const products = isSameSet(answers.products, shown.products) ? current.products : answers.products
    return result({ ...current, products, smokingAtHome })
  }
  // The same answer keeps its dates, an exact quit date too. One too old to count is answered today, and so is one with a
  // later day, saved while the phone's clock was ahead. Only the answer on the screen: nobody gave another one today.
  const isAhead = current.answeredOn !== null && current.answeredOn > today
  const isGivenToday = isAhead || isRowAnswerOld(current, setupDay, today)
  if (isSameAnswer(answers, shown) && !isGivenToday) return result({ ...current, smokingAtHome })
  if (!isSameRowAnswer(current, row)) return { outcome: 'changedElsewhere' }
  if (isSameAnswer(answers, shown)) return result({ ...current, smokingAtHome, answeredOn: today })
  const next = tobaccoRowFromOnboarding(answers, today)
  return next ? result({ ...next, smokingAtHome }) : { outcome: 'unchanged' }
}
