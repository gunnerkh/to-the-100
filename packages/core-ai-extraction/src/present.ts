import type { ExtractionLimits, ExtractionThresholds } from './config.ts'
import { validateItems, type ExtractedItem, type ItemsOutput, type RejectReason } from './items.ts'
import { validateLab, type LabOutput, type LabReading } from './lab.ts'
import { variableStrengthDrinkKinds, type AiLogKind, type DrinkKind, type FoodGroup, type GoodGroup, type ImageKind, type LimitGroup } from './taxonomy.ts'

/**
 * Turns a vendor's raw text into what the phone shows (snap-confirm 4.3), and decides whether the
 * read produced a result. The server counts a read only when this returns "result".
 */

export type NotSureReason = 'lowConfidence' | 'sizeUnknown' | 'strengthUnknown'

export type PresentedItem = ExtractedItem & {
  /** Dashed border and "Not sure · check this" (snap-confirm 4.3, 5.2). */
  notSure: boolean
  notSureReason: NotSureReason | null
}

export type PresentedLabReading = LabReading & { notSure: boolean }

export type ExtractionResult =
  | { kind: 'meal_photo' | 'voice'; imageKind: ImageKind; items: PresentedItem[] }
  | { kind: 'lab_report'; readings: PresentedLabReading[]; testDate: string | null }

export type ExtractionOutcome =
  | { outcome: 'result'; result: ExtractionResult }
  /** Nothing to confirm: notFood, nothing above the drop threshold, or no lab values. Refunded. */
  | { outcome: 'nothingFound' }
  /** The vendor answered outside the schema. Refunded as invalid_response. */
  | { outcome: 'rejected'; reason: RejectReason; detail: string; itemIndex: number | null }

const notSureReasonOf = (item: ExtractedItem, thresholds: ExtractionThresholds): NotSureReason | null => {
  if (item.confidence < thresholds.unsure) return 'lowConfidence'
  if (item.drink && item.drink.volumeMl === null) return 'sizeUnknown'
  if (item.drink && variableStrengthDrinkKinds.includes(item.drink.kind) && item.drink.strengthPercent === null) return 'strengthUnknown'
  return null
}

export const presentItems = (output: ItemsOutput, thresholds: ExtractionThresholds): PresentedItem[] =>
  output.items
    .filter((item) => item.confidence >= thresholds.drop)
    .map((item) => {
      const notSureReason = notSureReasonOf(item, thresholds)
      return { ...item, notSure: notSureReason !== null, notSureReason }
    })

const presentLab = (output: LabOutput, thresholds: ExtractionThresholds): PresentedLabReading[] =>
  output.readings
    .filter((reading) => reading.confidence >= thresholds.drop)
    .map((reading) => ({ ...reading, notSure: reading.confidence < thresholds.unsure }))

export const interpretVendorOutput = (
  kind: AiLogKind,
  raw: string,
  thresholds: ExtractionThresholds,
  limits: ExtractionLimits,
): ExtractionOutcome => {
  if (kind === 'lab_report') {
    const validation = validateLab(raw, limits)
    if (!validation.ok) return { outcome: 'rejected', reason: validation.reason, detail: validation.detail, itemIndex: validation.itemIndex }
    const readings = presentLab(validation.value, thresholds)
    if (readings.length === 0) return { outcome: 'nothingFound' }
    return { outcome: 'result', result: { kind, readings, testDate: validation.value.testDate } }
  }
  const validation = validateItems(raw, kind === 'meal_photo' ? 'photo' : 'voice', limits)
  if (!validation.ok) return { outcome: 'rejected', reason: validation.reason, detail: validation.detail, itemIndex: validation.itemIndex }
  if (validation.value.imageKind === 'notFood') return { outcome: 'nothingFound' }
  const items = presentItems(validation.value, thresholds)
  if (items.length === 0) return { outcome: 'nothingFound' }
  return { outcome: 'result', result: { kind, imageKind: validation.value.imageKind, items } }
}

/** Photo-level label for the evaluation runner: the union of the items' groups (snap-confirm 9). */
export type PhotoLevelLabel = {
  imageKind: ImageKind
  goodGroups: GoodGroup[]
  limitGroups: LimitGroup[]
  drinks: { kind: DrinkKind; volumeMl: number }[]
}

export const toPhotoLevelLabel = (
  imageKind: ImageKind,
  items: readonly ExtractedItem[],
  defaultVolumeMl: (kind: DrinkKind) => number,
): PhotoLevelLabel => {
  const good = new Set<GoodGroup>()
  const limit = new Set<LimitGroup>()
  const drinks: PhotoLevelLabel['drinks'] = []
  for (const item of items) {
    item.goodGroups.forEach((group) => good.add(group))
    item.limitGroups.forEach((group) => limit.add(group))
    if (item.drink) {
      const volume = item.drink.volumeMl ?? defaultVolumeMl(item.drink.kind)
      drinks.push({ kind: item.drink.kind, volumeMl: Math.min(3000, volume * item.drink.count) })
    }
  }
  return { imageKind, goodGroups: [...good], limitGroups: [...limit], drinks }
}

export const foodGroupsOf = (label: PhotoLevelLabel): FoodGroup[] => [...label.goodGroups, ...label.limitGroups]
