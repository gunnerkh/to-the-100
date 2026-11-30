import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { crisisCountries, crisisLines, helplineDirectoryUrl } from '../src/consts'
import { isDebugSeedEnabled } from '../src/debugSeed'
import { helpContentFor } from '../src/needHelp'
import { chooseAppAiClient } from '../src/supabaseAiExtractClient'

// Release safety: what must never reach a preview (internal) or production (TestFlight, Play) build.
// Runs in `pnpm test`, alone with `pnpm --filter @tothe100/mobile release:check`, and on EAS after install.
//
// The build flag is React Native's `__DEV__`: true only in a development build, false in every preview and
// production build (EAS builds them in the Release configuration). The dev seed also needs EXPO_PUBLIC_E2E_SEED=1.
// So the checks are: the release profiles really are release builds without debug flags, and every dev-only
// feature is behind `__DEV__` at the one place it is switched on.

const appRoot = join(__dirname, '..')
const srcRoot = join(appRoot, 'src')

const sourceFilesUnder = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFilesUnder(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })

// Code that ships in the app: no tests, no test harnesses.
const isShippedSource = (path: string): boolean => !/\.test\.tsx?$/.test(path) && !/TestHarness\.tsx?$/.test(path)
const shippedSources = sourceFilesUnder(srcRoot).filter(isShippedSource)
const read = (path: string): string => readFileSync(path, 'utf8')
const shortPath = (path: string): string => relative(appRoot, path)

type EasProfile = {
  extends?: string
  environment?: string
  developmentClient?: boolean
  distribution?: string
  autoIncrement?: boolean
  env?: Record<string, string>
  ios?: Record<string, unknown>
  android?: Record<string, unknown>
}
type EasConfig = { build: Record<string, EasProfile> }

const easConfig: EasConfig = JSON.parse(read(join(appRoot, 'eas.json')))

// The profile with everything it extends, the way EAS merges it (env, ios and android are merged key by key).
const resolveProfile = (name: string): EasProfile => {
  const profile = easConfig.build[name]
  if (!profile) throw new Error(`eas.json has no "${name}" build profile`)
  const parent = profile.extends ? resolveProfile(profile.extends) : {}
  return {
    ...parent,
    ...profile,
    env: { ...parent.env, ...profile.env },
    ios: { ...parent.ios, ...profile.ios },
    android: { ...parent.android, ...profile.android },
  }
}

const releaseProfiles = ['preview', 'production'] as const

// EXPO_PUBLIC_* values that switch on development-only behaviour.
const debugFlags = ['EXPO_PUBLIC_E2E_SEED', 'EXPO_PUBLIC_PSEUDO_LOCALE']

describe('eas.json release profiles', () => {
  it.each(releaseProfiles)('%s is a release build: no development client, no debug configuration', (name) => {
    const profile = resolveProfile(name)
    expect(profile.developmentClient).not.toBe(true)
    expect(profile.ios?.buildConfiguration ?? 'Release').toBe('Release')
    expect(String(profile.android?.gradleCommand ?? '')).not.toMatch(/debug/i)
    expect(profile.ios?.simulator).not.toBe(true)
  })

  it.each(releaseProfiles)('%s sets no debug flag', (name) => {
    const env = resolveProfile(name).env ?? {}
    for (const flag of debugFlags) expect(env).not.toHaveProperty(flag)
  })

  it.each(releaseProfiles)('%s names its variant, EAS environment and auto-increments the build number', (name) => {
    const profile = resolveProfile(name)
    expect(profile.env?.APP_VARIANT).toBe(name)
    expect(profile.environment).toBe(name)
    expect(profile.autoIncrement).toBe(true)
  })

  it('production goes to the stores, preview to internal devices', () => {
    expect(resolveProfile('production').distribution).toBe('store')
    expect(resolveProfile('preview').distribution).toBe('internal')
  })

  it('development names its variant', () => {
    expect(resolveProfile('development').env?.APP_VARIANT).toBe('development')
  })

  // Keys and tokens go into EAS (environment variables and credentials), never into the repo.
  it('holds no secrets', () => {
    for (const name of Object.keys(easConfig.build)) {
      const keys = Object.keys(resolveProfile(name).env ?? {})
      expect(keys.filter((key) => /KEY|SECRET|TOKEN|PASSWORD|SUPABASE/i.test(key))).toEqual([])
    }
  })
})

