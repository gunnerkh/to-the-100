import { checkInDayFor } from '@tothe100/core-scoring'
import type { HealthWeight, PeriodicAnswer } from '@tothe100/platform-storage'
import { birthYearLimits, measureLimits, type MeasureKind } from './consts'
import { daysBetween } from './homeState'

// The one check for a height, weight or waist, whatever screen it is typed on (Dr. Fatima's step 1 rulings, 3.1). It says
// nothing about health: the limits are never shown, and the question is the same at both ends.

/** `ask`: "Is this right?" first. `refused`: never saved. */
export type MeasureCheck = { value: number; outcome: 'save' | 'ask' | 'refused' }

export type LastWeight = { value: number; ageDays: number }

export type WeightSources = {
  periodic: readonly Pick<PeriodicAnswer, 'answerType' | 'answeredOn' | 'value'>[]
  setupWeightKg: number | null
  // When setup was finished: the day of the weight from setup.
  completedAt: string | null
  // Those still saved: never a deleted one.
  healthWeights: readonly HealthWeight[]
  // A valid health agreement, with health information on. Without it the health app's weights aren't used.
  isHealthOn: boolean
}

type DatedWeight = { value: number; day: string }

const newestOf = (weights: readonly DatedWeight[]): DatedWeight | null =>
  weights.reduce<DatedWeight | null>((newest, weight) => (newest === null || weight.day > newest.day ? weight : newest), null)

/**
 * The newest weight on this phone, for `checkMeasure`. A weight typed after setup comes before the one from setup, and on one
 * day a typed one before the health app's. That one is only compared with (Dr. Fatima, 28 Dec 2026): nothing about the check
 * is saved, and no screen says which weight it was.
 */
export const lastWeightFor = (day: string, { periodic, setupWeightKg, completedAt, healthWeights, isHealthOn }: WeightSources): LastWeight | null => {
  // One dated after `day` (the clock or the time zone changed) can't be compared with, and would hide the others.
  const typed = newestOf(periodic.filter(({ answerType, answeredOn }) => answerType === 'weight' && answeredOn <= day).map(({ answeredOn, value }) => ({ day: answeredOn, value })))
  const setupDay = completedAt === null ? null : checkInDayFor(new Date(completedAt))
  const setup = setupWeightKg === null || setupDay === null || setupDay > day ? null : { day: setupDay, value: setupWeightKg }
  const fromHealthApp = isHealthOn ? healthWeights.filter(({ day: measuredOn }) => measuredOn <= day).map(({ day: measuredOn, kg }) => ({ day: measuredOn, value: kg })) : []
  const own = typed ?? setup
  const last = newestOf(own === null ? fromHealthApp : [own, ...fromHealthApp])
  return last && { value: last.value, ageDays: daysBetween(last.day, day) }
}

const isWithin = (value: number, { min, max }: { min: number; max: number }): boolean => value >= min && value <= max

// Catches kg and lb mixed up. A weight older than 90 days says nothing about this one.
const isFarFromLast = (kg: number, last: LastWeight): boolean =>
  last.ageDays >= 0 && last.ageDays <= measureLimits.lastWeightDays && Math.abs(kg - last.value) > last.value * measureLimits.lastWeightShare

/** `typed` in kg or cm. The value is rounded to one decimal first, and then checked: that is the number to save. */
export const checkMeasure = (kind: MeasureKind, typed: number, lastWeight: LastWeight | null = null): MeasureCheck => {
  const value = Math.round(typed * 10) / 10
  const { accepted, unasked } = measureLimits[kind]
  if (!isWithin(value, accepted)) return { value, outcome: 'refused' }
  if (!isWithin(value, unasked)) return { value, outcome: 'ask' }
  if (kind === 'weight' && lastWeight && isFarFromLast(value, lastWeight)) return { value, outcome: 'ask' }
  return { value, outcome: 'save' }
}

/** `adultsOnly` and `year`: never saved, each with its own line. `age`: "Are you 18 or older?" first. */
export type BirthYearCheck = 'save' | 'ask' | 'age' | 'adultsOnly' | 'year'

/** By the age the person reaches this year: the day of birth is never asked. */
export const checkBirthYear = (year: number, now: Date): BirthYearCheck => {
  if (!Number.isInteger(year)) return 'year'
  const age = now.getFullYear() - year
  if (age > birthYearLimits.oldest) return 'year'
  if (age > birthYearLimits.oldestUnasked) return 'ask'
  if (age > birthYearLimits.adult) return 'save'
  return age === birthYearLimits.adult ? 'age' : 'adultsOnly'
}

/** What a window asks before a number is saved. `shownValue`: null while weight numbers are hidden. */
export type NumberQuestion = { kind: 'age' } | { kind: 'value'; shownValue: string | null }
