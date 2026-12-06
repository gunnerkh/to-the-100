import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appId, extractSubflowFiles, extractTestIds, isRunnableByDefault, knownTags, listFlows, listSubflows, stillPendingFlows } from './flows'
import { isValidTestId } from './testIds'

// These checks run in `pnpm test` without Maestro or a simulator. They keep the flows consistent with the
// test ID convention and the translations, so a flow does not first fail on a device.
const flowsDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'flows')
const flows = listFlows(flowsDirectory)
const subflows = listSubflows(flowsDirectory)
const allFiles = [...flows, ...subflows]

describe('Maestro flows', () => {
  it('include the smoke, language and onboarding flows', () => {
    expect(flows.map((flow) => flow.name)).toEqual(
      expect.arrayContaining(['smoke-launch.yaml', 'language-en.yaml', 'language-az.yaml', 'language-ja.yaml']),
    )
    expect(flows.map((flow) => flow.name)).toEqual(
      expect.arrayContaining([
        'onboarding-happy-path.yaml',
        'onboarding-skip-all.yaml',
        'onboarding-consent-declined.yaml',
        'onboarding-consent-given-health-skipped.yaml',
        'onboarding-resume.yaml',
        'onboarding-large-text.yaml',
      ]),
    )
    expect(flows.some((flow) => flow.tags.includes('onboarding'))).toBe(true)
  })

  // The language flows keep app state, so an onboarding flow left half-way would make them fail.
  it.each(flows.filter((flow) => flow.tags.includes('onboarding')).map((flow) => [flow.name, flow] as const))(
    '%s finishes onboarding on Home',
    (_name, flow) => {
      expect(extractSubflowFiles(flow.text)).toContain('subflows/finish-onboarding.yaml')
    },
  )

  it('have at least one 200% text flow, in a language other than English', () => {
    const largeText = flows.filter((flow) => flow.tags.includes('largeText'))
    expect(largeText.length).toBeGreaterThan(0)
    expect(largeText.some((flow) => flow.env.LANGUAGE !== 'en')).toBe(true)
  })

  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s targets the app', (_name, flow) => {
    expect(flow.text).toMatch(new RegExp(`^appId: ${appId.replaceAll('.', '\\.')}$`, 'm'))
  })

  it.each(flows.map((flow) => [flow.name, flow] as const))('%s has a name and only known tags', (_name, flow) => {
    expect(flow.text).toMatch(/^name: \S.*$/m)
    expect(flow.tags.length).toBeGreaterThan(0)
    for (const tag of flow.tags) expect(knownTags).toContain(tag)
  })

  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s uses only valid test IDs', (_name, flow) => {
    const invalid = extractTestIds(flow.text).filter((testId) => !isValidTestId(testId))
    expect(invalid).toEqual([])
  })

  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s refers only to existing subflows', (_name, flow) => {
    const missing = extractSubflowFiles(flow.text).filter((file) => !existsSync(join(dirname(flow.path), file)))
    expect(missing).toEqual([])
  })

  // T-RS4 (RF-41): a flow whose screen is on main is not `pending`. The tag is allowed only on the named list.
  it('are pending only when they are on the still-pending list, each with a reason', () => {
    const pending = flows.filter((flow) => !isRunnableByDefault(flow)).map((flow) => flow.name)
    expect(pending).toEqual(Object.keys(stillPendingFlows).sort())
    for (const [name, reason] of Object.entries(stillPendingFlows)) expect(reason.length, name).toBeGreaterThan(20)
  })

  it('onboarding-consent-declined.yaml is not pending: declined consent leaving out screens 5-7 is on main', () => {
    const flow = flows.find((candidate) => candidate.name === 'onboarding-consent-declined.yaml')
    expect(flow?.tags).toContain('onboarding')
    expect(flow && isRunnableByDefault(flow)).toBe(true)
  })

  it('set LANGUAGE and LOCALE in every flow that launches the app', () => {
    for (const flow of flows) {
      expect(flow.env.LANGUAGE, flow.name).toMatch(/^[a-z]{2}$/)
      expect(flow.env.LOCALE, flow.name).toMatch(/^[a-z]{2}_[A-Z]{2}$/)
    }
  })
})

describe('Language flows', () => {
  it.each(supportedLanguages)('exist for %s', (language) => {
    const flow = flows.find((candidate) => candidate.name === `language-${language}.yaml`)
    expect(flow?.tags).toContain('language')
    expect(flow?.env.LANGUAGE).toBe(language)
    expect(flow?.env.LOCALE).toMatch(new RegExp(`^${language}_[A-Z]{2}$`))
  })

  // The labels in the flow must be the app's real translations, so a copy change fails here first.
  it.each(supportedLanguages)('expect the %s tab titles from core-i18n', (language) => {
    const flow = flows.find((candidate) => candidate.name === `language-${language}.yaml`)
    const { t } = createI18n({ language })
    const expected = {
      HOME_LABEL: t('tabs.home'),
      PROGRESS_LABEL: t('tabs.progress'),
      FAMILY_LABEL: t('tabs.family'),
      ME_LABEL: t('tabs.me'),
    }
    for (const [variable, label] of Object.entries(expected)) {
      expect(flow?.text).toMatch(new RegExp(`^\\s+${variable}: ${label}$`, 'm'))
    }
  })
})
