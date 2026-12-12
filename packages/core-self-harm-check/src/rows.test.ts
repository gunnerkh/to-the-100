import { describe, expect, it } from 'vitest'
import {
  selfHarmMasksAz,
  selfHarmMasksEn,
  selfHarmMasksJa,
  selfHarmMasksRu,
  selfHarmPhrasesAz,
  selfHarmPhrasesEn,
  selfHarmPhrasesJa,
  selfHarmPhrasesJaRomaji,
  selfHarmPhrasesRu,
} from './consts'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { normaliseLatin, prefixMark, splitRowToken } from './latinPath'
import { selfHarmRowsForReview } from './reviewRows'
import type { SelfHarmListLanguage, SelfHarmListRow } from './types'

// Checks on the lists themselves (architecture 7.5, sections 2-4). A failure here is a data error in a row.

type Labelled = SelfHarmListRow & { language: SelfHarmListLanguage }
const label = (rows: readonly SelfHarmListRow[], language: SelfHarmListLanguage): Labelled[] => rows.map((row) => ({ ...row, language }))

const latinPhrases = [...label(selfHarmPhrasesEn, 'en'), ...label(selfHarmPhrasesAz, 'az'), ...label(selfHarmPhrasesJaRomaji, 'ja'), ...label(selfHarmPhrasesRu, 'ru')]
const latinMasks = [...label(selfHarmMasksEn, 'en'), ...label(selfHarmMasksAz, 'az'), ...label(selfHarmMasksRu, 'ru')]
const latinRows = [...latinPhrases, ...latinMasks]
const japaneseRows = [...label(selfHarmPhrasesJa, 'ja'), ...label(selfHarmMasksJa, 'ja')]
const everyRow = [...latinRows, ...japaneseRows]

/** The languages whose rows and masks may use `*`: Azerbaijani (7.5, 3 rule 2) and Russian (RU draft 2.2). */
const prefixLanguages: readonly SelfHarmListLanguage[] = ['az', 'ru']
// Rule 3 as changed by architecture 7.5 section 10 (1) (RF-24): a `*` token needs at least 4 letters after the fold,
// except a token that is not first and comes only after whole words (no `*` before it), which needs at least 2. So a
// one-token row like `öl*` stays impossible, and RX02 `политическ* самоубийств*` (a long second `*`) stays legal.
const minimumLetters = 4
const minimumLettersAfterWholeWords = 2

const lettersBeforeMark = (token: string): number => normaliseLatin(splitRowToken(token).text).join('').length
const tokenBreaksRuleThree = (token: string, index: number, tokens: readonly string[]): boolean => {
  if (!token.endsWith(prefixMark)) return false
  const afterWholeWordsOnly = index > 0 && tokens.slice(0, index).every((before) => !before.endsWith(prefixMark))
  return lettersBeforeMark(token) < (afterWholeWordsOnly ? minimumLettersAfterWholeWords : minimumLetters)
}
const breaksRuleThree = (row: SelfHarmListRow): boolean => row.phrase.split(' ').some(tokenBreaksRuleThree)

describe('every list', () => {
  it('IDs are unique across all lists', () => {
    const ids = everyRow.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(latinPhrases)('$id opens the sheet on its own', (row) => {
    expect(hasSelfHarmLanguage(row.phrase.replaceAll(prefixMark, ''))).toBe(true)
  })

  it.each(selfHarmPhrasesJa)('$id opens the sheet on its own', (row) => {
    expect(hasSelfHarmLanguage(row.phrase)).toBe(true)
  })

  it.each([...latinMasks, ...japaneseRows.filter((row) => row.id.startsWith('JX'))])('$id (a mask) does not open the sheet on its own', (row) => {
    expect(hasSelfHarmLanguage(row.phrase.replaceAll(prefixMark, ''))).toBe(false)
  })
})

describe('Latin rows: each token normalises to exactly one token', () => {
  it.each(latinRows)('$id', (row) => {
    for (const token of row.phrase.split(' ')) {
      expect(normaliseLatin(splitRowToken(token).text)).toHaveLength(1)
    }
  })
})

describe('the * rules (architecture 7.5, section 3)', () => {
  it.each(latinRows)('$id: * only at the end of a token, one per token, never a token on its own', (row) => {
    for (const token of row.phrase.split(' ')) {
      expect(token).toMatch(/^[^*]+\*?$/)
    }
  })

  it.each(everyRow.filter((row) => !prefixLanguages.includes(row.language)))('$id ($language) has no *', (row) => {
    expect(row.phrase).not.toContain(prefixMark)
  })

  it.each(latinRows)('$id: rule 3 (4 letters before a *, or 2 after whole words only), counted after the fold', (row) => {
    expect(breaksRuleThree(row)).toBe(false)
  })

  it('a one-token row with a short prefix stays impossible: öl* and as* are caught', () => {
    expect(breaksRuleThree({ id: 'test', phrase: 'öl*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'as*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'öldür*' })).toBe(false)
  })

  it('a short ending after whole words is allowed; one letter, or a short ending after a * token, is not', () => {
    expect(breaksRuleThree({ id: 'test', phrase: 'özümü binadan at*' })).toBe(false)
    expect(breaksRuleThree({ id: 'test', phrase: 'canıma qıy*' })).toBe(false)
    expect(breaksRuleThree({ id: 'test', phrase: 'özümü a*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'özümü öldür* at*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'политическ* самоубийств*' })).toBe(false)
  })
})

describe('selfHarmRowsForReview (for the collision tool only)', () => {
  const review = selfHarmRowsForReview()

  it('lists every shipped row and mask once', () => {
    expect(review.map(({ id }) => id).sort()).toEqual([...latinRows, ...japaneseRows].map(({ id }) => id).sort())
  })

  it('gives the normalised form the matcher compares', () => {
    expect(review.find(({ id }) => id === 'AM10')).toMatchObject({ language: 'az', path: 'latin', written: 'özümü öldür*', normalised: 'ozumu oldur*', copy: null })
    expect(review.find(({ id }) => id === 'JM81')).toMatchObject({ language: 'ja', path: 'japanese', normalised: 'リスカ', copy: 'A' })
    expect(review.find(({ id }) => id === 'JX01')).toMatchObject({ role: 'mask', copy: 'B' })
    expect(review.find(({ id }) => id === 'JM110')).toMatchObject({ language: 'ja', path: 'latin', normalised: 'shinitai' })
  })
})
