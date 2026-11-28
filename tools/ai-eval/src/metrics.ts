import { createRng } from './random'

export type SetCounts = {
  truePositives: number
  falsePositives: number
  falseNegatives: number
}

export type SetPair<T> = {
  gold: readonly T[]
  predicted: readonly T[]
}

export type GroupMetrics<T> = SetCounts & {
  group: T
  /** Items where the group is in the gold label. */
  support: number
  /** Null when the model never predicted the group. */
  precision: number | null
  /** Null when the group never appears in the gold labels. */
  recall: number | null
}

export type ConfidenceInterval = {
  estimate: number
  lower: number
  upper: number
  confidence: number
  iterations: number
}

export type BootstrapOptions = {
  iterations: number
  confidence: number
  seed: number
}

const zeroCounts = (): SetCounts => ({ truePositives: 0, falsePositives: 0, falseNegatives: 0 })

export const countSetOverlap = <T>(gold: readonly T[], predicted: readonly T[]): SetCounts => {
  const goldSet = new Set(gold)
  const predictedSet = new Set(predicted)
  let truePositives = 0
  for (const value of predictedSet) {
    if (goldSet.has(value)) truePositives += 1
  }
  return {
    truePositives,
    falsePositives: predictedSet.size - truePositives,
    falseNegatives: goldSet.size - truePositives,
  }
}

export const sumCounts = (counts: readonly SetCounts[]): SetCounts =>
  counts.reduce<SetCounts>(
    (total, entry) => ({
      truePositives: total.truePositives + entry.truePositives,
      falsePositives: total.falsePositives + entry.falsePositives,
      falseNegatives: total.falseNegatives + entry.falseNegatives,
    }),
    zeroCounts(),
  )

/**
 * F1 from pooled counts. When there is nothing to find and nothing was
 * predicted (all gold and predicted sets empty) the model is fully right, so
 * the score is 1.
 */
export const f1FromCounts = ({ truePositives, falsePositives, falseNegatives }: SetCounts): number => {
  const denominator = 2 * truePositives + falsePositives + falseNegatives
  return denominator === 0 ? 1 : (2 * truePositives) / denominator
}

/** Micro-averaged F1: pool true/false positives and negatives over all items and groups. */
export const microF1 = <T>(pairs: readonly SetPair<T>[]): number =>
  f1FromCounts(sumCounts(pairs.map((pair) => countSetOverlap(pair.gold, pair.predicted))))

export const isExactSetMatch = <T>(gold: readonly T[], predicted: readonly T[]): boolean => {
  const goldSet = new Set(gold)
  const predictedSet = new Set(predicted)
  if (goldSet.size !== predictedSet.size) return false
  for (const value of goldSet) {
    if (!predictedSet.has(value)) return false
  }
  return true
}

/** Share of items whose predicted set equals the gold set exactly. Null for no items. */
export const exactSetMatchRate = <T>(pairs: readonly SetPair<T>[]): number | null => {
  if (pairs.length === 0) return null
  const matches = pairs.filter((pair) => isExactSetMatch(pair.gold, pair.predicted)).length
  return matches / pairs.length
}

export const perGroupMetrics = <T>(pairs: readonly SetPair<T>[], groups: readonly T[]): GroupMetrics<T>[] =>
  groups.map((group) => {
    const counts = zeroCounts()
    for (const pair of pairs) {
      const inGold = pair.gold.includes(group)
      const inPredicted = pair.predicted.includes(group)
      if (inGold && inPredicted) counts.truePositives += 1
      if (!inGold && inPredicted) counts.falsePositives += 1
      if (inGold && !inPredicted) counts.falseNegatives += 1
    }
    const predictedCount = counts.truePositives + counts.falsePositives
    const support = counts.truePositives + counts.falseNegatives
    return {
      group,
      support,
      ...counts,
      precision: predictedCount === 0 ? null : counts.truePositives / predictedCount,
      recall: support === 0 ? null : counts.truePositives / support,
    }
  })

/** Quantile with linear interpolation between closest ranks (R type 7). Null for no values. */
export const quantile = (values: readonly number[], probability: number): number | null => {
  if (values.length === 0) return null
  if (probability < 0 || probability > 1) throw new RangeError('probability must be between 0 and 1')
  const sorted = [...values].sort((left, right) => left - right)
  const position = (sorted.length - 1) * probability
  const lowerIndex = Math.floor(position)
  const upperIndex = Math.ceil(position)
  const lower = sorted[lowerIndex] ?? 0
  const upper = sorted[upperIndex] ?? lower
  return lower + (upper - lower) * (position - lowerIndex)
}

/**
 * Percentile bootstrap confidence interval: resample items with replacement,
 * recompute the statistic, take the middle `confidence` share of results.
 * Seeded, so the same inputs give the same interval. Null for no samples.
 */
export const bootstrapCi = <T>(
  samples: readonly T[],
  statistic: (resample: readonly T[]) => number,
  { iterations, confidence, seed }: BootstrapOptions,
): ConfidenceInterval | null => {
  if (samples.length === 0) return null
  if (iterations < 1) throw new RangeError('iterations must be at least 1')
  if (confidence <= 0 || confidence >= 1) throw new RangeError('confidence must be between 0 and 1')

  const random = createRng(seed)
  const results: number[] = []
  const resample: T[] = new Array<T>(samples.length)
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    for (let index = 0; index < samples.length; index += 1) {
      const pick = samples[Math.floor(random() * samples.length)]
      if (pick === undefined) throw new Error('bootstrap picked an index out of range')
      resample[index] = pick
    }
    results.push(statistic(resample))
  }
  const tail = (1 - confidence) / 2
  return {
    estimate: statistic(samples),
    lower: quantile(results, tail) ?? 0,
    upper: quantile(results, 1 - tail) ?? 0,
    confidence,
    iterations,
  }
}

/**
 * Cohen's kappa for two raters on a yes/no judgement (for example "is
 * vegetables present?"). Null when kappa is undefined: no items, or both
 * raters gave the same single answer to every item.
 */
export const cohensKappa = (raterA: readonly boolean[], raterB: readonly boolean[]): number | null => {
  if (raterA.length !== raterB.length) throw new RangeError('raters must label the same items')
  const total = raterA.length
  if (total === 0) return null
  let agreements = 0
  let yesA = 0
  let yesB = 0
  for (let index = 0; index < total; index += 1) {
    const answerA = raterA[index] === true
    const answerB = raterB[index] === true
    if (answerA === answerB) agreements += 1
    if (answerA) yesA += 1
    if (answerB) yesB += 1
  }
  const observed = agreements / total
  const expected = (yesA / total) * (yesB / total) + (1 - yesA / total) * (1 - yesB / total)
  if (expected === 1) return null
  return (observed - expected) / (1 - expected)
}
