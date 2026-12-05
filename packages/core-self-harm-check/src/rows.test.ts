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
  selfHarmRowsHeldAz,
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
const everyRow = [...latinRows, ...label(selfHarmRowsHeldAz, 'az'), ...japaneseRows]

/** The languages whose rows and masks may use `*`: Azerbaijani (7.5, 3 rule 2) and Russian (RU draft 2.2). */
const prefixLanguages: readonly SelfHarmListLanguage[] = ['az', 'ru']
const minimumPrefixLetters = 4

const lettersBeforeMark = (token: string): number => normaliseLatin(splitRowToken(token).text).join('').length
const breaksRuleThree = (row: SelfHarmListRow): boolean =>
  row.phrase.split(' ').some((token) => token.endsWith(prefixMark) && lettersBeforeMark(token) < minimumPrefixLetters)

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
  it.each([...latinRows, ...label(selfHarmRowsHeldAz, 'az')])('$id: * only at the end of a token, one per token, never a token on its own', (row) => {
    for (const token of row.phrase.split(' ')) {
      expect(token).toMatch(/^[^*]+\*?$/)
    }
  })

  it.each(everyRow.filter((row) => !prefixLanguages.includes(row.language)))('$id ($language) has no *', (row) => {
    expect(row.phrase).not.toContain(prefixMark)
  })

  it.each(latinRows)('$id: at least 4 letters before every *, counted after the fold', (row) => {
    expect(breaksRuleThree(row)).toBe(false)
  })

  it('the held AZ rows are exactly the draft rows that break the 4-letter rule', () => {
    expect(selfHarmRowsHeldAz.every(breaksRuleThree)).toBe(true)
    expect(selfHarmRowsHeldAz.map(({ id }) => id)).toEqual(['AM12', 'AM20', 'AM21', 'AM23', 'AM37', 'AM52', 'AM54', 'AM62', 'AM63', 'AM64', 'AM65', 'AM66', 'AM72', 'AM73', 'AM74', 'AM75', 'AM76', 'AM77'])
  })

  it('a too-short prefix such as öl* or as* is caught', () => {
    expect(breaksRuleThree({ id: 'test', phrase: 'öl*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'özümü as*' })).toBe(true)
    expect(breaksRuleThree({ id: 'test', phrase: 'öldür*' })).toBe(false)
  })
})

describe('selfHarmRowsForReview (for the collision tool only)', () => {
  const review = selfHarmRowsForReview()

  it('lists every shipped row and mask once, and none of the held rows', () => {
    expect(review.map(({ id }) => id).sort()).toEqual([...latinRows, ...japaneseRows].map(({ id }) => id).sort())
  })

  it('gives the normalised form the matcher compares', () => {
    expect(review.find(({ id }) => id === 'AM10')).toMatchObject({ language: 'az', path: 'latin', written: 'özümü öldür*', normalised: 'ozumu oldur*', copy: null })
    expect(review.find(({ id }) => id === 'JM81')).toMatchObject({ language: 'ja', path: 'japanese', normalised: 'リスカ', copy: 'A' })
    expect(review.find(({ id }) => id === 'JX01')).toMatchObject({ role: 'mask', copy: 'B' })
    expect(review.find(({ id }) => id === 'JM110')).toMatchObject({ language: 'ja', path: 'latin', normalised: 'shinitai' })
  })
})
