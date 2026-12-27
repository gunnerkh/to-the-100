import type { SqlDatabase } from '@tothe100/platform-storage'
import type { AccountGate } from './accountGate'
import { exportFileName, type ExportPhase } from './exportFlow'
import { createAppExportMyData } from './exportServices'
import { shareExportFile } from './exportShareSheet'
import { cacheUri, phoneFiles } from './fileSystemTestHarness'
import type { ExportSources } from './sync'

jest.mock('./exportShareSheet', () => ({ closeExportShareSheet: jest.fn(), endAbandonedExportShare: jest.fn(), shareExportFile: jest.fn() }))
jest.mock('./exportFlow', () => ({ ...jest.requireActual<object>('./exportFlow'), buildExportDocument: () => ({ days: ['2026-12-27', '2026-12-28'] }) }))
jest.mock('@tothe100/platform-storage', () => ({
  ...jest.requireActual<object>('@tothe100/platform-storage'),
  exportLocalData: async () => ({}),
  readFirstScoreMark: async () => null,
  readLastAppOpenDay: async () => null,
}))

// "Export my data" shares the file only when all of it is written.

const share = jest.mocked(shareExportFile)
const openGate: Pick<AccountGate, 'run' | 'state' | 'onChange'> = {
  run: (work) => work(new AbortController().signal),
  state: () => 'open',
  onChange: () => () => undefined,
}
// The readers above answer without it: a statement that still reaches the database fails the test.
const notUsed = async (): Promise<never> => {
  throw new Error('This test has no database')
}
const noDatabase: SqlDatabase = { execute: notUsed, run: notUsed, getAll: notUsed, getFirst: notUsed, transaction: notUsed, close: notUsed }
const openSources = async (): Promise<ExportSources> => ({ db: noDatabase, invoke: null, sendWaitingErase: async () => undefined })
const exportedFiles = () => [...phoneFiles.contents.keys()].filter((uri) => uri.startsWith(`${cacheUri}export/`))

const startExport = () => {
  const phases: ExportPhase['kind'][] = []
  const outcome = createAppExportMyData(openSources, async () => true, openGate)(({ kind }) => phases.push(kind))
  return { outcome, phases }
}

let sharedContents: string | undefined

beforeEach(() => {
  phoneFiles.contents.clear()
  phoneFiles.writeError = null
  phoneFiles.failingDeletes.clear()
  sharedContents = undefined
  share.mockReset().mockImplementation(async (uri) => {
    sharedContents = phoneFiles.contents.get(uri)
  })
})

it('shares the whole file, and keeps none afterwards', async () => {
  const { outcome, phases } = startExport()
  expect(await outcome).toBe('shared')
  expect(phases).toEqual(['preparing', 'sharing', 'idle'])
  expect(sharedContents).toBe(JSON.stringify({ days: ['2026-12-27', '2026-12-28'] }, null, 2))
  expect(exportedFiles()).toEqual([])
})

it.each([0, 1])('says that it failed when the file can’t be written, shares nothing and leaves no part of it (failed deletes: %i)', async (failedDeletes) => {
  phoneFiles.failingDeletes.set(`${cacheUri}export/${exportFileName(new Date())}`, failedDeletes)
  phoneFiles.writeError = new Error('No space left on the phone')
  const { outcome, phases } = startExport()
  expect(await outcome).toBe('failed')
  expect(phases).toEqual(['preparing', 'failed'])
  expect(share).not.toHaveBeenCalled()
  expect(exportedFiles()).toEqual([])
})
