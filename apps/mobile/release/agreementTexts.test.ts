import { aiConsentText, aiConsentVersionFor, consentMarkets, healthConsentText } from '../src/consts'
import { agreementCopyProblems, checksumOf, currentAgreementFiles, planAgreementRefresh } from './agreementTexts'

const draft = 'health/0.1/eu.en.json'
const published = 'health/1.0/eu.en.json'
const signed = { [published]: checksumOf('old') }

describe('the copies a build needs (RF-149)', () => {
  it('one per country and language, for health and for AI reading (RF-172)', () => {
    const paths = Object.keys(currentAgreementFiles())
    expect(paths.filter((path) => path.startsWith('health/'))).toHaveLength(consentMarkets.length * 3)
    expect(paths.filter((path) => path.startsWith('ai/'))).toHaveLength(consentMarkets.length * 3)
  })

  it('an AI copy holds only what its country shows: a tick box in Azerbaijan, a statement in Japan (RF-172)', () => {
    const copy = (name: string) => JSON.parse(currentAgreementFiles()[`ai/${aiConsentText.major}.${aiConsentText.minor}/${name}.json`] ?? '{}') as object
    expect(copy('az.en')).toMatchObject({ version: aiConsentVersionFor('az'), language: 'en', checkbox: expect.any(String), tickBox: expect.any(String) })
    expect(copy('az.en')).not.toHaveProperty('statement')
    expect(copy('jp.en')).toMatchObject({ version: aiConsentVersionFor('jp'), statement: expect.any(String) })
    expect(copy('jp.en')).not.toHaveProperty('checkbox')
  })

  it('each country goes to a new version on its own', () => {
    const paths = Object.keys(currentAgreementFiles({ ...healthConsentText, jp: { major: 1, minor: 2 } }, { major: 3, minor: 4 }))
    expect(paths).toEqual(expect.arrayContaining(['health/1.2/jp.ja.json', `health/${healthConsentText.uk.major}.${healthConsentText.uk.minor}/uk.ja.json`, 'ai/3.4/az.ja.json']))
  })
})

describe('agreementCopyProblems', () => {
  it('nothing to say when every copy matches', () => {
    expect(agreementCopyProblems({ [draft]: 'a', [published]: 'old' }, signed, { [draft]: 'a', [published]: 'old' })).toEqual([])
  })

  it('a changed draft: refresh it', () => {
    expect(agreementCopyProblems({ [draft]: 'a' }, {}, { [draft]: 'b' })).toEqual([`${draft}: the draft text changed. Run agreements:refresh`])
  })

  it('a changed published text: raise the version', () => {
    expect(agreementCopyProblems({ [published]: 'old' }, signed, { [published]: 'new' })).toEqual([
      `${published}: the text of a published version changed. Undo it, or raise the version`,
    ])
  })

  it('a current version without a copy', () => {
    expect(agreementCopyProblems({}, {}, { [draft]: 'a' })).toEqual([`${draft}: no copy of this version. Run agreements:refresh`])
  })

  it('a published copy without a checksum; a draft needs none', () => {
    expect(agreementCopyProblems({ [published]: 'old', [draft]: 'a' }, {}, {})).toEqual([`${published}: a published copy without a checksum. Run agreements:refresh`])
  })

  it('an old published copy that was edited or removed', () => {
    expect(agreementCopyProblems({ [published]: 'new' }, signed, {})).toEqual([`${published}: a published copy was edited. Restore it from git`])
    expect(agreementCopyProblems({}, signed, {})).toEqual([`${published}: a published copy is gone. Restore it from git`])
  })

  it('AI copies are held to the same rules', () => {
    for (const path of ['ai/1.0/az.en.json', 'ai/1.0/en.json']) {
      expect(agreementCopyProblems({ [path]: 'a' }, {}, {})).toEqual([`${path}: a published copy without a checksum. Run agreements:refresh`])
    }
  })

  it('a file under another name, which no rule would cover', () => {
    expect(agreementCopyProblems({ 'health/v1/eu.en.json': 'a' }, {}, {})).toEqual(['health/v1/eu.en.json: not a name for a copy'])
  })
})

describe('planAgreementRefresh', () => {
  it('writes a new or changed draft, without a checksum', () => {
    expect(planAgreementRefresh({}, {}, { [draft]: 'a' })).toEqual({ writes: { [draft]: 'a' }, checksums: {}, problems: [] })
    expect(planAgreementRefresh({ [draft]: 'a' }, {}, { [draft]: 'b' })).toEqual({ writes: { [draft]: 'b' }, checksums: {}, problems: [] })
    expect(planAgreementRefresh({ [draft]: 'a' }, {}, { [draft]: 'a' }).writes).toEqual({})
  })

  it('writes a new published copy with its checksum, and adds a missing checksum', () => {
    expect(planAgreementRefresh({}, {}, { [published]: 'old' })).toEqual({ writes: { [published]: 'old' }, checksums: signed, problems: [] })
    expect(planAgreementRefresh({ [published]: 'old' }, {}, { [published]: 'old' })).toEqual({ writes: {}, checksums: signed, problems: [] })
  })

  it.each([
    ['with its checksum', { [published]: 'old' }, signed],
    ['without a checksum', { [published]: 'old' }, {}],
    ['whose file is gone', {}, signed],
  ])('never rewrites a published copy %s, nor its checksum', (_, files, checksums) => {
    expect(planAgreementRefresh(files, checksums, { [published]: 'new' })).toEqual({
      writes: {},
      checksums,
      problems: [`${published}: the text of a published version changed. Undo it, or raise the version`],
    })
  })

  it('keeps the checksums of older versions', () => {
    expect(planAgreementRefresh({ [published]: 'old' }, signed, { 'health/1.1/eu.en.json': 'new' }).checksums).toEqual({ ...signed, 'health/1.1/eu.en.json': checksumOf('new') })
  })
})
