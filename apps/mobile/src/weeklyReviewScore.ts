import type { PeriodicAnswerInput, PeriodicAnswerType, WeeklyAnswerWeek, WeeklyReviewSources } from '@tothe100/core-scoring'
import type { HealthWeight, PeriodicAnswerRecord, ScoreChange, WeeklyAnswersRecord } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { daysBetween } from './homeState'

// Maps stored weekly-review rows to core-scoring's input types. Every window, validity and rule (calls as half a
// day, strength sources, weight sources) is in core-scoring; this file only works out ages in days.

export const toWeeklyAnswerWeek = (record: WeeklyAnswersRecord, today: string): WeeklyAnswerWeek => ({
  ageDays: daysBetween(addDays(record.weekStart, 6), today),
  socialDays: record.socialDays,
  callShare: record.callShare,
  strengthDays: record.strengthDays,
  // TODO(Sulaman): logged strength sessions and Health strength workouts (H3 steps 2 and 3) once platform-health
  // reads workouts and activity logs exist.
  strengthLoggedDays: null,
  strengthAutomatic: false,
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

/** The days of deleted weights and waists, and of cleared nights, that past days still have to follow (`withDeletedMeasures`). */
export type DeletedMeasures = { weightDays: readonly string[]; waistDays: readonly string[]; nights?: readonly string[] }

export type WeeklyScoringData = {
  weeks: readonly WeeklyAnswersRecord[]
  periodic: readonly PeriodicAnswerRecord[]
  healthWeights?: readonly HealthWeight[]
  /** Read only for what a saved past score keeps (`areasPastDayKeeps`), as the two below. */
  replacedHealthWeightDays?: readonly string[]
  deletedHealthWeightDays?: readonly string[]
  justDeleted?: DeletedMeasures
  /** The stored list of changes, read before these answers: a change on it is already in them. */
  scoreChanges?: readonly ScoreChange[]
  /** Whether the setup weight and close people had been copied to these answers when they were read. Left out: not known. */
  isSetupCopied?: boolean
}

// Weeks that haven't ended yet count from their last day, so a row for a future week is left out (negative age).
export const weeklyScoringSources = ({ weeks, periodic, healthWeights = [] }: WeeklyScoringData, today: string, heightCm: number | null): WeeklyReviewSources => ({
  weeks: weeks.map((record) => toWeeklyAnswerWeek(record, today)),
  periodic: periodic.map((record) => toPeriodicAnswerInput(record, today)),
  // H4: the newest date wins, typed wins on the same day (core-scoring).
  healthWeights: healthWeights.map(({ day, kg }) => ({ ageDays: daysBetween(day, today), kg })),
  heightCm,
})
