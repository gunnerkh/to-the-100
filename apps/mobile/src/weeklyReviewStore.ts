import type {
  FocusInput,
  FocusRecord,
  FocusRepository,
  PeriodicAnswer,
  PeriodicAnswerRecord,
  PeriodicAnswersRepository,
  WeeklyAnswers,
  WeeklyAnswersRecord,
  WeeklyAnswersRepository,
  WeeklyReviewStateRepository,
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
  periodic: PeriodicAnswerRecord[]
  focus: FocusRecord[]
  state: ReviewLocalState
  typicalDay: TypicalDay | null
}

// RF-101: a write the first load makes from the onboarding answers is skipped, inside its own transaction, when a
// health erase committed after `unlessHealthErasedSince` (the store's `healthEraseCount`) was read.
export type HealthEraseGuard = { unlessHealthErasedSince?: number }

export type WeeklyReviewStore = {
  // This phone's health erase count, read while the store was being opened, before anything was loaded (RF-101).
  healthEraseCount?: number
  load: (today: string) => Promise<WeeklyReviewSnapshot>
  saveWeeklyAnswers: (weekStart: string, answers: Partial<WeeklyAnswers>, guard?: HealthEraseGuard) => Promise<void>
  markCompleted: (weekStart: string) => Promise<void>
  savePeriodic: (answer: PeriodicAnswer) => Promise<void>
  saveFocus: (focus: FocusInput, guard?: HealthEraseGuard) => Promise<void>
  saveState: (state: ReviewLocalState, guard?: HealthEraseGuard) => Promise<void>
  setTypicalDay: (typicalDay: TypicalDay) => Promise<void>
  // Sync wrote weekly answers, periodic answers or focus from another phone. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
  // "Delete my health information" ran, here or followed from another phone. The first load listens, so a load that was
  // already running never writes the onboarding answers back (MF-20). Returns an unsubscribe function.
  onHealthErased?: (listener: () => void) => () => void
}

export type WeeklyReviewRepositories = {
  weeklyAnswers: WeeklyAnswersRepository
  periodicAnswers: PeriodicAnswersRepository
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
  onExternalChange?: WeeklyReviewStore['onExternalChange']
  onHealthErased?: WeeklyReviewStore['onHealthErased']
  // `readHealthEraseCount` on the store's database, read before the store is returned (RF-101).
  healthEraseCount?: number
}

const stateKey = 'review'

// How far back the review reads: 26 weeks of answers (quit offer, 4-week averages), 13 months of periodic answers
// (the longest validity is 6 months; the quarterly rules look back 22 weeks), focus rows around today.
const weeksBack = 26 * 7
const periodicBack = 400

const isTypicalDay = (value: string | null): value is TypicalDay => typicalDayOptions.some((option) => option.value === value)

export const createWeeklyReviewStore = (
  { weeklyAnswers, periodicAnswers, focus, state }: WeeklyReviewRepositories,
  { now, newId, deviceId, onSaved, onEvent, onExternalChange, onHealthErased, healthEraseCount }: WeeklyReviewStoreDependencies,
): WeeklyReviewStore => {
  const options = (guard: HealthEraseGuard = {}) => ({ updatedAt: now().toISOString(), newId, deviceId, ...guard })
  const andNotify = async (write: Promise<void>) => {
    await write
    onSaved?.()
  }
  return {
    healthEraseCount,
    load: async (today) => {
      const [weeks, periodic, focusRows, stored, typicalDay] = await Promise.all([
        weeklyAnswers.listWeeks(addDays(today, -weeksBack), addDays(today, 7)),
        periodicAnswers.listAnswers(addDays(today, -periodicBack)),
        focus.listFocus(addDays(today, -weeksBack), addDays(today, 14)),
        state.get(stateKey),
        state.getTypicalDay(),
      ])
      return { weeks, periodic, focus: focusRows, state: parseLocalState(stored), typicalDay: isTypicalDay(typicalDay) ? typicalDay : null }
    },
    saveWeeklyAnswers: (weekStart, answers, guard) => andNotify(weeklyAnswers.saveAnswers(weekStart, answers, options(guard))),
    markCompleted: async (weekStart) => {
      await andNotify(weeklyAnswers.markCompleted(weekStart, now().toISOString(), options()))
      onEvent?.('weekly_review_completed')
    },
    savePeriodic: (answer) => andNotify(periodicAnswers.saveAnswer(answer, options())),
    saveFocus: (input, guard) => andNotify(focus.saveFocus(input, options(guard))),
    saveState: (next, guard) => state.set(stateKey, JSON.stringify(next), now().toISOString(), guard),
    setTypicalDay: (typicalDay) => state.setTypicalDay(typicalDay, now().toISOString()),
    onExternalChange,
    onHealthErased,
  }
}
