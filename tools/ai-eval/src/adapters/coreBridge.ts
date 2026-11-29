import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import {
  buildVendorCall,
  createFakeAdapter,
  defaultThresholds,
  parseExtractRequest,
  presentItems,
  promptVersions,
  toPhotoLevelLabel,
  validateItems,
  type AppLocale,
  type DrinkKind,
  type ExtractionThresholds,
  type ImageMimeType,
  type VendorAdapter as CoreVendorAdapter,
} from '@tothe100/core-ai-extraction'
import { validateExtraction, type ExtractionOutput } from '../schema'
import type { ConfidenceLevel, Cuisine } from '../taxonomy'
import type { ExtractionRequest, ExtractionResponse, VendorAdapter } from './types'

/**
 * Runs the evaluation through the same code path as the ai-extract edge function: the core
 * request parser, the fixed prompt, a core vendor adapter, the strict item-level validator and
 * the drop threshold. The item list is then scored at photo level (union of the items' groups,
 * snap-confirm 9), so the micro-F1 metric is unchanged.
 */

export const corePromptVersion = promptVersions.meal_photo

const localeByCuisine: Record<Cuisine, AppLocale> = { azerbaijani: 'az', japanese: 'ja', international: 'en' }

const mimeByExtension: Record<string, ImageMimeType> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
}

export const imageMimeTypeOf = (path: string): ImageMimeType | null => mimeByExtension[extname(path).toLowerCase()] ?? null

/** Default container per drink kind when the size was not seen (snap-confirm 5.2, EN column). */
const defaultVolumeMl: Record<DrinkKind, number> = {
  water: 250,
  tea: 250,
  coffee: 250,
  milkOrAyran: 250,
  fruitJuice: 250,
  sugaryDrink: 330,
  dietSoftDrink: 330,
  beer: 330,
  wine: 150,
  spirits: 30,
  sake: 180,
  shochu: 50,
  chuhaiOrHighball: 350,
  otherAlcohol: 150,
}

const confidenceLevelOf = (lowest: number): ConfidenceLevel => (lowest >= 0.8 ? 'high' : lowest >= 0.6 ? 'medium' : 'low')

/** A one-pixel stand-in for offline runs, where the photo files are not on this machine. */
const placeholderImage = { mimeType: 'image/png' as const, base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }

type Photo = { mimeType: ImageMimeType; base64: string }

const runThroughCore = async (
  core: CoreVendorAdapter,
  request: ExtractionRequest,
  photo: Photo,
  options: { thresholds: ExtractionThresholds; timeoutMs: number },
): Promise<ExtractionResponse> => {
  const parsed = parseExtractRequest({
    kind: 'meal_photo',
    timeZone: 'UTC',
    locale: localeByCuisine[request.cuisine],
    image: { mimeType: photo.mimeType, data: photo.base64 },
  })
  if (!parsed.ok) throw new Error(`photo ${request.itemId} refused: ${parsed.field} ${parsed.problem}`)
  const call = buildVendorCall(parsed.value)
  const reply = await core.generate(call, AbortSignal.timeout(options.timeoutMs))
  const usage = { inputTokens: reply.usage.inputTokens, outputTokens: reply.usage.outputTokens, images: reply.usage.images }

  const validation = validateItems(reply.raw, 'photo')
  if (!validation.ok) return { raw: '', usage, rejectReason: validation.reason }
  const items = presentItems(validation.value, options.thresholds)
  const imageKind = items.length === 0 ? 'notFood' : validation.value.imageKind
  const label = toPhotoLevelLabel(imageKind, items, (kind) => defaultVolumeMl[kind])
  const output: ExtractionOutput = {
    ...label,
    confidence: confidenceLevelOf(Math.min(1, ...items.map((item) => item.confidence))),
  }
  return { raw: JSON.stringify(output), usage }
}

/** A real vendor (or any core adapter) reading the photo files from disk. */
export const createCoreBridgeAdapter = (
  core: CoreVendorAdapter,
  options: { thresholds?: ExtractionThresholds; timeoutMs?: number } = {},
): VendorAdapter => ({
  id: core.id,
  model: core.model,
  region: core.region,
  isOffline: core.isFake,
  extract: async (request) => {
    const mimeType = imageMimeTypeOf(request.imagePath)
    if (!mimeType) throw new Error(`photo ${request.itemId} has an unsupported file type`)
    const base64 = (await readFile(request.imagePath)).toString('base64')
    return runThroughCore(core, request, { mimeType, base64 }, { thresholds: options.thresholds ?? defaultThresholds, timeoutMs: options.timeoutMs ?? 15_000 })
  },
})

const legacyConfidence: Record<ConfidenceLevel, number> = { high: 0.9, medium: 0.7, low: 0.45 }

/** Turns the mock's photo-level answer into the item-level answer a real vendor gives. */
export const legacyToItemsRaw = (raw: string): string => {
  const legacy = validateExtraction(raw)
  if (!legacy.ok) return raw
  const { imageKind, goodGroups, limitGroups, drinks, confidence } = legacy.value
  const base = { activity: null, people: null, confidence: legacyConfidence[confidence] }
  const items: Record<string, unknown>[] = [
    ...goodGroups.map((group) => ({ ...base, section: 'food', name: group, goodGroups: [group], limitGroups: [], drink: null })),
    ...limitGroups.map((group) => ({ ...base, section: 'food', name: group, goodGroups: [], limitGroups: [group], drink: null })),
    ...drinks.map((drink) => ({
      ...base,
      section: 'drink',
      name: drink.kind,
      goodGroups: [],
      limitGroups: [],
      drink: { kind: drink.kind, volumeMl: drink.volumeMl, count: 1, strengthPercent: null },
    })),
  ]
  // A meal with no group (white rice, plain meat) is still one item the user would see.
  if (imageKind === 'meal' && items.length === 0) items.push({ ...base, section: 'food', name: 'meal', goodGroups: [], limitGroups: [], drink: null })
  return JSON.stringify({ imageKind, items })
}

/**
 * Offline "fake vendor" for the evaluation: the mock's seeded answers, sent through the core
 * fake adapter, validator and thresholds. Its numbers test the pipeline, not a model.
 */
export const createCoreFakeEvalAdapter = (mock: VendorAdapter): VendorAdapter => ({
  id: 'core-fake',
  model: 'fake (mock oracle answers through the ai-extract schema)',
  region: 'local',
  isOffline: true,
  extract: async (request) => {
    const legacy = await mock.extract(request)
    const core = createFakeAdapter(() => ({ raw: legacyToItemsRaw(legacy.raw) }))
    const response = await runThroughCore(core, request, placeholderImage, { thresholds: defaultThresholds, timeoutMs: 15_000 })
    return { ...response, usage: legacy.usage, ...(legacy.latencyMs === undefined ? {} : { latencyMs: legacy.latencyMs }) }
  },
})
