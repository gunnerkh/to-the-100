import {
  checkInDayFor,
  closePeopleValueFor,
  isPeriodicAnswerCurrent,
  type PeriodicAnswerInput,
  type PeriodicAnswerType,
  type PillarId,
} from '@tothe100/core-scoring'
import type { HealthWeight, PeriodicAnswer } from '@tothe100/platform-storage'
import { bodyMassIndex, isLowBmiForIdeas } from './firstScore'
import { daysBetween } from './homeState'
import type { OnboardingAnswers } from './onboardingAnswers'
import { expiredTobaccoDayFor, type TobaccoAgeSources } from './tobaccoAge'

// The weight and close people from setup are answers with a date, as those from the weekly review (Dr. Fatima's step 1
// rulings, 5.7 item 3): they count for as long as the scoring spec says, from the day setup finished.

type DatedAnswer = Pick<PeriodicAnswer, 'answerType' | 'answeredOn' | 'value'>

/** The check-in day setup finished, or the first check-in day when that isn't known. Null when neither is: never today. */
export const setupDayFor = (completedAt: string | null, firstCheckInDay: string | null): string | null => {
  const finished = completedAt === null ? null : new Date(completedAt)
  return finished === null || Number.isNaN(finished.getTime()) ? firstCheckInDay : checkInDayFor(finished)
}

const setupValues = ({ profile, baseline }: OnboardingAnswers): { type: 'weight' | 'closePeople'; value: number }[] => [
  ...(profile.weightKg === null ? [] : [{ type: 'weight' as const, value: profile.weightKg }]),
  ...(baseline.closePeople === null || baseline.closePeople === 'notSure'
    ? []
    : [{ type: 'closePeople' as const, value: closePeopleValueFor(baseline.closePeople) }]),
]

/**
 * The setup answers for the score of `day`. Without a setup day there are none: an answer of unknown age isn't measured.
 * A day before setup (a long flight to an earlier time zone right after it) reads them as given that day.
 */
export const setupAnswerInputs = (answers: OnboardingAnswers, setupDay: string | null, day: string): PeriodicAnswerInput[] =>
  setupDay === null ? [] : setupValues(answers).map((entry) => ({ ...entry, ageDays: Math.max(0, daysBetween(setupDay, day)) }))

type LowWeightSources = {
  /** Every answer of the weekly review on this phone, the newest weight included however old it is. */
  periodic: readonly (DatedAnswer & { dateWasWrong?: true })[]
  /** The saved weights from the health app, however old. */
  healthWeights: readonly HealthWeight[]
  setupDay: string | null
  now: Date
}

// On the same day the typed weight wins (H4), so the health app's come last.
const datedWeights = ({ periodic, healthWeights }: LowWeightSources): HealthWeight[] => [
  ...periodic.filter(({ answerType }) => answerType === 'weight').map(({ answeredOn, value, dateWasWrong }) => ({
    day: answeredOn,
    kg: value,
    ...(dateWasWrong ? { dateWasWrong } : {}),
  })),
  ...healthWeights,
]

const tomorrowWeightsKg = ({ profile }: OnboardingAnswers, sources: LowWeightSources): number[] => {
  const { setupDay, now } = sources
  const setup = profile.weightKg === null || setupDay === null ? [] : [{ day: setupDay, kg: profile.weightKg }]
  return [...datedWeights(sources), ...setup].filter(({ day }) => daysBetween(checkInDayFor(now), day) === 1).map(({ kg }) => kg)
}

const newestWeight = (weights: readonly HealthWeight[]): HealthWeight | null =>
  weights.reduce<HealthWeight | null>((known, entry) => (known === null || entry.day > known.day ? entry : known), null)

