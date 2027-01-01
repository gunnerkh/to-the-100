import type { FocusRecord } from '@tothe100/platform-storage'
import { useMemo } from 'react'
import { focusRowsOn } from '../carriedFocus'
import { useOptionalFocusDays } from './useFocusDays'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

/**
 * The focus rows on a day (`focusRowsOn`), the same for Home, focus detail, the area pages, the picker and the weekly review.
 * Empty until the focus rows are read. Outside FocusDaysProvider (tests) nothing starts again.
 */
export const useFocusRows = (day: string): FocusRecord[] => {
  const weekly = useOptionalWeeklyReview()
  const { history } = useReviewDays()
  const offer = useOptionalFocusDays()?.carry.offer ?? null
  const data = weekly?.status === 'ready' ? weekly.data : null
  return useMemo(() => (data ? focusRowsOn(data, day, history, offer) : []), [data, day, history, offer])
}
