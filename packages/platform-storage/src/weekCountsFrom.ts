/** A week's answers count from its review day, the seventh (the app's `weekCountsFrom`). */
export const weekCountsFrom = (weekStart: string): string | null => {
  const start = Date.parse(`${weekStart}T00:00:00Z`)
  return Number.isNaN(start) ? null : new Date(start + 6 * 86_400_000).toISOString().slice(0, 10)
}
