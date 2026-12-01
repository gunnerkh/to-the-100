import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractSubflowFiles, extractTestIds, flowMatchesText, isRunnableByDefault, listFlows } from './flows'
import type { FlowFile } from './flows'
import {
  accountDeleteFakeScenarios,
  bannedDeletionWords,
  deleteAccountCopy,
  deleteAccountDoneTestIds,
  deleteHealthCopy,
  deleteHealthTestIds,
  isPrivacyF15Id,
  privacyDebugLinksAwaitingApp,
  privacyIdsAwaitingApp,
  privacyPhasesAwaitingApp,
  privacyTextAwaitingApp,
  proposedPrivacyFlowTestIds,
  retiredPrivacyCopy,
} from './privacyTestIds'
import { isValidTestId } from './testIds'

// F15 flows (Me → Privacy and data: delete my health information, delete my account), written before the screens and
// still `pending` until the delete functions are wired (the screens are on main since PR #112). These checks keep them
// on one list of IDs, keep every ID they select in the app (except the named ones waiting for Export), keep the
// delete-health IDs in Halimat's design table, keep the asserted copy equal to the design, and hold the two-step rule:
// no flow reaches a Delete button without going through step 1's Continue. Plan: docs/qa/f15-test-plan.md.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const designPath = join(packageRoot, '..', '..', 'docs', 'design', 'other-screens.md')
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const privacyFlows = listFlows(flowsDirectory).filter((flow) => flow.tags.includes('privacy'))

const withSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return withSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]
const fullText = (flow: FlowFile): string => withSubflows(flow.path, flow.text).join('\n')
const flowNamed = (name: string): FlowFile => {
  const flow = privacyFlows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}

// The design's delete-health section, from its heading to the next "## " heading.
const design = readFileSync(designPath, 'utf8')
const deleteHealthStart = design.indexOf('#### 2. "Delete my health information" (F15)')
const deleteHealthSection = design.slice(deleteHealthStart, design.indexOf('\n## ', deleteHealthStart))
const testIdTable = deleteHealthSection.slice(deleteHealthSection.indexOf('**Test IDs**'))
// The account section (other-screens 3), from its heading to the next "## " heading, and its test ID table.
const deleteAccountStart = design.indexOf('#### 3. "Delete my account" (F15)')
const deleteAccountSection = design.slice(deleteAccountStart, design.indexOf('\n## ', deleteAccountStart))
const accountTestIdTable = deleteAccountSection.slice(deleteAccountSection.indexOf('**Test IDs**'))

/** The table lists IDs in full (`me.deleteHealth.done.title`) or short (`me.deleteHealth` … `.title`). */
const tableListsId = (table: string, testId: string): boolean => {
  if (table.includes(`\`${testId}\``)) return true
  const parent = testId.slice(0, testId.lastIndexOf('.'))
  const last = testId.slice(testId.lastIndexOf('.'))
  // Short form: `.body` next to a full ID with the same parent (`me.deleteAccount.done.title`, `.body`).
  return (table.includes(`\`${parent}\``) || table.includes(`\`${parent}.`)) && table.includes(`\`${last}\``)
}
const designListsId = (testId: string): boolean => tableListsId(testIdTable, testId)

const mobileApp = join(mobileSource, 'app')
const deleteAccountFlowSource = readFileSync(join(mobileSource, 'deleteAccountFlow.ts'), 'utf8')
const deleteAccountScreenSource = readFileSync(join(mobileSource, 'components', 'DeleteAccountScreen', 'DeleteAccountScreen.tsx'), 'utf8')
/** The account screen shows a translation key ending in `.<keyEnd>` (comments don't count: it must be a t() call). */
const accountScreenShows = (keyEnd: string): boolean => new RegExp(`\\bt\\(\\s*['"][\\w.]*\\.${keyEnd}['"]`).test(deleteAccountScreenSource)
/** `DeleteAccountPhase` in the app has `{ kind: '<phase>' }`. */
const appHasAccountPhase = (phase: string): boolean => deleteAccountFlowSource.includes(`{ kind: '${phase}' }`)
/** Development-only links a flow opens: `tothe100://debug/<route>?<query>`. */
const debugLinks = (text: string): Array<{ route: string; query: string }> =>
  [...text.matchAll(/openLink:\s*tothe100:\/\/debug\/([a-z-]+)(?:\?(\S*))?/g)].map((match) => ({ route: match[1] ?? '', query: match[2] ?? '' }))

