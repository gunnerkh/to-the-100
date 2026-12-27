import { checkInDayFor } from '@tothe100/core-scoring'
import { useCallback, useMemo } from 'react'
import { currentMeasure, measureListFor, type ListedMeasure, type MeasureEntry } from '../measureList'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useWeeklyReview } from './useWeeklyReview'

export type MeasureList = {
  // Newest first.
  entries: readonly MeasureEntry[]
  // The latest one that still counts, for Profile's row.
  current: MeasureEntry | null
  today: string
  // Resolves false when nothing was deleted.
  remove: (entry: MeasureEntry) => Promise<boolean>
}

/** Every weight or waist the person typed, and the weights from the health app (profile.md 6), from the same answers the score and Body ideas use. */
export const useMeasureList = (kind: ListedMeasure): MeasureList => {
  const { answers, services, deleteSetupWeight } = useOnboarding()
  const { data, deletePeriodic, reload } = useWeeklyReview()
  const { setupDay } = useCheckIn()
  const today = checkInDayFor(services.now())
  const { periodic, healthWeights } = data
  const { weightKg } = answers.profile
  const entries = useMemo(() => measureListFor(kind, { periodic, setupWeightKg: weightKg, setupDay, healthWeights }), [healthWeights, kind, periodic, setupDay, weightKg])

  const remove = useCallback(
    async ({ value, day, record, isHeldFromSetup, isFromHealthApp }: MeasureEntry): Promise<boolean> => {
      if (isFromHealthApp) {
        const { deleteHealthWeight } = services
        if (day === null || !deleteHealthWeight) return false
        // False from the service: it had gone by itself, so there is nothing left to delete. Only an error is "not deleted".
        const isGone = await deleteHealthWeight(day).then(() => true, () => false)
        if (isGone) await reload()
        return isGone
      }
      if (!isHeldFromSetup) return record === null || deletePeriodic(record)
      // From the setup answers and, when it was copied to the account by now, its row: in one step.
      const isDeleted = await deleteSetupWeight(value)
      if (isDeleted) await reload()
      return isDeleted
    },
    [deletePeriodic, deleteSetupWeight, reload, services],
  )

  return { entries, current: currentMeasure(kind, entries, setupDay, today), today, remove }
}
