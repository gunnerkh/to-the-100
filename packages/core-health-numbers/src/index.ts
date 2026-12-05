export {
  conversionsByType,
  decimalsByUnit,
  defaultUnitsByMarket,
  entryChecks,
  entryMeasureByType,
  healthNumberTypes,
  healthNumberUnits,
  unitsByType,
  urgentWhenToday,
  type DefaultUnits,
  type EntryBands,
  type EntryMeasure,
  type UnitConversion,
} from './consts/healthNumberRules'
export { convertHealthValue, isUnitAllowed, roundToUnit } from './convert'
export { parseReadingNumber, safetyLines, validateHealthReading } from './validateHealthReading'
export type {
  HealthNumberSource,
  HealthNumberType,
  HealthNumberUnit,
  HealthReading,
  HealthReadingField,
  HealthReadingInput,
  HealthReadingProblem,
  HealthReadingProblemCode,
  HealthReadingResult,
  SafetyLine,
  TargetRangeAnswer,
} from './types'