/** Tap commands in order, as `id` strings, in the flow and its subflows (inlined where they are called). */
const tapSequence = (path: string, text: string): string[] =>
  text.split('\n').flatMap((line, index, lines) => {
    const subflow = /runFlow:\s*(\S+\.yaml)\s*$/.exec(line)?.[1] ?? /^\s+file:\s*(\S+\.yaml)\s*$/.exec(line)?.[1]
    if (subflow) {
      const subflowPath = join(dirname(path), subflow)
      return tapSequence(subflowPath, readFileSync(subflowPath, 'utf8'))
    }
    if (!/^- tapOn:\s*$/.test(line)) return []
    const id = /^\s+id:\s*(\S+)\s*$/.exec(lines[index + 1] ?? '')?.[1]
    return id ? [id] : []
  })

const healthAppNames = ['Apple Health', 'Health Connect']
const withHealthApp = (text: string): string[] => healthAppNames.map((name) => text.replace('{healthApp}', name))

describe('Privacy flows (F15)', () => {
  it('cover both delete paths: health on, health off, cancel at each step, and account deletion', () => {
    expect(privacyFlows.map((flow) => flow.name)).toEqual([
      'privacy-delete-account-done.yaml',
      'privacy-delete-account-unknown.yaml',
      'privacy-delete-account.yaml',
      'privacy-delete-health-cancel.yaml',
      'privacy-delete-health-off.yaml',
      'privacy-delete-health-on.yaml',
      'privacy-health-off-dialog.yaml',
    ])
  })

  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s is pending until F15 lands', (_name, flow) => {
    expect(flow.tags).toContain('pending')
    expect(isRunnableByDefault(flow)).toBe(false)
  })

  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s uses only the proposed F15 IDs', (_name, flow) => {
    const ids = withSubflows(flow.path, flow.text).flatMap(extractTestIds)
    expect(ids.filter((testId) => isPrivacyF15Id(testId) && !proposedPrivacyFlowTestIds.includes(testId))).toEqual([])
  })

  it('use every proposed ID at least once, so the list has no dead entries', () => {
    const used = new Set(privacyFlows.flatMap((flow) => withSubflows(flow.path, flow.text).flatMap(extractTestIds)))
    expect(proposedPrivacyFlowTestIds.filter((testId) => !used.has(testId))).toEqual([])
  })

  it('propose only valid, unique IDs; the delete-health ones are all in the design table', () => {
    expect(proposedPrivacyFlowTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(proposedPrivacyFlowTestIds).size).toBe(proposedPrivacyFlowTestIds.length)
    expect(proposedPrivacyFlowTestIds.every(isPrivacyF15Id)).toBe(true)
    expect(testIdTable.length).toBeGreaterThan(0)
    expect(deleteHealthTestIds.filter((testId) => !designListsId(testId))).toEqual([])
  })

  // The screens are on main (PR #112): a renamed or removed ID fails here, not on a device.
  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets (or named as waiting)', (_name, flow) => {
    const ids = [...new Set(withSubflows(flow.path, flow.text).flatMap(extractTestIds))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId) && !(testId in privacyIdsAwaitingApp))).toEqual([])
  })

  it('the account done-state IDs are in Halimat\'s design table (other-screens 3)', () => {
    expect(accountTestIdTable.length).toBeGreaterThan(0)
    expect(deleteAccountDoneTestIds).toHaveLength(6)
    expect(deleteAccountDoneTestIds.filter((testId) => !tableListsId(accountTestIdTable, testId))).toEqual([])
  })

  // `me.deleteAccount.state.done`, `.done.title` and `.done.body` match the app's end-state templates, so the ID check
  // above passes for them before the state exists. This holds the state itself until it is in DeleteAccountPhase.
  it('the account phases named as waiting are still missing from the app (drop each when it lands)', () => {
    expect(appHasAccountPhase('unknown')).toBe(true)
    for (const phase of Object.keys(privacyPhasesAwaitingApp)) {
      expect(appHasAccountPhase(phase), `DeleteAccountPhase has '${phase}' now: remove it from privacyPhasesAwaitingApp`).toBe(false)
    }
  })

  it('the account text named as waiting is still not on the screen (drop each when it lands; F16)', () => {
    expect(accountScreenShows('failedTitle') || accountScreenShows('retry')).toBe(true)
    for (const keyEnd of Object.keys(privacyTextAwaitingApp)) {
      expect(accountScreenShows(keyEnd), `DeleteAccountScreen shows ${keyEnd} now: remove it from privacyTextAwaitingApp`).toBe(false)
    }
  })

  it('open only the seed link and the debug links the app has or that are named as waiting, with known scenarios', () => {
    const used = new Set<string>()
    for (const flow of privacyFlows) {
      for (const { route, query } of debugLinks(fullText(flow))) {
        used.add(route)
        const routeFile = join(mobileApp, 'debug', `${route}.tsx`)
        expect(existsSync(routeFile) || route in privacyDebugLinksAwaitingApp, `${flow.name}: ${route}`).toBe(true)
        if (route !== 'account-delete-fake') continue
        const params = new URLSearchParams(query)
        expect(accountDeleteFakeScenarios as readonly string[], `${flow.name}: ${query}`).toContain(params.get('scenario'))
        expect([null, 'active'], `${flow.name}: ${query}`).toContain(params.get('storePlan'))
      }
    }
    for (const route of Object.keys(privacyDebugLinksAwaitingApp)) {
      expect(existsSync(join(mobileApp, 'debug', `${route}.tsx`)), `${route} exists now: remove it from privacyDebugLinksAwaitingApp`).toBe(false)
      expect(used.has(route), route).toBe(true)
    }
  })

  it('the IDs named as waiting are still missing from the app and still used by a flow (drop each when it lands)', () => {
    const used = new Set(privacyFlows.flatMap((flow) => withSubflows(flow.path, flow.text).flatMap(extractTestIds)))
    for (const testId of Object.keys(privacyIdsAwaitingApp)) {
      expect(appHasTestId(appIds, testId), `${testId} is in the app now: remove it from privacyIdsAwaitingApp`).toBe(false)
      expect(used.has(testId), testId).toBe(true)
    }
  })
})

