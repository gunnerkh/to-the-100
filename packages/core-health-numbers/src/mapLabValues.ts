import { isUnitAllowed } from './convert'
import type {
  HealthNumberType,
  HealthNumberUnit,
  HealthReading,
  HealthReadingProblem,
  HealthReadingResult,
} from './types'
import { validateHealthReading } from './validateHealthReading'

// RF-66 (G-08): the lab extraction vocabulary (`core-ai-extraction` taxonomy: `labMarkers`, `labUnits`) and the stored
// vocabulary (`healthNumberTypes`, `healthNumberUnits`) are spelled differently. This is the one place that maps
// between them. It takes plain strings, so this package does not depend on the AI package; the test that iterates
// the whole extraction taxonomy lives in `core-ai-extraction` (lab.mapping.test.ts).
//
// No value is converted: a lab value is stored as printed, in its own unit (architecture 7.3 step 3 and 5.3.7). The
// unit table below only renames a spelling. A new extraction unit that would need a clinical factor gets no entry here
// (so it comes back as `unknownUnit`) until the factor is in the health numbers ruling.

/** Which stored type an extraction marker becomes, and which value of it. Blood pressure is two markers, one reading. */
export type LabTypeTarget = {
  readonly type: HealthNumberType
  readonly part: 'value' | 'systolic' | 'diastolic'
}

/** Extraction marker (`labMarkers`) to stored type. A marker missing here is `unknownType`. */
export const labTypeMapping: Readonly<Record<string, LabTypeTarget>> = {
  bpSystolic: { type: 'blood_pressure', part: 'systolic' },
  bpDiastolic: { type: 'blood_pressure', part: 'diastolic' },
  hba1c: { type: 'hba1c', part: 'value' },
  fastingGlucose: { type: 'fasting_glucose', part: 'value' },
  ldl: { type: 'ldl_cholesterol', part: 'value' },
  nonHdl: { type: 'non_hdl_cholesterol', part: 'value' },
}

/** Extraction unit (`labUnits`) to stored unit: the same unit, spelled for storage. A unit missing here is `unknownUnit`. */
export const labUnitMapping: Readonly<Record<string, HealthNumberUnit>> = {
  mmHg: 'mmHg',
  percent: 'percent',
  mmolPerMol: 'mmol/mol',
  mgPerDl: 'mg/dL',
  mmolPerL: 'mmol/L',
}

/** One value as `validateLab` returns it (marker, unit, value), as plain strings. */
export type LabValue = {
  readonly type: string
  readonly unit: string
  readonly value: number
}

/** The test date the person confirmed on the lab card, and the phone's local date (both YYYY-MM-DD). */
export type LabDates = {
  readonly measuredOn: string
  readonly today: string
}

export type LabCantMapReason =
  /** The marker has no stored type. */
  | 'unknownType'
  /** The unit has no stored unit. */
  | 'unknownUnit'
  /** Both are known, but the stored type does not take that unit. */
  | 'unitNotForType'
  /** Only one half of blood pressure was read. */
  | 'missingPair'
  /** The same marker was read twice; the first one is used. */
  | 'duplicate'
  /** `validateHealthReading` refused it (impossible value, diastolic not below systolic, bad or future date). */
  | 'notValid'

export type LabMapping =
  | {
      readonly ok: true
      /** The extraction markers that made this reading (two for blood pressure). */
      readonly sources: readonly string[]
      /** Store this after the person confirms it; it already passed `validateHealthReading`. */
      readonly reading: HealthReading
      /** As from `validateHealthReading`: null, or the confirm sheet lines. */
      readonly confirm: Extract<HealthReadingResult, { ok: true }>['confirm']
    }
  | {
      readonly ok: false
      readonly sources: readonly string[]
      readonly reason: LabCantMapReason
      /** Only for `notValid`: the problems by field, as from `validateHealthReading`. */
      readonly problems: readonly HealthReadingProblem[]
      /**
       * Only for `duplicate`: the value that was not used, in its stored unit and as read (not rounded), so the lab
       * card can show both when the two differ.
       */
      readonly dropped?: Dropped
    }

type Resolved = { source: string; target: LabTypeTarget; unit: HealthNumberUnit; value: number }

type Group = { type: HealthNumberType; parts: Map<LabTypeTarget['part'], Resolved> }

const lookup = <T>(table: Readonly<Record<string, T>>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined

type Dropped = { readonly value: number; readonly unit: HealthNumberUnit }

const cantMap = (
  sources: readonly string[],
  reason: LabCantMapReason,
  problems: readonly HealthReadingProblem[] = [],
  dropped?: Dropped,
): LabMapping => ({ ok: false, sources, reason, problems, ...(dropped ? { dropped } : {}) })

const resolve = (labValue: LabValue): Resolved | LabMapping => {
  const target = lookup(labTypeMapping, labValue.type)
  if (!target) return cantMap([labValue.type], 'unknownType')
  const unit = lookup(labUnitMapping, labValue.unit)
  if (!unit) return cantMap([labValue.type], 'unknownUnit')
  if (!isUnitAllowed(target.type, unit)) return cantMap([labValue.type], 'unitNotForType')
  return { source: labValue.type, target, unit, value: labValue.value }
}

const isResolved = (entry: Resolved | LabMapping): entry is Resolved => 'target' in entry

const finish = (group: Group, dates: LabDates): LabMapping => {
  const parts = [...group.parts.values()]
  const sources = parts.map((part) => part.source)
  const main = group.parts.get('value') ?? group.parts.get('systolic')
  const diastolic = group.parts.get('diastolic')
  const isBloodPressure = group.type === 'blood_pressure'
  if (!main || (isBloodPressure && !diastolic)) return cantMap(sources, 'missingPair')
  // Blood pressure's two halves can only both be mmHg (unitsByType), so the systolic's unit is the reading's unit.
  const result = validateHealthReading({
    type: group.type,
    value: main.value,
    valueSecondary: isBloodPressure ? diastolic?.value : null,
    unit: main.unit,
    measuredOn: dates.measuredOn,
    today: dates.today,
  })
  if (!result.ok) return cantMap(sources, 'notValid', result.problems)
  return { ok: true, sources, reading: result.reading, confirm: result.confirm }
}

/**
 * Maps the values read from one lab report to storage readings (RF-66). One result per stored reading, in the order
 * the values came: blood pressure's two markers become one reading at the place of the first, and anything that
 * cannot be stored comes back as `ok: false` with a reason, never silently dropped. Pure; called by the lab card.
 */
export const mapLabValues = (values: readonly LabValue[], dates: LabDates): LabMapping[] => {
  const slots: (LabMapping | Group)[] = []
  const groups = new Map<HealthNumberType, Group>()
  for (const labValue of values) {
    const entry = resolve(labValue)
    if (!isResolved(entry)) {
      slots.push(entry)
      continue
    }
    const existing = groups.get(entry.target.type)
    if (existing?.parts.has(entry.target.part)) {
      slots.push(cantMap([entry.source], 'duplicate', [], { value: entry.value, unit: entry.unit }))
      continue
    }
    if (existing) {
      existing.parts.set(entry.target.part, entry)
      continue
    }
    const group: Group = { type: entry.target.type, parts: new Map([[entry.target.part, entry]]) }
    groups.set(entry.target.type, group)
    slots.push(group)
  }
  return slots.map((slot) => ('parts' in slot ? finish(slot, dates) : slot))
}
