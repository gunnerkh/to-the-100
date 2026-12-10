import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { az, createI18n, en, flattenKeys, ja } from '@tothe100/core-i18n'
import type { TranslationTree } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, extractTextPatterns, flowSteps, isRunnableByDefault, listFlows, textWithSubflows } from './flows'
import type { FlowFile } from './flows'
import {
  anniversaryMessageWording,
  buddyPromptWording,
  firstAnniversary,
  heatedTobaccoWording,
  quitPlanDebugLinksAwaitingApp,
  quitPlanIdsAwaitingApp,
  retiredQuitPlanKeys,
  rulingScoreCases,
  seedQuitPlanParams,
  seedQuitPlanTobacco,
  smokerDayWording,
} from './quitPlanTestIds'
import { isValidTestId } from './testIds'

// Quit plan flows (decisions 59, 61, 62), written before the screen; the screen and the seed-quit-plan link are on
// main, so the flows are not `pending` (team decision T-RS4, RF-41). These checks keep the flows on Halimat's IDs
// (quit-plan.md 10), keep every ID they select either in the app or named as waiting, keep Dr. Fatima's ruling tests
// 13-18 and the decision 61 dates in the flows, and scan core-i18n so no vaper string in EN, AZ or JA says
// "smoke-free days", no quit-plan string announces the anniversary and none prompts to tell a buddy.
// Plan: docs/qa/quit-plan-test-plan.md.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = join(packageRoot, '..', '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const quitFlows = listFlows(flowsDirectory).filter((flow) => flow.tags.includes('quitPlan'))
const flowNamed = (name: string): FlowFile => {
  const flow = quitFlows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}
const fullText = (flow: FlowFile): string => textWithSubflows(flow.path, flow.text).join('\n')
const idsIn = (flow: FlowFile): string[] => textWithSubflows(flow.path, flow.text).flatMap(extractTestIds)

const spec = readFileSync(join(repoRoot, 'docs', 'design', 'quit-plan.md'), 'utf8')
const section10 = spec.slice(spec.indexOf('## 10. Test IDs'), spec.indexOf('## 11. Build notes'))
const ruling = readFileSync(join(repoRoot, 'docs', 'compliance', 'vape-quit-plan-ruling-2026-12-02.md'), 'utf8')

/** quit-plan.md 10 lists full IDs and short forms after a root (`.phase.dayOne`). */
const specListsQuitId = (testId: string): boolean => {
  const segments = testId.split('.')
  const forms = [testId, `.${segments.slice(-2).join('.')}`, `.${segments.at(-1) ?? ''}`]
  return forms.some((form) => section10.includes(`\`${form}\``)) && section10.includes(`\`${segments.slice(0, 2).join('.')}`)
}

type Leaf = { key: string; text: string }
const leaves = (tree: TranslationTree, prefix = ''): Leaf[] =>
  Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [{ key: path, text: value }] : leaves(value, path)
  })

/**
 * The text of a top-level branch of `{product, select, vape {…} other {…}}`, with nested braces (a plural inside a
 * branch has its own `other {…}`, which must not be taken for the select's).
 */
const selectBranch = (text: string, branch: 'vape' | 'other'): string | null => {
  const head = '{product, select,'
  const open = text.indexOf(head)
  if (open < 0) return null
  let depth = 1
  let name = ''
  let start = -1
  for (let index = open + head.length; index < text.length; index += 1) {
    const character = text[index] ?? ''
    if (character === '{') {
      depth += 1
      if (depth === 2) {
        if (name.trim() === branch) start = index + 1
        name = ''
      }
    } else if (character === '}') {
      depth -= 1
      if (depth === 1 && start >= 0) return text.slice(start, index)
      if (depth === 0) return null
    } else if (depth === 1) {
      name += character
    }
  }
  return null
}

const languages = { en, az, ja } as const
/** Every string a vaper can be shown: keys named for vapers, and the vape branch of every `product` select. */
const vaperStrings = (tree: TranslationTree): Leaf[] =>
  leaves(tree).flatMap(({ key, text }) => {
    if (text.includes('{product, select,')) {
      const branch = selectBranch(text, 'vape')
      return branch ? [{ key: `${key} (vape)`, text: branch }] : []
    }
    return /Vape(Yesterday)?$|^weeklyReview\.week\.vapeFreeDays$/.test(key) ? [{ key, text }] : []
  })
