import { checkInDayFor } from '@tothe100/core-scoring'
import { useCallback, useEffect, useState } from 'react'
import { addDays } from '../checkInAnswers'
import { baselineStartDayFor } from '../homeState'
import { canCalculateScore } from '../onboardingFlow'
import { pastWeeksFor, pastWeeksMax, type PastWeek } from '../pastWeeks'
import { lastReviewDayBefore } from '../scoreTrend'
import { logStorageFailure } from '../storageFailureLog'
import { useCheckIn } from './useCheckIn'
import { useOnboarding } from './useOnboarding'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type PastWeeksState =
  // Nothing may be shown: no health consent.
  | { status: 'hidden' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; weeks: readonly PastWeek[] }

type ScoresRead = { day: string; scores: ReadonlyMap<string, number> | null }

// The past weeks for Progress. `refreshKey` goes up each time the tab comes into view: another phone's scores may have
// been pulled since.
export const usePastWeeks = (refreshKey = 0): { state: PastWeeksState; retry: () => void } => {
  const { answers, completedAt, healthConsent } = useOnboarding()
  const { status, checkInDay: today, earliestScoreDay, lastWeeklyScore, readPastScores } = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const reviewDay = answers.rhythm.reviewDay
  const hasConsent = canCalculateScore(healthConsent)
  const latest = lastReviewDayBefore(today, reviewDay)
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
    readPastScores(addDays(latest, -7 * (pastWeeksMax - 1)), latest).then(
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
  }, [canRead, latest, readPastScores, lastWeeklyScore, attempt, refreshKey])

  const retryWeekly = weekly?.status === 'error' ? weekly.retry : null
  const retry = useCallback(() => {
    retryWeekly?.()
    setRead(null)
    setAttempt((value) => value + 1)
  }, [retryWeekly])

  const stateNow = (): PastWeeksState => {
    if (!hasConsent) return { status: 'hidden' }
    if (weekly?.status === 'error') return { status: 'error' }
    if (!canRead || weekly?.status === 'loading' || read?.day !== latest) return { status: 'loading' }
    if (read.scores === null) return { status: 'error' }
    const startDay = baselineStartDayFor({
      earliestRowDay: earliestScoreDay.day,
      eraseFloorDay: earliestScoreDay.eraseFloorDay,
      onboardingDay: completedAt ? checkInDayFor(new Date(completedAt)) : null,
    })
    return { status: 'ready', weeks: pastWeeksFor({ today, reviewDay, startDay, scores: read.scores, focus: weekly?.data.focus ?? [] }) }
  }

  return { state: stateNow(), retry }
}
