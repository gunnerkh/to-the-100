/** Shared helpers for core-scoring tests. Not exported from the package and excluded from coverage. */
import type { ComponentId, ComponentResult, PillarId, PillarResult, ScoreResult, ScoringInput } from './types'

export const baseInput: ScoringInput = { ageYears: 52, sex: 'female', country: 'AZ', wheelchair: false }

export const pillar = (result: ScoreResult, id: PillarId): PillarResult => {
  const found = result.pillars.find((entry) => entry.id === id)
  if (!found) throw new Error(`Missing pillar ${id}`)
  return found
}

export const component = <P extends PillarId>(result: ScoreResult, id: P, componentId: ComponentId<P>): ComponentResult => {
  const found = pillar(result, id).components.find((entry) => entry.id === componentId)
  if (!found) throw new Error(`Missing component ${componentId}`)
  return found
}

export const componentEarned = <P extends PillarId>(
  result: ScoreResult,
  id: P,
  componentId: ComponentId<P>,
): number | null => component(result, id, componentId).earned

/** Exact score from the reported 2-decimal pillar fractions, using integer maths (half up). */
export const exactHalfUpScore = (result: ScoreResult): number => {
  const measured = result.pillars.filter((entry) => entry.measured && entry.fraction !== null)
  const hundredths = measured.reduce((sum, entry) => sum + Math.round((entry.fraction ?? 0) * 100) * entry.weight, 0)
  const weightSum = measured.reduce((sum, entry) => sum + entry.weight, 0)
  // score = hundredths / weightSum; half up = floor((2 * hundredths + weightSum) / (2 * weightSum))
  return Math.floor((2 * hundredths + weightSum) / (2 * weightSum))
}
