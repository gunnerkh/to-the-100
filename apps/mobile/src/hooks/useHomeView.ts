import { stepGoalFor, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import { useWindowDimensions } from 'react-native'
import { addDays, dateKey } from '../checkInAnswers'
import { focusTargetDays } from '../consts'
import { homeViewFor, type HomeView } from '../homeState'
import { sleepRowFor, stepsRowFor, type SleepRow, type StepsRow } from '../homeToday'
import { historyDayCount, useCheckIn } from './useCheckIn'
import { useIsOffline } from './useIsOffline'
import { useOnboarding } from './useOnboarding'

export type FocusView =
  // "Choose later" on onboarding screen 8, or a skipped review.
  | { kind: 'none' }
  | { kind: 'active'; pillar: PillarId; daysDone: number; target: number; startsToday: boolean }

export type HomeData = HomeView & {
  now: Date
  sleep: SleepRow
  steps: StepsRow
  focus: FocusView
  // The latest score, for the area rows; null while loading or without score consent.
  result: ScoreResult | null
}

// The last day before today with a saved check-in, else the onboarding day.
// TODO(Sulaman): store the last app-open day; until then a user who opens Home without checking in for
// 3 days is greeted with "Welcome back".
const lastActiveDayFor = (today: string, hasRecord: (day: string) => boolean, onboardingDay: string | null): string | null => {
  for (let back = 1; back <= historyDayCount; back += 1) {
    const day = addDays(today, -back)
    if (hasRecord(day)) return day
  }
  return onboardingDay
}

// Gathers everything Home shows. Worked out on every render, so Home is current when it appears and right
// after a check-in answer is saved (build spec 7); nothing changes on a timer.
export const useHomeView = (): HomeData => {
  const { answers, completedAt, services } = useOnboarding()
  const checkIn = useCheckIn()
  const { fontScale } = useWindowDimensions()
  const isOffline = useIsOffline()

  const now = services.now()
  const today = dateKey(now)
  const onboardingDay = completedAt ? dateKey(new Date(completedAt)) : null
  const ageYears = answers.profile.birthYear ? now.getFullYear() - answers.profile.birthYear : null

  const view = homeViewFor(
    {
      now,
      score: checkIn.score,
      // TODO(Sulaman): store the day the score first showed a number (score display rules, definitions).
      // Until then the baseline counts from the onboarding day, which is the usual case.
      baselineStart: onboardingDay,
      onboardingDay,
      // TODO(Gunduz, Sulaman): weekly score snapshots and the scoring-update check are not built, so the
      // trend (rows 7, 8) and "Scoring updated" (row 6) never show yet; after day 7 the waiting line shows.
      lastWeeklyScore: null,
      scoringUpdated: false,
      reviewDay: answers.rhythm.reviewDay,
      // TODO(Sulaman): the weekly review is not built, so it can't be marked as opened.
      reviewOpenedToday: false,
      lastActiveDay: lastActiveDayFor(today, (day) => checkIn.answersFor(day) !== null, onboardingDay),
      isOffline,
      fontScale,
    },
    today,
  )

  const focus: FocusView = answers.focusPillar
    ? { kind: 'active', pillar: answers.focusPillar, daysDone: 0, target: focusTargetDays, startsToday: onboardingDay === today }
    : { kind: 'none' }

  return {
    ...view,
    now,
    sleep: sleepRowFor(checkIn.checkInDay, checkIn.answersFor(checkIn.checkInDay), checkIn.health),
    steps: stepsRowFor(today, checkIn.health, stepGoalFor(ageYears)),
    focus,
    result: checkIn.score.status === 'ready' ? checkIn.score.result : null,
  }
}
