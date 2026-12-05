import type { healthNumberTypes, healthNumberUnits } from './consts/healthNumberRules'

export type HealthNumberType = (typeof healthNumberTypes)[number]

export type HealthNumberUnit = (typeof healthNumberUnits)[number]

/**
 * How a reading reached the app, as stored (founder decision 67). Keyboard dictation is 'manual' (ruling 1: no AI voice
 * read for numbers). A lab photo is used only for extraction, then discarded: nothing of it is stored.
 */
export type HealthNumberSource = 'manual' | 'lab_photo'

/** The person's own answer about their doctor's target (scoring spec 6.5); asked with every new reading. */
export type TargetRangeAnswer = 'yes' | 'no' | 'not_sure'

/** What the entry screen or a lab card hands over. Text comes straight from the number pad ("5,4" is fine). */
export type HealthReadingInput = {
  type: HealthNumberType
  /** Systolic for blood pressure. */
  value: number | string
  /** Diastolic for blood pressure; empty for every other type. */
  valueSecondary?: number | string | null
  unit: HealthNumberUnit
  /** YYYY-MM-DD, the date on the cuff or the lab report. */
  measuredOn: string
  /** YYYY-MM-DD, the phone's local calendar date. */
  today: string
}

/** A reading as entered and stored: the value in the person's own unit, rounded to that unit's decimals. */
export type HealthReading = {
  type: HealthNumberType
  value: number
  valueSecondary: number | null
  unit: HealthNumberUnit
  measuredOn: string
}

export type HealthReadingField = 'value' | 'valueSecondary' | 'unit' | 'measuredOn'

export type HealthReadingProblemCode =
  | 'unitNotAllowed'
  | 'missing'
  | 'notExpected'
  | 'notANumber'
  | 'blocked'
  | 'notBelowSystolic'
  | 'invalidDate'
  | 'inFuture'

export type HealthReadingProblem = {
  field: HealthReadingField
  code: HealthReadingProblemCode
  /** On `blocked`: the other unit of the same type in which the number is not blocked ("Change to {unit}"). */
  suggestedUnit?: HealthNumberUnit
}

/** The lines inside the confirm sheet (ruling 4), in display order. */
export type SafetyLine = 'urgent' | 'remeasure' | 'doctor'

export type HealthReadingResult =
  | {
      ok: true
      /** Store this, unchanged after the confirm. */
      reading: HealthReading
      /** Null: save straight away. Otherwise show the confirm sheet with these lines; "Yes, save it" saves `reading`. */
      confirm: { lines: readonly SafetyLine[] } | null
    }
  | { ok: false; problems: readonly HealthReadingProblem[] }
