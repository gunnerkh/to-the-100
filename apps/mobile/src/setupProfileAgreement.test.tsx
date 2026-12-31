import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { longTitleMaxFontSizeMultiplier } from './consts'
import { emptyAnswers, parseAnswers, serializeAnswers, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { stepPaths, type OnboardingStep } from './onboardingFlow'
import type { SyncedProfile } from './onboardingStore'
import { createFakeServices, createMemoryRepository, createRouteMap, storeMemoryHealthDecision, type MemoryRepository } from './onboardingTestHarness'

// RF-248 part B: Profile in setup without a health agreement, and what a "no" or a later "yes" does to it.
const three = { birthYear: 1965, sex: 'unspecified', heightCm: 164 } as const
const full: ProfileAnswers = { ...three, weightKg: 72, wheelchair: true, hideWeight: true }
const none: ProfileAnswers = emptyAnswers.profile

const shortNote = 'You can skip these. They help us set fair targets if you turn on health information later.'
const usualNote = 'We use these to set fair targets for your age.'
const averages = "We'll use averages to set your targets."

type Setup = { step?: OnboardingStep; profile?: ProfileAnswers; agreement?: 'granted' | 'declined'; account?: SyncedProfile | null }

const show = async (repository: MemoryRepository, step: OnboardingStep, account: SyncedProfile | null = null) => {
  let hear: () => void = () => undefined
  const onHealthConsentChanged = (listener: () => void) => {
    hear = listener
    return () => undefined
  }
  const view = await renderRouter(createRouteMap(repository, createFakeServices(), 'en', { onHealthConsentChanged, profile: { load: async () => account } }), { initialUrl: stepPaths[step] })
  await screen.findByTestId('onboarding.progress')
  await settle()
  return {
    repository,
    view,
    path: () => view.getPathname(),
    stored: (): OnboardingAnswers => parseAnswers(repository.state?.answers),
    hearChange: () => act(async () => hear()),
  }
}

const open = ({ step = 'profile', profile = none, agreement = 'declined', account }: Setup = {}) => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers({ ...emptyAnswers, profile }), completedAt: null, updatedAt: 't0' })
  storeMemoryHealthDecision(repository, agreement === 'granted')
  return show(repository, step, account)
}

const settle = () => act(async () => undefined)
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const type = (field: string, text: string) => fireEvent.changeText(screen.getByTestId(`onboarding.profile.${field}.field`), text)
const shown = (field: string) => screen.getByTestId(`onboarding.profile.${field}.field`).props.value

const healthFields = ['onboarding.profile.weight.group', 'onboarding.profile.hideWeight.switch', 'onboarding.profile.wheelchair.yes']

// From the score page without an agreement to the full page.
const sayYesLater = async () => {
  await press('onboarding.firstScore.turnOnHealth')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
  await screen.findByTestId('onboarding.profile.weight.group')
}

const sayNo = async () => {
  await press('onboarding.consent.notNow')
  await press('onboarding.consent.continue')
}

it.each(['granted', 'declined'] as const)('the title grows to 150% at most (%s)', async (agreement) => {
  await open({ agreement })
  expect(screen.getByText('Check your details')).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
})

