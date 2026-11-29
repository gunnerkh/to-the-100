import { defaultLimits, type ExtractionLimits } from './config.ts'
import { checkKeys, isPlainObject, parseJsonOutput, reject, type Rejection } from './items.ts'
import { isOneOf, labMarkers, labUnits, labUnitsByMarker, type LabMarker, type LabUnit } from './taxonomy.ts'

/**
 * Strict output schema for lab report text (architecture 7.3). The model copies values and the
 * unit exactly as printed; it never converts. The phone converts units in code and asks the
 * user to confirm each value. No interpretation field ("high", "normal", advice) exists.
 */

export type LabReading = {
  marker: LabMarker
  value: number
  unit: LabUnit
  confidence: number
}

export type LabOutput = {
  readings: LabReading[]
  /** YYYY-MM-DD as printed, or null. */
  testDate: string | null
}

export type LabValidation = { ok: true; value: LabOutput } | Rejection

export const maxLabReadings = 12
const maxLabValue = 1000
const topLevelFields = ['readings', 'testDate'] as const
const readingFields = ['marker', 'value', 'unit', 'confidence'] as const
const datePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

const parseReading = (value: unknown, index: number): { ok: true; value: LabReading } | Rejection => {
  const path = `readings[${index}]`
  if (!isPlainObject(value)) return reject('notAnObject', path)
  const keyProblem = checkKeys(value, readingFields, `${path}.`)
  if (keyProblem) return keyProblem
  if (!isOneOf(labMarkers, value.marker)) return reject('invalidEnumValue', `${path}.marker`)
  if (!isOneOf(labUnits, value.unit)) return reject('invalidEnumValue', `${path}.unit`)
  if (!labUnitsByMarker[value.marker].includes(value.unit)) return reject('inconsistent', `${path}.unit for ${value.marker}`)
  const reading = value.value
  if (typeof reading !== 'number' || !Number.isFinite(reading) || reading <= 0 || reading >= maxLabValue) {
    return reject('invalidNumber', `${path}.value`)
  }
  const confidence = value.confidence
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return reject('invalidNumber', `${path}.confidence`)
  }
  return { ok: true, value: { marker: value.marker, value: reading, unit: value.unit, confidence } }
}

export const validateLabValue = (value: unknown): LabValidation => {
  if (!isPlainObject(value)) return reject('notAnObject', 'root')
  const keyProblem = checkKeys(value, topLevelFields, '')
  if (keyProblem) return keyProblem
  if (!Array.isArray(value.readings)) return reject('notAnObject', 'readings is not an array')
  if (value.readings.length > maxLabReadings) return reject('tooManyItems', 'readings')
  if (value.testDate !== null && (typeof value.testDate !== 'string' || !datePattern.test(value.testDate))) {
    return reject('invalidText', 'testDate')
  }
  const readings: LabReading[] = []
  const seen = new Set<LabMarker>()
  for (const [index, entry] of value.readings.entries()) {
    const parsed = parseReading(entry, index)
    if (!parsed.ok) return parsed
    if (seen.has(parsed.value.marker)) return reject('duplicateValue', `readings[${index}].marker`)
    seen.add(parsed.value.marker)
    readings.push(parsed.value)
  }
  return { ok: true, value: { readings, testDate: value.testDate } }
}

export const validateLab = (raw: string, limits: ExtractionLimits = defaultLimits): LabValidation => {
  const parsed = parseJsonOutput(raw, limits)
  return parsed.ok ? validateLabValue(parsed.value) : parsed
}

export const labJsonSchema = () => ({
  type: 'object',
  additionalProperties: false,
  required: [...topLevelFields],
  properties: {
    readings: {
      type: 'array',
      maxItems: maxLabReadings,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [...readingFields],
        properties: {
          marker: { type: 'string', enum: [...labMarkers] },
          value: { type: 'number', exclusiveMinimum: 0, exclusiveMaximum: maxLabValue },
          unit: { type: 'string', enum: [...labUnits] },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
      },
    },
    testDate: { type: ['string', 'null'], pattern: datePattern.source },
  },
})
