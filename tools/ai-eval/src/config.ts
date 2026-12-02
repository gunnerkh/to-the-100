import { cuisines, type Cuisine } from './taxonomy'

/**
 * "pointEstimate": a cuisine passes when its micro-F1 is at or above the bar.
 * "ciLowerBound": stricter; the lower end of the 95% interval must clear it.
 */
export type PassRule = 'pointEstimate' | 'ciLowerBound'

export type EvaluationConfig = {
  /** Launch metric (founder decision 29): micro-F1 of food groups per cuisine. */
  passBar: number
  /** Decided (founder decision 29): point estimate. */
  passRule: PassRule
  /** Cuisines that must be present and pass; a missing cuisine fails the run. */
  requiredCuisines: readonly Cuisine[]
  /** Architecture 7: at least 200 photos per language. Smaller slices are flagged. */
  minItemsPerCuisine: number
  bootstrapIterations: number
  confidenceLevel: number
  seed: number
  /** Parallel vendor calls. Keep at 1 for latency numbers that reflect a single user. */
  concurrency: number
}

export const defaultEvaluationConfig: EvaluationConfig = {
  passBar: 0.85,
  passRule: 'pointEstimate',
  requiredCuisines: cuisines,
  minItemsPerCuisine: 200,
  bootstrapIterations: 2000,
  confidenceLevel: 0.95,
  seed: 20261128,
  concurrency: 1,
}
