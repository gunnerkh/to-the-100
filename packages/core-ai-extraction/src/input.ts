import { defaultLimits, type ExtractionLimits } from './config.ts'
import { aiLogKinds, appLocales, isOneOf, type AiLogKind, type AppLocale } from './taxonomy.ts'

/**
 * The request the phone sends to `ai-extract`, and its strict parser. Only these keys are
 * accepted; anything else (Health samples, steps, sleep, user notes, ids) is refused with a
 * 400 before any vendor call, so nothing but the photo, the audio or the text can ever reach a
 * vendor (compliance 3.4, architecture 7).
 *
 *   meal_photo  exactly one `image`
 *   voice       exactly one of `transcript` (spoken on the phone) or `audio` (architecture 7.2 fallback)
 *   lab_report  exactly `labText` (OCR on the phone; the image never leaves it, architecture 7.3)
 */

export const imageMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const
export type ImageMimeType = (typeof imageMimeTypes)[number]

export const audioMimeTypes = ['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/flac'] as const
export type AudioMimeType = (typeof audioMimeTypes)[number]

export type MediaPayload<M extends string> = { mimeType: M; base64: string; bytes: number }

export type ExtractionInput =
  | { type: 'image'; image: MediaPayload<ImageMimeType> }
  | { type: 'audio'; audio: MediaPayload<AudioMimeType> }
  | { type: 'transcript'; text: string }
  | { type: 'labText'; text: string }

export type ExtractRequest = {
  kind: AiLogKind
  /** IANA name ("Europe/Berlin"); the database refuses anything else. */
  timeZone: string
  /** App language: item names come back in it (snap-confirm 8). */
  locale: AppLocale
  input: ExtractionInput
}

export type RequestProblem = { ok: false; field: string; problem: string }
export type RequestParseResult = { ok: true; value: ExtractRequest } | RequestProblem

const topLevelKeys = ['kind', 'timeZone', 'locale', 'image', 'audio', 'transcript', 'labText'] as const
const mediaKeys = ['mimeType', 'data'] as const

const problem = (field: string, text: string): RequestProblem => ({ ok: false, field, problem: text })

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/

/** Size of the decoded data, or null when the text is not canonical base64. */
export const decodedBase64Length = (text: string): number | null => {
  if (text.length === 0 || text.length % 4 !== 0 || !base64Pattern.test(text)) return null
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
  return (text.length / 4) * 3 - padding
}

const parseMedia = <M extends string>(
  value: unknown,
  field: string,
  allowedTypes: readonly M[],
  maxBytes: number,
): { ok: true; value: MediaPayload<M> } | RequestProblem => {
  if (!isPlainObject(value)) return problem(field, 'must be an object with mimeType and data')
  for (const key of Object.keys(value)) {
    if (!(mediaKeys as readonly string[]).includes(key)) return problem(`${field}.${key}`, 'is not allowed')
  }
  if (!isOneOf(allowedTypes, value.mimeType)) return problem(`${field}.mimeType`, 'is not a supported type')
  if (typeof value.data !== 'string') return problem(`${field}.data`, 'must be base64 text')
  const bytes = decodedBase64Length(value.data)
  if (bytes === null) return problem(`${field}.data`, 'must be base64 text')
  if (bytes > maxBytes) return problem(`${field}.data`, 'is too large')
  return { ok: true, value: { mimeType: value.mimeType, base64: value.data, bytes } }
}

// Control characters other than tab and newline; text input is data, and control bytes have no
// business in a meal description or a lab report.
// eslint-disable-next-line no-control-regex
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

const parseText = (value: unknown, field: string, maxChars: number): { ok: true; value: string } | RequestProblem => {
  if (typeof value !== 'string') return problem(field, 'must be text')
  const text = value.trim()
  if (text.length === 0) return problem(field, 'is empty')
  if (text.length > maxChars) return problem(field, 'is too long')
  if (controlCharacters.test(text)) return problem(field, 'contains control characters')
  return { ok: true, value: text }
}

const presentKeys = (body: Record<string, unknown>, keys: readonly string[]): string[] => keys.filter((key) => body[key] !== undefined)

const parseInput = (body: Record<string, unknown>, kind: AiLogKind, limits: ExtractionLimits): { ok: true; value: ExtractionInput } | RequestProblem => {
  const given = presentKeys(body, ['image', 'audio', 'transcript', 'labText'])
  const allowed: Record<AiLogKind, readonly string[]> = {
    meal_photo: ['image'],
    voice: ['transcript', 'audio'],
    lab_report: ['labText'],
  }
  const stray = given.find((key) => !allowed[kind].includes(key))
  if (stray) return problem(stray, `is not allowed for ${kind}`)
  if (given.length !== 1) return problem(allowed[kind].join(' or '), 'exactly one is required')
  const [key] = given

  if (key === 'image') {
    const image = parseMedia(body.image, 'image', imageMimeTypes, limits.maxImageBytes)
    return image.ok ? { ok: true, value: { type: 'image', image: image.value } } : image
  }
  if (key === 'audio') {
    const audio = parseMedia(body.audio, 'audio', audioMimeTypes, limits.maxAudioBytes)
    return audio.ok ? { ok: true, value: { type: 'audio', audio: audio.value } } : audio
  }
  if (key === 'transcript') {
    const text = parseText(body.transcript, 'transcript', limits.maxTranscriptChars)
    return text.ok ? { ok: true, value: { type: 'transcript', text: text.value } } : text
  }
  const text = parseText(body.labText, 'labText', limits.maxLabTextChars)
  return text.ok ? { ok: true, value: { type: 'labText', text: text.value } } : text
}

export const parseExtractRequest = (body: unknown, limits: ExtractionLimits = defaultLimits): RequestParseResult => {
  if (!isPlainObject(body)) return problem('body', 'must be a JSON object')
  for (const key of Object.keys(body)) {
    if (!(topLevelKeys as readonly string[]).includes(key)) return problem(key, 'is not allowed')
  }
  if (!isOneOf(aiLogKinds, body.kind)) return problem('kind', `must be one of ${aiLogKinds.join(', ')}`)
  if (typeof body.timeZone !== 'string' || body.timeZone.length === 0 || body.timeZone.length > 64) {
    return problem('timeZone', 'must be an IANA time-zone name')
  }
  if (!isOneOf(appLocales, body.locale)) return problem('locale', `must be one of ${appLocales.join(', ')}`)
  const input = parseInput(body, body.kind, limits)
  if (!input.ok) return input
  return { ok: true, value: { kind: body.kind, timeZone: body.timeZone, locale: body.locale, input: input.value } }
}
