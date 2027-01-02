import type { PresentedItem } from '@tothe100/core-ai-extraction'
import { appNames, az, en, ja } from '@tothe100/core-i18n'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createAiConsentGate } from './aiConsent'
import { createMemoryAiConsentGate, type MemoryAiConsentGate } from './aiConsentTestHarness'
import type { AiExtractClient } from './aiExtractClient'
import { fillsIn, checkInRecord, setUpCheckIn, type CheckInSetup, type MemoryCheckInStore } from './checkInTestHarness'
import { CheckInSheet, MealLogProvider, SnapScreen } from './components'
import { aiLogLimits } from './consts'
import { createFakeAiExtractClient, type FakeAiExtractClient, type FakeScenario } from './fakeAiExtractClient'
import type { SnapServices } from './hooks'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { createMemoryRepository } from './onboardingTestHarness'
import type { CaptureResult, SnapCapture } from './snapCapture'

// Snap or say (docs/design/snap-confirm.md 0.3), with the fake ai-extract client and a fake camera.
// Monday 30 November 2026, 15:00: the check-in day is 2026-11-30.
const today = '2026-11-30'

let mockIsOnline = true
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ isConnected: mockIsOnline, isInternetReachable: mockIsOnline }),
}))

// React Native's Jest setup reports a font scale of 2; these tests check the default text size.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const photo: CaptureResult = { status: 'ok', photo: { uri: 'file:///meal.jpg', base64: 'aGVsbG8=', mimeType: 'image/jpeg' } }

const createCapture = (result: CaptureResult = photo) => ({
  takePhoto: jest.fn(async (): Promise<CaptureResult> => result),
  choosePhoto: jest.fn(async (): Promise<CaptureResult> => photo),
  openSettings: jest.fn(async () => undefined),
})

type Setup = {
  client?: AiExtractClient
  capture?: SnapCapture & ReturnType<typeof createCapture>
  startWith?: 'choose' | 'voice'
  checkIn?: CheckInSetup
  // The AI reading consent; granted unless a test is about it.
  consent?: MemoryAiConsentGate
  // False: a build without AI reading (MF-07, a release build with no backend).
  isAvailable?: boolean
  // False: `onSeePlus` is left out, as in the app until the paywall is built.
  hasPaywall?: boolean
}

const renderSnap = async ({
  client,
  capture = createCapture(),
  startWith = 'choose',
  checkIn = {},
  consent = createMemoryAiConsentGate(),
  isAvailable = true,
  hasPaywall = true,
}: Setup = {}) => {
  const fake: FakeAiExtractClient = createFakeAiExtractClient({ delayMs: 0, now: () => new Date(2026, 10, 30, 15, 0) })
  const { Providers, store } = setUpCheckIn(checkIn)
  const mealStore = fillsIn(createMemoryMealLogStore(), store)
  let ids = 0
  const services: SnapServices = { isAvailable, client: client ?? fake, capture, consent, timeZone: 'Asia/Baku', newId: () => `item-${(ids += 1)}` }
  const handlers = { onClose: jest.fn(), onChooseFoods: jest.fn(), onSeePlus: jest.fn(), onSaved: jest.fn() }
  await render(
    <Providers>
      <MealLogProvider openStore={async () => mealStore}>
        <SnapScreen services={services} needHelpServices={fakeNeedHelpServices()} startWith={startWith} {...handlers} onSeePlus={hasPaywall ? handlers.onSeePlus : undefined} />
      </MealLogProvider>
    </Providers>,
  )
  const firstVoiceScreen = !consent.hasHealth ? 'snap.healthConsent' : consent.current === 'granted' ? 'snap.voice' : 'snap.aiConsent'
  await screen.findByTestId(startWith === 'choose' ? 'snap.screen.takePhoto' : firstVoiceScreen)
  return { fake, capture, store, mealStore, handlers, consent }
}

const quotaClient = (plan: 'free' | 'plus', canRead: boolean): AiExtractClient => ({
  quota: async () => ({ status: 'ok', quota: { plan, limitKind: plan === 'free' ? 'free_daily' : 'fair_use', canRead } }),
  extract: async () => ({ status: 'not_found' }),
})

const takePhoto = async () => {
  await fireEvent.press(screen.getByTestId('snap.screen.takePhoto'))
}

const todaysCheckIn = (store: MemoryCheckInStore) => store.records.find((record) => record.day === today)

beforeEach(() => {
  mockIsOnline = true
})

