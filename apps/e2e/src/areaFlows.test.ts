import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { areaEntryTestIds, areaIdsAwaitingApp, areaPillarIds, areaRulingCopy, areasToAddTestIds, proposedAreaFlowTestIds, retiredAreaCopy } from './areaTestIds'
import { extractSubflowFiles, extractTestIds, isRunnableByDefault, listFlows, listSubflows } from './flows'
import type { FlowFile } from './flows'
import { readingsAreaTestIds } from './healthNumbersTestIds'
import { isValidTestId } from './testIds'

// F8 flows (area detail and How your score works), written before the screens. F8 is on main, so they are not
// `pending` (team decision T-RS4, RF-41). These checks keep them on one list of IDs that matches the spec
// (pillar-detail 19) and the app's source, and keep the copy that rulings fixed (K4, K5 with Dr. Fatima's #94
// wording, F1, F2) the same in every flow. Plan: docs/qa/f8-test-plan.md.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const specPath = join(packageRoot, '..', '..', 'docs', 'design', 'pillar-detail.md')
const flows = listFlows(flowsDirectory)
const allFiles = [...flows, ...listSubflows(flowsDirectory)]
const areaFlows = flows.filter((flow) => flow.tags.includes('area'))
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))

/** The Maestro command each `id:` line belongs to (the nearest `- command:` above it), for every line that selects `testId`. */
const commandsSelecting = (text: string, testId: string): string[] => {
  const lines = text.split('\n')
  return lines.flatMap((line, index) => {
    if (!new RegExp(`(?<![A-Za-z])id:\\s*${testId.replaceAll('.', '\\.')}\\s*$`).test(line)) return []
    const command = lines
      .slice(0, index + 1)
      .reverse()
      .map((candidate) => /^\s*- (\w+):/.exec(candidate)?.[1])
      .find((name) => name !== undefined)
    return [command ?? '']
  })
}

const withSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return withSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]
const fullText = (flow: FlowFile): string => withSubflows(flow.path, flow.text).join('\n')
const idsUsedBy = (flow: FlowFile): string[] => withSubflows(flow.path, flow.text).flatMap(extractTestIds)

// IDs of screens F8 adds. Home, check-in and Need help IDs are checked by their own test files.
const isAreaId = (testId: string): boolean =>
  /^(area|scoreInfo)\./.test(testId) || (proposedAreaFlowTestIds.includes(testId) && !testId.startsWith('home.area.'))

// Section 19 of the spec, where the test IDs are listed.
const spec = readFileSync(specPath, 'utf8')
const section19 = spec.slice(spec.indexOf('## 19. Test IDs'), spec.indexOf('## 20. Build notes'))

/** The spec writes IDs in short forms: `area.detail.pillar.<pillarId>`, `.state.error`, `.row0` … `.row6`. */
const specListsId = (testId: string): boolean => {
  const segments = testId.split('.')
  const last = segments.at(-1) ?? ''
  const parent = segments.slice(0, -1).join('.')
  const templated = [`${parent}.<pillarId>`, `${parent}.<componentId>`]
  const forms = [
    testId,
    ...((areaPillarIds as readonly string[]).includes(last) ? templated : []),
    ...(/^area\.detail\.(part|points\.part)\./.test(testId) ? templated : []),
    `.${segments.slice(-2).join('.')}`,
    `.${last}`,
  ]
  const inBackticks = forms.some((form) => section19.includes(`\`${form}\``))
  const rowInRange = /^row[0-6]$/.test(last) && section19.includes(`\`${parent}.row0\``)
  // "`area.detail.reading.bloodPressure` (`bloodSugar`, `cholesterol`)": a bare last segment next to its parent.
  const siblingListed = section19.includes(`\`${last}\``) && section19.includes(`\`${parent}.`)
  // A short form only counts when the full parent is listed in the same section.
  const parentListed = segments.length <= 2 || section19.includes(`\`${parent}`) || section19.includes(`\`${segments[0]}.`)
  return (inBackticks || rowInRange || siblingListed) && parentListed
}

const escapeForFlow = (text: string): string => text.replace(/[.()?]/g, (character) => `\\${character}`).replaceAll("'", "''")

