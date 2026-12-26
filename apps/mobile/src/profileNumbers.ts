import type { TFunction } from 'i18next'
import { checkBirthYear, checkMeasure, type LastWeight, type NumberQuestion } from './measureCheck'
import { enteredInUnit, metricOfEntered, shownInUnit } from './enteredMeasure'
import { hasNumber, measureText, unitLabelKeys, type MeasureUnit, type TypedMeasure } from './measureUnits'

// The numbers of a profile, in setup and in Me: one check, one set of limits and one set of lines (profile 5).

export type ProfileNumber = 'birthYear' | 'height' | 'weight'

/** `refused` has the line for under the field. `ask` has the question that comes before the save. */
export type ProfileNumberCheck =
  | { outcome: 'empty' }
  | { outcome: 'save'; value: number }
  | { outcome: 'ask'; value: number; question: NumberQuestion }
  | { outcome: 'refused'; line: string }

export type ProfileNumberInput = {
  typed: TypedMeasure
  // The unit `typed` is in, and the one on the screen. Null for a birth year.
  typedUnit: MeasureUnit | null
  unit: MeasureUnit | null
  isHidden: boolean
  lastWeight?: LastWeight | null
  now: Date
  t: TFunction
  language: string
}

const checkYear = ({ typed, now, t }: ProfileNumberInput): ProfileNumberCheck => {
  if (typed.main === '') return { outcome: 'empty' }
  const value = Number(typed.main)
  switch (checkBirthYear(value, now)) {
    case 'save':
      return { outcome: 'save', value }
    case 'ask':
      return { outcome: 'ask', value, question: { kind: 'value', shownValue: typed.main } }
    case 'age':
      return { outcome: 'ask', value, question: { kind: 'age' } }
    case 'adultsOnly':
      return { outcome: 'refused', line: t('ageCheck.adultsOnly') }
    case 'year':
      return { outcome: 'refused', line: t('valueCheck.yearRefused') }
  }
}

export const checkProfileNumber = (field: ProfileNumber, input: ProfileNumberInput): ProfileNumberCheck => {
  const { typedUnit, unit, isHidden, lastWeight, t, language } = input
  if (field === 'birthYear' || unit === null || typedUnit === null) return checkYear(input)
  const entry = enteredInUnit(field, { typed: input.typed, unit: typedUnit }, unit)
  const typed = shownInUnit(entry, unit, language)
  if (typed.main === '' && !hasNumber(typed, unit)) return { outcome: 'empty' }
  const { value, outcome } = checkMeasure(field, metricOfEntered(entry), lastWeight)
  if (outcome === 'save') return { outcome, value }
  if (outcome === 'ask') return { outcome, value, question: { kind: 'value', shownValue: isHidden ? null : measureText(t, typed, unit, language) } }
  return { outcome, line: t(field === 'height' ? 'valueCheck.heightRefused' : 'valueCheck.weightRefused', { unit: t(unitLabelKeys[unit]) }) }
}

/** A year has four digits and no separator. */
export const cleanYearText = (text: string): string => text.replace(/\D/g, '').slice(0, 4)
