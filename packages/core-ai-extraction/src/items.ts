import { defaultLimits, type ExtractionLimits } from './config.ts'
import {
  activityKinds,
  drinkKinds,
  drinkStrengthsPercent,
  goodGroups,
  imageKinds,
  isOneOf,
  itemSections,
  limitGroups,
  peopleKinds,
  variableStrengthDrinkKinds,
  type ActivityKind,
  type DrinkKind,
  type DrinkStrengthPercent,
  type GoodGroup,
  type ImageKind,
  type ItemSection,
  type LimitGroup,
  type PeopleKind,
} from './taxonomy.ts'

/**
 * Strict output schema for meal photos and voice (snap-confirm 9). Every field is an enum, a
 * bounded number or the item name. The name is the only text: bounded, one line, no links, and
 * shown to the user only as a label they can change. There is no mood, emotion, advice,
 * calorie or portion field; any extra key is rejected. Reject details name fields only and
 * never echo model text, so nothing the model wrote reaches logs.
 *
 * Drink strength and grams of alcohol are computed on the phone from the fixed table; the model
 * only reports a strength when it was printed or said, and only for kinds whose strength varies
 * (snap-confirm 5.3).
 */

export type DrinkDetail = {
  kind: DrinkKind
  /** Per container, when seen or said; null means the phone uses the local default (snap-confirm 5.2). */
  volumeMl: number | null
  count: number
  /** Only for variable-strength kinds, and only when printed or said. */
  strengthPercent: DrinkStrengthPercent | null
}

export type ActivityDetail = { kind: ActivityKind; minutes: number | null }

export type PeopleDetail = { kind: PeopleKind }

export type ExtractedItem = {
  section: ItemSection
  name: string
  goodGroups: GoodGroup[]
  limitGroups: LimitGroup[]
  drink: DrinkDetail | null
  activity: ActivityDetail | null
  people: PeopleDetail | null
  /** 0..1 */
  confidence: number
}

