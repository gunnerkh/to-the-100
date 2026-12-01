import {
  activityFromDailySteps,
  alcoholFromCheckIns,
  calculateScore,
  foodFromCheckIns,
  moodFromCheckIns,
  restedFromCheckIns,
  sleepFromNightlyHours,
  smokingDaysFromCheckIns,
  tobaccoInputForQuitPlan,
  withWeeklyReviewInputs,
  type CheckInDay,
  type ScoreResult,
  type ScoringInput,
  type WeeklyReviewSources,
} from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInRecord } from '@tothe100/platform-storage'
import { checkInDayFor, isLimitAnswered } from './checkInAnswers'
import { toScoringInput } from './firstScore'
import type { OnboardingAnswers } from './onboardingAnswers'

// Builds today's score input from onboarding answers, saved check-ins and the health import. This file only
// maps stored records to core-scoring types; every window and rule is in core-scoring.

// The check-in answers of one day as core-scoring reads them. Unanswered stays null (never 0 or "no").
// "Yes" on question 2 with no chip yet is not a count, so it stays null too.
export const toCheckInDay = (record: CheckInRecord | undefined): CheckInDay => ({
  mood: record?.mood ?? null,
  drinks: record?.drinks ?? null,
  goodGroups: record?.goodGroups?.length ?? null,
  limitGroups: record && isLimitAnswered(record) ? (record.limitGroups?.length ?? 0) : null,
  rested: record?.rested ?? null,
  smokeFree: record?.smokeFree ?? null,
})

// One entry per local day in `dateKeys` (oldest first, ending today); days without a record are blank.
export const toCheckInDays = (records: readonly CheckInRecord[], dateKeys: readonly string[]): CheckInDay[] =>
  dateKeys.map((day) => toCheckInDay(records.find((record) => record.day === day)))

// Hours between the confirmed sleep times of a check-in (card A), or null.
export const confirmedHours = (record: Pick<CheckInRecord, 'sleepStart' | 'sleepEnd'> | null | undefined): number | null => {
  const start = record?.sleepStart
  const end = record?.sleepEnd
  if (!start || !end) return null
  const hours = (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000
  return hours > 0 ? hours : null
}

// Hours asleep per night, dated by the wake-up day. Apple Health or Health Connect wins; the morning
// confirm in the check-in fills nights the phone has no sleep for.
export const nightlyHours = (
  dateKeys: readonly string[],
  records: readonly CheckInRecord[],
  health: HealthCoverageReport | null,
): (number | null)[] =>
  dateKeys.map((day) => {
    const night = health?.nights.find((entry) => entry.date === day)
    if (night && night.sessionCount > 0) return (night.asleepMinutes > 0 ? night.asleepMinutes : night.inBedMinutes) / 60
    return confirmedHours(records.find((record) => record.day === day))
  })

// Card A shows only when no sleep arrived for last night (nights are dated by the wake-up day, so today).
export const hasSleepForLastNight = (health: HealthCoverageReport | null, today: string): boolean =>
  health?.nights.some((night) => night.date === today && night.sessionCount > 0) ?? false

export type CheckInScoringContext = {
  now: Date
  country: string
  // The last 30 local days, oldest first, ending today.
  dateKeys: readonly string[]
  health: HealthCoverageReport | null
  // Weekly review answers (weekly_answers, periodic_answers), when the review store is open.
  weekly?: WeeklyReviewSources
  // Quit mode's quit date, a check-in day "YYYY-MM-DD" (decision 54); null or left out when quit mode is off.
  quitDate?: string | null
}

// Smoke-free from the check-ins. In quit mode the quit date is day 1 and scores 0; points start on the next check-in
// day (decision 54, scoring spec 6.3). Only when the onboarding answer gave a tobacco input, so the consent gate stays,
// and only for someone who smokes tobacco: the quit plan rule is about smoking, so a vaper's level is left as it is.
const tobaccoFor = (
  base: ScoringInput['tobacco'],
  days: readonly CheckInDay[],
  { now, quitDate }: Pick<CheckInScoringContext, 'now' | 'quitDate'>,
): ScoringInput['tobacco'] => {
  if (!base) return undefined
  if (!quitDate || base.status !== 'current') return { ...base, smokingDaysLast7: smokingDaysFromCheckIns(days) }
  return tobaccoInputForQuitPlan({ quitDate, checkInDay: checkInDayFor(now), smokingAtHome: base.smokingAtHome, checkInDays: days })
}

export const toCheckInScoringInput = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  { now, country, dateKeys, health, quitDate }: CheckInScoringContext,
): ScoringInput => {
  const activity = health ? activityFromDailySteps(health.days.map((day) => day.steps), { lastDayIsToday: true }) : undefined
  const base = toScoringInput(answers, { now, country, health: activity ? { activity, sleep: undefined } : null })
  const days = toCheckInDays(records, dateKeys)
  const sleep = sleepFromNightlyHours(nightlyHours(dateKeys, records, health))
  const rested = restedFromCheckIns(days)
  // Non-drinkers are measured from onboarding; drinkers from their check-ins, or the onboarding answer before the first one.
  const alcohol = answers.alcohol === null ? undefined : (alcoholFromCheckIns(days, { nonDrinker: answers.alcohol === 'noOrRarely' }) ?? base.alcohol)

  return {
    ...base,
    food: foodFromCheckIns(days),
    alcohol,
    mood: moodFromCheckIns(days) ?? base.mood,
    sleep: sleep ? { ...sleep, ...rested } : undefined,
    tobacco: tobaccoFor(base.tobacco, days, { now, quitDate }),
  }
}

// The full input the score is calculated from, weekly review answers included. Area detail quotes its values in
// the part status lines, so they always match the points (pillar-detail 1, rule 7).
export const checkInScoringInputFor = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  context: CheckInScoringContext,
): ScoringInput => {
  const input = toCheckInScoringInput(answers, records, context)
  return context.weekly ? withWeeklyReviewInputs(input, context.weekly) : input
}

export const calculateCheckInScore = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  context: CheckInScoringContext,
): ScoreResult => calculateScore(checkInScoringInputFor(answers, records, context))
