import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import {
  createFocusRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { openOnboardingRepository } from './healthConsent'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import { createHealthConsentChanges } from './healthConsentChanges'
import { addDays } from './checkInAnswers'
import { checkInRecord, createMemoryCheckInStore } from './checkInTestHarness'
import { CheckInProvider, HealthConsentScreen, HomeScreen, OnboardingProvider, PrivacySection, WeeklyReviewProvider } from './components'
import { healthConsentPurpose } from './consts'
import { noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { emptyAnswers, emptyBaseline, emptyTobacco, serializeAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFakeServices } from './onboardingTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { createWeeklyReviewStore } from './weeklyReviewStore'

// The promise in Me's "Turn off use of your health information?" dialog (Dr. Fatima's consent ruling, 30 Nov 2026,
// section 3): "Your score, area levels and weekly review will turn off." Home and Me run together here on one phone
// database, with the app's real gate (createAiConsentGate over openOnboardingRepository), as in the app, where
// both read the same `consents` table.
//
// A4 (Android run 2, 1 Dec 2026): Home reads the health decision from the onboarding provider, which loads it once.
// Me's "Turn off" writes the table through the gate and never tells the provider, so Home keeps the score, areas,
// focus and review card until a restart. Fixed in #97: the gate's withdraw path now reloads the provider, and the
// A4 case below guards it.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

// Sunday 29 November 2026, 15:00: a review day (default review day Sunday); onboarding finished on 20 November.
const now = new Date(2026, 10, 29, 15, 0)
const today = '2026-11-29'

// Tobacco, alcohol, body and family from onboarding (4 areas), sleep confirmed on 4 mornings and food on 3 days:
// 6 areas, so Home shows a number.
const onboardingAnswers = {
  ...emptyAnswers,
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}
const sleepNight = (offset: number) => ({
  sleepStart: new Date(2026, 10, 28 + offset, 23, 0).toISOString(),
  sleepEnd: new Date(2026, 10, 29 + offset, 7, 0).toISOString(),
})
const foodAnswers = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }
const sixAreaRecords = () =>
  [-3, -2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), { ...sleepNight(offset), ...(offset >= -2 ? foodAnswers : {}) }))

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

type Phone = {
  db: SqlDatabase
  gate: AiConsentGate
  // Home and Me → Privacy and data on one screen; `reloadKey` stands in for Me coming back into view.
  renderHomeAndMe: () => Promise<void>
  // An app restart: everything unmounts, the same database is opened again.
  restart: () => Promise<void>
  renderHealthConsentFromMe: (onDone: () => void) => Promise<void>
}

// A user who finished onboarding, gave the health-data consent and turned AI reading on, on one sql.js database.
const setUpPhone = async (): Promise<Phone> => {
  const db = await openTestDatabase()
  const repository = openOnboardingRepository(db)
  await repository.saveState({
    currentStep: 'save',
    answers: serializeAnswers(onboardingAnswers),
    completedAt: new Date(2026, 10, 20, 10, 0).toISOString(),
    updatedAt: 't',
  })
  const services = createFakeServices({ now: () => now })
  let ids = 0
  const newId = () => `id-${(ids += 1)}`
  // One signal shared by the gate and the onboarding store, as the app wires it (onboardingServices.ts).
  const changes = createHealthConsentChanges()
  const gate = createAiConsentGate({
    openConsents: async () => repository,
    openSync: async () => null,
    newId,
    now: () => now,
    region: services.region,
    onHealthConsentChanged: changes.notify,
  })
  await gate.answerHealth({ granted: true, market: 'uk', language: 'en' })
  await gate.decide(true, 'en')

  const checkInStore = createMemoryCheckInStore(sixAreaRecords())
  const weeklyStore = createWeeklyReviewStore(
    {
      weeklyAnswers: createWeeklyAnswersRepository(db),
      periodicAnswers: createPeriodicAnswersRepository(db),
      healthWeights: createHealthWeightRepository(db),
      focus: createFocusRepository(db),
      state: createWeeklyReviewStateRepository(db),
    },
    { ...noWeeklyReviewSafeguards, now: () => now, newId },
  )
  const i18n = createI18n({ language: 'en' })

  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(repository, {
              now: () => now,
              newId,
              region: services.region,
              language: () => 'en',
              onHealthConsentChanged: changes.subscribe,
            })
          }
          services={services}
        >
          <WeeklyReviewProvider openStore={async () => weeklyStore}>
            <CheckInProvider openStore={async () => checkInStore}>{children}</CheckInProvider>
          </WeeklyReviewProvider>
        </OnboardingProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )

  let unmount: (() => Promise<void> | void) | null = null
  const renderHomeAndMe = async () => {
    const view = await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
        <PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={jest.fn()} reloadKey={0} exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />
      </Providers>,
    )
    unmount = view.unmount
    await screen.findByTestId('home.today')
    await screen.findByTestId('me.privacy.healthData')
  }

  return {
    db,
    gate,
    renderHomeAndMe,
    restart: async () => {
      await act(async () => {
        await unmount?.()
      })
      await renderHomeAndMe()
    },
    renderHealthConsentFromMe: async (onDone) => {
      await act(async () => {
        await unmount?.()
      })
      const view = await render(
        <Providers>
          <HealthConsentScreen gate={gate} onDone={onDone} onAgreed={onDone} />
        </Providers>,
      )
      unmount = view.unmount
    },
  }
}

