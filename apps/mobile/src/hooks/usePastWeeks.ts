import { checkInDayFor } from '@tothe100/core-scoring'
import { useCallback, useEffect, useState } from 'react'
import { baselineStartDayFor } from '../homeState'
import { pastWeeksWaitMs } from '../consts'
import { canCalculateScore } from '../onboardingFlow'
import { pastReviewDaysFor, pastWeeksFor, type PastWeek } from '../pastWeeks'
import type { PastScore } from '../scoreSnapshots'
import { logStorageFailure } from '../storageFailureLog'
import { useCheckIn } from './useCheckIn'
import { useIsOffline } from './useIsOffline'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type PastWeeksState =
  // Nothing may be shown: no health consent.
  | { status: 'hidden' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; weeks: readonly PastWeek[] }

type ScoresRead = { day: string; scores: ReadonlyMap<string, PastScore> | null }

// The past weeks for Progress. `refreshKey` goes up each time the tab comes into view: another phone's scores may have
// been pulled since.
export const usePastWeeks = (refreshKey = 0): { state: PastWeeksState; retry: () => void } => {
  const { completedAt, healthConsent } = useOnboarding()
  const { status, checkInDay: today, earliestScoreDay, lastWeeklyScore, readPastScores, requestFirstPull } = useCheckIn()
  const isOffline = useIsOffline()
  const weekly = useOptionalWeeklyReview()
  const { history } = useReviewDays()
  const hasConsent = canCalculateScore(healthConsent)
  const listed = pastReviewDaysFor(today, history)
  const [latest = today, oldest = today] = [listed[0], listed.at(-1)]
  const [read, setRead] = useState<ScoresRead | null>(null)
  const [attempt, setAttempt] = useState(0)
  // Read after the check-in's own pass, which fills in and corrects the last days.
  const canRead = hasConsent && status === 'ready' && earliestScoreDay.status === 'ready'

  useEffect(() => {
    if (!canRead) {
      // A health erase or a withdrawn consent: the old scores are gone at once.
      setRead(null)
      return undefined
    }
    let isActive = true
    readPastScores(oldest, latest).then(
      (scores) => {
        if (isActive) setRead({ day: latest, scores })
      },
      (error: unknown) => {
        logStorageFailure('checkIn', error)
        if (isActive) setRead({ day: latest, scores: null })
      },
    )
    return () => {
      isActive = false
    }
    // `lastWeeklyScore` is a new object when the last week's score was corrected.
  }, [canRead, latest, oldest, readPastScores, lastWeeklyScore, attempt, refreshKey])

  // The scores of a signed-in person's other phone, or from before a reinstall, haven't come yet.
  const isFirstPullPending = lastWeeklyScore.status === 'ready' && earliestScoreDay.status === 'pending'
  const isLoading = hasConsent && weekly?.status !== 'error' && (!canRead || weekly?.status === 'loading' || read?.day !== latest)
  const [isWaitOver, setIsWaitOver] = useState(false)
  useEffect(() => {
    setIsWaitOver(false)
    if (!isLoading) return undefined
    const timer = setTimeout(() => setIsWaitOver(true), pastWeeksWaitMs)
    return () => clearTimeout(timer)
  }, [isLoading, isOffline, attempt])

  const retryWeekly = weekly?.status === 'error' ? weekly.retry : null
  const retryPull = isFirstPullPending ? requestFirstPull : null
  const retry = useCallback(() => {
    retryWeekly?.()
    retryPull?.()
    setRead(null)
    setAttempt((value) => value + 1)
  }, [retryWeekly, retryPull])

  const stateNow = (): PastWeeksState => {
    if (!hasConsent) return { status: 'hidden' }
    if (weekly?.status === 'error') return { status: 'error' }
    // Never an endless "Loading…", and never "—" for scores that haven't come yet. The list still appears by itself
    // when they do.
    if (isFirstPullPending && isOffline) return { status: 'error' }
    if (isLoading || !read || earliestScoreDay.status !== 'ready') return { status: isWaitOver ? 'error' : 'loading' }
    if (read.scores === null) return { status: 'error' }
    const startDay = baselineStartDayFor({
      earliestRowDay: earliestScoreDay.day,
      eraseFloorDay: earliestScoreDay.eraseFloorDay,
      onboardingDay: completedAt ? checkInDayFor(new Date(completedAt)) : null,
    })
    return { status: 'ready', weeks: pastWeeksFor({ today, history, startDay, scores: read.scores, focus: weekly?.data.focus ?? [], reviews: weekly?.data.weeks ?? [] }) }
  }

  return { state: stateNow(), retry }
}
