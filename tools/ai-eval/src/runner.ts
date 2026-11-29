import { join } from 'node:path'
import type { VendorAdapter } from './adapters/types'
import type { EvaluationConfig } from './config'
import { costOf, type Price, type PriceTable } from './cost'
import type { GoldItem, GoldSet, LabelSet } from './goldSet'
import {
  bootstrapCi,
  exactSetMatchRate,
  microF1,
  perGroupMetrics,
  quantile,
  type ConfidenceInterval,
  type GroupMetrics,
  type SetPair,
} from './metrics'
import { validateExtraction, type RejectReason } from './schema'
import { foodGroups, type Cuisine, type DrinkKind, type FoodGroup } from './taxonomy'
import { isAlcoholic, toStandardDrinks } from './units'

export type ItemStatus = 'ok' | 'rejected' | 'adapterError'

export type ItemOutcome = {
  itemId: string
  cuisine: Cuisine
  tags: string[]
  status: ItemStatus
  rejectReason: RejectReason | null
  latencyMs: number
  cost: number | null
  gold: LabelSet
  /** Null when the output was rejected or the call failed; scored as "nothing found". */
  predicted: LabelSet | null
}

export type SliceSummary = {
  label: string
  itemCount: number
  foodGroupMicroF1: ConfidenceInterval | null
  exactSetMatchRate: number | null
  perGroup: GroupMetrics<FoodGroup>[]
  drinkKindMicroF1: number
  /** Mean absolute error in standard drinks, over items with alcohol in the gold label. */
  standardDrinkMae: number | null
  schemaRejectRate: number
  adapterErrorRate: number
  rejectReasons: Partial<Record<RejectReason, number>>
  latencyP50Ms: number | null
  latencyP95Ms: number | null
  costPerLog: number | null
}

export type CuisineVerdict = {
  cuisine: Cuisine
  passes: boolean
  belowMinimumItems: boolean
  reason: string
}

export type EvaluationResult = {
  startedAt: string
  adapter: { id: string; model: string; region: string; isOffline: boolean }
  goldSetName: string
  config: EvaluationConfig
  price: Price | null
  overall: SliceSummary
  byCuisine: SliceSummary[]
  byTag: SliceSummary[]
  verdicts: CuisineVerdict[]
  passes: boolean
  items: ItemOutcome[]
}

export type RunOptions = {
  goldSet: GoldSet
  adapter: VendorAdapter
  config: EvaluationConfig
  priceTable: PriceTable
  /** Folder that holds the photos; only real adapters read from it. */
  imageRoot: string
  now?: () => Date
}

const emptyLabel = (gold: LabelSet): LabelSet => ({ imageKind: gold.imageKind, goodGroups: [], limitGroups: [], drinks: [] })

const toFoodGroups = (label: LabelSet): FoodGroup[] => [...label.goodGroups, ...label.limitGroups]

const toDrinkKinds = (label: LabelSet): DrinkKind[] => [...new Set(label.drinks.map((drink) => drink.kind))]

const totalStandardDrinks = (label: LabelSet): number =>
  label.drinks.reduce((total, drink) => total + toStandardDrinks(drink.kind, drink.volumeMl), 0)

const evaluateItem = async (
  item: GoldItem,
  adapter: VendorAdapter,
  price: Price | null,
  imageRoot: string,
): Promise<ItemOutcome> => {
  const base = { itemId: item.id, cuisine: item.cuisine, tags: item.tags, gold: item.gold }
  const started = performance.now()
  try {
    const response = await adapter.extract({
      itemId: item.id,
      imagePath: join(imageRoot, item.image),
      cuisine: item.cuisine,
    })
    const latencyMs = response.latencyMs ?? performance.now() - started
    const cost = price ? costOf(response.usage, price) : null
    if (response.rejectReason) {
      return { ...base, status: 'rejected', rejectReason: response.rejectReason, latencyMs, cost, predicted: null }
    }
    const validation = validateExtraction(response.raw)
    if (!validation.ok) {
      return { ...base, status: 'rejected', rejectReason: validation.reason, latencyMs, cost, predicted: null }
    }
    const { imageKind, goodGroups, limitGroups, drinks } = validation.value
    return {
      ...base,
      status: 'ok',
      rejectReason: null,
      latencyMs,
      cost,
      predicted: { imageKind, goodGroups, limitGroups, drinks },
    }
  } catch {
    // The error text may contain vendor payloads, so it is not kept.
    return { ...base, status: 'adapterError', rejectReason: null, latencyMs: performance.now() - started, cost: null, predicted: null }
  }
}

const runPool = async <T, R>(values: readonly T[], concurrency: number, task: (value: T) => Promise<R>): Promise<R[]> => {
  const results = new Array<R>(values.length)
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < values.length) {
      const index = next
      next += 1
      const value = values[index]
      if (value !== undefined) results[index] = await task(value)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, values.length)) }, worker))
  return results
}

const foodPair = (outcome: ItemOutcome): SetPair<FoodGroup> => ({
  gold: toFoodGroups(outcome.gold),
  predicted: toFoodGroups(outcome.predicted ?? emptyLabel(outcome.gold)),
})

