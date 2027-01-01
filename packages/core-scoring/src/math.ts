import type { InputRange, LerpRange, LowerBand, PiecewiseTable, UpperBandTable } from './consts/scoringConfig'

/** 0 at or below `from`, 1 at or above `to`, linear in between. */
export const lerp = (value: number, from: number, to: number): number => {
  if (value <= from) return 0
  if (value >= to) return 1
  return (value - from) / (to - from)
}

export const lerpIn = (value: number, range: LerpRange): number => lerp(value, range.from, range.to)

export const roundTo2 = (value: number): number => Math.round(value * 100) / 100

/** A 2-decimal number as whole hundredths, the precision the score is added up in, so sums are exact integers. */
export const toHundredths = (value: number): number => Math.round(value * 100)

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export const clampTo = (value: number, range: InputRange): number => clamp(value, range.min, range.max)

/** Position of a clamped answer on its scale: 0 at the lowest answer, 1 at the highest. */
export const scaleFraction = (value: number, range: InputRange): number => lerp(value, range.min, range.max)

export const upperBandPoints = (value: number, table: UpperBandTable): number => {
  const band = table.bands.find((entry) => (entry.inclusive ? value <= entry.upTo : value < entry.upTo))
  return band ? band.points : table.pointsAbove
}

export const lowerBandPoints = (value: number, bands: LowerBand[]): number =>
  bands.find((entry) => value >= entry.atLeast)?.points ?? 0

const interpolate = (value: number, from: { at: number; points: number }, to: { at: number; points: number }): number =>
  from.points + ((value - from.at) / (to.at - from.at)) * (to.points - from.points)

export const piecewisePoints = (value: number, table: PiecewiseTable): number => {
  const [first] = table.points
  if (!first) return table.pointsAbove
  if (value <= first.at) return first.points
  for (let index = 1; index < table.points.length; index += 1) {
    const previous = table.points[index - 1]
    const next = table.points[index]
    if (previous && next && value <= next.at) return interpolate(value, previous, next)
  }
  return table.pointsAbove
}
