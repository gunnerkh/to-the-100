import { act, render, screen, waitFor } from '@testing-library/react-native'
import type { HealthAdapter, HealthDataType, HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'
import { AppState, Text, type AppStateStatus } from 'react-native'
import { setUpCheckIn } from './checkInTestHarness'
import { healthConsentPurpose, healthConsentVersionFor } from './consts'
import { healthLinkFor } from './healthAccess'
import { useCheckIn, useOnboarding, type HealthConnectAnswer, type OnboardingContextValue } from './hooks'
import { parseAnswers, type HealthConnection } from './onboardingAnswers'

// RF-155: what the phone allows, read without a prompt at start and on each return to the app, and answers that come
// late. The phone is a stand-in that refuses a read of a type that isn't allowed, as Health Connect does.

const now = new Date(2026, 10, 30, 15, 0)

let appStateListeners: ((state: AppStateStatus) => void)[] = []
beforeEach(() => {
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.push(changed)
    return { remove: () => void (appStateListeners = appStateListeners.filter((other) => other !== changed)) }
  })
})
afterEach(() => jest.restoreAllMocks())

const comeBack = () => act(async () => appStateListeners.forEach((listener) => listener('active')))
const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)))
}

type Phone = { allowed: HealthDataType[]; sdk: 'ready' | 'notInstalled' | 'unsupported' | 'throws'; fails: boolean }
type Prompt = { answer: (allowed: HealthDataType[]) => Promise<void>; fail: () => Promise<void> }

const createPhone = (platform: HealthPlatform, initial: Partial<Phone> = {}) => {
  const phone: Phone = { allowed: [], sdk: 'ready', fails: false, ...initial }
  const prompts: Prompt[] = []
  const status = (): HealthPermissionStatus => {
    if (phone.sdk === 'throws') throw new Error('status failed')
    if (phone.sdk !== 'ready') return { state: phone.sdk, canRequest: false, grantedDataTypes: [] }
    if (platform === 'ios') return { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] }
    const isAll = phone.allowed.length === 2
    return { state: isAll ? 'granted' : 'deniedOrUnknown', canRequest: !isAll, grantedDataTypes: phone.allowed }
  }
  const guard = (type: HealthDataType) => {
    if (phone.fails || (platform === 'android' && !phone.allowed.includes(type))) throw new Error(`SecurityException: ${type}`)
  }
  const adapter: HealthAdapter = {
    platform,
    getPermissionStatus: jest.fn(async () => status()),
    requestPermissions: jest.fn(
      () =>
        new Promise<HealthPermissionStatus>((resolve, reject) => {
          prompts.push({
            answer: (allowed) =>
              act(async () => {
                phone.allowed = allowed
                resolve(status())
              }),
            fail: () => act(async () => reject(new Error('prompt failed'))),
          })
        }),
    ),
    readDailySteps: jest.fn(async (range) => {
      guard('steps')
      return range.dateKeys.map((date) => ({ date, steps: 9000 }))
    }),
    readSleepSegments: jest.fn(async (range) => {
      guard('sleep')
      return range.dateKeys.map((date) => {
        const end = new Date(`${date}T07:00:00`)
        return { start: new Date(end.getTime() - 8 * 3_600_000), end, kind: 'asleep' as const, sourceId: 'watch' }
      })
    }),
    readDataSources: jest.fn(async (_range, types: readonly HealthDataType[] = ['steps', 'sleep']) => {
      types.forEach(guard)
      return { steps: [], sleep: [] }
    }),
    openSettings: jest.fn(async () => undefined),
  }
  return { phone, prompts, adapter }
}

let onboarding: OnboardingContextValue
let health: ReturnType<typeof useCheckIn>['health']
let score: ReturnType<typeof useCheckIn>['score']
const Probe = () => {
  onboarding = useOnboarding()
  const checkIn = useCheckIn()
  health = checkIn.health
  score = checkIn.score
  return <Text testID="probe">{checkIn.status}</Text>
}

type Options = { platform?: HealthPlatform; saved?: HealthConnection | null; consent?: boolean; phone?: Partial<Phone> }

