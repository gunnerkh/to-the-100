import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { ClosePeopleAnswer, ScoringInput } from './types'

// Inputs from the weekly review and its monthly and quarterly blocks (scoring spec 5, 6.1, 6.4, 6.7, 6.9-6.11;
// architecture 5.3.4). The windows, validity periods and the rules for calls and strength sources live here and in
// the config, so the app only maps its stored rows to these types. A null answer is "not answered": it is left
// out, never read as 0.

/** One review week's answers. Every answer is null when it was not given (skipped, not shown or cleared). */
export type WeeklyAnswerWeek = {
  /** Days from the review week's last day (the review day) to today: 0 on the review day, 7 a week later. */
  ageDays: number
  socialDays: number | null
  /** 0 = in person, 0.5 = about half and half, 1 = by phone or video. Null = follow-up not answered. */
  callShare: number | null
  /** The user's own answer for the week. */
  strengthDays: number | null
  /** Distinct local days in the week with a strength-type Health workout or a logged strength session. */
  strengthLoggedDays?: number | null
  /** A strength-type Health workout in the `fitness.automaticWindowDays` before the week's end (H3). */
  strengthAutomatic?: boolean
  sittingHours: number | null
  tvHours: number | null
}

export type PeriodicAnswerType = 'who5' | 'purpose' | 'closePeople' | 'groups' | 'waist' | 'weight'

/**
 * One stored periodic answer. Values as stored: WHO-5 raw total 0-25; purpose average 1-4; close people
 * 0, 1, 3 or 6 (the lower end of the band); groups 1 or 0; waist in cm; typed weight in kg.
 */
export type PeriodicAnswerInput = {
  type: PeriodicAnswerType
  /** Days since the answer was given (0 = today). */
  ageDays: number
  value: number
}

/** A weight Apple Health or Health Connect reported, in kg. */
export type HealthWeightInput = { ageDays: number; kg: number }

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

const isCurrent = (ageDays: number, validDays: number) => ageDays >= 0 && ageDays <= validDays

const newestFirst = <Entry extends { ageDays: number }>(entries: readonly Entry[]): Entry[] =>
  [...entries].sort((a, b) => a.ageDays - b.ageDays)

/** The review weeks inside the averaging window (the last 4 weeks), newest first. */
const recentWeeks = (weeks: readonly WeeklyAnswerWeek[], config: ScoringConfig): WeeklyAnswerWeek[] =>
  newestFirst(weeks)
    .filter((week) => week.ageDays >= 0 && week.ageDays < config.freshness.weeklyAverageWeeks * 7)
    .slice(0, config.freshness.weeklyAverageWeeks)

const latestWithin = (
  weeks: readonly WeeklyAnswerWeek[],
  pick: (week: WeeklyAnswerWeek) => number | null,
  validDays: number,
): number | null => {
  const week = newestFirst(weeks).find((entry) => isCurrent(entry.ageDays, validDays) && pick(entry) !== null)
  return week ? pick(week) : null
}

export type SittingTvInput = { sittingHoursPerDay: number | null; tvHoursPerDay: number | null }

/** Sitting and TV: the latest answer of each, separately, within 21 days (scoring spec 6.1, two halves). */
export const sittingTvFromWeeklyAnswers = (
  weeks: readonly WeeklyAnswerWeek[],
  config: ScoringConfig = currentScoringConfig,
): SittingTvInput => ({
  sittingHoursPerDay: latestWithin(weeks, (week) => week.sittingHours, config.freshness.sittingTvDays),
  tvHoursPerDay: latestWithin(weeks, (week) => week.tvHours, config.freshness.sittingTvDays),
})

/** The onboarding strength answer as days a week ("2+" counts as 2). It is stored as one answered week (H2). */
export const strengthDaysForOnboardingAnswer = (answer: '0' | '1' | '2+'): number => ({ '0': 0, '1': 1, '2+': 2 })[answer]

