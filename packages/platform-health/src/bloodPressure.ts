import { bloodPressureRanges, copiedReadingMaxGapMs, mmHgPerUnit } from './consts'
import { toLocalDateKey } from './localDays'
import type { BloodPressureReading, LocalDayRange, RecordedBloodPressure } from './types'

const isWithin = (value: number, { min, max }: { min: number; max: number }) => value >= min && value <= max

/** mmHg from the unit the health app gave. A unit we don't know rejects the read: a guess could be 7 times off. */
export const toMmHg = (value: number, unit: string): number => {
  const factor = mmHgPerUnit[unit]
  if (factor === undefined) {
    throw new Error(`Unknown blood pressure unit: ${unit}`)
  }
  return value * factor
}

const isAccepted = ({ systolic, diastolic }: RecordedBloodPressure) =>
  isWithin(systolic, bloodPressureRanges.systolic) && isWithin(diastolic, bloodPressureRanges.diastolic) && diastolic < systolic

const isCopyOf = (a: RecordedBloodPressure, b: RecordedBloodPressure) =>
  a.systolic === b.systolic &&
  a.diastolic === b.diastolic &&
  Math.abs(a.measuredAt.getTime() - b.measuredAt.getTime()) < copiedReadingMaxGapMs

/**
 * Without the readings measured before `since`. Before `toBloodPressureReadings`, never after it: a deleted reading would
 * count as the first of two copies and take the one after the deletion with it.
 */
export const measuredFrom = (recordings: readonly RecordedBloodPressure[], since: Date | null | undefined): readonly RecordedBloodPressure[] =>
  since ? recordings.filter(({ measuredAt }) => measuredAt.getTime() >= since.getTime()) : recordings

/**
 * Every reading in the range, oldest first, in whole mmHg. Several a day are normal, so none is picked here. The same
 * reading written by two apps counts once. A reading the app would not accept when typed is left out, not corrected.
 */
export const toBloodPressureReadings = (recordings: readonly RecordedBloodPressure[], range: LocalDayRange): BloodPressureReading[] => {
  const readings: BloodPressureReading[] = []
  const oldestFirst = recordings
    .map((recording) => ({ ...recording, systolic: Math.round(recording.systolic), diastolic: Math.round(recording.diastolic) }))
    .filter(isAccepted)
    .sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime())
  for (const { measuredAt, systolic, diastolic, sourceId } of oldestFirst) {
    const reading = { date: toLocalDateKey(measuredAt), measuredAt, systolic, diastolic, sourceId }
    if (!range.dateKeys.includes(reading.date) || readings.some((earlier) => isCopyOf(earlier, reading))) continue
    readings.push(reading)
  }
  return readings
}