describe('dev seed and debug deep links (tothe100://debug/...)', () => {
  it('the seed is off in a release build even when the seed flag was bundled', () => {
    expect(isDebugSeedEnabled({ isDev: false, seedFlag: '1' })).toBe(false)
  })

  const debugRoutes = sourceFilesUnder(join(srcRoot, 'app', 'debug'))
  const releaseGuard = /if \(!(__DEV__|isDebugSeedEnabled\(appSeedFlags\(\)\))\) \{\s*return <Redirect href="\/" \/>/

  it('there are debug routes to check', () => {
    expect(debugRoutes.length).toBeGreaterThan(0)
  })

  it.each(debugRoutes.map(shortPath))('%s sends a release build to Home before rendering anything', (path) => {
    expect(read(join(appRoot, path))).toMatch(releaseGuard)
  })

  it('debug links and screens appear only behind __DEV__ outside the debug routes', () => {
    const debugRouteFolder = join(srcRoot, 'app', 'debug')
    const unguarded = shippedSources
      .filter((path) => !path.startsWith(debugRouteFolder) && !path.includes(join('components', 'Debug')))
      .filter((path) => /['"`]\/debug\/|<Debug\w*Screen|<HealthDebugScreen/.test(read(path)))
      .filter((path) => !read(path).includes('__DEV__'))
      .map(shortPath)
    expect(unguarded).toEqual([])
  })
})

describe('fake AI client', () => {
  it('a release build without a backend gets the unavailable client, not the fake', async () => {
    const client = chooseAppAiClient({ backend: null, isDevelopment: false, hasAiConsent: async () => true })
    await expect(client.quota('Europe/London')).resolves.toEqual({ status: 'unavailable', reason: 'not_configured' })
  })

  it('only the client chooser imports the fake', () => {
    const importers = shippedSources.filter((path) => /fakeAiExtractClient'/.test(read(path))).map(shortPath)
    expect(importers).toEqual([join('src', 'supabaseAiExtractClient.ts')])
  })

  it('every app call to the chooser passes the build flag', () => {
    const callers = shippedSources.filter((path) => read(path).includes('chooseAppAiClient({'))
    expect(callers.length).toBeGreaterThan(0)
    for (const path of callers) expect(read(path)).toContain('isDevelopment: __DEV__')
  })
})

describe('crisis lines (decision 42)', () => {
  it('every Need help? screen in the app shows unverified lines only in development builds', () => {
    const screens = shippedSources.filter((path) => read(path).includes('<NeedHelpScreen'))
    expect(screens.length).toBeGreaterThan(0)
    for (const path of screens) expect(read(path)).toContain('showUnverified={__DEV__}')
  })

  it.each([...crisisCountries])('%s shows no unverified line in a release build', (country) => {
    const content = helpContentFor(country, { includeUnverified: false })
    if (content.kind === 'lines') for (const line of content.lines) expect(line.verified).toBe(true)
  })

  // Decision 42: no crisis line is verified yet, so the first beta shows only the emergency number and the
  // helpline directory. When Dr. Fatima's advisor signs a line off (verifiedBy, dateChecked), update this test.
  it.each([...crisisCountries])('%s shows only the emergency number and the directory for now', (country) => {
    expect(crisisLines[country].lines.filter((line) => line.verified)).toEqual([])
    const content = helpContentFor(country, { includeUnverified: false })
    expect(content.kind).toBe('noVerifiedLine')
    if (content.kind !== 'noVerifiedLine') return
    expect(content.emergency).toMatch(/^\d+$/)
    expect(content.directoryUrl.startsWith(helplineDirectoryUrl)).toBe(true)
  })

  it('an uncovered country gets the emergency number and the directory', () => {
    expect(helpContentFor('FR', { includeUnverified: false }).kind).toBe('notCovered')
  })
})
