import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { emptyAnswers, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStep } from './onboardingFlow'
import {
  createFakeHealthAdapter,
  createFakeServices,
  createMemoryRepository,
  createRouteMap,
  type MemoryRepository,
} from './onboardingTestHarness'
import type { OnboardingServices } from './hooks'

type StartOptions = {
  step?: OnboardingStep
  answers?: Partial<OnboardingAnswers>
  services?: Partial<OnboardingServices>
  language?: string
}

const paths: Record<OnboardingStep, string> = {
  welcome: '/onboarding/welcome',
  mainFocus: '/onboarding/focus',
  consent: '/onboarding/consent',
  profile: '/onboarding/profile',
  tobacco: '/onboarding/tobacco',
  alcohol: '/onboarding/alcohol',
  baseline: '/onboarding/baseline',
  checkIn: '/onboarding/check-in',
  firstScore: '/onboarding/score',
  rhythm: '/onboarding/rhythm',
  save: '/onboarding/save',
}

const start = async ({ step = 'welcome', answers = {}, services = {}, language = 'en' }: StartOptions = {}) => {
  const repository: MemoryRepository = createMemoryRepository({
    currentStep: step,
    answers: serializeAnswers({ ...emptyAnswers, ...answers }),
    completedAt: null,
    updatedAt: 't0',
  })
  const fakeServices = createFakeServices(services)
  const view = await renderRouter(createRouteMap(repository, fakeServices, language), { initialUrl: paths[step] })
  await screen.findByTestId(rootIds[step])
  return { repository, services: fakeServices, view }
}

const rootIds: Record<OnboardingStep, string> = {
  welcome: 'onboarding.welcome',
  mainFocus: 'onboarding.focus',
  consent: 'onboarding.consent',
  profile: 'onboarding.profile',
  tobacco: 'onboarding.tobacco',
  alcohol: 'onboarding.alcohol',
  baseline: 'onboarding.baseline',
  checkIn: 'onboarding.checkIn',
  firstScore: 'onboarding.firstScore',
  rhythm: 'onboarding.rhythm',
  save: 'onboarding.save',
}

const press = async (testId: string) => {
  await fireEvent.press(screen.getByTestId(testId))
}

const storedAnswers = (repository: MemoryRepository) => parseAnswers(repository.state?.answers)