const startApp = async ({ platform = 'android', saved = null, consent = true, phone: initial }: Options = {}) => {
  const phone = createPhone(platform, initial)
  const listeners = new Set<() => void>()
  const erase = { count: 0 }
  const app = setUpCheckIn({
    onboarding: { healthConnection: saved },
    consent,
    now,
    services: { healthAdapter: phone.adapter },
    onHealthConsentChanged: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    readHealthEraseCount: async () => erase.count,
  })
  await render(
    <app.Providers>
      <Probe />
    </app.Providers>,
  )
  await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready'))
  await settle()
  const changeOutside = (change: () => void) =>
    act(async () => {
      change()
      listeners.forEach((listener) => listener())
    })
  return {
    ...phone,
    repository: app.repository,
    savedConnection: () => parseAnswers(app.repository.state?.answers).healthConnection,
    storeDecision: (granted: boolean) =>
      changeOutside(() => app.repository.consents.push({ id: `c-${app.repository.consents.length}`, purpose: healthConsentPurpose, version: healthConsentVersionFor('uk'), granted, recordedAt: 't' })),
    changeCountry: () => changeOutside(() => (app.repository.market = 'jp')),
    // The stored "no" that this screen hasn't heard of yet.
    storeSilentNo: () => app.repository.consents.push({ id: 'silent', purpose: healthConsentPurpose, version: healthConsentVersionFor('uk'), granted: false, recordedAt: 't' }),
    eraseHealth: () => changeOutside(() => (erase.count += 1)),
    eraseSilently: () => void (erase.count += 1),
  }
}

// Taps Connect. The answer is null until the phone answers.
const tapConnect = async () => {
  const tap = { answer: null as HealthConnectAnswer | null }
  await act(async () => {
    void onboarding.connectHealth().then((answer) => {
      tap.answer = answer
    })
  })
  await settle()
  return tap
}

const daysWithSteps = () => health?.days.filter((day) => day.steps !== null).length ?? 0
const nightsWithSleep = () => health?.nights.filter((night) => night.sessionCount > 0).length ?? 0

describe('Android: at least one type allowed is connected (RF-155)', () => {
  it.each([
    [['steps'] as HealthDataType[], 30, 0],
    [['sleep'] as HealthDataType[], 0, 30],
  ])('the person allows only %j: it is read without a restart, the other is no data', async (allowed, steps, nights) => {
    const app = await startApp()
    const tap = await tapConnect()
    await app.prompts[0]!.answer(allowed)
    await settle()

    expect(tap.answer).toBe('connected')
    expect(app.savedConnection()).toBe('connected')
    expect(onboarding.healthLink).toBe('connected')
    expect(daysWithSteps()).toBe(steps)
    expect(nightsWithSleep()).toBeGreaterThanOrEqual(nights === 0 ? 0 : 29)
    if (nights === 0) expect(nightsWithSleep()).toBe(0)
    // Never 0: a missing type is no data.
    expect(health?.days.some((day) => day.steps === 0)).toBe(false)
    // One read, not one for the answer and one for the new status.
    expect(app.adapter.readDailySteps).toHaveBeenCalledTimes(steps === 0 ? 0 : 1)
  })

  it('one was already allowed: no prompt, connected at once', async () => {
    const app = await startApp({ phone: { allowed: ['steps'] } })
    const tap = await tapConnect()

    expect(tap.answer).toBe('connected')
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(daysWithSteps()).toBe(30)
  })

  it('nothing allowed: denied', async () => {
    const app = await startApp()
    const tap = await tapConnect()
    await app.prompts[0]!.answer([])
    await settle()

    expect(tap.answer).toBe('denied')
    expect(app.savedConnection()).toBe('denied')
    expect(onboarding.healthLink).toBe('notConnected')
    expect(health).toBeNull()
  })

  it('only steps allowed: sleep has no part in the score, as for someone who never tracked it', async () => {
    await startApp({ saved: 'connected', phone: { allowed: ['steps'] } })
    if (score.status !== 'ready') throw new Error(`score is ${score.status}`)
    const sleep = score.result.pillars.find((pillar) => pillar.id === 'sleep')
    expect(sleep).toMatchObject({ measured: false, fraction: null })
  })
})

