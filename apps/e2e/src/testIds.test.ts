import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractSubflowFiles, extractTestIds } from './flows'
import { expandIdSelector, isValidTestId, notSavedTestIds } from './testIds'

describe('isValidTestId', () => {
  it.each([
    'tabs.home',
    'tabs.bar.home',
    'tabs.home.title',
    'onboarding.welcome.continue',
    'onboarding.focus.option.quitSmoking',
    'onboarding.checkIn.mood.4',
    'onboarding.baseline.vegetables.6to7',
    'needHelp.sheet.callEmergency',
    'healthNumbers.add.next',
    'healthNumbers.check.confirm.button.yes',
  ])('accepts %s', (testId) => {
    expect(isValidTestId(testId)).toBe(true)
  })

  it.each([
    ['one segment', 'onboarding'],
    ['unknown feature', 'settings.language.picker'],
    ['kebab case', 'onboarding.first-score.continue'],
    ['snake case', 'onboarding.first_score.continue'],
    ['capital first letter', 'Onboarding.welcome.continue'],
    ['empty segment', 'onboarding..continue'],
    ['trailing dot', 'onboarding.welcome.'],
    ['spaces', 'onboarding.welcome continue'],
    ['translated text', 'onboarding.welcome.Davam'],
    ['non-ASCII', 'onboarding.welcome.ə'],
    ['a variable', 'onboarding.${SCREEN}.continue'],
    ['too deep', 'onboarding.a.b.c.d.e'],
  ])('rejects %s (%s)', (_reason, testId) => {
    expect(isValidTestId(testId)).toBe(false)
  })
})

it('the app sets both IDs of a refused save (RF-250)', () => {
  const appIds = readAppTestIds(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'mobile', 'src'), new Set(flattenKeys(en)))
  expect(notSavedTestIds.filter((testId) => !isValidTestId(testId) || !appHasTestId(appIds, testId))).toEqual([])
})

describe('expandIdSelector', () => {
  it('returns a plain ID unchanged', () => {
    expect(expandIdSelector('tabs.bar.home')).toEqual(['tabs.bar.home'])
  })

  it('expands alternation and groups', () => {
    expect(expandIdSelector('tabs\\.home|onboarding\\.welcome')).toEqual(['tabs.home', 'onboarding.welcome'])
    expect(expandIdSelector('onboarding\\.firstScore\\.(score|building)')).toEqual([
      'onboarding.firstScore.score',
      'onboarding.firstScore.building',
    ])
  })
})

describe('extractTestIds', () => {
  it('finds block, inline, quoted and childOf IDs but not appId', () => {
    const flow = [
      'appId: com.tothe100.app',
      '---',
      '- tapOn:',
      '    id: onboarding.welcome.continue',
      '- assertVisible: { id: "tabs.bar.me", text: "Me" }',
      "- tapOn: { id: 'tabs.bar.home' }",
      '- assertVisible:',
      '    text: Home',
      '    childOf:',
      '      id: tabs.bar.home # the button',
    ].join('\n')

    expect(extractTestIds(flow)).toEqual(['onboarding.welcome.continue', 'tabs.bar.me', 'tabs.bar.home', 'tabs.bar.home'])
  })
})

describe('extractSubflowFiles', () => {
  it('finds nested and inline runFlow files', () => {
    const flow = ['- runFlow:', '    file: subflows/launch-app.yaml', '- runFlow: subflows/check-tabs.yaml'].join('\n')

    expect(extractSubflowFiles(flow)).toEqual(['subflows/launch-app.yaml', 'subflows/check-tabs.yaml'])
  })
})
