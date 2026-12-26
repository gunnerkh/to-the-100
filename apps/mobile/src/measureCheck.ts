import { checkInDayFor } from '@tothe100/core-scoring'
import type { PeriodicAnswer } from '@tothe100/platform-storage'
import { measureLimits, type MeasureKind } from './consts'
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
}

/** The newest weight on this phone, for `checkMeasure`. A weight typed after setup comes before the one from setup. */
export const lastWeightFor = (day: string, { periodic, setupWeightKg, completedAt }: WeightSources): LastWeight | null => {
  const typed = periodic
    .filter((entry) => entry.answerType === 'weight')
    .sort((a, b) => b.answeredOn.localeCompare(a.answeredOn))[0]
  if (typed) return { value: typed.value, ageDays: daysBetween(typed.answeredOn, day) }
  if (setupWeightKg === null || completedAt === null) return null
  return { value: setupWeightKg, ageDays: daysBetween(checkInDayFor(new Date(completedAt)), day) }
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