describe('Area detail flows (F8)', () => {
  it('cover entry points, How your score works, Building, Smoke-free K5/K6, health off, focus K2 and 200% text', () => {
    expect(areaFlows.map((flow) => flow.name)).toEqual([
      'area-building.yaml',
      'area-entry-points.yaml',
      'area-focus.yaml',
      'area-health-off.yaml',
      'area-large-text-az.yaml',
      'area-large-text-ja.yaml',
      'area-readings.yaml',
      'area-smoke-free.yaml',
      'scoreinfo-screen.yaml',
    ])
  })

  it.each(areaFlows.map((flow) => [flow.name, flow] as const))('%s is not pending: F8 is on main (T-RS4)', (_name, flow) => {
    expect(flow.tags).not.toContain('pending')
    expect(isRunnableByDefault(flow)).toBe(true)
  })

  it.each(areaFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets (or named as waiting)', (_name, flow) => {
    const ids = [...new Set(idsUsedBy(flow))]
    expect(ids.filter((testId) => !appHasTestId(appIds, testId) && !(testId in areaIdsAwaitingApp))).toEqual([])
  })

  it('the IDs named as waiting are still missing from the app, and are only ever asserted as not visible', () => {
    for (const testId of Object.keys(areaIdsAwaitingApp)) {
      expect(appHasTestId(appIds, testId), `${testId} is in the app now: remove it from areaIdsAwaitingApp`).toBe(false)
      const commands = allFiles.flatMap((flow) => commandsSelecting(flow.text, testId))
      expect(commands.length, testId).toBeGreaterThan(0)
      expect(new Set(commands), testId).toEqual(new Set(['assertNotVisible']))
    }
  })

  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s uses only the proposed F8, Areas to add and readings IDs', (_name, flow) => {
    const known = [...proposedAreaFlowTestIds, ...areasToAddTestIds, ...readingsAreaTestIds]
    const unknown = extractTestIds(flow.text).filter((testId) => isAreaId(testId) && !known.includes(testId))
    expect(unknown).toEqual([])
  })

  it('use every proposed ID at least once, so the list has no dead entries', () => {
    const used = new Set(allFiles.flatMap((flow) => extractTestIds(flow.text)))
    expect(proposedAreaFlowTestIds.filter((testId) => !used.has(testId))).toEqual([])
  })

  it('use every Areas to add ID on the list, and the app sets each of them', () => {
    const used = new Set(allFiles.flatMap((flow) => extractTestIds(flow.text)))
    expect(areasToAddTestIds.filter((testId) => !used.has(testId) || !appHasTestId(appIds, testId))).toEqual([])
    expect(new Set(areasToAddTestIds).size).toBe(areasToAddTestIds.length)
  })

  it('propose only IDs that follow the convention, each once, and each listed in pillar-detail 19', () => {
    expect(proposedAreaFlowTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(proposedAreaFlowTestIds).size).toBe(proposedAreaFlowTestIds.length)
    // Entry IDs live on other screens (Me, the toast host, the quit plan) and are not in section 19's own list.
    const onF8Screens = proposedAreaFlowTestIds.filter((testId) => !areaEntryTestIds.includes(testId))
    expect(onF8Screens.filter((testId) => !specListsId(testId))).toEqual([])
  })

  it('open all 11 areas from Home in the entry-point flow', () => {
    const flow = areaFlows.find((candidate) => candidate.name === 'area-entry-points.yaml')
    const ids = flow ? idsUsedBy(flow) : []
    for (const pillarId of areaPillarIds) {
      expect(ids, pillarId).toContain(`home.area.${pillarId}`)
      expect(ids, pillarId).toContain(`area.detail.pillar.${pillarId}`)
    }
  })

  it('check all 11 How your score works area rows', () => {
    const flow = areaFlows.find((candidate) => candidate.name === 'scoreinfo-screen.yaml')
    const ids = flow ? idsUsedBy(flow) : []
    for (const pillarId of areaPillarIds) expect(ids, pillarId).toContain(`scoreInfo.area.${pillarId}`)
  })
})

describe('Copy fixed by rulings, in every flow that checks it', () => {
  it('K5: both Smoke-free lines use Dr. Fatima\'s wording of 1 Dec 2026 (#94)', () => {
    const text = areaFlows.map(fullText).join('\n')
    expect(text).toContain(escapeForFlow(areaRulingCopy.smokeFreeQuitMethod))
    expect(text).toContain(escapeForFlow(areaRulingCopy.smokeFreePointsFromQuit))
  })

  it('F2: "What it isn\'t" is the approved text', () => {
    const flow = areaFlows.find((candidate) => candidate.name === 'scoreinfo-screen.yaml')
    expect(flow?.text).toContain(escapeForFlow(areaRulingCopy.whatItIsnt))
  })

  // A retired line may only appear as something that must NOT be on screen.
  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s never expects retired wording on screen', (_name, flow) => {
    const lines = flow.text.split('\n')
    lines.forEach((line, index) => {
      if (line.trimStart().startsWith('#')) return
      if (!retiredAreaCopy.some((phrase) => line.includes(phrase))) return
      expect(lines[index - 1]?.trim(), `${flow.name}:${index + 1}`).toBe('- assertNotVisible:')
    })
  })

  // K4: the "Full method and sources" link is hidden in v1; no flow taps it or expects it.
  it.each(allFiles.map((flow) => [flow.name, flow] as const))('%s only checks that the method link is absent (K4)', (_name, flow) => {
    const lines = flow.text.split('\n')
    lines.forEach((line, index) => {
      if (!/id: scoreInfo\.screen\.methodLink\s*$/.test(line)) return
      expect(lines[index - 1]?.trim(), `${flow.name}:${index + 1}`).toBe('- assertNotVisible:')
    })
  })
})
