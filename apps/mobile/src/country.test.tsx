import { act, fireEvent, render as renderView, screen, waitFor, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, Linking } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createAiConsentGate } from './aiConsent'
import { AiConsentScreen, CountryScreen, HealthConsentScreen, PrivacySection } from './components'
import { aiConsentVersionFor, aiLoggingConsentPurpose, appStoreUrls, healthConsentPurpose, healthConsentText, type ConsentMarket } from './consts'
import { createMemoryRepository, type MemoryRepository } from './onboardingTestHarness'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

// The test renderer has no native views, so here findNodeHandle answers the testID: a test then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props?: { testID?: string } } | null) => instance?.props?.testID ?? 'view without a testID' },
    jest.requireActual('react-native'),
  ),
)

// RF-130, part 2: Me → "Your country" (other-screens, "Your country"; the rules are Dr. Fatima's, 22 and 23 Dec 2026). The
// real gate runs here, on a repository in memory.

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const render = (element: ReactElement, language = 'en') =>
  renderView(element, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <SafeAreaProvider initialMetrics={metrics}>
        <I18nextProvider i18n={createI18n({ language })}>{children}</I18nextProvider>
      </SafeAreaProvider>
    ),
  })

type Answer = { version: string; granted?: boolean }
type Phone = { market?: ConsentMarket | null; answers?: readonly Answer[]; floors?: MemoryRepository['floors']; hasAi?: boolean; region?: string }

const createPhone = ({ market = 'uk', answers = [{ version: '0.1-uk' }], floors = {}, hasAi = false, region = 'GB' }: Phone = {}) => {
  const repository = createMemoryRepository()
  repository.market = market
  repository.floors = floors
  answers.forEach(({ version, granted = true }, index) =>
    repository.consents.push({ id: `earlier-${index}`, purpose: healthConsentPurpose, version, granted, recordedAt: `t${index}` }),
  )
  if (hasAi) repository.consents.push({ id: 'ai', purpose: aiLoggingConsentPurpose, version: aiConsentVersionFor('uk'), language: 'en', granted: true, recordedAt: 't9' })
  const onHealthConsentChanged = jest.fn()
  const gate = createAiConsentGate({
    openConsents: async () => repository,
    openSync: async () => null,
    newId: () => 'new',
    now: () => new Date('2026-12-23T10:00:00.000Z'),
    region,
    onHealthConsentChanged,
  })
  return { repository, gate, onHealthConsentChanged }
}

type OpenPhone = ReturnType<typeof createPhone>

const openCountry = async (phone: OpenPhone, language = 'en') => {
  const onDone = jest.fn()
  await render(<CountryScreen gate={phone.gate} onAgreed={onDone} onDone={onDone} />, language)
  await screen.findByTestId('me.country.option.eu')
  return onDone
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))
const watchFocus = () => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  focus.mockClear()
  return focus
}
const pick = (market: ConsentMarket) => press(`me.country.option.${market}`)
const answersOf = ({ repository }: OpenPhone) => repository.consents.map(({ purpose, version, granted }) => ({ purpose, version, granted }))

// Picks the country, says yes to the dialog and waits for the agreement.
const change = async (market: ConsentMarket) => {
  await pick(market)
  await press('me.countryDialog.confirm')
  await screen.findByTestId('snap.healthConsent')
}

afterEach(() => jest.restoreAllMocks())

describe('the window (AppModal)', () => {
  it('is closed, not removed, when the agreement takes the place of the list', async () => {
    const windows = watchWindows()
    await openCountry(createPhone())
    await change('eu')
    expect(screen.queryByTestId('me.country')).toBeNull()
    windows.expectNoneRemovedOpen()
  })
})

