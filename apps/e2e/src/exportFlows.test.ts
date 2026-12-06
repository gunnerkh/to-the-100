import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import {
  deleteExportLineIds,
  exportCopyKeys,
  exportDebugLinksAwaitingApp,
  exportFakeBuild,
  exportIdsAwaitingApp,
  exportKeysAwaitingI18n,
  proposedExportTestIds,
} from './exportTestIds'
import { extractTestIds, extractTextPatterns, flowSteps, isRunnableByDefault, listFlows, stillPendingFlows, tapSequence, textWithSubflows } from './flows'
import type { FlowFile } from './flows'
import { isValidTestId } from './testIds'

// Export my data flows (story PD4), written before the button. The Export row is on main, so a flow is `pending` only
// while it needs a debug link the app doesn't have yet (team decision T-RS4, RF-41). These checks keep the flows on the proposed IDs, keep
// every ID they select in the app or named as waiting, hold the rules that matter for privacy (device authentication
// first when app lock is on, the delete links never delete, no "error" on the failed state) and keep the asserted
// English equal to core-i18n. Plan: docs/qa/export-test-plan.md.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const translationKeys = new Set(flattenKeys(en))
const appIds = readAppTestIds(mobileSource, translationKeys)
const exportFlows = listFlows(flowsDirectory).filter((flow) => flow.tags.includes('export'))
const idsIn = (flow: FlowFile): string[] => textWithSubflows(flow.path, flow.text).flatMap(extractTestIds)
const flowNamed = (name: string): FlowFile => {
  const flow = exportFlows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}
const isExportId = (testId: string): boolean => /^me\.privacy\.export(\.|$)/.test(testId)

describe('Export my data flows (PD4)', () => {
  it('cover share and cancel, app lock first, the failed state and the links on both deletes', () => {
    expect(exportFlows.map((flow) => flow.name)).toEqual(['export-failure.yaml', 'export-links-on-deletes.yaml', 'export-lock-auth.yaml', 'export-share.yaml'])
  })

  // A flow is pending exactly while it opens a debug link named as waiting; when the link lands (and leaves
  // exportDebugLinksAwaitingApp) this fails until the flow loses `pending` and leaves stillPendingFlows.
  it.each(exportFlows.map((flow) => [flow.name, flow] as const))('%s is pending only while it needs a link the app lacks, and needs a development build', (_name, flow) => {
    const waitsForLink = flowSteps(flow.path, flow.text).some(
      (step) => step.kind === 'link' && (/^tothe100:\/\/debug\/([a-z-]+)/.exec(step.value)?.[1] ?? '') in exportDebugLinksAwaitingApp,
    )
    expect(flow.tags.includes('pending'), flow.name).toBe(waitsForLink)
    expect(isRunnableByDefault(flow)).toBe(!waitsForLink)
    expect(flow.name in stillPendingFlows).toBe(waitsForLink)
    expect(flow.tags).toContain('seed')
  })

  it('propose valid, unique IDs, and the flows use every one', () => {
    const all = [...proposedExportTestIds, ...deleteExportLineIds]
    expect(all.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(all).size).toBe(all.length)
    const used = new Set(exportFlows.flatMap(idsIn))
    expect(all.filter((testId) => !used.has(testId))).toEqual([])
  })

  it.each(exportFlows.map((flow) => [flow.name, flow] as const))('%s uses only the proposed export IDs', (_name, flow) => {
    expect(idsIn(flow).filter((testId) => isExportId(testId) && !proposedExportTestIds.includes(testId))).toEqual([])
  })

  it.each(exportFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets (or named as waiting)', (_name, flow) => {
    const ids = [...new Set(idsIn(flow))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId) && !(testId in exportIdsAwaitingApp))).toEqual([])
  })

  it('the IDs named as waiting are still missing from the app (drop each in the change that adds it)', () => {
    for (const testId of Object.keys(exportIdsAwaitingApp)) {
      expect(appHasTestId(appIds, testId), `${testId} is in the app now: remove it from exportIdsAwaitingApp`).toBe(false)
    }
  })

  it('open only debug links the app has or that are named as waiting, with known values', () => {
    const used = new Set<string>()
    for (const flow of exportFlows) {
      for (const step of flowSteps(flow.path, flow.text)) {
        if (step.kind !== 'link' || !step.value.startsWith('tothe100://debug/')) continue
        const route = /^tothe100:\/\/debug\/([a-z-]+)/.exec(step.value)?.[1] ?? ''
        used.add(route)
        expect(existsSync(join(mobileSource, 'app', 'debug', `${route}.tsx`)) || route in exportDebugLinksAwaitingApp, `${flow.name}: ${route}`).toBe(true)
        if (route === 'export-fake') {
          const build = new URLSearchParams(step.value.split('?')[1] ?? '').get('build')
          expect(exportFakeBuild as readonly string[], step.value).toContain(build)
        }
      }
    }
    for (const route of Object.keys(exportDebugLinksAwaitingApp)) {
      expect(existsSync(join(mobileSource, 'app', 'debug', `${route}.tsx`)), `${route} exists now: remove it from exportDebugLinksAwaitingApp`).toBe(false)
      expect(used.has(route), route).toBe(true)
    }
  })
})

