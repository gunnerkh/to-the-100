import { describe, expect, it } from 'vitest'
import { selfHarmMasksRu, selfHarmPhrasesRu } from './consts'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { compileLatinRow, latinRowText, normaliseLatin } from './latinPath'
import { idiomsRu, testSetRu } from './testData/ru'

// Russian DRAFT (Dr. Fatima, docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md, PR #205). Draft until a native
// Russian reviewer and the advisor sign it.

describe('Russian: test set RS01-RS48', () => {
  it('has every row', () => {
    expect(testSetRu.map(([id]) => id)).toEqual(Array.from({ length: 48 }, (_, index) => `RS${String(index + 1).padStart(2, '0')}`))
  })

  it.each(testSetRu)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })

  it('RS09 really types ё as е plus U+0308, and RS48 really has a Latin e', () => {
    const byId = new Map(testSetRu.map(([id, text]) => [id, text]))
    expect(byId.get('RS09')).toContain('ё')
    expect(byId.get('RS48')).toMatch(/[Ѐ-ӿ]e[Ѐ-ӿ]/)
  })
})

describe('Russian: idioms and near-misses RI01-RI25', () => {
  it('has all 25 rows', () => {
    expect(idiomsRu).toHaveLength(25)
  })

  it.each(idiomsRu)('%s does not open the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('Russian: the clean-up (RU draft 2.1)', () => {
  it('keeps the whole Cyrillic block U+0400-U+04FF as letters, ь and ъ included', () => {
    expect(normaliseLatin('Объявление, жизнь')).toEqual(['объявление', 'жизнь'])
    expect(normaliseLatin('Україна ўсё ђак')).toEqual(['україна', 'ўсе', 'ђак'])
  })

  it('folds ё to е, upper and lower case, composed or typed as е plus a mark', () => {
    expect(normaliseLatin('Ёлка ёж')).toEqual(['елка', 'еж'])
    expect(normaliseLatin('ёж')).toEqual(['еж'])
  })

  it('does not fold й to и', () => {
    expect(normaliseLatin('мой мои')).toEqual(['мой', 'мои'])
    expect(normaliseLatin('й')).toEqual(['й'])
  })

  it('dashes are spaces, apostrophes are deleted, long runs of one letter are cut', () => {
    expect(normaliseLatin('селф-харм — ubit\'')).toEqual(['селф', 'харм', 'ubit'])
    expect(normaliseLatin('хочууууу')).toEqual(['хочу'])
  })

  it('does no look-alike mapping: a Latin e inside a Russian word stays a different token (RQ7)', () => {
    expect(normaliseLatin('умерeть')).toEqual(['умерeть'])
  })
})

describe('Russian: the * prefix, rows and masks', () => {
  it('a prefix row matches every ending, but not the middle of a word', () => {
    expect(hasSelfHarmLanguage('суицидальные мысли')).toBe(true)
    expect(hasSelfHarmLanguage('самоубийства')).toBe(true)
    expect(hasSelfHarmLanguage('самоповреждение')).toBe(true)
    expect(hasSelfHarmLanguage('антисуицидальный')).toBe(false)
  })

  it('masks with * cover their span only (RX02, RX03)', () => {
    expect(hasSelfHarmLanguage('Это карьерное самоубийство')).toBe(false)
    expect(hasSelfHarmLanguage('политическим самоубийством')).toBe(false)
    expect(hasSelfHarmLanguage('Это карьерное самоубийство, а я думаю о самоубийстве')).toBe(true)
  })

  it('near-misses: word order and inserted words matter, full forms only', () => {
    expect(hasSelfHarmLanguage('Хочу умирать')).toBe(false)
    expect(hasSelfHarmLanguage('убить время до обеда')).toBe(false)
    expect(hasSelfHarmLanguage('Повесить картину')).toBe(false)
    expect(hasSelfHarmLanguage('Выбросить из окна мусор')).toBe(false)
    expect(hasSelfHarmLanguage('хочу очень умереть')).toBe(false)
  })

  it.each([...selfHarmPhrasesRu, ...selfHarmMasksRu])('$id is already normalised (no ё, lower case, single spaces)', (row) => {
    expect(latinRowText(compileLatinRow(row, 'ru'))).toBe(row.phrase)
    expect(row.phrase).not.toMatch(/ё/)
  })
})