export const summarise = (label: string, outcomes: readonly ItemOutcome[], config: EvaluationConfig): SliceSummary => {
  const count = outcomes.length
  const pairs = outcomes.map(foodPair)
  const drinkPairs = outcomes.map((outcome) => ({
    gold: toDrinkKinds(outcome.gold),
    predicted: toDrinkKinds(outcome.predicted ?? emptyLabel(outcome.gold)),
  }))
  const alcoholOutcomes = outcomes.filter((outcome) => outcome.gold.drinks.some((drink) => isAlcoholic(drink.kind)))
  const drinkErrors = alcoholOutcomes.map((outcome) =>
    Math.abs(totalStandardDrinks(outcome.gold) - totalStandardDrinks(outcome.predicted ?? emptyLabel(outcome.gold))),
  )
  const costs = outcomes.map((outcome) => outcome.cost)
  const allCostsKnown = costs.every((cost): cost is number => cost !== null)
  const rejectReasons: Partial<Record<RejectReason, number>> = {}
  for (const outcome of outcomes) {
    if (outcome.rejectReason) rejectReasons[outcome.rejectReason] = (rejectReasons[outcome.rejectReason] ?? 0) + 1
  }
  const latencies = outcomes.map((outcome) => outcome.latencyMs)
  const rate = (status: ItemStatus): number =>
    count === 0 ? 0 : outcomes.filter((outcome) => outcome.status === status).length / count

  return {
    label,
    itemCount: count,
    foodGroupMicroF1: bootstrapCi(pairs, microF1, {
      iterations: config.bootstrapIterations,
      confidence: config.confidenceLevel,
      seed: config.seed,
    }),
    exactSetMatchRate: exactSetMatchRate(pairs),
    perGroup: perGroupMetrics(pairs, foodGroups),
    drinkKindMicroF1: microF1(drinkPairs),
    standardDrinkMae: drinkErrors.length === 0 ? null : drinkErrors.reduce((sum, error) => sum + error, 0) / drinkErrors.length,
    schemaRejectRate: rate('rejected'),
    adapterErrorRate: rate('adapterError'),
    rejectReasons,
    latencyP50Ms: quantile(latencies, 0.5),
    latencyP95Ms: quantile(latencies, 0.95),
    costPerLog: count > 0 && allCostsKnown ? costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0) / count : null,
  }
}

const judgeCuisine = (cuisine: Cuisine, summary: SliceSummary | undefined, config: EvaluationConfig): CuisineVerdict => {
  if (!summary || !summary.foodGroupMicroF1) {
    return { cuisine, passes: false, belowMinimumItems: true, reason: 'not in the gold set' }
  }
  const interval = summary.foodGroupMicroF1
  const measured = config.passRule === 'ciLowerBound' ? interval.lower : interval.estimate
  const passes = measured >= config.passBar
  const ruleName = config.passRule === 'ciLowerBound' ? 'CI lower bound' : 'micro-F1'
  return {
    cuisine,
    passes,
    belowMinimumItems: summary.itemCount < config.minItemsPerCuisine,
    reason: `${ruleName} ${measured.toFixed(3)} ${passes ? '>=' : '<'} ${config.passBar.toFixed(2)}`,
  }
}

const groupBy = <K extends string>(outcomes: readonly ItemOutcome[], keysOf: (outcome: ItemOutcome) => K[]): Map<K, ItemOutcome[]> => {
  const groups = new Map<K, ItemOutcome[]>()
  for (const outcome of outcomes) {
    for (const key of keysOf(outcome)) groups.set(key, [...(groups.get(key) ?? []), outcome])
  }
  return groups
}

export const runEvaluation = async ({ goldSet, adapter, config, priceTable, imageRoot, now = () => new Date() }: RunOptions): Promise<EvaluationResult> => {
  const startedAt = now().toISOString()
  const price = priceTable[adapter.id] ?? null
  const items = await runPool(goldSet.items, config.concurrency, (item) => evaluateItem(item, adapter, price, imageRoot))

  const cuisineGroups = groupBy(items, (outcome) => [outcome.cuisine])
  const byCuisine = [...cuisineGroups.entries()].map(([cuisine, outcomes]) => summarise(cuisine, outcomes, config))
  const tagGroups = groupBy(items, (outcome) => outcome.tags)
  const byTag = [...tagGroups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([tag, outcomes]) => summarise(tag, outcomes, config))
  const verdicts = config.requiredCuisines.map((cuisine) =>
    judgeCuisine(cuisine, byCuisine.find((summary) => summary.label === cuisine), config),
  )

  return {
    startedAt,
    adapter: { id: adapter.id, model: adapter.model, region: adapter.region, isOffline: adapter.isOffline },
    goldSetName: goldSet.name,
    config,
    price,
    overall: summarise('all', items, config),
    byCuisine,
    byTag,
    verdicts,
    passes: verdicts.every((verdict) => verdict.passes),
    items,
  }
}
