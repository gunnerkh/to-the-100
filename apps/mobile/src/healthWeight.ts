import { checkInDayFor, currentScoringConfig } from '@tothe100/core-scoring'
import { coverageDayCount, createLocalDayRange, toLocalDateKey, type HealthAdapter } from '@tothe100/platform-health'
import type { HealthWeightReading, HealthWeightRepository, HealthWeightSettled } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { createFlooredHealthAdapter } from './healthImportFloor'

/**
 * The weight from Apple Health or Health Connect (architecture 5.3.4, H4; Dr. Fatima, 27 Dec 2026, section 5). It asks for
 * no permission: until weights may be read, nothing is saved. What is saved is in the weekly review's data
 * (`WeeklyReviewSnapshot.healthWeights`), for the score, the low-weight protection and Profile's list.
 */
export type HealthWeightService = {
  /**
   * Reads the health app's weights once and brings the saved one in line: a newer one replaces it, and one deleted in the
   * health app goes (`goneDays`). Does nothing with health information off. When nothing may be read, or the reading fails, it
   * only marks wrong dates and clears the older weights that are no longer needed (RF-279, RF-286).
   *
   * `arePastDaysSaved`: true only when the past days' scores were just written; until then an older weight stays, or those
   * days would lose Body.
   * `mayRead`: false when the health app was never connected on this phone. It is then not asked at all, not even for
   * permission; the clean-up still runs, because this can be the person's only phone (RF-279).
   */
  readLatest: (options: { arePastDaysSaved: boolean; mayRead: boolean }) => Promise<HealthWeightSettled>
  /** Profile's Delete: here only, not in the health app. No weight from the health app is copied for that day again. */
  deleteWeight: (day: string) => Promise<boolean>
}

export type HealthWeightDependencies = {
  /** The phone's health app. Read only behind the floor and the agreement, which are added here. */
  adapter: HealthAdapter
  /** Around the adapter with its floor: the account gate in the app. */
  gate: (adapter: HealthAdapter) => HealthAdapter
  readFloor: () => Promise<HealthImportFloor>
  /** A valid health agreement, as for sync. */
  hasHealthConsent: () => Promise<boolean>
  readHealthEraseCount: () => Promise<number>
  repository: Pick<HealthWeightRepository, 'settleReading' | 'deleteWeight'>
  now: () => Date
  newId: () => string
  deviceId?: string
  /** After a change was saved: ask for a sync pass and read the screens' data again. `undefined`: nothing (tests). */
  onChanged: (() => void) | undefined
}

const nothingSettled: HealthWeightSettled = { isChanged: false, goneDays: [] }

// Health Connect gives no older days without a permission we don't ask for. Apple Health gives all that still count.
const dayCountFor = ({ platform }: HealthAdapter): number => (platform === 'android' ? coverageDayCount : currentScoringConfig.freshness.weightDays + 1)

export const createHealthWeightService = ({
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
}: HealthWeightDependencies): HealthWeightService => {
  // The agreement last: the adapter asks for this right before it reads, so one withdrawn during any wait before that stops
  // the reading itself, not only the saving.
  const readFloor = async (): Promise<HealthImportFloor> => {
    const floor = await readImportFloor()
    return (await hasHealthConsent()) ? floor : { canReadHealth: false, reason: 'offline' }
  }
  // `isWanted`: closed, or a check that failed, rejects. As an empty list it would say that the weight was deleted.
  const adapter = gate(createFlooredHealthAdapter(phoneAdapter, readFloor, () => true))

  // Null: nothing may be read, or the reading can't be trusted. An empty list from a closed floor never means "deleted".
  const read = async (at: Date): Promise<HealthWeightReading | null> => {
    const before = await readFloor()
    if (!before.canReadHealth) return null
    const isAllowed = await adapter.canReadWeights()
    if (isAllowed === false) return null
    const range = createLocalDayRange(dayCountFor(adapter), at)
    const weights = (await adapter.readWeights(range)).map(({ date, kilograms }) => ({ day: date, kg: kilograms }))
    // The adapter asks the floor itself, so it may have closed meanwhile.
    const after = await readFloor()
    if (!after.canReadHealth) return null
    const firstDay = range.dateKeys[0]!
    // Only a part of the floor's own day is read.
    const dayAfterFloor = after.healthImportSince === null ? firstDay : addDays(toLocalDateKey(new Date(after.healthImportSince)), 1)
    return { weights, fromDay: dayAfterFloor > firstDay ? dayAfterFloor : firstDay, toDay: range.dateKeys.at(-1)!, isAllowed }
  }

  return {
    readLatest: async ({ arePastDaysSaved, mayRead }) => {
      if (!(await hasHealthConsent())) return nothingSettled
      const unlessHealthErasedSince = await readHealthEraseCount()
      const at = now()
      // Null: never connected, not allowed yet, or the health app failed. The newest saved weight then stays as it is.
      const reading = mayRead ? await read(at).catch(() => null) : null
      if (!(await hasHealthConsent())) return nothingSettled
      const settled = await repository.settleReading(reading, {
        today: checkInDayFor(at),
        arePastDaysSaved,
        updatedAt: at.toISOString(),
        newId,
        deviceId,
        unlessHealthErasedSince,
      })
      if (settled.isChanged) onChanged?.()
      return settled
    },

    deleteWeight: async (day) => {
      const isDeleted = await repository.deleteWeight(day, { updatedAt: now().toISOString(), deviceId })
      if (isDeleted) onChanged?.()
      return isDeleted
    },
  }
}
