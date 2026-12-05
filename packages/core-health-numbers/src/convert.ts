import { conversionsByType, decimalsByUnit, unitsByType } from './consts/healthNumberRules'
import type { HealthNumberType, HealthNumberUnit } from './types'

/** The unit the ranges and history use for a type (the first unit in `unitsByType`). */
export const canonicalUnit = (type: HealthNumberType): HealthNumberUnit => unitsByType[type][0]

export const isUnitAllowed = (type: HealthNumberType, unit: HealthNumberUnit): boolean =>
  unitsByType[type].includes(unit)

const conversionFor = (type: HealthNumberType, unit: HealthNumberUnit) => {
  const conversion = conversionsByType[type][unit]
  if (!conversion) throw new RangeError(`${unit} is not a unit for ${type}`)
  return conversion
}

/** Converts in code, never by a model (architecture 7.3). Not rounded; throws for a unit the type does not allow. */
export const convertHealthValue = (
  type: HealthNumberType,
  value: number,
  from: HealthNumberUnit,
  to: HealthNumberUnit,
): number => {
  if (from === to) return value
  const source = conversionFor(type, from)
  const target = conversionFor(type, to)
  const canonical = (value - source.offset) * source.scale
  return canonical / target.scale + target.offset
}

/** Rounds half away from zero to the decimals kept for the unit (toPrecision removes float noise like 4.35 * 10). */
export const roundToUnit = (value: number, unit: HealthNumberUnit): number => {
  const factor = 10 ** decimalsByUnit[unit]
  const scaled = Number((Math.abs(value) * factor).toPrecision(12))
  return (Math.sign(value) * Math.round(scaled)) / factor
}
