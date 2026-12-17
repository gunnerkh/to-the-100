import {
  confidenceLevels,
  drinkKinds,
  goodGroups,
  imageKinds,
  isOneOf,
  limitGroups,
  type ConfidenceLevel,
  type DrinkKind,
  type GoodGroup,
  type ImageKind,
  type LimitGroup,
} from './taxonomy'

/**
 * Strict validator for the model's meal-photo output (architecture 7.1 step 3,
 * compliance section 5). Every field is an enum or a bounded integer. There is
 * no free-text field and no mood, emotion or advice field; any extra key is
 * rejected. Reject details name fields only and never echo model text, so
 * nothing the model wrote reaches logs.
 */

export type DrinkItem = {
  kind: DrinkKind
  /** Estimated volume in millilitres. Standard drinks are computed in code (units.ts). */
  volumeMl: number
}

export type ExtractionOutput = {
  imageKind: ImageKind
  goodGroups: GoodGroup[]
  limitGroups: LimitGroup[]
  drinks: DrinkItem[]
  confidence: ConfidenceLevel
}

export type RejectReason =
  | 'tooLarge'
  | 'invalidJson'
  | 'notAnObject'
  | 'forbiddenField'
  | 'unknownField'
  | 'missingField'
  | 'invalidEnumValue'
  | 'duplicateValue'
  | 'invalidNumber'
  | 'invalidText'
  | 'tooManyItems'
  | 'inconsistent'

export type ValidationResult =
  | { ok: true; value: ExtractionOutput }
  | { ok: false; reason: RejectReason; detail: string }

export const maxRawOutputLength = 4000
export const maxDrinks = 10
export const minDrinkVolumeMl = 1
export const maxDrinkVolumeMl = 3000

const topLevelFields = ['imageKind', 'goodGroups', 'limitGroups', 'drinks', 'confidence'] as const
const drinkFields = ['kind', 'volumeMl'] as const

/**
 * Keys that signal free text, inferred feelings or advice. They are rejected
 * with their own reason so the report can show when a model tries to add them.
 */
const forbiddenFieldPattern =
  /mood|emotion|feeling|sentiment|stress|advice|advise|recommend|suggest|tip|warning|health|calorie|note|comment|explain|explanation|reason|descri|summary|text|message|caption/i

type Rejection = { ok: false; reason: RejectReason; detail: string }

const reject = (reason: RejectReason, detail: string): Rejection => ({ ok: false, reason, detail })

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const checkKeys = (
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): Rejection | null => {
  for (const key of Object.keys(record)) {
    if (allowed.includes(key)) continue
    // RF-64: the key is model text, so the detail names the path only.
    if (forbiddenFieldPattern.test(key)) return reject('forbiddenField', `${path}<unlisted key>`)
    return reject('unknownField', `${path}<unlisted key>`)
  }
  for (const key of allowed) {
    if (!(key in record)) return reject('missingField', `${path}${key}`)
  }
  return null
}

const parseEnumArray = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): { ok: true; value: T[] } | Rejection => {
  if (!Array.isArray(value)) return reject('invalidEnumValue', `${field} is not an array`)
  if (value.length > allowed.length) return reject('tooManyItems', field)
  const seen = new Set<T>()
  for (const entry of value) {
    if (!isOneOf(allowed, entry)) return reject('invalidEnumValue', field)
    if (seen.has(entry)) return reject('duplicateValue', field)
    seen.add(entry)
  }
  return { ok: true, value: [...seen] }
}

const parseDrinks = (value: unknown): { ok: true; value: DrinkItem[] } | Rejection => {
  if (!Array.isArray(value)) return reject('invalidEnumValue', 'drinks is not an array')
  if (value.length > maxDrinks) return reject('tooManyItems', 'drinks')
  const drinks: DrinkItem[] = []
  for (const [index, entry] of value.entries()) {
    const path = `drinks[${index}].`
    if (!isPlainObject(entry)) return reject('notAnObject', `drinks[${index}]`)
    const keyProblem = checkKeys(entry, drinkFields, path)
    if (keyProblem) return keyProblem
    if (!isOneOf(drinkKinds, entry.kind)) return reject('invalidEnumValue', `${path}kind`)
    const volume = entry.volumeMl
    const isValidVolume =
      typeof volume === 'number' &&
      Number.isInteger(volume) &&
      volume >= minDrinkVolumeMl &&
      volume <= maxDrinkVolumeMl
    if (!isValidVolume) return reject('invalidNumber', `${path}volumeMl`)
    drinks.push({ kind: entry.kind, volumeMl: volume })
  }
  return { ok: true, value: drinks }
}

const checkConsistency = (output: ExtractionOutput): Rejection | null => {
  const hasFood = output.goodGroups.length > 0 || output.limitGroups.length > 0
  if (output.imageKind === 'notFood' && (hasFood || output.drinks.length > 0)) {
    return reject('inconsistent', 'notFood with groups or drinks')
  }
  if (output.imageKind === 'drinkOnly' && output.drinks.length === 0) {
    return reject('inconsistent', 'drinkOnly without drinks')
  }
  return null
}

/** Validates an already parsed value. */
export const validateExtractionValue = (value: unknown): ValidationResult => {
  if (!isPlainObject(value)) return reject('notAnObject', 'root')
  const keyProblem = checkKeys(value, topLevelFields, '')
  if (keyProblem) return keyProblem

  if (!isOneOf(imageKinds, value.imageKind)) return reject('invalidEnumValue', 'imageKind')
  if (!isOneOf(confidenceLevels, value.confidence)) return reject('invalidEnumValue', 'confidence')

  const good = parseEnumArray(value.goodGroups, goodGroups, 'goodGroups')
  if (!good.ok) return good
  const limit = parseEnumArray(value.limitGroups, limitGroups, 'limitGroups')
  if (!limit.ok) return limit
  const drinks = parseDrinks(value.drinks)
  if (!drinks.ok) return drinks

  const output: ExtractionOutput = {
    imageKind: value.imageKind,
    goodGroups: good.value,
    limitGroups: limit.value,
    drinks: drinks.value,
    confidence: value.confidence,
  }
  const consistencyProblem = checkConsistency(output)
  if (consistencyProblem) return consistencyProblem
  return { ok: true, value: output }
}

/** Validates the raw text a vendor returned. Anything other than one JSON object is rejected. */
export const validateExtraction = (raw: string): ValidationResult => {
  if (raw.length > maxRawOutputLength) return reject('tooLarge', `${raw.length} characters`)
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return reject('invalidJson', 'output is not JSON')
  }
  return validateExtractionValue(parsed)
}

/**
 * JSON Schema handed to vendors that support structured output. It is a
 * second line of defence; validateExtraction is the one that decides.
 */
export const extractionJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: [...topLevelFields],
  properties: {
    imageKind: { type: 'string', enum: [...imageKinds] },
    goodGroups: { type: 'array', uniqueItems: true, items: { type: 'string', enum: [...goodGroups] } },
    limitGroups: { type: 'array', uniqueItems: true, items: { type: 'string', enum: [...limitGroups] } },
    drinks: {
      type: 'array',
      maxItems: maxDrinks,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [...drinkFields],
        properties: {
          kind: { type: 'string', enum: [...drinkKinds] },
          volumeMl: { type: 'integer', minimum: minDrinkVolumeMl, maximum: maxDrinkVolumeMl },
        },
      },
    },
    confidence: { type: 'string', enum: [...confidenceLevels] },
  },
} as const