describe('the country screen', () => {
  it('shows the six agreement areas, the saved one selected; a tap on it changes nothing', async () => {
    const phone = createPhone({ market: 'jp', answers: [{ version: '0.1-jp' }] })
    const onDone = await openCountry(phone)
    expect(screen.getByTestId('me.country.title')).toHaveTextContent('Your country')
    expect(screen.getByTestId('me.country.body')).toHaveTextContent(/never from your location/)
    expect(screen.getAllByRole('radio').map((row) => [row.props.testID.split('.').at(-1), row.props.accessibilityState.selected])).toEqual([
      ['eu', false], ['uk', false], ['us', false], ['jp', true], ['az', false], ['ww', false],
    ])
    expect(screen.getByTestId('me.country.option.eu')).toHaveTextContent(/European Union, Norway, Iceland, Liechtenstein or Switzerland/)
    await pick('jp')
    await act(async () => undefined)
    expect(screen.queryByTestId('me.countryDialog')).toBeNull()
    expect(onDone).not.toHaveBeenCalled()
    await press('me.country.back')
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('health on: asks first; "Cancel" changes nothing', async () => {
    const phone = createPhone()
    const onDone = await openCountry(phone)
    await pick('eu')
    expect(await screen.findByTestId('me.countryDialog.title')).toHaveTextContent('Change your country?')
    expect(screen.getByTestId('me.countryDialog.body')).toHaveTextContent(
      "The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused.",
    )
    expect(phone.repository.market).toBe('uk')
    await press('me.countryDialog.cancel')
    expect(screen.queryByTestId('me.countryDialog')).toBeNull()
    expect(phone.repository.market).toBe('uk')
    expect(phone.onHealthConsentChanged).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
  })

  const aiLine = () => screen.queryByTestId('me.countryDialog.aiReading')

  it('RF-172: AI reading is on: the window says it turns off too', async () => {
    await openCountry(createPhone({ hasAi: true }))
    await pick('eu')
    expect(await screen.findByTestId('me.countryDialog.aiReading')).toHaveTextContent(
      "AI reading will turn off too. We'll ask you again the next time you use it.",
    )
  })

  it.each<[string, Phone]>([
    ['AI reading was never turned on', {}],
    // From the UK to the EU, both health agreements answered, then on to Japan.
    ['it is off already, since an earlier change', { hasAi: true, market: 'eu', answers: [{ version: '0.1-uk' }, { version: '0.1-eu' }] }],
    ['health information is paused', { hasAi: true, market: 'eu' }],
  ])('RF-172: no line about AI reading when %s', async (_name, state) => {
    await openCountry(createPhone(state))
    await pick('jp')
    await screen.findByTestId('me.countryDialog.title')
    expect(aiLine()).toBeNull()
  })

  it.each([
    ['a "no"', { answers: [{ version: '0.1-uk', granted: false }] }],
    ['no answer', { answers: [] }],
  ])('after %s: saved at once, no dialog, no agreement', async (_name, state) => {
    const phone = createPhone(state)
    const before = answersOf(phone)
    const onDone = await openCountry(phone)
    await pick('eu')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(phone.repository.market).toBe('eu')
    expect(answersOf(phone)).toEqual(before)
    expect(screen.queryByTestId('snap.healthConsent')).toBeNull()
    // Turning it on later shows the new country's agreement, with no line about the change.
    expect(await phone.gate.healthText()).toEqual({ market: 'eu', needsAppUpdate: false, reason: null })
  })

  it('no country saved yet: none is selected', async () => {
    await openCountry(createPhone({ market: null, answers: [] }))
    expect(screen.getAllByRole('radio').filter((row) => row.props.accessibilityState.selected)).toEqual([])
  })

  it('cannot be read: a message and "Try again"', async () => {
    const phone = createPhone()
    const read = phone.repository.healthConsentFacts
    phone.repository.healthConsentFacts = async () => {
      throw new Error('locked')
    }
    await render(<CountryScreen gate={phone.gate} onAgreed={jest.fn()} onDone={jest.fn()} />)
    expect(await screen.findByTestId('me.country.state.error')).toBeOnTheScreen()
    phone.repository.healthConsentFacts = read
    await press('me.country.tryAgain')
    expect(await screen.findByTestId('me.country.option.uk')).toBeOnTheScreen()
  })

  it('cannot be saved: the dialog stays with a line, nothing has changed, and the next try works', async () => {
    const phone = createPhone()
    const save = phone.repository.saveConsentMarket
    phone.repository.saveConsentMarket = async () => {
      throw new Error('disk full')
    }
    const onDone = await openCountry(phone)
    await pick('eu')
    await press('me.countryDialog.confirm')
    expect(await screen.findByTestId('me.countryDialog.saveError')).toHaveTextContent(/That wasn't saved/)
    expect(phone.repository.market).toBe('uk')
    expect(phone.onHealthConsentChanged).not.toHaveBeenCalled()
    phone.repository.saveConsentMarket = save
    await press('me.countryDialog.confirm')
    expect(await screen.findByTestId('snap.healthConsent')).toBeOnTheScreen()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('cannot be saved without a dialog: the line is under the row', async () => {
    const phone = createPhone({ answers: [] })
    phone.repository.saveConsentMarket = async () => {
      throw new Error('disk full')
    }
    const onDone = await openCountry(phone)
    await pick('eu')
    expect(await screen.findByTestId('me.country.saveError')).toBeOnTheScreen()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('Back while it is being saved leaves once', async () => {
    const phone = createPhone({ answers: [] })
    let finish: () => void = () => undefined
    const held = new Promise<void>((resolve) => (finish = resolve))
    phone.repository.saveConsentMarket = () => held
    const onDone = await openCountry(phone)
    await pick('eu')
    await press('me.country.back')
    await act(async () => finish())
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('the agreement of the new country', () => {
  it('opens at once with the reason and what "no" does, the box empty; "Agree" turns health on there', async () => {
    const phone = createPhone({ hasAi: true })
    const focus = watchFocus()
    const onDone = await openCountry(phone)
    await change('eu')
    expect(phone.repository.market).toBe('eu')
    expect(phone.onHealthConsentChanged).toHaveBeenCalledTimes(1)
    expect(await phone.repository.hasHealthConsent()).toBe(false)
    expect(await phone.gate.status()).toBe('needed')
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('snap.healthConsent.countryChanged')).toHaveTextContent(
      "You changed your country, so we're asking you again. Until you agree, your score is paused.",
    )
    expect(screen.getByTestId('snap.healthConsent.countryDeclineNote')).toHaveTextContent(
      "“Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen.",
    )
    expect(screen.getByTestId('snap.healthConsent.checkbox')).not.toBeChecked()

    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(answersOf(phone).at(-1)).toEqual({ purpose: healthConsentPurpose, version: '0.1-eu', granted: true })
    expect(await phone.repository.hasHealthConsent()).toBe(true)
    // The AI reading "yes" was for the old country (RF-172): it is asked at the next use, not here.
    expect(await phone.gate.status()).toBe('countryChanged')
  })

  it('"Continue without agreeing" turns health information and AI reading off', async () => {
    const phone = createPhone({ hasAi: true })
    const onDone = await openCountry(phone)
    await change('eu')
    await press('snap.healthConsent.decline')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(answersOf(phone).slice(2)).toEqual([
      { purpose: healthConsentPurpose, version: '0.1-eu', granted: false },
      { purpose: aiLoggingConsentPurpose, version: aiConsentVersionFor('uk'), granted: false },
    ])
    expect((await phone.gate.healthSetting()).state).toBe('declined')
  })

  it('✕ stores no answer; the agreement opened later, also after a restart, still says why', async () => {
    const phone = createPhone({ hasAi: true })
    const before = answersOf(phone)
    const onDone = await openCountry(phone)
    await change('eu')
    await press('snap.healthConsent.close')
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(answersOf(phone)).toEqual(before)
    expect(await phone.gate.healthSetting()).toEqual({ state: 'askAgain', country: 'eu' })
    await screen.unmount()

    await render(<HealthConsentScreen gate={phone.gate} onAgreed={jest.fn()} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.healthConsent.countryChanged')).toBeOnTheScreen()
  })

  it.each(['az', 'ja'] as const)('%s: the note names the button word for word', async (language) => {
    await openCountry(createPhone(), language)
    await change('eu')
    const label = createI18n({ language }).t('onboarding.consent.notNow')
    expect(screen.getByTestId('snap.healthConsent.decline')).toHaveTextContent(label)
    expect(screen.getByTestId('snap.healthConsent.countryDeclineNote')).toHaveTextContent(new RegExp(label))
  })

  it('this app is too old for the text there: "Update the app"; the country stays saved', async () => {
    const phone = createPhone({ floors: { eu: 1 } })
    const before = answersOf(phone)
    const onDone = await openCountry(phone)
    await pick('eu')
    await press('me.countryDialog.confirm')
    expect(await screen.findByTestId('snap.healthConsent.updateApp')).toBeOnTheScreen()
    await press('snap.healthConsent.updateApp.close')
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(phone.repository.market).toBe('eu')
    expect(answersOf(phone)).toEqual(before)
  })
})

describe('a "no" that cannot be saved', () => {
  const failRecording = ({ repository }: OpenPhone) => {
    const record = repository.recordHealthDecision
    repository.recordHealthDecision = async () => {
      throw new Error('disk full')
    }
    return () => {
      repository.recordHealthDecision = record
    }
  }
  const changeBack = async (phone: OpenPhone) => {
    await screen.unmount()
    const onDone = await openCountry(phone)
    await pick('uk')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  }

  it.each([
    ['the health agreement', HealthConsentScreen],
    ['"turn on AI reading"', AiConsentScreen],
  ])('%s stays open and says so, without "nothing was connected"; the next try stores it, and changing back keeps it off', async (_name, Screen) => {
    const phone = createPhone()
    phone.repository.market = 'eu'
    const repair = failRecording(phone)
    const onDone = jest.fn()
    await render(<Screen gate={phone.gate} onAgreed={jest.fn()} onDone={onDone} />)
    await press('snap.healthConsent.decline')
    expect(await screen.findByTestId('snap.healthConsent.saveError')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(onDone).not.toHaveBeenCalled()

    repair()
    await press('snap.healthConsent.decline')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    await changeBack(phone)
    expect(await phone.gate.healthSetting()).toMatchObject({ state: 'declined', country: 'uk' })
  })

  it('closed with ✕ instead: nothing is stored, so changing back makes the old "yes" count, and Me says On', async () => {
    const phone = createPhone()
    const repair = failRecording(phone)
    const onDone = await openCountry(phone)
    await change('eu')
    await press('snap.healthConsent.decline')
    await screen.findByTestId('snap.healthConsent.saveError')
    await press('snap.healthConsent.close')
    expect(onDone).toHaveBeenCalledTimes(1)
    expect((await phone.gate.healthSetting()).state).toBe('askAgain')
    repair()
    await changeBack(phone)
    expect((await phone.gate.healthSetting()).state).toBe('granted')
  })

  it.each([
    ['the health agreement', HealthConsentScreen],
    ['"turn on AI reading"', AiConsentScreen],
  ])('%s: the country changed while it was open: the new agreement is shown, with an empty box', async (_name, Screen) => {
    const phone = createPhone({ answers: [] })
    await render(<Screen gate={phone.gate} onAgreed={jest.fn()} onDone={jest.fn()} />)
    await press('snap.healthConsent.checkbox')
    phone.repository.market = 'eu'
    await press('snap.healthConsent.decline')
    expect(await screen.findByTestId('snap.healthConsent.saveError')).toBeOnTheScreen()
    await waitFor(() => expect(screen.getByTestId('snap.healthConsent.checkbox')).not.toBeChecked())
    await press('snap.healthConsent.decline')
    await waitFor(() => expect(answersOf(phone)).toEqual([{ purpose: healthConsentPurpose, version: '0.1-eu', granted: false }]))
  })

  it('a new tap clears the line, and a failed "yes" keeps its own', async () => {
    const phone = createPhone({ answers: [] })
    failRecording(phone)
    await render(<HealthConsentScreen gate={phone.gate} onAgreed={jest.fn()} onDone={jest.fn()} />)
    await press('snap.healthConsent.decline')
    await screen.findByTestId('snap.healthConsent.saveError')
    await press('snap.healthConsent.agree')
    expect(screen.queryByTestId('snap.healthConsent.saveError')).toBeNull()
    expect(screen.getByTestId('snap.healthConsent.tickBoxError')).toBeOnTheScreen()
    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
    expect(await screen.findByTestId('snap.healthConsent.saveError')).toHaveTextContent(/nothing was connected/)
  })
})

describe('"turn on AI reading" while health information is paused', () => {
  const agree = async (phone: OpenPhone) => {
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={phone.gate} onDone={onDone} />)
    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
    return onDone
  }

  it('back in the country of the AI "yes": it counts again with the health agreement, and nothing more is asked', async () => {
    const phone = createPhone({ hasAi: true, answers: [{ version: '0.1-eu' }] })
    const onDone = await agree(phone)
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(await phone.gate.status()).toBe('granted')
  })

  it('RF-172: the AI "yes" is for another country: the AI agreement follows, says why, and "Agree" stores it for the new one', async () => {
    const phone = createPhone({ hasAi: true })
    phone.repository.market = 'eu'
    const onDone = await agree(phone)
    expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toHaveTextContent(
      "You changed your country, so we're asking you again. Until you agree, AI reading is off.",
    )
    expect(screen.queryByTestId('snap.aiConsent.changed')).toBeNull()
    expect(onDone).not.toHaveBeenCalled()
    await press('snap.aiConsent.agree')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(phone.repository.consents.at(-1)).toMatchObject({ purpose: aiLoggingConsentPurpose, version: aiConsentVersionFor('eu'), language: 'en', granted: true })
    expect(await phone.gate.status()).toBe('granted')
  })

  it('RF-172: another country is saved while the AI agreement is open: nothing is stored, and the new country\'s is shown with an empty box', async () => {
    const phone = createPhone({ market: 'az', answers: [{ version: '0.1-az' }] })
    await render(<AiConsentScreen gate={phone.gate} onDone={jest.fn()} />)
    await press('snap.aiConsent.checkbox')
    phone.repository.market = 'jp'
    phone.repository.consents.push({ id: 'other-phone', purpose: healthConsentPurpose, version: '0.1-jp', granted: true, recordedAt: 't8' })
    await press('snap.aiConsent.agree')
    // Japan shows a statement, not a box.
    expect(await screen.findByTestId('snap.aiConsent.statement')).toBeOnTheScreen()
    expect(screen.getByTestId('snap.aiConsent.saveError')).toBeOnTheScreen()
    expect(answersOf(phone).filter(({ purpose }) => purpose === aiLoggingConsentPurpose)).toEqual([])
  })

  it('RF-172: an older AI "yes" and another country saved while the AI agreement is open: it then says the country changed', async () => {
    const phone = createPhone({ market: 'uk', answers: [{ version: '0.1-uk' }] })
    phone.repository.consents.push({ id: 'old-form', purpose: aiLoggingConsentPurpose, version: '0.2-en', granted: true, recordedAt: 't2' })
    await render(<AiConsentScreen gate={phone.gate} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.aiConsent.changed')).toBeOnTheScreen()
    phone.repository.market = 'jp'
    phone.repository.consents.push(
      { id: 'other-phone-ai', purpose: aiLoggingConsentPurpose, version: aiConsentVersionFor('uk'), language: 'en', granted: true, recordedAt: 't7' },
      { id: 'other-phone', purpose: healthConsentPurpose, version: '0.1-jp', granted: true, recordedAt: 't8' },
    )
    await press('snap.aiConsent.agree')
    expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toBeOnTheScreen()
    expect(screen.queryByTestId('snap.aiConsent.changed')).toBeNull()
    expect(screen.getByTestId('snap.aiConsent.saveError')).toBeOnTheScreen()
  })

  it('it cannot be read: the AI screen is shown', async () => {
    const phone = createPhone({ hasAi: true })
    phone.repository.market = 'eu'
    phone.gate.status = async () => {
      throw new Error('locked')
    }
    const onDone = await agree(phone)
    expect(await screen.findByTestId('snap.aiConsent')).toBeOnTheScreen()
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('changing back: the latest answer decides', () => {
  const changeAnd = async (phone: OpenPhone, button: 'agree' | 'decline' | 'close') => {
    await openCountry(phone)
    await change('eu')
    if (button === 'agree') await press('snap.healthConsent.checkbox')
    await press(`snap.healthConsent.${button}`)
    await act(async () => undefined)
    await screen.unmount()
  }

  it('nothing was answered in between: the old "yes" counts again, with no question', async () => {
    const phone = createPhone()
    await changeAnd(phone, 'close')
    const onDone = await openCountry(phone)
    await pick('uk')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(await phone.repository.hasHealthConsent()).toBe(true)
    expect(phone.repository.consents).toHaveLength(1)
  })

  it('after a "yes" in between: it asks again', async () => {
    const phone = createPhone()
    await changeAnd(phone, 'agree')
    await openCountry(phone)
    await change('uk')
    expect(await phone.repository.hasHealthConsent()).toBe(false)
  })

  it('after a "no" in between: health stays off', async () => {
    const phone = createPhone()
    await changeAnd(phone, 'decline')
    const onDone = await openCountry(phone)
    await pick('uk')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(await phone.gate.healthSetting()).toMatchObject({ state: 'declined', country: 'uk' })
  })

  it('the old "yes" is to a version that is no longer accepted: it asks again, without "You changed your country"', async () => {
    const phone = createPhone({ floors: { uk: 1 } })
    phone.repository.market = 'eu'
    jest.replaceProperty(healthConsentText, 'uk', { major: 1, minor: 0 })
    await openCountry(phone)
    await change('uk')
    expect(screen.queryByTestId('snap.healthConsent.countryChanged')).toBeNull()
    expect(await phone.repository.hasHealthConsent()).toBe(false)
  })
})

describe('when the screen says "You changed your country"', () => {
  const open = async (phone: OpenPhone) => {
    await render(<HealthConsentScreen gate={phone.gate} onAgreed={jest.fn()} onDone={jest.fn()} />)
    await screen.findByTestId('snap.healthConsent')
    return screen.queryByTestId('snap.healthConsent.countryChanged') !== null
  }

  it('on a second phone too, whose sync brought the new country', async () => {
    const phone = createPhone()
    phone.repository.market = 'jp'
    expect(await open(phone)).toBe(true)
  })

  it('from "turn on AI reading" too', async () => {
    await render(<AiConsentScreen gate={createPhone({ market: 'jp' }).gate} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.healthConsent.countryChanged')).toBeOnTheScreen()
  })

  it('RF-156: "turn on AI reading" says when the agreement changed for another reason', async () => {
    await render(<AiConsentScreen gate={createPhone({ market: null, answers: [{ version: '2026-11-29-eu' }] }).gate} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.healthConsent.changed')).toBeOnTheScreen()
  })

  it.each<[string, Phone]>([
    ['an old "yes" without a saved country', { market: null, answers: [{ version: '2026-11-29-eu' }] }],
    ['no answer', { answers: [] }],
    ['a "no" for another country', { market: 'jp', answers: [{ version: '0.1-uk', granted: false }] }],
  ])('not for %s', async (_name, state) => {
    expect(await open(createPhone(state))).toBe(false)
  })
})

it('`ww` from the old `-default` answer is no choice until an agreement is answered once (Hirao, 23 Dec 2026)', async () => {
  const phone = createPhone({ market: 'ww', answers: [{ version: '2026-11-29-default' }] })
  const label = () => screen.getByTestId('snap.healthConsent.checkbox')
  await openCountry(phone)
  expect(screen.getByTestId('me.country.option.ww').props.accessibilityState).toEqual({ selected: false })
  await change('ww')
  // The region's agreement: the UK.
  expect(await phone.gate.healthText()).toMatchObject({ market: 'uk', reason: 'textChanged' })
  await fireEvent.press(label())
  await press('snap.healthConsent.agree')
  await waitFor(() => expect(answersOf(phone).at(-1)).toMatchObject({ version: '0.1-uk', granted: true }))
  await screen.unmount()

  await openCountry(phone)
  await change('ww')
  expect(await phone.gate.healthText()).toMatchObject({ market: 'ww', reason: 'countryChanged' })
  await fireEvent.press(label())
  await press('snap.healthConsent.agree')
  await waitFor(() => expect(answersOf(phone).at(-1)).toMatchObject({ version: '0.1-ww', granted: true }))
})

describe('AI reading in Me after a country change (RF-172)', () => {
  it('shows Off, and the health window no longer says that AI reading turns off', async () => {
    const phone = createPhone({ hasAi: true, market: 'eu', answers: [{ version: '0.1-uk' }, { version: '0.1-eu' }] })
    await render(
      <PrivacySection gate={phone.gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={jest.fn()} onOpenCountry={jest.fn()} focusCountryRequest={0} reloadKey={0} exportMyData={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />,
    )
    expect(within(await screen.findByTestId('me.privacy.aiReading')).getByText('Off')).toBeOnTheScreen()
    await press('me.privacy.healthData')
    await screen.findByTestId('me.healthOff.confirm')
    expect(screen.queryByTestId('me.healthOff.aiLine')).toBeNull()
  })
})

describe('AI reading in Me while health is paused (RF-170)', () => {
  const renderMe = async (phone: OpenPhone) => {
    const onTurnOnAiReading = jest.fn()
    await render(
      <PrivacySection gate={phone.gate} onTurnOnAiReading={onTurnOnAiReading} onTurnOnHealthData={jest.fn()} onOpenCountry={jest.fn()} focusCountryRequest={0} reloadKey={0} exportMyData={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />,
    )
    await screen.findByTestId('me.privacy.aiReading')
    return onTurnOnAiReading
  }
  const tooOld: Phone = { hasAi: true, market: 'uk', floors: { uk: 1 } }

  it.each<[string, Phone, string]>([
    ['the agreement waits for an answer', { hasAi: true, market: 'uk', answers: [{ version: '0.1-uk' }, { version: '0.1-eu' }] }, 'AI reading is paused too. If you agree to the health agreement, it turns on again.'],
    // The newer app may ask about AI reading again, so nothing is promised.
    ['this app is too old for the agreement', tooOld, 'AI reading is paused too.'],
    ['the same, with no country saved', { ...tooOld, market: null }, 'AI reading is paused too.'],
  ])('%s: "Paused" with its line, read as a button; a tap opens the agreement and turns nothing off', async (_name, state, line) => {
    const onTurnOnAiReading = await renderMe(createPhone(state))
    expect(screen.getByTestId('me.privacy.healthData.paused')).toBeOnTheScreen()
    expect(screen.getByTestId('me.privacy.aiReading.paused')).toHaveTextContent('Paused')
    expect(screen.getByTestId('me.privacy.aiReading.pausedLine')).toHaveTextContent(line, { exact: true })
    const row = screen.getByTestId('me.privacy.aiReading')
    expect(row.props.accessibilityRole).toBe('button')
    expect(row.props.accessibilityValue).toEqual({ text: 'Paused' })
    await fireEvent.press(row)
    expect(onTurnOnAiReading).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('me.aiOff')).toBeNull()
  })

  it.each<[string, Phone]>([
    ['the country changed', { hasAi: true, market: 'eu' }],
    ['no "yes" to AI reading is kept', { market: 'uk', answers: [{ version: '0.1-eu' }] }],
  ])('%s: "Off", without the line', async (_name, state) => {
    await renderMe(createPhone(state))
    expect(screen.getByTestId('me.privacy.healthData.paused')).toBeOnTheScreen()
    expect(screen.getByTestId('me.privacy.aiReading.off')).toHaveTextContent('Off')
    expect(screen.queryByTestId('me.privacy.aiReading.pausedLine')).toBeNull()
  })

  it('this app is too old: turning health off still works, and it ends the kept "yes" too', async () => {
    const phone = createPhone(tooOld)
    await renderMe(phone)
    await press('me.privacy.healthData')
    expect(await screen.findByTestId('me.healthOff.aiLine')).toBeOnTheScreen()
    await press('me.healthOff.confirm')
    expect(await screen.findByTestId('me.privacy.aiReading.off')).toBeOnTheScreen()
    expect(screen.getByTestId('me.privacy.healthData.off')).toBeOnTheScreen()
    expect(answersOf(phone).at(-1)).toEqual({ purpose: aiLoggingConsentPurpose, version: aiConsentVersionFor('uk'), granted: false })
  })

  it('this app is too old: right after turning health off, the line never promises that AI reading comes back', async () => {
    const phone = createPhone(tooOld)
    const first = await phone.gate.readingState()
    const readingState = jest.fn(() => new Promise<typeof first>(() => undefined))
    readingState.mockResolvedValueOnce(first).mockResolvedValueOnce(first)
    await renderMe({ ...phone, gate: { ...phone.gate, readingState } })
    await press('me.privacy.healthData')
    await press('me.healthOff.confirm')
    expect(await screen.findByTestId('me.privacy.healthData.off')).toBeOnTheScreen()
    expect(screen.getByTestId('me.privacy.aiReading.pausedLine')).toHaveTextContent('AI reading is paused too.', { exact: true })
  })

  it('this app is too old and the "yes" was for another country: "Off", and the health window has no AI line', async () => {
    await renderMe(createPhone({ hasAi: true, market: 'eu', floors: { eu: 1 } }))
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeOnTheScreen()
    await press('me.privacy.healthData')
    await screen.findByTestId('me.healthOff.confirm')
    expect(screen.queryByTestId('me.healthOff.aiLine')).toBeNull()
  })

  it('"Agree and continue" there turns it on again without an AI question; "Continue without agreeing" ends it', async () => {
    const state: Phone = { hasAi: true, market: 'uk', answers: [{ version: '0.1-uk' }, { version: '0.1-eu' }] }
    const agreeing = createPhone(state)
    const onDone = jest.fn()
    const view = await render(<AiConsentScreen gate={agreeing.gate} onDone={onDone} />)
    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(await agreeing.gate.readingState()).toBe('on')
    await view.unmount()

    const declining = createPhone(state)
    await render(<AiConsentScreen gate={declining.gate} onDone={onDone} />)
    await press('snap.healthConsent.decline')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(2))
    expect(await declining.gate.readingState()).toBe('off')
  })
})

describe('the rows in Me', () => {
  const openMe = async (phone: OpenPhone, focusCountryRequest = 0) => {
    const onOpenCountry = jest.fn()
    const section = (request: number) => (
      <PrivacySection
        gate={phone.gate}
        onTurnOnAiReading={jest.fn()}
        onTurnOnHealthData={jest.fn()}
        onOpenCountry={onOpenCountry}
        focusCountryRequest={request}
        reloadKey={0}
        exportMyData={jest.fn()}
        onDeleteHealth={jest.fn()}
        onDeleteAccount={jest.fn()}
      />
    )
    const view = await render(section(focusCountryRequest))
    await screen.findByTestId('me.privacy.country')
    return { onOpenCountry, comeBack: () => view.rerender(section(focusCountryRequest + 1)) }
  }

  it('"Your country" shows the saved choice, after AI reading, and opens the screen', async () => {
    const { onOpenCountry } = await openMe(createPhone({ market: 'jp', answers: [] }))
    const row = screen.getByTestId('me.privacy.country')
    expect(within(row).getByText('Japan')).toBeOnTheScreen()
    expect(row.props.accessibilityValue).toEqual({ text: 'Japan' })
    const tree = JSON.stringify(screen.toJSON())
    expect(tree.indexOf('"me.privacy.country"')).toBeGreaterThan(tree.indexOf('"me.privacy.aiReading"'))
    await fireEvent.press(row)
    expect(onOpenCountry).toHaveBeenCalledTimes(1)
  })

  it.each<[string, Phone]>([
    ['no country is saved', { market: null, answers: [] }],
    ['`ww` was only migrated', { market: 'ww', answers: [{ version: '2026-11-29-default' }] }],
  ])('%s: no line under it', async (_name, state) => {
    await openMe(createPhone(state))
    expect(screen.queryByText(/Another country/)).toBeNull()
    expect(screen.getByTestId('me.privacy.country').props.accessibilityValue?.text).toBeUndefined()
  })

  it('gets focus after the country screen, not before', async () => {
    const focus = watchFocus()
    const { comeBack } = await openMe(createPhone())
    await act(async () => void (await new Promise((resolve) => requestAnimationFrame(resolve))))
    expect(focus).not.toHaveBeenCalled()
    await comeBack()
    await waitFor(() => expect(focus.mock.calls).toEqual([['me.privacy.country']]))
  })

  it('this app is too old: the line says to update first; no link without a store page', async () => {
    await openMe(createPhone({ floors: { uk: 1 } }))
    expect(screen.getByTestId('me.privacy.healthData.pausedLine')).toHaveTextContent(
      'Your score is paused. Update the app first, then answer the health agreement.',
    )
    expect(screen.queryByTestId('me.privacy.healthData.openStore')).toBeNull()
    expect(screen.queryByTestId('me.privacy.healthData.readAgreement')).toBeNull()
  })

  it('with a store page the link opens it', async () => {
    jest.replaceProperty(appStoreUrls, 'ios', 'https://apps.apple.com/app/id1')
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue()
    await openMe(createPhone({ floors: { uk: 1 } }))
    expect(screen.getByTestId('me.privacy.healthData.openStore')).toHaveTextContent('Open App Store')
    await press('me.privacy.healthData.openStore')
    expect(openUrl).toHaveBeenCalledWith('https://apps.apple.com/app/id1')
  })
})
