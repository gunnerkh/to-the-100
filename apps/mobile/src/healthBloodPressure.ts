import { coverageDayCount, createLocalDayRange, laterOf, type HealthAdapter } from '@tothe100/platform-health'
import type { HealthAppReadings, HealthNumbersRepository } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { createFlooredHealthAdapter } from './healthImportFloor'

/**
 * Blood pressure from Apple Health or Health Connect (architecture 5.3.7, "the storage rule"). It asks for no permission.
 * Nothing in the app calls it yet: that comes with the switch (2b, part E), at each load and on a return to the app.
 */
export type HealthBloodPressureService = {
  /**
   * Reads the last 30 days once and brings the saved readings in line (`settleImported`). Does nothing with health information
   * off, or while the Health import floor doesn't allow reading. A failed read changes nothing.
   *
   * `openReadingId`: the unanswered reading whose page is open. Call it once more, without it, when the page closes.
   */
  readLatest: (options?: { openReadingId?: string }) => Promise<{ isChanged: boolean }>
}

export type HealthBloodPressureDependencies = {
  /** The phone's health app. Read only behind the floor and the agreement, which are added here. */
  adapter: HealthAdapter
  /** Around the adapter with its floor: the account gate in the app. */
  gate: (adapter: HealthAdapter) => HealthAdapter
  readFloor: () => Promise<HealthImportFloor>
  /** A valid health agreement, as for sync. */
  hasHealthConsent: () => Promise<boolean>
  readHealthEraseCount: () => Promise<number>
  repository: Pick<HealthNumbersRepository, 'settleImported'>
  now: () => Date
  newId: () => string
  deviceId?: string
  /** After a change was saved: ask for a sync pass and read the screens' data again. */
  onChanged?: () => void
}

export const createHealthBloodPressureService = ({
  adapter: phoneAdapter,
  gate,
  readFloor: readImportFloor,
  hasHealthConsent,
  readHealthEraseCount,
  repository,
  now,
  newId,
  deviceId,
  onChanged,
}: HealthBloodPressureDependencies): HealthBloodPressureService => {
  // For the checks before and after the reading, as for the weight (healthWeight.ts). The adapter asks for both itself.
  const readFloor = async (): Promise<HealthImportFloor> => {
    const floor = await readImportFloor()
    return (await hasHealthConsent()) ? floor : { canReadHealth: false, reason: 'offline' }
  }
  // `isWanted`: closed, or a check that failed, rejects. As an empty list it would say that the readings were deleted.
  const adapter = gate(createFlooredHealthAdapter(phoneAdapter, readImportFloor, hasHealthConsent, () => true))

  // Null: nothing may be read, or the read can't be trusted.
  const read = async (at: Date): Promise<HealthAppReadings | null> => {
    if (!(await readFloor()).canReadHealth) return null
    const isAllowed = await adapter.canReadBloodPressure()
    if (isAllowed === false) return null
    const range = createLocalDayRange(coverageDayCount, at)
    const readings = await adapter.readBloodPressure(range)
    // The adapter asks the floor itself, so it may have closed or moved meanwhile.
    const after = await readFloor()
    if (!after.canReadHealth) return null
    const from = laterOf(range.start, after.healthImportSince === null ? null : new Date(after.healthImportSince))
    return {
      readings: readings.map(({ date, measuredAt, systolic, diastolic }) => ({ measuredOn: date, measuredAt: measuredAt.toISOString(), systolic, diastolic })),
      from: from.toISOString(),
      to: range.end.toISOString(),
      isAllowed,
    }
  }

  return {
    readLatest: async ({ openReadingId } = {}) => {
      if (!(await hasHealthConsent())) return { isChanged: false }
      const unlessHealthErasedSince = await readHealthEraseCount()
      const at = now()
      const found = await read(at).catch(() => null)
      if (found === null || !(await hasHealthConsent())) return { isChanged: false }
      const settled = await repository.settleImported(found, { updatedAt: at.toISOString(), newId, deviceId, openReadingId, unlessHealthErasedSince })
      if (settled.isChanged) onChanged?.()
      return settled
    },
  }
}
