import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import {
  appId,
  extractSubflowFiles,
  extractTestIds,
  flowMatchesText,
  isRunnableByDefault,
  knownTags,
  listFlows,
  listSubflows,
  needsAiReading,
  skipReasonFor,
  stillPendingFlows,
  textWithSubflows,
} from './flows'
import { expandIdSelector, isValidTestId } from './testIds'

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

  // On iPhone "hideKeyboard" swipes over the middle of the screen (it can press a button there) or fails where the
  // keyboard stays (docs/qa/e2e.md, section 7, 24 Dec 2026). So it is allowed only in a step for Android.
  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s hides the keyboard only on Android', (_name, flow) => {
    const androidSteps = /^( *)- runFlow:\n +when:\n +platform: Android\n +commands:\n(?:\1 {2,}.*\n?)+/gm
    expect(flow.text.replace(androidSteps, '')).not.toMatch(/^\s*- hideKeyboard/m)
  })

  // On iPhone a toast's test ID is on the box and its words are on the text inside, so a check for both at once fails.
  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s checks the ID and the words of a toast apart', (_name, flow) => {
    expect(flow.text).not.toMatch(/^( *)id: \S*toast\b.*\n(?:\1\S.*\n)*\1text:/im)
    expect(flow.text).not.toMatch(/^( *)text: .*\n(?:\1\S.*\n)*\1id: \S*toast\b/im)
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

// RF-192: links to screens that are not built are hidden in every build. The ID checks can't see that, because the IDs
// stay in the app's source, so a flow waiting for one would only fail on a device. When one of these is built, take it
// out of this list in the same pull request.
describe('Hidden until built (RF-192)', () => {
  const hiddenTestIds = [
    'tabs.bar.family',
    'tabs.family',
    'tabs.family.title',
    'area.detail.nextStep.addNow',
    'area.detail.nextStep.checkSettings',
    'home.today.checkSettings',
    'snap.limit.seePlus',
    'weeklyReview.week.teaser',
    'home.notBuilt',
  ]
  const isHidden = (testId: string) => hiddenTestIds.includes(testId) || testId.startsWith('home.notBuilt.')

  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s only checks that hidden links are absent', (_name, flow) => {
    const lines = flow.text.split('\n')
    lines.forEach((line, index) => {
      const selector = /^\s+id:\s*['"]?([^'"\s]+)/.exec(line)?.[1]
      if (!selector || !expandIdSelector(selector).some(isHidden)) return
      expect(lines[index - 1]?.trim(), `${flow.name}:${index + 1}`).toBe('- assertNotVisible:')
    })
  })

  it('onboarding-happy-path.yaml checks the save screen without a server, with the strings from core-i18n', () => {
    const text = flows.find((flow) => flow.name === 'onboarding-happy-path.yaml')?.text ?? ''
    const { t } = createI18n({ language: 'en' })
    const expected = [
      t('onboarding.save.phoneOnly.title'),
      t('onboarding.save.phoneOnly.body'),
      t('onboarding.save.phoneOnly.noRecovery'),
      t('onboarding.save.title'),
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
  })
})

describe('flowMatchesText', () => {
  it('does not count a wide absence check as an expected text, but keeps one on an exact string', () => {
    const flow = (pattern: string) => `- assertNotVisible:\n    text: '${pattern}'\n- assertVisible:\n    id: snap.limit.body\n`
    expect(flowMatchesText(flow('.*AI logs.*'), "You've used today's 3 AI logs.")).toBe(false)
    expect(flowMatchesText(flow('Talk to someone'), 'Talk to someone')).toBe(true)
    expect(flowMatchesText(`${flow('.*AI logs.*')}    text: 'Choose foods'`, 'Choose foods')).toBe(true)
  })
})

// Decision 80: the take-home release APK has no AI reading, so a release run must report these flows as SKIPPED
// with the reason, not as failed (the 2c4e0e3 run failed 9 Snap flows on the missing Me row).
describe('AI reading flows', () => {
  const reachesAiConsent = (flow: (typeof flows)[number]) => textWithSubflows(flow.path, flow.text).some((text) => text.includes('ai-consent-agree.yaml'))

  it.each(flows.map((flow) => [flow.name, flow] as const))('%s is tagged `ai` exactly when it agrees to AI reading', (_name, flow) => {
    expect(needsAiReading(flow)).toBe(reachesAiConsent(flow))
  })

  it('include every Snap or say flow', () => {
    for (const flow of flows.filter((candidate) => candidate.tags.includes('snap'))) expect(needsAiReading(flow), flow.name).toBe(true)
  })

  const release = { platform: 'android', hasDevServer: false, hasAiBackend: false } as const

  it('are skipped in a release run, with decision 80 as the reason', () => {
    expect(skipReasonFor({ tags: ['snap', 'ai'] }, release)).toMatch(/AI reading.*decision 80/)
    expect(skipReasonFor({ tags: ['snap', 'largeText', 'ai'] }, { ...release, platform: 'ios' })).toMatch(/decision 80/)
  })

  it('run on a development build, or on a release build made with a backend', () => {
    expect(skipReasonFor({ tags: ['snap', 'ai'] }, { ...release, hasDevServer: true })).toBeUndefined()
    expect(skipReasonFor({ tags: ['snap', 'ai'] }, { ...release, hasAiBackend: true })).toBeUndefined()
  })

  it('keep the other skip reasons: seed needs --dev-server even with a backend, offline is Android only', () => {
    expect(skipReasonFor({ tags: ['snap', 'seed', 'ai'] }, { ...release, hasAiBackend: true })).toMatch(/development build/)
    expect(skipReasonFor({ tags: ['snap', 'offline', 'ai'] }, { platform: 'ios', hasDevServer: true, hasAiBackend: false })).toMatch(/Android only/)
    expect(skipReasonFor({ tags: ['snap', 'offline', 'ai'] }, { ...release, hasDevServer: true })).toBeUndefined()
    expect(skipReasonFor({ tags: ['checkIn'] }, release)).toBeUndefined()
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
      ME_LABEL: t('tabs.me'),
    }
    for (const [variable, label] of Object.entries(expected)) {
      expect(flow?.text).toMatch(new RegExp(`^\\s+${variable}: ${label}$`, 'm'))
    }
  })
})
