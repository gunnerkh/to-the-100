import { Stack } from 'expo-router'
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { createFakeAppLock, type FakeAppLock } from './appLockTestHarness'
import { AppLockProvider, type NeedHelpServices } from './components'
import { emptyAnswers, parseAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, createRouteMap, OnboardingTestProviders } from './onboardingTestHarness'
import { appLockSettingKey } from './sync'

// Onboarding 9a's app lock toggle asks for the phone's authentication like the one in Me (PD5; Malik's L4).

const needHelpServices: NeedHelpServices = {
  region: 'GB',
  platform: 'ios',
  now: () => new Date(2026, 11, 2, 12, 0),
  openUrl: async () => undefined,
  canMakeCalls: async () => true,
  savedCountryNow: () => null,
  readSavedCountry: async () => null,
  saveCountry: async () => undefined,
  share: async () => undefined,
  copyText: async () => undefined,
}

const startAtRhythm = async (fake: FakeAppLock) => {
  const repository = createMemoryRepository({
    currentStep: 'rhythm',
    answers: serializeAnswers(emptyAnswers),
    completedAt: null,
    updatedAt: 't0',
  })
  const services = createFakeServices()
  const RootLayout = () => (
    <OnboardingTestProviders repository={repository} services={services}>
      <AppLockProvider services={fake.services} needHelpServices={needHelpServices} generation={0}>
        <Stack screenOptions={{ headerShown: false }} />
      </AppLockProvider>
    </OnboardingTestProviders>
  )
  await renderRouter({ ...createRouteMap(repository, services), _layout: RootLayout }, { initialUrl: '/onboarding/rhythm' })
  await screen.findByTestId('onboarding.rhythm')
  await waitFor(() => expect(screen.queryByTestId('lock.loading')).toBeNull())
  return { repository }
}

const storedAppLockAnswer = (repository: ReturnType<typeof createMemoryRepository>) =>
  parseAnswers(repository.state?.answers ?? serializeAnswers(emptyAnswers)).rhythm.appLock

describe('onboarding 9a: the app lock toggle', () => {
  it('turns app lock on only after the phone authentication', async () => {
    const fake = createFakeAppLock()
    const { repository } = await startAtRhythm(fake)
    await fireEvent(screen.getByTestId('onboarding.rhythm.appLock'), 'valueChange', true)
    await waitFor(() => expect(fake.secure.get(appLockSettingKey)).toBe('on'))
    expect(fake.prompts).toEqual(['App lock'])
    await waitFor(() => expect(storedAppLockAnswer(repository)).toBe(true))
  })

  it('a cancelled prompt leaves it off', async () => {
    const fake = createFakeAppLock()
    fake.outcomes.push('cancelled')
    const { repository } = await startAtRhythm(fake)
    await fireEvent(screen.getByTestId('onboarding.rhythm.appLock'), 'valueChange', true)
    await waitFor(() => expect(fake.prompts).toHaveLength(1))
    expect(fake.secure.has(appLockSettingKey)).toBe(false)
    expect(storedAppLockAnswer(repository)).toBe(false)
  })

  it('no screen lock: stays off and says to set one up, with no prompt', async () => {
    const fake = createFakeAppLock({ hasScreenLock: false })
    await startAtRhythm(fake)
    await fireEvent(screen.getByTestId('onboarding.rhythm.appLock'), 'valueChange', true)
    await screen.findByTestId('onboarding.rhythm.appLock.needsScreenLock')
    expect(fake.prompts).toEqual([])
    expect(fake.secure.has(appLockSettingKey)).toBe(false)
  })
})
