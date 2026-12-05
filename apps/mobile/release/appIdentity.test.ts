import type { ConfigContext, ExpoConfig } from 'expo/config'
import { appVariantFrom, bundleIdFor, localBundleId, storeBundleIdProblem } from './appIdentity'

const companyId = 'com.acme.longevity'

describe('appVariantFrom', () => {
  it('is local when APP_VARIANT is unset or empty', () => {
    expect(appVariantFrom(undefined)).toBe('local')
    expect(appVariantFrom('')).toBe('local')
  })

  it.each(['development', 'preview', 'production'] as const)('reads %s', (variant) => {
    expect(appVariantFrom(variant)).toBe(variant)
  })

  it('refuses an unknown variant instead of guessing', () => {
    expect(() => appVariantFrom('release')).toThrow('APP_VARIANT')
  })
})

describe('storeBundleIdProblem (decision 43)', () => {
  it('accepts a neutral company reverse-domain ID', () => {
    expect(storeBundleIdProblem(companyId)).toBeNull()
  })

  it.each([
    [undefined, 'not set'],
    ['', 'not set'],
    ['TODO_FOUNDER_COMPANY_REVERSE_DOMAIN', 'reverse-domain'],
    ['com.acme', null],
    ['acme', 'reverse-domain'],
    ['com.acme.long-evity', 'reverse-domain'],
    ['com.acme.1app', 'reverse-domain'],
    [localBundleId, 'tothe100'],
    ['com.acme.tothe100', 'tothe100'],
    ['com.hale.app', 'hale'],
    ['com.example.app', 'example'],
    ['com.placeholder.app', 'placeholder'],
  ])('%s', (bundleId, problem) => {
    const result = storeBundleIdProblem(bundleId)
    if (problem === null) expect(result).toBeNull()
    else expect(result).toContain(problem)
  })
})

describe('bundleIdFor', () => {
  it('keeps the local ID for local builds, so the Maestro appId keeps working', () => {
    expect(bundleIdFor('local', undefined)).toBe(localBundleId)
  })

  it('uses the company ID as is for preview and production', () => {
    expect(bundleIdFor('preview', companyId)).toBe(companyId)
    expect(bundleIdFor('production', companyId)).toBe(companyId)
  })

  it('adds .dev for the development profile, so it installs next to the beta', () => {
    expect(bundleIdFor('development', companyId)).toBe(`${companyId}.dev`)
  })

  it.each(['development', 'preview', 'production'] as const)('stops a %s build that still has the placeholder', (variant) => {
    expect(() => bundleIdFor(variant, 'TODO_FOUNDER_COMPANY_REVERSE_DOMAIN')).toThrow(`Cannot build the ${variant} profile`)
    expect(() => bundleIdFor(variant, undefined)).toThrow('not set')
    expect(() => bundleIdFor(variant, localBundleId)).toThrow('tothe100')
  })
})

describe('app.config.ts', () => {
  const savedEnv = { ...process.env }
  afterEach(() => {
    process.env = { ...savedEnv }
  })

  const loadConfig = (env: Record<string, string | undefined>): ExpoConfig => {
    process.env = { ...savedEnv, ...env }
    // Loaded fresh, as `eas build` does, so the profile's env is read.
    let config: ExpoConfig | undefined
    jest.isolateModules(() => {
      const { default: createConfig } = jest.requireActual<{ default: (context: ConfigContext) => ExpoConfig }>('../app.config')
      config = createConfig({ config: {} } as ConfigContext)
    })
    if (!config) throw new Error('app.config.ts returned nothing')
    return config
  }

  it('gives iOS and Android the same ID from one value', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    expect(config.ios?.bundleIdentifier).toBe(companyId)
    expect(config.android?.package).toBe(companyId)
  })

  it('keeps the local ID without APP_VARIANT', () => {
    const config = loadConfig({ APP_VARIANT: undefined, APP_BUNDLE_ID: undefined })
    expect(config.ios?.bundleIdentifier).toBe(localBundleId)
    expect(config.android?.package).toBe(localBundleId)
  })

  it('refuses a production config without the company ID', () => {
    expect(() => loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: undefined })).toThrow('not set')
  })

  it('does not rename the app (display name, scheme and slug stay)', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    expect([config.name, config.slug, config.scheme]).toEqual(['To-the-100', 'tothe100', 'tothe100'])
  })

  // Permissions 6.1 and notifications rule 5: reminders are local and inexact. No exact-alarm permission on Android,
  // and no expo-notifications plugin (it adds the iOS push entitlement).
  it('blocks the exact-alarm permissions and has no push setup', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    expect(config.android?.blockedPermissions).toEqual(
      expect.arrayContaining(['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM']),
    )
    expect(config.android?.permissions).not.toEqual(expect.arrayContaining(['android.permission.SCHEDULE_EXACT_ALARM']))
    const pluginNames = (config.plugins ?? []).map((entry) => (Array.isArray(entry) ? entry[0] : entry))
    expect(pluginNames).not.toContain('expo-notifications')
    expect(config.ios?.entitlements?.['aps-environment']).toBeUndefined()
  })

  // F15 plan 3, platform setup: a build without the Face ID text (iOS) or USE_BIOMETRIC (Android, added by the same
  // plugin) can't unlock app lock, so it must not build.
  it('has the app lock plugin with the Face ID text, translated in every locale', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === 'expo-local-authentication')
    expect(plugin).toBeDefined()
    const options = (plugin as [string, { faceIDPermission?: unknown }])[1]
    expect(typeof options.faceIDPermission).toBe('string')
    expect(options.faceIDPermission).toMatch(/Face ID/)
    for (const locale of ['en', 'az', 'ja']) {
      const strings = jest.requireActual<{ ios: Record<string, string> }>(`../locales/${locale}.json`)
      expect(strings.ios.NSFaceIDUsageDescription).toMatch(/Face ID/)
    }
  })
})
