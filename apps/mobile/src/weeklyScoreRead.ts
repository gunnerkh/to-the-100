import type { ScoreChange } from '@tothe100/platform-storage'
import type { CheckInStore } from './checkInStore'
import { checkInHistoryFor } from './checkInScore'
import { followDeletions, scoreAgainForDay, type DayScoringSources, type ScoreSnapshotStore } from './scoreSnapshots'
import { readWeeklyScore, type WeeklyRecalculationCache, type WeeklyScore } from './scoreTrend'
import { logStorageFailure } from './storageFailureLog'
import type { HealthEraseGuard } from './weeklyReviewStore'

// What the score writer read after its pass: the weekly score and Home's baseline inputs (RF-113 14).
export type WeeklyRead = { key: string; weekly: WeeklyScore | null; earliestDay: string | null; eraseFloorDay: string | null; firstPullPending: boolean }

export type WeeklyReadInput = {
  // The load and the review day it is for.
  key: string
  reviewDay: string
  // Today's check-in day.
  day: string
  configVersion: string
  sources: Omit<DayScoringSources, 'records'>
  // The followed changes that can take something away.
  deletions: readonly ScoreChange[]
  guard: HealthEraseGuard
  cache: { key: string; entry: WeeklyRecalculationCache }
}

/** Reads what Home's trend and baseline need from the rows. Stores nothing but the answers' days (`noteAnswers`), and never rejects. */
export const readWeekly = async (
  snapshotStore: ScoreSnapshotStore,
  store: Pick<CheckInStore, 'loadDays'>,
  { key, reviewDay, day, configVersion, sources, deletions, guard, cache }: WeeklyReadInput,
): Promise<WeeklyRead> => {
  let next: WeeklyScore | null = null
  try {
    next = await readWeeklyScore(snapshotStore, {
      day: reviewDay,
      configVersion,
      recalculate: async (pastDay, row) => {
        // Refused (RF-250): nothing to compare with until the agreement is read again.
        const answerChanges = await snapshotStore.noteAnswers(day, sources, guard)
        if (answerChanges === null) return null
        const followed = followDeletions(sources, deletions, pastDay, await snapshotStore.isOwnRow(row))
        return scoreAgainForDay(pastDay, { ...followed, records: await store.loadDays(checkInHistoryFor(pastDay)) }, row, answerChanges, day)
      },
      cache,
    })
  } catch (error) {
    // Without the row there is nothing to compare with: the waiting line, never a guessed trend.
    logStorageFailure('checkIn', error)
  }
  // A signed-in phone before its first full pull: the onboarding day is phone-only (today on a reinstall) and the
  // account's rows are not here yet, so the baseline start waits; offline it keeps waiting (RF-113 14). If the flag
  // can't be read, no wait.
  let firstPullPending = false
  try {
    firstPullPending = !(await snapshotStore.hasFinishedFirstPull())
  } catch (error) {
    logStorageFailure('checkIn', error)
  }
  let earliestDay: string | null = null
  try {
    earliestDay = await snapshotStore.earliestDay()
  } catch (error) {
    // Home falls back to the onboarding day (or the day after the floor).
    logStorageFailure('checkIn', error)
  }
  let eraseFloorDay: string | null = null
  try {
    eraseFloorDay = await snapshotStore.eraseFloorDay()
  } catch (error) {
    // As if no erase happened: the onboarding day, or an earlier row.
    logStorageFailure('checkIn', error)
  }
  return { key, weekly: next, earliestDay, eraseFloorDay, firstPullPending }
}
