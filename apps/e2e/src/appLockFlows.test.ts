import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import {
  appLockCopyKeys,
  appLockDebugLinksAwaitingApp,
  appLockFakeAuth,
  appLockFakeScreenLock,
  appLockGraceMs,
  appLockIdsAwaitingApp,
  appLockTestIds,
  isAppLockId,
} from './appLockTestIds'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractSubflowFiles, extractTestIds, flowMatchesText, flowSteps, isRunnableByDefault, listFlows, tapSequence, textWithSubflows } from './flows'
import type { FlowFile } from './flows'
import { isValidTestId } from './testIds'

// App lock flows (F15, decision 52; story PD5), written before the screens and the development-only app-lock-fake
// link; both are on main, so the flows are not `pending` (team decision T-RS4, RF-41). These checks keep the flows on Halimat's IDs, keep every ID they select either in the app or named as waiting,
// keep the asserted English equal to core-i18n and the design, keep the two waits on the right side of 60 seconds,
// hold the rule that both deletes ask for the phone's authentication when app lock is on (checklist B3, A12), and
// make sure no lock flow leaves the lock on for the flows after it. Plan: docs/qa/app-lock-test-plan.md.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const designPath = join(packageRoot, '..', '..', 'docs', 'design', 'other-screens.md')
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const lockFlows = listFlows(flowsDirectory).filter((flow) => flow.tags.includes('lock'))

const fullText = (flow: FlowFile): string => textWithSubflows(flow.path, flow.text).join('\n')
const idsIn = (flow: FlowFile): string[] => textWithSubflows(flow.path, flow.text).flatMap(extractTestIds)
const flowNamed = (name: string): FlowFile => {
  const flow = lockFlows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}

// Halimat's App lock section: from its heading to the next "### " heading; its "**Test IDs**" paragraph.
const design = readFileSync(designPath, 'utf8')
const appLockStart = design.indexOf('### App lock (decision 52')
const appLockSection = design.slice(appLockStart, design.indexOf('\n### ', appLockStart + 1))
const testIdLine = appLockSection.slice(appLockSection.indexOf('**Test IDs**')).split('\n')[0] ?? ''

