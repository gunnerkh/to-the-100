import type { LabelSet } from '../goldSet'
import { createRng, hashString, type Rng } from '../random'
import { goodGroups, limitGroups, type FoodGroup, type GoodGroup, type LimitGroup } from '../taxonomy'
import type { ExtractionRequest, ExtractionResponse, VendorAdapter } from './types'

/**
 * Offline adapter for wiring and tests. It looks up the gold label for the
 * item and perturbs it with seeded, plausible mistakes, so the metrics and the
 * report have something realistic to chew on. Its numbers say nothing about
 * any real model.
 */

export type MockAdapterOptions = {
  oracle: ReadonlyMap<string, LabelSet>
  seed: number
  /** Chance of dropping one gold group. */
  missRate: number
  /** Chance of adding one wrong group. */
  extraRate: number
  /** Chance of returning output the schema must reject. */
  malformedRate: number
}

export const defaultMockOptions: Omit<MockAdapterOptions, 'oracle'> = {
  seed: 1,
  missRate: 0.12,
  extraRate: 0.08,
  malformedRate: 0.04,
}

/** Typical confusions seen in food recognition, used for the "extra group" mistake. */
const likelyConfusions: Partial<Record<FoodGroup, FoodGroup>> = {
  vegetables: 'fruit',
  fruit: 'sweetsPastries',
  wholeGrains: 'friedOrFastFood',
  beansLentilsSoy: 'nutsSeeds',
  fishSeafood: 'verySalty',
  verySalty: 'processedMeat',
  sweetsPastries: 'fruit',
}

/** Outputs a careless model might produce; each must be rejected by the validator. */
const malformedOutputs = [
  '{"imageKind":"meal","goodGroups":["vegetables"],"limitGroups":[],"drinks":[],"confidence":"high","mood":"happy"}',
  '{"imageKind":"meal","goodGroups":["vegetables"],"limitGroups":[],"drinks":[],"confidence":"high","advice":"Add more fish"}',
  'Sure! This looks like a healthy salad.',
  '{"imageKind":"meal","goodGroups":["salad"],"limitGroups":[],"drinks":[],"confidence":"high"}',
]

const pick = <T>(values: readonly T[], random: Rng): T | undefined => values[Math.floor(random() * values.length)]

const perturbGroups = (gold: LabelSet, random: Rng, options: MockAdapterOptions): FoodGroup[] => {
  const groups: FoodGroup[] = [...gold.goodGroups, ...gold.limitGroups]
  if (groups.length > 0 && random() < options.missRate) {
    groups.splice(Math.floor(random() * groups.length), 1)
  }
  if (random() < options.extraRate) {
    const source = pick(groups, random)
    const confusion = source ? likelyConfusions[source] : undefined
    if (confusion && !groups.includes(confusion)) groups.push(confusion)
  }
  return groups
}

const isGood = (group: FoodGroup): group is GoodGroup => (goodGroups as readonly string[]).includes(group)
const isLimit = (group: FoodGroup): group is LimitGroup => (limitGroups as readonly string[]).includes(group)

/** Simulated latency: a skewed spread around 1.2 s with a slow tail. */
const simulateLatencyMs = (random: Rng): number => Math.round(700 + 900 * random() + (random() < 0.1 ? 2500 * random() : 0))

export const createMockAdapter = (options: MockAdapterOptions): VendorAdapter => ({
  id: 'mock',
  model: 'mock-oracle-v1',
  region: 'local',
  isOffline: true,
  extract: async ({ itemId }: ExtractionRequest): Promise<ExtractionResponse> => {
    const random = createRng(hashString(`${options.seed}:${itemId}`))
    const usage = { inputTokens: 900 + Math.round(400 * random()), outputTokens: 40 + Math.round(50 * random()), images: 1 }
    const latencyMs = simulateLatencyMs(random)
    const gold = options.oracle.get(itemId)
    if (!gold) throw new Error(`mock adapter has no oracle label for ${itemId}`)

    if (random() < options.malformedRate) {
      return { raw: pick(malformedOutputs, random) ?? '', usage, latencyMs }
    }
    const groups = perturbGroups(gold, random, options)
    const output = {
      imageKind: gold.imageKind,
      goodGroups: groups.filter(isGood),
      limitGroups: groups.filter(isLimit),
      drinks: gold.drinks,
      confidence: random() < 0.7 ? 'high' : 'medium',
    }
    return { raw: JSON.stringify(output), usage, latencyMs }
  },
})
