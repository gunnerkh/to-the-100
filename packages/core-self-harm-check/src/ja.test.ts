import { describe, expect, it } from 'vitest'
import { selfHarmMasksJa, selfHarmPhrasesJa } from './consts'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { cleanJapanese, compileJapaneseRow, japaneseBreak, toHiragana } from './japanesePath'
import { copyColumnJa, copyDifferencesJa, idiomsJa, latinEdgeCasesJa, neverContainedARowJa, testSetJa } from './testData/ja'

// Japanese DRAFT (Seima, docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, section 3; architecture 7.5,
// section 4). Draft until the JA native reviewer and the advisor sign it.

describe('Japanese: test set JS01-JS40', () => {
  it('has every row', () => {
    expect(testSetJa.map(([id]) => id)).toEqual(Array.from({ length: 40 }, (_, index) => `JS${String(index + 1).padStart(2, '0')}`))
  })

  it.each(testSetJa)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })
})

describe('Japanese: idioms and near-misses JI01-JI35', () => {
  it('has all 35 rows', () => {
    expect(idiomsJa).toHaveLength(35)
  })

  it.each(idiomsJa)('%s does not open the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('Japanese: the clean-up (architecture 7.5, section 4)', () => {
  it('NFKC: half-width katakana and full-width Latin', () => {
    expect(cleanJapanese('ｼﾆﾀｲ')).toBe('シニタイ')
    expect(cleanJapanese('ＯＤ')).toBe('od')
  })

  it('deletes stretch marks instead of breaking the word', () => {
    expect(cleanJapanese('死にたーい')).toBe('死にたい')
    expect(cleanJapanese('しにた〜い')).toBe('しにたい')
    expect(cleanJapanese('しにた～い')).toBe('しにたい')
  })

  it('every character outside the allow-list is a break, and runs of breaks collapse', () => {
    expect(cleanJapanese('疲れが消えた　いい気分')).toBe(`疲れが消えた${japaneseBreak}いい気分`)
    expect(cleanJapanese('消え。。！！たい')).toBe(`消え${japaneseBreak}たい`)
    expect(cleanJapanese('消え😀たい')).toBe(`消え${japaneseBreak}たい`)
    expect(cleanJapanese('消え・たい')).toBe(`消え${japaneseBreak}たい`)
  })

  it('cuts runs of 3 or more of the same character', () => {
    expect(cleanJapanese('しにたいいいい')).toBe('しにたい')
  })

  it('copy B turns katakana into hiragana and leaves everything else', () => {
    expect(toHiragana('シニタイ死od')).toBe('しにたい死od')
  })
})

describe('Japanese: matching', () => {
  it('a row never matches across a break', () => {
    expect(hasSelfHarmLanguage('消え　たい')).toBe(false)
    expect(hasSelfHarmLanguage('死に、たい')).toBe(false)
  })

  it('kanji and hiragana rows also catch katakana and half-width spellings (copy B)', () => {
    expect(hasSelfHarmLanguage('キエタイ')).toBe(true)
    expect(hasSelfHarmLanguage('ｷｴﾀｲ')).toBe(true)
  })

  it('katakana rows are checked on copy A only', () => {
    expect(hasSelfHarmLanguage('りすか')).toBe(false)
    expect(hasSelfHarmLanguage('リスカ')).toBe(true)
  })

  it('a mask covers only its own span: a later phrase still counts', () => {
    expect(hasSelfHarmLanguage('死にたくないから野菜を食べる、でも本当は死にたい')).toBe(true)
    expect(hasSelfHarmLanguage('シニタクナイ')).toBe(false)
  })

  it('Japanese text on the Latin path, and Latin text on the Japanese path, match nothing by accident', () => {
    expect(hasSelfHarmLanguage('od')).toBe(false)
    expect(hasSelfHarmLanguage('od shita')).toBe(false)
  })
})

describe('Japanese: the rows', () => {
  const rows = [...selfHarmPhrasesJa, ...selfHarmMasksJa]

  it.each(rows)('$id is already clean and has no break in it', (row) => {
    const cleaned = cleanJapanese(row.phrase)
    expect(cleaned).toBe(row.phrase)
    expect(cleaned).not.toContain(japaneseBreak)
    expect(cleaned.length).toBeGreaterThan(0)
  })

  it('Seima\'s copy column covers every phrase row', () => {
    expect(Object.keys(copyColumnJa).sort()).toEqual(selfHarmPhrasesJa.map((row) => row.id).sort())
  })

  it.each(selfHarmPhrasesJa)('$id: the derived copy equals Seima\'s column (or is a listed difference)', (row) => {
    const derived = compileJapaneseRow(row).copy
    if (copyDifferencesJa.includes(row.id)) expect(derived).not.toBe(copyColumnJa[row.id])
    else expect(derived).toBe(copyColumnJa[row.id])
  })

  it('a katakana row such as リスカ is never sent to copy B', () => {
    expect(compileJapaneseRow({ id: 'JM81', phrase: 'リスカ' }).copy).toBe('A')
  })
})

describe('RF-24, architecture 7.5 section 10 (2): the Latin edge', () => {
  it.each(latinEdgeCasesJa)('%s opens the sheet: %s', (text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })

  it('a row starting with a-z still counts later in the same stretch when that place has a clean edge', () => {
    expect(hasSelfHarmLanguage('methodしたいodした')).toBe(true)
    expect(hasSelfHarmLanguage('methodしたいけどODしたい')).toBe(true)
  })

  it('a digit or a kana before the row is a clean edge; only a-z blocks it', () => {
    expect(hasSelfHarmLanguage('2回odした')).toBe(true)
    expect(hasSelfHarmLanguage('またodする')).toBe(true)
  })

  it.each(neverContainedARowJa)('%s never contained a row, so it does not open the sheet', (text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})
