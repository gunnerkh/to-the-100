import {
  activityFromDailySteps,
  alcoholFromCheckIns,
  calculateScore,
  checkInDayFor,
  foodFromCheckIns,
  latestHealthNumbers,
  moodFromCheckIns,
  restedFromCheckIns,
  sleepFromNightlyHours,
  quitPlanBaselineFor,
  smokingDaysFromCheckIns,
  tobaccoInputForFinishedQuitPlan,
  tobaccoInputForQuitPlan,
  withWeeklyReviewInputs,
  type CheckInDay,
  currentScoringConfig,
  type ScoreResult,
  type ScoringConfig,
  type ScoringInput,
  type WeeklyReviewSources,
} from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInRecord } from '@tothe100/platform-storage'
import { addDays, isLimitAnswered } from './checkInAnswers'
import { toScoringInput } from './firstScore'
import { activeMinutesAt, type RecordedWorkouts } from './healthWorkouts'
import { emptyCheckIn, type OnboardingAnswers } from './onboardingAnswers'
import type { ReadingsForScore } from './savedReadings'
import { setupAnswerInputs } from './setupAnswers'
import { tobaccoScoringBaseFor, type ScoringQuitPlan, type TobaccoRowValues } from './quitPlan'
import { expiredTobaccoDayFor } from './tobaccoAge'

// Builds today's score input from onboarding answers, saved check-ins and the health import. This file only
// maps stored records to core-scoring types; every window and rule is in core-scoring.

// The mood window (30 days) is the longest check-in window in the scoring spec (section 5). Food needs 21 days: its last
// value counts for 14 days in a break, and the oldest day in it can be 6 days before that.
export const historyDayCount = 30

// The check-in days a score for `checkInDay` reads, oldest first, ending on that day.
export const checkInHistoryFor = (checkInDay: string): string[] =>
  Array.from({ length: historyDayCount }, (_, index) => addDays(checkInDay, index - historyDayCount + 1))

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

/** Whether Food on `day` is the last measured value, still counting in a break (scoring spec 5). */
export const isFoodCarriedOn = (day: string, records: readonly CheckInRecord[]): boolean =>
  foodFromCheckIns(toCheckInDays(records, checkInHistoryFor(day)))?.carriedDaysLeft !== undefined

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
  // The check-in day setup finished (`setupDayFor`): its weight and close people count from then. Null: not known.
  setupDay: string | null
  health: HealthCoverageReport | null
  // Recorded workouts, for the active minutes; the strength days come with `weekly`. Left out: switched off.
  workouts?: RecordedWorkouts
  // Food was logged on a day before `dateKeys`: then Food is Building, not Not added.
  hasFoodBefore?: boolean
  // Weekly review answers (weekly_answers, periodic_answers), when the review store is open.
  weekly?: WeeklyReviewSources
  // The quit plan from the tobacco row (architecture 6.3): active or finished, with its quit date (a check-in day,
  // "YYYY-MM-DD"); null or left out when there is none.
  quitPlan?: ScoringQuitPlan | null
  // The live tobacco row (architecture 6.3), the scoring base when there is one. Null or left out before the row exists
  // (before the first pull, or without the health-data consent): the onboarding answer then.
  tobaccoRow?: TobaccoRowValues | null
  // The saved health readings; null or left out when they aren't read.
  readings?: ReadingsForScore | null
  // A past day: only readings saved by its end count (scoring spec 6.5).
  readingsSavedBy?: Date
}

// Smoke-free from the check-ins, one of three core-scoring calls (architecture 6.3 section 2); the app does no date
// maths of its own. The base is the tobacco row when there is one, else the onboarding answer (toCheckInScoringInput).
// - Active plan, smoker or vaper (decisions 54 and 59): up to and including the quit date the status before the plan
//   (smoker 0, vaper 3) at level quitPlan; points go up from the next check-in day (04:00); 3 slip days in 7 send a
//   smoker back to 0 and a vaper back to 3, never 0.
// - Finished plan ("Yes, keep my quit date" or the first anniversary): a former user from the quit date, no slip rule.
// - Anything else: the base, with smoking days from the check-ins.
const tobaccoFor = (
  base: ScoringInput['tobacco'],
  days: readonly CheckInDay[],
  { now, quitPlan }: Pick<CheckInScoringContext, 'now' | 'quitPlan'>,
  config: ScoringConfig,
): ScoringInput['tobacco'] => {
  if (!base) return undefined
  const checkInDay = checkInDayFor(now, config)
  if (quitPlan?.status === 'finished') {
    return tobaccoInputForFinishedQuitPlan({ quitDate: quitPlan.quitDate, checkInDay, smokingAtHome: base.smokingAtHome })
  }
  const baseline = quitPlanBaselineFor(base.status)
  if (quitPlan?.status !== 'active' || !baseline) return { ...base, smokingDaysLast7: smokingDaysFromCheckIns(days, config) }
  return tobaccoInputForQuitPlan({ quitDate: quitPlan.quitDate, checkInDay, smokingAtHome: base.smokingAtHome, checkInDays: days, baseline }, config)
}

