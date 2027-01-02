import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library'
import { Linking, StyleSheet } from 'react-native'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createI18n } from '@tothe100/core-i18n'
import { render } from '@testing-library/react-native'
import { useState, type ReactElement } from 'react'
import { createAiConsentGate } from './aiConsent'
import { AiConsentScreen, AppText, ConfirmDialog, HealthConsentScreen, PrivacySection } from './components'
import { appStoreUrls, healthConsentPurpose, healthConsentText, type ConsentMarket } from './consts'
import { hasNewerHealthGrant } from './healthConsent'
import { createHealthConsentChanges } from './healthConsentChanges'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter, createFakeServices, createMemoryRepository, createRouteMap, type MemoryRepository } from './onboardingTestHarness'

// RF-130, first part: this app's health-data text is older than the server accepts ("Update the app", family.md 12.3), and
// the paused health row in Me (other-screens, "Your country" 6).

const title = 'Update the app to keep using your score'
const body =
  "The health agreement has changed, and this version of the app can't show the new one. Until you update, your score is paused. What you've already saved is kept."

type Stored = { version?: string; granted?: boolean; market?: ConsentMarket | null; floors?: MemoryRepository['floors']; hasAi?: boolean }

const createStored = ({ version, granted = true, market = 'uk', floors = { uk: 1 }, hasAi = false }: Stored, step = 'consent') => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  repository.market = version ? market : null
  repository.floors = floors
  if (version) repository.consents.push({ id: 'earlier', purpose: healthConsentPurpose, version, granted, recordedAt: 't0' })
  if (hasAi) repository.consents.push({ id: 'ai', purpose: 'aiLogging', version: '0.3-uk', language: 'en', granted: true, recordedAt: 't1' })
  return repository
}

const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id))
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('RF-156: onboarding screen 3 asks again', () => {
  const open = async (stored: Stored, language = 'en') => {
    const repository = createStored({ floors: {}, ...stored })
    const changes = createHealthConsentChanges()
    await renderRouter(createRouteMap(repository, createFakeServices({ region: 'GB' }), language, { onHealthConsentChanged: changes.subscribe }), { initialUrl: '/onboarding' })
    await screen.findByTestId('onboarding.consent')
    return { repository, changes }
  }
  const lines = () => ['countryChanged', 'changed'].filter((id) => screen.queryByTestId(`onboarding.consent.${id}`) !== null)

  it('the country changed: it says so before the agreement, and not that the agreement changed', async () => {
    const { repository } = await open({ version: '0.1-eu' })
    expect(await screen.findByTestId('onboarding.consent.countryChanged')).toHaveTextContent(
      "You changed your country, so we're asking you again. Until you agree, your score is paused.",
    )
    expect(lines()).toEqual(['countryChanged'])
    expect(screen.getByTestId('onboarding.consent.healthDataCheckbox')).not.toBeChecked()
    const tree = JSON.stringify(screen.toJSON())
    expect(tree.indexOf('onboarding.consent.countryChanged')).toBeLessThan(tree.indexOf('onboarding.consent.healthDataCheckbox'))

    await press('onboarding.consent.notNow')
    await screen.findByTestId('onboarding.consent.state.noConsent')
    expect(lines()).toEqual([])
    expect(repository.consents.at(-1)).toMatchObject({ version: '0.1-uk', granted: false })
  })

  it('the agreement changed: it says that', async () => {
    jest.replaceProperty(healthConsentText, 'uk', { major: 1, minor: 0 })
    await open({ version: '0.1-uk' })
    expect(await screen.findByTestId('onboarding.consent.changed')).toHaveTextContent(
      "This agreement has changed, so we're asking you again. Until you agree, your score is paused.",
    )
    expect(lines()).toEqual(['changed'])
  })

  it('the country change arrives while the screen is open', async () => {
    const { repository, changes } = await open({ version: '0.1-uk' })
    expect(lines()).toEqual([])
    repository.market = 'jp'
    await act(async () => changes.notify())
    await waitFor(() => expect(lines()).toEqual(['countryChanged']))
  })

  it.each<[string, Stored]>([
    ['no answer', {}],
    ['a "no"', { version: '0.1-uk', granted: false }],
    ['a "no" for another country', { version: '0.1-eu', granted: false }],
    ['a "yes" that counts', { version: '0.1-uk' }],
  ])('with %s: no line', async (_name, stored) => {
    await open(stored)
    expect(await screen.findByTestId('onboarding.consent.healthDataCheckbox')).toBeOnTheScreen()
    expect(lines()).toEqual([])
  })
})

