import type { CheckInAnswers, CheckInRecord, CheckInRepository } from '@tothe100/platform-storage'

// Everything the check-in writes. Local only: nothing here talks to a server, and nothing is synced yet.
export type CheckInStore = {
  // Saved days among `dateKeys` (oldest first). Days with nothing saved are left out.
  loadDays: (dateKeys: readonly string[]) => Promise<CheckInRecord[]>
  // One tap: writes only these answers for `day`. Rejects when the write fails.
  saveAnswers: (day: string, answers: Partial<CheckInAnswers>) => Promise<void>
  setDoneAt: (day: string, doneAt: string | null) => Promise<void>
}

export type CheckInStoreDependencies = {
  now: () => Date
  newId: () => string
}

export const createCheckInStore = (repository: CheckInRepository, { now, newId }: CheckInStoreDependencies): CheckInStore => {
  const options = () => ({ updatedAt: now().toISOString(), newId })
  return {
    loadDays: async (dateKeys) => {
      const first = dateKeys[0]
      const last = dateKeys.at(-1)
      return first && last ? repository.listDays(first, last) : []
    },
    saveAnswers: (day, answers) => repository.saveAnswers(day, answers, options()),
    setDoneAt: (day, doneAt) => repository.setDoneAt(day, doneAt, options()),
  }
}