describe('The two-step rule (decision 51; Hirao\'s F15 plan 5 and 6)', () => {
  const pairs = [
    { cont: 'me.deleteHealth.continue', confirm: 'me.deleteHealthConfirm.confirm' },
    { cont: 'me.deleteAccount.continue', confirm: 'me.deleteAccountConfirm.confirm' },
  ]

  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s taps Delete only right after step 1\'s Continue', (_name, flow) => {
    const taps = tapSequence(flow.path, flow.text)
    for (const { cont, confirm } of pairs) {
      taps.forEach((testId, index) => {
        if (testId !== confirm) return
        expect(taps[index - 1], `${flow.name}: tap ${index}`).toBe(cont)
      })
    }
  })

  it('the cancel flow never taps Delete', () => {
    const taps = tapSequence(flowNamed('privacy-delete-health-cancel.yaml').path, flowNamed('privacy-delete-health-cancel.yaml').text)
    expect(taps).not.toContain('me.deleteHealthConfirm.confirm')
    expect(taps).toContain('me.deleteHealth.cancel')
    expect(taps).toContain('me.deleteHealth.back')
    expect(taps).toContain('me.deleteHealthConfirm.keep')
  })

  it('the account flow cancels at both steps before it deletes', () => {
    const flow = flowNamed('privacy-delete-account.yaml')
    const taps = tapSequence(flow.path, flow.text)
    const deleteAt = taps.indexOf('me.deleteAccountConfirm.confirm')
    expect(deleteAt).toBeGreaterThan(0)
    for (const id of ['me.deleteAccount.cancel', 'me.deleteAccount.back', 'me.deleteAccountConfirm.keep']) {
      const at = taps.indexOf(id)
      expect(at, id).toBeGreaterThanOrEqual(0)
      expect(at, id).toBeLessThan(deleteAt)
    }
  })

  // Never opens the store's subscription page from a test (DA8 is by hand).
  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s never taps a store link', (_name, flow) => {
    const taps = tapSequence(flow.path, flow.text)
    expect(taps).not.toContain('me.deleteAccount.storeLink')
    expect(taps).not.toContain('me.deleteAccount.done.storeLink')
  })

  it('in the unknown flow, Try again never reopens step 2; it ends in Not now or in Done, and both happen', () => {
    const flow = flowNamed('privacy-delete-account-unknown.yaml')
    const taps = tapSequence(flow.path, flow.text)
    const afterRetry = taps.flatMap((testId, index) => (testId === 'me.deleteAccount.unknown.retry' ? [taps[index + 1]] : []))
    expect(afterRetry.length).toBeGreaterThanOrEqual(2)
    for (const next of afterRetry) expect(['me.deleteAccount.unknown.notNow', 'me.deleteAccount.done.close']).toContain(next)
    expect(afterRetry).toContain('me.deleteAccount.unknown.notNow')
    expect(afterRetry).toContain('me.deleteAccount.done.close')
  })

  it('every account delete ends through Done on the done state', () => {
    for (const flow of privacyFlows) {
      const taps = tapSequence(flow.path, flow.text)
      if (!taps.includes('me.deleteAccountConfirm.confirm')) continue
      expect(taps.at(-1), flow.name).toBe('me.deleteAccount.done.close')
    }
  })
})

