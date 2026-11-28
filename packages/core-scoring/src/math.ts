/** 0 at or below `from`, 1 at or above `to`, linear in between. */
export const lerp = (value: number, from: number, to: number): number => {
  if (value <= from) return 0
  if (value >= to) return 1
  return (value - from) / (to - from)
}

export const roundTo2 = (value: number): number => Math.round(value * 100) / 100

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))
