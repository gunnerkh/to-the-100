import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { proposedCheckInFlowTestIds } from './checkInTestIds'
import { extractSubflowFiles, extractTestIds, isRunnableByDefault, listFlows } from './flows'
import type { FlowFile } from './flows'
import { isValidTestId } from './testIds'

// The check-in flows are written before the screens (tag `pending`). These checks keep them on one list of
// proposed test IDs, so matching them to Sulaman's real IDs later is one change in checkInTestIds.ts.
const flowsDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'flows')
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

// IDs of screens that don't exist yet. Onboarding and tab IDs are real and checked in flows.test.ts.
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
    '%s is pending until the check-in screens exist',
    (_name, flow) => {
      expect(flow.tags).toContain('pending')
      expect(isRunnableByDefault(flow)).toBe(false)
    },
  )

  it.each(checkInFlows.map((flow) => [flow.name, flow] as const))(
    '%s uses only the proposed check-in, Home and quit IDs',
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