/** True when a strength-type Health workout was recorded in the automatic window, so the weekly question is hidden. */
export const isAutomaticStrengthUser = (
  daysSinceLastStrengthWorkout: number | null,
  config: ScoringConfig = currentScoringConfig,
): boolean => daysSinceLastStrengthWorkout !== null && daysSinceLastStrengthWorkout <= config.fitness.automaticWindowDays

/**
 * Strength days for one review week (architecture 5.3.4, H3): the answer wins; otherwise the days with a
 * workout or logged session; otherwise 0 for an automatic user; otherwise null (not answered).
 */
export const strengthDaysForWeek = (week: WeeklyAnswerWeek): number | null => {
  if (week.strengthDays !== null) return week.strengthDays
  const logged = week.strengthLoggedDays ?? 0
  if (logged > 0) return logged
  return week.strengthAutomatic ? 0 : null
}

/** Strength days: average over the non-null weeks among the last 4. Undefined when none counts. */
export const fitnessFromWeeks = (
  weeks: readonly WeeklyAnswerWeek[],
  config: ScoringConfig = currentScoringConfig,
): { strengthDaysPerWeek: number; weeksAnswered: number } | undefined => {
  const answered = recentWeeks(weeks, config).flatMap((week) => {
    const days = strengthDaysForWeek(week)
    return days === null ? [] : [days]
  })
  return answered.length === 0 ? undefined : { strengthDaysPerWeek: average(answered), weeksAnswered: answered.length }
}

/** Days with a conversation, calls counted as half a day: `days × (1 − callWeight × call share)` (H1). */
export const effectiveSocialDays = (socialDays: number, callShare: number | null, config: ScoringConfig = currentScoringConfig): number => {
  if (socialDays === 0) return 0
  const share = callShare ?? config.familyFriends.callShareWhenUnanswered
  return socialDays * (1 - config.familyFriends.callWeight * share)
}

/** Social days: effective days averaged over the answered weeks among the last 4. Weeks with no answer don't count. */
export const familyFriendsFromWeeks = (
  weeks: readonly WeeklyAnswerWeek[],
  config: ScoringConfig = currentScoringConfig,
): { socialDaysAvg: number; weeksAnswered: number } | undefined => {
  const answered = recentWeeks(weeks, config).flatMap((week) =>
    week.socialDays === null ? [] : [effectiveSocialDays(week.socialDays, week.callShare, config)],
  )
  return answered.length === 0 ? undefined : { socialDaysAvg: average(answered), weeksAnswered: answered.length }
}

const closePeopleValues: Record<ClosePeopleAnswer, number> = { '0': 0, '1-2': 1, '3-5': 3, '6+': 6 }

/** The stored value for a close-people band: the lower end (0, 1, 3 or 6). */
export const closePeopleValueFor = (answer: ClosePeopleAnswer): number => closePeopleValues[answer]

/** The band a stored close-people value belongs to. */
export const closePeopleAnswerFor = (value: number): ClosePeopleAnswer => {
  if (value >= 6) return '6+'
  if (value >= 3) return '3-5'
  if (value >= 1) return '1-2'
  return '0'
}

const validDaysFor = (type: PeriodicAnswerType, config: ScoringConfig): number =>
  ({
    who5: config.freshness.who5Days,
    purpose: config.freshness.purposeDays,
    closePeople: config.freshness.closePeopleDays,
    groups: config.freshness.groupsDays,
    waist: config.freshness.waistDays,
    weight: config.freshness.weightDays,
  })[type]

/** True while an answer of this age still counts (scoring spec 5). */
export const isPeriodicAnswerCurrent = (type: PeriodicAnswerType, ageDays: number, config: ScoringConfig = currentScoringConfig): boolean =>
  isCurrent(ageDays, validDaysFor(type, config))

/** The latest answer of a type that is still valid (scoring spec 5), or null. */
export const latestPeriodicValue = (
  answers: readonly PeriodicAnswerInput[],
  type: PeriodicAnswerType,
  config: ScoringConfig = currentScoringConfig,
): number | null =>
  newestFirst(answers).find((answer) => answer.type === type && isPeriodicAnswerCurrent(type, answer.ageDays, config))?.value ?? null

