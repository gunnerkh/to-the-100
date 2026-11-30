import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'

export type ToolLookup = {
  env: Record<string, string | undefined>
  home: string
  exists?: (path: string) => boolean
}

const findOnPath = (binary: string, pathVariable: string | undefined, exists: (path: string) => boolean) =>
  (pathVariable ?? '')
    .split(delimiter)
    .filter((directory) => directory.length > 0)
    .map((directory) => join(directory, binary))
    .find(exists)

/**
 * Where the Maestro CLI is: `MAESTRO_BIN`, then `PATH`, then the installer's default `~/.maestro/bin`.
 * Returns undefined when Maestro is not installed; the caller skips instead of failing.
 */
export const findMaestro = ({ env, home, exists = existsSync }: ToolLookup): string | undefined => {
  const explicit = env.MAESTRO_BIN
  if (explicit) return exists(explicit) ? explicit : undefined
  return findOnPath('maestro', env.PATH, exists) ?? [join(home, '.maestro', 'bin', 'maestro')].find(exists)
}

/** adb from `ANDROID_HOME` / `ANDROID_SDK_ROOT`, then `PATH`. */
export const findAdb = ({ env, exists = existsSync }: ToolLookup): string | undefined => {
  const sdkRoots = [env.ANDROID_HOME, env.ANDROID_SDK_ROOT].filter((root): root is string => Boolean(root))
  return sdkRoots.map((root) => join(root, 'platform-tools', 'adb')).find(exists) ?? findOnPath('adb', env.PATH, exists)
}

/** `az_AZ` (Maestro and iOS) to `az-AZ` (Android language tags). */
export const toLanguageTag = (locale: string): string => locale.replace('_', '-')

/** adb arguments that set (or, with no locale, reset) the app's own language. Needs Android 13 (API 33) or later. */
export const appLocaleAdbArgs = (packageName: string, locale: string | undefined, device?: string): string[] => [
  ...(device ? ['-s', device] : []),
  'shell',
  'cmd',
  'locale',
  'set-app-locales',
  packageName,
  '--locales',
  locale ? toLanguageTag(locale) : "''",
]

export type MaestroTestOptions = {
  flowPath: string
  platform?: string
  device?: string
  devServerUrl?: string
  outputDir: string
}

// Large text. Maestro has no command for the system text size, so the runner sets it around `largeText` flows.
/** iOS content size closest to 200% without going over: accessibility-large, body 33 pt of 17 (about 194%). */
export const largeTextIosContentSize = 'accessibility-large'
export const largeTextAndroidFontScale = '2.0'
export const defaultIosContentSize = 'large'
export const defaultAndroidFontScale = '1.0'

/** `xcrun` arguments that read (no size) or set the simulator's text size. */
export const iosContentSizeArgs = (device: string | undefined, size?: string): string[] => [
  'simctl',
  'ui',
  device ?? 'booted',
  'content_size',
  ...(size ? [size] : []),
]

/** adb arguments that read (no scale) or set the emulator's font scale. */
export const androidFontScaleArgs = (device: string | undefined, scale?: string): string[] => [
  ...(device ? ['-s', device] : []),
  'shell',
  'settings',
  scale ? 'put' : 'get',
  'system',
  'font_scale',
  ...(scale ? [scale] : []),
]

/** The size to put back after the flow: what the device had, or the default when it reported nothing usable. */
export const textSizeToRestore = (platform: 'ios' | 'android', reported: string | undefined): string => {
  const value = reported?.trim() ?? ''
  if (platform === 'ios') return /^[a-z-]+$/.test(value) ? value : defaultIosContentSize
  return /^\d+(\.\d+)?$/.test(value) ? value : defaultAndroidFontScale
}

/**
 * adb arguments that switch airplane mode off (or on) on an Android emulator. The runner switches it off after every
 * `offline` flow, as a second guard after the flow's own onFlowComplete, so a failed flow never leaves the emulator
 * offline for the next one.
 */
export const airplaneModeAdbArgs = (device: string | undefined, enabled: boolean): string[] => [
  ...(device ? ['-s', device] : []),
  'shell',
  'cmd',
  'connectivity',
  'airplane-mode',
  enabled ? 'enable' : 'disable',
]

/** Arguments for `maestro test` on one flow. */
export const maestroTestArgs = ({ flowPath, platform, device, devServerUrl, outputDir }: MaestroTestOptions): string[] => [
  ...(platform ? ['--platform', platform] : []),
  ...(device ? ['--device', device] : []),
  'test',
  '--test-output-dir',
  outputDir,
  ...(devServerUrl ? ['-e', `DEV_SERVER_URL=${devServerUrl}`] : []),
  flowPath,
]
