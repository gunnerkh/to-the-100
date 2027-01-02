import { createI18n, en as englishTexts } from '@tothe100/core-i18n'
import type { HealthPermissionStatus } from '@tothe100/platform-health'
import { router } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { consentMarketFor, focusIdeaById } from './consts'
import { emptyAnswers, parseAnswers, serializeAnswers, type ConsentDecision, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStep } from './onboardingFlow'
import {
  createFakeHealthAdapter,
  createFakeServices,
  createMemoryRepository,
  createRouteMap,
  storeMemoryHealthDecision,
  type MemoryRepository,
} from './onboardingTestHarness'
import type { OnboardingServices } from './hooks'
import { fakeNeedHelpServices } from './needHelpTestHarness'

type StartOptions = {
  step?: OnboardingStep
  answers?: Partial<OnboardingAnswers>
  services?: Partial<OnboardingServices>
  language?: string
  // An earlier health-data decision already in the consents table.
  consent?: ConsentDecision
}

const paths: Record<OnboardingStep, string> = {
  welcome: '/onboarding/welcome',
  mainFocus: '/onboarding/focus',
  consent: '/onboarding/consent',
  profile: '/onboarding/profile',
  tobacco: '/onboarding/tobacco',
  alcohol: '/onboarding/alcohol',
  alcoholDays: '/onboarding/alcohol-days',
  alcoholUsual: '/onboarding/alcohol-usual',
  alcoholMost: '/onboarding/alcohol-most',
  baseline: '/onboarding/baseline',
  checkIn: '/onboarding/check-in',
  firstScore: '/onboarding/score',
  rhythm: '/onboarding/rhythm',
  save: '/onboarding/save',
}

const start = async ({ step = 'welcome', answers = {}, services = {}, language = 'en', consent }: StartOptions = {}) => {
  const repository: MemoryRepository = createMemoryRepository({
    currentStep: step,
    answers: serializeAnswers({ ...emptyAnswers, ...answers }),
    completedAt: null,
    updatedAt: 't0',
  })
  if (consent) {
    storeMemoryHealthDecision(repository, consent === 'granted', services.region === undefined ? 'uk' : consentMarketFor(services.region))
  }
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
  alcoholDays: 'onboarding.alcohol.days',
  alcoholUsual: 'onboarding.alcohol.usual',
  alcoholMost: 'onboarding.alcohol.most',
  baseline: 'onboarding.baseline',
  checkIn: 'onboarding.checkIn',
  firstScore: 'onboarding.firstScore',
  rhythm: 'onboarding.rhythm',
  save: 'onboarding.save',
}

const press = async (testId: string) => {
  await fireEvent.press(screen.getByTestId(testId))
}

/** Every text under a view, without icon glyphs. */
const textsOn = (testID: string): string[] => {
  type Node = ReturnType<typeof screen.getByTestId>
  const read = (node: Node | string): string[] => (typeof node === 'string' ? [node] : (node.children as (Node | string)[]).flatMap(read))
  return read(screen.getByTestId(testID)).filter((text) => !/^[\uE000-\uF8FF]|^\p{Co}/u.test(text))
}

const storedAnswers = (repository: MemoryRepository) => parseAnswers(repository.state?.answers)

const en = createI18n({ language: 'en' })

describe('onboarding flow', () => {
  it('walks all screens in order and finishes on Home with the profile saved', async () => {
    const denied = { state: 'deniedOrUnknown' as const, canRequest: true, grantedDataTypes: [] }
    const { repository, view } = await start({ services: { healthAdapter: createFakeHealthAdapter('android', denied, denied) } })

    await press('onboarding.welcome.why.travel')
    await press('onboarding.welcome.continue')
    await screen.findByTestId('onboarding.focus')
    await press('onboarding.focus.option.sleep')
    await press('onboarding.focus.continue')
    await screen.findByTestId('onboarding.consent')
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')
    await screen.findByTestId('onboarding.consent.state.denied')
    await press('onboarding.consent.continue')
    await screen.findByTestId('onboarding.profile')
    await fireEvent.changeText(screen.getByTestId('onboarding.profile.birthYear.field'), '1965')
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
    await press('onboarding.checkIn.mood.4')
    await press('onboarding.checkIn.continue')
    await screen.findByTestId('onboarding.firstScore.building')
    await press('onboarding.firstScore.makeFocus')
    await screen.findByTestId('onboarding.rhythm')
    await press('onboarding.rhythm.checkInTime.morning')
    await press('onboarding.rhythm.continue')
    await screen.findByTestId('onboarding.save')
    await press('onboarding.save.notNow')

    await screen.findByTestId('tabs.home')
    expect(view.getPathname()).toBe('/')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
    expect(repository.profile).toMatchObject({ birthYear: 1965, sex: 'female', region: 'GB' })
    expect(repository.consents).toMatchObject([{ granted: true }])
    expect(storedAnswers(repository)).toMatchObject({
      reasons: ['travel'],
      mainFocus: 'sleep',
      healthConnection: 'denied',
      tobacco: { status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      baseline: { closePeople: '3-5' },
      checkIn: { mood: 4, drinksToday: null },
      focusAction: expect.any(String),
      rhythm: { checkInTime: '08:00', reviewDay: 'sun' },
    })
  })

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
    await start({ step: 'tobacco', consent: 'granted' })

    expect(screen.getByTestId('onboarding.progress').props.accessibilityValue).toEqual({ min: 0, max: 9, now: 5 })
    // Only screens 1 and 2 write the step out.
    expect(screen.queryByText('Step 5 of 9')).toBeNull()
  })

  it('clears a skipped screen and moves on', async () => {
    const { repository } = await start({ step: 'baseline', consent: 'granted', answers: { baseline: { closePeople: null, strengthDays: '2+' } } })

    await press('onboarding.baseline.skip')

    await screen.findByTestId('onboarding.checkIn')
    await waitFor(() => expect(storedAnswers(repository).baseline.strengthDays).toBeNull())
  })

  it('asks 2 quick questions, and nothing the app has no use for (RF-307)', async () => {
    await start({ step: 'baseline', consent: 'granted' })

    expect(screen.getByText('2 quick questions')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.baseline.crisisContacts.notSure')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.baseline.strength.notSure')).toBeOnTheScreen()
    expect(screen.queryByText(/vegetables|blood pressure/)).toBeNull()
  })

  it('has no Skip on welcome or consent', async () => {
    await start({ step: 'consent' })

    expect(screen.queryByTestId('onboarding.consent.skip')).toBeNull()
    expect(screen.getByTestId('onboarding.back')).toBeOnTheScreen()
  })
})

