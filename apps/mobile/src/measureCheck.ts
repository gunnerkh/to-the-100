import { measureLimits, type MeasureKind } from './consts'

// The one check for a height, weight or waist, whatever screen it is typed on (Dr. Fatima's step 1 rulings, 3.1). It says
// nothing about health: the limits are never shown, and the question is the same at both ends.

/** `ask`: "Is this right?" first. `refused`: never saved. */
export type MeasureCheck = { value: number; outcome: 'save' | 'ask' | 'refused' }

export type LastWeight = { value: number; ageDays: number }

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