describe('Privacy rules the export flows hold', () => {
  it('with app lock on, Export is tapped first with the prompt cancelled, then authenticated (PD4, PD5, AL23)', () => {
    const flow = flowNamed('export-lock-auth.yaml')
    let auth: string | null = null
    const authAtExport: Array<string | null> = []
    for (const step of flowSteps(flow.path, flow.text)) {
      if (step.kind === 'link' && step.value.includes('/debug/app-lock-fake')) auth = new URLSearchParams(step.value.split('?')[1] ?? '').get('auth')
      if (step.kind === 'tap' && step.value === 'me.privacy.export') authAtExport.push(auth)
    }
    expect(authAtExport).toEqual(['cancel', 'succeed'])
    const taps = tapSequence(flow.path, flow.text)
    expect(taps.indexOf('me.privacy.appLock')).toBeLessThan(taps.indexOf('me.privacy.export'))
    expect(flow.text.trimEnd().endsWith('- runFlow: subflows/lock-turn-off.yaml')).toBe(true)
  })

  it('the export link on step 1 of both deletes never leads to a delete (W8: a link, not a step)', () => {
    const flow = flowNamed('export-links-on-deletes.yaml')
    const taps = tapSequence(flow.path, flow.text)
    for (const line of ['me.deleteHealth.exportLine', 'me.deleteAccount.exportLine']) expect(taps).toContain(line)
    for (const forbidden of ['me.deleteHealth.continue', 'me.deleteHealthConfirm.confirm', 'me.deleteAccount.continue', 'me.deleteAccountConfirm.confirm', 'me.deleteAccount.storeLink']) {
      expect(taps, forbidden).not.toContain(forbidden)
    }
    expect(flow.text).toContain('assertNotVisible:\n    id: me.deleteHealth.state.done')
    expect(flow.text).toContain('assertNotVisible:\n    id: me.deleteAccount.state.done')
  })

  // Dr. Fatima H6 (as built in #157): the link opens Me's Export row and starts nothing.
  it('the export link lands on the Export row and starts no export (H6)', () => {
    const flow = flowNamed('export-links-on-deletes.yaml')
    expect(flow.text).not.toContain('export-share-and-close')
    expect(tapSequence(flow.path, flow.text)).not.toContain('me.privacy.export')
    for (const line of ['me.deleteHealth.exportLine', 'me.deleteAccount.exportLine']) {
      expect(flow.text, line).toContain(`- tapOn:\n    id: ${line}\n- extendedWaitUntil:\n    visible:\n      id: me.privacy.export`)
    }
  })

  it('the failed state is checked for the word "error" (W9) and every flow ends with Home\'s number unchanged or the lock off', () => {
    const failure = flowNamed('export-failure.yaml')
    expect(failure.text.split(String.raw`'(?i).*\berror\b.*'`).length - 1).toBeGreaterThanOrEqual(2)
    for (const flow of exportFlows.filter((candidate) => candidate.name !== 'export-lock-auth.yaml')) {
      expect(flow.text.trimEnd().endsWith('id: home.score.state.number\n    timeout: 5000'), flow.name).toBe(true)
    }
  })
})

describe('Export English the flows assert (core-i18n, other-screens)', () => {
  const { t } = createI18n({ language: 'en' })

  it.each(exportCopyKeys.map((key) => [key] as const))('%s is asserted by the links flow', (key) => {
    const english = t(key)
    expect(english).not.toBe(key)
    const patterns = extractTextPatterns(flowNamed('export-links-on-deletes.yaml').text)
    expect(patterns.some((pattern) => new RegExp(`^(?:${pattern})$`).test(english))).toBe(true)
  })

  it('the keys named as waiting are still missing from core-i18n (move each to exportCopyKeys when it lands)', () => {
    for (const key of exportKeysAwaitingI18n) expect(translationKeys.has(key), `${key} is in en.ts now`).toBe(false)
  })
})
