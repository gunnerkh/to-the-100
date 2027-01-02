import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { aiConsentStatusFor } from '../src/aiConsent'
import { deviceAuthFor } from '../src/appLockFake'
import { localeInfo, supportedLanguages, translations } from '@tothe100/core-i18n'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { selfHarmListLanguages } from '@tothe100/core-self-harm-check'
import { aiConsentPlaceholders, aiConsentText, crisisCountries, crisisLines, healthConsentText, helplineDirectoryUrl, reachableEmailFrom, supportEmailFrom, supportEmailPlaceholder, webPageFrom, webPageIn } from '../src/consts'
import { isDebugSeedEnabled } from '../src/debugSeed'
import { noPhotoFake, photoFakeFor } from '../src/photoFake'
import { createDevClock, withDevClock } from '../src/devClock'
import { helpContentFor } from '../src/needHelp'
import { notBuiltTargets } from '../src/notBuiltTarget'
import { chooseAppAiClient } from '../src/supabaseAiExtractClient'
import { readAgreementChecksums, readAgreementFiles } from './agreementFiles'
import { aiVendorReleaseProblem, healthAgreementProblems, testAgreementReleaseProblem } from './agreementTextGate'
import { agreementCopyProblems, currentAgreementFiles } from './agreementTexts'
import { appVariantFrom } from './appIdentity'
import { crashReportReleaseProblem, noCrashReportsReason } from './crashReportGate'
import { deletionClaimReleaseProblem, g3Passed, isHostedBuild } from './deletionClaimGate'
import { envFileReleaseProblem } from './envFileGate'
import { healthWordingReleaseProblem } from './healthWordingGate'
import { nativeReviewReleaseProblem } from './nativeReviewGate'
import { notBuiltAllowedInReleaseBuilds, notBuiltReleaseProblem } from './notBuiltGate'
import { selfHarmListReleaseProblem } from './selfHarmListGate'
import { serverFor, serverReleaseProblem } from './serverGate'
import { pendingSignOffs, signOffReleaseProblem } from './signOffGate'
import { supportEmailReleaseProblem, webPageReleaseProblem } from './supportEmailGate'
import { untranslatedReleaseProblem } from './untranslatedGate'
import { who5Permitted, who5ReleaseProblem } from './who5Gate'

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
  node?: string
  environment?: string
  developmentClient?: boolean
  distribution?: string
  autoIncrement?: boolean
  env?: Record<string, string>
  ios?: Record<string, unknown>
  android?: Record<string, unknown>
}
type EasConfig = { cli?: { requireCommit?: boolean }; build: Record<string, EasProfile> }

const easConfig: EasConfig = JSON.parse(read(join(appRoot, 'eas.json')))

const packageScripts: Record<string, string> = JSON.parse(read(join(appRoot, 'package.json'))).scripts

// EAS runs `eas-build-post-install` by its name. Without that line every check in this file stops running on EAS, and
// nothing would show it.
describe('the release checks run on EAS', () => {
  it('eas-build-post-install runs the release check', () => {
    expect(packageScripts['eas-build-post-install']).toBe('pnpm run release:check')
  })

  it('the release check runs this folder', () => {
    expect(packageScripts['release:check']).toBe('jest --ci release/')
  })
})

// Without this, EAS also sends changes that are in no commit, so nobody could say which code a build was made from.
describe('eas.json cli', () => {
  it('EAS builds only committed code', () => {
    expect(easConfig.cli?.requireCommit).toBe(true)
  })
})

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
// `team` is a release build too, for the team only: it may have test agreements, so its variant is `development`.
const releaseBuildProfiles = ['team', ...releaseProfiles] as const

// EXPO_PUBLIC_* values that switch on development-only behaviour.
const debugFlags = ['EXPO_PUBLIC_E2E_SEED', 'EXPO_PUBLIC_PSEUDO_LOCALE']
// EXPO_PUBLIC_* values that are build configuration, not debug switches.
// The support address and the web deletion page: "Delete my account" cap state (other-screens 3, `support.email`). The
// privacy policy and the terms: Help and contact (other-screens, 1f).
const configurationFlags = [
  'EXPO_PUBLIC_CRASH_REPORT_DSN',
  'EXPO_PUBLIC_DELETION_PAGE_URL',
  'EXPO_PUBLIC_PRIVACY_POLICY_URL',
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPPORT_EMAIL',
  'EXPO_PUBLIC_TERMS_URL',
]