describe('onboarding flow', () => {
  it('walks all screens in order and finishes on Home with the profile saved', async () => {
    const { repository, view } = await start()

    await press('onboarding.welcome.why.travel')
    await press('onboarding.welcome.continue')
    await screen.findByTestId('onboarding.focus')
    await press('onboarding.focus.option.sleep')
    await press('onboarding.focus.continue')
    await screen.findByTestId('onboarding.consent')
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.profile')
    await press('onboarding.profile.birthYear.increase')
    await press('onboarding.profile.sex.female')
    await press('onboarding.profile.continue')
    await screen.findByTestId('onboarding.tobacco')
    await press('onboarding.tobacco.answer.never')
    await press('onboarding.tobacco.smokeAtHome.no')
    await press('onboarding.tobacco.continue')
    await screen.findByTestId('onboarding.alcohol')
    await press('onboarding.alcohol.answer.noOrRarely')
    await press('onboarding.alcohol.continue')
    await screen.findByTestId('onboarding.baseline')
    await press('onboarding.baseline.crisisContacts.3to5')
    await press('onboarding.baseline.continue')
    await screen.findByTestId('onboarding.checkIn')
    await press('onboarding.firstScore.mood.4')
    await press('onboarding.checkIn.continue')
    await screen.findByTestId('onboarding.firstScore.building')
    await press('onboarding.firstScore.makeFocus')
    await screen.findByTestId('onboarding.rhythm')
    await press('onboarding.rhythm.checkInTime.morning')
    await press('onboarding.rhythm.continue')
    await screen.findByTestId('onboarding.save')
    await press('onboarding.rhythm.signIn.email')

    await screen.findByTestId('tabs.home')
    expect(view.getPathname()).toBe('/')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
    expect(repository.profile).toMatchObject({ birthYear: 1965, sex: 'female', region: 'GB' })
    expect(storedAnswers(repository)).toMatchObject({
      reasons: ['travel'],
      mainFocus: 'sleep',
      healthConsent: 'granted',
      healthConnection: null,
      tobacco: { status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      baseline: { closePeople: '3-5' },
      checkIn: { mood: 4, drinksToday: null },
      focusPillar: expect.any(String),
      rhythm: { checkInTime: '08:00', reviewDay: 'sun' },
    })
    // Renders and navigates all 11 screens, so it needs more than the 5-second default.
  }, 30_000)

  it('saves every answer as it is given and remembers the current screen', async () => {
    const { repository } = await start({ step: 'mainFocus' })

    await press('onboarding.focus.option.stress')
    await waitFor(() => expect(storedAnswers(repository).mainFocus).toBe('stress'))
    await press('onboarding.focus.continue')

    await screen.findByTestId('onboarding.consent')
    await waitFor(() => expect(repository.state?.currentStep).toBe('consent'))
  })

  it('keeps answers when going back', async () => {
    await start({ step: 'mainFocus' })
    await press('onboarding.focus.option.fitness')
    await press('onboarding.focus.continue')
    await screen.findByTestId('onboarding.consent')

    await press('onboarding.back')

    await screen.findByTestId('onboarding.focus')
    expect(screen.getByTestId('onboarding.focus.option.fitness')).toBeSelected()
  })

  it('resumes on the saved screen after a restart', async () => {
    await start({ step: 'tobacco' })

    expect(screen.getByTestId('onboarding.progress')).toHaveAccessibilityValue({ now: 5, max: 9 })
    // Only screens 1 and 2 write the step out.
    expect(screen.queryByText('Step 5 of 9')).toBeNull()
  })

  it('clears a skipped screen and moves on', async () => {
    const { repository } = await start({ step: 'baseline', answers: { baseline: { vegDays: '6-7', closePeople: null, strengthDays: null, bloodPressure: null } } })

    await press('onboarding.baseline.skip')

    await screen.findByTestId('onboarding.checkIn')
    await waitFor(() => expect(storedAnswers(repository).baseline.vegDays).toBeNull())
  })

  it('has no Skip on welcome or consent', async () => {
    await start({ step: 'consent' })

    expect(screen.queryByTestId('onboarding.consent.skip')).toBeNull()
    expect(screen.getByTestId('onboarding.back')).toBeOnTheScreen()
  })
})

describe('tobacco: smoker and non-smoker', () => {
  it('asks a non-smoker only the home question', async () => {
    await start({ step: 'tobacco' })

    await press('onboarding.tobacco.answer.never')

    expect(screen.queryByTestId('onboarding.tobacco.stopped.under1y')).toBeNull()
    expect(screen.queryByTestId('onboarding.tobacco.type.cigarettes')).toBeNull()
    expect(screen.queryByTestId('onboarding.tobacco.perDay')).toBeNull()
    expect(screen.getByTestId('onboarding.tobacco.smokeAtHome.yes')).toBeOnTheScreen()
  })

  it('asks a former smoker when they stopped', async () => {
    await start({ step: 'tobacco' })

    await press('onboarding.tobacco.answer.usedTo')

    expect(screen.getByTestId('onboarding.tobacco.stopped.1to5y')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.tobacco.type.vape')).toBeNull()
  })

  it('asks a smoker which products and how many, offers a quit plan, and saves it all', async () => {
    const { repository } = await start({ step: 'tobacco' })

    await press('onboarding.tobacco.answer.yes')
    await press('onboarding.tobacco.type.cigarettes')
    await press('onboarding.tobacco.type.hookah')
    await press('onboarding.tobacco.perDay.increase')
    await press('onboarding.tobacco.perDay.increase')
    await press('onboarding.tobacco.quitPlan.yesLater')

    expect(screen.getByTestId('onboarding.tobacco.type.hookah')).toBeChecked()
    await waitFor(() =>
      expect(storedAnswers(repository).tobacco).toMatchObject({
        status: 'yes',
        products: ['cigarettes', 'hookah'],
        perDay: 11,
        wantsQuitPlan: true,
      }),
    )
  })

  it('drops the smoker answers when the user changes to never', async () => {
    const { repository } = await start({ step: 'tobacco' })
    await press('onboarding.tobacco.answer.yes')
    await press('onboarding.tobacco.type.vape')

    await press('onboarding.tobacco.answer.never')

    await waitFor(() => expect(storedAnswers(repository).tobacco).toMatchObject({ status: 'never', products: [] }))
  })
})

describe('alcohol and the first check-in', () => {
  it('asks drinkers about drinks today', async () => {
    const { repository } = await start({ step: 'checkIn', answers: { alcohol: 'yes' } })

    await press('onboarding.firstScore.drinks.3plus')
    await press('onboarding.firstScore.drinks.count.increase')

    await waitFor(() => expect(storedAnswers(repository).checkIn.drinksToday).toBe(4))
  })

  it('never asks non-drinkers about drinks', async () => {
    await start({ step: 'checkIn', answers: { alcohol: 'noOrRarely' } })

    expect(screen.queryByTestId('onboarding.firstScore.drinks')).toBeNull()
  })

  it('reads each mood face with its position', async () => {
    await start({ step: 'checkIn' })

    expect(screen.getByLabelText('Very low, 1 of 5')).toBeOnTheScreen()
    expect(screen.getByLabelText('Very happy, 5 of 5')).toBeOnTheScreen()
  })
})

describe('consent and Health (compliance 3.3)', () => {
  it('does not touch Health until the box is ticked', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.consent.tickBoxError')).toBeOnTheScreen()
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled()
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
    expect(repository.consents).toEqual([])
  })

  it('records the consent first, then asks for Health access', async () => {
    const adapter = createFakeHealthAdapter('android')
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter, region: 'DE' } })

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    await screen.findByTestId('onboarding.profile')
    expect(repository.consents).toEqual([
      { id: expect.any(String), purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt: expect.any(String) },
    ])
    expect(adapter.requestPermissions).toHaveBeenCalledTimes(1)
    expect(storedAnswers(repository)).toMatchObject({ healthConsent: 'granted', healthConnection: 'connected' })
  })

  it('starts with the box unticked', async () => {
    await start({ step: 'consent' })

    expect(screen.getByTestId('onboarding.consent.healthDataCheckbox')).not.toBeChecked()
  })

  it('records a decline and explains what still works', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    await press('onboarding.consent.notNow')

    expect(await screen.findByTestId('onboarding.consent.state.noConsent')).toBeOnTheScreen()
    expect(repository.consents).toMatchObject([{ granted: false }])
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled()
    await press('onboarding.consent.continue')
    await screen.findByTestId('onboarding.profile')
  })

  it('offers the Play Store when Health Connect is not installed', async () => {
    const adapter = createFakeHealthAdapter('android', { state: 'notInstalled', canRequest: false, grantedDataTypes: [] })
    const { services } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')
    await screen.findByTestId('onboarding.consent.state.notInstalled')
    await press('onboarding.consent.openPlayStore')

    expect(services.openUrl).toHaveBeenCalledWith(expect.stringContaining('com.google.android.apps.healthdata'))
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('shows the manual alternative when Android access is denied', async () => {
    const denied = { state: 'deniedOrUnknown' as const, canRequest: true, grantedDataTypes: [] }
    const adapter = createFakeHealthAdapter('android', denied, denied)
    await start({ step: 'consent', services: { healthAdapter: adapter } })

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByText('No problem. You can add things yourself and connect later in Me.')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.consent.state.denied')).toBeOnTheScreen()
  })

  it('goes on after the iOS sheet, because iOS never says whether access was allowed', async () => {
    const unknown = { state: 'deniedOrUnknown' as const, canRequest: true, grantedDataTypes: [] }
    const adapter = createFakeHealthAdapter('ios', unknown, unknown)
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    expect(screen.getByText('Connect Apple Health')).toBeOnTheScreen()
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    await screen.findByTestId('onboarding.profile')
    expect(storedAnswers(repository).healthConnection).toBe('requested')
  })
})