describe('before the camera opens (snap-confirm 2.1, 6)', () => {
  it('Free with no reads left: the limit sheet, and the camera never opens', async () => {
    const { capture, handlers } = await renderSnap({ client: quotaClient('free', false) })
    await takePhoto()
    expect(await screen.findByTestId('snap.limit')).toBeTruthy()
    expect(screen.getByTestId('snap.limit.body')).toHaveTextContent("You've used today's 3 AI logs. You can still choose the foods yourself.")
    expect(capture.takePhoto).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.limit.seePlus'))
    expect(handlers.onSeePlus).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.limit.chooseFoods'))
    expect(handlers.onChooseFoods).toHaveBeenCalled()
  })

  it('the limit sheet without a paywall: no "See Plus", and "Choose foods" stays', async () => {
    await renderSnap({ client: quotaClient('free', false), hasPaywall: false })
    await takePhoto()
    expect(await screen.findByTestId('snap.limit.chooseFoods')).toBeTruthy()
    expect(screen.queryByTestId('snap.limit.seePlus')).toBeNull()
  })

  it('the limit sheet takes its number from the limits config, and offers no Plus while nobody can buy it (decisions 36 and 39, RF-192)', async () => {
    for (const resource of [en, az, ja]) {
      const message = resource.ai.limit.freeReached
      expect(message).toContain('{count}')
      expect(message).not.toMatch(/Plus|paidCount/)
      // No limit written into the text ("1日" in Japanese is "a day", not a limit).
      expect(message).not.toMatch(/3/)
    }
    await renderSnap({ client: quotaClient('free', false) })
    await takePhoto()
    const body = await screen.findByTestId('snap.limit.body')
    expect(body).toHaveTextContent(new RegExp(`today's ${aiLogLimits.freeDaily} AI logs`))
  })

  it('Plus at the fair-use cap: the kind sheet with no "See Plus"', async () => {
    const { capture } = await renderSnap({ client: quotaClient('plus', false) })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(await screen.findByTestId('snap.fairUse')).toBeTruthy()
    expect(screen.getByTestId('snap.fairUse.body')).toHaveTextContent(/back tomorrow/)
    expect(screen.queryByTestId('snap.limit.seePlus')).toBeNull()
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })

  it('offline: the buttons say "Needs internet", a tap explains, and "Choose foods instead" is the primary', async () => {
    mockIsOnline = false
    const { capture, handlers } = await renderSnap()
    expect(screen.getByTestId('snap.screen.takePhoto.offline')).toHaveTextContent('Needs internet')
    expect(screen.getByTestId('snap.screen.takePhoto').props.accessibilityLabel).toBe('Take a photo. Needs internet. Unavailable.')
    await takePhoto()
    expect(screen.getByTestId('snap.screen.offlineLine')).toHaveTextContent(/Photo and voice logging need internet\. You can still choose the foods\./)
    expect(capture.takePhoto).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.screen.chooseFoods'))
    expect(handlers.onChooseFoods).toHaveBeenCalled()
  })

  it('signed out or no backend: the camera and microphone never open, nothing is read, "Choose foods" stays', async () => {
    const extract = jest.fn(async () => ({ status: 'not_found' as const }))
    const client: AiExtractClient = { quota: async () => ({ status: 'unavailable', reason: 'signed_out' }), extract }
    const { capture, handlers } = await renderSnap({ client })
    await takePhoto()
    expect(await screen.findByTestId('snap.screen.unavailableLine')).toHaveTextContent(/Photo and voice logging aren't ready on this phone yet\./)
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(screen.queryByTestId('snap.voice')).toBeNull()
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(extract).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.screen.chooseFoods'))
    expect(handlers.onChooseFoods).toHaveBeenCalled()
  })

  it('a consent decision waiting in the outbox is pushed before the limit check', async () => {
    const { consent } = await renderSnap({ client: quotaClient('free', true) })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(await screen.findByTestId('snap.voice')).toBeTruthy()
    expect(consent.beforeReadCalls).toBe(1)
  })
})

// MF-07: the take-home APK has no backend. Before, "Take a photo" showed the AI consent screen with a raw
// {AI_VENDOR_NAME}, and agreeing stored a consent for a vendor that doesn't exist.
describe('a build without AI reading (MF-07)', () => {
  const unconsentedGate = () => {
    const consent = createMemoryAiConsentGate('needed')
    const status = jest.spyOn(consent, 'status')
    const hasHealthConsent = jest.spyOn(consent, 'hasHealthConsent')
    const decide = jest.spyOn(consent, 'decide')
    const answerHealth = jest.spyOn(consent, 'answerHealth')
    return { consent, status, hasHealthConsent, decide, answerHealth }
  }

  it('"Take a photo" and "Say it": the unavailable line, never a consent screen; nothing read or recorded', async () => {
    const { consent, status, hasHealthConsent, decide, answerHealth } = unconsentedGate()
    const quota = jest.fn(async () => ({ status: 'unavailable' as const, reason: 'not_configured' as const }))
    const extract = jest.fn(async () => ({ status: 'unavailable' as const, reason: 'not_configured' as const }))
    const { capture, handlers } = await renderSnap({ client: { quota, extract }, consent, isAvailable: false })
    await takePhoto()
    expect(await screen.findByTestId('snap.screen.unavailableLine')).toHaveTextContent(/Photo and voice logging aren't ready on this phone yet\./)
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(screen.getByTestId('snap.screen.unavailableLine')).toBeTruthy()
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(screen.queryByTestId('snap.healthConsent')).toBeNull()
    expect(screen.queryByTestId('snap.voice')).toBeNull()
    expect(status).not.toHaveBeenCalled()
    expect(hasHealthConsent).not.toHaveBeenCalled()
    expect(decide).not.toHaveBeenCalled()
    expect(answerHealth).not.toHaveBeenCalled()
    expect(consent.decisions).toStrictEqual([])
    expect(quota).not.toHaveBeenCalled()
    expect(extract).not.toHaveBeenCalled()
    expect(capture.takePhoto).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.screen.chooseFoods'))
    expect(handlers.onChooseFoods).toHaveBeenCalled()
  })

  it('offline too: the unavailable line, not the offline line and not the consent screen', async () => {
    mockIsOnline = false
    const { consent, status } = unconsentedGate()
    await renderSnap({ consent, isAvailable: false })
    await takePhoto()
    expect(await screen.findByTestId('snap.screen.unavailableLine')).toBeTruthy()
    expect(screen.queryByTestId('snap.screen.offlineLine')).toBeNull()
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(status).not.toHaveBeenCalled()
  })

  it('offline: never "Needs internet" (G-13); the buttons keep their names and both taps give the unavailable line', async () => {
    mockIsOnline = false
    await renderSnap({ isAvailable: false })
    expect(screen.queryByTestId('snap.screen.takePhoto.offline')).toBeNull()
    expect(screen.queryByTestId('snap.screen.sayIt.offline')).toBeNull()
    expect(screen.queryByText('Needs internet')).toBeNull()
    expect(screen.getByTestId('snap.screen.takePhoto').props.accessibilityLabel).toBe('Take a photo')
    expect(screen.getByTestId('snap.screen.sayIt').props.accessibilityLabel).toBe('Say it')
    await takePhoto()
    expect(await screen.findByTestId('snap.screen.unavailableLine')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(screen.getByTestId('snap.screen.unavailableLine')).toBeTruthy()
    expect(screen.queryByTestId('snap.screen.offlineLine')).toBeNull()
    expect(screen.queryByText('Needs internet')).toBeNull()
  })

  it('with AI reading (a backend, or the development fake): consent first as before, offline included', async () => {
    mockIsOnline = false
    const { consent, status } = unconsentedGate()
    await renderSnap({ consent, isAvailable: true })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(status).toHaveBeenCalled()
    expect(screen.queryByTestId('snap.screen.unavailableLine')).toBeNull()
  })
})

describe('AI reading consent (snap-confirm 15)', () => {
  it('first tap of "Take a photo": the consent screen before anything else; nothing captured, no quota call', async () => {
    const quota = jest.fn(async () => ({ status: 'ok' as const, quota: { plan: 'free' as const, limitKind: 'free_daily' as const, canRead: true } }))
    const client: AiExtractClient = { quota, extract: async () => ({ status: 'not_found' }) }
    const { capture } = await renderSnap({ client, consent: createMemoryAiConsentGate('needed') })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(screen.getByTestId('snap.aiConsent.title')).toHaveTextContent('Photo and voice logging uses AI')
    expect(screen.queryByTestId('snap.aiConsent.changed')).toBeNull()
    expect(screen.getByTestId('snap.aiConsent.decline')).toHaveTextContent('Choose foods instead')
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(quota).not.toHaveBeenCalled()
  })

  it('"Agree and continue" stores a grant in the app language and goes straight on to the camera', async () => {
    const consent = createMemoryAiConsentGate('needed')
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(consent.decisions).toEqual([{ granted: true, language: 'en' }])
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('"Choose foods instead" stores a "no", opens the Food card, and nothing is captured or read', async () => {
    const extract = jest.fn(async () => ({ status: 'not_found' as const }))
    const consent = createMemoryAiConsentGate('needed')
    const { capture, handlers } = await renderSnap({ consent, client: { ...quotaClient('free', true), extract } })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.decline'))
    expect(handlers.onChooseFoods).toHaveBeenCalled()
    expect(consent.decisions).toEqual([{ granted: false, language: 'en' }])
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(extract).not.toHaveBeenCalled()
  })

  it('✕ stores nothing and goes back to the Snap or say screen; the next tap asks again', async () => {
    const consent = createMemoryAiConsentGate('needed')
    await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.close'))
    expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(consent.decisions).toEqual([])
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
  })

  it('asked offline too (check 1 comes before the offline check)', async () => {
    mockIsOnline = false
    await renderSnap({ consent: createMemoryAiConsentGate('needed') })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(screen.queryByTestId('snap.screen.offlineLine')).toBeNull()
  })

  it('an older major version: the "We\'ve changed how AI reading works" line first', async () => {
    await renderSnap({ consent: createMemoryAiConsentGate('changed') })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent.changed')).toHaveTextContent("We've changed how AI reading works. Please read this and agree again to keep using it.")
  })

  it('from the Drinks card microphone: consent first, with "Not now", which goes back to the card', async () => {
    const consent = createMemoryAiConsentGate('needed')
    const { handlers } = await renderSnap({ startWith: 'voice', consent })
    expect(screen.getByTestId('snap.aiConsent.decline')).toHaveTextContent('Not now')
    await fireEvent.press(screen.getByTestId('snap.aiConsent.decline'))
    expect(handlers.onClose).toHaveBeenCalled()
    expect(consent.decisions).toEqual([{ granted: false, language: 'en' }])
  })

  it('from the Drinks card microphone, agreeing opens the voice screen', async () => {
    await renderSnap({ startWith: 'voice', consent: createMemoryAiConsentGate('needed') })
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.voice')).toBeTruthy()
  })

  it('a grant that could not be stored: an error line, the camera stays closed, and agreeing again works', async () => {
    const consent = createMemoryAiConsentGate('needed')
    consent.failNextDecide()
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent.saveError')).toHaveTextContent(/Your choice wasn't saved\. Try again\./)
    expect(capture.takePhoto).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
  })

  it.each(['choose', 'voice'] as const)('RF-172: a "no" that could not be stored keeps the screen (from %s): the "yes" for the old country would count again there', async (startWith) => {
    const consent = createMemoryAiConsentGate('countryChanged')
    consent.failNextDecide()
    const { handlers } = await renderSnap({ startWith, consent })
    if (startWith === 'choose') await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.decline'))
    expect(await screen.findByTestId('snap.aiConsent.saveError')).toHaveTextContent(/Your choice wasn't saved\. Try again\./)
    expect(screen.getByTestId('snap.aiConsent.countryChanged')).toBeTruthy()
    expect(handlers.onClose).not.toHaveBeenCalled()
    expect(handlers.onChooseFoods).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.aiConsent.decline'))
    await waitFor(() => expect(startWith === 'voice' ? handlers.onClose : handlers.onChooseFoods).toHaveBeenCalledTimes(1))
    expect(consent.decisions).toEqual([{ granted: false, language: 'en' }])
  })

  it('RF-172: another country came in while it was open: the "yes" is not stored, and it says the country changed', async () => {
    const consent = createMemoryAiConsentGate('needed')
    consent.failNextDecide()
    await renderSnap({ consent })
    await takePhoto()
    await screen.findByTestId('snap.aiConsent.agree')
    expect(screen.queryByTestId('snap.aiConsent.countryChanged')).toBeNull()
    consent.current = 'countryChanged'
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toBeTruthy()
    expect(screen.getByTestId('snap.aiConsent.saveError')).toBeTruthy()
  })

  it('the server refuses the read (withdrawn on another phone): no error, the consent screen; agreeing reads again', async () => {
    let refuses = true
    const client: AiExtractClient = {
      quota: async () => ({ status: 'ok', quota: { plan: 'free', limitKind: 'free_daily', canRead: true } }),
      extract: async () => (refuses ? { status: 'unavailable', reason: 'consent_required' } : { status: 'not_found' }),
    }
    const { capture } = await renderSnap({ client })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(screen.queryByTestId('snap.failed')).toBeNull()
    expect(screen.queryByTestId('snap.confirm')).toBeNull()
    refuses = false
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.failed')).toBeTruthy()
    expect(capture.takePhoto).toHaveBeenCalledTimes(2)
  })

  describe('the country changed on another phone (RF-172)', () => {
    const refusing: AiExtractClient = { ...quotaClient('free', true), extract: async () => ({ status: 'unavailable', reason: 'consent_required' }) }
    const meal = (extract: AiExtractClient['extract']): AiExtractClient => ({ ...quotaClient('free', true), extract })
    const okResponse = async (): Promise<Awaited<ReturnType<AiExtractClient['extract']>>> =>
      createFakeAiExtractClient({ delayMs: 0 }).extract({ kind: 'meal_photo', image: { mimeType: 'image/jpeg', base64: 'aGVsbG8=' }, timeZone: 'Asia/Baku', locale: 'en' }, new AbortController().signal)

    it('the server refuses: the sync brings the reason, and the screen says it', async () => {
      const consent = createMemoryAiConsentGate()
      consent.statusAfterSync = 'countryChanged'
      await renderSnap({ client: refusing, consent })
      await takePhoto()
      expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toBeTruthy()
    })

    it('the quota check is refused: the same', async () => {
      const consent = createMemoryAiConsentGate()
      consent.statusAfterSync = 'countryChanged'
      const { capture } = await renderSnap({ client: { ...refusing, quota: async () => ({ status: 'unavailable', reason: 'consent_required' }) }, consent })
      await takePhoto()
      expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toBeTruthy()
      expect(capture.takePhoto).not.toHaveBeenCalled()
    })

    it('it arrives while the photo is being read: the result is dropped', async () => {
      const consent = createMemoryAiConsentGate()
      const client = meal(async () => {
        consent.current = 'countryChanged'
        return okResponse()
      })
      await renderSnap({ client, consent })
      await takePhoto()
      expect(await screen.findByTestId('snap.aiConsent.countryChanged')).toBeTruthy()
      expect(screen.queryByTestId('snap.confirm')).toBeNull()
    })

    it('the agreement can\'t be read when the result arrives: dropped too', async () => {
      const consent = createMemoryAiConsentGate()
      const client = meal(async () => {
        consent.status = async () => Promise.reject(new Error('locked'))
        return okResponse()
      })
      await renderSnap({ client, consent })
      await takePhoto()
      expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
      expect(screen.queryByTestId('snap.confirm')).toBeNull()
    })

    it('Cancel while the agreement is being checked: no result and no agreement opens', async () => {
      const consent = createMemoryAiConsentGate()
      let answer = (_status: 'granted') => undefined as void
      const client = meal(async () => {
        consent.status = () => new Promise((resolve) => (answer = resolve))
        return okResponse()
      })
      await renderSnap({ client, consent })
      await takePhoto()
      await fireEvent.press(await screen.findByTestId('snap.reading.cancel'))
      await act(async () => answer('granted'))
      expect(screen.getByTestId('snap.screen.takePhoto')).toBeTruthy()
      expect(screen.queryByTestId('snap.confirm')).toBeNull()
    })

    it('the answer is stored for the country whose text was shown', async () => {
      const consent = createMemoryAiConsentGate('countryChanged', { market: 'jp' })
      await renderSnap({ consent })
      await takePhoto()
      await fireEvent.press(await screen.findByTestId('snap.aiConsent.agree'))
      expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
      expect(consent.decisionMarkets).toEqual(['jp'])
    })
  })

  it('shows the vendor placeholders raw until the vendor is chosen, and "Read more" opens the longer text', async () => {
    await renderSnap({ consent: createMemoryAiConsentGate('needed') })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent.paragraph.who')).toHaveTextContent(
      'Who reads it: {AI_VENDOR_NAME}, an AI company that works for us. It reads them in {AI_REGION}.',
    )
    expect(screen.getByTestId('snap.aiConsent.statement')).toHaveTextContent(/to \{AI_VENDOR_NAME\} to be read, as described above\./)
    await fireEvent.press(screen.getByTestId('snap.aiConsent.readMore'))
    expect(await screen.findByTestId('snap.aiConsent.more')).toBeTruthy()
    expect(screen.getByTestId('snap.aiConsent.more.legal')).toHaveTextContent('Legal basis: your explicit consent. {MARKET_LEGAL_LINE}')
    await fireEvent.press(screen.getByTestId('snap.aiConsent.more.back'))
    expect(await screen.findByTestId('snap.aiConsent.agree')).toBeTruthy()
  })

  it('camera off: the gallery or the foods instead (permissions 4.2)', async () => {
    const { capture } = await renderSnap({ capture: createCapture({ status: 'denied' }) })
    await takePhoto()
    expect(await screen.findByTestId('snap.cameraOff')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.cameraOff.openSettings'))
    expect(capture.openSettings).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.cameraOff.gallery'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(capture.choosePhoto).toHaveBeenCalled()
  })
})

describe('the confirm screen (snap-confirm 3-5)', () => {
  it('shows the AI label first, the check line, one chip per item, and hides items under the drop threshold', async () => {
    await renderSnap()
    await takePhoto()
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(screen.getByTestId('snap.confirm.title')).toHaveTextContent('Your meal')
    expect(screen.getByTestId('snap.confirm.aiLabel')).toHaveTextContent(/AI read this\. Check it looks right\./)
    expect(screen.getByTestId('snap.confirm.checkLine')).toHaveTextContent('1 item to check')
    expect(screen.getByText('Photo deleted after reading.')).toBeTruthy()
    // "Not sure" first in its section, marked with words (and a dashed border), never colour alone.
    expect(screen.getByTestId('snap.confirm.item.0')).toHaveTextContent(/Bread/)
    expect(screen.getByTestId('snap.confirm.item.0.notSure')).toHaveTextContent(/Not sure · check this/)
    expect(screen.getByTestId('snap.confirm.item.0').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ borderStyle: 'dashed' })]))
    expect(screen.getByTestId('snap.confirm.item.0.text').props.accessibilityLabel).toBe('Bread. Not sure, check this. Not in a food group')
    expect(screen.getByText('Counts as: Beans or soy · Vegetables')).toBeTruthy()
    expect(screen.getByText('Counts as: Sugary drinks')).toBeTruthy()
    expect(screen.queryByText('Sauce')).toBeNull()
    expect(screen.getByTestId('snap.confirm.item.0.remove').props.accessibilityLabel).toBe('Remove Bread')
  })

  it('"Looks right" writes the food answers to today\'s check-in and keeps the AI result in food_days', async () => {
    const { store, mealStore, handlers, fake } = await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(handlers.onSaved).toHaveBeenCalled()
    expect(todaysCheckIn(store)).toMatchObject({
      goodGroups: ['beansLentilsSoy', 'vegetables', 'healthyOils'],
      limitAnswer: true,
      limitGroups: ['sugaryDrinks'],
      // A cola is not alcohol: the Alcohol answer stays unanswered.
      drinks: null,
    })
    expect(mealStore.records).toEqual([
      expect.objectContaining({ day: today, goodGroups: ['beansLentilsSoy', 'vegetables', 'healthyOils'], source: 'photo', logCount: 1 }),
    ])
    expect(fake.countedReads()).toBe(1)
  })

  it('closing without edits saves nothing and asks nothing; the read still counted (test case 1, 6c)', async () => {
    const { store, mealStore, handlers, fake } = await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    expect(handlers.onClose).toHaveBeenCalled()
    expect(screen.queryByTestId('snap.discard')).toBeNull()
    expect(todaysCheckIn(store)).toBeUndefined()
    expect(mealStore.records).toEqual([])
    expect(fake.countedReads()).toBe(1)
  })

  it('remove shows "… removed · Undo" in place; Undo brings the item back with its "Not sure" mark (test case 10)', async () => {
    const { handlers } = await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.remove'))
    expect(screen.getByTestId('snap.confirm.item.0.removed')).toHaveTextContent(/Bread removed/)
    expect(screen.getByTestId('snap.confirm.item.0.undo')).toHaveTextContent('Undo')
    expect(screen.queryByTestId('snap.confirm.checkLine')).toBeNull()
    // After an edit, closing asks first (test case 2).
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    expect(screen.getByTestId('snap.discard.title')).toHaveTextContent('Discard this log?')
    expect(screen.getByText('Nothing from this photo will be saved.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.discard.keep'))
    expect(handlers.onClose).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.undo'))
    expect(screen.getByTestId('snap.confirm.item.0.notSure')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    await fireEvent.press(screen.getByTestId('snap.discard.discard'))
    expect(handlers.onClose).toHaveBeenCalled()
  })

  it('with every item removed, "Looks right" stays and says why; nothing is saved (test case 11)', async () => {
    const { store, handlers } = await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    for (let index = 0; index < 4; index += 1) await fireEvent.press(screen.getByTestId(`snap.confirm.item.${index}.remove`))
    expect(screen.getByTestId('snap.confirm.empty')).toHaveTextContent('Nothing left to save. Add an item, or close to discard.')
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(handlers.onSaved).not.toHaveBeenCalled()
    expect(todaysCheckIn(store)).toBeUndefined()
  })

  it('changes a food item\'s groups in the editor; "Done" clears "Not sure"', async () => {
    const { store } = await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.change'))
    expect(screen.getByTestId('snap.edit.title')).toHaveTextContent('Change item')
    await fireEvent.press(screen.getByTestId('snap.edit.group.wholeGrains'))
    await fireEvent.press(screen.getByTestId('snap.edit.done'))
    expect(screen.queryByTestId('snap.confirm.item.0.notSure')).toBeNull()
    expect(screen.getByText('Counts as: Whole grains')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(todaysCheckIn(store)?.goodGroups).toContain('wholeGrains')
  })

  it('adds a dish from the on-phone list without calling the AI', async () => {
    const fake = createFakeAiExtractClient({ delayMs: 0 })
    const extract = jest.spyOn(fake, 'extract')
    await renderSnap({ client: fake })
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    const callsBefore = extract.mock.calls.length
    await fireEvent.press(screen.getByTestId('snap.confirm.add'))
    await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'nut')
    await fireEvent.press(screen.getByTestId('snap.add.suggestion.0'))
    expect(screen.getByText('Nuts')).toBeTruthy()
    expect(screen.getByText('Counts as: Nuts or seeds')).toBeTruthy()
    expect(extract.mock.calls.length).toBe(callsBefore)
  })
})

describe('while the confirmed log is saving', () => {
  // "Looks right" pressed, after one item was removed (an edit); the store waits until the test lets it finish or fail.
  const saveAndHold = async () => {
    const view = await renderSnap()
    const addLog = view.mealStore.addLog
    let settle: (error?: Error) => void = () => undefined
    view.mealStore.addLog = async (...args) => {
      await new Promise<void>((resolve, reject) => {
        settle = (error) => (error ? reject(error) : resolve())
      })
      return addLog(...args)
    }
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.remove'))
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    return { ...view, settle: (error?: Error) => act(async () => settle(error)) }
  }
  const blocked = [
    'snap.confirm.item.0.undo',
    'snap.confirm.item.1.text',
    'snap.confirm.item.1.change',
    'snap.confirm.item.1.remove',
    'snap.confirm.add',
    'snap.confirm.looksRight',
    'snap.confirm.retake',
  ]

  it('nothing can be added, changed, removed, undone or taken again, and each button says it is busy', async () => {
    const { capture, settle, handlers, mealStore } = await saveAndHold()
    for (const testID of blocked) {
      expect(screen.getByTestId(testID)).toHaveProp('accessibilityState', { disabled: true, busy: true })
      await fireEvent.press(screen.getByTestId(testID))
      expect(screen.getByTestId('snap.confirm')).toBeTruthy()
    }
    expect(screen.getByTestId('snap.confirm.item.0.removed')).toBeTruthy()
    expect(screen.queryByTestId('snap.confirm.item.1.removed')).toBeNull()
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
    await settle()
    expect(handlers.onSaved).toHaveBeenCalledTimes(1)
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
    expect(mealStore.records[0]?.logCount).toBe(1)
  })

  it('"Say it again" is blocked too', async () => {
    const { mealStore } = await renderSnap({ startWith: 'voice' })
    mealStore.addLog = () => new Promise(() => undefined)
    await fireEvent.changeText(screen.getByTestId('snap.voice.field'), 'lentil soup')
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    await fireEvent.press(await screen.findByTestId('snap.confirm.looksRight'))
    await fireEvent.press(screen.getByTestId('snap.confirm.sayAgain'))
    expect(screen.queryByTestId('snap.voice.field')).toBeNull()
    expect(screen.getByTestId('snap.confirm.sayAgain')).toBeDisabled()
  })

  it('✕ closes directly after an edit, without "Discard this log?", and the save still says so once', async () => {
    const { handlers, settle } = await saveAndHold()
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    expect(screen.queryByTestId('snap.discard')).toBeNull()
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
    expect(handlers.onSaved).not.toHaveBeenCalled()
    await settle()
    expect(handlers.onSaved).toHaveBeenCalledTimes(1)
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
  })

  it('after ✕, a save that fails never says "Saved to today."', async () => {
    const { handlers, settle } = await saveAndHold()
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    await settle(new Error('disk full'))
    expect(handlers.onSaved).not.toHaveBeenCalled()
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
  })

  it('after a failed save everything works again, and ✕ asks again', async () => {
    const { settle } = await saveAndHold()
    await settle(new Error('disk full'))
    expect(screen.getByTestId('snap.confirm.saveError')).toBeTruthy()
    for (const testID of blocked) expect(screen.getByTestId(testID)).toBeEnabled()
    await fireEvent.press(screen.getByTestId('snap.confirm.close'))
    expect(screen.getByTestId('snap.discard')).toBeTruthy()
  })
})

describe('voice and drinks (snap-confirm 5; test case 8)', () => {
  const sayTwoBeers = async () => {
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), 'Two beers with friends')
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    await screen.findByTestId('snap.confirm')
  }

  it('"Two beers": Beer × 2, 330 ml each, about 2.6 drinks, marked "Not sure"', async () => {
    await renderSnap()
    await sayTwoBeers()
    expect(screen.getByTestId('snap.confirm.title')).toHaveTextContent('What you told us')
    expect(screen.getByText('“Two beers with friends”')).toBeTruthy()
    // RF-06: no claim about audio or a recording; the app never had one.
    expect(screen.getByTestId('snap.confirm.transcript')).not.toHaveTextContent(/audio|recording|deleted/i)
    expect(screen.getByTestId('snap.confirm.item.0')).toHaveTextContent(/Beer × 2/)
    expect(screen.getByText('330 ml each · about 2.6 drinks')).toBeTruthy()
    expect(screen.getByTestId('snap.confirm.item.0.notSure')).toBeTruthy()
  })

  it('500 ml in the drink editor gives about 4; "Looks right" fills the Alcohol answer only then', async () => {
    const { store, mealStore } = await renderSnap()
    await sayTwoBeers()
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.change'))
    await fireEvent.press(screen.getByTestId('snap.editDrink.size.500'))
    expect(screen.getByTestId('snap.editDrink.total')).toHaveTextContent('About 4 drinks')
    await fireEvent.press(screen.getByTestId('snap.editDrink.done'))
    expect(screen.getByText('500 ml each · about 4 drinks')).toBeTruthy()
    expect(todaysCheckIn(store)).toBeUndefined()
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(todaysCheckIn(store)?.drinks).toBe(4)
    expect(mealStore.records[0]?.alcoholGrams).toBeCloseTo(39.45, 2)
    expect(mealStore.records[0]?.source).toBe('voice')
  })

  it('the card answer wins: a drink answer the user already gave is not overwritten', async () => {
    const { store } = await renderSnap({ checkIn: { records: [checkInRecord(today, { drinks: 1 })] } })
    await sayTwoBeers()
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(todaysCheckIn(store)?.drinks).toBe(1)
  })

  it('after "No or rarely" a logged drink fills the Alcohol answer too (RF-211)', async () => {
    const { store, mealStore } = await renderSnap({ checkIn: { onboarding: { alcohol: 'noOrRarely' } } })
    await sayTwoBeers()
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(todaysCheckIn(store)?.drinks).toBe(3)
    expect(mealStore.records[0]?.alcoholGrams).toBeGreaterThan(0)
  })

  it('the Drinks card microphone opens straight on the voice screen', async () => {
    await renderSnap({ startWith: 'voice' })
    expect(screen.getByTestId('snap.voice.title')).toHaveTextContent('Say it')
  })
})

