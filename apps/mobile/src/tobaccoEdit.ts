import { tobaccoInputForFinishedQuitPlan, yearsSinceQuitFor, type QuitAgoAnswer } from '@tothe100/core-scoring'
import { stoppedAgoOptions, tobaccoAnswerMonths } from './consts'
import type { TobaccoAnswers, TobaccoProduct, TobaccoStatus } from './onboardingAnswers'
import { tobaccoRowFromOnboarding, type TobaccoRowValues } from './quitPlan'

// The tobacco answer in Me → Profile (docs/design/profile.md 7.2, 7.3; architecture 6.3): what the screen starts with, and
// what a Save writes to the one tobacco row.

const answerStatus: Record<TobaccoRowValues['status'], TobaccoStatus> = { never: 'never', former: 'usedTo', current: 'yes', quitting: 'yes' }

const isSameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((item) => b.includes(item))

/** The answer to "When did you stop?" that fits an exact quit date. The whole years are core-scoring's. */
const stoppedAgoFrom = (quitDate: string, today: string): QuitAgoAnswer | null => {
  const { yearsSinceQuit } = tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay: today, smokingAtHome: false })
  return stoppedAgoOptions.findLast(({ value }) => yearsSinceQuitFor(value) <= (yearsSinceQuit ?? 0))?.value ?? null
}

/** The screen's first answers: from the row, and the number a day from this phone's own answers, where it stays. */
export const tobaccoAnswersFrom = (row: TobaccoRowValues, onThisPhone: TobaccoAnswers, today: string): TobaccoAnswers => {
  const status = answerStatus[row.status]
  const stoppedAgo = row.quitDate === null ? (row.stoppedAgo as QuitAgoAnswer | null) : stoppedAgoFrom(row.quitDate, today)
  return {
    status,
    stoppedAgo: status === 'usedTo' ? stoppedAgo : null,
    products: status === 'yes' ? [...(row.products as TobaccoProduct[])] : [],
    perDay: status === 'yes' ? onThisPhone.perDay : null,
    wantsQuitPlan: status === 'yes' ? onThisPhone.wantsQuitPlan : null,
    smokeAtHome: row.smokingAtHome,
  }
}

/** Too old to count: the same day of the month, 13 months later. Text compares right also for a day the month lacks. */
const isTooOld = (answeredOn: string | null, today: string): boolean => {
  if (answeredOn === null) return false
  const [year = 0, month = 0] = answeredOn.split('-').map(Number)
  const months = year * 12 + (month - 1) + tobaccoAnswerMonths
  const dueOn = `${String(Math.floor(months / 12)).padStart(4, '0')}-${String((months % 12) + 1).padStart(2, '0')}${answeredOn.slice(7)}`
  return today >= dueOn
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
}

/** `write`: the new row. `unchanged`: it says this already. `changedElsewhere`: another phone's plan or answer came between. */
export type TobaccoEditResult = { outcome: 'write'; row: TobaccoRowValues } | { outcome: 'unchanged' | 'changedElsewhere' }

/** What a Save does to the row as it is now (`current`), on the check-in day `today`. */
export const tobaccoEditFor = ({ row, shown, answers }: TobaccoEdit, current: TobaccoRowValues, today: string): TobaccoEditResult => {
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
  // The same answer keeps its dates, an exact quit date too. One too old to count is answered today.
  if (isSameAnswer(answers, shown)) {
    return result({ ...current, smokingAtHome, answeredOn: isTooOld(current.answeredOn, today) ? today : current.answeredOn })
  }
  if (!isSameRowAnswer(current, row)) return { outcome: 'changedElsewhere' }
  const next = tobaccoRowFromOnboarding(answers, today)
  return next ? result({ ...next, smokingAtHome }) : { outcome: 'unchanged' }
}