// A weight of a day after today (the clock was ahead) never counts as the newest: only when no other is known (RF-277).
const lastKnownWeightKg = ({ profile }: OnboardingAnswers, sources: LowWeightSources): number | null => {
  const { periodic, setupDay, now } = sources
  const today = checkInDayFor(now)
  const dated = datedWeights(sources)
  const newest = newestWeight(dated.filter(({ day }) => day <= today))
  if (newest === null) return profile.weightKg ?? newestWeight(dated)?.kg ?? null
  if (profile.weightKg === null || setupDay === null || setupDay > today) return newest.kg
  const isTyped = periodic.some(({ answerType, answeredOn }) => answerType === 'weight' && answeredOn === newest.day)
  // Setup's weight was typed too: on its own day it wins over the health app's.
  return setupDay > newest.day || (setupDay === newest.day && !isTyped) ? profile.weightKg : newest.kg
}

const isWeightCurrent = (from: string, today: string): boolean => isPeriodicAnswerCurrent('weight', Math.max(0, daysBetween(from, today)))

/**
 * The weights whose date was certainly wrong (the phone's clock was ahead), and the newest other one they would hide: nobody can
 * tell which is right, so both count (RF-279, RF-286). One with a wrong date counts from the start until day 90 after its date,
 * however far ahead that is, or until a weight of a later day whose date wasn't wrong (Dr. Fatima, 1 Jan 2027).
 */
const wrongDateWeightsKg = ({ profile }: OnboardingAnswers, sources: LowWeightSources): number[] => {
  const today = checkInDayFor(sources.now)
  const dated = datedWeights(sources)
  // The weight held from setup has no yes of its own. Without a day it is the oldest.
  const setup = profile.weightKg === null ? [] : [{ day: sources.setupDay ?? '', kg: profile.weightKg }]
  const other = newestWeight([...dated.filter(({ dateWasWrong }) => !dateWasWrong), ...setup].filter(({ day }) => day <= today))
  const wrong = dated.filter(({ day, dateWasWrong }) => dateWasWrong && (other === null || day >= other.day))
  const counting = wrong.filter(({ day }) => isWeightCurrent(day, today))
  if (counting.length === 0) return []
  // Past its own day 90, one whose day also has a weight without a yes isn't the other one any more.
  const notReplaced = wrong.filter(({ day }) => other === null || day > other.day)
  // The newest other one with a yes counts as long as the newest does.
  const newest = newestWeight(wrong)
  const beside = newestWeight(notReplaced.filter((entry) => entry !== newest))
  // The pair storage keeps, which looks only at the health app's weights up to today, so a third one doesn't take a place
  // (`real` in `settleReading`, healthWeightRepository.ts): change both. Only here, one replaced on its own day no longer counts.
  const fromHealthApp = wrong.filter((entry) => entry.day <= today && sources.healthWeights.includes(entry))
  const kept = newestWeight(fromHealthApp)
  const besideKept = kept !== null && isWeightCurrent(kept.day, today) ? newestWeight(notReplaced.filter((entry) => entry !== kept && fromHealthApp.includes(entry))) : null
  return [...counting, beside, besideKept, other].flatMap((weight) => (weight === null ? [] : [weight.kg]))
}

/**
 * The low-weight protection (compliance 6.3), the one check for every screen: no Body idea for a low BMI, from the last
 * known weight, however old, or from a weight dated tomorrow: another phone can be a day ahead, and this one after a long
 * flight. Tomorrow's can only switch it on (Dr. Fatima, 1 Jan 2027). While a weight with a wrong date is known, it and the
 * newest other one both count (`wrongDateWeightsKg`). For the protection only, never for the score. No height
 * or no weight: no protection.
 * Call it only once the saved weights are read; until then the protection counts as on (`useFocusOffer`).
 */
export const hasLowWeight = (answers: OnboardingAnswers, sources: LowWeightSources): boolean => {
  const { birthYear, heightCm } = answers.profile
  const ageYears = birthYear ? sources.now.getFullYear() - birthYear : null
  const weightsKg = [lastKnownWeightKg(answers, sources), ...tomorrowWeightsKg(answers, sources), ...wrongDateWeightsKg(answers, sources)]
  return weightsKg.some((kg) => isLowBmiForIdeas(bodyMassIndex(heightCm, kg), ageYears))
}