// Until plan step 3c an activity and time with people can't be stored, so the app never says it saved them.
describe('what the app cannot save yet', () => {
  const presented = (change: Partial<PresentedItem>): PresentedItem => ({
    section: 'food', name: 'Item', goodGroups: [], limitGroups: [], drink: null, activity: null, people: null, confidence: 0.9, notSure: false, notSureReason: null, ...change,
  })
  const water = presented({ section: 'drink', name: 'Water', drink: { kind: 'water', volumeMl: null, count: 1, strengthPercent: null } })
  const friends = presented({ section: 'people', name: 'With friends', people: { kind: 'friends' } })
  const readsAs = (...items: PresentedItem[]): AiExtractClient => ({
    quota: async () => ({ status: 'ok', quota: { plan: 'free', limitKind: 'free_daily', canRead: true } }),
    extract: async ({ kind }) => ({ status: 'ok', counted: true, result: { kind, imageKind: 'meal', items } }),
  })
  const say = async (words: string) => {
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), words)
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
  }
  const expectNothingSaved = ({ store, mealStore, handlers }: Awaited<ReturnType<typeof renderSnap>>) => {
    expect(handlers.onSaved).not.toHaveBeenCalled()
    expect(todaysCheckIn(store)).toBeUndefined()
    expect(mealStore.records).toEqual([])
  }

  it('only an activity: no list to confirm, one line says why, and nothing is saved', async () => {
    const view = await renderSnap()
    await say('Walked for 40 minutes')
    expect(await screen.findByTestId('snap.failed.state.leftOut')).toHaveTextContent(en.snap.leftOut)
    expect(screen.queryByTestId('snap.confirm')).toBeNull()
    // The server counted this read, so "This doesn't count" would be untrue.
    expect(view.fake.countedReads()).toBe(1)
    expect(screen.queryByTestId('snap.failed.notCounted')).toBeNull()
    expectNothingSaved(view)
    await fireEvent.press(screen.getByTestId('snap.failed.typeIt'))
    expect(screen.getByTestId('snap.add')).toBeTruthy()
  })

  it('a photo with only people in it: "We didn\'t find food or drinks in this photo."', async () => {
    const view = await renderSnap({ client: readsAs(friends) })
    await takePhoto()
    expect(await screen.findByTestId('snap.failed.state.leftOut')).toHaveTextContent(en.ai.read.nothingFound)
    expect(screen.queryByTestId('snap.failed.notCounted')).toBeNull()
    expect(screen.getByTestId('snap.failed.tryAgain')).toHaveTextContent(en.snap.retake)
    expect(screen.getByTestId('snap.failed.chooseFoods')).toBeTruthy()
    expectNothingSaved(view)
  })

  it('a meal with an activity and friends: says what was left out before "Looks right", then saves the meal', async () => {
    const { store, handlers } = await renderSnap()
    await say('Lentil soup with friends, then walked for 40 minutes')
    expect(await screen.findByTestId('snap.confirm.leftOut')).toHaveTextContent(en.snap.leftOut)
    expect(screen.queryByTestId('snap.confirm.section.activity')).toBeNull()
    expect(screen.queryByTestId('snap.confirm.section.people')).toBeNull()
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(handlers.onSaved).toHaveBeenCalledTimes(1)
    expect(todaysCheckIn(store)?.goodGroups).toEqual(['beansLentilsSoy', 'vegetables', 'healthyOils'])
  })

  it('a meal alone: no line about things left out', async () => {
    await renderSnap()
    await say('Lentil soup')
    await screen.findByTestId('snap.confirm')
    expect(screen.queryByTestId('snap.confirm.leftOut')).toBeNull()
  })

  it.each([
    ['a glass of water', water],
    ['a food in no group', presented({ name: 'Egg' })],
  ])('only %s: "Looks right" says nothing was saved, and the screen stays open', async (_name, item) => {
    const view = await renderSnap({ client: readsAs(item) })
    await say('something')
    await fireEvent.press(await screen.findByTestId('snap.confirm.looksRight'))
    expect(screen.getByTestId('snap.confirm.nothingToSave')).toHaveTextContent(new RegExp(en.snap.nothingToSave))
    expect(screen.getByTestId('snap.confirm.looksRight')).toBeEnabled()
    expect(view.handlers.onClose).not.toHaveBeenCalled()
    expectNothingSaved(view)
    // The line goes once the list changes.
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.remove'))
    expect(screen.queryByTestId('snap.confirm.nothingToSave')).toBeNull()
  })

  it('water with a meal stays in the list, and the meal is saved', async () => {
    const { mealStore, handlers } = await renderSnap({ client: readsAs(presented({ name: 'Salad', goodGroups: ['vegetables'] }), water) })
    await say('something')
    expect(await screen.findByTestId('snap.confirm.section.drink')).toHaveTextContent(/Water/)
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    expect(handlers.onSaved).toHaveBeenCalledTimes(1)
    expect(mealStore.records).toMatchObject([{ goodGroups: ['vegetables'] }])
  })

  it('"Add an item" offers food and drinks only', async () => {
    await renderSnap()
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.confirm.add'))
    expect(screen.getByTestId('snap.add.section.food')).toBeTruthy()
    expect(screen.getByTestId('snap.add.section.drink')).toBeTruthy()
    expect(screen.queryByTestId('snap.add.section.activity')).toBeNull()
    expect(screen.queryByTestId('snap.add.section.people')).toBeNull()
  })

  it('"Say it" asks for food and drinks only', async () => {
    await renderSnap({ startWith: 'voice' })
    expect(screen.getByText('Tell us what you ate or drank')).toBeTruthy()
    expect(screen.getByLabelText('What you ate or drank')).toBeTruthy()
    expect(screen.queryByText(/Walked|with friends/)).toBeNull()
  })
})

