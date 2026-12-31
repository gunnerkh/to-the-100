import type { ReviewDaysRepository, WriteOptions } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { reviewDayMaxDaysAhead, type ReviewDayHistory, type ReviewDaysStore } from './reviewDays'

export type ReviewDaysStoreDependencies = {
  now: () => Date
  newId: WriteOptions['newId']
  deviceId?: string
  /** Asks sync for a pass. */
  onSaved?: () => void
  /** A pull, the one-time copy of the setup day, or a change the account refused. */
  onExternalChange?: ReviewDaysStore['onExternalChange']
}

/** The stored review days (RF-210, `review_days`). */
export const createReviewDaysStore = (
  repository: Pick<ReviewDaysRepository, 'load' | 'change'>,
  { now, newId, deviceId, onSaved, onExternalChange }: ReviewDaysStoreDependencies,
): ReviewDaysStore => ({
  load: () => repository.load(),
  change: async (entry) => {
    await repository.change(entry, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
  },
  onSaved,
  onExternalChange,
})

/** The account's rows without the ones a phone with a wrong date saved too far ahead. Empty when it has none. */
export const accountReviewDays = (stored: ReviewDayHistory, today: string): ReviewDayHistory =>
  stored.filter(({ fromDay }) => fromDay <= addDays(today, reviewDayMaxDaysAhead))