describe('without an agreement', () => {
  it('asks birth year, sex and height only, with its own line', async () => {
    await open({ profile: { ...none, sex: 'unspecified' } })
    expect(screen.getByText(shortNote)).toBeOnTheScreen()
    expect(screen.queryByText(usualNote)).toBeNull()
    expect(screen.queryByText(averages)).toBeNull()
    for (const testID of ['onboarding.profile.birthYear.group', 'onboarding.profile.sex.female', 'onboarding.profile.height.group']) expect(screen.getByTestId(testID)).toBeOnTheScreen()
    for (const testID of healthFields) expect(screen.queryByTestId(testID)).toBeNull()
  })

  it('with an agreement: the full page and the usual line', async () => {
    await open({ profile: { ...none, sex: 'unspecified' }, agreement: 'granted' })
    expect(screen.queryByText(shortNote)).toBeNull()
    expect(screen.getByText(usualNote)).toBeOnTheScreen()
    expect(screen.getByText(averages)).toBeOnTheScreen()
    for (const testID of healthFields) expect(screen.getByTestId(testID)).toBeOnTheScreen()
  })

  it('"Looks right" saves the three and opens the score page; under 18 is still refused', async () => {
    const app = await open()
    await type('birthYear', '2015')
    await type('height', '164')
    await press('onboarding.profile.sex.female')
    await press('onboarding.profile.continue')
    expect(app.path()).toBe('/onboarding/profile')
    await type('birthYear', '1965')
    // A dialog about the age may be open: the question goes with the new number.
    await press('onboarding.profile.continue')
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    expect(app.stored().profile).toEqual({ ...none, birthYear: 1965, sex: 'female', heightCm: 164 })
  })

  it('Skip clears the three only: a saved "Hide my weight numbers" stays', async () => {
    const app = await open({ profile: { ...none, ...three, hideWeight: true } })
    await press('onboarding.profile.skip')
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    expect(app.stored().profile).toEqual({ ...none, hideWeight: true })
  })
})

describe('the agreement stops while a weight is being typed', () => {
  it('heard: the field goes, the weight is never saved, and it does not stop "Looks right"', async () => {
    const app = await open({ agreement: 'granted' })
    await type('height', '164')
    // Too low to save: it would hold the page.
    await type('weight', '3')
    await press('onboarding.profile.continue')
    expect(app.path()).toBe('/onboarding/profile')
    storeMemoryHealthDecision(app.repository, false)
    await app.hearChange()
    expect(screen.queryByTestId('onboarding.profile.weight.group')).toBeNull()
    await press('onboarding.profile.continue')
    await waitFor(() => expect(app.path()).toBe('/onboarding/score'))
    expect(app.stored().profile).toEqual({ ...none, heightCm: 164 })
  })

  it('an open question about the weight closes, and the number does not come back with a new agreement', async () => {
    const app = await open({ agreement: 'granted' })
    await type('weight', '210')
    await press('onboarding.profile.continue')
    await screen.findByTestId('valueCheck.window.confirm')
    storeMemoryHealthDecision(app.repository, false)
    await app.hearChange()
    await waitFor(() => expect(screen.queryByTestId('valueCheck.window.confirm')).toBeNull())
    storeMemoryHealthDecision(app.repository, true)
    await app.hearChange()
    expect(shown('weight')).toBe('')
    expect(app.stored().profile.weightKg).toBeNull()
  })

  it('not heard yet: leaving the field or an answer about wheelchair use saves nothing', async () => {
    const app = await open({ agreement: 'granted' })
    await type('height', '164')
    await type('weight', '72')
    storeMemoryHealthDecision(app.repository, false)
    await press('onboarding.profile.wheelchair.yes')
    await waitFor(() => expect(screen.queryByTestId('onboarding.profile.weight.group')).toBeNull())
    expect(app.stored().profile).toEqual({ ...none, heightCm: 164 })
  })
})

describe('"yes" and then "no" in setup', () => {
  it('clears the weight and wheelchair use given in this setup; the other answers stay', async () => {
    const app = await open({ step: 'consent', profile: full, agreement: 'granted' })
    await sayNo()
    expect(app.path()).toBe('/onboarding/profile')
    expect(app.stored().profile).toEqual({ ...three, weightKg: null, wheelchair: null, hideWeight: true })
  })

  it.each([true, false])("never what the account has (wheelchair use: %s)", async (wheelchair) => {
    const app = await open({ step: 'consent', profile: { ...full, wheelchair: true }, agreement: 'granted', account: { ...three, wheelchair, hideWeight: false } })
    await sayNo()
    expect(app.stored().profile).toEqual({ ...three, weightKg: null, wheelchair, hideWeight: true })
  })
})