const turnHealthOffInMe = async () => {
  await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
  expect(await screen.findByTestId('me.healthOff.body')).toHaveTextContent(
    "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from Apple Health. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.",
  )
  await fireEvent.press(screen.getByTestId('me.healthOff.confirm'))
  expect(await screen.findByTestId('me.privacy.healthData.off')).toBeTruthy()
}

const expectHomeOff = () => {
  expect(screen.getByTestId('home.score.state.off')).toBeTruthy()
  expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
  expect(screen.queryByTestId('home.areas')).toBeNull()
  expect(screen.queryByTestId('home.focus')).toBeNull()
  expect(screen.queryByTestId('home.review')).toBeNull()
  // Today stays (H1).
  expect(screen.getByTestId('home.today')).toBeTruthy()
}

describe('the health-off promise: "Your score, area levels and weekly review will turn off."', () => {
  it('before: Home shows the number, the areas, the focus card and the review card; both Me rows are On', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    expect(await screen.findByTestId('home.score.state.number')).toBeTruthy()
    expect(screen.getByTestId('home.areas')).toBeTruthy()
    expect(screen.getByTestId('home.focus')).toBeTruthy()
    expect(await screen.findByTestId('home.review')).toBeTruthy()
    expect(screen.getByTestId('me.privacy.healthData.on')).toBeTruthy()
    expect(screen.getByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })

  it('"Turn off" stores health "no" and AI "no" in the consents table; both rows show Off', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    await screen.findByTestId('home.score.state.number')
    await turnHealthOffInMe()
    expect(await screen.findByTestId('me.privacy.aiReading.off')).toBeTruthy()
    expect(await phone.gate.hasHealthConsent()).toBe(false)
    expect(await phone.gate.status()).toBe('needed')
    const rows = await phone.db.getAll<{ purpose: string; granted: number }>(
      'SELECT purpose, granted FROM consents ORDER BY recorded_at, rowid',
    )
    expect(rows.slice(-2).map((row) => [row.purpose, Number(row.granted)])).toEqual(
      expect.arrayContaining([
        [healthConsentPurpose, 0],
        ['aiLogging', 0],
      ]),
    )
  })

  // A4: fixed in #97 (the gate's withdraw path reloads the onboarding provider).
  it('A4: right after "Turn off", without a restart, Home shows the score off and no areas, focus or review card', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    await screen.findByTestId('home.score.state.number')
    await screen.findByTestId('home.review')
    await turnHealthOffInMe()
    await waitFor(() => expect(screen.getByTestId('home.score.state.off')).toBeTruthy())
    expectHomeOff()
  })

  it('after a restart, Home shows the score off and no areas, focus or review card', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    await screen.findByTestId('home.score.state.number')
    await turnHealthOffInMe()
    await phone.restart()
    expect(await screen.findByTestId('home.score.state.off')).toBeTruthy()
    expectHomeOff()
  })

  // A5 (Malik, 1 Dec 2026, found from the code): score display rules H1 and Dr. Fatima's F6 hide Today's Sleep and
  // Steps rows when the health consent is off ("no health values on Home without this consent"), and her health-off
  // device checks list it. Fixed: useHomeView gives Today no Sleep or Steps row without the health consent.
  it('A5: after "Turn off", Today hides the Sleep and Steps rows and keeps the check-in row', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    await screen.findByTestId('home.score.state.number')
    expect(screen.getByTestId('home.today.sleepRow')).toBeTruthy()
    await turnHealthOffInMe()
    await waitFor(() => expect(screen.getByTestId('home.score.state.off')).toBeTruthy())
    expect(screen.getByTestId('home.today.checkInRow')).toBeTruthy()
    expect(screen.queryByTestId('home.today.sleepRow')).toBeNull()
    expect(screen.queryByTestId('home.today.stepsRow')).toBeNull()
  })

  // Decision 51 (founder, 1 Dec 2026): turning health off keeps what was saved; deleting it comes with F15.
  it('decision 51: turning health off keeps the saved data, so turning it back on shows the same score', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    const before = (await screen.findByTestId('home.score.number', { includeHiddenElements: true })).props.children
    await turnHealthOffInMe()
    const onDone = jest.fn()
    await phone.renderHealthConsentFromMe(onDone)
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    await phone.restart()
    expect((await screen.findByTestId('home.score.number', { includeHiddenElements: true })).props.children).toEqual(before)
  })

  it('turning health back on from Me never turns AI reading back on', async () => {
    const phone = await setUpPhone()
    await phone.renderHomeAndMe()
    await turnHealthOffInMe()
    const onDone = jest.fn()
    await phone.renderHealthConsentFromMe(onDone)
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(await phone.gate.hasHealthConsent()).toBe(true)
    expect(await phone.gate.status()).toBe('needed')
    await phone.restart()
    expect(await screen.findByTestId('me.privacy.healthData.on')).toBeTruthy()
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeTruthy()
    // The score is back after a restart (health on), AI reading stays off.
    expect(await screen.findByTestId('home.score.state.number')).toBeTruthy()
  })
})