describe('permissions changed later in Health Connect', () => {
  it('steps turned off: sleep stays', async () => {
    const app = await startApp({ saved: 'connected', phone: { allowed: ['steps', 'sleep'] } })
    expect(daysWithSteps()).toBe(30)

    app.phone.allowed = ['sleep']
    await comeBack()
    await settle()

    expect(daysWithSteps()).toBe(0)
    expect(nightsWithSleep()).toBeGreaterThan(0)
    expect(onboarding.healthLink).toBe('connected')
  })

  it('both turned off: not connected, but the saved answer stays so past days still wait', async () => {
    const app = await startApp({ saved: 'connected', phone: { allowed: ['steps', 'sleep'] } })

    app.phone.allowed = []
    await comeBack()
    await settle()

    expect(onboarding.healthLink).toBe('notConnected')
    expect(app.savedConnection()).toBe('connected')
    expect(daysWithSteps()).toBe(0)
    expect(nightsWithSleep()).toBe(0)
  })

  it('nothing changed: coming back does not read Health again', async () => {
    const app = await startApp({ saved: 'connected', phone: { allowed: ['steps', 'sleep'] } })
    await comeBack()
    await settle()
    expect(app.adapter.readDailySteps).toHaveBeenCalledTimes(1)
  })

  it('a saved "denied", then allowed in Health Connect: read on return, without a tap or a restart', async () => {
    const app = await startApp({ saved: 'denied' })
    expect(health).toBeNull()

    app.phone.allowed = ['steps']
    await comeBack()
    await settle()

    expect(app.savedConnection()).toBe('connected')
    expect(daysWithSteps()).toBe(30)
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('a saved "denied", allowed while the app was closed: read at start', async () => {
    const app = await startApp({ saved: 'denied', phone: { allowed: ['sleep'] } })
    expect(app.savedConnection()).toBe('connected')
    expect(nightsWithSleep()).toBeGreaterThan(0)
  })

  it.each([null, 'notInstalled'] as const)('saved %s ("Not now", a new phone, not installed): nothing is read until Connect', async (saved) => {
    const app = await startApp({ saved, phone: { allowed: ['steps', 'sleep'] } })
    await comeBack()
    await settle()

    expect(app.savedConnection()).toBe(saved)
    expect(onboarding.healthLink).toBe('notConnected')
    expect(app.adapter.readDailySteps).not.toHaveBeenCalled()

    await tapConnect()
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(daysWithSteps()).toBe(30)
  })

  it('health information off: the phone is not asked and nothing is read', async () => {
    const app = await startApp({ saved: 'denied', consent: false, phone: { allowed: ['steps', 'sleep'] } })
    await comeBack()
    await settle()

    expect(app.adapter.getPermissionStatus).not.toHaveBeenCalled()
    expect(app.savedConnection()).toBe('denied')
    expect(onboarding.healthLink).toBeNull()
  })

  it('an agreement that no longer counts: nothing is read', async () => {
    const app = await startApp({ saved: 'denied' })
    // The country changed: the old "yes" is only paused.
    await app.changeCountry()
    await settle()
    expect(onboarding.pauseReason).toBe('countryChanged')

    app.phone.allowed = ['steps', 'sleep']
    await comeBack()
    await settle()

    expect(app.savedConnection()).toBe('denied')
    expect(app.adapter.readDailySteps).not.toHaveBeenCalled()
  })

  it('a "no" stored a moment ago that the app has not heard of yet: the saved answer does not change', async () => {
    const app = await startApp({ saved: 'denied' })
    app.storeSilentNo()
    app.phone.allowed = ['steps', 'sleep']
    await comeBack()
    await settle()

    expect(app.savedConnection()).toBe('denied')
    expect(app.adapter.readDailySteps).not.toHaveBeenCalled()
  })

  it('a real read error still gives no Health data at all', async () => {
    await startApp({ saved: 'connected', phone: { allowed: ['steps'], fails: true } })
    expect(health).toBeNull()
  })
})

describe('answers that come late', () => {
  it('health information turned off while the phone asks: the "yes" is not saved', async () => {
    const app = await startApp()
    const tap = await tapConnect()
    await act(async () => void (await onboarding.recordHealthConsent(false, 'en')))
    await app.prompts[0]!.answer(['steps', 'sleep'])
    await settle()

    expect(tap.answer).toBe('ignored')
    expect(app.savedConnection()).toBeNull()
    expect(app.adapter.readDailySteps).not.toHaveBeenCalled()
  })

  it('turned off in Me and on again while the phone asks: the old answer is still ignored', async () => {
    const app = await startApp()
    const tap = await tapConnect()
    await app.storeDecision(false)
    await settle()
    await app.storeDecision(true)
    await settle()
    await app.prompts[0]!.answer(['steps', 'sleep'])
    await settle()

    expect(tap.answer).toBe('ignored')
    expect(app.savedConnection()).toBeNull()
  })

  it('the health data deleted while the phone asks: ignored', async () => {
    const app = await startApp()
    const tap = await tapConnect()
    await app.eraseHealth()
    await settle()
    await app.prompts[0]!.answer(['steps', 'sleep'])
    await settle()

    expect(tap.answer).toBe('ignored')
    expect(app.savedConnection()).toBeNull()
  })

  it('deleted a moment ago, and the app has not heard of it yet: ignored too', async () => {
    const app = await startApp()
    const tap = await tapConnect()
    app.eraseSilently()
    await app.prompts[0]!.answer(['steps', 'sleep'])
    await settle()

    expect(tap.answer).toBe('ignored')
    expect(app.savedConnection()).toBeNull()
  })

  it('Connect tapped again while the first prompt waits: the first answer counts for both', async () => {
    const app = await startApp()
    const first = await tapConnect()
    const second = await tapConnect()
    await app.prompts[0]!.answer(['steps'])
    await settle()

    expect([first.answer, second.answer]).toEqual(['connected', 'connected'])
    // What the second prompt says later changes nothing.
    app.phone.allowed = ['steps']
    await app.prompts[1]!.answer(['steps'])
    await settle()
    expect(app.savedConnection()).toBe('connected')
  })

  it('the first prompt never answers: the second one still does', async () => {
    const app = await startApp()
    await tapConnect()
    const second = await tapConnect()
    await app.prompts[1]!.answer(['sleep'])
    await settle()
    expect(second.answer).toBe('connected')
  })

  it('the second prompt fails while the first still waits: the first answer counts', async () => {
    const app = await startApp()
    const first = await tapConnect()
    const second = await tapConnect()
    await app.prompts[1]!.fail()
    expect(second.answer).toBeNull()
    await app.prompts[0]!.answer(['steps'])
    await settle()
    expect([first.answer, second.answer]).toEqual(['connected', 'connected'])
  })
})

describe('an error (Hirao, 23 Dec)', () => {
  it.each([
    ['android', null],
    ['android', 'denied'],
    ['ios', null],
  ] as const)('%s, saved %s: nothing is saved, and the next tap works', async (platform, saved) => {
    const app = await startApp({ platform, saved })
    const tap = await tapConnect()
    await app.prompts[0]!.fail()
    await settle()
    expect(tap.answer).toBe('error')
    expect(app.savedConnection()).toBe(saved)
    expect(onboarding.healthLink).toBe('notConnected')

    const again = await tapConnect()
    await app.prompts[1]!.answer(['steps', 'sleep'])
    await settle()
    expect(again.answer).toBe(platform === 'ios' ? 'requested' : 'connected')
  })

  it.each([
    ['android', 'connected'],
    ['ios', 'requested'],
  ] as const)('%s: the status fails at start and works on return: steps are read without a restart, once', async (platform, saved) => {
    const app = await startApp({ platform, saved, phone: { allowed: ['steps', 'sleep'], sdk: 'throws', fails: true } })
    expect(health).toBeNull()

    Object.assign(app.phone, { sdk: 'ready', fails: false })
    await comeBack()
    await settle()
    expect(daysWithSteps()).toBe(30)

    const reads = jest.mocked(app.adapter.readDailySteps).mock.calls.length
    await comeBack()
    await settle()
    expect(app.adapter.readDailySteps).toHaveBeenCalledTimes(reads)
  })

  it('the status can not be read: the saved answer decides', async () => {
    const app = await startApp({ saved: 'connected', phone: { sdk: 'throws' } })
    expect(onboarding.healthLink).toBe('connected')
    expect(app.savedConnection()).toBe('connected')
  })
})

describe('iPhone is unchanged', () => {
  it('the request itself is the answer, and coming back never changes it', async () => {
    const app = await startApp({ platform: 'ios' })
    await tapConnect()
    await app.prompts[0]!.answer([])
    await settle()
    expect(app.savedConnection()).toBe('requested')
    expect(daysWithSteps()).toBe(30)

    await comeBack()
    await settle()
    expect(onboarding.healthLink).toBe('connected')
    expect(app.adapter.readDailySteps).toHaveBeenCalledTimes(1)
  })
})

describe('healthLinkFor', () => {
  const status = (state: HealthPermissionStatus['state'], grantedDataTypes: HealthDataType[] = []): HealthPermissionStatus => ({ state, canRequest: false, grantedDataTypes })

  it('an unsupported phone never gets the step; a saved "unsupported" counts only while the status is unknown', () => {
    expect(healthLinkFor('android', 'connected', status('unsupported'))).toBe('unsupported')
    expect(healthLinkFor('ios', null, status('unsupported'))).toBe('unsupported')
    expect(healthLinkFor('android', 'unsupported', null)).toBe('unsupported')
    expect(healthLinkFor('android', 'unsupported', status('notInstalled'))).toBe('notConnected')
  })

  it('Health Connect removed after connecting: not connected', () => {
    expect(healthLinkFor('android', 'connected', status('notInstalled'))).toBe('notConnected')
  })
})
