import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, needsSeedLink, textWithSubflows } from './flows'
import { healthNumbersTestIds } from './healthNumbersTestIds'
import { isValidTestId } from './testIds'

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flow = listFlows(join(packageRoot, 'flows')).find(({ name }) => name === 'area-readings.yaml')
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))

describe('area-readings.yaml', () => {
  const { t } = createI18n({ language: 'en' })

  it('runs by default and needs no seed', () => {
    expect(flow && isRunnableByDefault(flow) && !needsSeedLink(flow)).toBe(true)
  })

  it('selects only test IDs the app sets', () => {
    const ids = flow ? extractTestIds(textWithSubflows(flow.path, flow.text).join('\n')) : []
    expect([...new Set(ids)].filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('expects the strings from core-i18n', () => {
    const reading = (top: string) => `${t('healthNumbers.a11y.bp', { top, bottom: '82' })} ${t('healthNumbers.unitA11y.mmHg')}`
    const name = t('pillar.healthNumbers.bloodPressure.name')
    const expected = [
      `${name}. ${reading('128')}. Measured`,
      `${name}, ${reading('128')}. 27 December 2026`,
      `${name}, ${reading('124')}. 27 December 2026`,
      t('healthNumbers.edit.title'),
      t('healthNumbers.edit.discardTitle'),
      t('healthNumbers.delete.title'),
      t('healthNumbers.deletedToast'),
    ]
    expect(expected.filter((line) => !flowMatchesText(flow?.text ?? '', line))).toEqual([])
  })
})

describe('the health readings test IDs', () => {
  it('are valid and set by the app', () => {
    expect(healthNumbersTestIds.filter((testId) => !isValidTestId(testId) || !appHasTestId(appIds, testId))).toEqual([])
  })
})
