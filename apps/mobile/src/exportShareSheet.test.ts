import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Platform } from 'react-native'
import { closeExportShareSheet, endAbandonedExportShare, shareExportFile } from './exportShareSheet'

// The share sheet of "Export my data" (RF-138). The real sheet is checked on the simulator and on an iPhone.

type MockModule = { share: jest.Mock; dismiss: jest.Mock; endAbandoned: jest.Mock }

let mockModule: MockModule | null = null
const mockShareAsync = jest.fn(async () => undefined)

jest.mock('expo', () => ({ requireOptionalNativeModule: (name: string) => (name === 'ExportShareSheet' ? mockModule : null) }))
jest.mock('expo-sharing', () => ({ shareAsync: (...args: []) => mockShareAsync(...args) }))
jest.mock('./i18n', () => ({ i18n: { t: (key: string) => (key === 'app.name' ? 'To-the-100' : key) } }))

const uri = 'file:///cache/export/tothe100-export-2026-12-02.json'
const setPlatform = (os: 'ios' | 'android') => jest.replaceProperty(Platform, 'OS', os)

beforeEach(() => {
  mockModule = { share: jest.fn(async () => undefined), dismiss: jest.fn(async () => undefined), endAbandoned: jest.fn(async () => true) }
  mockShareAsync.mockClear()
})
afterEach(() => jest.restoreAllMocks())

describe('on iPhone', () => {
  beforeEach(() => void setPlatform('ios'))

  it('opens our own sheet with the app name as its title', async () => {
    await shareExportFile(uri)
    expect(mockModule?.share.mock.calls).toEqual([[uri, 'To-the-100']])
    expect(mockShareAsync).not.toHaveBeenCalled()
  })

  it('without the module the export fails; it never falls back to expo-sharing', async () => {
    mockModule = null
    await expect(shareExportFile(uri)).rejects.toThrow('not in this build')
    expect(mockShareAsync).not.toHaveBeenCalled()
  })

  it('the native module has the names the app asks for', () => {
    const folder = join(__dirname, '..', 'modules', 'export-share-sheet')
    const swift = readFileSync(join(folder, 'ios', 'ExportShareSheetModule.swift'), 'utf8')
    const { apple } = JSON.parse(readFileSync(join(folder, 'expo-module.config.json'), 'utf8')) as { apple: { modules: string[] } }
    expect(swift).toContain('Name("ExportShareSheet")')
    expect(swift).toContain('AsyncFunction("share")')
    expect(swift).toContain('AsyncFunction("dismiss")')
    expect(swift).toContain('AsyncFunction("endAbandoned")')
    expect(swift).toContain(`class ${apple.modules[0]}: Module`)
  })

  it.each([true, false])('ending an abandoned share gives the module’s answer: %s', async (answer) => {
    mockModule?.endAbandoned.mockResolvedValue(answer)
    expect(await endAbandonedExportShare()).toBe(answer)
  })

  it('without the module there is nothing to end', async () => {
    mockModule = null
    expect(await endAbandonedExportShare()).toBe(false)
  })

  it('closes the sheet', () => {
    closeExportShareSheet()
    expect(mockModule?.dismiss).toHaveBeenCalledTimes(1)
  })

  it.each<[string, () => MockModule | null]>([
    ['the module is missing', () => null],
    ['it throws', () => ({ share: jest.fn(), endAbandoned: jest.fn(), dismiss: jest.fn(() => { throw new Error('native') }) })],
    ['it rejects', () => ({ share: jest.fn(), endAbandoned: jest.fn(), dismiss: jest.fn(async () => Promise.reject(new Error('native'))) })],
    ['it never answers', () => ({ share: jest.fn(), endAbandoned: jest.fn(), dismiss: jest.fn(() => new Promise(() => undefined)) })],
  ])('closing never throws and gives nothing to wait for: %s', async (_name, module) => {
    mockModule = module()
    expect(closeExportShareSheet()).toBeUndefined()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
})

describe('on Android (RF-166)', () => {
  beforeEach(() => void setPlatform('android'))

  it('keeps expo-sharing, and closing does nothing', async () => {
    await shareExportFile(uri)
    expect(mockShareAsync.mock.calls).toEqual([[uri, { mimeType: 'application/json', UTI: 'public.json' }]])
    closeExportShareSheet()
    expect(mockModule?.share).not.toHaveBeenCalled()
    expect(mockModule?.dismiss).not.toHaveBeenCalled()
    expect(await endAbandonedExportShare()).toBe(false)
    expect(mockModule?.endAbandoned).not.toHaveBeenCalled()
  })
})
