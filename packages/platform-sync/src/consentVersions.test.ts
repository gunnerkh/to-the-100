import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  consentMajor,
  consentMarket,
  consentMarkets,
  effectiveHealthConsentFloor,
  fetchHealthConsentFloors,
  healthConsentStatusFor,
  healthGrantCounts,
} from './consentVersions'
import type { RpcCaller } from './supabaseTransport'

describe('version parsing (architecture 13.4, same cases as pgTAP 13)', () => {
  it.each([
    ['1.0-eu', 1, 'eu'],
    ['12.3-jp', 12, 'jp'],
    ['0.1-ww', 0, 'ww'],
    ['2026-11-29-eu', 0, 'eu'],
    ['2026-11-29-default', 0, 'ww'],
    ['1.0-uk', 1, 'uk'],
    ['1.0-us', 1, 'us'],
  ])('%s is major %i in %s', (version, major, market) => {
    expect(consentMajor(version)).toBe(major)
    expect(consentMarket(version)).toBe(market)
  })

  it.each(['1.0-EU', '1.0', '1.0-xx', 'x', '', null, undefined, '1.0-en', 'v1'])('%s parses to nothing (C2)', (version) => {
    expect(consentMajor(version)).toBeNull()
    expect(consentMarket(version)).toBeNull()
  })

  it("has the same market list as the server's consent_markets() (release safety)", () => {
    const migration = readFileSync(
      fileURLToPath(new URL('../../../apps/backend/supabase/migrations/20261208100000_health_consent_versions.sql', import.meta.url)),
      'utf8',
    )
    const serverList = /select array\[([^\]]+)\]::text\[\]/.exec(migration)?.[1]
    expect(serverList?.split(',').map((item) => item.trim().replace(/'/g, ''))).toEqual([...consentMarkets])
  })
})

describe('floors (C2, C5)', () => {
  it('uses the higher of the built-in and fetched floor, and none when neither knows the market', () => {
    expect(effectiveHealthConsentFloor('eu', { eu: 0 }, { eu: 2 })).toBe(2)
    expect(effectiveHealthConsentFloor('eu', { eu: 1 }, { eu: 0 })).toBe(1)
    expect(effectiveHealthConsentFloor('eu', { eu: 1 }, null)).toBe(1)
    expect(effectiveHealthConsentFloor('jp', { eu: 1 }, { eu: 1 })).toBeNull()
  })

  it('counts a grant only at the floor, in the stored market', () => {
    const grant = (version: string) => ({ granted: true, version })
    expect(healthGrantCounts(grant('1.0-eu'), 'eu', { eu: 1 }, null)).toBe(true)
    expect(healthGrantCounts(grant('0.1-eu'), 'eu', { eu: 1 }, null)).toBe(false)
    expect(healthGrantCounts(grant('2026-11-29-eu'), 'eu', { eu: 0 }, { eu: 1 })).toBe(false)
    expect(healthGrantCounts(grant('1.0-jp'), 'eu', { eu: 1, jp: 1 }, null)).toBe(false)
    expect(healthGrantCounts(grant('1.0-eu'), null, { eu: 1 }, null)).toBe(false)
    expect(healthGrantCounts(grant('1.0-eu'), 'eu', {}, null)).toBe(false)
    expect(healthGrantCounts({ granted: false, version: '1.0-eu' }, 'eu', { eu: 1 }, null)).toBe(false)
    expect(healthGrantCounts(null, 'eu', { eu: 1 }, null)).toBe(false)
  })
})

describe('fetchHealthConsentFloors', () => {
  const rpcAnswering =
    (answer: Awaited<ReturnType<RpcCaller>>): RpcCaller =>
    async (fn, args) => {
      expect(fn).toBe('health_consent_floors')
      expect(args).toEqual({})
      return answer
    }

  it('reads every market and ignores ones this build does not know', async () => {
    const rpc = rpcAnswering({
      data: [
        { market: 'eu', required_major: 1 },
        { market: 'jp', required_major: 2 },
        { market: 'zz', required_major: 9 },
      ],
      error: null,
    })
    expect(await fetchHealthConsentFloors(rpc)).toEqual({ eu: 1, jp: 2 })
  })

  it('throws on errors and malformed answers, so the caller keeps its last floors', async () => {
    await expect(fetchHealthConsentFloors(rpcAnswering({ data: null, error: { code: 'PGRST301' }, status: 401 }))).rejects.toMatchObject({ kind: 'auth' })
    await expect(fetchHealthConsentFloors(rpcAnswering({ data: [{ market: 'eu', required_major: -1 }], error: null }))).rejects.toMatchObject({
      kind: 'response',
    })
    await expect(
      fetchHealthConsentFloors(async () => {
        throw new Error('offline')
      }),
    ).rejects.toMatchObject({ kind: 'server', retryable: true })
  })
})

describe('healthConsentStatusFor (architecture 13.4, phone item 4)', () => {
  const texts = (major: number) => Object.fromEntries(consentMarkets.map((market) => [market, major]))
  const yes = (version: string) => ({ granted: true, version })

  it.each([
    ['never asked', null, 'eu', 0, null, { status: 'none' }],
    ['a "no"', { granted: false, version: '0.1-eu' }, 'eu', 0, { eu: 1 }, { status: 'declined' }],
    ['a "yes" to this text', yes('0.1-eu'), 'eu', 0, null, { status: 'granted' }],
    ['the same on a local server', yes('0.1-eu'), 'eu', 0, { eu: 0 }, { status: 'granted' }],
    ['an old dated "yes" once this build has text 1.0', yes('2026-11-29-eu'), 'eu', 1, null, { status: 'askAgain', reason: 'belowFloor' }],
    ['an old default "yes" even at floor 0: nobody chose its market', yes('2026-11-29-default'), 'ww', 0, null, { status: 'askAgain', reason: 'belowFloor' }],
    ['an old default "yes" once this build has text 1.0', yes('2026-11-29-default'), 'ww', 1, null, { status: 'askAgain', reason: 'belowFloor' }],
    ['a "yes" for another market', yes('1.0-eu'), 'uk', 1, null, { status: 'askAgain', reason: 'marketChanged' }],
    ['a "yes" without a saved market', yes('1.0-eu'), null, 1, null, { status: 'askAgain', reason: 'marketChanged' }],
    ['a "yes" whose version cannot be read', yes('1.0-EU'), 'eu', 1, null, { status: 'askAgain', reason: 'belowFloor' }],
    ['a floor above this build\'s text', yes('0.1-eu'), 'eu', 0, { eu: 1 }, { status: 'updateApp' }],
    ['another market whose floor is above this build\'s text', yes('1.0-eu'), 'uk', 1, { uk: 2 }, { status: 'updateApp' }],
    ['a newer "yes" from another phone, on an older build', yes('2.0-eu'), 'eu', 1, { eu: 2 }, { status: 'granted' }],
    ['a floor of another market', yes('1.0-eu'), 'eu', 1, { uk: 2 }, { status: 'granted' }],
  ] as const)('%s', (_name, latest, market, textMajor, fetched, expected) => {
    expect(healthConsentStatusFor(latest, market, texts(textMajor), fetched)).toEqual(expected)
  })
})