describe('onboarding screen 3', () => {
  const open = async (stored: Stored = {}, step = 'consent') => {
    const repository = createStored(stored, step)
    const adapter = createFakeHealthAdapter()
    const changes = createHealthConsentChanges()
    const view = await renderRouter(
      createRouteMap(repository, createFakeServices({ healthAdapter: adapter, region: 'GB' }), 'en', { onHealthConsentChanged: changes.subscribe }),
      { initialUrl: '/onboarding' },
    )
    return { repository, adapter, changes, view }
  }

  const expectUpdateOnly = () => {
    expect(screen.getByTestId('onboarding.consent.state.updateApp.title')).toHaveTextContent(title)
    expect(screen.getByTestId('onboarding.consent.state.updateApp.body')).toHaveTextContent(body)
    for (const id of ['healthDataCheckbox', 'connectHealth', 'notNow', 'readMore']) expect(screen.queryByTestId(`onboarding.consent.${id}`)).toBeNull()
  }

  it.each([
    ['an old "yes"', { version: '0.1-uk' }],
    ['no answer', {}],
    ['a "no"', { version: '0.1-uk', granted: false }],
  ] as const)('with %s: only the update text; "Continue" stores no answer and no health question follows', async (_name, stored) => {
    const { repository, adapter } = await open(stored)
    await screen.findByTestId('onboarding.consent.state.updateApp')
    expectUpdateOnly()
    const before = [...repository.consents]

    await press('onboarding.consent.continue')
    await screen.findByTestId('onboarding.profile')
    expect(screen.queryByTestId('onboarding.consent.state.noConsent')).toBeNull()
    await press('onboarding.profile.skip')

    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.tobacco')).toBeNull()
    expect(repository.consents).toEqual(before)
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('no answer, started again on a health question: it is left out', async () => {
    await open({}, 'alcohol')
    expect(await screen.findByTestId('onboarding.firstScore.state.noConsent')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.alcohol')).toBeNull()
  })

  it.each([
    ['no answer', {}],
    ['an old "yes"', { version: '0.1-uk' }],
  ] as const)('%s, "Continue", then the app is updated: screen 3 asks before any health question', async (_name, stored) => {
    const { repository, view } = await open(stored)
    await fireEvent.press(await screen.findByTestId('onboarding.consent.continue'))
    await screen.findByTestId('onboarding.profile')
    await waitFor(() => expect(repository.state?.currentStep).toBe('profile'))
    await view.unmount()

    jest.replaceProperty(healthConsentText, 'uk', { major: 1, minor: 0 })
    await renderRouter(createRouteMap(repository, createFakeServices({ region: 'GB' }), 'en'), { initialUrl: '/onboarding' })
    expect(await screen.findByTestId('onboarding.consent.healthDataCheckbox')).not.toBeChecked()
    expect(screen.queryByTestId('onboarding.profile')).toBeNull()
  })

  it('the new version is required just before "Connect": the "yes" is not stored, Health stays closed, and the screen says why', async () => {
    const { repository, adapter } = await open({ floors: {} })
    await fireEvent.press(await screen.findByTestId('onboarding.consent.healthDataCheckbox'))
    repository.floors = { uk: 1 }
    await press('onboarding.consent.connectHealth')

    expect(await screen.findByTestId('onboarding.consent.state.updateApp')).toBeOnTheScreen()
    expect(repository.consents).toEqual([])
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('the new version is required while the Health permission is open: no health question follows', async () => {
    const { repository, adapter, changes } = await open({ floors: {} })
    let answerPermission: () => void = () => undefined
    ;(adapter.requestPermissions as jest.Mock).mockImplementation(
      () => new Promise((resolve) => (answerPermission = () => resolve({ state: 'granted', canRequest: false, grantedDataTypes: ['steps'] }))),
    )
    await fireEvent.press(await screen.findByTestId('onboarding.consent.healthDataCheckbox'))
    await press('onboarding.consent.connectHealth')
    await waitFor(() => expect(adapter.requestPermissions).toHaveBeenCalled())
    repository.floors = { uk: 1 }
    await act(async () => changes.notify())
    await act(async () => answerPermission())

    expect(screen.getByTestId('onboarding.consent.state.updateApp')).toBeOnTheScreen()
    expect(screen.queryByTestId('onboarding.profile')).toBeNull()
  })

  it.each([
    ['1.0-uk', { uk: 1 }],
    ['1.0-uk', {}],
    ['0.2-uk', {}],
  ])('a "yes" from a newer app (%s, required: %j) counts here, and "Connect" does not put this app\'s old text over it', async (version, floors) => {
    const { repository, adapter } = await open({ version, floors })
    expect(await screen.findByTestId('onboarding.consent.healthDataCheckbox')).toBeChecked()
    await press('onboarding.consent.connectHealth')
    await screen.findByTestId('onboarding.profile')
    expect(adapter.requestPermissions).toHaveBeenCalled()
    expect(repository.consents.map((consent) => consent.version)).toEqual([version])
  })

  it('"Continue without agreeing" is stored over a newer "yes" too', async () => {
    const { repository } = await open({ version: '1.0-uk', floors: {} })
    await fireEvent.press(await screen.findByTestId('onboarding.consent.notNow'))
    await screen.findByTestId('onboarding.consent.state.noConsent')
    expect(repository.consents.at(-1)).toMatchObject({ granted: false })
  })

  it('without a store page (team builds) "Continue" is the only button; with one, the store comes first', async () => {
    await open()
    await screen.findByTestId('onboarding.consent.state.updateApp')
    expect(screen.queryByTestId('onboarding.consent.state.updateApp.open')).toBeNull()
    expect(screen.getByTestId('onboarding.consent.continue')).toBeOnTheScreen()
  })

  it('with a store page: opens this phone\'s store, and "Continue" is still there', async () => {
    jest.replaceProperty(appStoreUrls, 'ios', 'https://apps.apple.com/app/id1')
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue()
    await open()
    const button = await screen.findByTestId('onboarding.consent.state.updateApp.open')
    expect(button).toHaveTextContent('Open App Store')
    await fireEvent.press(button)
    expect(openUrl).toHaveBeenCalledWith('https://apps.apple.com/app/id1')
    expect(screen.getByTestId('onboarding.consent.continue')).toBeOnTheScreen()
  })
})

it('a newer "yes" for one country never stands in for a "yes" to another', () => {
  const facts = { latest: { granted: true, version: '1.0-uk' }, market: 'uk', fetchedFloors: {} } as const
  expect(hasNewerHealthGrant(facts, 'uk')).toBe(true)
  expect(hasNewerHealthGrant(facts, 'eu')).toBe(false)
})

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 48 } }
const renderInApp = (element: ReactElement, language = 'en') =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <I18nextProvider i18n={createI18n({ language })}>{element}</I18nextProvider>
    </SafeAreaProvider>,
  )

const createGate = (repository: MemoryRepository) =>
  createAiConsentGate({ openConsents: async () => repository, openSync: async () => null, newId: () => 'new', now: () => new Date('2026-12-23T10:00:00.000Z'), region: 'GB' })

describe('the health agreement from Me', () => {
  it.each([
    ['an old "yes"', { version: '0.1-uk' }],
    ['no answer', {}],
    ['a "no"', { version: '0.1-uk', granted: false }],
  ] as const)('with %s: "Update the app", nothing to agree to; ✕ stores nothing', async (_name, stored) => {
    const repository = createStored(stored)
    const before = [...repository.consents]
    const onDone = jest.fn()
    await renderInApp(<HealthConsentScreen onAgreed={jest.fn()} gate={createGate(repository)} onDone={onDone} />)

    expect(await screen.findByTestId('snap.healthConsent.updateApp.title')).toHaveTextContent(title)
    expect(screen.getByTestId('snap.healthConsent.updateApp.body')).toHaveTextContent(body)
    for (const id of ['checkbox', 'agree', 'decline', 'updateApp.open']) expect(screen.queryByTestId(`snap.healthConsent.${id}`)).toBeNull()
    await press('snap.healthConsent.updateApp.close')
    expect(onDone).toHaveBeenCalled()
    expect(repository.consents).toEqual(before)
  })

  it('the new version is required while the screen is open: the "yes" is not stored and the screen says why', async () => {
    const repository = createStored({ floors: {} })
    const onDone = jest.fn()
    await renderInApp(<HealthConsentScreen onAgreed={jest.fn()} gate={createGate(repository)} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    repository.floors = { uk: 1 }
    await press('snap.healthConsent.agree')

    expect(await screen.findByTestId('snap.healthConsent.updateApp')).toBeOnTheScreen()
    expect(repository.consents).toEqual([])
    expect(onDone).not.toHaveBeenCalled()
  })

  it('an old `-default` "yes" is asked in the region\'s country, whose text is what must be accepted', async () => {
    const repository = createStored({ version: '2026-11-29-default', market: 'ww', floors: { ww: 1 } })
    await renderInApp(<HealthConsentScreen onAgreed={jest.fn()} gate={createGate(repository)} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.healthConsent.checkbox')).toBeOnTheScreen()
  })

  it('from "turn on AI reading" too', async () => {
    await renderInApp(<AiConsentScreen gate={createGate(createStored({ version: '0.1-uk' }))} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.healthConsent.updateApp')).toBeOnTheScreen()
  })

  it('with a store page there is one button', async () => {
    jest.replaceProperty(appStoreUrls, 'ios', 'https://apps.apple.com/app/id1')
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue()
    await renderInApp(<HealthConsentScreen onAgreed={jest.fn()} gate={createGate(createStored({}))} onDone={jest.fn()} />, 'ja')
    const button = await screen.findByTestId('snap.healthConsent.updateApp.open')
    expect(button).toHaveTextContent('App Storeを開く')
    await fireEvent.press(button)
    expect(openUrl).toHaveBeenCalledWith('https://apps.apple.com/app/id1')
  })
})

describe('RF-154 opens its next step from `onAgreed`', () => {
  const openScreen = async (repository = createStored({ floors: {} })) => {
    const onAgreed = jest.fn()
    const onDone = jest.fn()
    await renderInApp(<HealthConsentScreen gate={createGate(repository)} onAgreed={onAgreed} onDone={onDone} />)
    await screen.findByTestId('snap.healthConsent')
    return { repository, onAgreed, onDone }
  }
  const agree = async () => {
    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
  }

  it('a stored "yes" calls it, and nothing else', async () => {
    const { repository, onAgreed, onDone } = await openScreen()
    await agree()
    await waitFor(() => expect(onAgreed).toHaveBeenCalledTimes(1))
    expect(onDone).not.toHaveBeenCalled()
    expect(repository.consents).toMatchObject([{ granted: true }])
  })

  it.each([
    ['known', { uk: 1 }],
    ['not known', {}],
  ])('a newer "yes" arrives from another phone while the screen is open, its version %s here: nothing is stored over it', async (_name, floors) => {
    const { repository, onAgreed } = await openScreen()
    repository.consents.push({ id: 'pulled', purpose: healthConsentPurpose, version: '1.0-uk', granted: true, recordedAt: 't1' })
    repository.market = 'uk'
    repository.floors = floors
    await agree()
    await waitFor(() => expect(onAgreed).toHaveBeenCalledTimes(1))
    expect(repository.consents.map(({ id }) => id)).toEqual(['pulled'])
    expect(screen.queryByTestId('snap.healthConsent.saveError')).toBeNull()
  })

  it('a "no" is stored over a newer "yes" that arrived meanwhile', async () => {
    const { repository, onDone } = await openScreen()
    repository.consents.push({ id: 'pulled', purpose: healthConsentPurpose, version: '1.0-uk', granted: true, recordedAt: 't1' })
    repository.market = 'uk'
    await press('snap.healthConsent.decline')
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(repository.consents.at(-1)).toMatchObject({ purpose: healthConsentPurpose, granted: false })
  })

  it.each(['agree', 'decline'])('✕ while "%s" is being saved: the answer is kept, and the screen is left once', async (button) => {
    const repository = createStored({ floors: {} })
    const store = repository.recordHealthDecision
    let finishSaving: () => void = () => undefined
    const held = new Promise<void>((resolve) => (finishSaving = resolve))
    repository.recordHealthDecision = async (input) => {
      await held
      return store(input)
    }
    const { onAgreed, onDone } = await openScreen(repository)
    await press('snap.healthConsent.checkbox')
    await press(`snap.healthConsent.${button}`)
    await press('snap.healthConsent.close')
    await act(async () => finishSaving())
    await waitFor(() => expect(repository.consents).toMatchObject([{ granted: button === 'agree' }]))
    await act(async () => undefined)
    expect(onAgreed).not.toHaveBeenCalled()
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it.each(['decline', 'close'])('%s does not', async (button) => {
    const { onAgreed, onDone } = await openScreen()
    await press(`snap.healthConsent.${button}`)
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onAgreed).not.toHaveBeenCalled()
  })

  it('a "yes" that stops counting as it is stored does not: "Update the app" shows', async () => {
    const repository = createStored({ floors: {} })
    const store = repository.recordHealthDecision
    repository.recordHealthDecision = async (input) => {
      const result = await store(input)
      repository.floors = { uk: 1 }
      return result
    }
    const { onAgreed, onDone } = await openScreen(repository)
    await agree()
    expect(await screen.findByTestId('snap.healthConsent.updateApp')).toBeOnTheScreen()
    expect(onAgreed).not.toHaveBeenCalled()
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('the health row in Me while an agreement waits', () => {
  const openMe = async (stored: Stored) => {
    const repository = createStored(stored)
    const onTurnOnHealthData = jest.fn()
    await renderInApp(
      <PrivacySection
        gate={createGate(repository)}
        onTurnOnAiReading={jest.fn()}
        onTurnOnHealthData={onTurnOnHealthData}
        reloadKey={0}
        exportMyData={jest.fn()}
        onOpenCountry={jest.fn()}
        onDeleteHealth={jest.fn()}
        onDeleteAccount={jest.fn()}
      />,
    )
    await screen.findByTestId('me.privacy.healthData')
    return { repository, onTurnOnHealthData }
  }

  const expectPaused = (line = 'Your score is paused until you answer the health agreement.') => {
    expect(screen.getByTestId('me.privacy.healthData.paused')).toHaveTextContent('Paused')
    expect(screen.getByTestId('me.privacy.healthData').props.accessibilityValue).toEqual({ text: 'Paused' })
    expect(screen.getByTestId('me.privacy.healthData.pausedLine')).toHaveTextContent(line)
  }

  it('a "yes" for another country: "Paused"; the row and "Read the agreement" both open it', async () => {
    const { repository, onTurnOnHealthData } = await openMe({ version: '0.1-eu', market: 'uk', floors: {} })
    expectPaused()
    await press('me.privacy.healthData.readAgreement')
    expect(onTurnOnHealthData).toHaveBeenCalledTimes(1)
    await press('me.privacy.healthData')
    expect(onTurnOnHealthData).toHaveBeenCalledTimes(2)
    expect(repository.consents).toHaveLength(1)
  })

  it('this app is too old: "Paused", and the row still turns health information off, with AI reading', async () => {
    const { repository } = await openMe({ version: '0.1-uk', hasAi: true })
    expectPaused('Your score is paused. Update the app first, then answer the health agreement.')

    await press('me.privacy.healthData')
    expect(await screen.findByTestId('me.healthOff.aiLine')).toBeOnTheScreen()
    await press('me.healthOff.confirm')
    expect(await screen.findByTestId('me.privacy.healthData.off')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.privacy.healthData.pausedLine')).toBeNull()
    expect(repository.consents.slice(2)).toMatchObject([
      { purpose: healthConsentPurpose, granted: false },
      { purpose: 'aiLogging', granted: false },
    ])
  })

  it.each([
    ['a "no"', { version: '0.1-uk', granted: false }, 'off'],
    ['no answer', {}, 'off'],
    ['a "yes" that counts', { version: '0.1-uk', floors: {} }, 'on'],
  ] as const)('%s: not paused', async (_name, stored, state) => {
    await openMe(stored)
    expect(screen.getByTestId(`me.privacy.healthData.${state}`)).toBeOnTheScreen()
    expect(screen.queryByTestId('me.privacy.healthData.pausedLine')).toBeNull()
  })
})

// The layout itself needs a phone: this only checks that nothing in the dialog is outside the scroll view, and that the
// dialog can get no taller than the screen without its status and navigation bars.
it('a dialog scrolls as a whole, buttons included, and keeps clear of the system bars', async () => {
  const Dialog = () => {
    const [isOpen, setIsOpen] = useState(true)
    return (
      <ConfirmDialog visible={isOpen} onCancel={() => setIsOpen(false)} testID="dialog">
        <AppText testID="dialog.first">First</AppText>
        <AppText testID="dialog.last">Last</AppText>
      </ConfirmDialog>
    )
  }
  await renderInApp(<Dialog />)
  const scroll = within(screen.getByTestId('dialog.scroll'))
  expect(scroll.getByTestId('dialog.first')).toBeTruthy()
  expect(scroll.getByTestId('dialog.last')).toBeTruthy()
  const dialog = screen.getByTestId('dialog')
  expect(StyleSheet.flatten(dialog.props.style)).toMatchObject({ flexShrink: 1 })
  expect(StyleSheet.flatten(dialog.parent?.props.style)).toMatchObject({ paddingTop: 24, paddingBottom: 48 })
})
