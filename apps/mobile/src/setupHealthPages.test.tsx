import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { emptyAnswers, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { stepPaths, withoutSetupHealthAnswers, type OnboardingStep } from './onboardingFlow'
import { createFakeServices, createMemoryRepository, createRouteMap, storeMemoryHealthDecision, type MemoryRepository } from './onboardingTestHarness'

// RF-248: a setup page about health without a health agreement that counts, however it was opened.
const saved: OnboardingAnswers = {
  ...emptyAnswers,
  profile: { ...emptyAnswers.profile, birthYear: 1965, sex: 'female' },
  tobacco: { ...emptyAnswers.tobacco, status: 'never' },
  alcohol: 'yes',
  drinking: { days: '3', usual: '2', most: null },
  baseline: { ...emptyAnswers.baseline, closePeople: '3-5' },
  checkIn: { mood: 4, drinksToday: 1 },
}

type Agreement = 'granted' | 'askAgain' | 'neverAsked' | 'declined' | 'updateApp'

// What a start of the app, or a refused save, leaves: after a "no", or without any answer, the health answers of setup go.
const keptAtStart = (agreement: Agreement) => (agreement === 'declined' || agreement === 'neverAsked' ? withoutSetupHealthAnswers(saved, null) : saved)

const setAgreement = (repository: MemoryRepository, agreement: Agreement) => {
  if (agreement === 'neverAsked') return
  storeMemoryHealthDecision(repository, agreement !== 'declined', 'uk')
  if (agreement === 'askAgain') repository.market = 'eu'
  if (agreement === 'updateApp') repository.floors = { uk: 1 }
}

const open = async (step: OnboardingStep, agreement: Agreement, initialUrl: string = stepPaths[step]) => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers(saved), completedAt: null, updatedAt: 't0' })
  setAgreement(repository, agreement)
  let hear: () => void = () => undefined
  const onHealthConsentChanged = (listener: () => void) => {
    hear = listener
    return () => undefined
  }
  const view = await renderRouter(createRouteMap(repository, createFakeServices(), 'en', { onHealthConsentChanged }), { initialUrl })
  await screen.findByTestId('onboarding.progress')
  await act(async () => undefined)
  return { repository, path: () => view.getPathname(), stored: () => parseAnswers(repository.state?.answers), hearChange: () => act(async () => hear()) }
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const settle = () => act(async () => undefined)

// Each health page with an answer that isn't the saved one.
const healthPages = [
  { step: 'tobacco', answer: 'onboarding.tobacco.answer.yes', skip: 'onboarding.tobacco.skip' },
  { step: 'alcohol', answer: 'onboarding.alcohol.answer.noOrRarely', skip: 'onboarding.alcohol.skip' },
  { step: 'alcoholUsual', answer: 'onboarding.alcohol.usual.answer.6plus', skip: 'onboarding.alcohol.usual.skip' },
  { step: 'baseline', answer: 'onboarding.baseline.crisisContacts.notSure', skip: 'onboarding.baseline.skip' },
  { step: 'checkIn', answer: 'onboarding.checkIn.mood.1', skip: 'onboarding.checkIn.skip' },
] as const

const agreementsToAsk = ['askAgain', 'neverAsked'] as const

describe('opened by a link', () => {
  it.each([...healthPages.map(({ step }) => step), 'profile' as const].flatMap((step) => agreementsToAsk.map((agreement) => ({ step, agreement }))))(
    '$step, $agreement: the agreement instead, and the saved answers stay only after an earlier "yes"',
    async ({ step, agreement }) => {
      const app = await open(step, agreement)
      expect(app.path()).toBe('/onboarding/consent')
      expect(app.stored()).toEqual(keptAtStart(agreement))
    },
  )

  it.each(healthPages.flatMap(({ step }) => (['declined', 'updateApp'] as const).map((agreement) => ({ step, agreement }))))(
    '$step, $agreement: the score page instead, and the saved answers stay only after an earlier "yes"',
    async ({ step, agreement }) => {
      const app = await open(step, agreement)
      expect(app.path()).toBe('/onboarding/score')
      expect(app.stored()).toEqual(keptAtStart(agreement))
    },
  )

  it.each(['declined', 'updateApp', 'granted'] as const)('profile, %s: the page itself', async (agreement) => {
    expect((await open('profile', agreement)).path()).toBe('/onboarding/profile')
  })

  it.each(healthPages)('$step, granted: the page itself, and an answer is saved', async ({ step, answer }) => {
    const app = await open(step, 'granted')
    expect(app.path()).toBe(stepPaths[step])
    await press(answer)
    await waitFor(() => expect(app.stored()).not.toEqual(saved))
  })
})

