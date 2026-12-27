import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { connectedDataTestIds } from './connectedDataTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, listSubflows, needsSeedLink, textWithSubflows } from './flows'
import { expandIdSelector, isValidTestId } from './testIds'

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flows = listFlows(join(packageRoot, 'flows'))
const allFiles = [...flows, ...listSubflows(join(packageRoot, 'flows'))]
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))
const tagged = flows.filter((flow) => flow.tags.includes('connected-data'))
const text = tagged[0]?.text ?? ''

describe('Connected data flow', () => {
  it('is connected-data.yaml, which runs by default and needs no seed', () => {
    expect(tagged.map((flow) => flow.name)).toEqual(['connected-data.yaml'])
    expect(tagged.every((flow) => isRunnableByDefault(flow) && !needsSeedLink(flow))).toBe(true)
  })

  it('selects only test IDs the app sets', () => {
    const ids = tagged.flatMap((flow) => extractTestIds(textWithSubflows(flow.path, flow.text).join('\n')))
    expect([...new Set(ids)].filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('expects the title from core-i18n', () => {
    expect(flowMatchesText(text, createI18n({ language: 'en' }).t('settings.connectedData'))).toBe(true)
  })

  it('expects the iPhone rows from core-i18n', () => {
    const { t } = createI18n({ language: 'en' })
    for (const item of ['steps', 'sleep'] as const) expect(flowMatchesText(text, `${t(`connectedData.item.${item}`)}. ${t('connectedData.nothingRecent')}`)).toBe(true)
  })

  // "Don't Allow" in setup counts as connected on an iPhone, so the page would show its rows instead of Connect.
  it('does not answer the Health window before the page has offered Connect', () => {
    const steps = textWithSubflows(tagged[0]?.path ?? '', text).join('\n')
    expect(steps).toContain('onboarding.consent.notNow')
    expect(text).not.toContain('setup-check-in-user.yaml')
  })

  it('never taps what leaves the app', () => {
    expect(text).not.toMatch(/- tapOn:\n +id: connectedData\.(openPlayStore|openHealthConnect)/)
  })
})

describe('Connected data test IDs', () => {
  it('follow the convention, each once, and are all set by the app', () => {
    expect(connectedDataTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(connectedDataTestIds).size).toBe(connectedDataTestIds.length)
    expect(connectedDataTestIds.filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('every flow uses only listed ones', () => {
    for (const flow of allFiles) {
      const own = extractTestIds(flow.text).flatMap(expandIdSelector).filter((testId) => /^(connectedData|me\.connectedData)(\.|$)/.test(testId))
      expect(own.filter((testId) => !connectedDataTestIds.includes(testId)), flow.name).toEqual([])
    }
  })
})
