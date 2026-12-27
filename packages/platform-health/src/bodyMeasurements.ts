import { heightCmRange, weightKgRange } from './consts'
import { toLocalDateKey } from './localDays'
import type { DailyWeight, LocalDayRange, RecordedWeight } from './types'

const isWithin = (value: number, { min, max }: { min: number; max: number }) => value >= min && value <= max

// The last weight of each day that has one, oldest first. One per day also covers a weight that two apps both wrote.
export const toDailyWeights = (recordings: readonly RecordedWeight[], range: LocalDayRange): DailyWeight[] => {
  const byDate = new Map<string, DailyWeight>()
  const oldestFirst = recordings
    .filter(({ kilograms }) => isWithin(kilograms, weightKgRange))
    .sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime())
  for (const { measuredAt, kilograms, sourceId } of oldestFirst) {
    const date = toLocalDateKey(measuredAt)
    if (!range.dateKeys.includes(date)) continue
    // Pounds that a scale app turned into kilograms leave long fractions.
    byDate.set(date, { date, measuredAt, kilograms: Math.round(kilograms * 100) / 100, sourceId })
  }
  return [...byDate.values()]
}

// A height outside what the profile accepts is left out, not corrected.
export const toHeightCm = (centimetres: number | undefined): number | null =>
  centimetres !== undefined && isWithin(centimetres, heightCmRange) ? Math.round(centimetres * 10) / 10 : null
