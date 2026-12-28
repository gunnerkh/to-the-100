import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { healthConsentText, type ConsentMarket, type HealthConsentText } from './consts'
import { createHealthConsentChanges } from './healthConsentChanges'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter, createFakeServices, createMemoryRepository, createRouteMap, type MemoryRepository } from './onboardingTestHarness'

// RF-127: the consent screen asks in the saved market, saves it with the answer, and shows a ticked box only for a
// "yes" that still counts.

const textAt = (major: number): HealthConsentText => ({ ...healthConsentText, eu: { major, minor: 0 }, uk: { major, minor: 0 } })

type Setup = { step?: string; version?: string; market?: ConsentMarket | null; granted?: boolean; region?: string; text?: HealthConsentText; floors?: MemoryRepository['floors'] }

const openSetup = async ({ step = 'consent', version, market = null, granted = true, region = 'GB', text, floors = {} }: Setup = {}) => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  repository.market = market
  repository.floors = floors
  if (version) repository.consents.push({ id: 'earlier', purpose: 'healthProcessing', version, granted, recordedAt: 't0' })
  const adapter = createFakeHealthAdapter()
  const changes = createHealthConsentChanges()
  await renderRouter(
    createRouteMap(repository, createFakeServices({ healthAdapter: adapter, region }), 'en', { healthConsentText: text, onHealthConsentChanged: changes.subscribe }),
    { initialUrl: '/onboarding' },
  )
  return { repository, adapter, changes }
}
const openConsent = async (setup: Setup = {}) => {
  const opened = await openSetup(setup)
  await screen.findByTestId('onboarding.consent')
  return opened
}

const box = () => screen.getByTestId('onboarding.consent.healthDataCheckbox')
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id))
}
const agree = async () => {
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
}

describe('the market on the consent screen', () => {
  it('a new install: the region decides, and the market is saved with the answer', async () => {
    const { repository } = await openConsent()
    await agree()
    await screen.findByTestId('onboarding.profile')
    expect(repository.market).toBe('uk')
    expect(repository.consents).toMatchObject([{ version: '0.1-uk', language: 'en', granted: true }])
  })

  it('an old `-default` "yes" with the migrated `ww`: asked as on a new install, the old row unchanged', async () => {
    const { repository } = await openConsent({ version: '2026-11-29-default', market: 'ww' })
    expect(box()).not.toBeChecked()
    await agree()
    await screen.findByTestId('onboarding.profile')
    expect(repository.market).toBe('uk')
    expect(repository.consents).toMatchObject([
      { id: 'earlier', version: '2026-11-29-default', granted: true },
      { version: '0.1-uk', language: 'en', granted: true },
    ])
  })

  it('asks for a sync pass when it opens, so the answer knows the latest one from another phone (RF-226)', async () => {
    const onHealthTextShown = jest.fn()
    const repository = createMemoryRepository({ currentStep: 'consent', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
    await renderRouter(createRouteMap(repository, createFakeServices({ onHealthTextShown })), { initialUrl: '/onboarding' })
    await screen.findByTestId('onboarding.consent')
    expect(onHealthTextShown).toHaveBeenCalledTimes(1)
  })

  it('a "no" saves the market too', async () => {
    const { repository } = await openConsent({ region: 'JP' })
    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.consent.state.noConsent')
    expect(repository.market).toBe('jp')
    expect(repository.consents).toMatchObject([{ version: '0.1-jp', language: 'en', granted: false }])
  })

  it('the saved market wins over the region of the phone', async () => {
    const { repository } = await openConsent({ version: '0.1-eu', market: 'eu', granted: false, region: 'JP' })
    await agree()
    await screen.findByTestId('onboarding.profile')
    expect(repository.market).toBe('eu')
    expect(repository.consents.at(-1)).toMatchObject({ version: '0.1-eu', granted: true })
  })

  it('follows a market saved elsewhere while the screen is open, and saves that one', async () => {
    const { repository, changes } = await openConsent()
    await press('onboarding.consent.healthDataCheckbox')
    repository.market = 'eu'
    await act(async () => changes.notify())
    // The box was ticked for the other market's text.
    await waitFor(() => expect(box()).not.toBeChecked())
    await agree()
    await screen.findByTestId('onboarding.profile')
    expect(repository.market).toBe('eu')
    expect(repository.consents).toMatchObject([{ version: '0.1-eu', granted: true }])
  })
})

it.each([
  ['an old `-default` one', { version: '2026-11-29-default', market: 'ww' }, 'onboarding.consent.healthDataCheckbox'],
  ['one for another country', { version: '0.1-eu', market: 'uk' }, 'onboarding.consent.healthDataCheckbox'],
  // Asking would not help until the app is updated.
  ['one below the floor', { version: '0.1-uk', market: 'uk', floors: { uk: 1 } }, 'onboarding.firstScore.state.noConsent'],
] as const)('setup half done with a "yes" that no longer counts (%s): no health question before a new answer', async (_name, setup, shown) => {
  const { repository } = await openSetup({ step: 'alcohol', ...setup })
  expect(await screen.findByTestId(shown)).toBeOnTheScreen()
  expect(screen.queryByTestId('onboarding.alcohol')).toBeNull()
  expect(repository.consents).toHaveLength(1)
})

describe('the box', () => {
  it('a "yes" below the floor: empty; "Connect" shows the tick line and stores nothing', async () => {
    const { repository, adapter } = await openConsent({ version: '0.1-eu', market: 'eu', text: textAt(1) })
    expect(box()).not.toBeChecked()
    await press('onboarding.consent.connectHealth')
    expect(await screen.findByTestId('onboarding.consent.tickBoxError')).toBeOnTheScreen()
    expect(repository.consents).toHaveLength(1)
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('a "yes" that still counts: ticked, and "Connect" stores no second row', async () => {
    const { repository } = await openConsent({ version: '0.1-uk', market: 'uk' })
    expect(box()).toBeChecked()
    await press('onboarding.consent.connectHealth')
    await screen.findByTestId('onboarding.profile')
    expect(repository.consents).toHaveLength(1)
  })

  it('empties when the "yes" stops counting while the screen is open', async () => {
    const { repository, changes } = await openConsent({ version: '0.1-uk', market: 'uk' })
    expect(box()).toBeChecked()
    repository.market = 'eu'
    await act(async () => changes.notify())
    await waitFor(() => expect(box()).not.toBeChecked())
  })

  it('agreeing to the new text adds a row with its language; the old "yes" stays as it was', async () => {
    const { repository } = await openConsent({ version: '0.1-eu', market: 'eu', text: textAt(1) })
    await agree()
    await screen.findByTestId('onboarding.profile')
    expect(repository.consents).toMatchObject([
      { id: 'earlier', version: '0.1-eu' },
      { version: '1.0-eu', language: 'en', granted: true },
    ])
  })
})
