import type { CheckInRecord, TobaccoInput, TobaccoRecord, TobaccoRepository } from '@tothe100/platform-storage'

// The quit plan's reads and writes: the local `tobacco` row (architecture 6.3) and the check-ins the plan counts
// (smoke-free days, the anniversary window), in the encrypted database on the phone. The row syncs under the
// health-data consent like the other health tables: each save is queued in the same transaction (tobaccoRepository).
export type QuitPlanStore = {
  load: () => Promise<TobaccoRecord | null>
  // Writes the one live row. Rejects when the write fails.
  save: (row: TobaccoInput) => Promise<void>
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
  onExternalChange?: QuitPlanStore['onExternalChange']
}

export const createQuitPlanStore = (
  repository: Pick<TobaccoRepository, 'load' | 'save'>,
  checkIns: { listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]> },
  { now, newId, deviceId, onSaved, onExternalChange }: QuitPlanStoreDependencies,
): QuitPlanStore => ({
  load: () => repository.load(),
  save: async (row) => {
    await repository.save(row, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
  },
  loadCheckIns: (firstDay, lastDay) => checkIns.listDays(firstDay, lastDay),
  onExternalChange,
})
