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
