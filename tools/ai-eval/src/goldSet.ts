import { validateExtractionValue, type DrinkItem } from './schema'
import {
  cuisineFileCodes,
  cuisines,
  isOneOf,
  taxonomyVersion,
  type Cuisine,
  type GoodGroup,
  type ImageKind,
  type LimitGroup,
} from './taxonomy'

/**
 * Gold-set format (labelling guide section 9). JSON is canonical; CSV is
 * accepted for spreadsheets and carries the final gold label only.
 */

export type LabelSet = {
  imageKind: ImageKind
  goodGroups: GoodGroup[]
  limitGroups: LimitGroup[]
  drinks: DrinkItem[]
}

export type LabellerRecord = LabelSet & {
  /** Pseudonymous labeller code such as "AZ-L01". Never a name. */
  labellerId: string
}

export type GoldItem = {
  id: string
  cuisine: Cuisine
  /** Path relative to the image root, for example "az/az-0001.jpg". */
  image: string
  /** Short dish name in English, for the report only. Never sent to a vendor. */
  dish: string
  tags: string[]
  gold: LabelSet
  /** Independent labels before adjudication (two for a double-labelled item). */
  labels: LabellerRecord[]
  consent: { evaluationUse: true; recordId: string }
}

export type GoldSet = {
  schemaVersion: 1
  name: string
  taxonomyVersion: string
  items: GoldItem[]
}

export class GoldSetError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`Gold set is invalid:\n- ${problems.join('\n- ')}`)
    this.name = 'GoldSetError'
    this.problems = problems
  }
}

const idPattern = /^(az|ja|intl)-\d{4}$/
const tagPattern = /^[a-z][a-zA-Z0-9]*$/
const labellerIdPattern = /^[A-Z]{2,4}-L\d{2}$/
const consentRecordPattern = /^[A-Za-z0-9-]{3,64}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Reuses the model-output validator so gold labels obey the same enums and limits. */
const parseLabelSet = (value: unknown, path: string, problems: string[]): LabelSet | null => {
  if (!isRecord(value)) {
    problems.push(`${path}: not an object`)
    return null
  }
  const result = validateExtractionValue({ ...value, confidence: 'high' })
  if (!result.ok) {
    problems.push(`${path}: ${result.reason} (${result.detail})`)
    return null
  }
  const { imageKind, goodGroups, limitGroups, drinks } = result.value
  const hasSugaryDrink = drinks.some((drink) => drink.kind === 'sugaryDrink')
  if (hasSugaryDrink && !limitGroups.includes('sugaryDrinks')) {
    problems.push(`${path}: a sugaryDrink is listed but limit group sugaryDrinks is missing`)
  }
  return { imageKind, goodGroups, limitGroups, drinks }
}

const parseItem = (value: unknown, index: number, problems: string[]): GoldItem | null => {
  const path = `items[${index}]`
  if (!isRecord(value)) {
    problems.push(`${path}: not an object`)
    return null
  }
  const before = problems.length
  const { id, cuisine, image, dish, tags, gold, labels, consent } = value

  const validId = typeof id === 'string' && idPattern.test(id) ? id : null
  if (!validId) problems.push(`${path}.id: must look like az-0001`)
  const validCuisine = isOneOf(cuisines, cuisine) ? cuisine : null
  if (!validCuisine) problems.push(`${path}.cuisine: unknown cuisine`)
  const expectedImage = validId && validCuisine ? `${cuisineFileCodes[validCuisine]}/${validId}.jpg` : null
  if (validId && validCuisine) {
    const code = cuisineFileCodes[validCuisine]
    if (!validId.startsWith(`${code}-`)) problems.push(`${path}.id: prefix must be "${code}-" for ${validCuisine}`)
    if (image !== expectedImage) problems.push(`${path}.image: must be "${expectedImage}"`)
  }
  const validDish = typeof dish === 'string' && dish.length > 0 && dish.length <= 80 ? dish : null
  if (!validDish) problems.push(`${path}.dish: 1-80 characters`)
  const tagList = Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : []
  if (!Array.isArray(tags) || tagList.length !== tags.length || !tagList.every((tag) => tagPattern.test(tag))) {
    problems.push(`${path}.tags: array of camelCase tags`)
  }
  const consentRecordId =
    isRecord(consent) &&
    consent.evaluationUse === true &&
    typeof consent.recordId === 'string' &&
    consentRecordPattern.test(consent.recordId)
      ? consent.recordId
      : null
  if (!isRecord(consent) || consent.evaluationUse !== true) {
    problems.push(`${path}.consent.evaluationUse: must be true (no consent, no evaluation use)`)
  } else if (!consentRecordId) {
    problems.push(`${path}.consent.recordId: missing or malformed`)
  }

  const goldLabel = parseLabelSet(gold, `${path}.gold`, problems)
  const labelList = Array.isArray(labels) ? labels : []
  if (!Array.isArray(labels)) problems.push(`${path}.labels: must be an array`)
  const labellerRecords: LabellerRecord[] = []
  for (const [labelIndex, label] of labelList.entries()) {
    const labelPath = `${path}.labels[${labelIndex}]`
    if (!isRecord(label)) {
      problems.push(`${labelPath}: not an object`)
      continue
    }
    const { labellerId, ...rest } = label
    if (typeof labellerId !== 'string' || !labellerIdPattern.test(labellerId)) {
      problems.push(`${labelPath}.labellerId: must look like AZ-L01`)
      continue
    }
    const parsed = parseLabelSet(rest, labelPath, problems)
    if (parsed) labellerRecords.push({ labellerId, ...parsed })
  }
  const labellerIds = labellerRecords.map((record) => record.labellerId)
  if (new Set(labellerIds).size !== labellerIds.length) problems.push(`${path}.labels: same labeller twice`)

  const isComplete = validId && validCuisine && expectedImage && validDish && consentRecordId && goldLabel
  if (problems.length > before || !isComplete) return null
  return {
    id: validId,
    cuisine: validCuisine,
    image: expectedImage,
    dish: validDish,
    tags: tagList,
    gold: goldLabel,
    labels: labellerRecords,
    consent: { evaluationUse: true, recordId: consentRecordId },
  }
}