describe('eas.json release profiles', () => {
  it.each(releaseBuildProfiles)('%s is a release build: no development client, no debug configuration', (name) => {
    const profile = resolveProfile(name)
    expect(profile.developmentClient).not.toBe(true)
    expect(profile.ios?.buildConfiguration ?? 'Release').toBe('Release')
    expect(String(profile.android?.gradleCommand ?? '')).not.toMatch(/debug/i)
    expect(profile.ios?.simulator).not.toBe(true)
  })

  it.each(releaseBuildProfiles)('%s sets no debug flag', (name) => {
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

  it('team is a development variant in the development environment, and auto-increments the build number', () => {
    expect(resolveProfile('team')).toMatchObject({ environment: 'development', autoIncrement: true, env: { APP_VARIANT: 'development' }, android: { buildType: 'apk' } })
  })

  // RF-149: a build without APP_VARIANT counts as local and passes every check in this file.
  it.each(Object.keys(easConfig.build))('%s has a variant that is not local, and a development variant stays internal', (name) => {
    const profile = resolveProfile(name)
    const variant = appVariantFrom(profile.env?.APP_VARIANT)
    expect(variant).not.toBe('local')
    if (variant === 'development') expect(profile.distribution).toBe('internal')
  })

  // Keys and tokens go into EAS (environment variables and credentials), never into the repo.
  it('holds no secrets', () => {
    for (const name of Object.keys(easConfig.build)) {
      const keys = Object.keys(resolveProfile(name).env ?? {})
      expect(keys.filter((key) => /KEY|SECRET|TOKEN|PASSWORD|SUPABASE/i.test(key))).toEqual([])
    }
  })
})

// Since #77 app.config.ts imports ./release/appIdentity.ts, which Node loads by stripping its types. That is on by
// default from Node 22.18 and 23.6; an older Node fails to read the app config, so every EAS build would fail.
const loadsTypeScriptConfig = (version: string): boolean => {
  const [major = 0, minor = 0] = version.split('.').map(Number)
  if (major === 22) return minor >= 18
  if (major === 23) return minor >= 6
  return major >= 24
}

describe('Node version', () => {
  const easNode = resolveProfile('production').node ?? ''

  it('EAS builds pin an exact Node version that loads app.config.ts', () => {
    expect(easNode).toMatch(/^\d+\.\d+\.\d+$/)
    expect(loadsTypeScriptConfig(easNode)).toBe(true)
  })

  it.each(Object.keys(easConfig.build))('%s builds with that Node version', (name) => {
    expect(resolveProfile(name).node).toBe(easNode)
  })

  it('.nvmrc pins the same version for local work', () => {
    expect(read(join(appRoot, '..', '..', '.nvmrc')).trim()).toBe(easNode)
  })

  it('engines allow only versions that load app.config.ts', () => {
    const { engines } = JSON.parse(read(join(appRoot, 'package.json'))) as { engines?: { node?: string } }
    expect(engines?.node).toBe('>=22.18.0 <23 || >=23.6.0')
    expect(['22.17.1', '23.5.0'].filter(loadsTypeScriptConfig)).toEqual([])
    expect(['22.18.0', '23.6.0', '24.0.0'].every(loadsTypeScriptConfig)).toBe(true)
  })
})

// Dr. Fatima's consent ruling (30 Nov 2026): test consent text is major 0 ("0.3-eu") and counts only with the fake
// vendor; wherever a real vendor runs, the required major is at least 1. The server side of this (AI_VENDOR,
// AI_ALLOW_FAKE_VENDOR, AI_CONSENT_REQUIRED_MAJOR) is checked by apps/backend/scripts/check-release-config.sh
// and check-launch.sh.
describe('AI reading consent version (consent ruling, 30 Nov 2026)', () => {
  const serverAiSettings = ['AI_VENDOR', 'AI_ALLOW_FAKE_VENDOR', 'AI_CONSENT_REQUIRED_MAJOR']

  it.each(Object.keys(easConfig.build))('%s carries no server AI setting (they are Supabase secrets)', (name) => {
    const keys = Object.keys(resolveProfile(name).env ?? {})
    expect(keys.filter((key) => serverAiSettings.includes(key))).toEqual([])
  })

  it('the text is major 0 only while the vendor is still a placeholder; a named vendor needs major 1 or more', () => {
    const vendorNamed = aiConsentPlaceholders.AI_VENDOR_NAME !== '{AI_VENDOR_NAME}'
    if (vendorNamed) expect(aiConsentText.major).toBeGreaterThanOrEqual(1)
    else expect(aiConsentText.major).toBe(0)
  })

  it('the app requires the major of the text it shows: no shipped code lowers it', () => {
    const gateCallers = shippedSources.filter((path) => read(path).includes('createAiConsentGate({'))
    expect(gateCallers.length).toBeGreaterThan(0)
    expect(gateCallers.filter((path) => read(path).includes('currentMajor')).map(shortPath)).toEqual([])
    expect(aiConsentStatusFor({ granted: true, version: '0.3-eu', language: 'en' }, 'eu', 1)).toBe('changed')
  })
})

// Dr. Fatima, 23 Dec 2026 (RF-149): EAS runs this file with the profile's APP_VARIANT and EXPO_PUBLIC_SUPABASE_* values.
describe('AI agreement placeholders (RF-149)', () => {
  const filled = {
    AI_VENDOR_NAME: 'Vendor',
    AI_VENDOR_ADDRESS: '1 Street, City',
    AI_REGION: 'the European Union',
    TRANSFER_LINE_IF_NEEDED: '',
    MARKET_LEGAL_LINE: '',
  }

  it('this build does not ask anyone to agree to a text with a placeholder in it', () => {
    const isHosted = isHostedBuild(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    expect(aiVendorReleaseProblem(appVariantFrom(process.env.APP_VARIANT), isHosted)).toBeNull()
  })

  it.each([
    ['local', true, false],
    ['development', true, false],
    ['preview', true, true],
    ['production', true, true],
    ['preview', false, false],
    ['production', false, false],
  ] as const)('no vendor name yet, %s build, backend %s: refused %s', (variant, isHosted, isRefused) => {
    expect(aiVendorReleaseProblem(variant, isHosted, { ...filled, AI_VENDOR_NAME: '{AI_VENDOR_NAME}' }) !== null).toBe(isRefused)
  })

  it('allows a build with every value filled in, also without the two lines that are not always needed', () => {
    expect(aiVendorReleaseProblem('production', true, filled)).toBeNull()
  })

  it.each(Object.keys(filled))('refuses while %s is the placeholder, and names it', (name) => {
    expect(aiVendorReleaseProblem('production', true, { ...filled, [name]: `{${name}}` })).toContain(`no value for ${name} (`)
  })

  it.each([
    ['AI_REGION', '{AI_VENDOR_NAME}'],
    ['MARKET_LEGAL_LINE', 'Law of {COUNTRY}'],
    ['AI_VENDOR_NAME', 'Vendor}'],
  ])('refuses any other placeholder in %s: %s', (name, value) => {
    expect(aiVendorReleaseProblem('production', true, { ...filled, [name]: value })).toContain(`no value for ${name} (`)
  })

  it('an empty name, address or region is not a value', () => {
    expect(aiVendorReleaseProblem('preview', true, { ...filled, AI_VENDOR_NAME: ' ', AI_VENDOR_ADDRESS: '', AI_REGION: '' })).toContain(
      'no value for AI_VENDOR_NAME, AI_VENDOR_ADDRESS, AI_REGION (',
    )
  })
})

// Outside the team nobody agrees to a 0.x text (RF-149; Hirao and Dr. Fatima, 23 Dec 2026).
describe('test agreements stay in the team (RF-149)', () => {
  const health = (major: number) => ({ eu: { major, minor: 0 }, uk: { major, minor: 0 }, us: { major, minor: 0 }, jp: { major, minor: 0 }, az: { major, minor: 0 }, ww: { major, minor: 0 } })
  const ai = (major: number) => ({ major, minor: 0 })

  it('this build does not take a test agreement outside the team', () => {
    const isHosted = isHostedBuild(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    expect(testAgreementReleaseProblem(appVariantFrom(process.env.APP_VARIANT), isHosted)).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('test texts, %s build: refused %s, with or without a backend', (variant, isRefused) => {
    expect(testAgreementReleaseProblem(variant, false, health(0), ai(0)) !== null).toBe(isRefused)
    expect(testAgreementReleaseProblem(variant, true, health(0), ai(0)) !== null).toBe(isRefused)
  })

  it('one country on a test text is enough, and is named', () => {
    const problem = testAgreementReleaseProblem('production', false, { ...health(1), jp: { major: 0, minor: 4 } }, ai(1))
    expect(problem).toContain('still test texts: health 0.4-jp. ')
  })

  it('the AI agreement counts only with a backend', () => {
    expect(testAgreementReleaseProblem('preview', true, health(1), ai(0))).toContain('still test texts: AI reading 0.0. ')
    expect(testAgreementReleaseProblem('preview', false, health(1), ai(0))).toBeNull()
  })

  it('allows reviewed texts', () => {
    expect(testAgreementReleaseProblem('production', true, health(1), ai(2))).toBeNull()
  })
})

// Architecture 13.4, phone item 6 (RF-149). The rules themselves: agreementTexts.test.ts.
describe('frozen agreement copies (RF-149)', () => {
  it('every current text has its copy, and no published copy was touched', () => {
    expect(agreementCopyProblems(readAgreementFiles(), readAgreementChecksums(), currentAgreementFiles())).toEqual([])
  })

  it('the app never imports them', () => {
    const importers = shippedSources.filter((path) => /consents\/texts|publishedAgreements|agreement(Texts|Files)['"]/.test(read(path))).map(shortPath)
    expect(importers).toEqual([])
  })
})

// Architecture 13.4, phone item 7 (RF-149).
describe('health agreement per country (RF-149)', () => {
  // Only the newest definition counts, and one this can't read fails: an older list would hide a new country.
  const serverConsentMarkets = (files: readonly { name: string; sql: string }[]): string[] => {
    const definition = /create\s+(?:or\s+replace\s+)?function\s+public\.consent_markets\(\)[\s\S]*?\$\$([\s\S]*?)\$\$/gi
    const newest = files
      .filter(({ sql }) => /create\s+(?:or\s+replace\s+)?function\s+public\.consent_markets\(\)/i.test(sql))
      .sort((left, right) => (left.name < right.name ? -1 : 1))
      .at(-1)
    if (!newest) throw new Error('No migration defines consent_markets()')
    const body = [...newest.sql.matchAll(definition)].at(-1)?.[1] ?? ''
    const list = /^\s*select\s+array\[([^\]]+)\]::text\[\];?\s*$/i.exec(body)?.[1]
    if (!list) throw new Error(`${newest.name} defines consent_markets() in a form this check can't read`)
    return list.split(',').map((market) => market.trim().replace(/'/g, ''))
  }
  const migrations = join(appRoot, '..', 'backend', 'supabase', 'migrations')
  const serverMarkets = (): string[] =>
    serverConsentMarkets(
      readdirSync(migrations)
        .filter((name) => name.endsWith('.sql'))
        .map((name) => ({ name, sql: read(join(migrations, name)) })),
    )
  const problems = (changes: Partial<Parameters<typeof healthAgreementProblems>[0]> = {}) =>
    healthAgreementProblems({ serverMarkets: serverMarkets(), translations, ...changes })
  const reviewed = { major: 1, minor: 0 }
  const allReviewed = { eu: reviewed, uk: reviewed, us: reviewed, jp: reviewed, az: reviewed, ww: reviewed }

  it('every country has an agreement the server can read, and none is behind', () => {
    expect(problems()).toEqual([])
    expect(problems({ text: allReviewed })).toEqual([])
  })

  describe("the server's list", () => {
    const first = { name: '1_first.sql', sql: "create function public.consent_markets()\nas $$\n  select array['eu', 'uk']::text[];\n$$;" }

    it('comes from the newest migration that defines it', () => {
      const newer = { name: '2_newer.sql', sql: "CREATE OR REPLACE FUNCTION public.consent_markets()\nas $$\n  SELECT ARRAY['eu', 'uk', 'br']::text[];\n$$;" }
      const caller = { name: '3_caller.sql', sql: "alter table a add check (m = any (public.consent_markets())); select array['x'];" }
      expect(serverConsentMarkets([caller, newer, first])).toEqual(['eu', 'uk', 'br'])
    })

    it.each([
      ['another form', "create or replace function public.consent_markets() as $$ select '{eu,uk}'::text[]; $$;"],
      ['a list that belongs to the next function', "create or replace function public.consent_markets() as $$ select '{eu,uk}'::text[]; $$; create function public.other() as $$ select array['zz']; $$;"],
    ])('fails with the name of the migration when it has %s', (_, sql) => {
      expect(() => serverConsentMarkets([first, { name: '2_newer.sql', sql }])).toThrow("2_newer.sql defines consent_markets() in a form this check can't read")
    })

    it('fails when no migration defines it', () => {
      expect(() => serverConsentMarkets([])).toThrow('No migration defines consent_markets()')
    })
  })

  it('names a country that only one side knows', () => {
    expect(problems({ serverMarkets: [...serverMarkets(), 'br'] })).toEqual(["br: on the server's list, but the app has no agreement for it"])
    expect(problems({ serverMarkets: serverMarkets().filter((market) => market !== 'jp') })).toEqual(["jp: not on the server's list"])
  })

  it('names a country without an agreement line, per language', () => {
    expect(problems({ translations: { ...translations, ja: {} } })).toContain('uk: no agreement line in ja')
    expect(problems({ checkboxKeys: { eu: 'onboarding.consent.checkbox.eu' } })).toContain('az: no agreement line in en')
  })

  it("names a version the server can't read", () => {
    expect(problems({ text: { ...healthConsentText, us: { major: 0, minor: -1 } } })).toEqual(["us: the server can't read version 0.-1-us"])
  })

  it('names every country still on a test text once one has a reviewed text', () => {
    expect(problems({ text: { ...allReviewed, az: { major: 0, minor: 3 } } })).toEqual(['az: still a test text (0.3-az) in a build with reviewed texts'])
  })
})

describe('dev seed and debug deep links (tothe100://debug/...)', () => {
  it('the seed is off in a release build even when the seed flag was bundled', () => {
    expect(isDebugSeedEnabled({ isDev: false, seedFlag: '1' })).toBe(false)
  })

  // A new EXPO_PUBLIC_* switch must be added to `debugFlags` (kept out of the release profiles above) or, if it is
  // build configuration, to `configurationFlags`: an unlisted one fails here.
  it('the app reads no EXPO_PUBLIC_* value this test does not know', () => {
    const flagsRead = new Set(shippedSources.flatMap((path) => [...read(path).matchAll(/process\.env\.(EXPO_PUBLIC_[A-Z0-9_]+)/g)].map((match) => match[1])))
    expect([...flagsRead].sort()).toEqual([...debugFlags, ...configurationFlags].sort())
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

// The reviewDay and quit-plan seeds move the app's clock (src/devClock.ts); the reviewDay seed also moves the onboarding
// day (src/debugSeedServices.ts).
describe('dev clock (reviewDay seed)', () => {
  const dayMs = 24 * 60 * 60 * 1000
  const moved = createDevClock({ storage: { read: () => String(6 * dayMs), write: () => undefined } })

  it('a release build keeps the real clock even when the seed flag was bundled', () => {
    const services = { now: () => new Date(0) }
    expect(withDevClock(services, { isDev: false, seedFlag: '1' }, moved)).toBe(services)
  })

  it('the app gets the dev clock only through withAppDevClock, gated by the seed flags', () => {
    const callers = shippedSources.filter((path) => /\bwithDevClock\(/.test(read(path))).map(shortPath)
    expect(callers).toEqual([join('src', 'debugSeedServices.ts')])
    expect(read(join(srcRoot, 'debugSeedServices.ts'))).toContain('withDevClock(services, appSeedFlags(), appDevClock)')
    expect(read(join(srcRoot, 'app', '_layout.tsx'))).toContain('withAppDevClock(createAppOnboardingServices())')
  })

  it('only the seed links move the clock or the onboarding day, or write the seed profile, weights and readings', () => {
    const users = shippedSources
      .filter((path) => !path.endsWith('debugSeedServices.ts'))
      .filter((path) => /\b(appDevClock|moveAppOnboardingFinish|saveAppSeedHealthWeights|saveAppSeedProfile|saveAppSeedReadings)\b/.test(read(path)))
      .map(shortPath)
    expect(users.sort()).toEqual([join('src', 'app', 'debug', 'seed-home.tsx'), join('src', 'app', 'debug', 'seed-quit-plan.tsx')])
    const movers = shippedSources.filter((path) => /\.setOffsetMs\(/.test(read(path))).map(shortPath)
    expect(movers.sort()).toEqual([
      join('src', 'components', 'DebugQuitPlanSeedScreen', 'DebugQuitPlanSeedScreen.tsx'),
      join('src', 'components', 'DebugSeedScreen', 'DebugSeedScreen.tsx'),
    ])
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

  // tothe100://debug/snap-fake (src/snapFakeLink.ts) switches the plan, adds counted reads and sets the scenario.
  it('only the snap-fake link changes the fake client, and only its debug route reaches the app client', () => {
    const switches = shippedSources.filter((path) => /\.(setPlan|addCountedReads|setScenario)\(/.test(read(path))).map(shortPath)
    expect(switches).toEqual([join('src', 'snapFakeLink.ts')])
    const linkUsers = shippedSources.filter((path) => /snapFakeLink'/.test(read(path))).map(shortPath)
    expect(linkUsers).toEqual([join('src', 'components', 'DebugSnapFakeScreen', 'DebugSnapFakeScreen.tsx')])
    const clientUsers = shippedSources
      .filter((path) => !path.endsWith('snapServices.ts'))
      .filter((path) => /\bappAiClient\b/.test(read(path)))
      .map(shortPath)
    expect(clientUsers).toEqual([join('src', 'app', 'debug', 'snap-fake.tsx')])
  })

  it('every app call to the chooser passes the build flag', () => {
    const callers = shippedSources.filter((path) => read(path).includes('chooseAppAiClient({'))
    expect(callers.length).toBeGreaterThan(0)
    for (const path of callers) expect(read(path)).toContain('isDevelopment: __DEV__')
  })
})

// tothe100://debug/app-lock-fake (src/appLockFake.ts, Malik's L1) fakes the Face ID prompt for Maestro.
describe('app lock fake', () => {
  const realAuth = { hasScreenLock: jest.fn(async () => true), authenticate: jest.fn(async () => 'success' as const) }

  it('a release build never reads the fake: the real prompt, and the store untouched', async () => {
    const readFake = jest.fn(async () => ({ auth: 'cancel' as const, hasScreenLock: false }))
    for (const flags of [
      { isDev: false, seedFlag: '1' },
      { isDev: false, seedFlag: undefined },
      { isDev: true, seedFlag: undefined },
    ]) {
      expect(deviceAuthFor(flags, realAuth, readFake)).toBe(realAuth)
    }
    expect(readFake).not.toHaveBeenCalled()
  })

  it('only the app lock services read the stored fake, through the seed gate; only its debug route writes it', () => {
    const readers = shippedSources.filter((path) => /\breadStoredAppLockFake\b/.test(read(path))).map(shortPath)
    expect(readers.sort()).toEqual([join('src', 'appLockFakeStore.ts'), join('src', 'appLockServices.ts')].sort())
    expect(read(join(srcRoot, 'appLockServices.ts'))).toContain('deviceAuthFor(appSeedFlags(), expoDeviceAuth, readStoredAppLockFake)')
    const writers = shippedSources.filter((path) => /\bstoreAppLockFake\b/.test(read(path))).map(shortPath)
    expect(writers.sort()).toEqual([join('src', 'app', 'debug', 'app-lock-fake.tsx'), join('src', 'appLockFakeStore.ts')].sort())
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

// The automatic Need help sheet (need-help.md 4; architecture 7.5). The phrase lists (EN, AZ, JA, RU) live in
// @tothe100/core-self-harm-check and stay drafts until the mental-health advisor signs each one off. EAS runs this file
// after install with the profile's APP_VARIANT, so a preview or production build fails here while any list is a draft.
// The package's own purity test (src/purity.test.ts) checks that the matcher logs, stores and sends nothing.
describe('self-harm phrase lists (need-help 4.2, architecture 7.5)', () => {
  it('a preview or production build refuses while any list is a draft', () => {
    expect(selfHarmListReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('a problem with the lists, %s build: refused %s', (variant, isRefused) => {
    expect(selfHarmListReleaseProblem(variant, 'Self-harm phrase lists still a draft: az.') !== null).toBe(isRefused)
  })

  it.each(['preview', 'production'] as const)('no problem with the lists, %s build: allowed', (variant) => {
    expect(selfHarmListReleaseProblem(variant, null)).toBeNull()
  })

  it('the refusal passes on the languages the package names', () => {
    const refusal = selfHarmListReleaseProblem('production', "Self-harm phrase lists still a draft without the mental-health advisor's written sign-off: az.")
    expect(refusal).toMatch(/sign-off: az\./)
    expect(refusal).toMatch(/A production build needs every list natively reviewed and signed off/)
  })

  // 7.5 section 7: an app language without a list would get no check at all.
  it.each([...supportedLanguages])('the app language %s has a list', (language) => {
    expect(selfHarmListLanguages).toContain(language)
  })
})

// The deletion-claim gate (Dr. Fatima's review of #233, RF-08; other-screens 3, G3). EAS runs this file after install
// with the profile's APP_VARIANT and EXPO_PUBLIC_SUPABASE_* values, so a hosted preview or production build fails here
// until G3 has passed: the signed-in wording would otherwise claim deletions from servers and backups that aren't tested.
// RF-98: the app reads only EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. A build that still sets the legacy anon JWT variable
// is configured by an old guide and would ship phone-only or with a deprecated key: refuse it.
describe('no legacy Supabase anon key (RF-98)', () => {
  it('the build env does not set EXPO_PUBLIC_SUPABASE_ANON_KEY', () => {
    expect(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').toBe('')
  })

  it.each(releaseProfiles)('%s in eas.json does not set EXPO_PUBLIC_SUPABASE_ANON_KEY', (name) => {
    expect(resolveProfile(name).env ?? {}).not.toHaveProperty('EXPO_PUBLIC_SUPABASE_ANON_KEY')
  })
})

describe('the server of a build (RF-305)', () => {
  const servers = { preview: 'https://test-project.supabase.co', production: 'https://real-project.supabase.co' }
  const key = 'sb_publishable_test-key'

  it('this build has the server of its kind, or none', () => {
    expect(
      serverReleaseProblem(appVariantFrom(process.env.APP_VARIANT), process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    ).toBeNull()
  })

  it.each([
    // No server: the app works on the phone only.
    ['production', undefined, undefined, false],
    ['preview', '', '', false],
    ['development', undefined, undefined, false],
    // Only one of the two.
    ['production', servers.production, undefined, true],
    ['production', undefined, key, true],
    ['preview', servers.preview, '', true],
    ['development', 'http://127.0.0.1:55421', undefined, true],
    ['local', 'http://127.0.0.1:55421', undefined, false],
    // The server of this kind of build, and no other.
    ['production', servers.production, key, false],
    ['preview', servers.preview, key, false],
    ['production', servers.preview, key, true],
    ['preview', servers.production, key, true],
    ['production', 'https://another.supabase.co', key, true],
    ['production', `${servers.production}.example.com`, key, true],
    ['production', ` ${servers.production}`, key, true],
    ['production', '   ', key, true],
    // The team never works on real people's data.
    ['development', 'http://127.0.0.1:55421', key, false],
    ['development', servers.preview, key, false],
    ['development', servers.production, key, true],
    ['development', `${servers.production}/`, key, true],
    // Only the public key may be in an app.
    ['production', servers.production, 'sb_secret_test-key', true],
    ['development', 'http://127.0.0.1:55421', 'sb_secret_test-key', true],
  ] as const)('%s build, server %j, key %j: refused %s', (variant, url, publishableKey, isRefused) => {
    expect(serverReleaseProblem(variant, url, publishableKey, servers) !== null).toBe(isRefused)
  })

  it.each(['preview', 'production'] as const)('a %s build refuses every server while none is listed for it', (variant) => {
    expect(serverReleaseProblem(variant, servers[variant], key, { preview: null, production: null })).toMatch(/serverGate\.ts/)
  })

  it('no refusal repeats the key', () => {
    expect(serverReleaseProblem('production', servers.production, 'sb_secret_test-key', servers)).not.toContain('sb_secret_test-key')
  })

  it('a listed server is a plain https address, and the two are different', () => {
    const listed = Object.values(serverFor).filter((server) => server !== null)
    for (const server of listed) expect(new URL(server)).toMatchObject({ protocol: 'https:', origin: server })
    expect(new Set(listed).size).toBe(listed.length)
  })
})

describe('settings files (RF-305)', () => {
  it('this build has no settings file that the checks here would not see', () => {
    expect(envFileReleaseProblem(appVariantFrom(process.env.APP_VARIANT), readdirSync(appRoot))).toBeNull()
  })

  it.each([
    ['local', ['.env', '.env.local'], false],
    ['production', ['.env.example', 'eas.json'], false],
    ['production', ['.env'], true],
    ['preview', ['.env.example', '.env.production'], true],
    ['development', ['.env.local'], true],
  ] as const)('%s build, files %j: refused %s', (variant, fileNames, isRefused) => {
    expect(envFileReleaseProblem(variant, fileNames) !== null).toBe(isRefused)
  })
})

describe('signed-in deletion wording needs G3 (RF-08)', () => {
  it('this build is not a hosted preview or production build before G3', () => {
    const isHosted = isHostedBuild(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    expect(deletionClaimReleaseProblem(appVariantFrom(process.env.APP_VARIANT), isHosted)).toBeNull()
  })

  it('G3 has not passed yet: only a PR with the G3 test record may change this', () => {
    expect(g3Passed).toBe(false)
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('hosted %s build before G3: refused %s', (variant, isRefused) => {
    expect(deletionClaimReleaseProblem(variant, true, false) !== null).toBe(isRefused)
  })

  it.each(['preview', 'production'] as const)('a phone-only %s build, or a hosted one after G3, may ship', (variant) => {
    expect(deletionClaimReleaseProblem(variant, false, false)).toBeNull()
    expect(deletionClaimReleaseProblem(variant, true, true)).toBeNull()
  })

  it('the refusal names the variant, the flag and the way out', () => {
    expect(deletionClaimReleaseProblem('production', true, false)).toMatch(
      /A production build with hosted sign-in .* G3 has not passed \(g3Passed is false .*\)\. Build without EXPO_PUBLIC_SUPABASE_URL, or pass G3 first\./,
    )
  })

  it('hosted means both backend values are set, as the app reads them', () => {
    expect(isHostedBuild('https://project.supabase.co', 'sb_publishable_test-key')).toBe(true)
    expect(isHostedBuild('https://project.supabase.co', undefined)).toBe(false)
    expect(isHostedBuild(undefined, 'sb_publishable_test-key')).toBe(false)
    expect(isHostedBuild('', '')).toBe(false)
  })
})

// Architecture 7.5 section 5: the matcher and its lists live only in the package, which the app imports by name. The
// linter (boundaries, no deep imports) enforces the import; this keeps a second, drifting copy out of the app.
describe('self-harm check boundary (architecture 7.5)', () => {
  it('no app file holds its own matcher or list', () => {
    const copies = sourceFilesUnder(srcRoot)
      .filter((path) => /export const hasSelfHarmLanguage|selfHarmPhrases|selfHarmMasks/.test(read(path)))
      .map(shortPath)
    expect(copies).toEqual([])
  })

  it('app files import the check only from @tothe100/core-self-harm-check, never a deep path', () => {
    const offenders = shippedSources
      .filter((path) => /from '[^']*(selfHarmLanguage|selfHarmPhrases|core-self-harm-check\/)[^']*'/.test(read(path)))
      .map(shortPath)
    expect(offenders).toEqual([])
  })

  it('the automatic sheet uses the package matcher', () => {
    expect(read(join(srcRoot, 'hooks', 'useAutoHelpSheet.ts'))).toContain("import { hasSelfHarmLanguage } from '@tothe100/core-self-harm-check'")
  })
})

// RF-31 (Sulaman S-05): "We'll delete it for you" and "Email us" offer the support address, so a build for anyone
// outside the team needs a real one. EAS runs this file with the profile's APP_VARIANT and environment.
describe('support email (RF-31)', () => {
  it('a preview or production build refuses while the support address is empty or the placeholder', () => {
    expect(supportEmailReleaseProblem(appVariantFrom(process.env.APP_VARIANT), process.env.EXPO_PUBLIC_SUPPORT_EMAIL)).toBeNull()
  })

  it.each([
    ['local', undefined, false],
    ['development', '', false],
    ['preview', undefined, true],
    ['preview', '   ', true],
    ['production', '', true],
    ['production', 'support@tothe100.invalid', true],
    ['production', 'help@anything.invalid', true],
    ['production', 'not an address', true],
    ['production', 'support@', true],
    ['production', 'help@example.com', true],
    ['preview', 'help@mail.example.org', true],
    ['development', 'help@example.com', false],
    // Only the address itself: the app writes `mailto:` in front of it and copies it as it is.
    ['production', 'mailto:help@hale.app', true],
    ['production', 'help@hale.app?subject=Hi', true],
    ['production', '<help@hale.app>', true],
    ['production', 'help@hale.app,', true],
    ['production', 'help@hale.app.', true],
    ['production', 'help@example.com?subject=x', true],
    ['production', '.help@hale.app', true],
    ['production', 'help@hale..app', true],
    ['production', 'help@-hale.app', true],
    ['production', 'help@hale.app', false],
    ['production', 'Help.me_2+app-1@mail.hale-app.co.uk', false],
    ['production', 'help@hale.xn--q9jyb4c', false],
    ['preview', 'support@tothe100.app', false],
    ['production', ' support@tothe100.app ', false],
  ] as const)('%s build, address %j: refused %s', (variant, address, isRefused) => {
    expect(supportEmailReleaseProblem(variant, address) !== null).toBe(isRefused)
  })

  // The gate trims the address, so the app must too: otherwise ' help@x.app ' passes the gate and ships with spaces.
  it.each([
    [' support@tothe100.app ', 'support@tothe100.app'],
    ['support@tothe100.app\n', 'support@tothe100.app'],
    ['   ', supportEmailPlaceholder],
    ['', supportEmailPlaceholder],
    [undefined, supportEmailPlaceholder],
  ] as const)('the app offers address %j as %j', (configured, offered) => {
    expect(supportEmailFrom(configured)).toBe(offered)
  })
})

// Rulings 5.12: Help and contact needs the support address and two web pages.
describe('web pages of Help and contact (rulings 5.12)', () => {
  it('a preview or production build refuses while the privacy policy or the terms have no real address', () => {
    const variant = appVariantFrom(process.env.APP_VARIANT)
    expect(webPageReleaseProblem(variant, 'EXPO_PUBLIC_PRIVACY_POLICY_URL', process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL)).toBeNull()
    expect(webPageReleaseProblem(variant, 'EXPO_PUBLIC_TERMS_URL', process.env.EXPO_PUBLIC_TERMS_URL)).toBeNull()
  })

  it.each([
    ['local', undefined, false],
    ['development', 'https://example.com/privacy', false],
    ['preview', undefined, true],
    ['production', '  ', true],
    ['production', 'http://tothe100.app/privacy', true],
    ['production', 'tothe100.app/privacy', true],
    ['production', 'https://', true],
    ['production', 'https://tothe100', true],
    ['production', 'https://tothe100.app/privacy policy', true],
    ['production', 'https://someone@tothe100.app/privacy', true],
    ['production', 'https://example.com/{language}/privacy', true],
    ['preview', 'https://www.EXAMPLE.org', true],
    ['preview', 'https://tothe100.invalid/privacy', true],
    ['preview', 'https://hale.test:8443/privacy', true],
    ['preview', 'https://localhost/privacy', true],
    ['preview', 'https://tothe100.app/{language}/privacy', false],
    ['production', ' https://tothe100.app/terms?lang={language} ', false],
    ['production', 'https://{language}.tothe100.app/terms', false],
    ['production', 'https://tothe100.app/terms', true],
    ['production', 'https://tothe100.app/{lang}/terms', true],
    ['production', 'https://tothe100.app/{Language}/terms', true],
    ['production', 'https://tothe100.app/{language/terms', true],
    ['production', 'https://tothe100.app/{language}/terms?v={version}', true],
    ['production', 'https://tothe100.app/{{language}}/terms', true],
    ['development', 'https://tothe100.app/terms', false],
  ] as const)('%s build, page %j: refused %s', (variant, address, isRefused) => {
    const problem = webPageReleaseProblem(variant, 'EXPO_PUBLIC_TERMS_URL', address)
    expect(problem !== null).toBe(isRefused)
    if (problem) expect(problem).toContain('EXPO_PUBLIC_TERMS_URL')
    // What a release build accepts, the app shows.
    else if (variant !== 'local') expect(webPageFrom(address)).toBe(address?.trim())
  })

  it.each([
    ['', 'is empty'],
    ['http://tothe100.app/privacy', 'does not start with https://'],
    ['https://example.com/privacy', 'placeholder or test address'],
    ['https://tothe100', 'is not a web address'],
    ['https://tothe100.app/{lang}/privacy', 'has a brace that is not part of {language}'],
    ['https://tothe100.app/privacy', 'has no {language}'],
  ])('page %j: says why', (address, reason) => {
    expect(webPageReleaseProblem('production', 'EXPO_PUBLIC_PRIVACY_POLICY_URL', address)).toContain(reason)
  })

  it('the app hides what is empty, a placeholder or not an address, and shows a test address in a team build', () => {
    expect([undefined, '', ' ', supportEmailPlaceholder, 'help@x.INVALID', 'not an address'].map(reachableEmailFrom)).toEqual([null, null, null, null, null, null])
    expect(reachableEmailFrom(' help@example.com ')).toBe('help@example.com')
    expect([undefined, '', 'http://example.com', 'example.com', 'https://pages.invalid/a', 'https://pages.invalid'].map(webPageFrom)).toEqual([null, null, null, null, null, null])
    expect(webPageFrom('https://example.com/privacy')).toBe('https://example.com/privacy')
  })

  it("the page opens in the app's language, and nothing else goes into its address", () => {
    expect(webPageIn('https://example.com/{language}/privacy?lang={language}', 'ja')).toBe('https://example.com/ja/privacy?lang=ja')
    expect(webPageIn('https://example.com/privacy', 'az')).toBe('https://example.com/privacy')
  })
})

// RF-30 (Sulaman S-04, Halimat H-07): links that still open the "not built yet" stub. Every route to it goes through
// `notBuiltHref`, so `notBuiltTargets` is the whole list; EAS runs this file with the profile's APP_VARIANT, so a preview
// or production build fails while one is live and not on Kataoka's allowed list.
describe('"not built yet" links (RF-30)', () => {
  it('every route to the stub goes through notBuiltHref, so the list of live links is complete', () => {
    const direct = shippedSources
      .filter((path) => !path.endsWith('notBuiltTarget.ts'))
      // Any string that starts with the route: '/not-built', '/not-built?target=x', 'not-built' or a template literal.
      .filter((path) => /['"`]\/?not-built\b/.test(read(path)))
      .map(shortPath)
    expect(direct).toEqual([])
  })

  it('a preview or production build refuses while a stub link is live and not allowed', () => {
    expect(notBuiltReleaseProblem(appVariantFrom(process.env.APP_VARIANT), notBuiltTargets)).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('a live stub link, %s build: refused %s', (variant, isRefused) => {
    expect(notBuiltReleaseProblem(variant, ['areasToAdd'], []) !== null).toBe(isRefused)
  })

  it('the refusal names the links that are not allowed, and only those', () => {
    const refusal = notBuiltReleaseProblem('production', ['areasToAdd', 'paywall'], ['paywall'])
    expect(refusal).toMatch(/: areasToAdd\./)
    expect(refusal).not.toMatch(/paywall,/)
  })

  it('no live link, or every live link allowed: a release build may go', () => {
    expect(notBuiltReleaseProblem('production', [], [])).toBeNull()
    expect(notBuiltReleaseProblem('preview', ['paywall'], ['paywall'])).toBeNull()
  })

  it('the allowed list names only real stub links', () => {
    expect(notBuiltAllowedInReleaseBuilds.filter((target) => !(notBuiltTargets as readonly string[]).includes(target))).toEqual([])
  })
})

// Hirao's review of #320: AZ and JA keys still holding the English placeholder (`untranslatedKeys`, kept honest by
// core-i18n's f7Strings test). EAS runs this file with the profile's APP_VARIANT, so a preview or production build fails
// here until Seima's translations replace them.
describe('untranslated strings (#320 review)', () => {
  it('a preview or production build refuses while an AZ or JA string is still English', () => {
    expect(untranslatedReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('an English placeholder, %s build: refused %s', (variant, isRefused) => {
    expect(untranslatedReleaseProblem(variant, { az: ['healthNumbers.nextField'], ja: [] }) !== null).toBe(isRefused)
  })

  it.each(['preview', 'production'] as const)('nothing left in English, %s build: allowed', (variant) => {
    expect(untranslatedReleaseProblem(variant, { az: [], ja: [] })).toBeNull()
  })

  it('the refusal names the language and the keys', () => {
    const refusal = untranslatedReleaseProblem('production', { az: ['healthNumbers.nextField', 'common.done'], ja: ['healthNumbers.step'] })
    expect(refusal).toMatch(/az: healthNumbers\.nextField, common\.done; ja: healthNumbers\.step\./)
    expect(refusal).toMatch(/A production build needs Seima's reviewed translations first\./)
  })
})

// Dr. Fatima's condition on #331 (14 Dec 2026): AZ and JA keys marked `HW-UNCHECKED` (`healthWordingUncheckedKeys`,
// kept equal to the markers by core-i18n's hwUnchecked test). EAS runs this file with the profile's APP_VARIANT, so a
// preview or production build fails here until her check clears every marker. Development builds are unaffected.
describe('unchecked health wording (#331)', () => {
  it('a preview or production build refuses while an AZ or JA key is marked HW-UNCHECKED', () => {
    expect(healthWordingReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('a marked key, %s build: refused %s', (variant, isRefused) => {
    expect(healthWordingReleaseProblem(variant, { az: [], ja: ['focusDetail.alcoholCaution'] }) !== null).toBe(isRefused)
  })

  it.each(['local', 'development', 'preview', 'production'] as const)('nothing marked, %s build: allowed', (variant) => {
    expect(healthWordingReleaseProblem(variant, { az: [], ja: [] })).toBeNull()
  })

  it('the refusal names the language and the keys', () => {
    const refusal = healthWordingReleaseProblem('preview', { az: ['focusDetail.alcoholCaution', 'healthNumbers.safety.urgent'], ja: ['healthNumbers.step'] })
    expect(refusal).toMatch(/az: focusDetail\.alcoholCaution, healthNumbers\.safety\.urgent; ja: healthNumbers\.step\./)
    expect(refusal).toMatch(/A preview build needs the health-wording check first\./)
  })
})

// A language a native speaker hasn't reviewed (`localeInfo` in core-i18n). EAS runs this file with the profile's
// APP_VARIANT, so a preview or production build fails here until every shipped language is reviewed.
describe('native review of each language', () => {
  const reviewed = {
    en: localeInfo.en,
    az: { ...localeInfo.az, reviewStatus: 'reviewed' },
    ja: { ...localeInfo.ja, reviewStatus: 'reviewed' },
  } as const

  it('a preview or production build refuses while a shipped language needs native review', () => {
    expect(nativeReviewReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('one language not reviewed, %s build: refused %s', (variant, isRefused) => {
    const locales = { ...reviewed, ja: { ...localeInfo.ja, reviewStatus: 'needsNativeReview' } } as const
    expect(nativeReviewReleaseProblem(variant, locales) !== null).toBe(isRefused)
  })

  it.each(['local', 'development', 'preview', 'production'] as const)('every language reviewed, %s build: allowed', (variant) => {
    expect(nativeReviewReleaseProblem(variant, reviewed)).toBeNull()
  })

  it('the refusal names every language that waits, and only those', () => {
    const waiting = { ...localeInfo.az, reviewStatus: 'needsNativeReview' } as const
    const both = nativeReviewReleaseProblem('production', { ...reviewed, az: waiting, ja: { ...waiting, nativeName: '日本語' } })
    expect(both).toMatch(/: az \(Azərbaycanca\), ja \(日本語\)\. A production build needs a native speaker's review first\./)
    expect(nativeReviewReleaseProblem('preview', { ...reviewed, az: waiting })).not.toMatch(/ja \(/)
  })
})

// Rules and texts the team may use before they are signed (feature plan step 2: 2g now, 2f later). EAS runs this file with
// the profile's APP_VARIANT, so a preview or production build fails here until everyone has signed.
describe('waiting for a signature (RF-193)', () => {
  it('a preview or production build refuses while a signature is missing', () => {
    expect(signOffReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it('the physician has not signed RF-193 yet: only a PR with the signed record may change this', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('RF-193'))?.waitingFor).toEqual(['physician'])
  })

  it.each(['2a: active minutes', '2a: which workouts count as strength'])('the physician has not signed "%s" yet either', (start) => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith(start))?.waitingFor).toEqual(['physician'])
  })

  it('our three alcohol questions wait for three signatures and both native reviewers', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('2f'))?.waitingFor).toEqual(['physician', 'mental-health advisor', 'counsel', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'])
  })

  it('leaving blood sugar out of the score waits for the physician and both native reviewers', () => {
    expect(pendingSignOffs.find(({ what }) => what === 'Leave blood sugar out of my score (advisor item 8)')?.waitingFor).toEqual(['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'])
  })

  it('the wheelchair rule for Activity waits for the physician and both native reviewers', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('RF-249'))?.waitingFor).toEqual(['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'])
  })

  it('Food in a break waits for the physician and both native reviewers', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('SCO-003'))?.waitingFor).toEqual(['physician', 'native reviewer for Azerbaijani', 'native reviewer for Japanese'])
  })

  it('RF-246 is not solved yet: the signatures for 2f do not take it away, only the fix does', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('RF-246'))?.waitingFor).toEqual(['the fix'])
  })

  it.each([
    ['RF-211 and RF-214:', ['physician']],
    ['RF-267 and RF-312:', ['physician', 'mental-health advisor']],
    [
      'RF-320:',
      ['the fix for removed answers that come back (both parts of RF-320)', 'the fix for lost answers, or the written decision of the founder and the tech lead to open without it'],
    ],
    ['Before accounts open, every team phone has the update with migration 32', ["Malik's list of the team phones, complete"]],
    ['RF-146 and RF-147:', ['physician', 'mental-health advisor']],
    ['Alcohol limits', ['physician']],
    ['Low-weight protection', ['physician']],
    ['BMI bands', ['physician']],
    ['The "Is this right?" limits', ['physician']],
    ['Limits and safety lines for blood pressure', ['physician', 'counsel']],
    ['Which health reading counts', ['physician']],
    ['RF-285:', ['physician']],
    ['Food groups and the salt rule', ['physician']],
    ['Sleep regularity without a watch', ['physician']],
    ['Every other provisional score value', ['physician']],
    ['The questions about close people', ['mental-health advisor']],
    ['Meal photos while weight numbers are hidden', ['mental-health advisor']],
    ['The Need help? page', ['mental-health advisor']],
    ['RF-250:', ['counsel']],
    ['How we make sure that users are adults', ['counsel']],
    ['The intended purpose', ['counsel']],
    ['Birth year, sex and height', ['counsel']],
    ['The English health wording as a whole', ['physician', 'mental-health advisor']],
    ['The tone of the quit plan', ['mental-health advisor']],
    ['The pregnancy line', ['the fix', 'physician']],
    ['Extras: whether "Sauna" and "Water goal"', ['physician']],
  ])('"%s" is on the list once, with who must sign: %j', (start, waitingFor) => {
    expect(pendingSignOffs.filter(({ what }) => what.startsWith(start)).map((entry) => entry.waitingFor)).toEqual([waitingFor])
  })

  it.each(pendingSignOffs)('"$what" alone stops a preview and a production build, and no team build', (entry) => {
    expect(signOffReleaseProblem('preview', [entry])).toContain(`${entry.what} (${entry.waitingFor.join(', ')})`)
    expect(signOffReleaseProblem('production', [entry])).toContain(entry.what)
    expect(signOffReleaseProblem('local', [entry])).toBeNull()
    expect(signOffReleaseProblem('development', [entry])).toBeNull()
  })

  it('the provisional score values name the config version in use, which the physician must have read', () => {
    expect(pendingSignOffs.find(({ what }) => what.startsWith('Every other provisional'))?.what).toMatch(new RegExp(`scoring config ${currentScoringConfig.version}$`))
  })

  it('every item names someone who must sign, or the fix', () => {
    expect(pendingSignOffs.filter(({ waitingFor }) => waitingFor.length === 0)).toEqual([])
  })

  it.each([
    ['local', false],
    ['development', false],
    ['preview', true],
    ['production', true],
  ] as const)('%s build today: refused %s', (variant, isRefused) => {
    expect(signOffReleaseProblem(variant) !== null).toBe(isRefused)
  })

  it.each(['preview', 'production'] as const)('everything signed, %s build: allowed', (variant) => {
    expect(signOffReleaseProblem(variant, [])).toBeNull()
  })

  it('the refusal names every rule and who still has to sign', () => {
    const refusal = signOffReleaseProblem('preview', [
      { what: 'rule A', waitingFor: ['physician'] },
      { what: 'text B', waitingFor: ['physician', 'counsel'] },
    ])
    expect(refusal).toMatch(/: rule A \(physician\); text B \(physician, counsel\)\. A preview build needs every signature and fix first\./)
  })
})

// WHO-5 may be used only with WHO's written permission (Dr. Fatima, 2 Jan 2027).
describe('WHO-5', () => {
  const off = { en: false, az: false, ja: false }

  it('a preview or production build refuses while WHO-5 is on without permission', () => {
    expect(who5ReleaseProblem(appVariantFrom(process.env.APP_VARIANT))).toBeNull()
  })

  it('no permission yet: only a PR that links it may change this', () => {
    expect(who5Permitted).toEqual(off)
  })

  it.each(['preview', 'production'] as const)('off today, %s build: allowed', (variant) => {
    expect(who5ReleaseProblem(variant)).toBeNull()
  })

  it.each(supportedLanguages.flatMap((language) => [['preview', language] as const, ['production', language] as const]))('%s build with WHO-5 on in %s: refused, and only that language is named', (variant, language) => {
    expect(who5ReleaseProblem(variant, { ...off, [language]: true })).toContain(`): ${language}. A ${variant} build`)
  })

  it('permission for one language does not cover another', () => {
    const problem = who5ReleaseProblem('production', { en: true, az: false, ja: true }, { ...off, en: true })
    expect(problem).toContain('): ja. A production build')
    expect(who5ReleaseProblem('production', { ...off, en: true }, { ...off, en: true })).toBeNull()
  })

  it.each(['local', 'development'] as const)('a %s build may have it on', (variant) => {
    expect(who5ReleaseProblem(variant, { ...off, en: true })).toBeNull()
  })
})

// tothe100://debug/photo-fake (src/photoFake.ts, RF-158) makes deleting or cleaning a meal photo fail.
describe('photo fake', () => {
  it('a release build never reads the fake: nothing is made to fail', () => {
    const readStored = jest.fn(() => ({ isDeleteFailing: true, isCleanFailing: true }))
    for (const flags of [
      { isDev: false, seedFlag: '1' },
      { isDev: false, seedFlag: undefined },
      { isDev: true, seedFlag: undefined },
    ]) {
      expect(photoFakeFor(flags, readStored)).toEqual(noPhotoFake)
    }
    expect(readStored).not.toHaveBeenCalled()
  })

  it('the stored fake is read only through the seed gate; only its debug route writes it', () => {
    const readers = shippedSources.filter((path) => /\breadStoredPhotoFake\b/.test(read(path))).map(shortPath)
    expect(readers).toEqual([join('src', 'photoFakeStore.ts')])
    expect(read(join(srcRoot, 'photoFakeStore.ts'))).toContain('photoFakeFor(appSeedFlags(), readStoredPhotoFake)')
    const writers = shippedSources.filter((path) => /\bstorePhotoFake\b/.test(read(path))).map(shortPath)
    expect(writers.sort()).toEqual([join('src', 'app', 'debug', 'photo-fake.tsx'), join('src', 'photoFakeStore.ts')])
  })
})

describe('crash reports (RF-196, architecture 11.2)', () => {
  const configuration = ['eas.json', 'app.config.ts', 'package.json', '.env.example', 'react-native.config.js'].map((name) => join(appRoot, name))

  const address = 'https://0123456789abcdef0123456789abcdef@o0.ingest.de.sentry.io/1'

  it('this build has an address for crash reports, or a reason for none', () => {
    expect(crashReportReleaseProblem(appVariantFrom(process.env.APP_VARIANT), process.env.EXPO_PUBLIC_CRASH_REPORT_DSN)).toBeNull()
  })

  it.each([
    ['local', undefined, null, false],
    ['development', '', null, false],
    ['preview', undefined, null, true],
    ['production', '', null, true],
    ['production', '', '  ', true],
    ['production', address, null, false],
    ['preview', address, null, false],
    // A reason covers an empty address, not a wrong one: the app would take it for "off".
    ['production', undefined, 'The first beta has none yet.', false],
    ['production', 'not an address', 'The first beta has none yet.', true],
    ['production', address.replace('.de.sentry.io', '.us.sentry.io'), null, true],
  ] as const)('%s build, address %j, reason %j: refused %s', (variant, configured, reason, isRefused) => {
    expect(crashReportReleaseProblem(variant, configured, reason) !== null).toBe(isRefused)
  })

  it('nobody has chosen a build without crash reports yet: only a PR with the founder’s decision may change this', () => {
    expect(noCrashReportsReason).toBeNull()
  })

  it('no Sentry upload key in the app or its build settings', () => {
    const withKey = [...sourceFilesUnder(srcRoot), ...configuration].filter((path) => /SENTRY_AUTH_TOKEN|sntrys_|sntryu_/.test(read(path)))
    expect(withKey.map(shortPath)).toEqual([])
  })

  it('no real address in the code: it comes from the build', () => {
    expect(read(join(appRoot, '.env.example'))).toMatch(/^EXPO_PUBLIC_CRASH_REPORT_DSN=$/m)
    expect(JSON.stringify(easConfig)).not.toContain('sentry.io')
    expect(shippedSources.filter((path) => read(path).includes('sentry.io')).map(shortPath)).toEqual([])
  })

  it('Sentry’s native part is not in the app', () => {
    const sentry = '@sentry/react-native'
    expect(JSON.parse(read(join(appRoot, 'package.json'))).expo.autolinking.exclude).toContain(sentry)
    expect(jest.requireActual('../react-native.config.js').dependencies[sentry].platforms).toEqual({ ios: null, android: null })
  })
})