describe('the agreement stops while the page is open', () => {
  it.each(healthPages)('$step: once the app has heard it, the page makes way and the saved answers stay', async ({ step }) => {
    const app = await open(step, 'granted')
    setAgreement(app.repository, 'askAgain')
    await app.hearChange()
    await waitFor(() => expect(app.path()).toBe('/onboarding/consent'))
    expect(app.stored()).toEqual(saved)
  })

  it.each(healthPages.flatMap(({ step, answer, skip }) => [{ step, tap: answer }, { step, tap: skip }]))('$step: a tap on $tap before that saves nothing, and the page makes way', async ({ step, tap }) => {
    // Skip on the check-in opens the score page, which is there without the agreement too.
    const target = tap === 'onboarding.checkIn.skip' ? '/onboarding/score' : '/onboarding/consent'
    const app = await open(step, 'granted')
    setAgreement(app.repository, 'askAgain')
    await press(tap)
    await settle()
    await waitFor(() => expect(app.path()).toBe(target))
    expect(app.stored()).toEqual(saved)
    expect(screen.queryByText(/wasn.t saved/)).toBeNull()
  })

  it('two quick taps, an answer and Continue, after a "no": the answer is not saved, also not with the next page, and the earlier ones are cleared', async () => {
    const app = await open('baseline', 'granted')
    setAgreement(app.repository, 'declined')
    const taps = ['onboarding.baseline.crisisContacts.notSure', 'onboarding.baseline.continue'].map((testID) => screen.getByTestId(testID))
    for (const tap of taps) await fireEvent.press(tap)
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    await settle()
    expect(app.stored()).toEqual(keptAtStart('declined'))
  })
})

// From screen 2 to screen 7, with every page under it.
const walkToBaseline = async () => {
  const app = await open('mainFocus', 'granted')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.connectHealth')
  await screen.findByTestId('onboarding.profile')
  for (const page of ['profile', 'tobacco', 'alcohol', 'alcohol.days', 'alcohol.usual', 'alcohol.most']) {
    await screen.findByTestId(`onboarding.${page}`)
    await press(`onboarding.${page}.continue`)
  }
  await screen.findByTestId('onboarding.baseline')
  return app
}

describe('Back after the page made way', () => {
  it('to the agreement: one Back opens screen 2', async () => {
    const app = await walkToBaseline()
    setAgreement(app.repository, 'askAgain')
    await app.hearChange()
    await waitFor(() => expect(app.path()).toBe('/onboarding/consent'))
    await press('onboarding.back')
    await settle()
    expect(app.path()).toBe('/onboarding/focus')
  })

  // `router.back()` is what the iPhone's swipe and Android's Back do.
  it.each([
    { name: 'the Back link', goBack: () => press('onboarding.back') },
    { name: 'the swipe or Android Back', goBack: () => act(async () => router.back()) },
  ])('to the score page: one Back with $name opens Profile, and the next one the agreement', async ({ goBack }) => {
    const app = await walkToBaseline()
    setAgreement(app.repository, 'declined')
    await app.hearChange()
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    await goBack()
    await settle()
    expect(app.path()).toBe('/onboarding/profile')
    // Connected on the way; the "no" took the health answers of setup.
    expect(app.stored()).toEqual({ ...keptAtStart('declined'), healthConnection: 'connected' })
    await goBack()
    await settle()
    expect(app.path()).toBe('/onboarding/consent')
  })

  it('another phone answers "No or rarely": the Back link from screen 7 opens the alcohol page, not one of its three questions', async () => {
    const app = await walkToBaseline()
    const { state } = app.repository
    if (!state) throw new Error('nothing saved')
    app.repository.state = { ...state, answers: serializeAnswers({ ...app.stored(), alcohol: 'noOrRarely' }) }
    await app.hearChange()
    await press('onboarding.back')
    await settle()
    expect(app.path()).toBe('/onboarding/alcohol')
  })

  it('a page opened by a link from Welcome: the Back link opens the step before it, not Welcome', async () => {
    const app = await open('welcome', 'granted')
    const { state } = app.repository
    if (!state) throw new Error('nothing saved')
    app.repository.state = { ...state, answers: serializeAnswers({ ...saved, alcohol: 'noOrRarely' }) }
    await app.hearChange()
    await act(async () => router.push('/onboarding/baseline'))
    await screen.findByTestId('onboarding.baseline')
    await press('onboarding.back')
    await settle()
    expect(app.path()).toBe('/onboarding/alcohol')
  })

  it('a health page that stopped being asked under the score page: the swipe or Android Back opens Profile at once', async () => {
    const app = await walkToBaseline()
    await press('onboarding.baseline.continue')
    await screen.findByTestId('onboarding.checkIn')
    await press('onboarding.checkIn.continue')
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    setAgreement(app.repository, 'declined')
    await app.hearChange()
    await act(async () => router.back())
    await settle()
    expect(app.path()).toBe('/onboarding/profile')
  })
})
