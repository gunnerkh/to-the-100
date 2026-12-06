import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { proposedCheckInFlowTestIds } from './checkInTestIds'
import { extractSubflowFiles, extractTestIds, isRunnableByDefault, listFlows } from './flows'
import type { FlowFile } from './flows'
import { isValidTestId } from './testIds'

// The check-in flows were written before the screens; the check-in is on main now, so they are not `pending` (team
// decision T-RS4, RF-41). These checks keep them on one list of test IDs (checkInTestIds.ts) and check every ID they
// select against the app's source, so a renamed ID fails here and not first on a device.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const appIds = readAppTestIds(join(packageRoot, '..', 'mobile', 'src'), new Set(flattenKeys(en)))
const checkInFlows = listFlows(flowsDirectory).filter((flow) => flow.tags.includes('checkIn'))

/** The flow's own text plus every subflow it runs, recursively. */
const withSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return withSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]

const idsUsedBy = (flow: FlowFile): string[] => withSubflows(flow.path, flow.text).flatMap(extractTestIds)

// The check-in, Home and quit IDs, kept on the list in checkInTestIds.ts.
const isProposedArea = (testId: string): boolean => /^(checkIn|home|quit)\./.test(testId)

describe('Check-in flows', () => {
  it('cover the main path, unanswered vs no, edit after Done and quit mode', () => {
    expect(checkInFlows.map((flow) => flow.name).sort()).toEqual([
      'checkin-edit-after-done.yaml',
      'checkin-happy-path.yaml',
      'checkin-quit-mode.yaml',
      'checkin-unanswered-vs-no.yaml',
    ])
  })

  it.each(checkInFlows.map((flow) => [flow.name, flow] as const))(
    '%s is not pending: the check-in is on main (T-RS4)',
    (_name, flow) => {
      expect(flow.tags).not.toContain('pending')
      expect(isRunnableByDefault(flow)).toBe(true)
    },
  )

  it.each(checkInFlows.map((flow) => [flow.name, flow] as const))('%s selects only IDs the app sets', (_name, flow) => {
    expect([...new Set(idsUsedBy(flow))].filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it.each(checkInFlows.map((flow) => [flow.name, flow] as const))(
    '%s uses only the listed check-in, Home and quit IDs',
    (_name, flow) => {
      const unknown = idsUsedBy(flow).filter((testId) => isProposedArea(testId) && !proposedCheckInFlowTestIds.includes(testId))
      expect(unknown).toEqual([])
    },
  )

  it('use every proposed ID at least once, so the list has no dead entries', () => {
    const used = new Set(checkInFlows.flatMap(idsUsedBy))
    expect(proposedCheckInFlowTestIds.filter((testId) => !used.has(testId))).toEqual([])
  })

  it('propose only IDs that follow the convention, and each once', () => {
    expect(proposedCheckInFlowTestIds.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(proposedCheckInFlowTestIds).size).toBe(proposedCheckInFlowTestIds.length)
  })

  it('time the main path from "Start check-in" to Done against 30 seconds', () => {
    const flow = checkInFlows.find((candidate) => candidate.name === 'checkin-happy-path.yaml')
    const text = flow?.text ?? ''
    const start = text.indexOf('output.checkInStartedAt = Date.now()')
    const tapStart = text.indexOf('id: home.today.startCheckIn', start)
    const done = text.indexOf('id: checkIn.footer.done\n', tapStart)
    const check = text.indexOf('assertTrue: ${Date.now() - output.checkInStartedAt < 30000}')
    expect(start).toBeGreaterThan(-1)
    expect(tapStart).toBeGreaterThan(start)
    expect(done).toBeGreaterThan(tapStart)
    expect(check).toBeGreaterThan(done)
  })
})
