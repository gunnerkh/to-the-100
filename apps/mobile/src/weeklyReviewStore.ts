import {
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  type FocusInput,
  type FocusRecord,
  type FocusRepository,
  type HealthWeight,
  type HealthWeightRepository,
  type PeriodicAnswer,
  type PeriodicAnswerRecord,
  type PeriodicAnswersRepository,
  type ScoreChange,
  type SqlDatabase,
  type WeeklyAnswers,
  type WeeklyAnswersRecord,
  type WeeklyAnswersRepository,
  type WeeklyReviewStateRepository,
} from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import type { ProductEventName } from './sync'
import { typicalDayOptions, type TypicalDay } from './consts'
import { parseLocalState, type ReviewLocalState } from './weeklyReview'

// Everything the weekly review reads and writes, in the encrypted database on the phone. Nothing here talks to a
// server: the weekly answers, periodic answers and focus repositories queue each change in sync_outbox, and
// `onSaved` asks sync for a pass. The review's local state never leaves the phone.

export type WeeklyReviewSnapshot = {
  weeks: WeeklyAnswersRecord[]
  // Newest first. Every weight and waist is here, however old: Profile lists them, and the low-weight protection uses the
  // last weight (compliance 6.3).
  periodic: PeriodicAnswerRecord[]
  // The weight from the health app, newest first and however old (one, for a short time two). Typed weights are in `periodic`.
  healthWeights: HealthWeight[]
  // Days whose weight from the health app was replaced, not deleted: their saved score keeps Body (RF-234).
  replacedHealthWeightDays: string[]
  // Days whose weight from the health app was deleted in our app: a saved score that used it loses Body.
  deletedHealthWeightDays: string[]
  // The deleted weights and waists, and the answers, past scores still have to follow (platform-storage scoreChanges.ts). A change on it is already in the rest.
  scoreChanges: readonly ScoreChange[]
  // Whether the setup weight and close people had been copied to `periodic` before this was read. Left out: not known.
  isSetupCopied?: boolean
  focus: FocusRecord[]
  state: ReviewLocalState
  typicalDay: TypicalDay | null
}

// The health erase count of the answers a write is made on. After an erase since then the write is refused inside its own
// transaction: it rejects with `healthErased` and stores nothing (RF-101, RF-165).
export type HealthEraseGuard = { unlessHealthErasedSince?: number }

// Every save rejects with the reason (`healthSaveRefusalOf`) when the health agreement doesn't count (RF-250). Deletes, and
// weekly answers that are only cleared, always work.
export type WeeklyReviewStore = {
  // This phone's health erase count, read while the store was being opened, before anything was loaded (RF-101).
  healthEraseCount?: number
  // The count now: what a save after a refused one is based on (RF-165, useStoredAnswers).
  readHealthEraseCount?: () => Promise<number>
  load: (today: string) => Promise<WeeklyReviewSnapshot>
  saveWeeklyAnswers: (weekStart: string, answers: Partial<WeeklyAnswers>, guard?: HealthEraseGuard) => Promise<void>
  // `focus`: next week's. Stored together or not at all.
  markCompleted: (weekStart: string, options?: HealthEraseGuard & { focus?: FocusInput | null }) => Promise<void>
  // `state`: the review's state without the draft of this answer. Stored together or not at all.
  savePeriodic: (answer: PeriodicAnswer, options?: HealthEraseGuard & { state?: ReviewLocalState }) => Promise<void>
  // For what is dropped or needs no save.
  requireAgreement: () => Promise<void>
  // An answer saved since the last read has no id yet (''): it is the one of that type, day and value.
  deletePeriodic: (answer: PeriodicAnswerRecord) => Promise<void>
  saveFocus: (focus: FocusInput, guard?: HealthEraseGuard) => Promise<void>
  saveState: (state: ReviewLocalState, guard?: HealthEraseGuard) => Promise<void>
  setTypicalDay: (typicalDay: TypicalDay) => Promise<void>
  // Sync wrote weekly answers, periodic answers, focus or a health-app weight from another phone, or this phone read one. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
  // "Delete my health information" ran, here or followed from another phone. The first load listens, so a load that was
  // already running never writes the onboarding answers back (MF-20). Returns an unsubscribe function.
  onHealthErased?: (listener: () => void) => () => void
}

export type WeeklyReviewRepositories = {
  weeklyAnswers: WeeklyAnswersRepository
  periodicAnswers: PeriodicAnswersRepository
  healthWeights: Pick<HealthWeightRepository, 'load'>
  focus: FocusRepository
  state: WeeklyReviewStateRepository
}

export type WeeklyReviewStoreDependencies = {
  now: () => Date
  newId: () => string
  deviceId?: string
  onSaved?: () => void
  // A product event after a successful write (RF-22): `weekly_review_completed` when the review is marked done.
  onEvent?: (name: ProductEventName) => void
  // A pull from another phone: without it a weight deleted there still counts here. `undefined`: none (tests).
  onExternalChange: WeeklyReviewStore['onExternalChange']
  onHealthErased: WeeklyReviewStore['onHealthErased']
  // `readHealthEraseCount` on the store's database, read before the store is returned (RF-101).
  healthEraseCount: number | undefined
  readHealthEraseCount: WeeklyReviewStore['readHealthEraseCount']
  // `readScoreChanges` on the store's database. `undefined`: none (tests).
  readScoreChanges: (() => Promise<readonly ScoreChange[]>) | undefined
  // Whether the one-time copy of the setup answers is done. `undefined`: not known (tests).
  isSetupCopied: (() => Promise<boolean>) | undefined
}