const scoringTypes: Record<PeriodicAnswer['answerType'], { type: PeriodicAnswerType; pillar: PillarId }> = {
  who5: { type: 'who5', pillar: 'mood' },
  purpose: { type: 'purpose', pillar: 'purpose' },
  close_people: { type: 'closePeople', pillar: 'familyFriends' },
  groups: { type: 'groups', pillar: 'familyFriends' },
  waist: { type: 'waist', pillar: 'body' },
  weight: { type: 'weight', pillar: 'body' },
}

type AnswerDays = { periodic: readonly DatedAnswer[]; healthWeights: readonly HealthWeight[]; setupDay: string | null }

// The day of the newest answer of each type, setup, the weekly review and the health app's weight together.
// One of a day after `until` (the clock was ahead, or a long flight to an earlier time zone) isn't an old one, and would
// hide that the real one is too old (RF-280).
const newestDaysFor = (answers: OnboardingAnswers, until: string, { periodic, healthWeights, setupDay }: AnswerDays): Map<PeriodicAnswerType, string> => {
  const typed = periodic.map(({ answerType, answeredOn }) => ({ type: scoringTypes[answerType].type, day: answeredOn }))
  // A setup of a later day counts as given on `until`, as in the score (`setupAnswerInputs`).
  const setup = setupDay === null ? [] : setupValues(answers).map(({ type }) => ({ type, day: setupDay > until ? until : setupDay }))
  const measured = healthWeights.map(({ day }) => ({ type: scoringTypes.weight.type, day }))
  return [...typed, ...measured, ...setup].filter(({ day }) => day <= until).reduce((days, { type, day }) => {
    const known = days.get(type)
    return known === undefined || day > known ? days.set(type, day) : days
  }, new Map<PeriodicAnswerType, string>())
}

/** The day of the newest answer of this type when it is too old to count on `day`, or null. */
export const expiredDayFor = (answers: OnboardingAnswers, answerType: PeriodicAnswer['answerType'], day: string, sources: AnswerDays): string | null => {
  const { type } = scoringTypes[answerType]
  const newest = newestDaysFor(answers, day, sources).get(type)
  return newest !== undefined && !isPeriodicAnswerCurrent(type, daysBetween(newest, day)) ? newest : null
}

export type ExpiredAnswers = Partial<Record<PillarId, string>>

/**
 * The areas with an answer that counted on `from` and is too old on `to`, the tobacco answer included. Each has the day of
 * that answer (the newest, when there are two): the age "Why your score moved" gives as the reason.
 */
export const expiredBetween = (
  answers: OnboardingAnswers,
  { from, to, tobaccoRow, ...sources }: AnswerDays & Pick<TobaccoAgeSources, 'tobaccoRow'> & { from: string; to: string },
): ExpiredAnswers => {
  const tobacco = { answers, tobaccoRow, setupDay: sources.setupDay }
  const tobaccoDay = expiredTobaccoDayFor(tobacco, from) === null ? expiredTobaccoDayFor(tobacco, to) : null
  const newestDays = newestDaysFor(answers, to, sources)
  return Object.values(scoringTypes).reduce<ExpiredAnswers>((expired, { type, pillar }) => {
    const newest = newestDays.get(type)
    if (newest === undefined) return expired
    const isExpired = isPeriodicAnswerCurrent(type, daysBetween(newest, from)) && !isPeriodicAnswerCurrent(type, daysBetween(newest, to))
    const known = expired[pillar]
    return isExpired && (known === undefined || newest > known) ? { ...expired, [pillar]: newest } : expired
  }, tobaccoDay === null ? {} : { smokeFree: tobaccoDay })
}