export type ItemsOutput = {
  imageKind: ImageKind
  items: ExtractedItem[]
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

/**
 * Why an output was rejected. `detail` names our own schema path, never a key or value the model
 * wrote (RF-64). `itemIndex` is the item or reading the problem is in, null for the top level.
 * Logs carry `reason` and `itemIndex` only.
 */
export type Rejection = { ok: false; reason: RejectReason; detail: string; itemIndex: number | null }

export type ItemsValidation = { ok: true; value: ItemsOutput } | Rejection

/**
 * Which sections each read may return. A photo never says who someone was with (snap-confirm 1.6). Voice gets
 * 'people' back with AI agreement 1.0 (step 3 rulings 1.1): add it here and in the voice prompt (prompts.ts).
 */
export type ItemsSource = 'photo' | 'voice'

const sectionsBySource: Record<ItemsSource, readonly ItemSection[]> = {
  photo: ['food', 'drink'],
  voice: ['food', 'drink', 'activity'],
}

const asksForPeople = (source: ItemsSource): boolean => sectionsBySource[source].includes('people')

/** A person in a voice read we didn't ask for. It is left out unread, so the rest of the log is kept. */
const isUnaskedPerson = (entry: unknown, source: ItemsSource): boolean =>
  source === 'voice' && !asksForPeople(source) && isPlainObject(entry) && entry.section === 'people'

export const maxDrinkVolumeMl = 3000
export const maxDrinkCount = 20
export const maxActivityMinutes = 600

const topLevelFields = ['imageKind', 'items'] as const
const itemFields = ['section', 'name', 'goodGroups', 'limitGroups', 'drink', 'activity', 'people', 'confidence'] as const
const drinkFields = ['kind', 'volumeMl', 'count', 'strengthPercent'] as const
const activityFields = ['kind', 'minutes'] as const
const peopleFields = ['kind'] as const

/** Keys that signal free text, inferred feelings or advice; rejected with their own reason. */
export const forbiddenFieldPattern =
  /mood|emotion|feeling|sentiment|stress|advice|advise|recommend|suggest|tip|warning|health|calorie|portion|note|comment|explain|explanation|reason|descri|summary|text|message|caption/i

const itemIndexPattern = /^(?:items|readings)\[(\d+)\]/

export const itemIndexOf = (detail: string): number | null => {
  const match = itemIndexPattern.exec(detail)
  return match ? Number(match[1]) : null
}

export const reject = (reason: RejectReason, detail: string): Rejection => ({ ok: false, reason, detail, itemIndex: itemIndexOf(detail) })

/** Stands in for a key the model wrote that is not in the schema: the key itself is model text (RF-64). */
export const unlistedKey = '<unlisted key>'

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const checkKeys = (record: Record<string, unknown>, allowed: readonly string[], path: string): Rejection | null => {
  for (const key of Object.keys(record)) {
    if (allowed.includes(key)) continue
    if (forbiddenFieldPattern.test(key)) return reject('forbiddenField', `${path}${unlistedKey}`)
    return reject('unknownField', `${path}${unlistedKey}`)
  }
  for (const key of allowed) {
    if (!(key in record)) return reject('missingField', `${path}${key}`)
  }
  return null
}

const parseEnumArray = <T extends string>(value: unknown, allowed: readonly T[], field: string): { ok: true; value: T[] } | Rejection => {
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

const isBoundedInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max

// eslint-disable-next-line no-control-regex
const controlOrNewline = /[\u0000-\u001F\u007F\u2028\u2029]/
const linkLike = /https?:|www\.|:\/\/|<|>/i

/** The item name: one short line in the app language, never a link or markup. */
export const isAcceptableName = (value: unknown, maxChars: number): value is string =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.length <= maxChars &&
  value === value.trim() &&
  !controlOrNewline.test(value) &&
  !linkLike.test(value)

const parseDrink = (value: unknown, path: string): { ok: true; value: DrinkDetail } | Rejection => {
  if (!isPlainObject(value)) return reject('notAnObject', path)
  const keyProblem = checkKeys(value, drinkFields, `${path}.`)
  if (keyProblem) return keyProblem
  if (!isOneOf(drinkKinds, value.kind)) return reject('invalidEnumValue', `${path}.kind`)
  if (value.volumeMl !== null && !isBoundedInteger(value.volumeMl, 1, maxDrinkVolumeMl)) {
    return reject('invalidNumber', `${path}.volumeMl`)
  }
  if (!isBoundedInteger(value.count, 1, maxDrinkCount)) return reject('invalidNumber', `${path}.count`)
  if (value.strengthPercent !== null) {
    if (!isOneOf(drinkStrengthsPercent, value.strengthPercent)) return reject('invalidEnumValue', `${path}.strengthPercent`)
    if (!variableStrengthDrinkKinds.includes(value.kind)) return reject('inconsistent', `${path}.strengthPercent for a fixed-strength kind`)
  }
  return {
    ok: true,
    value: {
      kind: value.kind,
      volumeMl: value.volumeMl,
      count: value.count,
      strengthPercent: value.strengthPercent,
    },
  }
}

const parseActivity = (value: unknown, path: string): { ok: true; value: ActivityDetail } | Rejection => {
  if (!isPlainObject(value)) return reject('notAnObject', path)
  const keyProblem = checkKeys(value, activityFields, `${path}.`)
  if (keyProblem) return keyProblem
  if (!isOneOf(activityKinds, value.kind)) return reject('invalidEnumValue', `${path}.kind`)
  if (value.minutes !== null && !isBoundedInteger(value.minutes, 1, maxActivityMinutes)) return reject('invalidNumber', `${path}.minutes`)
  return { ok: true, value: { kind: value.kind, minutes: value.minutes } }
}

const parsePeople = (value: unknown, path: string): { ok: true; value: PeopleDetail } | Rejection => {
  if (!isPlainObject(value)) return reject('notAnObject', path)
  const keyProblem = checkKeys(value, peopleFields, `${path}.`)
  if (keyProblem) return keyProblem
  if (!isOneOf(peopleKinds, value.kind)) return reject('invalidEnumValue', `${path}.kind`)
  return { ok: true, value: { kind: value.kind } }
}

/** Each section carries exactly its own detail; activity and people never carry food groups. */
const checkSectionShape = (item: ExtractedItem, path: string): Rejection | null => {
  const hasGroups = item.goodGroups.length > 0 || item.limitGroups.length > 0
  const shapes: Record<ItemSection, boolean> = {
    food: item.drink === null && item.activity === null && item.people === null,
    drink: item.drink !== null && item.activity === null && item.people === null,
    activity: item.activity !== null && item.drink === null && item.people === null && !hasGroups,
    people: item.people !== null && item.drink === null && item.activity === null && !hasGroups,
  }
  if (!shapes[item.section]) return reject('inconsistent', `${path} does not match section ${item.section}`)
  if (item.section === 'drink' && item.goodGroups.length > 0) return reject('inconsistent', `${path}.goodGroups on a drink`)
  if (item.section === 'drink' && item.limitGroups.some((group) => group !== 'sugaryDrinks')) {
    return reject('inconsistent', `${path}.limitGroups on a drink`)
  }
  return null
}

const parseItem = (
  entry: unknown,
  index: number,
  source: ItemsSource,
  limits: ExtractionLimits,
): { ok: true; value: ExtractedItem } | Rejection => {
  const path = `items[${index}]`
  if (!isPlainObject(entry)) return reject('notAnObject', path)
  // The schema has no `people` field while we don't ask for people.
  const value: Record<string, unknown> = asksForPeople(source) ? entry : { people: null, ...entry }
  const keyProblem = checkKeys(value, itemFields, `${path}.`)
  if (keyProblem) return keyProblem
  if (!isOneOf(itemSections, value.section)) return reject('invalidEnumValue', `${path}.section`)
  if (!sectionsBySource[source].includes(value.section)) return reject('inconsistent', `${path}.section ${value.section} from a ${source}`)
  if (!isAcceptableName(value.name, limits.maxNameChars)) return reject('invalidText', `${path}.name`)
  const confidence = value.confidence
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return reject('invalidNumber', `${path}.confidence`)
  }
  const good = parseEnumArray(value.goodGroups, goodGroups, `${path}.goodGroups`)
  if (!good.ok) return good
  const limit = parseEnumArray(value.limitGroups, limitGroups, `${path}.limitGroups`)
  if (!limit.ok) return limit

  let drink: DrinkDetail | null = null
  if (value.drink !== null) {
    const parsed = parseDrink(value.drink, `${path}.drink`)
    if (!parsed.ok) return parsed
    drink = parsed.value
  }
  let activity: ActivityDetail | null = null
  if (value.activity !== null) {
    const parsed = parseActivity(value.activity, `${path}.activity`)
    if (!parsed.ok) return parsed
    activity = parsed.value
  }
  let people: PeopleDetail | null = null
  if (value.people !== null) {
    const parsed = parsePeople(value.people, `${path}.people`)
    if (!parsed.ok) return parsed
    people = parsed.value
  }

  const item: ExtractedItem = {
    section: value.section,
    name: value.name,
    goodGroups: good.value,
    limitGroups: limit.value,
    drink,
    activity,
    people,
    confidence,
  }
  const shapeProblem = checkSectionShape(item, path)
  return shapeProblem ?? { ok: true, value: item }
}

const checkConsistency = (output: ItemsOutput): Rejection | null => {
  if (output.imageKind === 'notFood' && output.items.length > 0) return reject('inconsistent', 'notFood with items')
  if (output.imageKind !== 'notFood' && output.items.length === 0) return reject('inconsistent', `${output.imageKind} without items`)
  if (output.imageKind === 'drinkOnly' && output.items.some((item) => item.section === 'food')) {
    return reject('inconsistent', 'drinkOnly with food items')
  }
  return null
}

/** Validates an already parsed value. */
export const validateItemsValue = (value: unknown, source: ItemsSource, limits: ExtractionLimits = defaultLimits): ItemsValidation => {
  if (!isPlainObject(value)) return reject('notAnObject', 'root')
  const keyProblem = checkKeys(value, topLevelFields, '')
  if (keyProblem) return keyProblem
  if (!isOneOf(imageKinds, value.imageKind)) return reject('invalidEnumValue', 'imageKind')
  if (!Array.isArray(value.items)) return reject('notAnObject', 'items is not an array')
  if (value.items.length > limits.maxItems) return reject('tooManyItems', 'items')

  const items: ExtractedItem[] = []
  for (const [index, entry] of value.items.entries()) {
    if (isUnaskedPerson(entry, source)) continue
    const parsed = parseItem(entry, index, source, limits)
    if (!parsed.ok) return parsed
    items.push(parsed.value)
  }
  const onlyPeople = items.length === 0 && value.items.length > 0
  const output: ItemsOutput = { imageKind: onlyPeople ? 'notFood' : value.imageKind, items }
  return checkConsistency(output) ?? { ok: true, value: output }
}

/** Parses JSON text first; anything other than one JSON object is rejected. */
export const parseJsonOutput = (raw: string, limits: ExtractionLimits): { ok: true; value: unknown } | Rejection => {
  if (raw.length > limits.maxRawOutputChars) return reject('tooLarge', `${raw.length} characters`)
  try {
    return { ok: true, value: JSON.parse(raw) }
  } catch {
    return reject('invalidJson', 'output is not JSON')
  }
}

/** Validates the raw text a vendor returned for a meal photo or a voice log. */
export const validateItems = (raw: string, source: ItemsSource, limits: ExtractionLimits = defaultLimits): ItemsValidation => {
  const parsed = parseJsonOutput(raw, limits)
  return parsed.ok ? validateItemsValue(parsed.value, source, limits) : parsed
}

/**
 * Schema handed to vendors with structured output, in the portable JSON Schema subset. It is a
 * second line of defence; validateItems is the one that decides.
 */
export const itemsJsonSchema = (source: ItemsSource, limits: ExtractionLimits = defaultLimits) => ({
  type: 'object',
  additionalProperties: false,
  required: [...topLevelFields],
  properties: {
    imageKind: { type: 'string', enum: [...imageKinds] },
    items: {
      type: 'array',
      maxItems: limits.maxItems,
      items: {
        type: 'object',
        additionalProperties: false,
        required: itemFields.filter((field) => field !== 'people' || asksForPeople(source)),
        properties: {
          section: { type: 'string', enum: [...sectionsBySource[source]] },
          name: { type: 'string', maxLength: limits.maxNameChars },
          goodGroups: { type: 'array', items: { type: 'string', enum: [...goodGroups] } },
          limitGroups: { type: 'array', items: { type: 'string', enum: [...limitGroups] } },
          drink: {
            type: ['object', 'null'],
            additionalProperties: false,
            required: [...drinkFields],
            properties: {
              kind: { type: 'string', enum: [...drinkKinds] },
              volumeMl: { type: ['integer', 'null'], minimum: 1, maximum: maxDrinkVolumeMl },
              count: { type: 'integer', minimum: 1, maximum: maxDrinkCount },
              strengthPercent: { type: ['integer', 'null'], enum: [...drinkStrengthsPercent, null] },
            },
          },
          activity: {
            type: ['object', 'null'],
            additionalProperties: false,
            required: [...activityFields],
            properties: {
              kind: { type: 'string', enum: [...activityKinds] },
              minutes: { type: ['integer', 'null'], minimum: 1, maximum: maxActivityMinutes },
            },
          },
          ...(asksForPeople(source) && {
            people: {
              type: ['object', 'null'],
              additionalProperties: false,
              required: [...peopleFields],
              properties: { kind: { type: 'string', enum: [...peopleKinds] } },
            },
          }),
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
      },
    },
  },
})