// `config` is the scoring config every window and band is read from: the current one, or an older one when "Scoring
// updated" (score display rules row 6) scores the same records under the previous version (Hirao, #472).
const toCheckInScoringInput = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  { now, country, dateKeys, setupDay, health, workouts, hasFoodBefore, quitPlan, tobaccoRow, readingsSavedBy }: CheckInScoringContext,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput => {
  const steps = health ? activityFromDailySteps(health.days.map((day) => day.steps), { lastDayIsToday: true }, config) : undefined
  const activity = steps && workouts ? { ...steps, activeMinutesWeek: activeMinutesAt(workouts, now, config) } : steps
  // Setup's mood and drinks count only while it is still the day setup finished, until they are moved or cleared
  // (onboardingCheckIn.ts). A past day scored again never uses them.
  const isStillSetupDay = !readingsSavedBy && (setupDay === null || setupDay === (dateKeys.at(-1) ?? checkInDayFor(now, config)))
  const counted = isStillSetupDay ? answers : { ...answers, checkIn: emptyCheckIn }
  const base = toScoringInput(counted, { now, country, health: activity ? { activity, sleep: undefined } : null }, config)
  const days = toCheckInDays(records, dateKeys)
  const sleep = sleepFromNightlyHours(nightlyHours(dateKeys, records, health), config)
  const rested = restedFromCheckIns(days, config)
  // Non-drinkers are measured from their answer once 7 days have no drinks (core-scoring); drinkers from their check-ins, or
  // the onboarding answer before the first one.
  const alcohol = answers.alcohol === null ? undefined : (alcoholFromCheckIns(days, { nonDrinker: answers.alcohol === 'noOrRarely' }, config) ?? base.alcohol)

  // Too old to count: not measured, never 0.
  const isTobaccoExpired = expiredTobaccoDayFor({ answers, tobaccoRow: tobaccoRow ?? null, setupDay }, dateKeys.at(-1) ?? checkInDayFor(now, config), config) !== null

  return {
    ...base,
    // Dated answers only (`checkInScoringInputFor`); `toScoringInput` reads them as given today, for the first score.
    body: undefined,
    familyFriends: undefined,
    food: foodFromCheckIns(days, config, { hasEarlierAnswers: hasFoodBefore }),
    alcohol,
    mood: moodFromCheckIns(days, config) ?? base.mood,
    sleep: sleep ? { ...sleep, ...rested } : undefined,
    tobacco: isTobaccoExpired ? undefined : tobaccoFor(tobaccoRow ? tobaccoScoringBaseFor(tobaccoRow, config) : base.tobacco, days, { now, quitPlan }, config),
  }
}

// The full input the score is calculated from, weekly review answers included. Area detail quotes its values in
// the part status lines, so they always match the points (pillar-detail 1, rule 7).
export const checkInScoringInputFor = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  context: CheckInScoringContext,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput => {
  const input = toCheckInScoringInput(answers, records, context, config)
  const day = context.dateKeys.at(-1) ?? checkInDayFor(context.now, config)
  const { weeks = [], periodic = [], healthWeights, heightCm = answers.profile.heightCm } = context.weekly ?? {}
  // The review's answers first: on the same day they win over setup.
  const dated = [...periodic, ...setupAnswerInputs(answers, context.setupDay, day)]
  const { readings, readingsSavedBy } = context
  const healthNumbers = readings
    ? latestHealthNumbers(readings.readings, day, { bloodSugarLeftOut: readings.bloodSugarLeftOut, savedBy: readingsSavedBy })
    : undefined
  return withWeeklyReviewInputs({ ...input, healthNumbers }, { weeks, periodic: dated, healthWeights, heightCm }, config)
}

export const calculateCheckInScore = (
  answers: OnboardingAnswers,
  records: readonly CheckInRecord[],
  context: CheckInScoringContext,
): ScoreResult => calculateScore(checkInScoringInputFor(answers, records, context))
