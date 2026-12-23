import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { consentMarketFor, consentMarkets, healthConsentText, healthConsentVersionFor, type HealthConsentText } from './consts'
import { consentMarketToShow, healthConsentStateOf, isAskedForChangedText, isAskedForNewCountry, isHealthPaused, openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { openTestDatabase } from './sync/testDatabase'

// RF-127: the versions, the market to ask in, and the one answer to "is the health-data consent on".

const textAt = (major: number): HealthConsentText => ({ ...healthConsentText, eu: { major, minor: 0 }, uk: { major, minor: 0 }, ww: { major, minor: 0 } })
const facts = (version: string | null, market: 'eu' | 'uk' | 'ww' | null, granted = true) => ({
  latest: version === null ? null : { version, granted },
  market,
  fetchedFloors: {},
})

describe('versions and markets', () => {
  it.each([
    ['GB', 'uk'],
    ['us', 'us'],
    ['DE', 'eu'],
    ['NO', 'eu'],
    ['CH', 'eu'],
    ['JP', 'jp'],
    ['AZ', 'az'],
    ['BR', 'ww'],
    [null, 'ww'],
  ])('region %s asks in %s', (region, market) => {
    expect(consentMarketFor(region)).toBe(market)
  })

  it('names the version of the text per market; every market has one', () => {
    expect(consentMarkets.map((market) => healthConsentVersionFor(market))).toEqual(['0.1-eu', '0.1-uk', '0.1-us', '0.1-jp', '0.1-az', '0.1-ww'])
    expect(healthConsentVersionFor('eu', textAt(1))).toBe('1.0-eu')
  })
})

describe('the market whose text is shown', () => {
  it.each([
    ['a new install: the region', facts(null, null), 'GB', 'uk'],
    ['the saved one, whatever the region is now', facts('0.1-eu', 'eu'), 'GB', 'eu'],
    ['an old `-default` "yes": the region, not the migrated `ww`', facts('2026-11-29-default', 'ww'), 'GB', 'uk'],
    ['an old `-default` "no" too', facts('2026-11-29-default', 'ww', false), 'CH', 'eu'],
    ['an old `-default` in a country without its own text', facts('2026-11-29-default', 'ww'), 'BR', 'ww'],
    ['a market saved after the old `-default`', facts('2026-11-29-default', 'eu'), 'GB', 'eu'],
    ['`ww` that was answered', facts('0.1-ww', 'ww'), 'GB', 'ww'],
  ])('%s', (_name, stored, region, expected) => {
    expect(consentMarketToShow(stored, region)).toBe(expected)
  })
})

describe('RF-156: paused, and why', () => {
  const tooOld = { fetchedFloors: { uk: 1 } }
  it.each([
    ['never answered', facts(null, null), false, null],
    ['never answered, app too old', { ...facts(null, 'uk'), ...tooOld }, false, null],
    ['a "no"', facts('0.1-uk', 'uk', false), false, null],
    ['a "no", app too old', { ...facts('0.1-uk', 'uk', false), ...tooOld }, false, null],
    ['a "yes" that counts', facts('0.1-uk', 'uk'), false, null],
    ['the country changed', facts('0.1-eu', 'uk'), true, 'country'],
    ['an old "yes" without a saved country', facts('2026-11-29-eu', null), true, 'text'],
    ['a "yes", app too old', { ...facts('0.1-uk', 'uk'), ...tooOld }, true, 'text'],
  ])('%s', (_name, stored, isPaused, why) => {
    expect(isHealthPaused(stored)).toBe(isPaused)
    expect(isAskedForNewCountry(stored)).toBe(why === 'country')
    expect(isAskedForChangedText(stored)).toBe(why === 'text')
  })

  it('the text of the same country changed', () => {
    const stored = facts('0.1-uk', 'uk')
    expect(isHealthPaused(stored, textAt(1))).toBe(true)
    expect(isAskedForNewCountry(stored, textAt(1))).toBe(false)
    expect(isAskedForChangedText(stored, textAt(1))).toBe(true)
  })
})

describe('is the health-data consent on', () => {
  it('an old "yes" stops counting with the text 1.0, and is not changed', () => {
    expect(healthConsentStateOf(facts('2026-11-29-eu', 'eu'), textAt(1))).toBe('askAgain')
    expect(healthConsentStateOf(facts('2026-11-29-default', 'ww'), textAt(1))).toBe('askAgain')
    expect(healthConsentStateOf(facts('1.0-eu', 'eu'), textAt(1))).toBe('granted')
  })

  it('a missing market is not guessed: a "yes" without one does not count', () => {
    expect(healthConsentStateOf(facts('0.1-eu', null))).toBe('askAgain')
  })

  it('the repository follows it: health and AI reading are off after the market changed', async () => {
    const db = await openTestDatabase()
    await storeHealthDecision(db, { market: 'eu' })
    const repository = openOnboardingRepository(db)
    const ai = { id: 'ai', purpose: 'aiLogging', version: '0.2-en', granted: true, recordedAt: '2026-11-20T10:01:00.000Z' }
    await repository.recordConsent(ai)
    expect(await repository.hasHealthConsent()).toBe(true)

    await db.run("UPDATE user_settings SET consent_market = 'uk'")
    expect(await repository.hasHealthConsent()).toBe(false)
    expect(await repository.aiLoggingConsent()).toMatchObject({ granted: false })
    await expect(repository.recordConsent({ ...ai, id: 'ai-2' })).rejects.toMatchObject({ code: 'healthConsentRequired' })
  })
})

it('no app source opens the repository with its own rule, which knows no versions', () => {
  const sources = readdirSync(__dirname, { recursive: true, encoding: 'utf8' }).filter((path) => /\.tsx?$/.test(path) && !/\.test\.|TestHarness\./.test(path))
  expect(sources.length).toBeGreaterThan(100)
  expect(sources.filter((path) => readFileSync(join(__dirname, path), 'utf8').includes('createOnboardingRepository('))).toEqual(['healthConsent.ts'])
})
