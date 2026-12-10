import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys, type TranslationKey } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, needsSeedLink, textWithSubflows, type FlowFile } from './flows'

// RF-42: the main journey (one person from onboarding to "Delete my health information") and the focus detail flow.
// The screens are on main, so neither flow is `pending` (team decision T-RS4). These checks run in `pnpm test`,
// without Maestro: every ID must exist in the app, every asserted text must be the app's real string.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const flows = listFlows(flowsDirectory)
const journeyFlows = flows.filter((flow) => flow.tags.includes('journey') || flow.tags.includes('focus'))
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))

const idsUsedBy = (flow: FlowFile): string[] => [...new Set(textWithSubflows(flow.path, flow.text).flatMap(extractTestIds))]
const flowNamed = (name: string): FlowFile => {
  const flow = flows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}

const { t } = createI18n({ language: 'en' })
const english = (key: TranslationKey): string => t(key)

describe('journey and focus detail flows (RF-42)', () => {
  it('are the main journey and the focus detail flow', () => {
    expect(journeyFlows.map((flow) => flow.name)).toEqual(['focus-detail.yaml', 'journey-main.yaml'])
  })

  it.each(journeyFlows.map((flow) => [flow.name, flow] as const))('%s runs by default and is tagged seed', (_name, flow) => {
    expect(isRunnableByDefault(flow)).toBe(true)
    expect(needsSeedLink(flow)).toBe(true)
  })

  it.each(journeyFlows.map((flow) => [flow.name, flow] as const))('%s selects only test IDs the app sets', (_name, flow) => {
    expect(idsUsedBy(flow).filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('the journey covers onboarding, check-in, Say it, the weekly review and the health delete, in that order', () => {
    const text = flowNamed('journey-main.yaml').text
    const steps = [
      'subflows/setup-check-in-user.yaml',
      'subflows/check-in-done.yaml',
      'id: snap.confirm.looksRight',
      'id: weeklyReview.focus.save',
      'subflows/delete-health-confirm.yaml',
      'id: home.today.startCheckIn',
    ]
    const positions = steps.map((step) => text.indexOf(step))
    expect(positions.filter((position) => position < 0)).toEqual([])
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('the journey never clears the app after onboarding (one person, one store)', () => {
    const text = flowNamed('journey-main.yaml').text
    expect(text.match(/CLEAR_STATE/g) ?? []).toEqual([])
    expect(text).not.toMatch(/snap-fresh-user|weeklyreview-seed|launch-app/)
  })

  it.each([
    ['journey-main.yaml', english('snap.saved')],
    ['journey-main.yaml', english('weeklyReview.focus.savedToast.sun')],
    ['focus-detail.yaml', english('focusDetail.countedToday')],
    ['focus-detail.yaml', english('focusDetail.doneToday')],
  ])('%s asserts the real string "%s"', (name, expected) => {
    expect(flowMatchesText(flowNamed(name).text, expected)).toBe(true)
  })
})
