import type { TokenUsage } from './adapters/types'

/**
 * Price table keyed by adapter id. Prices come from the vendor's signed
 * terms or price page on the day of the run; the report prints the table so
 * the numbers can be checked later.
 */

export type Price = {
  currency: 'USD' | 'EUR'
  inputPerMillionTokens: number
  outputPerMillionTokens: number
  /** Flat per-image charge for vendors that bill images separately; 0 otherwise. */
  perImage: number
}

export type PriceTable = Record<string, Price>

const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

export const parsePriceTable = (text: string): PriceTable => {
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('price table must be an object keyed by adapter id')
  }
  const table: PriceTable = {}
  for (const [adapterId, value] of Object.entries(parsed)) {
    if (adapterId.startsWith('$')) continue
    if (typeof value !== 'object' || value === null) throw new Error(`price for ${adapterId} must be an object`)
    const { currency, inputPerMillionTokens, outputPerMillionTokens, perImage } = value as Record<string, unknown>
    if (currency !== 'USD' && currency !== 'EUR') throw new Error(`price for ${adapterId}: currency must be USD or EUR`)
    if (!isNonNegativeNumber(inputPerMillionTokens) || !isNonNegativeNumber(outputPerMillionTokens) || !isNonNegativeNumber(perImage)) {
      throw new Error(`price for ${adapterId}: prices must be non-negative numbers`)
    }
    table[adapterId] = { currency, inputPerMillionTokens, outputPerMillionTokens, perImage }
  }
  return table
}

export const costOf = (usage: TokenUsage, price: Price): number =>
  (usage.inputTokens * price.inputPerMillionTokens) / 1_000_000 +
  (usage.outputTokens * price.outputPerMillionTokens) / 1_000_000 +
  usage.images * price.perImage
