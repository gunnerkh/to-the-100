import type { CheckInAnswers, CheckInRecord, CheckInRepository } from '@tothe100/platform-storage'

// Everything the check-in writes. Saves go to the encrypted database, which also queues them for sync; they
// leave the phone only through sync, after sign-in and with health-data consent.
export type CheckInStore = {
  // Saved days among `dateKeys` (oldest first). Days with nothing saved are left out.
  loadDays: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>
  // One tap: writes only these answers for `day`. Rejects when the write fails.
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>) => Promise<void>
  setDoneAt: (day: string, doneAt: string | null) => Promise<void>
  // Sync wrote check-ins from another phone. Returns an unsubscribe function.
  onExternalChange?: (listener: () => void) => () => void
}

export type CheckInStoreDependencies = {
  now: () => Date
  newId: () => string
  // This install's device id, stored with each change for sync.
  deviceId?: string
  // After every successful save (the app starts a sync pass a moment later).
  onSaved?: () => void
  onExternalChange?: CheckInStore['onExternalChange']
}

export const createCheckInStore = (
  repository: CheckInRepository,
  { now, newId, deviceId, onSaved, onExternalChange }: CheckInStoreDependencies,
): CheckInStore => {
  const options = () => ({ updatedAt: now().toISOString(), newId, deviceId })
  const andNotify = async (write: Promise<void>) => {
    await write
    onSaved?.()
  }
  return {
    loadDays: async (dateKeys) => {
      const first = dateKeys[0]
      const last = dateKeys.at(-1)
      return first && last ? repository.listDays(first, last) : []
    },
    saveAnswers: (day, answers) => andNotify(repository.saveAnswers(day, answers, options())),
    setDoneAt: (day, doneAt) => andNotify(repository.setDoneAt(day, doneAt, options())),
    onExternalChange,
  }
}
