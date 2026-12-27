/** Milliseconds since 1970, start before end. */
export type Interval = { start: number; end: number }

export const minuteMs = 60_000

/** Oldest first, overlapping and touching ones joined. */
export const mergeIntervals = (intervals: readonly Interval[]): Interval[] => {
  const merged: Interval[] = []
  for (const interval of [...intervals].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1)
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end)
    else merged.push({ ...interval })
  }
  return merged
}

/** The time the intervals cover, overlaps once. Not rounded, so callers round once, at the end. */
export const coveredMs = (intervals: readonly Interval[]): number =>
  mergeIntervals(intervals).reduce((total, { start, end }) => total + end - start, 0)

/** What is left of `whole` without the pauses. A pause outside it takes nothing off. */
export const withoutPauses = (whole: Interval, pauses: readonly Interval[]): Interval[] => {
  const parts: Interval[] = []
  let from = whole.start
  for (const pause of mergeIntervals(pauses)) {
    if (pause.start > from) parts.push({ start: from, end: Math.min(pause.start, whole.end) })
    from = Math.max(from, pause.end)
    if (from >= whole.end) return parts
  }
  return [...parts, { start: from, end: whole.end }]
}