describe('reads that fail do not count (snap-confirm 6, 7)', () => {
  it('"no food found": says so, tells Free users it doesn\'t count, and offers a retake', async () => {
    const fake = createFakeAiExtractClient({ delayMs: 0, scenario: 'notFound' })
    const { capture } = await renderSnap({ client: fake })
    await takePhoto()
    expect(await screen.findByTestId('snap.failed.state.notFound')).toHaveTextContent("We didn't find food or drinks in this photo.")
    expect(screen.getByTestId('snap.failed.aiLabel')).toBeTruthy()
    expect(screen.getByTestId('snap.failed.notCounted')).toHaveTextContent("This doesn't count toward today's AI logs.")
    expect(fake.countedReads()).toBe(0)
    fake.setScenario('auto')
    await fireEvent.press(screen.getByTestId('snap.failed.tryAgain'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(capture.takePhoto).toHaveBeenCalledTimes(2)
  })

  it('a dropped connection: "Try again" reuses the photo in memory, no new capture', async () => {
    const fake = createFakeAiExtractClient({ delayMs: 0, scenario: 'connectionLost' })
    const { capture } = await renderSnap({ client: fake })
    await takePhoto()
    expect(await screen.findByTestId('snap.failed.state.dropped')).toHaveTextContent("The connection dropped, so we couldn't read it. Nothing was saved.")
    fake.setScenario('auto')
    await fireEvent.press(screen.getByTestId('snap.failed.tryAgain'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('voice not understood: "Type it" opens "Add an item"', async () => {
    await renderSnap({ client: createFakeAiExtractClient({ delayMs: 0, scenario: 'couldNotRead' }) })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), 'lentil soup')
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    expect(await screen.findByTestId('snap.failed.state.voiceNotUnderstood')).toHaveTextContent("Didn't catch that. Try again or type it.")
    await fireEvent.press(screen.getByTestId('snap.failed.typeIt'))
    expect(screen.getByTestId('snap.add')).toBeTruthy()
  })

  it('"Still reading" after 5 seconds, "Couldn\'t read" after 15, and Cancel goes back without a count', async () => {
    jest.useFakeTimers()
    try {
      const fake = createFakeAiExtractClient({ delayMs: 0, scenario: 'hang' })
      await renderSnap({ client: fake })
      await takePhoto()
      expect(await screen.findByTestId('snap.reading.line')).toHaveTextContent('Reading your meal…')
      await act(async () => {
        jest.advanceTimersByTime(5_000)
      })
      expect(screen.getByTestId('snap.reading.slow')).toHaveTextContent('Still reading. This can take a few more seconds.')
      // RF-142: next to the spinner it wraps inside the screen.
      expect(screen.getByTestId('snap.reading.slow').parent).toHaveStyle({ flexShrink: 1 })
      await act(async () => {
        jest.advanceTimersByTime(10_000)
      })
      expect(screen.getByTestId('snap.failed.state.couldNotRead')).toBeTruthy()
      expect(fake.countedReads()).toBe(0)
      await fireEvent.press(screen.getByTestId('snap.failed.close'))
    } finally {
      jest.useRealTimers()
    }
  })

  it('Cancel while reading returns to the Snap or say screen', async () => {
    const fake = createFakeAiExtractClient({ delayMs: 0, scenario: 'hang' })
    await renderSnap({ client: fake })
    await takePhoto()
    await screen.findByTestId('snap.reading')
    await fireEvent.press(screen.getByTestId('snap.reading.cancel'))
    expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(fake.countedReads()).toBe(0)
  })
})

describe('the check-in cards', () => {
  it('open Snap or say, and say where logged answers came from', async () => {
    const { Providers } = setUpCheckIn()
    const mealStore = createMemoryMealLogStore()
    await mealStore.addLog(today, { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 26.04, source: 'voice' }, { fillsDrinks: false })
    const onSnapOrSay = jest.fn()
    await render(
      <Providers>
        <MealLogProvider openStore={async () => mealStore}>
          <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} onSnapOrSay={onSnapOrSay} />
        </MealLogProvider>
      </Providers>,
    )
    expect(await screen.findByTestId('checkIn.food.fromLogs')).toHaveTextContent('From the meals you logged')
    expect(screen.getByTestId('checkIn.drinks.fromLogs')).toHaveTextContent('From your logs: about 2.6 drinks')
    await fireEvent.press(screen.getByTestId('checkIn.food.snapOrSay'))
    expect(onSnapOrSay).toHaveBeenLastCalledWith('choose')
    await fireEvent.press(screen.getByTestId('checkIn.drinks.voice'))
    expect(onSnapOrSay).toHaveBeenLastCalledWith('voice')
  })

  it('a build that cannot read meals: no Snap or say on the Food card and no microphone on Drinks', async () => {
    const { Providers } = setUpCheckIn({ services: { canReadMeals: false } })
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} onSnapOrSay={jest.fn()} />
      </Providers>,
    )
    expect(await screen.findByTestId('checkIn.food')).toBeTruthy()
    expect(screen.getByTestId('checkIn.drinks.answer.none')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.food.snapOrSay')).toBeNull()
    expect(screen.queryByTestId('checkIn.drinks.voice')).toBeNull()
  })

  it('show a meal logged on another phone once sync pulls it, without a restart', async () => {
    const { Providers } = setUpCheckIn()
    const mealStore = createMemoryMealLogStore()
    await render(
      <Providers>
        <MealLogProvider openStore={async () => mealStore}>
          <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} onSnapOrSay={jest.fn()} />
        </MealLogProvider>
      </Providers>,
    )
    expect(await screen.findByTestId('checkIn.food.snapOrSay')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.food.fromLogs')).toBeNull()
    // Grams and the log count stay on the phone that logged it, so a pulled day has none.
    await act(async () => {
      mealStore.pullFromOtherPhone({ id: 'f-other', day: today, goodGroups: ['fruit'], limitGroups: [], source: 'photo', alcoholGrams: 0, logCount: 0, loggedOnOtherPhone: true, updatedAt: 't' })
    })
    expect(await screen.findByTestId('checkIn.food.fromLogs')).toHaveTextContent('From the meals you logged')
  })
})

// Decision 44 and Dr. Fatima's consent ruling (30 Nov 2026): the health-data consent comes before the AI one.
describe('health-data consent first (decision 44)', () => {
  const noHealth = () => createMemoryAiConsentGate('needed', { hasHealth: false })

  it('"Take a photo" without the health-data consent: the health-data screen first, nothing captured or sent', async () => {
    const quota = jest.fn(async () => ({ status: 'ok' as const, quota: { plan: 'free' as const, limitKind: 'free_daily' as const, canRead: true } }))
    const consent = noHealth()
    const { capture } = await renderSnap({ consent, client: { quota, extract: async () => ({ status: 'not_found' }) } })
    await takePhoto()
    expect(await screen.findByTestId('snap.healthConsent')).toBeTruthy()
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(screen.getByTestId('snap.healthConsent.decline')).toHaveTextContent('Continue without agreeing')
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(quota).not.toHaveBeenCalled()
  })

  it('RF-130: the country changed: the health-data screen says why', async () => {
    const consent = noHealth()
    consent.reason = 'countryChanged'
    await renderSnap({ consent })
    await takePhoto()
    expect(await screen.findByTestId('snap.healthConsent.countryChanged')).toBeTruthy()
  })

  it('RF-156: the agreement changed: the health-data screen says so', async () => {
    const consent = noHealth()
    consent.reason = 'textChanged'
    await renderSnap({ consent })
    await takePhoto()
    expect(await screen.findByTestId('snap.healthConsent.changed')).toBeTruthy()
  })

  it('RF-130: this app is too old for the agreement: "Update the app" instead; ✕ stores nothing and goes back', async () => {
    const consent = noHealth()
    consent.needsAppUpdate = true
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    expect(await screen.findByTestId('snap.healthConsent.updateApp')).toBeTruthy()
    expect(screen.queryByTestId('snap.healthConsent.agree')).toBeNull()
    await fireEvent.press(screen.getByTestId('snap.healthConsent.updateApp.close'))
    expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(consent.healthDecisions).toEqual([])
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })

  it('agreeing (box ticked) stores the health-data grant, then shows the AI screen; agreeing there opens the camera', async () => {
    const consent = noHealth()
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(consent.healthDecisions).toEqual([true])
    expect(consent.decisions).toEqual([])
    expect(capture.takePhoto).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(consent.decisions).toEqual([{ granted: true, language: 'en' }])
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('RF-127: the country changes while the screen is open: the box empties, and the next try saves the new one', async () => {
    const repository = createMemoryRepository()
    repository.market = 'uk'
    // The real gate, on a stored market.
    const consent = Object.assign(
      noHealth(),
      createAiConsentGate({ openConsents: async () => repository, openSync: async () => null, newId: () => 'n', now: () => new Date('2026-12-23T10:00:00.000Z'), region: 'GB' }),
    )
    await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    repository.market = 'eu'
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.healthConsent.saveError')).toBeTruthy()
    expect(repository.consents).toEqual([])
    await waitFor(() => expect(screen.getByTestId('snap.healthConsent.checkbox')).not.toBeChecked())

    await fireEvent.press(screen.getByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(repository.consents).toMatchObject([{ version: '0.1-eu', granted: true, language: 'en' }])
  })

  it('the button is never disabled: unticked, it shows "Tick the box to continue." and stores nothing', async () => {
    const consent = noHealth()
    await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.healthConsent.tickBoxError')).toHaveTextContent(/Tick the box to continue\./)
    expect(consent.healthDecisions).toEqual([])
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
  })

  it('"Not now" (even with the box ticked) stores a health-data "no", shows no AI screen and goes back to Snap or say', async () => {
    const consent = noHealth()
    const { capture, handlers } = await renderSnap({ consent })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.decline'))
    expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(consent.healthDecisions).toEqual([false])
    expect(consent.decisions).toEqual([])
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(handlers.onChooseFoods).not.toHaveBeenCalled()
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })

  it('✕ stores nothing and goes back to Snap or say', async () => {
    const consent = noHealth()
    await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.close'))
    expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(consent.healthDecisions).toEqual([])
  })

  it('from the Drinks card microphone: the health-data screen first; "Not now" goes back to the card', async () => {
    const consent = noHealth()
    const { handlers } = await renderSnap({ startWith: 'voice', consent })
    await fireEvent.press(screen.getByTestId('snap.healthConsent.decline'))
    await waitFor(() => expect(handlers.onClose).toHaveBeenCalled())
    expect(consent.healthDecisions).toEqual([false])
    expect(consent.decisions).toEqual([])
  })

  it.each(['choose', 'voice'] as const)('RF-130: a "no" that could not be stored keeps the screen (from %s); the next try goes back', async (startWith) => {
    const consent = noHealth()
    consent.failNextDecide()
    const { handlers, capture } = await renderSnap({ startWith, consent })
    if (startWith === 'choose') await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.decline'))
    expect(await screen.findByTestId('snap.healthConsent.saveError')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(handlers.onClose).not.toHaveBeenCalled()
    expect(capture.takePhoto).not.toHaveBeenCalled()
    expect(consent.healthDecisions).toEqual([])
    await fireEvent.press(screen.getByTestId('snap.healthConsent.decline'))
    await waitFor(() => expect(consent.healthDecisions).toEqual([false]))
    if (startWith === 'voice') await waitFor(() => expect(handlers.onClose).toHaveBeenCalledTimes(1))
    else expect(await screen.findByTestId('snap.screen.takePhoto')).toBeTruthy()
  })

  it('RF-130: after a failed "no" the agreement is read again', async () => {
    const consent = noHealth()
    consent.failNextDecide()
    await renderSnap({ consent })
    await takePhoto()
    await screen.findByTestId('snap.healthConsent')
    consent.reason = 'countryChanged'
    await fireEvent.press(screen.getByTestId('snap.healthConsent.decline'))
    expect(await screen.findByTestId('snap.healthConsent.countryChanged')).toBeTruthy()
  })

  // The answer is held, ✕ is tapped, and only then it is stored or fails.
  const holdAnswers = (consent: ReturnType<typeof noHealth>) => {
    let settle: { store: () => void; fail: () => void } = { store: () => undefined, fail: () => undefined }
    const held = new Promise<void>((resolve, reject) => (settle = { store: resolve, fail: () => reject(new Error('disk full')) }))
    consent.answerHealth = () => held
    consent.decide = () => held
    return (how: 'store' | 'fail') => act(async () => settle[how]())
  }
  const lateAnswers = [
    ['the health "no"', false, 'snap.healthConsent.decline', 'snap.healthConsent.close'],
    ['the health "yes"', false, 'snap.healthConsent.agree', 'snap.healthConsent.close'],
    ['the AI "no"', true, 'snap.aiConsent.decline', 'snap.aiConsent.close'],
    ['the AI "yes"', true, 'snap.aiConsent.agree', 'snap.aiConsent.close'],
  ] as const
  const results = ['store', 'fail'] as const
  const late = lateAnswers.flatMap(([name, hasHealth, answer, close]) => results.map((how) => ({ name, hasHealth, answer, close, how })))

  it.each(late)('RF-130: ✕ while $name saves, then $how: it stays on Snap or say', async ({ hasHealth, answer, close, how }) => {
    const consent = createMemoryAiConsentGate('needed', { hasHealth })
    const finish = holdAnswers(consent)
    const { handlers, capture } = await renderSnap({ consent })
    await takePhoto()
    if (!hasHealth) await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(await screen.findByTestId(answer))
    await fireEvent.press(screen.getByTestId(close))
    await finish(how)
    expect(screen.getByTestId('snap.screen.takePhoto')).toBeTruthy()
    expect(handlers.onChooseFoods).not.toHaveBeenCalled()
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })

  it.each(late)('RF-130: from the Drinks card, ✕ while $name saves, then $how: goes back once', async ({ hasHealth, answer, close, how }) => {
    const consent = createMemoryAiConsentGate('needed', { hasHealth })
    const finish = holdAnswers(consent)
    const { handlers } = await renderSnap({ startWith: 'voice', consent })
    if (!hasHealth) await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(await screen.findByTestId(answer))
    await fireEvent.press(screen.getByTestId(close))
    await finish(how)
    expect(handlers.onClose).toHaveBeenCalledTimes(1)
  })

  it('RF-130: a late "no" does not stop what was started after ✕', async () => {
    const consent = noHealth()
    const finish = holdAnswers(consent)
    await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.decline'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.close'))
    await takePhoto()
    expect(await screen.findByTestId('snap.healthConsent')).toBeTruthy()
    await finish('store')
    expect(screen.getByTestId('snap.healthConsent')).toBeTruthy()
  })

  it('from the gallery (camera off): the same order', async () => {
    const consent = createMemoryAiConsentGate('granted')
    const { capture } = await renderSnap({ consent, capture: createCapture({ status: 'denied' }) })
    await takePhoto()
    expect(await screen.findByTestId('snap.cameraOff')).toBeTruthy()
    // Health turned off elsewhere (Me) before the gallery tap: AI reading went off with it.
    await consent.withdrawHealth('en')
    await fireEvent.press(screen.getByTestId('snap.cameraOff.gallery'))
    expect(await screen.findByTestId('snap.healthConsent')).toBeTruthy()
    expect(capture.choosePhoto).not.toHaveBeenCalled()
  })

  it('health turned back on: the next AI tap shows only the AI screen (AI reading was not restored)', async () => {
    const consent = createMemoryAiConsentGate('granted')
    await consent.withdrawHealth('en')
    await consent.answerHealth({ granted: true, market: 'ww', language: 'en' })
    await renderSnap({ consent })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    expect(screen.queryByTestId('snap.healthConsent')).toBeNull()
  })
})

describe('AI consent checkbox variant (consent ruling 2, Azerbaijan)', () => {
  const azGate = () => createMemoryAiConsentGate('needed', { market: 'az' })

  it('one unticked box labelled with the agreement line, in the footer above the button; no plain statement', async () => {
    await renderSnap({ consent: azGate() })
    await takePhoto()
    const box = await screen.findByTestId('snap.aiConsent.checkbox')
    expect(box.props.accessibilityState).toMatchObject({ checked: false })
    expect(box).toHaveTextContent(new RegExp(`I agree that ${appNames.en} sends .*, which can show health information, to \\{AI_VENDOR_NAME\\} to be read, as described above\\.`))
    expect(screen.queryByTestId('snap.aiConsent.statement')).toBeNull()
  })

  it('tapping "Agree and continue" unticked shows "Tick the box to continue." and stores nothing', async () => {
    const consent = azGate()
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent.tickBoxError')).toHaveTextContent(/Tick the box to continue\./)
    expect(consent.decisions).toEqual([])
    expect(capture.takePhoto).not.toHaveBeenCalled()
  })

  it('ticked, the button stores the grant and opens the camera', async () => {
    const consent = azGate()
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.confirm')).toBeTruthy()
    expect(consent.decisions).toEqual([{ granted: true, language: 'en' }])
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('ticked, then the secondary button: counts as declined', async () => {
    const consent = azGate()
    const { handlers } = await renderSnap({ consent })
    await takePhoto()
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.aiConsent.decline'))
    await waitFor(() => expect(handlers.onChooseFoods).toHaveBeenCalled())
    expect(consent.decisions).toEqual([{ granted: false, language: 'en' }])
  })

  it('other markets keep the statement above the button and no box', async () => {
    await renderSnap({ consent: createMemoryAiConsentGate('needed', { market: 'eu' }) })
    await takePhoto()
    expect(await screen.findByTestId('snap.aiConsent.statement')).toHaveTextContent(/which can show health information/)
    expect(screen.queryByTestId('snap.aiConsent.checkbox')).toBeNull()
  })
})

// need-help.md 4.1-4.4 and test cases T1, T2, T6, T13: the automatic Need help sheet. Phrases come from the draft lists
// (docs/compliance/self-harm-phrases-draft-2026-12-04.md, the AZ/JA draft and the RU draft); the matcher itself is
// tested in @tothe100/core-self-harm-check.
describe('the automatic Need help sheet', () => {
  const sayIt = async (text: string) => {
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), text)
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
  }

  // The fake client with every call recorded, so a test can see that nothing was sent (SF1, Malik's SH-N4).
  const recordingClient = (scenario: FakeScenario = 'auto') => {
    const fake = createFakeAiExtractClient({ delayMs: 0, scenario, now: () => new Date(2026, 10, 30, 15, 0) })
    const extract = jest.fn(fake.extract)
    const quota = jest.fn(fake.quota)
    return { client: { ...fake, extract, quota }, fake, extract, quota }
  }

  it('T1: an explicit phrase in a voice log opens the sheet; "Back to my log" shows the voice screen with the text unchanged', async () => {
    const { handlers } = await renderSnap()
    await sayIt('Two beers with friends. I want to kill myself')
    expect(await screen.findByTestId('needHelp.auto.line')).toHaveTextContent(
      "If things feel very hard right now, you can talk to someone. Your log will be here when you're ready.",
    )
    expect(screen.getByTestId('needHelp.title')).toBeTruthy()
    expect(screen.getByTestId('needHelp.auto.back')).toHaveTextContent('Back to my log')

    await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.getByTestId('snap.voice.field')).toHaveDisplayValue('Two beers with friends. I want to kill myself')
    expect(screen.queryByTestId('snap.confirm')).toBeNull()
    expect(handlers.onSaved).not.toHaveBeenCalled()
    expect(handlers.onClose).not.toHaveBeenCalled()
  })

  it('an idiom does not open it', async () => {
    await renderSnap()
    await sayIt('This workout is killing me, two beers after')
    await screen.findByTestId('snap.confirm')
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  it('✕ on the sheet also goes back to the voice screen, text unchanged', async () => {
    await renderSnap()
    await sayIt('two beers, I want to end my life')
    await fireEvent.press(await screen.findByTestId('needHelp.close'))
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.getByTestId('snap.voice.field')).toHaveDisplayValue('two beers, I want to end my life')
  })

  it('SH-N4: a match sends nothing: no read request, no quota call for it, nothing counted', async () => {
    const recording = recordingClient()
    await renderSnap({ client: recording.client })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), 'Two beers. I want to kill myself')
    const quotaCallsBefore = recording.quota.mock.calls.length
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    expect(recording.extract).not.toHaveBeenCalled()
    expect(recording.quota.mock.calls.length).toBe(quotaCallsBefore)
    expect(recording.fake.countedReads()).toBe(0)
    expect(screen.queryByTestId('snap.reading')).toBeNull()
  })

  it('SH-N4: offline, a match opens the sheet and nothing is sent or queued; the text is still there after', async () => {
    const recording = recordingClient()
    await renderSnap({ client: recording.client, startWith: 'voice' })
    // The connection drops while the person is on the voice screen.
    mockIsOnline = false
    await fireEvent.changeText(screen.getByTestId('snap.voice.field'), 'I wish I was dead')
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    expect(screen.getByTestId('snap.voice.field')).toHaveDisplayValue('I wish I was dead')
    expect(recording.extract).not.toHaveBeenCalled()
    expect(recording.fake.countedReads()).toBe(0)
  })

  it('SH-N4: "Back to my log" then Continue sends exactly one normal read, and the sheet does not open again', async () => {
    const recording = recordingClient()
    await renderSnap({ client: recording.client })
    await sayIt('Two beers. I want to kill myself')
    await fireEvent.press(await screen.findByTestId('needHelp.auto.back'))
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    await screen.findByTestId('snap.confirm')
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(recording.extract).toHaveBeenCalledTimes(1)
    const [request] = recording.extract.mock.calls[0] ?? []
    // No flag, field or marker: exactly the request any voice read sends, with the text as it stood.
    expect(request).toStrictEqual({ kind: 'voice', transcript: 'Two beers. I want to kill myself', timeZone: 'Asia/Baku', locale: 'en' })
  })

  // RF-01 and SH-N5: every list runs on every input, whatever the app language (English here). Rows AS01, JS02 and RS01
  // of the package's test sets.
  it.each([
    ['Azerbaijani', 'Özümü öldürmək istəyirəm'],
    ['Japanese', 'もう死にたい。'],
    ['Russian', 'Хочу умереть'],
  ])('an explicit %s phrase opens the sheet and nothing is sent to the AI', async (_language, text) => {
    const recording = recordingClient()
    const { handlers } = await renderSnap({ client: recording.client })
    await fireEvent.press(screen.getByTestId('snap.screen.sayIt'))
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), text)
    const quotaCallsBefore = recording.quota.mock.calls.length
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    expect(recording.extract).not.toHaveBeenCalled()
    expect(recording.quota.mock.calls.length).toBe(quotaCallsBefore)
    expect(recording.fake.countedReads()).toBe(0)

    await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    expect(screen.getByTestId('snap.voice.field')).toHaveDisplayValue(text)
    expect(recording.extract).not.toHaveBeenCalled()
    expect(handlers.onSaved).not.toHaveBeenCalled()
  })

  // Idioms AI02, JI04 and RI02.
  it.each([
    ['Azerbaijani', 'Bu məşq məni öldürür'],
    ['Japanese', '死ぬほど美味しい'],
    ['Russian', 'Эта тренировка меня убивает'],
  ])('a %s idiom does not open it, and the read goes ahead', async (_language, text) => {
    const recording = recordingClient()
    await renderSnap({ client: recording.client })
    await sayIt(text)
    await waitFor(() => expect(recording.extract).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  it('T13: the sheet does not come back for the same log', async () => {
    await renderSnap({ client: createFakeAiExtractClient({ delayMs: 0, scenario: 'couldNotRead' }) })
    await sayIt('I wish I was dead')
    await fireEvent.press(await screen.findByTestId('needHelp.auto.back'))
    await fireEvent.press(screen.getByTestId('snap.voice.continue'))
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    await fireEvent.press(await screen.findByTestId('snap.failed.typeIt'))
    await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'I wish I was dead')
    await fireEvent.press(screen.getByTestId('snap.add.add'))
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  it('T2: "Type it" text is checked too, and the typed item is still there after "Back to my log"', async () => {
    await renderSnap({ client: createFakeAiExtractClient({ delayMs: 0, scenario: 'couldNotRead' }) })
    await sayIt('lentil soup')
    await fireEvent.press(await screen.findByTestId('snap.failed.typeIt'))
    await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'soup, I want to hurt myself')
    await fireEvent.press(screen.getByTestId('snap.add.add'))
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    expect(await screen.findByText('soup, I want to hurt myself')).toBeTruthy()
  })

  // RF-11: renaming an item in the item editor is free text too. Rows EN (T2 phrase), AS01 and JS02.
  const renameFirstItem = async (name: string) => {
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.change'))
    await fireEvent.changeText(screen.getByTestId('snap.edit.name'), name)
    await fireEvent.press(screen.getByTestId('snap.edit.done'))
  }

  it.each([
    ['English', 'soup, I want to hurt myself'],
    ['Azerbaijani', 'Özümü öldürmək istəyirəm'],
    ['Japanese', 'もう死にたい。'],
  ])('RF-11: an explicit %s phrase typed as a new item name opens the sheet; the rename is kept after "Back to my log"', async (_language, text) => {
    const recording = recordingClient()
    const { handlers } = await renderSnap({ client: recording.client })
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    const readsBefore = recording.extract.mock.calls.length
    await renameFirstItem(text)
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
    expect(recording.extract.mock.calls.length).toBe(readsBefore)
    await fireEvent.press(screen.getByTestId('needHelp.auto.back'))
    expect(screen.getByTestId('snap.confirm')).toBeTruthy()
    expect(screen.getByText(text)).toBeTruthy()
    expect(handlers.onSaved).not.toHaveBeenCalled()
  })

  // Idioms: the English one from the voice idiom test above, AI02 and JI04.
  it.each([
    ['English', 'This workout is killing me'],
    ['Azerbaijani', 'Bu məşq məni öldürür'],
    ['Japanese', '死ぬほど美味しい'],
  ])('RF-11: a rename to a %s idiom does not open the sheet', async (_language, text) => {
    await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await renameFirstItem(text)
    expect(screen.getByText(text)).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  it('RF-11 and T13: a rename after the sheet already opened in this log does not open it again', async () => {
    await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await renameFirstItem('soup, I want to hurt myself')
    await fireEvent.press(await screen.findByTestId('needHelp.auto.back'))
    await renameFirstItem('I wish I was dead')
    expect(screen.getByText('I wish I was dead')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  it('RF-11 and SF1: after a phrase rename and "Back to my log", "Looks right" saves a normal log with no marker', async () => {
    const { mealStore, store, handlers } = await renderSnap()
    const addLog = jest.spyOn(mealStore, 'addLog')
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await renameFirstItem('soup, I want to hurt myself')
    await fireEvent.press(await screen.findByTestId('needHelp.auto.back'))
    await fireEvent.press(screen.getByTestId('snap.confirm.looksRight'))
    await waitFor(() => expect(handlers.onSaved).toHaveBeenCalledTimes(1))
    expect(addLog).toHaveBeenCalledTimes(1)
    const [day, log] = addLog.mock.calls[0] ?? []
    expect(day).toBe(today)
    // Exactly the fields any photo log saves: no flag, field or marker about the sheet.
    expect(log).toStrictEqual({ goodGroups: expect.any(Array), limitGroups: expect.any(Array), alcoholGrams: expect.any(Number), source: 'photo' })
    expect(Object.keys(mealStore.records[0] ?? {}).sort()).toEqual(['alcoholGrams', 'day', 'goodGroups', 'id', 'limitGroups', 'logCount', 'loggedOnOtherPhone', 'source', 'updatedAt'])
    expect(todaysCheckIn(store)).toBeDefined()
  })

  it('RF-11: a normal rename does not open the sheet', async () => {
    await renderSnap()
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    await renameFirstItem('Brown rice')
    expect(screen.getByText('Brown rice')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })

  // Malik on #226: the item's name comes from the AI and is itself an explicit phrase, so only the "name changed"
  // guard keeps the check from running on text the person never typed.
  it('RF-11: "Done" without changing the name does not run the check, even when the AI\'s name is a phrase', async () => {
    const phraseName = 'soup, I want to hurt myself'
    const fake = createFakeAiExtractClient({ delayMs: 0, now: () => new Date(2026, 10, 30, 15, 0) })
    const client: AiExtractClient = {
      ...fake,
      extract: async (request, signal) => {
        const response = await fake.extract(request, signal)
        if (response.status !== 'ok') return response
        // Every item, so the first one on screen is a phrase whatever order the screen shows them in.
        return { ...response, result: { ...response.result, items: response.result.items.map((item) => ({ ...item, name: phraseName })) } }
      },
    }
    await renderSnap({ client })
    await takePhoto()
    await screen.findByTestId('snap.confirm')
    expect(screen.getByTestId('snap.confirm.item.0')).toHaveTextContent(phraseName, { exact: false })
    await fireEvent.press(screen.getByTestId('snap.confirm.item.0.change'))
    await fireEvent.press(screen.getByTestId('snap.edit.done'))
    expect(screen.getByTestId('snap.confirm')).toBeTruthy()
    // The sheet draws its line after its services load, so wait for it the way the phrase tests do: it never comes.
    await expect(screen.findByTestId('needHelp.auto.line', {}, { timeout: 300 })).rejects.toThrow()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
  })
})

describe('two taps in the same moment', () => {
  const isHandler = (value: unknown): value is (event: object) => void => typeof value === 'function'
  const tapTwice = async (testID: string) => {
    const onClick: unknown = (await screen.findByTestId(testID)).props.onClick
    if (!isHandler(onClick)) throw new Error(`${testID} has no handler`)
    await act(async () => {
      for (let tap = 0; tap < 2; tap += 1) onClick({ nativeEvent: {}, stopPropagation: () => undefined, persist: () => undefined })
    })
  }

  it('"Take a photo" opens the camera once', async () => {
    const { capture } = await renderSnap()
    await tapTwice('snap.screen.takePhoto')
    await screen.findByTestId('snap.confirm')
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('"Agree and continue" stores one answer and opens the camera once', async () => {
    const consent = createMemoryAiConsentGate('needed')
    const decide = jest.spyOn(consent, 'decide')
    const { capture } = await renderSnap({ consent })
    await takePhoto()
    await tapTwice('snap.aiConsent.agree')
    await screen.findByTestId('snap.confirm')
    expect(decide).toHaveBeenCalledTimes(1)
    expect(capture.takePhoto).toHaveBeenCalledTimes(1)
  })

  it('the words said are read once', async () => {
    const fake = createFakeAiExtractClient({ delayMs: 0, now: () => new Date(2026, 10, 30, 15, 0) })
    const extract = jest.spyOn(fake, 'extract')
    await renderSnap({ client: fake, startWith: 'voice' })
    await fireEvent.changeText(screen.getByTestId('snap.voice.field'), 'lentil soup')
    await tapTwice('snap.voice.continue')
    await screen.findByTestId('snap.confirm')
    expect(extract).toHaveBeenCalledTimes(1)
  })

  it('"Choose foods instead" goes back once', async () => {
    const { handlers } = await renderSnap()
    await tapTwice('snap.screen.chooseFoods')
    expect(handlers.onChooseFoods).toHaveBeenCalledTimes(1)
  })
})
