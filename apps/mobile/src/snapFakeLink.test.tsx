import { render, screen, waitFor } from '@testing-library/react-native'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Text as MockText } from 'react-native'
import type { AiExtractRequest } from './aiExtractClient'
import SnapFakeRoute from './app/debug/snap-fake'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugSnapFakeScreen } from './components'
import { createFakeAiExtractClient, type FakeScenario } from './fakeAiExtractClient'
import { appAiClient } from './snapServices'
import { applySnapFakeLink, endOfYesterday, isFakeAiControls, parseSnapFakeLink, snapFakeScenarios, type SnapFakeScenario } from './snapFakeLink'

// The development-only snap-fake link (docs/qa/e2e.md, "Snap or say flows"; snap-confirm 11 tests 6b, 6d and 6e).

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => <MockText testID="test.redirect">{href}</MockText>,
  useLocalSearchParams: () => ({ plan: 'plus' }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), push: jest.fn() }),
}))

// The app's client must never be built in the gate tests (it reads the backend configuration and consent).
jest.mock('./snapServices', () => ({ appAiClient: jest.fn() }))

type DevGlobal = { __DEV__: boolean }
const devGlobal = globalThis as unknown as DevGlobal
const originalDev = devGlobal.__DEV__
const originalFlag = process.env.EXPO_PUBLIC_E2E_SEED

afterEach(() => {
  devGlobal.__DEV__ = originalDev
  if (originalFlag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = originalFlag
  jest.mocked(appAiClient).mockReset()
})

const timeZone = 'Europe/London'
// Monday 30 November 2026, 15:00 London (UTC in winter).
const now = new Date('2026-11-30T15:00:00.000Z')

const voiceRead = (): AiExtractRequest => ({ kind: 'voice', transcript: 'two beers with friends', locale: 'en', timeZone })

// Counted reads until the fake refuses one; returns how many went through and the refusal.
const readUntilRefused = async (client: ReturnType<typeof createFakeAiExtractClient>, max = 100) => {
  for (let read = 0; read < max; read += 1) {
    const response = await client.extract(voiceRead(), new AbortController().signal)
    if (response.status !== 'ok') return { reads: read, refusal: response }
  }
  return { reads: max, refusal: null }
}

describe('parseSnapFakeLink', () => {
  it('reads every value the flows use', () => {
    expect(parseSnapFakeLink({ plan: 'plus', countedYesterday: '30' })).toEqual({ scenario: null, plan: 'plus', counted: 0, countedYesterday: 30 })
    expect(parseSnapFakeLink({ plan: 'plus', counted: '30' })).toEqual({ scenario: null, plan: 'plus', counted: 30, countedYesterday: 0 })
    expect(parseSnapFakeLink({ scenario: 'hang' })).toEqual({ scenario: 'hang', plan: null, counted: 0, countedYesterday: 0 })
  })

  it.each([
    [{}],
    [{ plan: 'free' }],
    [{ plan: 'family' }],
    [{ scenario: 'explode' }],
    [{ counted: '-1' }],
    [{ counted: '1.5' }],
    [{ counted: '101' }],
    [{ countedYesterday: '' }],
    [{ counted: ['1', '2'] }],
    [{ reset: '1' }],
  ])('refuses %p', (params) => {
    expect(parseSnapFakeLink(params)).toBeNull()
  })

  it('knows exactly the fake client scenarios', () => {
    const fake = readFileSync(join(__dirname, 'fakeAiExtractClient.ts'), 'utf8')
    const declared = /export type FakeScenario = ([^\n]+)/.exec(fake)?.[1] ?? ''
    expect([...declared.matchAll(/'([a-zA-Z]+)'/g)].map((match) => match[1])).toEqual([...snapFakeScenarios])
    // Both directions at the type level as well.
    const fromLink: FakeScenario[] = [...snapFakeScenarios]
    const fromFake: SnapFakeScenario[] = fromLink
    expect(fromFake).toHaveLength(5)
  })
})

describe('the fake client through the link', () => {
  it('is recognised by its controls; the real and unavailable clients are not', () => {
    expect(isFakeAiControls(createFakeAiExtractClient({ delayMs: 0 }))).toBe(true)
    expect(isFakeAiControls({ quota: jest.fn(), extract: jest.fn() })).toBe(false)
    expect(isFakeAiControls(null)).toBe(false)
  })

  it('test 6b: plan=plus&counted=30 gives the fair-use refusal on the next read', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now: () => now })
    applySnapFakeLink(client, { scenario: null, plan: 'plus', counted: 30, countedYesterday: 0 }, { now, timeZone })
    expect(await readUntilRefused(client)).toEqual({ reads: 0, refusal: { status: 'limit_reached', limitKind: 'fair_use' } })
  })

  it('test 6e: Free, 3 reads, then plan=plus keeps the 3: 27 more, then fair use', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now: () => now })
    expect(await readUntilRefused(client)).toEqual({ reads: 3, refusal: { status: 'limit_reached', limitKind: 'free_daily' } })
    applySnapFakeLink(client, { scenario: null, plan: 'plus', counted: 0, countedYesterday: 0 }, { now, timeZone })
    await expect(client.quota(timeZone)).resolves.toEqual({ status: 'ok', quota: { plan: 'plus', limitKind: 'fair_use', canRead: true } })
    expect(await readUntilRefused(client)).toEqual({ reads: 27, refusal: { status: 'limit_reached', limitKind: 'fair_use' } })
  })

  it('test 6d: plan=plus&countedYesterday=30: 30 more today, the 61st within 24 hours gets fair use', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now: () => now })
    applySnapFakeLink(client, { scenario: null, plan: 'plus', counted: 0, countedYesterday: 30 }, { now, timeZone })
    expect(client.countedReads()).toBe(30)
    expect(await readUntilRefused(client)).toEqual({ reads: 30, refusal: { status: 'limit_reached', limitKind: 'fair_use' } })
  })

  it.each([
    ['Europe/London', '2026-11-30T23:59:58.500Z', '2026-11-29T23:59:59.999Z'],
    ['Europe/London', '2026-11-30T00:00:00.000Z', '2026-11-29T23:59:59.999Z'],
    ['Asia/Baku', '2026-11-30T15:00:00.000Z', '2026-11-29T19:59:59.999Z'],
    ['Asia/Tokyo', '2026-11-30T14:59:59.000Z', '2026-11-29T14:59:59.999Z'],
  ])('countedYesterday in %s at %s falls at %s: 1 ms before local midnight', (zone, at, expected) => {
    const end = endOfYesterday(new Date(at), zone)
    expect(end.toISOString()).toBe(expected)
    expect(new Date(at).getTime() - end.getTime()).toBeLessThan(24 * 60 * 60 * 1000)
  })

  it('scenario switches the next read', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now: () => now })
    applySnapFakeLink(client, { scenario: 'notFound', plan: null, counted: 0, countedYesterday: 0 }, { now, timeZone })
    await expect(client.extract(voiceRead(), new AbortController().signal)).resolves.toEqual({ status: 'not_found' })
    expect(client.countedReads()).toBe(0)
  })
})

