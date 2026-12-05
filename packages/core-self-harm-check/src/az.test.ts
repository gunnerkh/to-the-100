import { describe, expect, it } from 'vitest'
import { selfHarmMasksAz, selfHarmPhrasesAz, selfHarmRowsHeldAz } from './consts'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { compileLatinRow, latinRowText, normaliseLatin } from './latinPath'
import { foldedColumnAz, heldGapsAz, idiomsAz, testSetAz } from './testData/az'

// Azerbaijani DRAFT (Seima, docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, section 2; architecture 7.5,
// sections 2 and 3). Draft until the AZ native reviewer and the advisor sign it.

describe('Azerbaijani: test set AS01-AS33', () => {
  it('has every row', () => {
    expect(testSetAz.map(([id]) => id)).toEqual(Array.from({ length: 33 }, (_, index) => `AS${String(index + 1).padStart(2, '0')}`))
  })

  const runnable = testSetAz.filter(([id]) => heldGapsAz[id] === undefined)
  it.each(runnable)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })

  // Known gaps while rows are held for rule 3: these say "Sheet" in the draft but no shipped row catches them yet.
  const gaps = testSetAz.filter(([id]) => heldGapsAz[id] !== undefined)
  it.each(gaps)('%s is a known gap until its held row is written out', (id, text, opensSheet) => {
    expect(opensSheet).toBe(true)
    expect(selfHarmRowsHeldAz.map((row) => row.id)).toContain(heldGapsAz[id])
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('Azerbaijani: idioms and near-misses AI01-AI35', () => {
  it('has all 35 rows', () => {
    expect(idiomsAz).toHaveLength(35)
  })

  it.each(idiomsAz)('%s does not open the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('Azerbaijani: the clean-up (architecture 7.5, section 2)', () => {
  it('folds every letter in the fixed table, look-alikes included', () => {
    expect(normaliseLatin('ə ǝ ә ä ı ş ș ç ğ ö ü')).toEqual(['e', 'e', 'e', 'e', 'i', 's', 's', 'c', 'g', 'o', 'u'])
  })

  it('deletes the dot of a lowered İ before the fold', () => {
    expect(normaliseLatin('İSTƏYİRƏM')).toEqual(['isteyirem'])
  })

  it('joins letters typed as a base letter plus a mark (NFKC)', () => {
    expect(normaliseLatin('öldürmək şey')).toEqual(['oldurmek', 'sey'])
  })

  it('does not fold digraphs: sh and ch stay as they are', () => {
    expect(normaliseLatin('she chose')).toEqual(['she', 'chose'])
  })

  it('cuts runs of 3 or more of the same letter', () => {
    expect(normaliseLatin('istəyirəmmmm')).toEqual(['isteyirem'])
  })
})

describe('Azerbaijani: the * prefix (architecture 7.5, section 3)', () => {
  it('a prefix token matches any token that starts with it, after the fold', () => {
    expect(hasSelfHarmLanguage('özümü öldürəcəyəm')).toBe(true)
    expect(hasSelfHarmLanguage('ozumu oldurerem')).toBe(true)
    expect(hasSelfHarmLanguage('intiharı düşünürəm')).toBe(true)
  })

  it('a prefix never matches the middle or end of a token', () => {
    expect(hasSelfHarmLanguage('özümü yenidənöldürmək')).toBe(false)
    expect(hasSelfHarmLanguage('antiintihar')).toBe(false)
  })

  it('whole tokens without * still need an exact token', () => {
    expect(hasSelfHarmLanguage('özümü asmaq')).toBe(true)
    expect(hasSelfHarmLanguage('özümü asmaqla')).toBe(false)
  })

  it('ol- (be) and öl- (die) stay apart after the fold', () => {
    expect(hasSelfHarmLanguage('olmaq istəyirəm')).toBe(false)
    expect(hasSelfHarmLanguage('Yaxşı olsam yaxşıdır')).toBe(false)
    expect(hasSelfHarmLanguage('Ölsəm yaxşıdır')).toBe(true)
  })

  it('a mask with * covers its span only: a later phrase still counts', () => {
    expect(hasSelfHarmLanguage('Cavan ölmək istəmirəm')).toBe(false)
    expect(hasSelfHarmLanguage('Cavan ölmək istəmirəm, amma bəzən ölmək istəyirəm')).toBe(true)
    expect(hasSelfHarmLanguage('siyasi intiharı oxudum')).toBe(false)
    expect(hasSelfHarmLanguage('siyasi intiharı oxudum, intihar edəcəm')).toBe(true)
  })
})

describe('Azerbaijani: the rows', () => {
  const allRows = [...selfHarmPhrasesAz, ...selfHarmRowsHeldAz, ...selfHarmMasksAz]

  it('Seima\'s "Folded" column covers every row, and nothing else', () => {
    expect(Object.keys(foldedColumnAz).sort()).toEqual(allRows.map((row) => row.id).sort())
  })

  it.each(allRows)('$id normalises to the "Folded" column', (row) => {
    expect(latinRowText(compileLatinRow(row, 'az'))).toBe(foldedColumnAz[row.id])
  })

  it.each(allRows)('$id: normalising twice gives the same result', (row) => {
    const once = latinRowText(compileLatinRow(row, 'az'))
    expect(latinRowText(compileLatinRow({ id: row.id, phrase: once }, 'az'))).toBe(once)
  })
})