const stateKey = 'review'

// How far back the review reads: 27 weeks of answers and focus rows (Progress lists 25 weeks, `pastWeeksMax`; the quit
// offer and the averages need fewer), 13 months of periodic answers (the longest validity is 6 months; the quarterly
// rules look back 22 weeks).
const weeksBack = 27 * 7
const periodicBack = 400

const isTypicalDay = (value: string | null): value is TypicalDay => typicalDayOptions.some((option) => option.value === value)

export const createWeeklyReviewStore = (
  { weeklyAnswers, periodicAnswers, healthWeights, focus, state }: WeeklyReviewRepositories,
  { now, newId, deviceId, onSaved, onEvent, onExternalChange, onHealthErased, healthEraseCount, readHealthEraseCount, readScoreChanges, isSetupCopied }: WeeklyReviewStoreDependencies,
): WeeklyReviewStore => {
  const options = (guard: HealthEraseGuard = {}) => ({ updatedAt: now().toISOString(), newId, deviceId, ...guard })
  const andNotify = async (write: Promise<void>) => {
    await write
    onSaved?.()
  }
  return {
    healthEraseCount,
    readHealthEraseCount,
    load: async (today) => {
      // Both before the rows: a deletion or the copy that comes in between is then in the rows and not here, never the other
      // way round.
      const scoreChanges = ((await readScoreChanges?.()) ?? []).filter(({ kind }) => kind === 'weightDeleted' || kind === 'waistDeleted' || kind === 'weeklyAnswered')
      const isCopied = await isSetupCopied?.()
      const [weeks, recent, measures, saved, focusRows, stored, typicalDay] = await Promise.all([
        weeklyAnswers.listWeeks(addDays(today, -weeksBack), addDays(today, 7)),
        periodicAnswers.listAnswers(addDays(today, -periodicBack)),
        periodicAnswers.listAnswersOf(['weight', 'waist']),
        healthWeights.load(),
        focus.listFocus(addDays(today, -weeksBack), addDays(today, 14)),
        state.get(stateKey),
        state.getTypicalDay(),
      ])
      const recentIds = new Set(recent.map(({ id }) => id))
      // The others are all older than the recent ones.
      const periodic = [...recent, ...measures.filter(({ id }) => !recentIds.has(id))]
      return {
        weeks,
        periodic,
        healthWeights: saved.weights,
        replacedHealthWeightDays: saved.replacedDays,
        deletedHealthWeightDays: saved.deletedDays,
        scoreChanges,
        isSetupCopied: isCopied,
        focus: focusRows,
        state: parseLocalState(stored),
        typicalDay: isTypicalDay(typicalDay) ? typicalDay : null,
      }
    },
    saveWeeklyAnswers: (weekStart, answers, guard) => andNotify(weeklyAnswers.saveAnswers(weekStart, answers, options(guard))),
    markCompleted: async (weekStart, { focus: nextFocus, ...guard } = {}) => {
      await andNotify(weeklyAnswers.markCompleted(weekStart, now().toISOString(), { ...options(guard), focus: nextFocus }))
      onEvent?.('weekly_review_completed')
    },
    requireAgreement: () => periodicAnswers.requireAgreement(),
    savePeriodic: (answer, { state: next, ...guard } = {}) =>
      andNotify(periodicAnswers.saveAnswer(answer, { ...options(guard), ...(next ? { reviewState: { key: stateKey, value: JSON.stringify(next) } } : {}) })),
    deletePeriodic: async (answer) => {
      const isSame = ({ answeredOn, value }: PeriodicAnswerRecord) => answeredOn === answer.answeredOn && value === answer.value
      const id = answer.id || (await periodicAnswers.listAnswersOf([answer.answerType])).find(isSame)?.id
      if (id !== undefined) await andNotify(periodicAnswers.deleteAnswer(id, { updatedAt: now().toISOString(), deviceId }))
    },
    saveFocus: (input, guard) => andNotify(focus.saveFocus(input, options(guard))),
    saveState: (next, guard) => state.set(stateKey, JSON.stringify(next), now().toISOString(), guard),
    setTypicalDay: (typicalDay) => state.setTypicalDay(typicalDay, now().toISOString()),
    onExternalChange,
    onHealthErased,
  }
}

/** The review's own JSON on this phone, or null without one. For the sign-out screen. */
export const readReviewState = (db: SqlDatabase): Promise<string | null> => createWeeklyReviewStateRepository(db).get(stateKey)

/** Whether the review of that week was finished. */
export const isReviewCompleted = async (db: SqlDatabase, weekStart: string): Promise<boolean> =>
  (await createWeeklyAnswersRepository(db).listWeeks(weekStart, weekStart)).some((week) => week.completedAt !== null)