describe('a later "yes" in setup', () => {
  const answered = { ...none, ...three }

  it('opens the full page with the three answers, the other two empty and the usual line, then tobacco', async () => {
    const app = await open({ step: 'firstScore', profile: answered })
    await sayYesLater()
    expect(app.path()).toBe('/onboarding/profile')
    expect([shown('birthYear'), shown('height'), shown('weight')]).toEqual(['1965', '164', ''])
    expect(screen.getByTestId('onboarding.profile.sex.preferNotToSay')).toBeSelected()
    for (const answer of ['yes', 'no']) expect(screen.getByTestId(`onboarding.profile.wheelchair.${answer}`)).not.toBeSelected()
    expect(screen.getByText(usualNote)).toBeOnTheScreen()
    for (const field of ['birthYear', 'height', 'weight']) expect(screen.getByTestId(`onboarding.profile.${field}.field`).props.autoFocus).toBeFalsy()
    await type('weight', '72')
    await press('onboarding.profile.wheelchair.no')
    await press('onboarding.profile.continue')
    await waitFor(() => expect(app.path()).toBe('/onboarding/tobacco'))
    expect(app.stored().profile).toEqual({ ...answered, weightKg: 72, wheelchair: false })
  })

  const changeAndSkip = async () => {
    await press('onboarding.profile.sex.female')
    await type('height', '170')
    await type('weight', '72')
    await press('onboarding.profile.wheelchair.yes')
    await press('onboarding.profile.skip')
  }

  it('Skip there keeps the three as they were when the page opened', async () => {
    const app = await open({ step: 'firstScore', profile: { ...answered, hideWeight: true } })
    await sayYesLater()
    await changeAndSkip()
    await waitFor(() => expect(app.path()).toBe('/onboarding/tobacco'))
    expect(app.stored().profile).toEqual({ ...answered, hideWeight: true })
  })

  it('closed there: setup opens the full page again, and Skip still keeps the three', async () => {
    const before = await open({ step: 'firstScore', profile: answered })
    await sayYesLater()
    expect(before.repository.state?.currentStep).toBe('profile')
    await before.view.unmount()
    const app = await show(before.repository, 'profile')
    expect(screen.getByTestId('onboarding.profile.weight.group')).toBeOnTheScreen()
    await changeAndSkip()
    await waitFor(() => expect(app.path()).toBe('/onboarding/tobacco'))
    expect(app.stored().profile).toEqual(answered)
  })

  it('a first visit: Skip clears the page as before', async () => {
    const app = await open({ profile: answered, agreement: 'granted' })
    await press('onboarding.profile.skip')
    await waitFor(() => expect(app.path()).toBe('/onboarding/tobacco'))
    expect(app.stored().profile).toEqual(none)
  })

  it('Back from the full page and "no": the short page again, and nothing about health is kept', async () => {
    const app = await open({ step: 'firstScore', profile: answered })
    await sayYesLater()
    await press('onboarding.profile.wheelchair.yes')
    await press('onboarding.back')
    expect(app.path()).toBe('/onboarding/consent')
    await sayNo()
    expect(app.path()).toBe('/onboarding/profile')
    expect(screen.queryByTestId('onboarding.profile.weight.group')).toBeNull()
    expect(app.stored()).toMatchObject({ profile: answered, isProfileAskedAgain: false })
  })

  it('the swipe or Android Back from the full page opens the agreement, as the Back link does', async () => {
    const app = await open({ step: 'firstScore', profile: answered })
    await sayYesLater()
    await act(async () => router.back())
    expect(app.path()).toBe('/onboarding/consent')
  })
})

it('setup finished without an agreement writes no wheelchair use', async () => {
  const app = await open({ step: 'save', profile: { ...none, ...three, wheelchair: true } })
  await press('onboarding.save.notNow')
  await waitFor(() => expect(app.repository.profile).not.toBeNull())
  expect(app.repository.profile).toMatchObject({ ...three, wheelchair: null })
})