/** The design's IDs: full ones in backticks, and `.on` / `.off` short forms after the full ID they belong to. */
const designAppLockIds = (): string[] => {
  const ids: string[] = []
  let last = ''
  for (const [, token = ''] of testIdLine.matchAll(/`([^`]+)`/g)) {
    if (token.startsWith('.') && last) ids.push(`${last}${token}`)
    else if (isValidTestId(token)) {
      ids.push(token)
      last = token
    }
  }
  return ids
}

type DebugLink = { route: string; params: URLSearchParams }
const debugLinkOf = (url: string): DebugLink | null => {
  const match = /^tothe100:\/\/debug\/([a-z-]+)(?:\?(\S*))?$/.exec(url)
  return match ? { route: match[1] ?? '', params: new URLSearchParams(match[2] ?? '') } : null
}

const mobileApp = join(mobileSource, 'app')
const lockAway = readFileSync(join(flowsDirectory, 'subflows', 'lock-away.yaml'), 'utf8')
/** The timeout (ms) in lock-away.yaml's branch for AWAY == '<away>'. */
const awayWaitMs = (away: string): number => {
  const branch = lockAway.slice(lockAway.indexOf(`\${AWAY == '${away}'}`))
  return Number(/timeout:\s*(\d+)/.exec(branch)?.[1] ?? Number.NaN)
}

describe('App lock flows (F15, decision 52)', () => {
  it('cover turning on and off, cold start, time away, Need help, the turned-off notice, both deletes and 200% text', () => {
    expect(lockFlows.map((flow) => flow.name)).toEqual([
      'lock-background.yaml',
      'lock-cold-start.yaml',
      'lock-deletes-ask-auth.yaml',
      'lock-large-text-az.yaml',
      'lock-large-text-ja.yaml',
      'lock-need-help.yaml',
      'lock-turn-on-off.yaml',
      'lock-turned-off-notice.yaml',
    ])
  })

  it.each(lockFlows.map((flow) => [flow.name, flow] as const))('%s is not pending (app lock is on main, T-RS4), and needs a development build', (_name, flow) => {
    expect(flow.tags).not.toContain('pending')
    expect(flow.tags).toContain('seed')
    expect(isRunnableByDefault(flow)).toBe(true)
  })

  it('the ID list is exactly the design\'s App lock "Test IDs" line, valid and unique', () => {
    expect(testIdLine).toContain('`lock.screen`')
    expect([...designAppLockIds()].sort()).toEqual([...appLockTestIds].sort())
    expect(appLockTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(appLockTestIds).size).toBe(appLockTestIds.length)
    expect(appLockTestIds.every(isAppLockId)).toBe(true)
  })

  it.each(lockFlows.map((flow) => [flow.name, flow] as const))('%s uses only the design\'s app lock IDs', (_name, flow) => {
    expect(idsIn(flow).filter((testId) => isAppLockId(testId) && !appLockTestIds.includes(testId))).toEqual([])
  })

  it('use every app lock ID at least once', () => {
    const used = new Set(lockFlows.flatMap(idsIn))
    expect(appLockTestIds.filter((testId) => !used.has(testId))).toEqual([])
  })

  it.each(lockFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets (or named as waiting)', (_name, flow) => {
    const ids = [...new Set(idsIn(flow))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId) && !(testId in appLockIdsAwaitingApp))).toEqual([])
  })

  it('the IDs named as waiting are still missing from the app (drop each in the change that adds it)', () => {
    for (const testId of Object.keys(appLockIdsAwaitingApp)) {
      expect(appHasTestId(appIds, testId), `${testId} is in the app now: remove it from appLockIdsAwaitingApp`).toBe(false)
    }
  })

  it('open only debug links the app has or that are named as waiting, with known values', () => {
    const used = new Set<string>()
    for (const flow of lockFlows) {
      for (const step of flowSteps(flow.path, flow.text)) {
        // Only the development-only debug links (the dev launcher's own link in connect-dev-server.yaml is not one).
        if (step.kind !== 'link' || !step.value.startsWith('tothe100://debug/')) continue
        const link = debugLinkOf(step.value)
        expect(link, `${flow.name}: ${step.value}`).not.toBeNull()
        if (!link) continue
        used.add(link.route)
        const routeFile = join(mobileApp, 'debug', `${link.route}.tsx`)
        expect(existsSync(routeFile) || link.route in appLockDebugLinksAwaitingApp, `${flow.name}: ${link.route}`).toBe(true)
        if (link.route !== 'app-lock-fake') continue
        expect([...link.params.keys()].sort(), `${flow.name}: ${step.value}`).toEqual(['auth', 'screenLock'])
        expect(appLockFakeAuth as readonly string[], `${flow.name}: ${step.value}`).toContain(link.params.get('auth'))
        expect(appLockFakeScreenLock as readonly string[], `${flow.name}: ${step.value}`).toContain(link.params.get('screenLock'))
      }
    }
    for (const route of Object.keys(appLockDebugLinksAwaitingApp)) {
      expect(existsSync(join(mobileApp, 'debug', `${route}.tsx`)), `${route} exists now: remove it from appLockDebugLinksAwaitingApp`).toBe(false)
      expect(used.has(route), route).toBe(true)
    }
  })

  // Every lock flow ends with the lock off, so the flows after it in file-name order never meet a lock screen. The
  // account delete removes the setting itself (checklist A5), and that flow checks a restart has no lock screen.
  it.each(lockFlows.map((flow) => [flow.name, flow] as const))('%s leaves app lock off at the end', (_name, flow) => {
    const subflows = extractSubflowFiles(flow.text)
    if (flow.name === 'lock-deletes-ask-auth.yaml') {
      expect(tapSequence(flow.path, flow.text).at(-1)).toBe('me.deleteAccount.done.close')
      expect(flow.text.trimEnd().endsWith('id: lock.screen')).toBe(true)
      return
    }
    expect(subflows.at(-1)).toBe('subflows/lock-turn-off.yaml')
  })

  it('never tap a call, text, chat or directory button in Need help (no real call from a test)', () => {
    for (const flow of lockFlows) {
      const needHelpTaps = tapSequence(flow.path, flow.text).filter((testId) => testId.startsWith('needHelp.'))
      expect(needHelpTaps.filter((testId) => testId !== 'needHelp.close'), flow.name).toEqual([])
    }
  })

  it('the Need help flow opens Need help from the lock screen and returns to it, still locked', () => {
    const flow = flowNamed('lock-need-help.yaml')
    const taps = tapSequence(flow.path, flow.text)
    const needHelpAt = taps.indexOf('lock.needHelp')
    expect(needHelpAt).toBeGreaterThanOrEqual(0)
    expect(taps[needHelpAt + 1]).toBe('needHelp.close')
    expect(taps[needHelpAt + 2]).toBe('lock.unlock')
  })
})

describe('Time away (decision 52: locks after 60 seconds or more in the background)', () => {
  it('the short wait is well under 60 s and the long one well over, so Maestro\'s own time can\'t move a result', () => {
    expect(awayWaitMs('short')).toBeLessThanOrEqual(appLockGraceMs - 20_000)
    expect(awayWaitMs('long')).toBeGreaterThanOrEqual(appLockGraceMs + 20_000)
  })

  it('the background flow waits both ways: short expects no lock, long expects the lock screen', () => {
    const text = flowNamed('lock-background.yaml').text
    const short = text.indexOf('AWAY: short')
    const long = text.indexOf('AWAY: long')
    expect(short).toBeGreaterThan(0)
    expect(long).toBeGreaterThan(short)
    expect(text.slice(short, long)).toContain('assertNotVisible:\n    id: lock.screen')
    expect(text.slice(long)).toMatch(/extendedWaitUntil:\n\s+visible:\n\s+id: lock\.screen/)
  })
})

describe('Both deletes ask for the phone\'s authentication when app lock is on (checklist B3, A12)', () => {
  const flow = flowNamed('lock-deletes-ask-auth.yaml')
  const steps = flowSteps(flow.path, flow.text)
  /** The `auth` value of the last app-lock-fake link before each tap on `confirm`. */
  const authAtEachTap = (confirm: string): Array<string | null> => {
    let auth: string | null = null
    return steps.flatMap((step) => {
      if (step.kind === 'link') {
        const link = debugLinkOf(step.value)
        if (link?.route === 'app-lock-fake') auth = link.params.get('auth')
        return []
      }
      return step.value === confirm ? [auth] : []
    })
  }

  it.each([
    ['Delete my health information', 'me.deleteHealthConfirm.confirm'],
    ['Delete my account', 'me.deleteAccountConfirm.confirm'],
  ])('%s: first with the prompt cancelled, then authenticated', (_name, confirm) => {
    expect(authAtEachTap(confirm)).toEqual(['cancel', 'succeed'])
  })

  it('app lock is on before either delete', () => {
    const taps = tapSequence(flow.path, flow.text)
    const turnedOnAt = taps.indexOf('me.privacy.appLock')
    expect(turnedOnAt).toBeGreaterThanOrEqual(0)
    expect(turnedOnAt).toBeLessThan(taps.indexOf('me.deleteHealthConfirm.confirm'))
    expect(turnedOnAt).toBeLessThan(taps.indexOf('me.deleteAccountConfirm.confirm'))
  })

  it('a cancelled prompt is checked as "nothing happened": step 1 again, never the done or failed state', () => {
    const text = flow.text
    for (const [title, states] of [
      ['me.deleteHealth.title', ['me.deleteHealth.state.done', 'me.deleteHealth.state.failed']],
      ['me.deleteAccount.title', ['me.deleteAccount.state.done', 'me.deleteAccount.state.failed', 'me.deleteAccount.state.unknown']],
    ] as const) {
      expect(text).toContain(`assertVisible:\n    id: ${title}`)
      for (const state of states) expect(text, state).toContain(`assertNotVisible:\n    id: ${state}`)
    }
  })

  it('Delete is tapped only right after step 1\'s Continue (the two-step rule) and the store link never', () => {
    const taps = tapSequence(flow.path, flow.text)
    for (const [cont, confirm] of [
      ['me.deleteHealth.continue', 'me.deleteHealthConfirm.confirm'],
      ['me.deleteAccount.continue', 'me.deleteAccountConfirm.confirm'],
    ] as const) {
      taps.forEach((testId, index) => {
        if (testId === confirm) expect(taps[index - 1], `tap ${index}`).toBe(cont)
      })
    }
    expect(taps).not.toContain('me.deleteAccount.storeLink')
    expect(taps).not.toContain('me.deleteAccount.done.storeLink')
  })
})

describe('App lock English the flows assert (core-i18n and other-screens "App lock")', () => {
  const { t } = createI18n({ language: 'en' })

  it.each(appLockCopyKeys.map((key) => [key] as const))('%s is in the design and asserted by a flow', (key) => {
    const english = t(key)
    expect(english).not.toBe(key)
    expect(appLockSection, key).toContain(english)
    expect(lockFlows.some((flow) => flowMatchesText(fullText(flow), english)), key).toBe(true)
  })

  it('the helper says "1 minute", the same as decision 52\'s 60 seconds', () => {
    expect(appLockGraceMs).toBe(60_000)
    expect(t('me.privacy.appLock.helper')).toContain('1 minute')
  })
})
