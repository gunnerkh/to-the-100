import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Platform } from 'react-native'
import { databaseExists, keepDatabaseOutOfBackups } from './databaseFile'

// RF-191. The mark itself is set by iOS, so only a build on a phone proves it.
const folderPath = '/var/mobile/My App/Documents/SQLite'
const folderUri = 'file:///var/mobile/My%20App/Documents/SQLite'
const mockExclude = jest.fn<Promise<void>, [string]>()
const mockBuild = { hasModule: true }
const mockFiles = new Set<string>()

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: (name: string) => (mockBuild.hasModule && name === 'BackupExclusion' ? { excludeFolder: (uri: string) => mockExclude(uri) } : null),
}))
jest.mock('expo-sqlite', () => ({ defaultDatabaseDirectory: '/var/mobile/My App/Documents/SQLite' }))
jest.mock('expo-file-system', () => ({
  File: class {
    exists: boolean
    constructor(folder: string, name: string) {
      this.exists = mockFiles.has(`${folder}/${name}`)
    }
  },
}))

let warn: jest.SpyInstance

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'ios')
  mockExclude.mockReset().mockResolvedValue(undefined)
  mockBuild.hasModule = true
  mockFiles.clear()
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => jest.restoreAllMocks())

it('leaves the whole folder of the database out of iPhone backups', async () => {
  await keepDatabaseOutOfBackups()
  expect(mockExclude.mock.calls).toEqual([[folderUri]])
  expect(warn).not.toHaveBeenCalled()
})

it.each(['it fails', 'an older build has no module'])('%s: the app goes on, and the log has no details', async (reason) => {
  mockBuild.hasModule = reason === 'it fails'
  mockExclude.mockRejectedValue(new Error(`Can't write ${folderPath}`))
  await expect(keepDatabaseOutOfBackups()).resolves.toBeUndefined()
  expect(warn.mock.calls).toEqual([['[storage] The database could not be left out of backups']])
})

it('Android: nothing to do, backups are off for the whole app', async () => {
  jest.replaceProperty(Platform, 'OS', 'android')
  await keepDatabaseOutOfBackups()
  expect(mockExclude).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
})

it('looks for the database file in that folder', () => {
  expect(databaseExists('tothe100.db')).toBe(false)
  mockFiles.add(`${folderUri}/tothe100.db`)
  expect(databaseExists('tothe100.db')).toBe(true)
})

it('the iPhone build has the module under this name', () => {
  const folder = join(__dirname, '../modules/export-share-sheet')
  expect(JSON.parse(readFileSync(join(folder, 'expo-module.config.json'), 'utf8')).apple.modules).toContain('BackupExclusionModule')
  const swift = readFileSync(join(folder, 'ios/BackupExclusionModule.swift'), 'utf8')
  expect(swift).toContain('class BackupExclusionModule: Module')
  expect(swift).toContain('Name("BackupExclusion")')
  expect(swift).toContain('AsyncFunction("excludeFolder")')
})
