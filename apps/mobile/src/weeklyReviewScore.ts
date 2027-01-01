import { currentScoringConfig } from '@tothe100/core-scoring'
import type { PeriodicAnswerInput, PeriodicAnswerType, WeeklyAnswerWeek, WeeklyReviewSources } from '@tothe100/core-scoring'
import type { HealthWeight, PeriodicAnswerRecord, ScoreChange, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { recordedStrengthAt, type RecordedWorkouts } from './healthWorkouts'
import { daysBetween } from './homeState'
import { lastReviewDay } from './reviewDays'

// Maps stored weekly-review rows to core-scoring's input types. Every window, validity and rule (calls as half a
// day, strength sources, weight sources) is in core-scoring; this file only works out ages in days.

export const toWeeklyAnswerWeek = (record: WeeklyAnswersRecord, today: string, strengthLoggedDays: number | null = null): WeeklyAnswerWeek => ({
  ageDays: daysBetween(addDays(record.weekStart, 6), today),
  socialDays: record.socialDays,
  callShare: record.callShare,
  strengthDays: record.strengthDays,
  // TODO(Sulaman): logged strength sessions too (H3 step 2), once activity logs exist.
  strengthLoggedDays,
  sittingHours: record.sittingHours,
  tvHours: record.tvHours,
})

const periodicTypes: Record<PeriodicAnswerRecord['answerType'], PeriodicAnswerType> = {
  who5: 'who5',
  purpose: 'purpose',
  close_people: 'closePeople',
  groups: 'groups',
  waist: 'waist',
  weight: 'weight',
}

export const toPeriodicAnswerInput = (record: PeriodicAnswerRecord, today: string): PeriodicAnswerInput => ({
  type: periodicTypes[record.answerType],
  ageDays: daysBetween(record.answeredOn, today),
  value: record.value,
})

/** The days of deleted weights and waists, and of cleared nights, that past days still have to follow (`followDeletions`). */
export type DeletedMeasures = { weightDays: readonly string[]; waistDays: readonly string[]; nights?: readonly string[] }

export type WeeklyScoringData = {
  weeks: readonly WeeklyAnswersRecord[]
  periodic: readonly PeriodicAnswerRecord[]
  healthWeights?: readonly HealthWeight[]
  /** Read only for what a saved past score keeps (`areasPastDayKeeps`), as the two below. */
  replacedHealthWeightDays?: readonly string[]
  deletedHealthWeightDays?: readonly string[]
  justDeleted?: DeletedMeasures
  /** A weekly answer the past day counts was changed after it (`followDeletions`). */
  isStrengthChanged?: boolean
  /** The stored list of changes, read before these answers: a change on it is already in them. */
  scoreChanges?: readonly ScoreChange[]
  /** Whether the setup weight and close people had been copied to these answers when they were read. Left out: not known. */
  isSetupCopied?: boolean
}

// The last day of every review week in the strength window that has no row: nobody answered anything for it.
const weekEndsWithoutRow = (weeks: readonly WeeklyAnswersRecord[], today: string, { reviewDays }: RecordedWorkouts): string[] => {
  if (!reviewDays) return []
  const ends: string[] = []
  const windowDays = currentScoringConfig.freshness.weeklyAverageWeeks * 7
  for (let end = lastReviewDay(reviewDays, today); daysBetween(end, today) < windowDays; end = lastReviewDay(reviewDays, addDays(end, -1))) {
    if (!weeks.some(({ weekStart }) => addDays(weekStart, 6) === end)) ends.push(end)
  }
  return ends
}

// A skipped week counts for strength alone, and only with a recorded strength day (core-scoring `strengthDaysForWeek`).
const weeksWithStrength = (weeks: readonly WeeklyAnswersRecord[], today: string, { workouts, now }: WorkoutsAt): WeeklyAnswerWeek[] => {
  const { firstWeekEnd } = workouts
  const recordedIn = recordedStrengthAt(workouts, now)
  // Also for a week with answers: a recording never fills in a "Not sure" from setup.
  const strengthIn = (end: string) => (firstWeekEnd !== null && end >= firstWeekEnd ? recordedIn(end) : null)
  const skipped = weekEndsWithoutRow(weeks, today, workouts).flatMap((end) => {
    const strengthLoggedDays = strengthIn(end)
    if (!strengthLoggedDays) return []
    return [{ ageDays: daysBetween(end, today), socialDays: null, callShare: null, strengthDays: null, strengthLoggedDays, sittingHours: null, tvHours: null }]
  })
  return [...weeks.map((record) => toWeeklyAnswerWeek(record, today, strengthIn(addDays(record.weekStart, 6)))), ...skipped]
}

/** Recorded workouts, and the time the score is for. */
export type WorkoutsAt = { workouts: RecordedWorkouts; now: Date }

// Weeks that haven't ended yet count from their last day, so a row for a future week is left out (negative age).
export const weeklyScoringSources = ({ weeks, periodic, healthWeights = [] }: WeeklyScoringData, today: string, heightCm: number | null, recorded?: WorkoutsAt): WeeklyReviewSources => ({
  weeks: recorded ? weeksWithStrength(weeks, today, recorded) : weeks.map((record) => toWeeklyAnswerWeek(record, today)),
  periodic: periodic.map((record) => toPeriodicAnswerInput(record, today)),
  // H4: the newest date wins, typed wins on the same day (core-scoring).
  healthWeights: healthWeights.map(({ day, kg }) => ({ ageDays: daysBetween(day, today), kg })),
  heightCm,
})
