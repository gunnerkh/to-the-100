import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  airplaneModeAdbArgs,
  androidFontScaleArgs,
  appLocaleAdbArgs,
  findAdb,
  findMaestro,
  iosContentSizeArgs,
  maestroTestArgs,
  textSizeToRestore,
  toLanguageTag,
} from './maestro'

const home = '/home/tester'
const existsIn = (paths: string[]) => (path: string) => paths.includes(path)

describe('findMaestro', () => {
  it('returns undefined when Maestro is not installed, so the runner can skip', () => {
    expect(findMaestro({ env: { PATH: '/usr/bin:/bin' }, home, exists: existsIn([]) })).toBeUndefined()
  })

  it('prefers MAESTRO_BIN', () => {
    const custom = '/opt/maestro/bin/maestro'
    expect(findMaestro({ env: { MAESTRO_BIN: custom, PATH: '/usr/local/bin' }, home, exists: existsIn([custom, '/usr/local/bin/maestro']) })).toBe(custom)
  })

  it('does not fall back when MAESTRO_BIN points nowhere', () => {
    expect(findMaestro({ env: { MAESTRO_BIN: '/missing', PATH: '/usr/local/bin' }, home, exists: existsIn(['/usr/local/bin/maestro']) })).toBeUndefined()
  })

  it('finds Maestro on PATH, then in ~/.maestro/bin', () => {
    expect(findMaestro({ env: { PATH: '/usr/bin:/usr/local/bin' }, home, exists: existsIn(['/usr/local/bin/maestro']) })).toBe('/usr/local/bin/maestro')
    const installerPath = join(home, '.maestro', 'bin', 'maestro')
    expect(findMaestro({ env: { PATH: '/usr/bin' }, home, exists: existsIn([installerPath]) })).toBe(installerPath)
  })
})

describe('findAdb', () => {
  it('uses ANDROID_HOME first, then PATH', () => {
    const sdkAdb = '/sdk/platform-tools/adb'
    expect(findAdb({ env: { ANDROID_HOME: '/sdk', PATH: '/usr/bin' }, home, exists: existsIn([sdkAdb, '/usr/bin/adb']) })).toBe(sdkAdb)
    expect(findAdb({ env: { PATH: '/usr/bin' }, home, exists: existsIn(['/usr/bin/adb']) })).toBe('/usr/bin/adb')
  })
})

describe('Android app language', () => {
  it('converts Maestro locales to language tags', () => {
    expect(toLanguageTag('az_AZ')).toBe('az-AZ')
  })

  it('sets and resets the per-app language with adb', () => {
    expect(appLocaleAdbArgs('com.tothe100.app', 'ja_JP', 'emulator-5554')).toEqual([
      '-s',
      'emulator-5554',
      'shell',
      'cmd',
      'locale',
      'set-app-locales',
      'com.tothe100.app',
      '--locales',
      'ja-JP',
    ])
    expect(appLocaleAdbArgs('com.tothe100.app', undefined).slice(-2)).toEqual(['--locales', "''"])
  })
})

describe('maestroTestArgs', () => {
  it('passes platform, device, output folder and the dev server', () => {
    expect(
      maestroTestArgs({
        flowPath: 'flows/smoke-launch.yaml',
        platform: 'ios',
        device: 'ABC',
        devServerUrl: 'http://localhost:8081',
        outputDir: 'output/smoke-launch',
      }),
    ).toEqual([
      '--platform',
      'ios',
      '--device',
      'ABC',
      'test',
      '--test-output-dir',
      'output/smoke-launch',
      '-e',
      'DEV_SERVER_URL=http://localhost:8081',
      'flows/smoke-launch.yaml',
    ])
  })

  it('leaves out what is not set', () => {
    expect(maestroTestArgs({ flowPath: 'f.yaml', outputDir: 'out' })).toEqual(['test', '--test-output-dir', 'out', 'f.yaml'])
  })
})

describe('airplane mode (offline flows, Android)', () => {
  it('switches it off, on a chosen emulator or the only one', () => {
    expect(airplaneModeAdbArgs(undefined, false)).toEqual(['shell', 'cmd', 'connectivity', 'airplane-mode', 'disable'])
    expect(airplaneModeAdbArgs('emulator-5554', true)).toEqual([
      '-s',
      'emulator-5554',
      'shell',
      'cmd',
      'connectivity',
      'airplane-mode',
      'enable',
    ])
  })
})

describe('large text', () => {
  it('reads and sets the iOS simulator text size', () => {
    expect(iosContentSizeArgs(undefined)).toEqual(['simctl', 'ui', 'booted', 'content_size'])
    expect(iosContentSizeArgs('ABC', 'accessibility-large')).toEqual(['simctl', 'ui', 'ABC', 'content_size', 'accessibility-large'])
  })

  it('reads and sets the Android font scale', () => {
    expect(androidFontScaleArgs(undefined)).toEqual(['shell', 'settings', 'get', 'system', 'font_scale'])
    expect(androidFontScaleArgs('emulator-5554', '2.0')).toEqual([
      '-s',
      'emulator-5554',
      'shell',
      'settings',
      'put',
      'system',
      'font_scale',
      '2.0',
    ])
  })

  it('restores what the device had, or the default', () => {
    expect(textSizeToRestore('ios', 'extra-large\n')).toBe('extra-large')
    expect(textSizeToRestore('ios', '')).toBe('large')
    expect(textSizeToRestore('android', '1.15\n')).toBe('1.15')
    expect(textSizeToRestore('android', 'null')).toBe('1.0')
    expect(textSizeToRestore('android', undefined)).toBe('1.0')
  })
})
