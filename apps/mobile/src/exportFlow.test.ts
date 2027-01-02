import type { ServerDataExport } from '@tothe100/platform-sync'
import { buildExportDocument, createExportMyData, exportFileName, type ExportDocument, type ExportMyDataDeps, type ExportPhase } from './exportFlow'

// Export my data (PD4; Hirao's F15 plan 4): app lock first, then the file, the share sheet, and no file left behind.

const now = new Date(2026, 11, 2, 9, 30)

const serverCopy: ServerDataExport = {
  format: 'tothe100-server-export',
  formatVersion: 1,
  exportedAt: '2026-12-02T09:30:00.000Z',
  userId: 'u1',
  account: { email: null, createdAt: null, lastSignInAt: null, providers: [] },
  healthErase: { erasedAt: null },
  tables: { checkins: [] },
}

const translate = (key: string) => key

const phoneDocument = (): ExportDocument =>
  buildExportDocument({
    tables: { checkins: [{ id: 'c1', day: '2026-12-01' }] },
    translate,
    serverSection: { serverIncluded: false, server: null, reason: 'noAccount' },
    settings: { appLock: true, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, checkInReminderOn: true, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00', notificationDetails: false },
    appVersion: '1.0.0 (42)',
    now,
  })

const openGate: ExportMyDataDeps['gate'] = { state: () => 'open', run: (work) => work(new AbortController().signal), onChange: () => () => undefined }

type Fake = ExportMyDataDeps & { files: Map<string, string>; shared: string[]; phases: ExportPhase['kind'][] }

const fakeDeps = (overrides: Partial<ExportMyDataDeps> = {}): Fake => {
  const files = new Map<string, string>()
  const shared: string[] = []
  return {
    files,
    shared,
    phases: [],
    confirmIdentity: async () => true,
    buildDocument: async () => phoneDocument(),
    writeFile: async (name, contents) => {
      const uri = `file:///cache/export/${name}`
      files.set(uri, contents)
      return uri
    },
    share: async (uri) => {
      // The sheet reads the file while it is open.
      expect(files.has(uri)).toBe(true)
      shared.push(uri)
    },
    closeShare: () => undefined,
    endAbandonedShare: async () => false,
    folderClears: () => 0,
    removeFile: async (uri) => void files.delete(uri),
    now: () => now,
    gate: openGate,
    ...overrides,
  }
}

const run = async (deps: Fake) => createExportMyData(deps)((phase) => deps.phases.push(phase.kind))

describe('exportFileName', () => {
  it('is tothe100-export-YYYY-MM-DD.json on the phone’s local date', () => {
    expect(exportFileName(new Date(2026, 0, 5, 23, 59))).toBe('tothe100-export-2026-01-05.json')
  })
})

describe('buildExportDocument (F15 plan 4 format)', () => {
  it('keeps the phone and the server apart, and says when the server is not included', () => {
    const document = phoneDocument()
    expect(document).toMatchObject({
      format: 'tothe100-export',
      formatVersion: 2,
      appVersion: '1.0.0 (42)',
      phone: { tables: { checkins: [{ id: 'c1', day: '2026-12-01' }] }, settings: { appLock: true, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, checkInReminderOn: true, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00', notificationDetails: false } },
      serverIncluded: false,
      serverNotIncludedReason: 'noAccount',
      server: null,
    })
    expect(document.exportedAt).toBe(now.toISOString())
  })

  it('has the server section unmerged when signed in and online', () => {
    const document = buildExportDocument({
      tables: {},
      translate,
      serverSection: { serverIncluded: true, server: serverCopy },
      settings: { appLock: false, needHelpCountry: null, checkInTime: null, language: null, weightUnit: null, lengthUnit: null, extrasEveryDay: false, checkInReminderOn: true, weeklyReviewReminderOn: true, weeklyReviewTime: '18:00', notificationDetails: false },
      appVersion: '1.0.0',
      now,
    })
    expect(document.serverIncluded).toBe(true)
    expect(document.serverNotIncludedReason).toBeNull()
    expect(document.server).toBe(serverCopy)
  })

  it('has no database key or sync internals', () => {
    const text = JSON.stringify(phoneDocument())
    expect(text).not.toMatch(/sync_outbox|sync_state|databaseKey|PRAGMA key/)
  })
})

describe('createExportMyData', () => {
  it('builds the file, opens the share sheet, then deletes the file', async () => {
    const deps = fakeDeps()
    expect(await run(deps)).toBe('shared')
    expect(deps.shared).toEqual(['file:///cache/export/tothe100-export-2026-12-02.json'])
    expect(deps.files.size).toBe(0)
    expect(deps.phases).toEqual(['preparing', 'sharing', 'idle'])
  })

  it('writes the document as JSON', async () => {
    let written = ''
    const deps = fakeDeps({
      writeFile: async (name, contents) => {
        written = contents
        return `file:///cache/export/${name}`
      },
    })
    await run(deps)
    expect(JSON.parse(written)).toEqual(phoneDocument())
  })

  it('with app lock on, a cancelled prompt prepares nothing (AL23)', async () => {
    const buildDocument = jest.fn(async () => phoneDocument())
    const deps = fakeDeps({ confirmIdentity: async () => false, buildDocument })
    expect(await run(deps)).toBe('notConfirmed')
    expect(buildDocument).not.toHaveBeenCalled()
    expect(deps.shared).toEqual([])
    expect(deps.phases).toEqual(['idle'])
  })

  it('a prompt that throws counts as not confirmed: nothing prepared, no unhandled rejection', async () => {
    const buildDocument = jest.fn(async () => phoneDocument())
    const deps = fakeDeps({ confirmIdentity: async () => Promise.reject(new Error('biometrics unavailable')), buildDocument })
    expect(await run(deps)).toBe('notConfirmed')
    expect(buildDocument).not.toHaveBeenCalled()
    expect(deps.phases).toEqual(['idle'])
  })

  it('asks app lock before every export, not once per screen', async () => {
    const confirmIdentity = jest.fn(async () => true)
    const deps = fakeDeps({ confirmIdentity })
    await run(deps)
    await run(deps)
    expect(confirmIdentity).toHaveBeenCalledTimes(2)
  })

  it('a file that can’t be built or written fails, with nothing shared', async () => {
    const deps = fakeDeps({ buildDocument: async () => Promise.reject(new Error('disk')) })
    expect(await run(deps)).toBe('failed')
    expect(deps.shared).toEqual([])
    expect(deps.phases).toEqual(['preparing', 'failed'])
  })

  it('a share sheet that can’t open fails, and the file is still deleted', async () => {
    const deps = fakeDeps({ share: async () => Promise.reject(new Error('no sheet')) })
    expect(await run(deps)).toBe('failed')
    expect(deps.files.size).toBe(0)
    expect(deps.phases).toEqual(['preparing', 'sharing', 'failed'])
  })

  it('a second tap while one runs does nothing; once it finishes, a new export works', async () => {
    const closers: (() => void)[] = []
    const deps = fakeDeps({ share: () => new Promise<void>((resolve) => void closers.push(resolve)) })
    const exportMyData = createExportMyData(deps)
    const first = exportMyData(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await exportMyData(() => undefined)).toBe('failed')
    closers.shift()?.()
    expect(await first).toBe('shared')
    const second = exportMyData(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 0))
    closers.shift()?.()
    expect(await second).toBe('shared')
  })

  describe('a tap while the last export still waits for its sheet (RF-138)', () => {
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
    const startWaiting = async (overrides: Partial<ExportMyDataDeps> = {}) => {
      const steps: string[] = []
      const closers: (() => void)[] = []
      const deps = fakeDeps({
        writeFile: async (name) => {
          steps.push('write')
          return `file:///cache/export/${name}`
        },
        removeFile: async () => {
          await settle()
          steps.push('delete')
        },
        share: () => {
          steps.push('share')
          return new Promise<void>((resolve) => void closers.push(resolve))
        },
        endAbandonedShare: async () => {
          closers.shift()?.()
          return true
        },
        ...overrides,
      })
      const exportMyData = createExportMyData(deps)
      const phases: string[] = []
      const tap = () => exportMyData((phase) => void phases.push(phase.kind))
      const first = tap()
      await settle()
      return { steps, closers, phases, tap, first }
    }

    it('the sheet is gone: the old file is deleted before the new one is written', async () => {
      const { steps, closers, tap, first } = await startWaiting()
      expect(steps).toEqual(['write', 'share'])
      const second = tap()
      expect(await first).toBe('shared')
      await settle()
      expect(steps).toEqual(['write', 'share', 'delete', 'write', 'share'])
      closers.shift()?.()
      expect(await second).toBe('shared')
      expect(steps.at(-1)).toBe('delete')
    })

    it('two quick taps start one export', async () => {
      const { steps, closers, tap } = await startWaiting()
      const taps = [tap(), tap()]
      await settle()
      await settle()
      await settle()
      expect(steps.filter((step) => step === 'share')).toHaveLength(2)
      closers.forEach((close) => close())
      expect((await Promise.all(taps)).sort()).toEqual(['failed', 'shared'])
    })

    it.each<[string, () => Promise<boolean>]>([
      ['says no', async () => false],
      ['fails', async () => Promise.reject(new Error('no module'))],
    ])('the phone %s: nothing changes, and the row shows nothing new', async (_name, endAbandonedShare) => {
      const { steps, closers, phases, tap, first } = await startWaiting({ endAbandonedShare })
      expect(await tap()).toBe('failed')
      expect(steps).toEqual(['write', 'share'])
      expect(phases).toEqual(['preparing', 'sharing'])
      closers.shift()?.()
      expect(await first).toBe('shared')
    })

    it('while the file is being prepared the phone isn’t even asked', async () => {
      const endAbandonedShare = jest.fn(async () => true)
      let build: () => void = () => undefined
      const { tap, first, closers, phases } = await startWaiting({ endAbandonedShare, buildDocument: () => new Promise((resolve) => (build = () => resolve(phoneDocument()))) })
      expect(await tap()).toBe('failed')
      expect(endAbandonedShare).not.toHaveBeenCalled()
      expect(phases).toEqual(['preparing'])
      build()
      await settle()
      closers.shift()?.()
      expect(await first).toBe('shared')
    })
  })

  it.each(['buildDocument', 'writeFile'] as const)('RF-126: a sign-in cuts it off during %s: nothing shared, no file left', async (step) => {
    const cutOff = new AbortController()
    const deps = fakeDeps({ gate: { ...openGate, run: (work) => work(cutOff.signal) } })
    const real = deps[step] as (...args: unknown[]) => Promise<never>
    const writeFile = jest.fn(deps.writeFile)
    const during = async (...args: unknown[]) => {
      const result = await real(...args)
      cutOff.abort()
      return result
    }
    expect(await run({ ...deps, writeFile, [step]: during })).toBe('failed')
    // Cut off before the write, the data never reaches a file at all.
    expect(writeFile).not.toHaveBeenCalled()
    expect(deps.shared).toEqual([])
    expect(deps.files.size).toBe(0)
  })

  it.each([
    ['otherAccount', false],
    ['rechecking', true],
  ] as const)('the account changes to %s while the share sheet is open: the file is still there: %s (RF-126)', async (nextState, isKept) => {
    let state: ReturnType<ExportMyDataDeps['gate']['state']> = 'open'
    const listeners = new Set<() => void>()
    const deps: Fake = fakeDeps({
      gate: {
        ...openGate,
        state: () => state,
        onChange: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      },
      share: async (uri) => {
        state = nextState
        listeners.forEach((listener) => listener())
        expect(deps.files.has(uri)).toBe(isKept)
      },
    })
    expect(await run(deps)).toBe('shared')
    expect(deps.files.size).toBe(0)
    expect(listeners.size).toBe(0)
  })

  it.each([
    ['otherAccount', false],
    ['otherAccount', true],
    ['rechecking', false],
    ['unreadable', false],
  ] as const)('the account changes to %s while the share sheet is open (the file can’t be deleted: %s): what the sheet does (RF-138)', async (nextState, isStuck) => {
    let state: ReturnType<ExportMyDataDeps['gate']['state']> = 'open'
    let tellGate: () => void = () => undefined
    let closeSheet: () => void = () => undefined
    const steps: string[] = []
    const deps = fakeDeps({
      gate: {
        ...openGate,
        state: () => state,
        onChange: (listener) => {
          tellGate = listener
          return () => undefined
        },
      },
      share: () => new Promise<void>((resolve) => (closeSheet = resolve)),
      closeShare: () => {
        steps.push('close the sheet')
        closeSheet()
      },
      removeFile: async () => {
        steps.push('delete the file')
        if (isStuck) throw new Error('disk')
      },
    })
    const exportMyData = createExportMyData(deps)
    const first = exportMyData(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 0))
    state = nextState
    tellGate()
    await new Promise((resolve) => setTimeout(resolve, 0))
    if (nextState !== 'otherAccount') {
      expect(steps).toEqual([])
      closeSheet()
      await first
      return
    }
    expect(steps.slice(0, 2)).toEqual(['delete the file', 'close the sheet'])
    expect(await first).toBe('shared')
    // The waiting export has ended, so the next one isn't blocked.
    state = 'open'
    const second = exportMyData(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 0))
    closeSheet()
    expect(await second).toBe('shared')
  })

  it.each(['before', 'after'] as const)('the account changes in the moment the sheet is asked for (%s the call): the sheet is closed last (RF-138)', async (moment) => {
    let state: ReturnType<ExportMyDataDeps['gate']['state']> = 'open'
    let tellGate: () => void = () => undefined
    let closeSheet: () => void = () => undefined
    const steps: string[] = []
    const change = () => {
      state = 'otherAccount'
      tellGate()
    }
    const deps = fakeDeps({
      gate: {
        ...openGate,
        state: () => state,
        onChange: (listener) => {
          tellGate = listener
          return () => undefined
        },
      },
      share: () => {
        if (moment === 'before') change()
        steps.push('ask for the sheet')
        const closed = new Promise<void>((resolve) => (closeSheet = resolve))
        if (moment === 'after') change()
        return closed
      },
      closeShare: () => {
        steps.push('close the sheet')
        closeSheet()
      },
      removeFile: async () => void steps.push('delete the file'),
    })
    expect(await run(deps)).toBe('shared')
    const closedAt = steps.indexOf('close the sheet')
    expect(closedAt).toBeGreaterThan(steps.indexOf('ask for the sheet'))
    expect(closedAt).toBeGreaterThan(steps.indexOf('delete the file'))
    expect(steps.filter((step) => step === 'close the sheet')).toHaveLength(1)
  })

  it('RF-126: the file is ready but the data is closed by then: deleted, not shared', async () => {
    const deps = fakeDeps({ gate: { ...openGate, state: () => 'switching' } })
    expect(await run(deps)).toBe('failed')
    expect(deps.shared).toEqual([])
    expect(deps.files.size).toBe(0)
  })
})
