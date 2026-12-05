import { describe, expect, it } from 'vitest'
import { selfHarmListLanguages, selfHarmListStatuses, selfHarmListsNeedingNativeReview, selfHarmListsReleaseProblem } from './listStatus'
import { idiomsAz, testSetAz } from './testData/az'
import { idiomsEn, testSetEn } from './testData/en'
import { idiomsJa, testSetJa } from './testData/ja'
import { idiomsRu, testSetRu } from './testData/ru'
import type { SelfHarmListLanguage, SelfHarmListStatus } from './types'

// Release status per language (architecture 7.5, section 7).

const allApproved: Record<SelfHarmListLanguage, SelfHarmListStatus> = { en: 'approved', az: 'approved', ja: 'approved', ru: 'approved' }
const noneNeedingReview: Record<SelfHarmListLanguage, boolean> = { en: false, az: false, ja: false, ru: false }

describe('selfHarmListStatuses', () => {
  it('has a status for every list, and every list is a draft today', () => {
    expect(Object.keys(selfHarmListStatuses).sort()).toEqual([...selfHarmListLanguages].sort())
    expect(Object.values(selfHarmListStatuses).every((status) => status === 'draft')).toBe(true)
  })

  it('every non-English list is marked as needing a native reviewer', () => {
    expect(selfHarmListsNeedingNativeReview).toEqual({ en: false, az: true, ja: true, ru: true })
  })

  it('a list that still needs a native reviewer can never be approved', () => {
    for (const language of selfHarmListLanguages) {
      if (selfHarmListsNeedingNativeReview[language]) expect(selfHarmListStatuses[language]).toBe('draft')
    }
  })
})

describe('selfHarmListsReleaseProblem: the release check', () => {
  it('fails today, naming every draft list and every list waiting for a native reviewer', () => {
    const problem = selfHarmListsReleaseProblem()
    expect(problem).not.toBeNull()
    expect(problem).toContain('en, az, ja, ru')
    expect(problem).toContain('native reviewer: az, ja, ru')
  })

  it('fails while any one list is a draft', () => {
    for (const language of selfHarmListLanguages) {
      const problem = selfHarmListsReleaseProblem({ ...allApproved, [language]: 'draft' }, noneNeedingReview)
      expect(problem).toContain(language)
    }
  })

  it('fails while any one list still needs its native reviewer, even if marked approved', () => {
    expect(selfHarmListsReleaseProblem(allApproved, { ...noneNeedingReview, ru: true })).toContain('native reviewer: ru')
  })

  it('passes only when every list is approved and reviewed', () => {
    expect(selfHarmListsReleaseProblem(allApproved, noneNeedingReview)).toBeNull()
  })
})

describe('an approved list needs its full test sets (need-help 4.4 H2)', () => {
  const sizes: Record<SelfHarmListLanguage, { statements: number; idioms: number }> = {
    en: { statements: testSetEn.filter(([, , opens]) => opens).length, idioms: idiomsEn.length },
    az: { statements: testSetAz.filter(([, , opens]) => opens).length, idioms: idiomsAz.length },
    ja: { statements: testSetJa.filter(([, , opens]) => opens).length, idioms: idiomsJa.length },
    ru: { statements: testSetRu.filter(([, , opens]) => opens).length, idioms: idiomsRu.length },
  }

  it.each([...selfHarmListLanguages])('%s: at least 200 statements and 300 idioms once approved', (language) => {
    if (selfHarmListStatuses[language] !== 'approved') return
    expect(sizes[language].statements).toBeGreaterThanOrEqual(200)
    expect(sizes[language].idioms).toBeGreaterThanOrEqual(300)
  })
})
