import type { CheckInRecord, TobaccoInput, TobaccoRecord, TobaccoRepository } from '@tothe100/platform-storage'

// The quit plan's reads and writes: the local `tobacco` row (architecture 6.3) and the check-ins the plan counts
// (smoke-free days, the anniversary window). Everything stays in the encrypted database on the phone.
//
// TODO(Sulaman, Gunduz): the row doesn't sync yet. Its sync adapter waits for the server's `answered_on` and
// `stopped_ago` columns (architecture 6.3, task table); until then `tobacco` is in `localOnlyRecordTables`, so the
// sign-out warning counts it.
export type QuitPlanStore = {
  load: () => Promise<TobaccoRecord | null>
  // Writes the one live row. Rejects when the write fails.
  save: (row: TobaccoInput) => Promise<void>
  // Saved check-ins from `firstDay` to `lastDay` (inclusive), oldest first.
  loadCheckIns: (firstDay: string, lastDay: string) => Promise<CheckInRecord[]>
  // "Delete my health information" ran (on this phone or followed from another): read the row again.
  onExternalChange?: (listener: () => void) => () => void
}

export type QuitPlanStoreDependencies = {
  now: () => Date
  newId: () => string
  deviceId?: string
  onExternalChange?: QuitPlanStore['onExternalChange']
}

export const createQuitPlanStore = (
  repository: TobaccoRepository,
  checkIns: { listDays: (fromDay: string, toDay: string) => Promise<CheckInRecord[]> },
  { now, newId, deviceId, onExternalChange }: QuitPlanStoreDependencies,
): QuitPlanStore => ({
  load: () => repository.load(),
  save: (row) => repository.save(row, { updatedAt: now().toISOString(), newId, deviceId }),
  loadCheckIns: (firstDay, lastDay) => checkIns.listDays(firstDay, lastDay),
  onExternalChange,
})