/** The smoker branch of the same selects and the smoker keys next to the vaper ones: the patterns must catch these. */
const smokerCounterparts = (tree: TranslationTree): Leaf[] =>
  leaves(tree).flatMap(({ key, text }) => {
    if (text.includes('{product, select,')) {
      const branch = selectBranch(text, 'other')
      return branch && key.startsWith('quitPlan.') ? [{ key: `${key} (other)`, text: branch }] : []
    }
    return /^(checkIn\.smokeFree\.slippedReply|weeklyReview\.week\.smokeFreeDays)$/.test(key) ? [{ key, text }] : []
  })
const quitPlanStrings = (tree: TranslationTree): Leaf[] =>
  leaves(tree).filter(({ key }) => key.startsWith('quitPlan.') || /^pillar\.smokeFree\.(quit|points|openQuit|vapeQuit)/.test(key))

type DebugLink = { route: string; params: URLSearchParams }
const debugLinkOf = (url: string): DebugLink | null => {
  const match = /^tothe100:\/\/debug\/([a-z-]+)(?:\?(\S*))?$/.exec(url)
  return match ? { route: match[1] ?? '', params: new URLSearchParams(match[2] ?? '') } : null
}

/** The env block of each `seed-quit-plan.yaml` call in a flow, in order. */
const seedCalls = (flow: FlowFile): Array<Record<string, string>> =>
  flow.text
    .split('- runFlow:\n')
    .slice(1)
    .filter((chunk) => /^\s+file: subflows\/seed-quit-plan\.yaml/.test(chunk))
    .map((chunk) => {
      const env = chunk.split(/\n(?=- )/)[0] ?? ''
      return Object.fromEntries([...env.matchAll(/^\s+([A-Z_]+):\s*"?([^"\n]*)"?\s*$/gm)].map((match) => [match[1] ?? '', match[2] ?? '']))
    })

const isoDate = /^\d{4}-\d{2}-\d{2}$/

/** A Maestro `text:` pattern (Java regex, full match) as a JavaScript RegExp; a leading `(?i)` becomes the `i` flag. */
const maestroRegExp = (pattern: string): RegExp =>
  pattern.startsWith('(?i)') ? new RegExp(`^(?:${pattern.slice(4)})$`, 'si') : new RegExp(`^(?:${pattern})$`, 's')
const flowShowsText = (text: string, expected: string): boolean => extractTextPatterns(text).some((pattern) => maestroRegExp(pattern).test(expected))

describe('Quit plan flows (decisions 59, 61, 62)', () => {
  it('cover the vaper setup and day 1, the ruling scores, the vaper wording and the anniversary', () => {
    expect(quitFlows.map((flow) => flow.name)).toEqual([
      'quitplan-anniversary.yaml',
      'quitplan-vaper-scores.yaml',
      'quitplan-vaper-setup.yaml',
      'quitplan-vaper-wording.yaml',
    ])
  })

  it.each(quitFlows.map((flow) => [flow.name, flow] as const))('%s is not pending (the quit-plan screen is on main, T-RS4); seed only if it opens a debug link', (_name, flow) => {
    expect(flow.tags).not.toContain('pending')
    expect(isRunnableByDefault(flow)).toBe(true)
    const opensDebugLink = flowSteps(flow.path, flow.text).some((step) => step.kind === 'link' && step.value.startsWith('tothe100://debug/'))
    expect(flow.tags.includes('seed')).toBe(opensDebugLink)
  })

  it.each(quitFlows.map((flow) => [flow.name, flow] as const))('%s uses only quit IDs from quit-plan.md 10', (_name, flow) => {
    const quitIds = [...new Set(idsIn(flow))].filter((testId) => testId.startsWith('quit.'))
    expect(quitIds.filter((testId) => !isValidTestId(testId) || !specListsQuitId(testId))).toEqual([])
  })

  it.each(quitFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets (or named as waiting)', (_name, flow) => {
    const ids = [...new Set(idsIn(flow))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId) && !(testId in quitPlanIdsAwaitingApp))).toEqual([])
  })

  it('the IDs named as waiting are still missing from the app, and each is used (drop each in the change that adds it)', () => {
    const used = new Set(quitFlows.flatMap(idsIn))
    for (const testId of Object.keys(quitPlanIdsAwaitingApp)) {
      expect(appHasTestId(appIds, testId), `${testId} is in the app now: remove it from quitPlanIdsAwaitingApp`).toBe(false)
      expect(used.has(testId), `${testId} is not used by a quit-plan flow`).toBe(true)
    }
  })

  it('open only debug links the app has or that are named as waiting, with known parameters', () => {
    const used = new Set<string>()
    for (const flow of quitFlows) {
      for (const step of flowSteps(flow.path, flow.text)) {
        if (step.kind !== 'link' || !step.value.startsWith('tothe100://debug/')) continue
        const link = debugLinkOf(step.value)
        expect(link, `${flow.name}: ${step.value}`).not.toBeNull()
        if (!link) continue
        used.add(link.route)
        expect(existsSync(join(mobileSource, 'app', 'debug', `${link.route}.tsx`)) || link.route in quitPlanDebugLinksAwaitingApp, link.route).toBe(true)
        if (link.route !== 'seed-quit-plan') continue
        const keys = [...link.params.keys()]
        if (keys.length === 1) {
          // Clock only (decision 61 checks).
          expect(keys, step.value).toEqual(['today'])
          expect(link.params.get('today'), step.value).toMatch(isoDate)
        } else {
          expect(keys, step.value).toEqual([...seedQuitPlanParams])
        }
      }
    }
    for (const route of Object.keys(quitPlanDebugLinksAwaitingApp)) {
      expect(existsSync(join(mobileSource, 'app', 'debug', `${route}.tsx`)), `${route} exists now: remove it from quitPlanDebugLinksAwaitingApp`).toBe(false)
      expect(used.has(route), route).toBe(true)
    }
  })

  it.each(quitFlows.map((flow) => [flow.name, flow] as const))('%s seeds only known tobacco answers, real dates and day lists', (_name, flow) => {
    for (const call of seedCalls(flow)) {
      expect(seedQuitPlanTobacco as readonly string[]).toContain(call.TOBACCO)
      expect(call.QUIT_DATE).toMatch(isoDate)
      expect(call.TODAY).toMatch(isoDate)
      for (const list of [call.SLIPS ?? '', call.YES ?? '']) expect(list).toMatch(/^(\d+(,\d+)*)?$/)
    }
  })
})

