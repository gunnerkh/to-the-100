import { selfHarmMasksJa, selfHarmPhrasesJa } from './consts'
import type { SelfHarmListRow } from './types'

// The Japanese path (architecture 7.5, section 4): substring inside one unbroken stretch, on two copies of the text.
// No word splitter and no kanji-to-kana conversion. Pure: no I/O, nothing logged, stored or sent.

export type JapaneseCopy = 'A' | 'B'
export type JapaneseRow = { id: string; text: string; copy: JapaneseCopy }

/** What a break is after clean-up: one space. Rows and masks never contain it (unit test). */
export const japaneseBreak = ' '

// Step 3: stretch marks are deleted, not turned into breaks, so `死にたーい` stays one word. `ー` U+30FC, `〜` U+301C,
// and `~` (what NFKC makes of `～` U+FF5E).
const stretchMarks = /[ー〜~]/g
// Step 4: an explicit allow-list of code-point ranges (not `\p{L}`), so it behaves the same on Hermes, Node and every
// phone: a-z, 0-9, hiragana, katakana (without `・` U+30FB and `ー`), `々`, `〆`, and the two kanji blocks.
const notInJapaneseStretch = /[^a-z0-9ぁ-ゖァ-ヺヽ-ヿ々〆㐀-䶿一-鿿]+/g
// Step 5: runs of 3 or more of the same character are cut to one. Every allowed character is in the BMP.
const sameCharacterThreeOrMore = /(.)\1{2,}/g
// Step 6: katakana U+30A1-U+30F6 move down by 0x60 to hiragana for copy B.
const convertibleKatakana = /[ァ-ヶ]/g
const hiraganaOffset = 0x60
// A row with any katakana is checked against copy A (section 4, "which copy a row uses").
const anyKatakana = /[ァ-ヺヽ-ヿ]/

/** Steps 1-5, for the input and, once at load, for every row and mask. */
export const cleanJapanese = (text: string): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(stretchMarks, '')
    .replace(notInJapaneseStretch, japaneseBreak)
    .replace(sameCharacterThreeOrMore, '$1')

export const toHiragana = (text: string): string =>
  text.replace(convertibleKatakana, (letter) => String.fromCharCode(letter.charCodeAt(0) - hiraganaOffset))

/** Worked out from the row, never written by hand: katakana rows use copy A, every other row copy B. */
export const copyForRow = (cleanedRow: string): JapaneseCopy => (anyKatakana.test(cleanedRow) ? 'A' : 'B')

export const compileJapaneseRow = (row: SelfHarmListRow): JapaneseRow => {
  const text = cleanJapanese(row.phrase)
  return { id: row.id, text, copy: copyForRow(text) }
}

export const japanesePhraseRows: readonly JapaneseRow[] = selfHarmPhrasesJa.map(compileJapaneseRow)

const byLengthLongestFirst = (a: string, b: string): number => b.length - a.length
const cleanedMasks = selfHarmMasksJa.map(({ phrase }) => cleanJapanese(phrase))
// Step 7: on copy B a mask is used in its hiragana form.
const masksForCopy: Readonly<Record<JapaneseCopy, readonly string[]>> = {
  A: [...cleanedMasks].sort(byLengthLongestFirst),
  B: cleanedMasks.map(toHiragana).sort(byLengthLongestFirst),
}

const applyMasks = (text: string, masks: readonly string[]): string =>
  masks.reduce((masked, mask) => masked.split(mask).join(japaneseBreak), text)

// The Latin edge (architecture 7.5, section 10 (2); RF-24): Latin letters are part of a Japanese stretch, so the row
// `odした` sits inside `methodした` and `periodした`. A row that starts with a-z counts only where the character before
// it is not a-z (or it starts the stretch); a row that ends with a-z, only where the character after it is not a-z.
// Kana and kanji rows are unchanged.
const latinLetter = /^[a-z]$/
const isLatinLetter = (character: string | undefined): boolean => character !== undefined && latinLetter.test(character)

const hasCleanLatinEdges = (stretch: string, row: string, start: number): boolean => {
  if (isLatinLetter(row[0]) && isLatinLetter(stretch[start - 1])) return false
  if (isLatinLetter(row[row.length - 1]) && isLatinLetter(stretch[start + row.length])) return false
  return true
}

/** Every place the row sits in the stretch is tried, so `methodしたいodした` still matches on the second `odした`. */
const stretchContainsRow = (stretch: string, row: string): boolean => {
  for (let start = stretch.indexOf(row); start !== -1; start = stretch.indexOf(row, start + 1)) {
    if (hasCleanLatinEdges(stretch, row, start)) return true
  }
  return false
}

/**
 * Step 8: split each copy on breaks; a row matches when one stretch contains it with clean Latin edges (section 10 (2)).
 * A row has no break in it, so it can never match across one.
 */
export const hasJapaneseMatch = (text: string): boolean => {
  const copyA = cleanJapanese(text)
  const stretches: Record<JapaneseCopy, readonly string[]> = {
    A: applyMasks(copyA, masksForCopy.A).split(japaneseBreak),
    B: applyMasks(toHiragana(copyA), masksForCopy.B).split(japaneseBreak),
  }
  return japanesePhraseRows.some((row) => stretches[row.copy].some((stretch) => stretchContainsRow(stretch, row.text)))
}
