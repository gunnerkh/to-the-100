import { countsSteps, focusProgress, stepGoalFor, type FocusDay, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import type { SupportedLanguage } from '@tothe100/core-i18n'
import type { CheckInAnswers, CheckInRecord, FocusRecord, FoodDayRecord } from '@tothe100/platform-storage'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import { nightlyHours } from '../../checkInScore'
import { focusIdeaById } from '../../consts'
import { focusWeekFor } from '../../focusDays'
import { focusPillarFor, promisedAreasFor } from '../../firstScore'
import { trendStatusFor, type LastWeeklyScore } from '../../homeState'
import type { OnboardingAnswers } from '../../onboardingAnswers'
import type { ReviewDayHistory } from '../../reviewDays'
import {
  currentFocusFor,
  editScreensFor,
  firstReviewDayFor,
  hasSmartScaleFor,
  isFocusShown,
  isQuietWeek,
  monthlyDueFor,
  monthOf,
  otherDaysFilledIn,
  otherDaysFor,
  planReview,
  quarterlyDueFor,
  wentWellLines,
  withFilledDays,
  type OtherDay,
  type ReviewLocalState,
  type ReviewWeek,
  type ScreenId,
  type WeekFacts,
} from '../../weeklyReview'
import type { WeeklyReviewSnapshot } from '../../weeklyReviewStore'
import type { ReviewScore, WeekStepView } from './WeekStep'

export type ReviewSessionInput = {
  mode: 'review' | 'edit'
  week: ReviewWeek
  isFirstReview: boolean
  today: string
  onboardingDay: string
  answers: OnboardingAnswers
  reviewDays: ReviewDayHistory
  data: WeeklyReviewSnapshot
  // The focus rows on the review day (`useFocusRows`).
  focusRows: readonly FocusRecord[]
  answersFor: (day: string) => CheckInAnswers | null
  mealLogFor: (day: string) => FoodDayRecord | null
  health: HealthCoverageReport | null
  // A valid health agreement, with health information on.
  isHealthOn: boolean
  result: ScoreResult | null
  // What Home's trend compares with (rows 7 and 8): the last weekly score, or null when there is none (row 4b).
  lastWeeklyScore: LastWeeklyScore | null
  // Row 6: the scoring config changed this user's score in the last 7 days (`useCheckIn`'s `scoringUpdated`).
  scoringUpdated: boolean
  language: SupportedLanguage
  isOffline: boolean
  // The insight line opens the paywall; without one it isn't shown, and its month isn't marked as shown.
  hasPaywall: boolean
  quitMode: boolean
  // The live focus_days rows of the review's focus week (architecture 5.3.6): the same rows Home and focus detail count.
  focusDays: readonly FocusDay[]
}

export type ReviewSession = {
  screens: ScreenId[]
  // Saved so "Change answers" shows the same screens, and so the quarterly count restarts (section 7).
  openedState: Partial<ReviewLocalState>
  startIndex: number
  otherDays: OtherDay[]
  weekView: WeekStepView
}

const asRecord = (day: string, answers: CheckInAnswers | null): CheckInRecord | null =>
  answers ? { ...answers, id: '', day, doneAt: null, updatedAt: '' } : null

// The trend is Home's (score display rules rows 6, 7 and 8), worked out once with the score when step 1 opens: "Scoring
// updated" replaces the trend as on Home, and like it only when there is a weekly score to compare with (row 4b first).
const scoreFor = (result: ScoreResult | null, lastWeeklyScore: LastWeeklyScore | null, scoringUpdated: boolean): ReviewScore | null => {
  if (!result) return null
  const counts = { measured: result.measuredCount, total: result.totalPillars }
  if (result.score === null) return { kind: 'building', ...counts, missing: promisedAreasFor(result) }
  if (!lastWeeklyScore) return { kind: 'number', score: result.score, ...counts, trend: null }
  return { kind: 'number', score: result.score, ...counts, trend: scoringUpdated ? { kind: 'updated' } : trendStatusFor(result.score, lastWeeklyScore) }
}

export const asksCigarettesFor = (answers: OnboardingAnswers, quitMode: boolean): boolean =>
  answers.tobacco.status === 'yes' && answers.tobacco.products.includes('cigarettes') && !quitMode

// Asked only when Activity can be measured. Sitting and TV count only in it. "Your typical day" only words that question and
// leaves out an Activity idea (Dr. Fatima, 31 Dec 2026, PRD-002). Saved answers stay.
const activityScreens: readonly ScreenId[] = ['typicalDay', 'sitting']

// Where a review goes on: the screen it was left at, or the next one still in it. Step 1 when neither is known.
const resumeIndexFor = (reached: ScreenId, saved: readonly ScreenId[], screens: readonly ScreenId[]): number => {
  const next = saved.slice(Math.max(0, saved.indexOf(reached))).find((screen) => screens.includes(screen))
  return Math.max(0, screens.indexOf(screens.includes(reached) ? reached : (next ?? 'week')))
}

// Everything fixed when the review opens: the screens, the resume point and step 1 (section 4: nothing changes under
// the user's eyes while the review is open).
export const buildReviewSession = (input: ReviewSessionInput): ReviewSession => {
  const { mode, week, isFirstReview, today, onboardingDay, answers, data, answersFor, health, result, language } = input
  const records = week.days.flatMap((day) => {
    const record = asRecord(day, answersFor(day))
    return record ? [record] : []
  })
  const isDrinker = answers.alcohol === 'yes'
  // After a change to "No or rarely" in Profile, a day that asked only Alcohol has no question left.
  const filledDays = otherDaysFilledIn(data.state, week.weekStart).filter(({ asksFood }) => asksFood || isDrinker)
  const otherDays = withFilledDays(otherDaysFor({ week, today, onboardingDay, records, isDrinker }), filledDays)
  const isActivityPossible = countsSteps(answers.profile.wheelchair)
  const savedScreens = data.state.plan?.weekStart === week.weekStart ? data.state.plan.screens : null
  // Without days to list, "Fill in other days" would be a step with nothing on it.
  const isStillAsked = (screen: ScreenId) => (isActivityPossible || !activityScreens.includes(screen)) && (screen !== 'otherDays' || otherDays.length > 0)
  const savedPlan = savedScreens?.filter(isStillAsked) ?? null

  const monthly = monthlyDueFor({
    isFirstReview,
    reviewDay: week.reviewDay,
    today,
    language,
    periodic: data.periodic,
    state: data.state,
    onboardingWeightDay: answers.profile.weightKg ? onboardingDay : null,
    hasSmartScale: hasSmartScaleFor(data.healthWeights, { reviewDay: week.reviewDay, today, isHealthOn: input.isHealthOn }),
  })
  const quarterly = quarterlyDueFor({
    reviewDay: week.reviewDay,
    today,
    firstReviewDay: firstReviewDayFor(onboardingDay, input.reviewDays),
    periodic: data.periodic,
    state: data.state,
    onboardingClosePeopleDay: answers.baseline.closePeople && answers.baseline.closePeople !== 'notSure' ? onboardingDay : null,
  })
  const planned =
    savedPlan ??
    planReview({
      asksTypicalDay: isActivityPossible && data.typicalDay === null,
      // Everyone, also with recorded strength: a watch doesn't see everything (architecture 5.3.4, H3).
      asksStrength: true,
      asksSitting: isActivityPossible,
      asksCigarettes: asksCigarettesFor(answers, input.quitMode),
      hasOtherDays: otherDays.length > 0,
      monthly,
      quarterly,
    })
  const showsQuarterly = !savedPlan && planned.some((screen) => screen.startsWith('purpose') || screen === 'closePeople' || screen === 'groups' || screen === 'waist')

  const screens = mode === 'edit' ? editScreensFor(planned) : planned
  const reached = data.state.reached?.weekStart === week.weekStart ? data.state.reached.screen : null
  const startIndex = mode === 'review' && reached ? resumeIndexFor(reached, savedScreens ?? [], screens) : 0

  const month = monthOf(today)
  const showsTeaser = input.hasPaywall && mode === 'review' && !isFirstReview && !input.isOffline && data.state.teaserShownMonth !== month
  const nightHours = nightlyHours(week.days, records, health)
  const facts: WeekFacts = {
    days: week.days,
    records,
    loggedVegetableDays: week.days.filter((day) => input.mealLogFor(day)?.goodGroups.includes('vegetables')),
    stepsByDay: new Map((health?.days ?? []).flatMap((day) => (day.steps === null ? [] : [[day.date, day.steps] as const]))),
    stepGoal: stepGoalFor(answers.profile.birthYear ? Number(today.slice(0, 4)) - answers.profile.birthYear : null),
    activityMeasured: result?.pillars.find((pillar) => pillar.id === 'activity')?.measured ?? false,
    sleepHoursByDay: new Map(week.days.flatMap((day, index) => (nightHours[index] == null ? [] : [[day, nightHours[index] as number] as const]))),
    quitMode: input.quitMode,
    isDrinker,
  }
  const runningFocus = currentFocusFor(input.focusRows, week.reviewDay, input.reviewDays)
  const currentFocus = runningFocus && isFocusShown(runningFocus, answers.profile.wheelchair) ? runningFocus : null
  const focusIdea = currentFocus ? focusIdeaById(currentFocus.action) : undefined
  // Counted with Home's rule over the focus week (MF-19), never focus.progress_days, which the phone does not update.
  const focusDone =
    currentFocus && focusIdea
      ? focusProgress(focusWeekFor(currentFocus, input.focusRows, input.reviewDays, focusIdea), input.focusDays).done
      : 0

  const openedState: Partial<ReviewLocalState> = {
    plan: { weekStart: week.weekStart, screens: planned },
    ...(mode === 'review' ? { reached: { weekStart: week.weekStart, screen: screens[startIndex] ?? 'week' } } : {}),
    ...(showsQuarterly ? { lastQuarterlyOn: week.reviewDay } : {}),
    ...(showsTeaser ? { teaserShownMonth: month } : {}),
  }

  return {
    screens,
    openedState,
    startIndex,
    otherDays,
    weekView: {
      score: scoreFor(result, input.lastWeeklyScore, input.scoringUpdated),
      isFirstReview,
      wentWell: wentWellLines(facts),
      isQuiet: isQuietWeek(facts),
      showsTeaser,
      focus: currentFocus
        ? {
            pillar: currentFocus.pillar as PillarId,
            actionKey: focusIdea ? focusIdea.labelKey : null,
            done: focusDone,
            target: focusIdea?.targetDays ?? 5,
          }
        : null,
    },
  }
}

export const fallbackFocusPillar = (answers: OnboardingAnswers) => (answers.mainFocus ? focusPillarFor[answers.mainFocus] : null)
