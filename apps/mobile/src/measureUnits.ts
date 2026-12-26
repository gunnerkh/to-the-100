import type { TranslationKey } from '@tothe100/core-i18n'
import type { TFunction } from 'i18next'
import type { MeasureKind } from './consts'
import { cleanNumberText, decimalSeparatorFor, numberText } from './healthNumberEntry'
import { inchesToCm, poundsToKg, usesImperial } from './weeklyReview'

// Heights and waists are stored in cm and weights in kg, whatever unit is shown: a unit changes only what is read and
// typed (language-and-units.md 3).

export type WeightUnit = 'kg' | 'lb'
// Height and waist together. A waist is never in feet: with `ftIn` it is in inches.
export type LengthUnit = 'cm' | 'ftIn'
export type Units = { weight: WeightUnit; length: LengthUnit }

/** The unit of one number on the screen. */
export type MeasureUnit = WeightUnit | LengthUnit | 'in'

/** A number as typed. `inches` belongs to the feet in `main`, and is left alone in every other unit. */
export type TypedMeasure = { main: string; inches: string }

export const emptyTypedMeasure: TypedMeasure = { main: '', inches: '' }

/** Before a choice, the units follow the phone's region. */
export const unitsForRegion = (region: string | null): Units => (usesImperial(region) ? { weight: 'lb', length: 'ftIn' } : { weight: 'kg', length: 'cm' })

export const measureUnitFor = (kind: MeasureKind, units: Units): MeasureUnit => {
  if (kind === 'weight') return units.weight
  return kind === 'waist' && units.length === 'ftIn' ? 'in' : units.length
}

export const unitLabelKeys = {
  kg: 'weeklyReview.weight.unitKg',
  lb: 'weeklyReview.weight.unitLb',
  cm: 'weeklyReview.waist.unitCm',
  in: 'weeklyReview.waist.unitIn',
  ftIn: 'settings.units.ftIn',
} as const satisfies Record<MeasureUnit, TranslationKey>

/** In words, for the screen reader. */
export const unitA11yKeys = {
  kg: 'settings.units.kgA11y',
  lb: 'settings.units.lbA11y',
  cm: 'settings.units.cmA11y',
  in: 'settings.units.inA11y',
  ftIn: 'settings.units.ftInA11y',
} as const satisfies Record<MeasureUnit, TranslationKey>

/**
 * No decimals in these. For pounds: weights are stored with one decimal of a kg, on the phone and on the server, and that
 * is coarser than a tenth of a pound. A whole pound always comes back as it was typed.
 */
export const isWholeUnit = (unit: MeasureUnit): boolean => unit === 'ftIn' || unit === 'lb'

export const cleanMainText = (text: string, unit: MeasureUnit, language: string): string => {
  if (unit === 'ftIn') return text.replace(/\D/g, '').slice(0, 2)
  // "159.5" pasted is 159, not 1595.
  if (unit === 'lb') return (text.split(/[.,]/)[0] ?? '').replace(/\D/g, '')
  return cleanNumberText(text, null, decimalSeparatorFor(language))
}

export const cleanInchesText = (text: string): string => text.replace(/\D/g, '').slice(0, 2)

/** False for an empty field, and for a lone separator. */
export const hasNumber = ({ main, inches }: TypedMeasure, unit: MeasureUnit): boolean => /\d/.test(unit === 'ftIn' ? main + inches : main)

const inchesPerFoot = 12

const feetToInches = ({ main, inches }: TypedMeasure): number => {
  const feet = Number(main.replace(',', '.'))
  const rest = Number(inches)
  return Number.isInteger(feet) && rest < inchesPerFoot ? feet * inchesPerFoot + rest : NaN
}

/** In kg or cm, not rounded. NaN when it isn't a number in this unit ("5 ft 14 in"): `checkMeasure` refuses that. */
export const metricOf = (typed: TypedMeasure, unit: MeasureUnit): number => {
  if (unit === 'ftIn') return inchesToCm(feetToInches(typed))
  const value = Number(typed.main.replace(',', '.'))
  if (unit === 'lb') return poundsToKg(value)
  return unit === 'in' ? inchesToCm(value) : value
}

const roundedTo = (decimals: number, value: number): number => Number(value.toFixed(decimals))

/** A saved number (kg or cm) as it would be typed. In the unit it was typed in, it is what the person typed. */
export const typedFrom = (metric: number, unit: MeasureUnit, language: string): TypedMeasure => {
  switch (unit) {
    case 'kg':
    case 'cm':
      return { main: numberText(roundedTo(1, metric), language), inches: '' }
    case 'lb':
      return { main: String(Math.round(metric / poundsToKg(1))), inches: '' }
    case 'in':
      return { main: numberText(roundedTo(1, metric / inchesToCm(1)), language), inches: '' }
    case 'ftIn': {
      const total = Math.round(metric / inchesToCm(1))
      return { main: String(Math.floor(total / inchesPerFoot)), inches: String(total % inchesPerFoot) }
    }
  }
}

/** "72 kg", "5 ft 5 in": a number with its unit, as typed. */
export const measureText = (t: TFunction, typed: TypedMeasure, unit: MeasureUnit, language: string): string => {
  if (unit === 'ftIn') return t('settings.units.feetInches', { feet: Number(typed.main), inches: Number(typed.inches) })
  const value = numberText(Number(typed.main.replace(',', '.')), language)
  if (unit === 'kg') return t('onboarding.profile.weightValue', { value })
  if (unit === 'cm') return t('onboarding.profile.heightValue', { value })
  return `${value}\u00A0${t(unitLabelKeys[unit])}`
}
