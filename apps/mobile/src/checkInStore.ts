import type { CheckInAnswers, CheckInRecord, CheckInRepository } from '@tothe100/platform-storage'
import type { ScoreSnapshotStore } from './scoreSnapshots'
import type { ProductEventName } from './sync'
import type { HealthEraseGuard } from './weeklyReviewStore'

// Everything the check-in writes. Saves go to the encrypted database, which also queues them for sync; they
// leave the phone only through sync, after sign-in and with health-data consent.
export type CheckInStore = {
  // This phone's health erase count, read while the store was being opened, before anything was loaded. What is worked out
  // from this load (score rows, automatic focus days) is not stored after an erase since then (RF-131).
  healthEraseCount?: number
  // The count now: what a save after a refused one is based on (RF-165, useStoredAnswers).
  readHealthEraseCount?: () => Promise<number>
  // Saved days among `dateKeys` (oldest first). Days with nothing saved are left out.
  loadDays: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>
  // The oldest saved day, or null: the setup day when the time setup finished isn't known.
  firstDay?: () => Promise<string | null>
  // Whether food was logged on a saved day before `day`.
  hasFoodBefore?: (day: string) => Promise<boolean>
  // One tap: writes only these answers for `day`. Rejects when the write fails. `guard`: the erase count of the
  // answers it was made on; rejects with `healthErased` after an erase since that count (RF-134, RF-165).
  // Rejects with the reason (`healthSaveRefusalOf`) for alcohol and smoke-free when the health agreement doesn't count.
  // `onlyIfNoRecord`: writes nothing when the day has a check-in by then. `isFromLog`: a log filled in the drinks (RF-212).
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>, guard?: HealthEraseGuard & { onlyIfNoRecord?: boolean; needsHealthConsent?: boolean; isFromLog?: boolean }) => Promise<void>
  setDoneAt: (day: string, doneAt: string | null, guard?: HealthEraseGuard) => Promise<void>
  // Sync wrote check-ins from another phone. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
  // "Delete my health information" ran, here or followed from another phone (MF-21): the check-in loads again from
  // scratch, Health included (the import floor moved), so Home and the area pages rescore without a restart.
  onHealthErased?: (listener: () => void) => () => void
  // The daily score rows (RF-23 PR C): the check-in saves today's score after each recalculation and scores past
  // days that have a row again. Left out in tests and stories that don't store scores.
  scoreSnapshots?: ScoreSnapshotStore
}

export type CheckInStoreDependencies = {
  now: () => Date
  newId: () => string
  // This install's device id, stored with each change for sync.
  deviceId?: string
  // After every successful save (the app starts a sync pass a moment later).
  onSaved?: () => void
  // A product event after a successful write (RF-22): `checkin_completed` when the day is marked done.
  onEvent?: (name: ProductEventName) => void
  // A pull from another phone: without it a drink or mood deleted there still counts here. `undefined`: none (tests).
  onExternalChange: CheckInStore['onExternalChange']
  onHealthErased: CheckInStore['onHealthErased']
  healthEraseCount: number | undefined
  readHealthEraseCount: CheckInStore['readHealthEraseCount']
  scoreSnapshots: ScoreSnapshotStore | undefined
}

export const createCheckInStore = (
  repository: CheckInRepository,
  { now, newId, deviceId, onSaved, onEvent, onExternalChange, onHealthErased, healthEraseCount, readHealthEraseCount, scoreSnapshots }: CheckInStoreDependencies,
): CheckInStore => {
  const options = () => ({ updatedAt: now().toISOString(), newId, deviceId })
  const andNotify = async (write: Promise<void>) => {
    await write
    onSaved?.()
  }
  return {
    healthEraseCount,
    readHealthEraseCount,
    loadDays: async (dateKeys) => {
      const first = dateKeys[0]
      const last = dateKeys.at(-1)
      return first && last ? repository.listDays(first, last) : []
    },
    firstDay: () => repository.firstDay(),
    hasFoodBefore: (day) => repository.hasFoodBefore(day),
    saveAnswers: (day, answers, guard) => andNotify(repository.saveAnswers(day, answers, { ...options(), ...guard })),
    setDoneAt: async (day, doneAt, guard) => {
      await andNotify(repository.setDoneAt(day, doneAt, { ...options(), ...guard }))
      if (doneAt !== null) onEvent?.('checkin_completed')
    },
    onExternalChange,
    onHealthErased,
    scoreSnapshots,
  }
}
