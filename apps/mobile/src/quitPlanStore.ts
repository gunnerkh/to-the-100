import type { CheckInRecord, TobaccoInput, TobaccoRecord, TobaccoRepository } from '@tothe100/platform-storage'
import type { TobaccoAnswers } from './onboardingAnswers'

// The quit plan's reads and writes: the local `tobacco` row (architecture 6.3) and the check-ins the plan counts
// (smoke-free days, the anniversary window), in the encrypted database on the phone. The row syncs under the
// health-data consent like the other health tables: each save is queued in the same transaction (tobaccoRepository).
export type QuitPlanStore = {
  load: () => Promise<TobaccoRecord | null>
  // `save`, `edit` and `saveOnboardingCopy` reject when the write fails, and when the health agreement doesn't count
  // (`healthSaveRefusalOf`, RF-250); nothing is stored then.
  // A real write of the one live row (synced at once, last write wins).
  save: (row: TobaccoInput) => Promise<void>
  // A change, worked out from the row as it is at the write (`edit` in tobaccoRepository). Null writes nothing. True: written.
  // `phoneAnswer`: asked after `change`, this phone's own copy of the answer, stored in the same transaction. Null leaves it.
  edit: (change: (current: TobaccoRecord) => TobaccoInput | null, phoneAnswer?: () => TobaccoAnswers | null) => Promise<boolean>
  // Removes the quit date of a running plan, from the row as it is now. Works without the health agreement. False: no plan is
  // running.
  stopPlan: () => Promise<boolean>
  // Rejects as a refused save would, when the agreement doesn't count now.
  requireAgreement: () => Promise<void>
  // The one-time copy of the onboarding answer, only when there is no row. It stays on the phone until the first
  // complete pull of the row decides: a server row wins, otherwise the copy is sent (Hirao, #167 review).
  // `phoneAnswer`: a first answer given after setup, stored with its copy in the same transaction (RF-213). False: there is a
  // row already, and nothing was stored.
  saveOnboardingCopy: (row: TobaccoInput, phoneAnswer?: TobaccoAnswers) => Promise<boolean>
  // Saved check-ins from `firstDay` to `lastDay` (inclusive), oldest first.
  loadCheckIns: (firstDay: string, lastDay: string) => Promise<CheckInRecord[]>
  // The row was pulled from another phone, or "Delete my health information" ran (here or followed from another
  // phone): read it again.
  onExternalChange?: (listener: () => void) => () => void
}

export type QuitPlanStoreDependencies = {
  now: () => Date
  newId: () => string
  deviceId?: string
  // After a successful save: asks sync for a pass.
  onSaved?: () => void
  onExternalChange: QuitPlanStore['onExternalChange']
}

export const createQuitPlanStore = (
  repository: Pick<TobaccoRepository, 'load' | 'save' | 'edit' | 'stopPlan' | 'requireAgreement' | 'saveOnboardingCopy'>,
  checkIns: { listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]> },
  { now, newId, deviceId, onSaved, onExternalChange }: QuitPlanStoreDependencies,
): QuitPlanStore => ({
  load: () => repository.load(),
  save: async (row) => {
    await repository.save(row, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
  },
  edit: async (change, phoneAnswer) => {
    const phoneAnswerJson = () => {
      const answer = phoneAnswer?.() ?? null
      return answer && JSON.stringify(answer)
    }
    const isWritten = await repository.edit(change, { updatedAt: now().toISOString(), deviceId, phoneAnswer: phoneAnswerJson })
    if (isWritten) onSaved?.()
    return isWritten
  },
  stopPlan: async () => {
    const isStopped = await repository.stopPlan({ updatedAt: now().toISOString(), deviceId })
    if (isStopped) onSaved?.()
    return isStopped
  },
  requireAgreement: () => repository.requireAgreement(),
  saveOnboardingCopy: async (row, phoneAnswer) => {
    const options = { updatedAt: now().toISOString(), newId, deviceId, phoneAnswer: phoneAnswer && JSON.stringify(phoneAnswer) }
    const isSaved = await repository.saveOnboardingCopy(row, options)
    // It goes up only after a complete pull, so ask for one.
    if (isSaved) onSaved?.()
    return isSaved
  },
  loadCheckIns: (firstDay, lastDay) => checkIns.listDays(firstDay, lastDay),
  onExternalChange,
})