describe('tobacco: smoker and non-smoker', () => {
  it('asks a non-smoker only the home question', async () => {
    await start({ step: 'tobacco', consent: 'granted' })

    await press('onboarding.tobacco.answer.never')

    expect(screen.queryByTestId('onboarding.tobacco.stopped.under1y')).toBeNull()
    expect(screen.queryByTestId('onboarding.tobacco.type.cigarettes')).toBeNull()
    expect(screen.queryByTestId('onboarding.tobacco.perDay')).toBeNull()
    expect(screen.getByTestId('onboarding.tobacco.smokeAtHome.yes')).toBeOnTheScreen()
  })

  it('asks a former smoker when they stopped', async () => {
    await start({ step: 'tobacco', consent: 'granted' })

    await press('onboarding.tobacco.answer.usedTo')

    expect(screen.getByTestId('onboarding.tobacco.stopped.1to5y')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.tobacco.type.vape')).toBeNull()
  })

  it('asks a smoker which products and how many, offers a quit plan, and saves it all', async () => {
    const { repository } = await start({ step: 'tobacco', consent: 'granted' })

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
    const { repository } = await start({ step: 'tobacco', consent: 'granted' })
    await press('onboarding.tobacco.answer.yes')
    await press('onboarding.tobacco.type.vape')

    await press('onboarding.tobacco.answer.never')

    await waitFor(() => expect(storedAnswers(repository).tobacco).toMatchObject({ status: 'never', products: [] }))
  })
})

describe('alcohol and the first check-in', () => {
  it('asks drinkers about drinks today', async () => {
    const { repository } = await start({ step: 'checkIn', consent: 'granted', answers: { alcohol: 'yes' } })

    await press('onboarding.checkIn.drinks.3plus')
    await press('onboarding.checkIn.drinks.count.increase')

    await waitFor(() => expect(storedAnswers(repository).checkIn.drinksToday).toBe(4))
  })

  it('never asks non-drinkers about drinks', async () => {
    await start({ step: 'checkIn', consent: 'granted', answers: { alcohol: 'noOrRarely' } })

    expect(screen.queryByTestId('onboarding.checkIn.drinks')).toBeNull()
  })

  it('reads each mood face with its position', async () => {
    await start({ step: 'checkIn', consent: 'granted' })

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
      { id: expect.any(String), purpose: 'healthProcessing', version: '0.1-eu', granted: true, recordedAt: expect.any(String), language: 'en' },
    ])
    expect(repository.market).toBe('eu')
    expect(adapter.requestPermissions).toHaveBeenCalledTimes(1)
    expect(storedAnswers(repository)).toMatchObject({ healthConnection: 'connected' })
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

  describe('an answer from the phone that comes late (RF-155)', () => {
    const openPrompt = async (step: OnboardingStep = 'consent') => {
      const adapter = createFakeHealthAdapter()
      let answer: (status: HealthPermissionStatus) => void = () => undefined
      jest.mocked(adapter.requestPermissions).mockReturnValue(new Promise((resolve) => (answer = resolve)))
      const opened = await start({ step, services: { healthAdapter: adapter } })
      if (step === 'mainFocus') {
        await press('onboarding.focus.continue')
        await screen.findByTestId('onboarding.consent')
      }
      await press('onboarding.consent.healthDataCheckbox')
      await press('onboarding.consent.connectHealth')
      await waitFor(() => expect(adapter.requestPermissions).toHaveBeenCalledTimes(1))
      const sayYes = () => act(async () => answer({ state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }))
      return { ...opened, sayYes }
    }

    it('after "Continue without agreeing": no screen opens and nothing is saved', async () => {
      const { repository, view, sayYes } = await openPrompt()
      await press('onboarding.consent.notNow')
      await screen.findByTestId('onboarding.consent.state.noConsent')

      await sayYes()

      expect(view.getPathname()).toBe('/onboarding/consent')
      expect(screen.getByTestId('onboarding.consent.state.noConsent')).toBeOnTheScreen()
      expect(storedAnswers(repository).healthConnection).toBeNull()
    })

    it('"Continue without agreeing" while the "yes" is still being stored: the phone is never asked', async () => {
      const adapter = createFakeHealthAdapter()
      const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })
      const store = repository.recordHealthDecision
      let letStore: () => void = () => undefined
      const held = new Promise<void>((resolve) => (letStore = resolve))
      repository.recordHealthDecision = async (input) => {
        if (input.granted) await held
        return store(input)
      }
      await press('onboarding.consent.healthDataCheckbox')
      await press('onboarding.consent.connectHealth')
      await press('onboarding.consent.notNow')
      await act(async () => letStore())

      await screen.findByTestId('onboarding.consent.state.noConsent')
      expect(adapter.requestPermissions).not.toHaveBeenCalled()
      expect(repository.consents.at(-1)).toMatchObject({ granted: false })
    })

    it('after Back: saved, and no screen opens', async () => {
      const { repository, view, sayYes } = await openPrompt('mainFocus')
      await act(async () => router.back())
      await screen.findByTestId('onboarding.focus')

      await sayYes()

      await waitFor(() => expect(storedAnswers(repository).healthConnection).toBe('connected'))
      expect(view.getPathname()).toBe('/onboarding/focus')
    })
  })

  it('an error shows the denied text and saves nothing (RF-155)', async () => {
    const adapter = createFakeHealthAdapter()
    jest.mocked(adapter.requestPermissions).mockRejectedValue(new Error('prompt failed'))
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.consent.state.denied')).toBeOnTheScreen()
    expect(storedAnswers(repository).healthConnection).toBeNull()
  })

  it.each(['steps', 'sleep'] as const)('Android, only %s allowed: goes on, connected (RF-155)', async (allowed) => {
    const adapter = createFakeHealthAdapter('android', undefined, { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [allowed] })
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    await screen.findByTestId('onboarding.profile')
    expect(storedAnswers(repository).healthConnection).toBe('connected')
  })
})

