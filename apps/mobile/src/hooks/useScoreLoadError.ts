import { minimumAreasForNumber } from '../firstScore'
import { useCheckIn, type CheckInScoreState } from './useCheckIn'
import { useOptionalQuitPlan } from './useQuitPlan'
import { useSavedReadings, type SavedReadingsContextValue } from './useSavedReadings'

/**
 * The saved readings were never read, and one area is missing for a number. A reading may be that area, so "add 1 more
 * area" may not be true: the load error shows instead.
 */
export const areReadingsNeededForNumber = (score: CheckInScoreState, saved: SavedReadingsContextValue | null): boolean =>
  saved?.status === 'error' && !saved.isRead && score.status === 'ready' && score.result.measuredCount === minimumAreasForNumber - 1

export type ScoreLoadError = { source: 'checkIn' | 'quitPlan' | 'readings'; retry: () => void }

// What the score card on Home and Progress can't be worked out without, or null.
export const useScoreLoadError = (): ScoreLoadError | null => {
  const checkIn = useCheckIn()
  const quitPlan = useOptionalQuitPlan()
  const saved = useSavedReadings()
  // The plan's first read failed: no number can be scored without it (architecture 6.3 section 3; RF-123).
  if (quitPlan?.status === 'error' && !quitPlan.isRead) return { source: 'quitPlan', retry: quitPlan.retry }
  if (checkIn.status === 'error') return { source: 'checkIn', retry: checkIn.retry }
  if (saved && areReadingsNeededForNumber(checkIn.score, saved)) return { source: 'readings', retry: saved.retry }
  return null
}
