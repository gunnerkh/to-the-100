import { checkInDayFor, stepGoalFor, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import { useWindowDimensions } from 'react-native'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { FocusRecord } from '@tothe100/platform-storage'
import { addDays, dateKey } from '../checkInAnswers'
import { focusIdeaById } from '../consts'
import { baselineStartDayFor, homeViewFor, type HomeView } from '../homeState'
import { canCalculateScore } from '../onboardingFlow'
import { isHealthDataMissing, sleepRowFor, stepsRowFor, type SleepRow, type StepsRow } from '../homeToday'
import { lastWeeklyScoreFor } from '../scoreTrend'
import type { ReviewDayHistory } from '../reviewDays'
import { currentFocusFor, isFocusShown } from '../weeklyReview'
import { historyDayCount, useCheckIn } from './useCheckIn'
import { useOptionalFocusDays } from './useFocusDays'
import { useFocusRows } from './useFocusRows'
import { useIsOffline } from './useIsOffline'
import { useLastAppOpenDay, type LastAppOpen } from './useLastAppOpenDay'
import { useOnboarding } from './useOnboarding'
import { useReviewDays } from './useReviewDays'
import { useReviewToday } from './useReviewToday'
import { useSavedReadings } from './useSavedReadings'
import { areReadingsNeededForNumber } from './useScoreLoadError'

export type FocusView =
  // "Choose later" on onboarding screen 8, or a skipped review.
  | { kind: 'none' }
  | {
      kind: 'active'
      pillar: PillarId
      // The focus library action. Screen 8 saves a real row too, so there is no area-only focus (RF-33).
      actionKey: TranslationKey
      daysDone: number
      target: number
      startsToday: boolean
      // K5: saved on review day, starts the next day ("Starts tomorrow" in place of the bar).
      startsTomorrow: boolean
    }

// H8: the latest live focus row that started on or before today, up to its last day (`currentFocusFor`); a row saved today for
// tomorrow wins (K5). Without a row, no focus: onboarding saves a row like area detail does (RF-33). `daysDone` is the counted days of this week's focus
// (focus_days through Hirao's rule, the same number focus detail shows); `progress_days` is no longer read. A row whose
// idea is no longer in the library is treated as no row (focus-detail 10.4 item 3), and one that isn't shown to this person
// (`isFocusShown`) too.
export const focusViewFor = (
  rows: readonly FocusRecord[],
  today: string,
  wheelchair: boolean | null,
  history: ReviewDayHistory,
  daysDone = 0,
): FocusView => {
  const tomorrow = rows.find((row) => row.weekStart === addDays(today, 1) && isFocusShown(row, wheelchair))
  const row = tomorrow ?? currentFocusFor(rows, today, history)
  const idea = row && isFocusShown(row, wheelchair) ? focusIdeaById(row.action) : undefined
  if (row && idea) {
    return {
      kind: 'active',
      pillar: row.pillar as PillarId,
      actionKey: idea.labelKey,
      daysDone: row === tomorrow ? 0 : daysDone,
      target: idea.targetDays,
      // A change of focus mid-week starts counting today (countsFrom).
      startsToday: (row.countsFrom ?? row.weekStart) === today,
      startsTomorrow: row === tomorrow,
    }
  }
  return { kind: 'none' }
}

export type HomeData = HomeView & {
  now: Date
  // K1: the review was opened today and isn't saved ("Finish your weekly review").
  reviewStarted: boolean
  // A5: null with the health consent off. Sleep and Steps are health values, so Today shows only the check-in
  // row (H1; Dr. Fatima's F6: no health values on Home without this consent).
  sleep: SleepRow | null
  // Null too where steps have no place (`stepsRowFor`).
  steps: StepsRow | null
  // The Today card's link to the health app, under Sleep.
  isHealthDataMissing: boolean
  focus: FocusView
  // The latest score, for the area rows; null while loading or without score consent.
  result: ScoreResult | null
}

// The later of the last app open before this one (RF-53) and the last day before today with a saved check-in, else
// the onboarding day. While the last open is being read, today: no "Welcome back" before it is known. All of these are
// check-in days (the day starts at `config.checkIn.dayStartsAt`, `checkInDayFor`), the same days the open mark and the check-in rows are stored under.
const lastActiveDayFor = (
  today: string,
  hasRecord: (day: string) => boolean,
  onboardingDay: string | null,
  lastOpen: LastAppOpen,
): string | null => {
  if (lastOpen.status === 'loading') return today
  const lastCheckInDay = lastCheckInDayFor(today, hasRecord) ?? onboardingDay
  const lastOpenDay = lastOpen.status === 'ready' ? lastOpen.day : null
  if (lastOpenDay === null) return lastCheckInDay
  return lastCheckInDay !== null && lastCheckInDay > lastOpenDay ? lastCheckInDay : lastOpenDay
}

const lastCheckInDayFor = (today: string, hasRecord: (day: string) => boolean): string | null => {
  for (let back = 1; back <= historyDayCount; back += 1) {
    const day = addDays(today, -back)
    if (hasRecord(day)) return day
  }
  return null
}

// Gathers everything Home shows. Worked out on every render, so Home is current when it appears and right
// after a check-in answer is saved (build spec 7); nothing changes on a timer.
export const useHomeView = (): HomeData => {
  const { answers, completedAt, services, healthConsent } = useOnboarding()
  const checkIn = useCheckIn()
  const { fontScale } = useWindowDimensions()
  const savedReadings = useSavedReadings()
  const isOffline = useIsOffline()
  const reviewDays = useReviewDays()
  const reviewToday = useReviewToday()
  const focusDays = useOptionalFocusDays()
  const lastOpen = useLastAppOpenDay(services)

  const hasHealthConsent = canCalculateScore(healthConsent)
  const now = services.now()
  const today = dateKey(now)
  const checkInToday = checkInDayFor(now)
  const focusRows = useFocusRows(checkInToday)
  const onboardingCheckInDay = completedAt ? checkInDayFor(new Date(completedAt)) : null
  const ageYears = answers.profile.birthYear ? now.getFullYear() - answers.profile.birthYear : null

  // While today's score loads (a stored score may show, RF-119), the baseline start and the weekly score are not read yet:
  // they wait too, so the stored score's line waits instead of showing a baseline day or the waiting line.
  // It loads too while a failed read of the health readings may be what is missing for a number (`useScoreLoadError`).
  const score = areReadingsNeededForNumber(checkIn.score, savedReadings) ? ({ status: 'loading' } as const) : checkIn.score
  const isScoreReady = score.status === 'ready'
  const view = homeViewFor(
    {
      now,
      score,
      // Build spec 3.4: the last stored score at once on a cold start (RF-119).
      storedScore: checkIn.storedScore,
      // Baseline day 1 (score display rules, definitions; `baselineStartDayFor`): the onboarding day, or after an erase
      // the day after the floor's day, unless a stored row is earlier. Check-in days (the day starts at
      // `config.checkIn.dayStartsAt`), so "Day N" and the review card change then, like the rest of Home (RF-53 follow-up).
      baselineStart:
        !isScoreReady || checkIn.earliestScoreDay.status === 'pending'
          ? { status: 'pending' }
          : {
              status: 'ready',
              day: baselineStartDayFor({
                earliestRowDay: checkIn.earliestScoreDay.day,
                eraseFloorDay: checkIn.earliestScoreDay.eraseFloorDay,
                onboardingDay: onboardingCheckInDay,
              }),
            },
      onboardingDay: onboardingCheckInDay,
      // Rows 4b, 7 and 8 from the daily score rows (RF-23): the last review day's row, recalculated in memory when it is
      // from another scoring config.
      lastWeeklyScore:
        checkIn.score.status === 'ready' ? lastWeeklyScoreFor(checkIn.lastWeeklyScore, checkIn.score.result) : { status: 'pending' },
      // Row 6 (RF-113 item 8): worked out in memory from the versioned configs by the check-in (`isScoringUpdated`).
      scoringUpdated: checkIn.scoringUpdated,
      reviewDays: reviewDays.status === 'ready' ? reviewDays.history : null,
      reviewSavedToday: reviewToday.review?.completed ?? false,
      lastActiveDay: lastActiveDayFor(
        checkInToday,
        (day) => checkIn.answersFor(day) !== null,
        onboardingCheckInDay,
        lastOpen,
      ),
      isOffline,
      hasBackend: services.hasBackend ?? true,
      fontScale,
    },
  )

  return {
    ...view,
    // Not "Pick one small step" while a focus that may start again is still being worked out (RF-295).
    showFocusCard: view.showFocusCard && !focusDays?.carry.isPending,
    reviewStarted: reviewToday.review?.started ?? false,
    focus: focusViewFor(
      focusRows,
      checkInToday,
      answers.profile.wheelchair,
      reviewDays.history,
      focusDays?.view?.done ?? 0,
    ),
    now,
    sleep: hasHealthConsent ? sleepRowFor(checkIn.checkInDay, checkIn.answersFor(checkIn.checkInDay), checkIn.health) : null,
    steps: hasHealthConsent ? stepsRowFor(today, checkIn.health, stepGoalFor(ageYears), answers.profile.wheelchair) : null,
    isHealthDataMissing: hasHealthConsent && isHealthDataMissing(today, checkIn.health, answers.profile.wheelchair),
    result: checkIn.score.status === 'ready' ? checkIn.score.result : null,
  }
}