describe('first score', () => {
  // RF-34 (team decision T8, onboarding.md screen 8): no ring, no number, no first step; "Turn on health information" and "Not now".
  it('without the health-data consent: the T8 title and body, "Turn on health information" and "Not now", and no score', async () => {
    await start({ step: 'firstScore', consent: 'declined' })

    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toHaveTextContent(
      'Your score needs your OK to use your health information. You can give it now, or later in Me.',
    )
    expect(screen.getByText('Turn on health information to see your score')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.firstScore.turnOnHealth')).toHaveTextContent('Turn on health information')
    expect(screen.getByTestId('onboarding.firstScore.notNow')).toHaveTextContent('Not now')
    expect(screen.queryByTestId('onboarding.firstScore.score')).toBeNull()
    expect(screen.queryByTestId('onboarding.firstScore.building')).toBeNull()
    expect(screen.queryByTestId('onboarding.firstScore.firstStep')).toBeNull()
    expect(screen.queryByTestId('onboarding.firstScore.continue')).toBeNull()
  })

  it('without consent, "Not now" goes on to screen 9', async () => {
    await start({ step: 'firstScore', consent: 'declined' })
    await press('onboarding.firstScore.notNow')
    expect(await screen.findByTestId('onboarding.rhythm')).toBeOnTheScreen()
  })

  it('without consent, "Turn on health information" opens screen 3; agreeing goes on to Profile, then screens 5-7', async () => {
    const unknown = { state: 'deniedOrUnknown' as const, canRequest: true, grantedDataTypes: [] }
    const { repository } = await start({
      step: 'firstScore',
      consent: 'declined',
      services: { healthAdapter: createFakeHealthAdapter('ios', unknown, unknown) },
    })
    await press('onboarding.firstScore.turnOnHealth')
    await screen.findByTestId('onboarding.consent')
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.profile')).toBeOnTheScreen()
    expect(repository.consents.at(-1)).toMatchObject({ purpose: 'healthProcessing', granted: true })
    await press('onboarding.profile.continue')
    expect(await screen.findByTestId('onboarding.tobacco')).toBeOnTheScreen()
  })

  it('without consent, "Turn on health information" then "Not now" on screen 3 comes back to screen 8 with nothing turned on', async () => {
    const { repository } = await start({ step: 'firstScore', consent: 'declined' })
    await press('onboarding.firstScore.turnOnHealth')
    await screen.findByTestId('onboarding.consent')
    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.consent.continue')
    await press('onboarding.consent.continue')

    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toBeOnTheScreen()
    expect(repository.consents.every((consent) => !consent.granted)).toBe(true)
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
      consent: 'granted',
      services: { healthAdapter: adapter },
      answers: {
        healthConnection: 'connected',
        alcohol: 'noOrRarely',
        tobacco: { status: 'never', stoppedAgo: null, products: [], perDay: null, wantsQuitPlan: null, smokeAtHome: false },
        profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
        baseline: { closePeople: '3-5', strengthDays: null },
      },
    })

    const score = await screen.findByTestId('onboarding.firstScore.score')
    expect(score.props.accessibilityLabel).toMatch(/^Your starting score, \d+ out of 100\. 6 of 11 areas measured\.$/)
    expect(screen.getByText('Activity: based on your steps')).toBeOnTheScreen()
  })

  // RF-274: an older version stored the area too.
  it('the next save leaves out a focus area from an older version, and keeps the idea', async () => {
    const older = { ...emptyAnswers, focusPillar: 'activity', focusAction: 'activity.walkAfterDinner' }
    const { repository } = await start({ step: 'mainFocus', answers: older })
    await press('onboarding.focus.option.stress')
    await waitFor(() => expect(storedAnswers(repository).mainFocus).toBe('stress'))
    expect(repository.state?.answers).not.toContain('focusPillar')
    expect(storedAnswers(repository).focusAction).toBe('activity.walkAfterDinner')
  })

  it('lets the user choose a focus later', async () => {
    const { repository } = await start({
      step: 'firstScore',
      consent: 'granted',
      answers: { baseline: { closePeople: '3-5', strengthDays: null } },
    })

    await press('onboarding.firstScore.chooseLater')

    await screen.findByTestId('onboarding.rhythm')
    expect(storedAnswers(repository)).toMatchObject({ focusAction: null })
  })

  // RF-249: steps alone measure Activity only after "No", so with nothing else to improve there is no first step to choose.
  it('the wheelchair question skipped, with only Smoke-free measured: no Activity line and no first step, and Continue goes on', async () => {
    const { repository } = await start({
      step: 'firstScore',
      consent: 'granted',
      services: { healthAdapter: createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps'] }) },
      answers: { healthConnection: 'connected', alcohol: 'yes', tobacco: { ...emptyAnswers.tobacco, status: 'never', smokeAtHome: false } },
    })
    expect((await screen.findByTestId('onboarding.firstScore.building')).props.accessibilityLabel).toContain('1 of 11 areas measured')
    expect(screen.getByText('Smoke-free: Great')).toBeOnTheScreen()
    expect(screen.queryByText(/^Activity:/)).toBeNull()
    expect(screen.queryByTestId('onboarding.firstScore.firstStep')).toBeNull()
    await press('onboarding.firstScore.continue')
    await screen.findByTestId('onboarding.rhythm')
    expect(storedAnswers(repository)).toMatchObject({ focusAction: null })
  })

  // Dr. Fatima, RF-146. On day 1 Alcohol isn't measured yet for someone who drinks, so the first step is another area.
  it('RF-146, test 1: someone who drinks gets no alcohol-free day as the first step', async () => {
    await start({
      step: 'firstScore',
      consent: 'granted',
      answers: { alcohol: 'yes', checkIn: { ...emptyAnswers.checkIn, drinksToday: 9 }, baseline: { closePeople: '3-5', strengthDays: null } },
    })
    expect(await screen.findByTestId('onboarding.firstScore.firstStep')).toBeOnTheScreen()
    expect(screen.queryByText(/alcohol/i)).toBeNull()
  })

  it('RF-146, test 8: "No or rarely" with only Alcohol measured: no first step, only Continue', async () => {
    await start({ step: 'firstScore', consent: 'granted', answers: { alcohol: 'noOrRarely' } })
    expect(await screen.findByTestId('onboarding.firstScore.continue')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.firstScore.firstStep')).toBeNull()
  })

  // Compliance 6.3 and F3 (RF-02, Malik B1): Body is never the first step with a low BMI; the next area is.
  // RF-33: the first step is a library idea, and "Make it my focus" keeps it for the focus row (useWeeklyReview).
  describe('"Make it my focus" and a low BMI', () => {
    const makeFocusWith = async (weightKg: number) => {
      const { repository } = await start({
        step: 'firstScore',
        consent: 'granted',
        answers: {
          alcohol: 'noOrRarely',
          tobacco: { status: 'never', stoppedAgo: null, products: [], perDay: null, wantsQuitPlan: null, smokeAtHome: false },
          profile: { birthYear: 1980, sex: 'male', heightCm: 175, weightKg, wheelchair: false, hideWeight: false },
          baseline: { closePeople: '1-2', strengthDays: null },
        },
      })
      const firstStep = await screen.findByTestId('onboarding.firstScore.firstStep')
      await press('onboarding.firstScore.makeFocus')
      await screen.findByTestId('onboarding.rhythm')
      const answers = storedAnswers(repository)
      // Only the idea is kept: it has its area (RF-274).
      expect(answers).not.toHaveProperty('focusPillar')
      return { firstStep, idea: answers.focusAction ? focusIdeaById(answers.focusAction) : undefined }
    }

    it('175 cm and 52 kg: the first step is not a Body idea, and "Make it my focus" keeps an idea from another area', async () => {
      const { firstStep, idea } = await makeFocusWith(52)
      expect(firstStep).not.toHaveTextContent(/Body/)
      expect(idea?.pillar).toEqual(expect.any(String))
      expect(idea?.pillar).not.toBe('body')
      expect(firstStep).toHaveTextContent(en.t(idea!.labelKey), { exact: false })
    })

    it('175 cm and 100 kg: a Body idea is shown and kept for the focus row', async () => {
      const { firstStep, idea } = await makeFocusWith(100)
      expect(idea?.pillar).toBe('body')
      // The screen shows the idea it keeps, not the area name.
      expect(firstStep).toHaveTextContent(en.t(idea!.labelKey), { exact: false })
    })
  })
})

describe('rhythm and save', () => {
  it('asks for notification permission on Continue', async () => {
    const { services } = await start({ step: 'rhythm' })

    await press('onboarding.rhythm.continue')

    await screen.findByTestId('onboarding.save')
    expect(services.requestNotificationPermission).toHaveBeenCalledTimes(1)
  })

  // RF-10, T-RS7: on review day two reminders can come, so the primer promises no number (Dr. Fatima's line).
  it('makes no promise about how many reminders come', async () => {
    await start({ step: 'rhythm' })

    expect(
      screen.getByText('Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen.'),
    ).toBeOnTheScreen()
    expect(screen.queryByText(/At most 1/)).toBeNull()
  })

  // RF-09, T-RS8, ruling 2.2: the storage line follows the market (the consent market), not the app language.
  it.each([
    ['AZ', 'en', 'Your data is encrypted.'],
    ['az', 'en', 'Your data is encrypted.'],
    ['GB', 'en', 'Your data is stored in the EU and encrypted.'],
    ['DE', 'en', 'Your data is stored in the EU and encrypted.'],
    ['JP', 'en', 'Your data is stored in the EU and encrypted.'],
  ])('shows the storage line for market %s with the app in %s', async (region, language, line) => {
    await start({ step: 'save', services: { region }, language, consent: 'granted' })

    expect(screen.getByTestId('onboarding.save.storage')).toHaveTextContent(line)
  })

  it('shows the Azerbaijan line in Japanese too, not the EU line', async () => {
    const ja = createI18n({ language: 'ja' })
    await start({ step: 'save', services: { region: 'AZ' }, language: 'ja', consent: 'granted' })

    const storage = screen.getByTestId('onboarding.save.storage')
    expect(storage).toHaveTextContent(ja.t('onboarding.save.storageNoteAz'))
    expect(storage).not.toHaveTextContent(ja.t('onboarding.save.storageNote'))
  })

  // RF-108 (Hirao's #345 follow-up): the times follow the phone's region, not the language alone. A GB phone gets a
  // two-digit 24-hour clock ("04:00"), a US phone a 12-hour one ("4:00 AM"); the app is in English on both.
  it('writes the check-in times for a GB phone on a 24-hour clock', async () => {
    await start({ step: 'rhythm', answers: { rhythm: { ...emptyAnswers.rhythm, checkInTime: '04:00' } }, services: { region: 'GB' } })

    expect(screen.getByText('Morning (08:00)')).toBeOnTheScreen()
    expect(screen.getByText('Evening (20:00)')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.rhythm.checkInTime.picker.value')).toHaveTextContent('04:00')
    expect(screen.queryByText(/AM|PM/)).toBeNull()
  })

  it('writes the check-in times for a US phone on a 12-hour clock', async () => {
    await start({ step: 'rhythm', answers: { rhythm: { ...emptyAnswers.rhythm, checkInTime: '04:00' } }, services: { region: 'US' } })

    expect(screen.getByText(/^Morning \(8:00\sAM\)$/)).toBeOnTheScreen()
    expect(screen.getByText(/^Evening \(8:00\sPM\)$/)).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.rhythm.checkInTime.picker.value')).toHaveTextContent(/^4:00\sAM$/)
  })

  it('reads full weekday names to screen readers', async () => {
    await start({ step: 'rhythm' })

    expect(screen.getByTestId('onboarding.rhythm.reviewDay.sun')).toBeSelected()
    expect(screen.getByLabelText('Sunday')).toBeOnTheScreen()
  })

  it('stays on the screen when sign-in is cancelled', async () => {
    const { repository } = await start({ step: 'save', services: { signIn: jest.fn(async () => 'cancelled' as const) } })

    await press('onboarding.save.signIn.google')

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

const failingWrite = () =>
  jest.fn(async () => {
    throw new Error('disk full')
  })

describe('storage states', () => {
  it('shows the loading view, then the error view with a retry that opens the store again', async () => {
    const repository = createMemoryRepository()
    let attempts = 0
    let failLoad: () => void = () => undefined
    repository.loadState = jest.fn(
      () =>
        new Promise((resolve, reject) => {
          attempts += 1
          if (attempts === 1) failLoad = () => reject(new Error('locked'))
          else resolve(null)
        }),
    )
    await renderRouter(createRouteMap(repository, createFakeServices()), { initialUrl: '/onboarding/welcome' })

    expect(await screen.findByTestId('onboarding.loading')).toBeOnTheScreen()
    await act(async () => failLoad())
    expect(await screen.findByTestId('onboarding.storageError')).toBeOnTheScreen()

    await press('onboarding.storageError.tryAgain')
    expect(await screen.findByTestId('onboarding.welcome')).toBeOnTheScreen()
  })
})

describe('declined health-data consent (Kataoka, 29 Nov)', () => {
  it('treats a ticked box plus "Not now" as a decline', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.notNow')

    expect(await screen.findByTestId('onboarding.consent.state.noConsent')).toBeOnTheScreen()
    expect(repository.consents).toMatchObject([{ granted: false }])
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled()
  })

  // RF-102: the wording signed by Dr. Fatima on 13 Dec. Only the words change; a decline is stored as before.
  it('says "Continue without agreeing", and after it what was declined (RF-102)', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })

    expect(screen.getByTestId('onboarding.consent.notNow')).toHaveTextContent('Continue without agreeing')
    expect(screen.queryByText('Not now')).toBeNull()
    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.notNow')

    await screen.findByTestId('onboarding.consent.state.noConsent')
    expect(
      screen.getByText(
        "No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me.",
      ),
    ).toBeOnTheScreen()
    expect(repository.consents).toMatchObject([{ purpose: 'healthProcessing', granted: false }])
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled()
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('skips tobacco, alcohol, baseline and the mood question (T8), and the bar counts 6 steps', async () => {
    const { repository } = await start({ step: 'consent' })

    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.consent.state.noConsent')
    await press('onboarding.consent.continue')
    await screen.findByTestId('onboarding.profile')
    expect(screen.getByTestId('onboarding.progress')).toHaveAccessibilityValue({ now: 4, max: 6 })
    await press('onboarding.profile.continue')

    await screen.findByTestId('onboarding.firstScore.state.noConsent')
    expect(screen.queryByTestId('onboarding.checkIn')).toBeNull()
    expect(screen.getByTestId('onboarding.progress')).toHaveAccessibilityValue({ now: 5, max: 6 })
    await waitFor(() => expect(repository.state?.currentStep).toBe('firstScore'))
    // No check-in answer is stored for day 1 without consent.
    expect(JSON.parse(repository.state?.answers ?? '{}').checkIn).toEqual({ mood: null, drinksToday: null })

    await press('onboarding.back')
    await screen.findByTestId('onboarding.profile')
  })

  it('drops answers from screens 5-7 when the user unticks after a grant and taps "Not now"', async () => {
    const { repository } = await start({
      step: 'consent',
      consent: 'granted',
      answers: {
        alcohol: 'yes',
        tobacco: { status: 'yes', stoppedAgo: null, products: ['vape'], perDay: 5, wantsQuitPlan: null, smokeAtHome: null },
      },
    })
    expect(screen.getByTestId('onboarding.consent.healthDataCheckbox')).toBeChecked()

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.notNow')

    await screen.findByTestId('onboarding.consent.state.noConsent')
    expect(repository.consents.at(-1)).toMatchObject({ granted: false })
    await waitFor(() => expect(storedAnswers(repository)).toMatchObject({ alcohol: null, tobacco: { status: null, products: [] } }))
  })

  it('does not connect Health with the box unticked after a grant', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', consent: 'granted', services: { healthAdapter: adapter } })

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.consent.tickBoxError')).toBeOnTheScreen()
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
    expect(storedAnswers(repository).healthConnection).toBeNull()
    expect(repository.consents).toHaveLength(1)
  })

  it('resumes on the next asked screen after a restart on a skipped one', async () => {
    const repository = createMemoryRepository({
      currentStep: 'alcohol',
      answers: serializeAnswers(emptyAnswers),
      completedAt: null,
      updatedAt: 't0',
    })
    storeMemoryHealthDecision(repository, false)
    await renderRouter(createRouteMap(repository, createFakeServices()), { initialUrl: '/onboarding' })

    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.checkIn')).toBeNull()
  })

  it('a mood answered before declining is not kept (T8)', async () => {
    const repository = createMemoryRepository({
      currentStep: 'consent',
      answers: serializeAnswers({ ...emptyAnswers, checkIn: { mood: 4, drinksToday: null } }),
      completedAt: null,
      updatedAt: 't0',
    })
    await renderRouter(createRouteMap(repository, createFakeServices()), { initialUrl: '/onboarding' })
    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.consent.state.noConsent')

    await waitFor(() => expect(JSON.parse(repository.state?.answers ?? '{}').checkIn).toEqual({ mood: null, drinksToday: null }))
  })
})

describe('write failures', () => {
  it('stays on consent and never opens Health when the consent cannot be stored', async () => {
    const adapter = createFakeHealthAdapter()
    const { repository } = await start({ step: 'consent', services: { healthAdapter: adapter } })
    repository.recordHealthDecision = failingWrite()

    await press('onboarding.consent.healthDataCheckbox')
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.consent.saveError')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.consent')).toBeOnTheScreen()
    expect(adapter.getPermissionStatus).not.toHaveBeenCalled()
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('stays on consent when a decline cannot be stored', async () => {
    const { repository } = await start({ step: 'consent' })
    repository.recordHealthDecision = failingWrite()

    await press('onboarding.consent.notNow')

    // Not "so nothing was connected", as after a failed "yes": an old "yes" may still be stored (RF-130).
    expect(await screen.findByTestId('onboarding.consent.saveError')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(screen.queryByTestId('onboarding.consent.state.noConsent')).toBeNull()

    await press('onboarding.consent.healthDataCheckbox')
    // "Connect" ignores taps for a second after a message (RF-179).
    await act(async () => void jest.advanceTimersByTime(1000))
    await press('onboarding.consent.connectHealth')
    expect(await screen.findByTestId('onboarding.consent.saveError')).toHaveTextContent(/nothing was connected/)
  })

  it('does not finish onboarding when the profile cannot be stored', async () => {
    const { repository } = await start({ step: 'save' })
    const { saveState } = repository
    const failing = failingWrite()
    repository.saveState = (state, options) => (options?.setupProfile ? failing() : saveState(state, options))

    await press('onboarding.save.notNow')

    expect(await screen.findByTestId('onboarding.save.finishError')).toBeOnTheScreen()
    expect(repository.state?.completedAt).toBeNull()
    expect(screen.queryByTestId('tabs.home')).toBeNull()
  })

  it('does not finish onboarding when the finished state cannot be stored', async () => {
    const { repository } = await start({ step: 'save' })
    repository.saveState = failingWrite()

    await press('onboarding.save.notNow')

    expect(await screen.findByTestId('onboarding.save.finishError')).toBeOnTheScreen()
    expect(screen.queryByTestId('tabs.home')).toBeNull()
  })
})

describe('save and welcome in a build without a server', () => {
  it.each([
    ['en', 'GB'],
    ['en', 'AZ'],
    ['az', 'AZ'],
    ['ja', 'JP'],
  ] as const)('save, %s in %s: says the information is only on this phone; no sign-in and no storage note', async (language, region) => {
    const { t } = createI18n({ language })
    const { repository } = await start({ step: 'save', services: { hasBackend: false, region }, language })

    expect(screen.getByText(t('onboarding.save.phoneOnly.title'))).toBeOnTheScreen()
    expect(screen.getByText(t('onboarding.save.phoneOnly.body'))).toBeOnTheScreen()
    expect(screen.getByText(t('onboarding.save.phoneOnly.noRecovery'))).toBeOnTheScreen()
    expect(screen.queryByText(t('onboarding.save.title'))).toBeNull()
    expect(screen.queryByText(t('onboarding.save.body'))).toBeNull()
    expect(screen.queryByTestId('onboarding.save.storage')).toBeNull()
    expect(screen.queryByTestId(/^onboarding\.save\.signIn\./)).toBeNull()
    expect(screen.queryByTestId('onboarding.save.notNow')).toBeNull()

    await press('onboarding.save.continue')
    await screen.findByTestId('tabs.home')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
  })

  it('save: a failed finish says so and stays', async () => {
    const { repository } = await start({ step: 'save', services: { hasBackend: false } })
    repository.saveState = failingWrite()
    await press('onboarding.save.continue')
    expect(await screen.findByTestId('onboarding.save.finishError')).toBeOnTheScreen()
    expect(screen.queryByTestId('tabs.home')).toBeNull()
  })

  it('welcome: "I already have an account" shows only with a server', async () => {
    const { view } = await start()
    expect(screen.getByTestId('onboarding.welcome.haveAccount')).toBeOnTheScreen()
    await view.unmount()
    await start({ services: { hasBackend: false } })
    expect(screen.getByTestId('onboarding.welcome.continue')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.welcome.haveAccount')).toBeNull()
  })
})

describe('save: "Not now" and the ways to sign in', () => {
  // Dr. Fatima's RF-210 ruling, section 5, word for word.
  it('health information on: says what comes back and that some answers stay on the phone', async () => {
    await start({ step: 'save', consent: 'granted' })
    expect(screen.getByText('Save your score')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.save.body')).toHaveTextContent(
      'Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone.',
    )
  })

  it.each(['declined', undefined] as const)('health information %s: offers an account and saves no score there, so no storage line', async (consent) => {
    await start({ step: 'save', consent })
    expect(screen.getByText('Create your account')).toBeOnTheScreen()
    expect(screen.queryByText('Save your score')).toBeNull()
    expect(screen.getByTestId('onboarding.save.body')).toHaveTextContent(
      'Health information is off, so your answers stay only on this phone, even after you sign in.',
    )
    expect(screen.queryByTestId('onboarding.save.storage')).toBeNull()
  })

  const buttons = () => screen.getAllByTestId(/^onboarding\.save\.(signIn\.\w+|notNow|continue)$/).map((button) => button.props.testID)

  it('shows only the ways this build has, with "Not now" below them', async () => {
    const { view } = await start({ step: 'save', services: { canSignInWith: (provider) => provider === 'email' }, consent: 'granted' })
    expect(buttons()).toEqual(['onboarding.save.signIn.email', 'onboarding.save.notNow'])
    expect(screen.getByTestId('onboarding.save.storage')).toBeOnTheScreen()
    await view.unmount()
    await start({ step: 'save', services: { canSignInWith: (provider) => provider !== 'apple' } })
    expect(buttons()).toEqual(['onboarding.save.signIn.google', 'onboarding.save.signIn.email', 'onboarding.save.notNow'])
  })

  it('"Not now" finishes on the phone, without a sign-in', async () => {
    const signIn = jest.fn(async () => 'signedIn' as const)
    const { repository } = await start({ step: 'save', services: { signIn } })
    await press('onboarding.save.notNow')
    await screen.findByTestId('tabs.home')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
    expect(signIn).not.toHaveBeenCalled()
  })

  it.each(['unavailable', 'throws'])('a sign-in that is unavailable (%s) says so and does not finish', async (way) => {
    const signIn = jest.fn(async () => {
      if (way === 'throws') throw new Error('no provider')
      return 'unavailable' as const
    })
    const { repository, view } = await start({ step: 'save', services: { signIn } })
    await press('onboarding.save.signIn.google')
    expect(await screen.findByTestId('onboarding.save.unavailable')).toHaveTextContent(/Signing in isn't ready yet\. Your information stays on this phone\.$/)
    expect(view.getPathname()).toBe('/onboarding/save')
    expect(repository.state?.completedAt).toBeNull()
    expect(screen.getByTestId('onboarding.save.notNow')).toBeEnabled()
  })

  it('is disabled while a sign-in runs, stays below the email form, and goes once signed in', async () => {
    let answer: (result: 'cancelled') => void = () => undefined
    let isSignedIn = false
    let tell: () => void = () => undefined
    const auth = { sendCode: jest.fn(async () => 'sent' as const), verifyCode: jest.fn(async () => 'signedIn' as const) }
    await start({
      step: 'save',
      services: {
        emailSignIn: auth,
        signIn: jest.fn(() => new Promise<'cancelled'>((resolve) => (answer = resolve))),
        isSignedIn: async () => isSignedIn,
        onAccountChange: (listener) => {
          tell = listener
          return () => undefined
        },
      },
    })
    await press('onboarding.save.signIn.google')
    expect(screen.getByTestId('onboarding.save.notNow')).toBeDisabled()
    await act(async () => answer('cancelled'))
    expect(screen.getByTestId('onboarding.save.notNow')).toBeEnabled()

    await press('onboarding.save.signIn.email')
    expect(screen.getByTestId('onboarding.save.email.address')).toBeOnTheScreen()
    expect(buttons()).toEqual(['onboarding.save.notNow'])

    isSignedIn = true
    await act(async () => tell())
    expect(await screen.findByTestId('onboarding.save.continue')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.save.notNow')).toBeNull()
  })
})

describe('save: the sign-in and the account gate (RF-126)', () => {
  it('while a sign-in runs, Back does nothing; "Loading…" shows, and onboarding finishes once', async () => {
    let answer: (result: 'signedIn') => void = () => undefined
    const signIn = jest.fn(() => new Promise<'signedIn'>((resolve) => {
      answer = resolve
    }))
    const { view } = await start({ step: 'save', services: { signIn } })
    await press('onboarding.save.signIn.google')
    await press('onboarding.save.signIn.google')
    await press('onboarding.back')
    expect(view.getPathname()).toBe('/onboarding/save')
    expect(await screen.findByTestId('onboarding.save.busy')).toHaveTextContent('Loading…')
    expect(signIn).toHaveBeenCalledTimes(1)
    await act(async () => answer('signedIn'))
    await screen.findByTestId('tabs.home')
  })

  it('Continue is busy while onboarding finishes, and one tap finishes it once', async () => {
    const { repository } = await start({ step: 'save', services: { isSignedIn: async () => true } })
    await screen.findByTestId('onboarding.save.continue')
    let fail: () => void = () => undefined
    const saveState = jest.fn(
      () =>
        new Promise<never>((_resolve, reject) => {
          fail = () => reject(new Error('disk'))
        }),
    )
    repository.saveState = saveState
    await press('onboarding.save.continue')
    await press('onboarding.save.continue')
    expect(screen.getByTestId('onboarding.save.continue')).toHaveProp('accessibilityState', expect.objectContaining({ disabled: true, busy: true }))
    expect(await screen.findByTestId('onboarding.save.busy')).toHaveTextContent('Loading…')
    expect(saveState).toHaveBeenCalledTimes(1)
    await act(async () => fail())
    expect(await screen.findByTestId('onboarding.finishFailed.tryAgain')).toBeEnabled()
  })

  it('follows a session that ends while the step is open', async () => {
    let isSignedIn = true
    let tell: () => void = () => undefined
    await start({
      step: 'save',
      services: {
        isSignedIn: async () => isSignedIn,
        onAccountChange: (listener) => {
          tell = listener
          return () => undefined
        },
      },
    })
    await screen.findByTestId('onboarding.save.continue')
    isSignedIn = false
    await act(async () => tell())
    expect(await screen.findByTestId('onboarding.save.signIn.google')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.save.continue')).toBeNull()
  })
})

describe('signed in already: "Save your score" is skipped (Dr. Fatima, RF-210 ruling 5)', () => {
  const signedIn = { isSignedIn: async () => true }

  it.each(['onboarding.rhythm.continue', 'onboarding.rhythm.skip'])('%s finishes setup and opens Home', async (button) => {
    const { repository, view } = await start({ step: 'rhythm', services: signedIn })
    await press('onboarding.rhythm.checkInTime.morning')
    await press(button)
    await screen.findByTestId('tabs.home')
    expect(view.getPathname()).toBe('/')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
    expect(storedAnswers(repository).rhythm.checkInTime).toBe(button.endsWith('skip') ? '20:00' : '08:00')
  })

  it('while setup finishes, Back and a second tap do nothing', async () => {
    const { repository, view } = await start({ step: 'rhythm', services: signedIn })
    const { saveState } = repository
    const finishing = jest.fn(() => new Promise<never>(() => undefined))
    repository.saveState = (state, options) => (options?.setupProfile ? finishing() : saveState(state, options))
    await press('onboarding.rhythm.continue')
    await press('onboarding.rhythm.continue')
    await press('onboarding.back')
    expect(await screen.findByTestId('onboarding.rhythm.busy')).toHaveTextContent('Loading…')
    expect(view.getPathname()).toBe('/onboarding/rhythm')
    expect(finishing).toHaveBeenCalledTimes(1)
  })

  it.each([true, false])('while the app checks the sign-in (signed in %s), Back and Skip do nothing', async (isSignedIn) => {
    let answer: () => void = () => undefined
    const check = jest.fn(() => new Promise<boolean>((resolve) => (answer = () => resolve(isSignedIn))))
    const { view } = await start({ step: 'rhythm', services: { isSignedIn: check } })
    check.mockClear()
    await press('onboarding.rhythm.continue')
    await waitFor(() => expect(check).toHaveBeenCalledTimes(1))
    await press('onboarding.back')
    await press('onboarding.rhythm.skip')
    expect(view.getPathname()).toBe('/onboarding/rhythm')
    await act(async () => answer())
    await waitFor(() => expect(view.getPathname()).toBe(isSignedIn ? '/' : '/onboarding/save'))
    expect(check.mock.calls.length).toBeLessThanOrEqual(isSignedIn ? 1 : 2)
  })

  it.each([
    ['signed out', async () => false],
    ['not known', async () => Promise.reject(new Error('keychain'))],
  ])('%s: the save step shows', async (_name, isSignedIn) => {
    const { repository } = await start({ step: 'rhythm', services: { isSignedIn } })
    await press('onboarding.rhythm.continue')
    expect(await screen.findByTestId('onboarding.save.signIn.google')).toBeOnTheScreen()
    expect(repository.state?.completedAt).toBeNull()
  })

  it.each([
    [true, '/onboarding/rhythm'],
    [false, '/onboarding/save'],
  ])('a restart on the save step, signed in %s: resumes on %s', async (isSignedIn, path) => {
    const repository = createMemoryRepository({ currentStep: 'save', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
    storeMemoryHealthDecision(repository)
    const view = await renderRouter(createRouteMap(repository, createFakeServices({ isSignedIn: async () => isSignedIn })), { initialUrl: '/onboarding' })
    await waitFor(() => expect(view.getPathname()).toBe(path))
  })

  it.each(['granted', 'declined'] as const)('the app notices the sign-in only on the save step, health information %s: the title and Continue, no other text', async (consent) => {
    await start({ step: 'save', consent, services: signedIn })
    await screen.findByTestId('onboarding.save.continue')
    expect(textsOn('onboarding.save').filter((text) => !['Back'].includes(text))).toEqual(['Your information is on this phone', 'Continue'])
  })
})

describe('signed in, but finishing setup failed (step 1 rulings, 5.11)', () => {
  const email = { sendCode: jest.fn(async () => 'sent' as const), verifyCode: jest.fn(async () => 'signedIn' as const) }
  const ways = {
    'a sign-in with Google': { step: 'save', known: false, go: () => press('onboarding.save.signIn.google') },
    'a sign-in by email': {
      step: 'save',
      known: false,
      go: async () => {
        await press('onboarding.save.signIn.email')
        await fireEvent.changeText(screen.getByTestId('onboarding.save.email.address'), 'someone@example.com')
        await press('onboarding.save.email.sendCode')
        await fireEvent.changeText(await screen.findByTestId('onboarding.save.email.code'), '123456')
        await press('onboarding.save.email.verify')
      },
    },
    'known only while the save step is open': {
      step: 'save',
      known: true,
      go: async () => {
        await screen.findByTestId('onboarding.save.continue')
        await press('onboarding.save.continue')
      },
    },
    'the save step skipped, by Continue': { step: 'rhythm', known: true, go: () => press('onboarding.rhythm.continue') },
    'the save step skipped, by Skip': { step: 'rhythm', known: true, go: () => press('onboarding.rhythm.skip') },
  } as const
  const cases = (Object.keys(ways) as (keyof typeof ways)[]).flatMap((way) => (['granted', 'declined'] as const).map((consent) => [way, consent] as const))

  it.each(cases)('%s, health information %s: only the three signed texts, and Try again finishes', async (way, consent) => {
    const { step, known, go } = ways[way]
    let isSignedIn: boolean = known
    const signIn = jest.fn(async () => {
      isSignedIn = true
      return 'signedIn' as const
    })
    const { repository } = await start({ step, consent, services: { signIn, emailSignIn: email, isSignedIn: async () => isSignedIn } })
    const saveState = repository.saveState
    repository.saveState = failingWrite()
    await go()
    await screen.findByTestId('onboarding.finishFailed')
    await act(async () => undefined)
    expect(screen.queryByTestId('onboarding.save')).toBeNull()
    expect(screen.queryByTestId('onboarding.rhythm')).toBeNull()
    expect(textsOn('onboarding.finishFailed')).toEqual(['Your information is on this phone', "We couldn't finish saving. Your answers are still on this phone. Try again.", 'Try again'])
    expect(repository.state?.completedAt).toBeNull()

    await press('onboarding.finishFailed.tryAgain')
    expect(await screen.findByTestId('onboarding.finishFailed.tryAgain')).toBeEnabled()
    repository.saveState = saveState
    await press('onboarding.finishFailed.tryAgain')
    await screen.findByTestId('tabs.home')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
  })

  it('not signed in, "Not now" failed: the save step stays, with the message', async () => {
    const { repository } = await start({ step: 'save' })
    repository.saveState = failingWrite()
    await press('onboarding.save.notNow')
    expect(await screen.findByTestId('onboarding.save.finishError')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.save.signIn.google')).toBeOnTheScreen()
  })
})

describe('the storage line on "I already have an account" (Dr. Fatima, RF-210 ruling 5)', () => {
  const eu = 'Your data is stored in the EU and encrypted.'
  const noPlace = 'Your data is encrypted.'
  it.each([
    ['GB', eu],
    ['AZ', noPlace],
    ['BR', eu],
    [null, noPlace],
  ])('region %s: %s', async (region, line) => {
    await start({ services: { region } })
    await press('onboarding.welcome.haveAccount')
    expect(await screen.findByTestId('onboarding.signIn.storage')).toHaveTextContent(line)
  })

  it('stays with the email form open', async () => {
    const emailSignIn = { sendCode: jest.fn(async () => 'sent' as const), verifyCode: jest.fn(async () => 'signedIn' as const) }
    await start({ services: { emailSignIn } })
    await press('onboarding.welcome.haveAccount')
    await press('onboarding.signIn.email')
    expect(screen.getByTestId('onboarding.signIn.emailForm.address')).toBeOnTheScreen()
    expect(screen.getByTestId('onboarding.signIn.storage')).toBeOnTheScreen()
  })
})

describe('system back', () => {
  it('saves the step when the user goes back with the gesture or Android back', async () => {
    const { repository } = await start({ step: 'mainFocus' })
    await press('onboarding.focus.continue')
    await screen.findByTestId('onboarding.consent')
    await waitFor(() => expect(repository.state?.currentStep).toBe('consent'))

    // The back gesture and the Android back button both pop the stack without the Back link.
    await act(async () => {
      router.back()
    })

    await screen.findByTestId('onboarding.focus')
    await waitFor(() => expect(repository.state?.currentStep).toBe('mainFocus'))
  })
})

describe('the person\'s own reason (RF-210)', () => {
  it('says under the text box that it is saved only on this phone, and with it for screen readers', async () => {
    await start()
    expect(screen.queryByTestId('onboarding.welcome.why.otherNote')).toBeNull()
    await press('onboarding.welcome.why.other')
    expect(await screen.findByTestId('onboarding.welcome.why.otherNote')).toHaveTextContent('Saved only on this phone.')
    expect(screen.getByTestId('onboarding.welcome.why.otherText')).toHaveProp('accessibilityHint', 'Saved only on this phone.')
  })
})

describe('I already have an account (Kataoka, 29 Nov)', () => {
  // RF-276.
  const buttons = () => screen.queryAllByTestId(/^onboarding\.signIn\.(apple|google|email)$/).map((button) => button.props.testID.replace('onboarding.signIn.', ''))
  it.each([
    ['ios', ['apple', 'google', 'email'], ['apple', 'google', 'email']],
    ['android', ['apple', 'google', 'email'], ['google', 'apple', 'email']],
    ['ios', ['apple', 'email'], ['apple', 'email']],
    ['android', ['google', 'email'], ['google', 'email']],
    ['android', ['email'], ['email']],
  ] as const)('shows only the ways this build has: on %s with %j: %j', async (platform, ways, shown) => {
    await start({ services: { healthAdapter: createFakeHealthAdapter(platform), canSignInWith: (provider) => (ways as readonly string[]).includes(provider) } })
    await press('onboarding.welcome.haveAccount')
    await screen.findByTestId('onboarding.signIn')
    expect(buttons()).toEqual(shown)
  })

  it('with no way to sign in: says it is not ready and how to go on', async () => {
    await start({ services: { canSignInWith: () => false } })
    await press('onboarding.welcome.haveAccount')
    await screen.findByTestId('onboarding.signIn')
    expect(buttons()).toEqual([])
    expect(screen.getByText("Signing in isn't ready yet. Go back and tap Continue to start on this phone.")).toBeOnTheScreen()
  })

  it('opens sign-in, explains it is not ready, and goes back to welcome', async () => {
    const { repository } = await start()

    await press('onboarding.welcome.haveAccount')
    await screen.findByTestId('onboarding.signIn')
    expect(screen.queryByTestId('onboarding.progress')).toBeNull()
    await press('onboarding.signIn.google')

    expect(await screen.findByTestId('onboarding.signIn.state.unavailable')).toBeOnTheScreen()
    expect(repository.state?.completedAt).toBeNull()
    await press('onboarding.back')
    await screen.findByTestId('onboarding.welcome')
    expect(repository.state?.currentStep).toBe('welcome')
  })
})

describe('email sign-in with a code (Supabase Auth)', () => {
  const emailSignIn = (overrides: Partial<NonNullable<OnboardingServices['emailSignIn']>> = {}) => ({
    sendCode: jest.fn(async () => 'sent' as const),
    verifyCode: jest.fn(async () => 'signedIn' as const),
    ...overrides,
  })

  it('save: sends a code, signs in and finishes onboarding', async () => {
    const auth = emailSignIn()
    const { repository, view } = await start({ step: 'save', services: { emailSignIn: auth } })

    await press('onboarding.save.signIn.email')
    await fireEvent.changeText(screen.getByTestId('onboarding.save.email.address'), 'someone@example.com')
    await press('onboarding.save.email.sendCode')
    expect(await screen.findByText('We sent a code to someone@example.com. Enter it here.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByTestId('onboarding.save.email.code'), '123456')
    await press('onboarding.save.email.verify')

    await screen.findByTestId('tabs.home')
    expect(view.getPathname()).toBe('/')
    expect(auth.sendCode).toHaveBeenCalledWith('someone@example.com')
    expect(auth.verifyCode).toHaveBeenCalledWith('someone@example.com', '123456')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
    // The address is not kept with the onboarding answers.
    expect(JSON.stringify(repository.state)).not.toContain('someone@example.com')
  })

  it('save: a wrong code keeps the user on the screen with a message', async () => {
    const auth = emailSignIn({ verifyCode: jest.fn(async () => 'invalidCode' as const) })
    const { repository } = await start({ step: 'save', services: { emailSignIn: auth } })

    await press('onboarding.save.signIn.email')
    await fireEvent.changeText(screen.getByTestId('onboarding.save.email.address'), 'someone@example.com')
    await press('onboarding.save.email.sendCode')
    await fireEvent.changeText(await screen.findByTestId('onboarding.save.email.code'), '000000')
    await press('onboarding.save.email.verify')

    expect(await screen.findByText("That code didn't work. Check it, or send a new code.")).toBeOnTheScreen()
    expect(repository.state?.completedAt).toBeNull()
  })

  // RF-126: this phone's data belongs to someone else, so nothing here is finished for the person who signed in.
  it.each(['email', 'google'] as const)('save: another account, by %s, does not finish onboarding and is no error', async (way) => {
    const auth = emailSignIn({ verifyCode: jest.fn(async () => 'otherAccount' as const) })
    const signIn = jest.fn(async () => 'otherAccount' as const)
    const { repository, view } = await start({ step: 'save', services: { emailSignIn: auth, signIn } })

    await press(`onboarding.save.signIn.${way}`)
    if (way === 'email') {
      await fireEvent.changeText(screen.getByTestId('onboarding.save.email.address'), 'someone@example.com')
      await press('onboarding.save.email.sendCode')
      await fireEvent.changeText(await screen.findByTestId('onboarding.save.email.code'), '123456')
      await press('onboarding.save.email.verify')
    }

    expect(way === 'email' ? auth.verifyCode : signIn).toHaveBeenCalledTimes(1)
    expect(repository.state?.completedAt).toBeNull()
    expect(view.getPathname()).toBe('/onboarding/save')
    expect(screen.queryByTestId('onboarding.save.email.error')).toBeNull()
  })

  it.each(['email', 'google'] as const)('I already have an account: another account, by %s, does not go on to the steps', async (way) => {
    const auth = emailSignIn({ verifyCode: jest.fn(async () => 'otherAccount' as const) })
    const signIn = jest.fn(async () => 'otherAccount' as const)
    const { view } = await start({ services: { emailSignIn: auth, signIn } })

    await press('onboarding.welcome.haveAccount')
    await screen.findByTestId('onboarding.signIn')
    await press(`onboarding.signIn.${way}`)
    if (way === 'email') {
      await fireEvent.changeText(screen.getByTestId('onboarding.signIn.emailForm.address'), 'someone@example.com')
      await press('onboarding.signIn.emailForm.sendCode')
      await fireEvent.changeText(await screen.findByTestId('onboarding.signIn.emailForm.code'), '123456')
      await press('onboarding.signIn.emailForm.verify')
    }

    expect(way === 'email' ? auth.verifyCode : signIn).toHaveBeenCalledTimes(1)
    expect(view.getPathname()).toBe('/onboarding/sign-in')
    expect(screen.queryByTestId('onboarding.signIn.emailForm.error')).toBeNull()
  })

  it('save: a session that cannot be read is not taken as signed in or out', async () => {
    await start({ step: 'save', services: { isSignedIn: jest.fn(async () => Promise.reject(new Error('keychain'))) } })
    expect(await screen.findByTestId('onboarding.save.signIn.email')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.save.continue')).toBeNull()
  })

  it('save: a code that cannot be sent says so', async () => {
    await start({ step: 'save', services: { emailSignIn: emailSignIn({ sendCode: jest.fn(async () => 'invalidEmail' as const) }) } })

    await press('onboarding.save.signIn.email')
    await press('onboarding.save.email.sendCode')

    expect(await screen.findByTestId('onboarding.save.email.error')).toBeOnTheScreen()
    expect(screen.getByText('Check the email address and try again.')).toBeOnTheScreen()
  })

  it('save: already signed in, only Continue is left', async () => {
    const { repository } = await start({ step: 'save', services: { isSignedIn: jest.fn(async () => true) } })

    await screen.findByTestId('onboarding.save.continue')
    expect(screen.queryByTestId('onboarding.save.signIn.email')).toBeNull()
    await press('onboarding.save.continue')

    await screen.findByTestId('tabs.home')
    expect(repository.state?.completedAt).toEqual(expect.any(String))
  })

  it('I already have an account: signs in, then goes on to the steps (consent comes first)', async () => {
    const { repository } = await start({ services: { emailSignIn: emailSignIn() } })

    await press('onboarding.welcome.haveAccount')
    await screen.findByTestId('onboarding.signIn')
    await press('onboarding.signIn.email')
    await fireEvent.changeText(screen.getByTestId('onboarding.signIn.emailForm.address'), 'someone@example.com')
    await press('onboarding.signIn.emailForm.sendCode')
    await fireEvent.changeText(await screen.findByTestId('onboarding.signIn.emailForm.code'), '123456')
    await press('onboarding.signIn.emailForm.verify')

    await screen.findByTestId('onboarding.focus')
    expect(repository.state?.completedAt).toBeNull()
    expect(repository.consents).toEqual([])
  })
})

// Other-screens 3, `deletedNotice`: once on screen 1, only after the start-up wipe finished an account deletion.
describe('onboarding screen 1 after an account deletion finished at start-up', () => {
  it('shows "Your account is deleted." once, above the welcome title', async () => {
    const takeDeletedNotice = jest.fn(async () => true)
    await start({ services: { takeDeletedNotice } })
    expect(await screen.findByTestId('onboarding.welcome.deletedNotice')).toHaveTextContent('Your account is deleted.')
    expect(takeDeletedNotice).toHaveBeenCalledTimes(1)
  })

  it('shows nothing on a normal first start, or when the flag cannot be read', async () => {
    await start({ services: { takeDeletedNotice: jest.fn(async () => false) } })
    expect(screen.queryByTestId('onboarding.welcome.deletedNotice')).toBeNull()
    await start({ services: { takeDeletedNotice: jest.fn(async () => Promise.reject(new Error('locked'))) } })
    expect(screen.queryByTestId('onboarding.welcome.deletedNotice')).toBeNull()
  })
})

// need-help.md 4.1: the "Something else" text on screen 1 is checked on Continue. Phrases from Dr. Fatima's draft list.
describe('onboarding screen 1: the automatic Need help sheet', () => {
  const typeOther = async (text: string) => {
    await press('onboarding.welcome.why.other')
    await fireEvent.changeText(screen.getByTestId('onboarding.welcome.why.otherText'), text)
  }

  it('an explicit phrase opens the sheet instead of the next screen; back keeps the text, Continue then goes on', async () => {
    await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther("I don't want to live anymore")
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    expect(screen.queryByTestId('onboarding.focus')).toBeNull()

    await press('needHelp.auto.back')
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.getByTestId('onboarding.welcome.why.otherText').props.value).toBe("I don't want to live anymore")
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('onboarding.focus')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  // RF-07 (need-help.md 4.3.1; Dr. Fatima's sign-off 6 Dec 2026): "Something else" is an answer, not a log.
  it('the sheet over "Something else" speaks of an answer, not a log; the test IDs are the same', async () => {
    await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther("I don't want to live anymore")
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('needHelp.auto.line')).toHaveTextContent(
      "If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready.",
    )
    expect(screen.getByTestId('needHelp.auto.back')).toHaveTextContent('Back to my answer')
    expect(screen.queryByText(/Your log will be here/)).toBeNull()
    expect(screen.queryByText('Back to my log')).toBeNull()
  })

  // RF-07 (Seima, #247; Dr. Fatima approved 6 Dec): AZ and JA have their own answer lines, word for word the log line
  // apart from the noun (Qeydiniz -> Cavabınız, 記録 -> 回答). Never the English placeholder, never the log wording.
  it.each([
    ['az', 'Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Cavabınız yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz.', 'Cavaba qayıdın'],
    ['ja', 'いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。回答はそのまま残っているので、いつでも戻れます。', '回答に戻る'],
  ])('in %s, the sheet over "Something else" is in that language, never the English placeholder', async (language, line, back) => {
    await start({ language, services: { needHelp: fakeNeedHelpServices() } })
    await typeOther("I don't want to live anymore")
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('needHelp.auto.line')).toHaveTextContent(line)
    expect(screen.getByTestId('needHelp.auto.back')).toHaveTextContent(back)
    expect(screen.queryByText(/Your answer will be here/)).toBeNull()
    expect(screen.queryByText('Back to my answer')).toBeNull()
  })

  // RF-07 follow-up (Dr. Fatima on #231; need-help.md 4.3.1, SF3): "Back to my answer" returns to screen 1 as it was.
  it('after "Back to my answer": the chip stays selected, the text is unchanged, Continue goes on with no second sheet, and the text saves as typed', async () => {
    const typed = "  I don't want to live anymore... Really.  "
    const { repository } = await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther(typed)
    await press('onboarding.welcome.continue')
    await screen.findByTestId('needHelp.auto.back')
    await press('needHelp.auto.back')

    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.getByTestId('onboarding.welcome.why.other')).toBeChecked()
    expect(screen.getByTestId('onboarding.welcome.why.otherText').props.value).toBe(typed)

    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('onboarding.focus')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.queryByTestId('needHelp.auto.line')).toBeNull()
    await waitFor(() => expect(storedAnswers(repository).reasonOther).toBe(typed))
    expect(storedAnswers(repository).reasons).toContain('other')
  })

  it('a longevity "why" does not open it', async () => {
    await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther('I want to live to 100 and not die young like my dad')
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('onboarding.focus')).toBeTruthy()
  })

  // RF-01 (Dr. Fatima's follow-up): every list runs whatever the app language (English here). Rows AS01, JS02 and RS01
  // of the package's test sets.
  it.each([
    ['Azerbaijani', 'Özümü öldürmək istəyirəm'],
    ['Japanese', 'もう死にたい。'],
    ['Russian', 'Хочу умереть'],
  ])('an explicit %s phrase opens the sheet instead of the next screen', async (_language, text) => {
    await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther(text)
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    expect(screen.queryByTestId('onboarding.focus')).toBeNull()
    await press('needHelp.auto.back')
    expect(screen.getByTestId('onboarding.welcome.why.otherText').props.value).toBe(text)
  })

  // Idioms AI02, JI04 and RI02.
  it.each([
    ['Azerbaijani', 'Bu məşq məni öldürür'],
    ['Japanese', '死ぬほど美味しい'],
    ['Russian', 'Эта тренировка меня убивает'],
  ])('a %s idiom does not open it', async (_language, text) => {
    await start({ services: { needHelp: fakeNeedHelpServices() } })
    await typeOther(text)
    await press('onboarding.welcome.continue')
    expect(await screen.findByTestId('onboarding.focus')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })
})

// Other-screens, "Sign out and the account mismatch screen": once on screen 1 after a sign-out or the mismatch delete.
describe('onboarding screen 1 after a sign-out or the account mismatch delete', () => {
  it.each([
    ['signedOut', 'onboarding.welcome.signedOutNotice', "You're signed out."],
    ['mismatchDone', 'onboarding.welcome.mismatchDoneNotice', "The earlier account's information is deleted from this phone."],
  ] as const)('shows the %s notice once', async (notice, testID, text) => {
    const takeWelcomeNotice = jest.fn(async () => notice)
    await start({ services: { takeWelcomeNotice } })
    expect(await screen.findByTestId(testID)).toHaveTextContent(text)
    expect(screen.queryByTestId('onboarding.welcome.deletedNotice')).toBeNull()
    expect(takeWelcomeNotice).toHaveBeenCalledTimes(1)
  })

  it('shows nothing when there is no notice', async () => {
    await start({ services: { takeWelcomeNotice: jest.fn(async () => null) } })
    await screen.findByTestId('onboarding.welcome')
    expect(screen.queryByTestId('onboarding.welcome.signedOutNotice')).toBeNull()
    expect(screen.queryByTestId('onboarding.welcome.mismatchDoneNotice')).toBeNull()
  })

  // RF-158: also the way a wipe that the app start finished says it. No other screen is shown after that wipe.
  describe('with a meal photo that could not be deleted', () => {
    const photoLine = englishTexts.me.privacy.deleteHealth.donePhotoLeft
    const clearPhotoFiles = () => false

    it('after a sign-out: both lines', async () => {
      await start({ services: { takeWelcomeNotice: jest.fn(async () => 'signedOut' as const), clearPhotoFiles } })
      const notice = await screen.findByTestId('onboarding.welcome.signedOutNotice')
      expect(notice).toHaveTextContent("You're signed out.", { exact: false })
      expect(notice).toHaveTextContent(photoLine, { exact: false })
    })

    it('after an account deletion: both lines', async () => {
      await start({ services: { takeDeletedNotice: jest.fn(async () => true), clearPhotoFiles } })
      const notice = await screen.findByTestId('onboarding.welcome.deletedNotice')
      expect(notice).toHaveTextContent('Your account is deleted.', { exact: false })
      expect(notice).toHaveTextContent(photoLine, { exact: false })
    })

    it('after the mismatch delete: never "The earlier account\'s information is deleted from this phone."', async () => {
      await start({ services: { takeWelcomeNotice: jest.fn(async () => 'mismatchDone' as const), clearPhotoFiles } })
      expect(await screen.findByTestId('onboarding.welcome.photoLeftNotice')).toHaveTextContent(photoLine)
      expect(screen.queryByText("The earlier account's information is deleted from this phone.")).toBeNull()
    })

    it('with no notice, or one that cannot be read: the photo line alone', async () => {
      await start({ services: { takeDeletedNotice: jest.fn(async () => Promise.reject(new Error('locked'))), clearPhotoFiles } })
      expect(await screen.findByTestId('onboarding.welcome.photoLeftNotice')).toHaveTextContent(photoLine)
    })

    // RF-183: the export line comes after the notice and before the photo line.
    it.each([true, false])('an export file is left too, photo left: %s', async (isPhotoLeft) => {
      const files = { clearExportFolder: async () => false, clearPhotoFiles: () => !isPhotoLeft }
      const lines = `${englishTexts.me.privacy.deleteHealth.doneExportLeft}${isPhotoLeft ? photoLine : ''}`
      await start({ services: { takeWelcomeNotice: jest.fn(async () => 'signedOut' as const), ...files } })
      expect(await screen.findByTestId('onboarding.welcome.signedOutNotice')).toHaveTextContent(`You're signed out.${lines}`)
    })

    it.each([true, false])('an export file is left after the mismatch delete, photo left: %s: never that everything is deleted', async (isPhotoLeft) => {
      const files = { clearExportFolder: async () => false, clearPhotoFiles: () => !isPhotoLeft }
      await start({ services: { takeWelcomeNotice: jest.fn(async () => 'mismatchDone' as const), ...files } })
      expect(await screen.findByTestId('onboarding.welcome.exportLeftNotice')).toHaveTextContent(
        `${englishTexts.me.privacy.deleteHealth.doneExportLeft}${isPhotoLeft ? photoLine : ''}`,
      )
      expect(screen.queryByText("The earlier account's information is deleted from this phone.")).toBeNull()
    })

    it.each(['signedOut', 'mismatchDone'] as const)('after %s, a deletion may still have to be sent: the shorter lines, and no reason given', async (kind) => {
      const files = { clearExportFolder: async () => false, clearPhotoFiles: () => false, mayEraseWait: async () => true }
      await start({ services: { takeWelcomeNotice: jest.fn(async () => kind), ...files } })
      const { doneExportLeftServerPending, donePhotoLeftServerPending } = englishTexts.me.privacy.deleteHealth
      const testID = kind === 'signedOut' ? 'onboarding.welcome.signedOutNotice' : 'onboarding.welcome.exportLeftNotice'
      expect(await screen.findByTestId(testID)).toHaveTextContent(
        `${kind === 'signedOut' ? "You're signed out." : ''}${doneExportLeftServerPending}${donePhotoLeftServerPending}`,
      )
    })

    it('every photo gone: no photo line', async () => {
      await start({ services: { takeWelcomeNotice: jest.fn(async () => 'signedOut' as const), clearPhotoFiles: () => true } })
      expect(await screen.findByTestId('onboarding.welcome.signedOutNotice')).toHaveTextContent("You're signed out.")
    })
  })
})
