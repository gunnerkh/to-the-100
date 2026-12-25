import { scoreRing } from './consts'

// The score sun's shape (docs/design/looks-2026-12-25/tokens.md), in points for a ring drawn `size` wide.
const fullCircle = 360

export type RingArc = { start: number; sweep: number }

export const ringRadiusFor = (size: number): number => size * scoreRing.ringShare

const shareOf = (score: number): number => Math.min(1, Math.max(0, score / 100))

// The sun grows only a little with the score, and is never smaller than its number (scoreSun.test.ts).
export const sunRadiusFor = (score: number, size: number): number => ringRadiusFor(size) * (0.57 + 0.23 * shareOf(score))

export type ScoreArc = RingArc & { isRound: boolean }

// The exact score, clockwise from the top. A round end reaches half a stroke past its line, so the line is that much
// shorter at each end and what shows is the score. An arc too short for two round ends has flat ones; 100 is the whole ring.
export const scoreArcFor = (score: number, size: number): ScoreArc | null => {
  const sweep = shareOf(score) * fullCircle
  if (sweep === 0) return null
  if (sweep === fullCircle) return { start: 0, sweep, isRound: false }
  const cap = (scoreRing.stroke / 2 / (2 * Math.PI * ringRadiusFor(size))) * fullCircle
  return sweep > 2 * cap ? { start: cap, sweep: sweep - 2 * cap, isRound: true } : { start: 0, sweep, isRound: false }
}

// The building ring: equal pieces with a gap of `segmentGap` points between them.
export const segmentArcsFor = (total: number, size: number): RingArc[] => {
  const segment = fullCircle / total
  const gap = (scoreRing.segmentGap / (2 * Math.PI * ringRadiusFor(size))) * fullCircle
  return Array.from({ length: total }, (_, index) => ({ start: index * segment + gap / 2, sweep: segment - gap }))
}
