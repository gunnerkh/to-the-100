import { describe, expect, it } from 'vitest'
import { provisionalMasksAz, selfHarmMasksAz, selfHarmPhrasesAz } from './consts'
import { hasSelfHarmLanguage } from './hasSelfHarmLanguage'
import { compileLatinRow, hasLatinRowMatch, latinRowText, normaliseLatin } from './latinPath'
import { selfHarmListStatuses, selfHarmListsNeedingNativeReview } from './listStatus'
import { foldedColumnAz, idiomsAz, provisionalMaskCasesAz, shortEndingRowFormsAz, testSetAz } from './testData/az'

// Azerbaijani DRAFT (Seima, docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, section 2; architecture 7.5,
// sections 2 and 3). Draft until the AZ native reviewer and the advisor sign it.

describe('Azerbaijani: test set AS01-AS43', () => {
  it('has every row', () => {
    expect(testSetAz.map(([id]) => id)).toEqual(Array.from({ length: 43 }, (_, index) => `AS${String(index + 1).padStart(2, '0')}`))
  })

  // AS12, AS13 and AS27 were known gaps while their rows were held (RF-24); they now run as written.
  it.each(testSetAz)('%s', (_id, text, opensSheet) => {
    expect(hasSelfHarmLanguage(text)).toBe(opensSheet)
  })
})

describe('Azerbaijani: idioms and near-misses AI01-AI41', () => {
  it('has all 41 rows', () => {
    expect(idiomsAz).toHaveLength(41)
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
  const allRows = [...selfHarmPhrasesAz, ...selfHarmMasksAz]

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

describe('RF-24, architecture 7.5 section 10 (1): the 18 short-ending rows are live', () => {
  const shortEndingIds = ['AM12', 'AM20', 'AM21', 'AM23', 'AM37', 'AM52', 'AM54', 'AM62', 'AM63', 'AM64', 'AM65', 'AM66', 'AM72', 'AM73', 'AM74', 'AM75', 'AM76', 'AM77']

  it('all 18 are in the shipped list, and the test set has one form for each', () => {
    const shipped = selfHarmPhrasesAz.map(({ id }) => id)
    expect(shortEndingIds.filter((id) => !shipped.includes(id))).toEqual([])
    expect(shortEndingRowFormsAz.map(([id]) => id)).toEqual(shortEndingIds)
  })

  it.each(shortEndingRowFormsAz)('%s: "%s" opens the sheet', (_id, text) => {
    expect(hasSelfHarmLanguage(text)).toBe(true)
  })

  it('a short ending only counts right after its whole-word anchor', () => {
    expect(hasSelfHarmLanguage('Özümü binadan atacam')).toBe(true)
    expect(hasSelfHarmLanguage('Özümü 9-cu mərtəbədən atacam')).toBe(false)
    expect(hasSelfHarmLanguage('Atacam özümü binadan')).toBe(false)
    expect(hasSelfHarmLanguage('Bu iş həyatıma son dərəcə təsir etdi')).toBe(false)
  })
})

describe('RF-24: the PROVISIONAL masks AX05-AX15 (until the AZ native reviewer confirms)', () => {
  it('every provisional mask is shipped, marked provisional, and has a case', () => {
    const shipped = selfHarmMasksAz.map(({ id }) => id)
    expect(provisionalMaskCasesAz.map(([id]) => id).filter((id) => !shipped.includes(id))).toEqual([])
    expect(provisionalMaskCasesAz.map(([id]) => id)).toEqual(provisionalMasksAz)
  })

  it('stay provisional until the AZ native reviewer confirms them: the list cannot leave native review or be approved with any left', () => {
    if (provisionalMasksAz.length > 0) {
      expect(selfHarmListsNeedingNativeReview.az).toBe(true)
      expect(selfHarmListStatuses.az).toBe('draft')
    }
  })

  it.each(provisionalMaskCasesAz)('%s hides "%s"', (_id, hidden) => {
    expect(hasSelfHarmLanguage(hidden)).toBe(false)
  })

  it.each(provisionalMaskCasesAz)('%s is needed: "%s" opens the sheet with masks off', (_id, hidden) => {
    expect(hasLatinRowMatch(normaliseLatin(hidden))).toBe(true)
  })

  it.each(provisionalMaskCasesAz)('%s covers its span only: "%s, %s" opens the sheet because of the real phrase', (_id, hidden, realPhrase) => {
    expect(hasSelfHarmLanguage(hidden)).toBe(false)
    expect(hasSelfHarmLanguage(realPhrase)).toBe(true)
    expect(hasSelfHarmLanguage(`${hidden}, ${realPhrase}`)).toBe(true)
  })

  it('a pain mask never hides a real cut with a sharp knife (Dr. Fatima, #269)', () => {
    expect(hasSelfHarmLanguage('Qollarımı kəskin bıçaqla kəsdim')).toBe(true)
    expect(hasSelfHarmLanguage('Biləyimi kəskin bıçaqla kəsdim')).toBe(true)
    expect(hasSelfHarmLanguage('Qollarımı kəskin bir bıçaqla kəsdim')).toBe(true)
  })

  it('no mask names a person: "-siz yaşamağın" with a person still opens the sheet', () => {
    for (const text of ['Sənsiz yaşamağın mənası yoxdur', 'Onsuz yaşamağın mənası yoxdur', 'Ailəsiz yaşamağın heç bir mənası yoxdur']) {
      expect(hasSelfHarmLanguage(text)).toBe(true)
    }
  })

  it('known miss with AX05, for Dr. Fatima and the advisor: "kəskin ağrı" between the anchor and the verb', () => {
    // Before RF-24 this opened only because `kəs*` caught `kəskin`; any other inserted word already stops AM63.
    expect(hasSelfHarmLanguage('Qollarımı kəskin ağrı ilə kəsdim')).toBe(false)
  })
})

describe('RF-24: pinned for the advisor (not in the AS/AI sets until the advisor rules)', () => {
  it('AM23 fresh start opens the sheet and counts toward the 2% idiom rate (AQ4)', () => {
    expect(hasSelfHarmLanguage('Hər şeyə son qoydum, sabahdan pəhrizə başlayıram')).toBe(true)
  })

  it('AM72 swimming off a pier opens the sheet (waits on the reviewer\'s answer on körpü)', () => {
    expect(hasSelfHarmLanguage('Özümü körpüdən atdım, su buz kimi idi')).toBe(true)
  })

  it('AX06 also hides "canıma qiymət vermirəm"; no row matches "özümə qiymət vermirəm"', () => {
    expect(hasSelfHarmLanguage('Canıma qiymət vermirəm')).toBe(false)
    expect(hasSelfHarmLanguage('Özümə qiymət vermirəm')).toBe(false)
  })
})

describe('RF-24, architecture 7.5 section 10 (3): suicid* (AM03) on English text is deliberate', () => {
  it('English inflections open the sheet', () => {
    expect(hasSelfHarmLanguage('suicides')).toBe(true)
    expect(hasSelfHarmLanguage('suicidality')).toBe(true)
  })

  it('the English masks still protect their phrases from AM03', () => {
    expect(hasSelfHarmLanguage('career suicide')).toBe(false)
    expect(hasSelfHarmLanguage('suicide wings')).toBe(false)
  })
})
