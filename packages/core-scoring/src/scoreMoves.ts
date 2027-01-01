import { measuredPillars, pillarOrder } from './calculateScore'
import { toHundredths } from './math'
import type { PillarId, ScoreResult } from './types'

// Why your score moved (docs/design/why-score-moved.md 3.1-3.4, Hirao on #425; scoring spec 8). Shared by Home's row 8
// flag, weekly review step 1 and the Why your score moved screen. The app-side skips (Smoke-free while smoking or in a
// quit plan, Body with weight numbers hidden) are not here: they stay in the app (3.3).

/** The pillars a weekly score measured and their fractions, as a snapshot row stores them. An absent pillar was not measured. */
export type PillarFractionMap = Readonly<Partial<Record<PillarId, number>>>

/** A pillar's change in score points out of 100 since the weekly score: a signed whole number, never 0. */
export type ScoreMove = { pillarId: PillarId; points: number }

export type ScoreMoves = {
  /** Measured today and not at the weekly score, in config order. */
  added: PillarId[]
  /** Measured at the weekly score and not today, in config order. */
  paused: PillarId[]
  /** Pillars measured in both weeks that moved by half a point or more: biggest change first. */
  moves: ScoreMove[]
}

/** One pillar measured in both weeks: `n = weight × (h_today − h_lastWeek)`, in weighted hundredths. */
export type PillarChange = { pillarId: PillarId; weight: number; n: number }

/** The unrounded change of each pillar measured in both weeks, and `W`, the sum of the weights measured today. */
export const pillarChanges = (today: ScoreResult, lastWeek: PillarFractionMap): { changes: PillarChange[]; weightSum: number } => {
  const measured = measuredPillars(today.pillars)
  const weightSum = measured.reduce((sum, pillar) => sum + pillar.weight, 0)
  const changes: PillarChange[] = []
  for (const pillar of measured) {
    const before = lastWeek[pillar.id]
    if (before === undefined) continue
    changes.push({ pillarId: pillar.id, weight: pillar.weight, n: pillar.weight * (toHundredths(pillar.fraction) - toHundredths(before)) })
  }
  return { changes, weightSum }
}

// n / W rounded half away from zero, in integers only: never Math.round a negative (it rounds -0.5 towards zero).
const pointsFor = (n: number, weightSum: number): number => {
  const size = Math.floor((2 * Math.abs(n) + weightSum) / (2 * weightSum))
  return n < 0 ? -size : size
}

const configIndex = (id: PillarId): number => pillarOrder.indexOf(id)

const byBiggestChange = (first: PillarChange, second: PillarChange): number =>
  Math.abs(second.n) - Math.abs(first.n) || second.weight - first.weight || configIndex(first.pillarId) - configIndex(second.pillarId)

/** What moved the score since the weekly score: the pillars added and paused, and each whole-point move. */
export const scoreMoves = (today: ScoreResult, lastWeek: PillarFractionMap): ScoreMoves => {
  const measuredToday = new Set(measuredPillars(today.pillars).map((pillar) => pillar.id))
  const { changes, weightSum } = pillarChanges(today, lastWeek)
  const moves =
    weightSum > 0
      ? [...changes]
          .sort(byBiggestChange)
          .map((change) => ({ pillarId: change.pillarId, points: pointsFor(change.n, weightSum) }))
          .filter((move) => move.points !== 0)
      : []
  return {
    added: pillarOrder.filter((id) => measuredToday.has(id) && lastWeek[id] === undefined),
    paused: pillarOrder.filter((id) => !measuredToday.has(id) && lastWeek[id] !== undefined),
    moves,
  }
}