export const parseGoldSetJson = (text: string): GoldSet => {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new GoldSetError(['file is not valid JSON'])
  }
  if (!isRecord(parsed)) throw new GoldSetError(['root must be an object'])
  const problems: string[] = []
  if (parsed.schemaVersion !== 1) problems.push('schemaVersion: must be 1')
  if (typeof parsed.name !== 'string' || parsed.name.length === 0) problems.push('name: required')
  if (parsed.taxonomyVersion !== taxonomyVersion) {
    problems.push(`taxonomyVersion: must be "${taxonomyVersion}" (relabel after a taxonomy change)`)
  }
  if (!Array.isArray(parsed.items) || parsed.items.length === 0) problems.push('items: at least one item')

  const rawItems: unknown[] = Array.isArray(parsed.items) ? parsed.items : []
  const items = rawItems
    .map((item, index) => parseItem(item, index, problems))
    .filter((item): item is GoldItem => item !== null)
  const ids = items.map((item) => item.id)
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index)
  if (duplicates.length > 0) problems.push(`duplicate ids: ${[...new Set(duplicates)].join(', ')}`)
  if (problems.length > 0) throw new GoldSetError(problems)

  return { schemaVersion: 1, name: String(parsed.name), taxonomyVersion, items }
}

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF or LF. */
export const parseCsvRows = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inQuotes) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        field += char
      }
      continue
    }
    if (char === '"') inQuotes = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0))
}

export const csvColumns = [
  'id',
  'cuisine',
  'image',
  'dish',
  'image_kind',
  'good_groups',
  'limit_groups',
  'drinks',
  'tags',
  'consent_evaluation_use',
  'consent_record_id',
] as const

const splitList = (cell: string): string[] =>
  cell
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)

const parseDrinkCell = (cell: string): unknown[] =>
  splitList(cell).map((entry) => {
    const [kind, volume] = entry.split(':')
    return { kind, volumeMl: Number(volume) }
  })

/** CSV form: one row per item, lists separated by "|", drinks as "kind:ml". */
export const parseGoldSetCsv = (text: string, name: string): GoldSet => {
  const [header, ...rows] = parseCsvRows(text)
  if (!header) throw new GoldSetError(['CSV is empty'])
  const missing = csvColumns.filter((column) => !header.includes(column))
  if (missing.length > 0) throw new GoldSetError([`CSV is missing columns: ${missing.join(', ')}`])
  const cell = (row: string[], column: (typeof csvColumns)[number]): string =>
    (row[header.indexOf(column)] ?? '').trim()

  const items = rows.map((row) => ({
    id: cell(row, 'id'),
    cuisine: cell(row, 'cuisine'),
    image: cell(row, 'image'),
    dish: cell(row, 'dish'),
    tags: splitList(cell(row, 'tags')),
    gold: {
      imageKind: cell(row, 'image_kind'),
      goodGroups: splitList(cell(row, 'good_groups')),
      limitGroups: splitList(cell(row, 'limit_groups')),
      drinks: parseDrinkCell(cell(row, 'drinks')),
    },
    labels: [],
    consent: {
      evaluationUse: cell(row, 'consent_evaluation_use') === 'true',
      recordId: cell(row, 'consent_record_id'),
    },
  }))
  return parseGoldSetJson(JSON.stringify({ schemaVersion: 1, name, taxonomyVersion, items }))
}

export const parseGoldSet = (text: string, fileName: string): GoldSet =>
  fileName.toLowerCase().endsWith('.csv')
    ? parseGoldSetCsv(text, fileName.replace(/^.*[\\/]/, '').replace(/\.csv$/i, ''))
    : parseGoldSetJson(text)
