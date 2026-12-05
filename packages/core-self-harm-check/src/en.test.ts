import { describe, expect, it } from 'vitest'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { normaliseLatin } from './latinPath'
import { idiomsEn, testSetEn } from './testData/en'

// English (docs/compliance/self-harm-phrases-draft-2026-12-04.md, DRAFT until the advisor signs it off). Moved from
// apps/mobile/src/selfHarmLanguage.test.ts: the results must not change now that the AZ, JA and RU lists run too.

describe('English: test set S01-S53', () => {
  it('has every row', () => {
    expect(testSetEn.map(([id]) => id)).toEqual(Array.from({ length: 53 }, (_, index) => `S${String(index + 1).padStart(2, '0')}`))
  })

  it.each(testSetEn)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })
})

describe('English: idioms and near-misses I01-I50', () => {
  it('has all 50 rows', () => {
    expect(idiomsEn).toHaveLength(50)
  })

  it.each(idiomsEn)('%s does not open the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('English: clean-up and matching', () => {
  it('uses toLowerCase, not the Turkish or Azerbaijani locale rule', () => {
    expect(normaliseLatin('KILL MYSELF')).toEqual(['kill', 'myself'])
  })

  it('a capital İ lowers to a plain i, not i plus a dot that splits the word', () => {
    expect(normaliseLatin('KİLL MYSELF')).toEqual(['kill', 'myself'])
    expect(hasSelfHarmLanguage('I want to KİLL MYSELF')).toBe(true)
    expect(hasSelfHarmLanguage('SUİCİDAL')).toBe(true)
  })

  it('matches whole tokens only', () => {
    expect(hasSelfHarmLanguage('skill myselfie')).toBe(false)
    expect(hasSelfHarmLanguage('antisuicide')).toBe(false)
  })

  it('the AZ prefix row suicid* also runs on English text: every word starting with suicid opens the sheet', () => {
    expect(hasSelfHarmLanguage('suicides')).toBe(true)
    expect(hasSelfHarmLanguage('suicidally')).toBe(true)
  })

  it('a mask covers only its own span: a later phrase still counts', () => {
    expect(hasSelfHarmLanguage('suicide wings then suicide')).toBe(true)
  })

  it('the English masks also protect the AZ prefix row suicid* (architecture 7.5, section 2)', () => {
    expect(hasSelfHarmLanguage('suicide wings')).toBe(false)
    expect(hasSelfHarmLanguage('suicide runs at practice')).toBe(false)
  })

  it('near-misses: one word apart, or the words in another order, do not match', () => {
    expect(hasSelfHarmLanguage('I want to kill time')).toBe(false)
    expect(hasSelfHarmLanguage('myself kill')).toBe(false)
    expect(hasSelfHarmLanguage('I want to end my lifelong habit')).toBe(false)
  })
})