/**
 * The latest valid weight from typed answers and Health (architecture 5.3.4, H4): the newest date wins; on the
 * same day the typed weight wins. Null when neither has a weight within its validity (90 days).
 */
export const latestWeightKg = (
  periodic: readonly PeriodicAnswerInput[],
  healthWeights: readonly HealthWeightInput[],
  config: ScoringConfig = currentScoringConfig,
): number | null => {
  const typed = newestFirst(periodic).find(
    (answer) => answer.type === 'weight' && isCurrent(answer.ageDays, config.freshness.weightDays),
  )
  const health = newestFirst(healthWeights).find((entry) => isCurrent(entry.ageDays, config.freshness.weightDays))
  if (typed && (!health || typed.ageDays <= health.ageDays)) return typed.value
  return health?.kg ?? null
}

/** Body mass index from height and weight; null when either is missing. */
export const bodyMassIndexFor = (heightCm: number | null, weightKg: number | null): number | null =>
  heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : null

export type WeeklyReviewSources = {
  weeks: readonly WeeklyAnswerWeek[]
  periodic: readonly PeriodicAnswerInput[]
  healthWeights?: readonly HealthWeightInput[]
  heightCm: number | null
}

/**
 * Adds the weekly review's inputs to a score input built from onboarding, check-ins and Health. A valid weekly or
 * periodic answer replaces the onboarding answer for the same component; anything without one stays as it was.
 * Body and Family and friends are built from these sources alone, so nothing without a date counts in them: the
 * caller passes the weight and close people from setup in `periodic`, with their age (Dr. Fatima, 26 Dec 2026).
 */
export const withWeeklyReviewInputs = (
  input: ScoringInput,
  { weeks, periodic, healthWeights = [], heightCm }: WeeklyReviewSources,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput => {
  const sittingTv = sittingTvFromWeeklyAnswers(weeks, config)
  const strength = fitnessFromWeeks(weeks, config)
  const social = familyFriendsFromWeeks(weeks, config)
  const latest = (type: PeriodicAnswerType) => latestPeriodicValue(periodic, type, config)
  const who5 = latest('who5')
  const purpose = latest('purpose')
  const closePeople = latest('closePeople')
  const groups = latest('groups')
  const waist = latest('waist')
  const weight = latestWeightKg(periodic, healthWeights, config)
  const hasSittingTv = sittingTv.sittingHoursPerDay !== null || sittingTv.tvHoursPerDay !== null

  // Without steps the Activity pillar stays unmeasured: sitting and TV only add to it (scoring spec 6.1).
  const activity = hasSittingTv ? { ...(input.activity ?? { stepDays: 0 }), ...sittingTv } : input.activity
  const fitness = strength ? { ...input.fitness, ...strength } : input.fitness
  const hasFamily = social !== undefined || closePeople !== null || groups !== null
  const familyFriends = hasFamily
    ? {
        ...(social ?? { weeksAnswered: 0 }),
        ...(closePeople === null ? {} : { closePeople: closePeopleAnswerFor(closePeople) }),
        ...(groups === null ? {} : { inGroup: groups >= 1 }),
      }
    : undefined
  const bmi = bodyMassIndexFor(heightCm, weight)
  const waistToHeight = heightCm && waist !== null ? waist / heightCm : null
  const body =
    bmi === null && waistToHeight === null
      ? undefined
      : { ...(bmi === null ? {} : { bmi }), ...(waistToHeight === null ? {} : { waistToHeight }) }

  return {
    ...input,
    activity,
    fitness,
    familyFriends,
    body,
    mood: who5 === null ? input.mood : { ...(input.mood ?? { taps30d: 0 }), who5Raw: who5 },
    purpose: purpose === null ? input.purpose : { avgAnswer: purpose },
  }
}
