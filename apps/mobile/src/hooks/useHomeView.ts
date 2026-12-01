import { stepGoalFor, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import { useWindowDimensions } from 'react-native'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { FocusRecord } from '@tothe100/platform-storage'
import { addDays, checkInDayFor, dateKey } from '../checkInAnswers'
import { focusIdeaById, focusTargetDays } from '../consts'
import { homeViewFor, type HomeView } from '../homeState'
import { canCalculateScore } from '../onboardingFlow'
import { sleepRowFor, stepsRowFor, type SleepRow, type StepsRow } from '../homeToday'
import { currentFocusFor } from '../weeklyReview'
import { historyDayCount, useCheckIn } from './useCheckIn'
import { useIsOffline } from './useIsOffline'
import { useOnboarding } from './useOnboarding'
import { useReviewToday } from './useReviewToday'
import { useOptionalWeeklyReview } from './useWeeklyReview'

export type FocusView =
  // "Choose later" on onboarding screen 8, or a skipped review.
  | { kind: 'none' }
  | {
      kind: 'active'
      pillar: PillarId
      // The focus library action; null for the onboarding focus (an area without an action yet).
      actionKey: TranslationKey | null
      daysDone: number
      target: number
      startsToday: boolean
      // K5: saved on review day, starts the next day ("Starts tomorrow" in place of the bar).
      startsTomorrow: boolean
    }

// H8: the latest live focus row that started on or before today (at most 10 days back); a row saved today for
// tomorrow wins (K5). Without a row, the onboarding focus area. Progress days are counted by focus detail (K6),
// not built yet, so they stay as stored (0).
export const focusViewFor = (rows: readonly FocusRecord[], today: string, onboardingFocus: PillarId | null, onboardedToday: boolean): FocusView => {
  const tomorrow = rows.find((row) => row.weekStart === addDays(today, 1))
  const row = tomorrow ?? currentFocusFor(rows, today)
  if (row) {
    const idea = focusIdeaById(row.action)
    return {
      kind: 'active',
      pillar: row.pillar as PillarId,
      actionKey: idea?.labelKey ?? null,
      daysDone: row.progressDays,
      target: idea?.targetDays ?? focusTargetDays,
      startsToday: row.weekStart === today,
      startsTomorrow: row === tomorrow,
    }
  }
  return onboardingFocus
    ? { kind: 'active', pillar: onboardingFocus, actionKey: null, daysDone: 0, target: focusTargetDays, startsToday: onboardedToday, startsTomorrow: false }
    : { kind: 'none' }
}

export type HomeData = HomeView & {
  now: Date
  // K1: the review was opened today and isn't saved ("Finish your weekly review").
  reviewStarted: boolean
  // A5: null with the health consent off. Sleep and Steps are health values, so Today shows only the check-in
  // row (H1; Dr. Fatima's F6: no health values on Home without this consent).
  sleep: SleepRow | null
  steps: StepsRow | null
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
  const { answers, completedAt, services, healthConsent } = useOnboarding()
  const checkIn = useCheckIn()
  const { fontScale } = useWindowDimensions()
  const isOffline = useIsOffline()
  const weekly = useOptionalWeeklyReview()
  const reviewToday = useReviewToday()

  const hasHealthConsent = canCalculateScore(healthConsent)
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
      reviewSavedToday: reviewToday.review?.completed ?? false,
      lastActiveDay: lastActiveDayFor(today, (day) => checkIn.answersFor(day) !== null, onboardingDay),
      isOffline,
      fontScale,
    },
    today,
  )

  return {
    ...view,
    reviewStarted: reviewToday.review?.started ?? false,
    focus: focusViewFor(weekly?.status === 'ready' ? weekly.data.focus : [], checkInDayFor(now), answers.focusPillar, onboardingDay === today),
    now,
    sleep: hasHealthConsent ? sleepRowFor(checkIn.checkInDay, checkIn.answersFor(checkIn.checkInDay), checkIn.health) : null,
    steps: hasHealthConsent ? stepsRowFor(today, checkIn.health, stepGoalFor(ageYears)) : null,
    result: checkIn.score.status === 'ready' ? checkIn.score.result : null,
  }
}