describe('first score', () => {
  it('shows no score without the health-data consent', async () => {
    await start({ step: 'firstScore', answers: { healthConsent: 'declined' } })

    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.firstScore.score')).toBeNull()
  })

  it('shows a number when Health adds enough areas, and reads it out', async () => {
    const adapter = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
    jest.mocked(adapter.readSleepSegments).mockImplementation(async (range) =>
      range.dateKeys.map((date) => ({
        start: new Date(`${date}T00:00:00`),
        end: new Date(`${date}T07:30:00`),
        kind: 'asleep' as const,
        sourceId: 'watch',
      })),
    )
    await start({
      step: 'firstScore',
      services: { healthAdapter: adapter },
      answers: {
        healthConsent: 'granted',
        healthConnection: 'connected',
        alcohol: 'noOrRarely',
        tobacco: { status: 'never', stoppedAgo: null, products: [], perDay: null, wantsQuitPlan: null, smokeAtHome: false },
        profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
        baseline: { vegDays: null, closePeople: '3-5', strengthDays: null, bloodPressure: null },
      },
    })

    const score = await screen.findByTestId('onboarding.firstScore.score')
    expect(score.props.accessibilityLabel).toMatch(/^Your starting score, \d+ out of 100\. 6 of 11 areas measured\.$/)
    expect(screen.getByText('Activity: based on your steps')).toBeOnTheScreen()
  })

  it('lets the user choose a focus later', async () => {
    const { repository } = await start({ step: 'firstScore', answers: { healthConsent: 'granted', alcohol: 'noOrRarely' } })

    await press('onboarding.firstScore.chooseLater')

    await screen.findByTestId('onboarding.rhythm')
    expect(storedAnswers(repository).focusPillar).toBeNull()
  })
})

describe('rhythm and save', () => {
  it('shows the notification primer and asks for permission on Continue', async () => {
    const { services } = await start({ step: 'rhythm' })

    expect(screen.getByText(/At most 1 gentle reminder a day/)).toBeOnTheScreen()
    await press('onboarding.rhythm.continue')

    await screen.findByTestId('onboarding.save')
    expect(services.requestNotificationPermission).toHaveBeenCalledTimes(1)
  })

  it('reads full weekday names to screen readers', async () => {
    await start({ step: 'rhythm' })

    expect(screen.getByTestId('onboarding.rhythm.reviewDay.sun')).toBeSelected()
    expect(screen.getByLabelText('Sunday')).toBeOnTheScreen()
  })

  it('stays on the screen when sign-in is cancelled', async () => {
    const { repository } = await start({ step: 'save', services: { signIn: jest.fn(async () => 'cancelled' as const) } })

    await press('onboarding.rhythm.signIn.google')

    await waitFor(() => expect(screen.getByTestId('onboarding.save')).toBeOnTheScreen())
    expect(repository.state?.completedAt).toBeNull()
  })
})

describe('translations', () => {
  it.each([
    ['az', 'Davam edin'],
    ['ja', '次へ'],
  ])('shows %s text', async (language, continueLabel) => {
    await start({ language })

    expect(screen.getByText(continueLabel)).toBeOnTheScreen()
  })
})
