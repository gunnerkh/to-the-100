import { scoreRing } from './consts'

// The score sun's shape (docs/design/looks-2026-12-25/tokens.md), in points for a ring drawn `size` wide.
const fullCircle = 360

export type RingArc = { start: number; sweep: number }

export const ringRadiusFor = (size: number): number => size * scoreRing.ringShare

const shareOf = (score: number): number => Math.min(1, Math.max(0, score / 100))

// The sun grows only a little with the score, and is never smaller than its number (scoreSun.test.ts).
export const sunRadiusFor = (score: number, size: number): number => ringRadiusFor(size) * (0.57 + 0.23 * shareOf(score))

// The exact score, clockwise from the top. No arc at 0: round ends would draw a dot.
export const scoreArcFor = (score: number): RingArc | null => (shareOf(score) > 0 ? { start: 0, sweep: shareOf(score) * fullCircle } : null)

// The building ring: equal pieces with a gap of `segmentGap` points between them.
export const segmentArcsFor = (total: number, size: number): RingArc[] => {
  const segment = fullCircle / total
  const gap = (scoreRing.segmentGap / (2 * Math.PI * ringRadiusFor(size))) * fullCircle
  return Array.from({ length: total }, (_, index) => ({ start: index * segment + gap / 2, sweep: segment - gap }))
}
