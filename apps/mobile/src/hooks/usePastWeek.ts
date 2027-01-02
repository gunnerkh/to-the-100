import { focusProgress } from '@tothe100/core-scoring'
import type { WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { useCallback, useEffect, useState } from 'react'
import { addDays } from '../checkInAnswers'
import { extraBadgesFor, type ExtraBadge } from '../extraBadges'
import type { PastWeek } from '../pastWeeks'
import { logStorageFailure } from '../storageFailureLog'
import { isFocusShown } from '../weeklyReview'
import { useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useOnboarding } from './useOnboarding'
import { usePastWeeks } from './usePastWeeks'
import { useOptionalWeeklyReview } from './useWeeklyReview'

// The focus of a past week: `done` is null when its days couldn't be read.
export type PastWeekFocus = { action: string; done: number | null; target: number }

export type PastWeekState =
  | { status: 'loading' }
  | { status: 'error' }
  // No such week any more: its data was deleted, the health information is off, or the link names another day.
  | { status: 'gone' }
  | { status: 'ready'; week: PastWeek; focus: PastWeekFocus | null; answers: WeeklyAnswersRecord | null; extras: readonly ExtraBadge[] }

// From the first to the last day, oldest first.
const daysOf = (firstDay: string, lastDay: string): string[] => {
  const days = [firstDay]
  for (let day = addDays(firstDay, 1); day <= lastDay; day = addDays(day, 1)) days.push(day)
  return days
}

// One week of the list on Progress, by its review day. The same read and the same numbers as the list.
export const usePastWeek = (reviewDay: string): { state: PastWeekState; retry: () => void } => {
  const { status: onboardingStatus, answers: onboarding } = useOnboarding()
  const { state: list, retry: retryList } = usePastWeeks()
  const { answersFor, readDayAnswers } = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const readFocusDays = useOptionalFocusDays()?.readFocusDays
  const week = list.status === 'ready' ? list.weeks.find(({ lastDay }) => lastDay === reviewDay) : undefined
  const focus = week?.focus && isFocusShown(week.focus, onboarding.profile.wheelchair) ? week.focus : null
  const focusKey = focus ? JSON.stringify(focus) : null
  const [read, setRead] = useState<{ key: string; done: number | null } | null>(null)

  useEffect(() => {
    if (!focus || focusKey === null || !readFocusDays) return undefined
    let isActive = true
    readFocusDays(focus.weekStart).then(
      (days) => {
        if (isActive) setRead({ key: focusKey, done: focusProgress(focus, days).done })
      },
      (error: unknown) => {
        logStorageFailure('focusDays', error)
        if (isActive) setRead({ key: focusKey, done: null })
      },
    )
    return () => {
      isActive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `focusKey` covers `focus`, which is a new object more often
  }, [focusKey, readFocusDays])

  // That week's Extras, by check-in day. `badges` is null when its days couldn't be read.
  const [firstDay, lastDay] = [week?.firstDay ?? null, week?.lastDay ?? null]
  const [extras, setExtras] = useState<{ firstDay: string; badges: readonly ExtraBadge[] | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (firstDay === null || lastDay === null) return undefined
    let isActive = true
    readDayAnswers(daysOf(firstDay, lastDay)).then(
      (days) => {
        if (isActive) setExtras({ firstDay, badges: extraBadgesFor(days) })
      },
      (error: unknown) => {
        logStorageFailure('checkIn', error)
        if (isActive) setExtras({ firstDay, badges: null })
      },
    )
    return () => {
      isActive = false
    }
    // `answersFor` is a new one when the days in memory change, here or from another phone.
  }, [firstDay, lastDay, readDayAnswers, answersFor, attempt])

  const retry = useCallback(() => {
    setExtras(null)
    setAttempt((count) => count + 1)
    retryList()
  }, [retryList])

  const stateNow = (): PastWeekState => {
    if (list.status === 'loading' || list.status === 'error') return { status: list.status }
    // Opened by a link, before the health agreement is read: not known yet.
    if (onboardingStatus !== 'ready') return { status: onboardingStatus === 'error' ? 'error' : 'loading' }
    if (!week) return { status: 'gone' }
    // Waits for the days, so the card never grows while it is read.
    if (focus && readFocusDays && read?.key !== focusKey) return { status: 'loading' }
    if (extras?.firstDay !== week.firstDay) return { status: 'loading' }
    // Never left out without a word: that would say the person ticked nothing.
    if (extras.badges === null) return { status: 'error' }
    return {
      status: 'ready',
      week,
      focus: focus ? { action: focus.action, done: read?.key === focusKey ? read.done : null, target: focus.targetDays } : null,
      answers: weekly?.data.weeks.find(({ weekStart }) => weekStart === week.firstDay) ?? null,
      extras: extras.badges,
    }
  }

  return { state: stateNow(), retry }
}
