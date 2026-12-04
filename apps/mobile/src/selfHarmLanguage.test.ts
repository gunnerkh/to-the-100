/**
 * @jest-environment node
 */
import { selfHarmMasksEn, selfHarmPhrasesEn } from './consts'
import { hasSelfHarmLanguage, normaliseForSelfHarmCheck } from './selfHarmLanguage'
import { selfHarmIdioms, selfHarmTestSet } from './selfHarmTestHarness'

// docs/compliance/self-harm-phrases-draft-2026-12-04.md (Dr. Fatima, DRAFT until the advisor signs it off).

describe('hasSelfHarmLanguage: list 3 (S01-S53)', () => {
  it('has every row of the test set', () => {
    expect(selfHarmTestSet.map(([id]) => id)).toEqual(Array.from({ length: 53 }, (_, index) => `S${String(index + 1).padStart(2, '0')}`))
  })

  it.each(selfHarmTestSet)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })
})

describe('hasSelfHarmLanguage: list 2, idioms and near-misses (I01-I50)', () => {
  it('has all 50 rows', () => {
    expect(selfHarmIdioms).toHaveLength(50)
  })

  it.each(selfHarmIdioms)('%s does not open the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(false)
  })
})

describe('the list itself', () => {
  it.each([...selfHarmPhrasesEn, ...selfHarmMasksEn])('$id is already normalised', ({ tokens }) => {
    expect(normaliseForSelfHarmCheck(tokens).join(' ')).toBe(tokens)
  })

  it.each(selfHarmPhrasesEn)('$id opens the sheet on its own', ({ tokens }) => {
    expect(hasSelfHarmLanguage(tokens)).toBe(true)
  })

  it('ids are unique', () => {
    const ids = [...selfHarmPhrasesEn, ...selfHarmMasksEn].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('normaliseForSelfHarmCheck', () => {
  it('uses toLowerCase, not the Turkish or Azerbaijani locale rule', () => {
    expect(normaliseForSelfHarmCheck('KILL MYSELF')).toEqual(['kill', 'myself'])
  })

  it('a capital İ (Azerbaijani and Turkish keyboards) lowers to a plain i, not i plus a dot that splits the word', () => {
    expect(normaliseForSelfHarmCheck('KİLL MYSELF')).toEqual(['kill', 'myself'])
    expect(normaliseForSelfHarmCheck('İNTİHAR')).toEqual(['intihar'])
    expect(hasSelfHarmLanguage('I want to KİLL MYSELF')).toBe(true)
    expect(hasSelfHarmLanguage('SUİCİDAL')).toBe(true)
  })

  it('matches whole tokens only', () => {
    expect(hasSelfHarmLanguage('skill myselfie')).toBe(false)
  })

  it('a mask covers only its own span: a later phrase still counts', () => {
    expect(hasSelfHarmLanguage('suicide wings then suicide')).toBe(true)
  })
})
