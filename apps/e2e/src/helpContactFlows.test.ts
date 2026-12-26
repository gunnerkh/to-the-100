import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, listSubflows, needsSeedLink, textWithSubflows } from './flows'
import { helpContactTestIds } from './helpContactTestIds'
import { isValidTestId } from './testIds'

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flows = listFlows(join(packageRoot, 'flows'))
const allFiles = [...flows, ...listSubflows(join(packageRoot, 'flows'))]
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))
const tagged = flows.filter((flow) => flow.tags.includes('help-contact'))
const text = tagged[0]?.text ?? ''

describe('Help and contact flow', () => {
  it('is help-and-contact.yaml, which runs by default and needs no seed', () => {
    expect(tagged.map((flow) => flow.name)).toEqual(['help-and-contact.yaml'])
    expect(tagged.every((flow) => isRunnableByDefault(flow) && !needsSeedLink(flow))).toBe(true)
  })

  it('selects only test IDs the app sets', () => {
    const ids = tagged.flatMap((flow) => extractTestIds(textWithSubflows(flow.path, flow.text).join('\n')))
    expect([...new Set(ids)].filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('expects the strings from core-i18n', () => {
    const { t } = createI18n({ language: 'en' })
    const expected = [t('settings.help.title'), t('settings.help.addressCopied'), t('settings.help.appVersion', { version: '0.1.0' })]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
  })

  it('passes on a build without addresses: what needs one stands under a condition', () => {
    const conditional = text.split(/^(?=- )/m).filter((step) => /^- runFlow:\n +when:/.test(step))
    const always = text.split(/^(?=- )/m).filter((step) => !conditional.includes(step)).join('')
    expect(conditional).toHaveLength(2)
    expect(always).not.toMatch(/id: me\.helpContact\.(beforeEmail|emailUs|noEmailApp|copyAddress|addressCopied|privacyPolicy|terms)$/m)
  })

  it('never taps what leaves the app', () => {
    expect(text).not.toMatch(/- tapOn:\n +id: me\.helpContact\.(emailUs|privacyPolicy|terms)/)
  })
})

describe('Help and contact test IDs', () => {
  it('follow the convention, each once, and are all set by the app', () => {
    expect(helpContactTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(helpContactTestIds).size).toBe(helpContactTestIds.length)
    expect(helpContactTestIds.filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('every flow uses only listed ones', () => {
    for (const flow of allFiles) {
      const own = extractTestIds(flow.text).filter((testId) => /^(me\.helpContact|tabs\.me\.helpAndContact)(\.|$)/.test(testId))
      expect(own.filter((testId) => !helpContactTestIds.includes(testId)), flow.name).toEqual([])
    }
  })
})
