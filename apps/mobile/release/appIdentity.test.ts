import { appIconName } from '@tothe100/core-i18n'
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

  // The other release checks skip a local build, so a store ID must name who the build is for.
  it('stops a local build whose ID could go to a store, and says what to do', () => {
    const build = () => bundleIdFor('local', companyId)
    expect(build).toThrow(`"${companyId}"`)
    expect(build).toThrow(`Unset APP_BUNDLE_ID to build with ${localBundleId}, or set APP_VARIANT=development for a team build.`)
  })

  it.each([undefined, '', localBundleId])('a local build with the ID %p gets the local ID', (configuredId) => {
    expect(bundleIdFor('local', configuredId)).toBe(localBundleId)
  })

  it('a local build keeps an ID with "tothe100" in it, which can never go to a store', () => {
    expect(bundleIdFor('local', 'com.acme.tothe100')).toBe('com.acme.tothe100')
  })

  // A store could take these, although they break our own naming rule.
  it.each(['com.Acme.longevity', 'com.acme.long-evity', 'com.acme.long_evity', 'com.acme.example', 'TODO_FOUNDER_COMPANY_REVERSE_DOMAIN'])(
    'stops a local build with %s',
    (configuredId) => {
      expect(() => bundleIdFor('local', configuredId)).toThrow('Unset APP_BUNDLE_ID')
    },
  )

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

  it('refuses a company ID without APP_VARIANT; as a development variant it builds', () => {
    expect(() => loadConfig({ APP_VARIANT: undefined, APP_BUNDLE_ID: companyId })).toThrow('APP_VARIANT=development')
    expect(loadConfig({ APP_VARIANT: 'development', APP_BUNDLE_ID: companyId }).android?.package).toBe(`${companyId}.dev`)
  })

  it('refuses a production config without the company ID', () => {
    expect(() => loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: undefined })).toThrow('not set')
  })

  it('has the name under the icon; the scheme and slug stay, whatever the app is called', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    expect([config.name, config.slug, config.scheme]).toEqual([appIconName, 'tothe100', 'tothe100'])
  })

  // Permissions 6.1 and notifications rule 5: reminders are local and inexact, so no exact-alarm permission on Android.
  // The iOS push entitlement is checked in pushEntitlement.test.ts: prebuild adds it, so this config can't show it.
  it('blocks the exact-alarm permissions', () => {
    const config = loadConfig({ APP_VARIANT: 'production', APP_BUNDLE_ID: companyId })
    expect(config.android?.blockedPermissions).toEqual(
      expect.arrayContaining(['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM']),
    )
    expect(config.android?.permissions).not.toEqual(expect.arrayContaining(['android.permission.SCHEDULE_EXACT_ALARM']))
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