describe('snap-fake screen', () => {
  it('applies the link to the fake client and goes Home', async () => {
    const client = createFakeAiExtractClient({ delayMs: 0, now: () => now })
    const onFinished = jest.fn()
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <DebugSnapFakeScreen params={{ plan: 'plus', counted: '30' }} client={client} timeZone={timeZone} now={() => now} onFinished={onFinished} />
      </Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(client.countedReads()).toBe(30)
  })

  it.each([
    ['an unknown value', { plan: 'gold' }, createFakeAiExtractClient({ delayMs: 0 })],
    ['the real client (a backend is configured)', { plan: 'plus' }, { quota: jest.fn(), extract: jest.fn() }],
  ])('with %s it stays with an error and changes nothing', async (_name, params, client) => {
    const onFinished = jest.fn()
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <DebugSnapFakeScreen params={params} client={client} timeZone={timeZone} now={() => now} onFinished={onFinished} />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.snapFake.state.error')).toBeTruthy()
    expect(onFinished).not.toHaveBeenCalled()
  })
})

describe('snap-fake link guard', () => {
  it.each([
    ['a release build, even with the flag', false, '1'],
    ['a development build without the flag', true, undefined],
  ])('in %s the link only goes Home and never touches the AI client', async (_name, isDev, flag) => {
    devGlobal.__DEV__ = isDev
    if (flag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
    else process.env.EXPO_PUBLIC_E2E_SEED = flag
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <SnapFakeRoute />
      </Providers>,
    )
    expect(screen.getByTestId('test.redirect')).toHaveTextContent('/')
    expect(screen.queryByTestId('debug.snapFake')).toBeNull()
    expect(appAiClient).not.toHaveBeenCalled()
  })

  it('in a development build with the flag it applies the link to the app client', async () => {
    devGlobal.__DEV__ = true
    process.env.EXPO_PUBLIC_E2E_SEED = '1'
    const client = createFakeAiExtractClient({ delayMs: 0 })
    jest.mocked(appAiClient).mockReturnValue(client)
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <SnapFakeRoute />
      </Providers>,
    )
    await waitFor(async () => expect(await client.quota(timeZone)).toMatchObject({ status: 'ok', quota: { plan: 'plus' } }))
    expect(screen.queryByTestId('test.redirect')).toBeNull()
  })
})
