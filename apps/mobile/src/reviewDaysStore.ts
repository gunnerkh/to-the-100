import type { ReviewDaysRepository, WriteOptions } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import type { ReviewDayEntry, ReviewDayHistory } from './reviewDays'

/** The stored review days (RF-210, `review_days`): RF-201's `ReviewDaysStore`. */
export type ReviewDaysStore = {
  /** The live rows, oldest first; empty while nothing is stored, and the day from setup then counts. */
  load: () => Promise<ReviewDayHistory>
  /** In one transaction: saves the entry and deletes the ones that start later. Throws when it could not be saved. */
  change: (entry: ReviewDayEntry) => Promise<void>
  /** A pull, the one-time copy of the setup day, or a change the account refused. Returns an unsubscribe function. */
  onExternalChange?: (listener: () => void) => () => void
}

export type ReviewDaysStoreDependencies = {
  now: () => Date
  newId: WriteOptions['newId']
  deviceId?: string
  /** Asks sync for a pass. */
  onSaved?: () => void
  onExternalChange?: ReviewDaysStore['onExternalChange']
}

export const createReviewDaysStore = (
  repository: Pick<ReviewDaysRepository, 'load' | 'change'>,
  { now, newId, deviceId, onSaved, onExternalChange }: ReviewDaysStoreDependencies,
): ReviewDaysStore => ({
  load: () => repository.load(),
  change: async (entry) => {
    await repository.change(entry, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
  },
  onExternalChange,
})

// TODO(Gunduz): use RF-201's `usableHistory` rule here once both are merged.
const maxDaysAhead = 14

/** The account's rows without the ones a phone with a wrong date saved too far ahead. */
export const accountReviewDays = (stored: ReviewDayHistory, today: string): ReviewDayHistory =>
  stored.filter(({ fromDay }) => fromDay <= addDays(today, maxDaysAhead))