describe('Dr. Fatima\'s ruling tests 13-18 on screen (vape quit-plan ruling, section 3)', () => {
  const scores = flowNamed('quitplan-vaper-scores.yaml')

  it.each(rulingScoreCases.map((row) => [row.test, row] as const))('test %s is the ruling\'s row and the flow asserts it', (test, row) => {
    expect(ruling).toContain(`| ${test} | ${row.situation} |`)
    const part = scores.text.slice(scores.text.indexOf(`# ${row.flowCase}:`), scores.text.indexOf('\n# QV', scores.text.indexOf(`# ${row.flowCase}:`) + 1))
    expect(part.length, row.flowCase).toBeGreaterThan(0)
    if (row.points === null) expect(part).toContain(String.raw`text: '.*\b\d+ of 13 points\b.*'`)
    else expect(part).toContain(String.raw`text: '.*\b${row.points} of 13 points\b.*'`)
  })

  it('the ruling\'s expected values are the ones the flow checks', () => {
    expect(ruling).toMatch(/\| 13 \| [^|]+\| Smoke-free = 3, level `quitPlan` \|/)
    expect(ruling).toMatch(/\| 14 \| [^|]+\| Smoke-free = 6 \|/)
    expect(ruling).toMatch(/\| 15 \| [^|]+\| Smoke-free = 3 \(vape-only again\), not 0 \|/)
    expect(ruling).toMatch(/\| 16 \| [^|]+\| Smoke-free = 9 \|/)
    expect(ruling).toMatch(/\| 17 \| [^|]+\| Smoke-free = 0 \(smoker rules\) \|/)
    expect(ruling).toMatch(/\| 18 \| [^|]+\| Smoke-free = 6 \(the quit-date slip doesn't count\) \|/)
  })

  it('test 18 slips on the quit date itself and twice more inside the last 7 days', () => {
    const [qv18] = seedCalls(scores).filter((call) => call.QUIT_DATE === '2027-03-06')
    const daysBeforeToday = (Date.parse('2027-03-10') - Date.parse(qv18?.QUIT_DATE ?? '')) / 86_400_000
    const slips = (qv18?.SLIPS ?? '').split(',').map(Number)
    expect(slips).toContain(daysBeforeToday)
    expect(slips.filter((day) => day !== daysBeforeToday && day < 7)).toHaveLength(2)
  })
})

describe('No "smoke-free days" for a vaper (ruling 4; pillar-detail 22c)', () => {
  it.each(Object.keys(languages) as Array<keyof typeof languages>)('%s: no vaper string matches the smoker day wording or heated tobacco', (language) => {
    const strings = vaperStrings(languages[language])
    expect(strings.length).toBeGreaterThan(10)
    const offending = strings.filter(({ text }) => [...smokerDayWording[language], ...heatedTobaccoWording].some((pattern) => pattern.test(text)))
    expect(offending).toEqual([])
  })

  it.each(Object.keys(languages) as Array<keyof typeof languages>)('%s: the patterns are live: each smoker counterpart is caught', (language) => {
    const strings = smokerCounterparts(languages[language]).filter(({ key }) => !key.startsWith('quitPlan.stop.question'))
    const missed = strings.filter(({ key, text }) => /freeDays|restartNote|how\.slips|slippedReply|smokeFreeDays/.test(key) && !smokerDayWording[language].some((pattern) => pattern.test(text)))
    expect(missed.map(({ key, text }) => `${key}: ${text}`)).toEqual([])
  })

  it('the area name alone is never matched (G11)', () => {
    for (const [language, word] of [['en', 'Your Smoke-free points'], ['az', 'Tütünsüz sahəsi'], ['ja', '「たばこなし」の点数']] as const) {
      expect(smokerDayWording[language].some((pattern) => pattern.test(word)), language).toBe(false)
    }
  })

  it('every vaper flow runs the screen check, and the check covers the English patterns', () => {
    const check = readFileSync(join(flowsDirectory, 'subflows', 'assert-no-smoker-days.yaml'), 'utf8')
    const screenCheck = maestroRegExp(extractTextPatterns(check)[0] ?? '')
    for (const sample of ['8 smoke-free days so far', 'Smoke-free today?', 'That\'s okay. Every smoke-free day still counts.']) {
      expect(screenCheck.test(sample), sample).toBe(true)
    }
    expect(screenCheck.test('Your Smoke-free points stay as they are until your quit date.')).toBe(false)
    for (const flow of quitFlows.filter((candidate) => /SMOKER: vape$|TOBACCO: vape$/m.test(candidate.text))) {
      const runs = flow.text.split('subflows/assert-no-smoker-days.yaml').length - 1
      expect(runs, flow.name).toBeGreaterThanOrEqual(1)
    }
    const wording = flowNamed('quitplan-vaper-wording.yaml').text
    // Home, area detail, plan screen and check-in.
    expect(wording.split('subflows/assert-no-smoker-days.yaml').length - 1).toBeGreaterThanOrEqual(4)
  })
})

describe('Decision 61: the plan ends quietly at the first anniversary (ruling 7.1; quit-plan 6.3)', () => {
  const flow = flowNamed('quitplan-anniversary.yaml')

  it('the anniversary is a date, not "day 365 + 1": 1 Mar 2027 → 1 Mar 2028; 29 Feb 2028 → 1 Mar 2029', () => {
    expect(firstAnniversary('2027-03-01')).toBe('2028-03-01')
    expect(firstAnniversary('2028-02-29')).toBe('2029-03-01')
    expect(firstAnniversary('2026-12-02')).toBe('2027-12-02')
  })

  it('each part seeds the day before the anniversary, then moves the clock to the anniversary itself', () => {
    const clockMoves = [...flow.text.matchAll(/seed-quit-plan\?today=(\d{4}-\d{2}-\d{2})/g)].map((match) => match[1])
    const seeds = seedCalls(flow)
    expect(seeds).toHaveLength(4)
    expect(clockMoves).toHaveLength(4)
    seeds.forEach((seed, index) => {
      const anniversary = firstAnniversary(seed.QUIT_DATE ?? '')
      expect(clockMoves[index], `part ${index + 1}`).toBe(anniversary)
      expect(Date.parse(anniversary) - Date.parse(seed.TODAY ?? ''), `part ${index + 1}`).toBe(86_400_000)
    })
  })

  it('covers a vaper and a smoker, each with and without 3 slip days in the last 7 (ruling 7.1 row 3)', () => {
    const seeds = seedCalls(flow)
    const kinds = seeds.map((seed) => `${seed.TOBACCO}:${(seed.SLIPS ?? '').split(',').filter((day) => day !== '' && Number(day) < 6).length >= 3 ? 'slips' : 'calm'}`)
    expect(kinds.sort()).toEqual(['cigarettes:calm', 'cigarettes:slips', 'vape:calm', 'vape:slips'])
  })

  it('checks "no message of any kind" after every finish', () => {
    const steps = flow.text.slice(flow.text.indexOf('\n---\n'))
    const afterClock = steps.split(/openLink: tothe100:\/\/debug\/seed-quit-plan\?today=/).slice(1)
    expect(afterClock).toHaveLength(4)
    for (const part of afterClock) expect(part).toContain('subflows/assert-no-anniversary-message.yaml')
  })

  it.each(Object.keys(languages) as Array<keyof typeof languages>)('%s: no quit-plan string announces an anniversary or milestone', (language) => {
    const offending = quitPlanStrings(languages[language]).filter(({ text }) => anniversaryMessageWording.some((pattern) => pattern.test(text)))
    expect(offending).toEqual([])
  })
})

describe('Decision 62: no buddy prompt (ruling 7.2)', () => {
  it.each(Object.keys(languages) as Array<keyof typeof languages>)('%s: no quit-plan string tells, shares or invites', (language) => {
    const offending = quitPlanStrings(languages[language]).filter(({ text }) => buddyPromptWording.some((pattern) => pattern.test(text)))
    expect(offending).toEqual([])
  })

  it('the retired tellBuddy key is in no translation file', () => {
    for (const tree of Object.values(languages)) {
      const keys = new Set(flattenKeys(tree))
      for (const key of retiredQuitPlanKeys) expect(keys.has(key), key).toBe(false)
    }
  })

  it('quit-plan.md 10 has no buddy or share ID, and the flows check the plan screen for it', () => {
    expect(section10).not.toMatch(/`quit\.[a-zA-Z.]*(buddy|share|invite|tell)[a-zA-Z.]*`/i)
    expect(fullText(flowNamed('quitplan-vaper-setup.yaml'))).toContain(String.raw`text: '(?i).*\bbudd(y|ies)\b.*'`)
  })
})

describe('Quit-plan English the flows assert (core-i18n, quit-plan.md 12)', () => {
  const { t } = createI18n({ language: 'en' })
  const time = '04:00'
  const lines: Array<[string, Record<string, unknown>]> = [
    ['quitPlan.setup.title', { product: 'vape' }],
    ['pillar.smokeFree.pointsFromQuitVape', {}],
    ['quitPlan.setup.chooseFirst', {}],
    ['quitPlan.setup.savedToast', {}],
    ['quitPlan.change.savedToast', {}],
    ['quitPlan.stop.toast', {}],
    ['quitPlan.support', {}],
    ['pillar.smokeFree.pointsUpTomorrowVape', { time }],
    ['pillar.smokeFree.quitDayOneVape', { time }],
    ['pillar.smokeFree.pointsPausedVape', {}],
    ['pillar.smokeFree.pointsFromQuit', {}],
    ['checkIn.smokeFree.slippedReplyVape', {}],
    ['quitPlan.freeDays', { product: 'vape', count: 8 }],
    ['quitPlan.how.slips', { product: 'vape' }],
    ['pillar.smokeFree.quitDay', { day: 12 }],
  ]

  it.each(lines)('%s is asserted by a flow, as core-i18n has it', (key, values) => {
    const english = t(key, values)
    expect(english).not.toBe(key)
    expect(quitFlows.some((flow) => flowShowsText(fullText(flow), english)), `${key}: "${english}"`).toBe(true)
  })
})
