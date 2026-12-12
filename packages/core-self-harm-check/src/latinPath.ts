import {
  selfHarmMasksAz,
  selfHarmMasksEn,
  selfHarmMasksRu,
  selfHarmPhrasesAz,
  selfHarmPhrasesEn,
  selfHarmPhrasesJaRomaji,
  selfHarmPhrasesRu,
} from './consts'
import type { SelfHarmListLanguage, SelfHarmListRow } from './types'

// The Latin path (architecture 7.5, sections 2 and 3): English, Azerbaijani, the Japanese romaji rows and Russian
// (Cyrillic letters kept as letters, Dr. Fatima's RU draft 2.1). Whole tokens in a row; a row token ending in `*`
// matches by prefix. Pure: no I/O, nothing logged, stored or sent.

export type LatinToken = { text: string; prefix: boolean }
export type LatinRow = { id: string; language: SelfHarmListLanguage; tokens: readonly LatinToken[] }

/** The only character that marks a prefix token, and only at the end of a token. */
export const prefixMark = '*'

// Step 3: `toLowerCase` turns "İ" into "i" plus a combining dot (U+0307); the dot would otherwise split the word.
const combiningDotAbove = /̇/g

/**
 * Step 4: one fixed fold table, applied to every input. Azerbaijani letters to plain Latin (Seima, AZ draft 1.2) and
 * Russian `ё` to `е` (RU draft 2.1 item 3). English and Russian rows contain none of the folded letters, so their
 * results don't change. `й` is not folded: it is a different letter from `и`.
 */
const foldTable: Readonly<Record<string, string>> = {
  'ə': 'e', // U+0259
  'ǝ': 'e', // U+01DD, "turned e", often used by mistake
  'ә': 'e', // U+04D9, Cyrillic schwa, looks the same
  'ä': 'e', // the 1991-92 spelling
  'ı': 'i', // U+0131
  'ş': 's', // U+015F
  'ș': 's', // U+0219, Romanian comma-below
  'ç': 'c',
  'ğ': 'g',
  'ö': 'o',
  'ü': 'u',
  'ё': 'е', // U+0451 to U+0435
}
const foldedLetters = new RegExp(`[${Object.keys(foldTable).join('')}]`, 'g')

// Step 5: apostrophe-like characters are deleted, so "don't", "don’t" and "dont" are one token, and `ubit'` is `ubit`.
const apostrophes = /['’‘ʼ`´′]/g
// Step 6: letters are a-z and the whole Cyrillic block U+0400-U+04FF (RU draft 2.1 item 4); everything else is a space.
const notLetterOrDigit = /[^a-z0-9Ѐ-ӿ]+/g
const sameLetterThreeOrMore = /([a-zЀ-ӿ])\1{2,}/g
// A token step 6 can never produce: a masked span becomes this one token.
const maskedToken = '#'

/** The Latin clean-up, steps 1-7. Used on the input and, once at load, on every row token. */
export const normaliseLatin = (text: string): string[] => {
  const words = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(combiningDotAbove, '')
    .replace(foldedLetters, (letter) => foldTable[letter] ?? letter)
    .replace(apostrophes, '')
    .replace(notLetterOrDigit, ' ')
    .replace(sameLetterThreeOrMore, '$1')
    .split(' ')
    .filter((word) => word.length > 0)
  // Step 7: "my self" is "myself".
  return words.reduce<string[]>((tokens, word) => {
    if (word === 'self' && tokens[tokens.length - 1] === 'my') tokens[tokens.length - 1] = 'myself'
    else tokens.push(word)
    return tokens
  }, [])
}

/** A row token as written, before clean-up: the text and whether it ends in `*`. */
export const splitRowToken = (written: string): LatinToken =>
  written.endsWith(prefixMark) ? { text: written.slice(0, -prefixMark.length), prefix: true } : { text: written, prefix: false }

// A row token is normalised on its own; a token that normalises to more than one word is a data error (unit test).
const compileToken = (written: string): LatinToken => {
  const { text, prefix } = splitRowToken(written)
  return { text: normaliseLatin(text).join(' '), prefix }
}

export const compileLatinRow = (row: SelfHarmListRow, language: SelfHarmListLanguage): LatinRow => ({
  id: row.id,
  language,
  tokens: row.phrase.split(' ').map(compileToken),
})

/** The row the way the matcher reads it, `*` kept on prefix tokens. */
export const latinRowText = (row: LatinRow): string =>
  row.tokens.map(({ text, prefix }) => (prefix ? `${text}${prefixMark}` : text)).join(' ')

const compileAll = (rows: readonly SelfHarmListRow[], language: SelfHarmListLanguage): LatinRow[] =>
  rows.map((row) => compileLatinRow(row, language))

// Every shipped list runs on every input, whatever the app language.
export const latinPhraseRows: readonly LatinRow[] = [
  ...compileAll(selfHarmPhrasesEn, 'en'),
  ...compileAll(selfHarmPhrasesAz, 'az'),
  ...compileAll(selfHarmPhrasesJaRomaji, 'ja'),
  ...compileAll(selfHarmPhrasesRu, 'ru'),
]

// The masks of every Latin list run once, longest first, before any row is checked (section 2), so the English
// `suicide wings` mask also protects the AZ row `suicid*`.
export const latinMaskRows: readonly LatinRow[] = [
  ...compileAll(selfHarmMasksEn, 'en'),
  ...compileAll(selfHarmMasksAz, 'az'),
  ...compileAll(selfHarmMasksRu, 'ru'),
].sort((a, b) => b.tokens.length - a.tokens.length)

const tokenMatches = (token: string | undefined, rowToken: LatinToken): boolean => {
  if (token === undefined) return false
  return rowToken.prefix ? token.startsWith(rowToken.text) : token === rowToken.text
}

const startsAt = (tokens: readonly string[], index: number, row: LatinRow): boolean =>
  row.tokens.every((rowToken, offset) => tokenMatches(tokens[index + offset], rowToken))

// Only the masked span is replaced; the rest of the text is still checked.
const maskSafeCompounds = (tokens: readonly string[]): string[] => {
  const masked: string[] = []
  let index = 0
  while (index < tokens.length) {
    const mask = latinMaskRows.find((row) => startsAt(tokens, index, row))
    if (mask) {
      masked.push(maskedToken)
      index += mask.tokens.length
    } else {
      masked.push(tokens[index] ?? '')
      index += 1
    }
  }
  return masked
}

/**
 * True when a Latin-path row matches the tokens as given, as whole tokens in a row (prefix tokens by prefix). Masks are
 * not applied here: `hasLatinMatch` applies them first. Tests call it directly to show a mask is needed.
 */
export const hasLatinRowMatch = (tokens: readonly string[]): boolean =>
  latinPhraseRows.some((row) => tokens.some((_, index) => startsAt(tokens, index, row)))

/** True when a Latin-path row matches after the masks have run. */
export const hasLatinMatch = (text: string): boolean => hasLatinRowMatch(maskSafeCompounds(normaliseLatin(text)))
