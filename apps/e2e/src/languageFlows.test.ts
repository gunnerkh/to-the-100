import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, textWithSubflows } from './flows'

// The language choice (docs/design/language-and-units.md). It is kept in secure storage, which on iPhone outlives
// clearState, so a flow that leaves a choice behind changes the language of every flow after it.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flows = listFlows(join(packageRoot, 'flows'))
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))
const fullText = (flow: (typeof flows)[number]) => textWithSubflows(flow.path, flow.text).join('\n')
const choosing = flows.filter((flow) => fullText(flow).includes('id: language.answer.'))

describe('flows that choose a language', () => {
  it('are language-switch.yaml, which runs by default', () => {
    expect(choosing.map((flow) => flow.name)).toEqual(['language-switch.yaml'])
    expect(choosing.every(isRunnableByDefault)).toBe(true)
  })

  it.each(choosing.map((flow) => [flow.name, flow] as const))('%s selects only test IDs the app sets', (_name, flow) => {
    const ids = [...new Set(extractTestIds(fullText(flow)))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it.each(choosing.map((flow) => [flow.name, flow] as const))('%s removes the choice after the last one, and starts no new setup', (_name, flow) => {
    const removes = flow.text.indexOf('- runFlow: subflows/delete-account-confirm.yaml')
    const lastChoice = Math.max(...[...flow.text.matchAll(/- tapOn:\n +id: language\.answer\./g)].map((match) => match.index))
    expect(lastChoice).toBeGreaterThan(-1)
    expect(removes).toBeGreaterThan(lastChoice)
    const after = flow.text.slice(removes)
    expect(after).toContain('id: me.deleteAccount.state.done')
    expect(after).not.toMatch(/- tapOn:|complete-onboarding/)
  })

  it.each(['en', 'ja'] as const)('language-switch.yaml expects the real %s titles', (language) => {
    const text = flows.find((flow) => flow.name === 'language-switch.yaml')?.text ?? ''
    const { t } = createI18n({ language })
    const titles = [t('onboarding.welcome.title'), t('settings.language.heading')]
    expect(titles.filter((title) => !flowMatchesText(text, title))).toEqual([])
  })
})