describe('Deletion copy the flows assert (docs/design/other-screens.md)', () => {
  it.each(Object.entries(deleteHealthCopy))('%s is still the design\'s English', (key, english) => {
    expect(design.includes(english), key).toBe(true)
  })

  it('the design no longer has the retired restart line ("from today on" went with PR #110)', () => {
    for (const phrase of retiredPrivacyCopy) {
      expect(deleteHealthSection).not.toContain(deleteHealthCopy.restartLine.replace('from now on', phrase))
    }
  })

  it.each(privacyFlows.map((flow) => [flow.name, flow] as const))('%s never expects retired wording', (_name, flow) => {
    for (const phrase of retiredPrivacyCopy) expect(fullText(flow).replaceAll('\\', '')).not.toContain(phrase)
  })

  it('account step 1 title is the design\'s English', () => {
    expect(design).toContain(`"${deleteAccountCopy.title}"`)
  })

  it.each([...Object.entries(deleteHealthCopy), ['accountTitle', deleteAccountCopy.title] as const])(
    '%s never uses a banned deletion word',
    (_key, english) => {
      for (const word of bannedDeletionWords) expect(english.toLowerCase()).not.toContain(word)
    },
  )

  const asserted: Array<[string, keyof typeof deleteHealthCopy]> = [
    ['privacy-delete-health-on.yaml', 'title'],
    ['privacy-delete-health-on.yaml', 'restartLine'],
    ['privacy-delete-health-on.yaml', 'undoLine'],
    ['privacy-delete-health-on.yaml', 'confirmTitle'],
    ['privacy-delete-health-on.yaml', 'confirmBody'],
    ['privacy-delete-health-on.yaml', 'confirm'],
    ['privacy-delete-health-on.yaml', 'keep'],
    ['privacy-delete-health-on.yaml', 'doneTitle'],
    ['privacy-delete-health-on.yaml', 'row'],
    ['privacy-delete-health-off.yaml', 'doneOffLine'],
    ['privacy-delete-health-off.yaml', 'healthOffBodyWithDelete'],
    ['privacy-health-off-dialog.yaml', 'healthOffBodyWithDelete'],
  ]
  it.each(asserted)('%s matches %s', (name, key) => {
    const text = fullText(flowNamed(name))
    for (const expected of withHealthApp(deleteHealthCopy[key])) expect(flowMatchesText(text, expected), expected).toBe(true)
  })

  it('the account flow matches its step 1 title', () => {
    expect(flowMatchesText(fullText(flowNamed('privacy-delete-account.yaml')), deleteAccountCopy.title)).toBe(true)
  })
})
