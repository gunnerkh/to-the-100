import type { MeasureKind } from './consts'
import { checkMeasure } from './measureCheck'
import { metricOf, typedFrom, type MeasureUnit, type TypedMeasure } from './measureUnits'

/** What the person typed, with the unit it is a number of. Not always the unit on the screen: see `enteredInUnit`. */
export type EnteredMeasure = { typed: TypedMeasure; unit: MeasureUnit }

export const metricOfEntered = ({ typed, unit }: EnteredMeasure): number => metricOf(typed, unit)

/**
 * The same entry after a change to `unit` (language-and-units.md 3, rule 5). A weight or waist keeps its digits, now in the
 * new unit. A height that was possible stays the height it was, 164 cm, and is only shown in the new unit.
 */
export const enteredInUnit = <Entry extends EnteredMeasure>(kind: MeasureKind, entry: Entry, unit: MeasureUnit): Entry => {
  const keepsHeight = kind === 'height' && checkMeasure(kind, metricOfEntered(entry)).outcome !== 'refused'
  return keepsHeight ? entry : { ...entry, unit }
}

export const shownInUnit = (entry: EnteredMeasure, unit: MeasureUnit, language: string): TypedMeasure =>
  entry.unit === unit ? entry.typed : typedFrom(metricOfEntered(entry), unit, language)
