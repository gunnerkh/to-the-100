import { act, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import {
  createCheckInRepository,
  createFocusRepository,
  createOnboardingRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createTobaccoRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  eraseHealthData,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { storeHealthDecision } from './healthConsentTestHarness'
import { addDays } from './checkInAnswers'
import { createCheckInStore } from './checkInStore'
import { CheckInProvider, HomeScreen, OnboardingProvider, QuitPlanProvider, WeeklyReviewProvider } from './components'
import { useCheckIn, useOnboarding, useOptionalWeeklyReview, useReviewDays, useReviewToday, type OnboardingServices } from './hooks'
import { noCheckInSafeguards, noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { emptyAnswers, emptyBaseline, emptyTobacco, parseAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices } from './onboardingTestHarness'
import { createOnboardingStore } from './onboardingStore'
import { createQuitPlanStore } from './quitPlanStore'
import { openTestDatabase } from './sync/testDatabase'
import { lastWeekValue, reviewWeekFor } from './weeklyReview'
import { createWeeklyReviewStore } from './weeklyReviewStore'

// MF-20 and MF-21: "Delete my health information" on a real (sql.js) database, with the app's providers. Before the fix
// the onboarding answers in memory kept scoring (Home showed the deleted areas until a restart) and were written back
// (the tobacco copy and the onboarding focus came back after a restart).

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Monday 30 November 2026, 15:00; onboarding finished on 26 November (screen 8's focus is written in its first 7 days).
const now = new Date(2026, 10, 30, 15, 0)
const today = '2026-11-30'
const safeAreaMetrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

let ids = 0
const newId = () => `id-${(ids += 1)}`

// A smoker with Body and Family from onboarding, sleep on four mornings, and screen 8's focus ("Make it my focus").
const seedDatabase = async (db: SqlDatabase) => {
  const onboarding = createOnboardingRepository(db)
  await onboarding.saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      alcohol: 'noOrRarely',
      reasons: ['family'],
      mainFocus: 'eating',
      focusPillar: 'body',
      focusAction: 'body.halfPlateVegetables',
      tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10, smokeAtHome: false },
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
      rhythm: { ...emptyAnswers.rhythm, reviewDay: 'mon' },
    }),
    completedAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
  })
  await storeHealthDecision(db, { recordedAt: '2026-11-26T10:00:00.000Z' })
  // Last week's review answers (the "Same as last week" source) and this week's review, saved.
  const weeklyAnswers = createWeeklyAnswersRepository(db)
  const thisWeek = reviewWeekFor(today)
  await weeklyAnswers.saveAnswers(addDays(thisWeek.weekStart, -7), { strengthDays: 2, sittingHours: 6 }, { updatedAt: now.toISOString(), newId })
  await weeklyAnswers.saveAnswers(thisWeek.weekStart, { strengthDays: 3 }, { updatedAt: now.toISOString(), newId })
  await weeklyAnswers.markCompleted(thisWeek.weekStart, now.toISOString(), { updatedAt: now.toISOString(), newId })
  const checkIns = createCheckInRepository(db)
  for (const offset of [-3, -2, -1, 0]) {
    await checkIns.saveAnswers(
      addDays(today, offset),
      { sleepStart: new Date(2026, 10, 29 + offset, 23, 0).toISOString(), sleepEnd: new Date(2026, 10, 30 + offset, 7, 0).toISOString() },
      { updatedAt: now.toISOString(), newId },
    )
  }
}

// Stands in for appSync's erase (`eraseLocal`): the erase in one transaction, then the synced tables' listeners, then
// the erase listeners (onboarding answers and consent, the check-in's full reload).
const createEraseBus = (db: SqlDatabase) => {
  const tableListeners = new Set<() => void>()
  const erasedListeners = new Set<() => void>()
  const subscribe = (set: Set<() => void>) => (listener: () => void) => {
    set.add(listener)
    return () => {
      set.delete(listener)
    }
  }
  return {
    onTableChanged: subscribe(tableListeners),
    onHealthErased: subscribe(erasedListeners),
    erase: async () => {
      await eraseHealthData(db, { at: now.toISOString(), serverErasePending: false })
      tableListeners.forEach((listener) => listener())
      erasedListeners.forEach((listener) => listener())
    },
  }
}

const Probe = () => {
  const { answers } = useOnboarding()
  const checkIn = useCheckIn()
  const weekly = useOptionalWeeklyReview()
  const { review } = useReviewToday()
  const { history } = useReviewDays()
  const weekStart = reviewWeekFor(today).weekStart
  const sameAsLastWeek = weekly?.status === 'ready' ? [lastWeekValue(weekly.data.weeks, history, weekStart, 'strengthDays'), lastWeekValue(weekly.data.weeks, history, weekStart, 'sittingHours')] : null
  const pillar = (id: string) =>
    checkIn.score.status === 'ready' && checkIn.score.result.pillars.find((entry) => entry.id === id)?.measured ? 'measured' : 'not'
  return (
    <>
      <Text testID="probe.smokeFree">{checkIn.score.status === 'ready' ? pillar('smokeFree') : 'loading'}</Text>
      <Text testID="probe.body">{checkIn.score.status === 'ready' ? pillar('body') : 'loading'}</Text>
      <Text testID="probe.family">{checkIn.score.status === 'ready' ? pillar('familyFriends') : 'loading'}</Text>
      <Text testID="probe.focus">{weekly?.status === 'ready' ? String(weekly.data.focus.length) : 'loading'}</Text>
      <Text testID="probe.tobacco">{answers.tobacco.status ?? 'none'}</Text>
      <Text testID="probe.sameAsLastWeek">{sameAsLastWeek ? sameAsLastWeek.map(String).join(',') : 'loading'}</Text>
      <Text testID="probe.review">{review ? `${review.completed ? 'saved' : 'due'}:${review.isFirst ? 'first' : 'normal'}` : 'none'}</Text>
      <Text testID="probe.weeks">{weekly?.status === 'ready' ? String(weekly.data.weeks.length) : 'loading'}</Text>
    </>
  )
}

// The app's provider order (app/_layout.tsx), each store on the same database. A new mount is an app restart.
const mount = async (db: SqlDatabase, bus: ReturnType<typeof createEraseBus>) => {
  const services: OnboardingServices = createFakeServices({ now: () => now })
  const checkIns = createCheckInRepository(db)
  const weeklyRepositories = {
    weeklyAnswers: createWeeklyAnswersRepository(db),
    periodicAnswers: createPeriodicAnswersRepository(db),
    healthWeights: createHealthWeightRepository(db),
    focus: createFocusRepository(db),
    state: createWeeklyReviewStateRepository(db),
  }
  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language: 'en' })}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(createOnboardingRepository(db), {
              now: () => now,
              newId,
              region: 'GB',
              language: () => 'en',
              onHealthConsentChanged: bus.onHealthErased,
            })
          }
          services={services}
        >
          <WeeklyReviewProvider openStore={async () => createWeeklyReviewStore(weeklyRepositories, { ...noWeeklyReviewSafeguards, now: () => now, newId, onExternalChange: bus.onTableChanged })}>
            <QuitPlanProvider openStore={async () => createQuitPlanStore(createTobaccoRepository(db), checkIns, { now: () => now, newId, onExternalChange: bus.onTableChanged })}>
              <CheckInProvider
                openStore={async () => createCheckInStore(checkIns, { ...noCheckInSafeguards, now: () => now, newId, onExternalChange: bus.onTableChanged, onHealthErased: bus.onHealthErased })}
              >
                {children}
              </CheckInProvider>
            </QuitPlanProvider>
          </WeeklyReviewProvider>
        </OnboardingProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
  const view = await render(
    <Providers>
      <HomeScreen onOpen={jest.fn()} />
      <Probe />
    </Providers>,
  )
  await screen.findByTestId('home.today')
  await waitFor(() => expect(screen.getByTestId('probe.focus')).not.toHaveTextContent('loading'))
  await waitFor(() => expect(screen.getByTestId('probe.smokeFree')).not.toHaveTextContent('loading'))
  return view
}

const storedAnswers = async (db: SqlDatabase) => parseAnswers((await createOnboardingRepository(db).loadState())?.answers)

describe('after "Delete my health information" (MF-20, MF-21)', () => {
  // RF-120: sql.js compiles its WebAssembly on the first open in each file, so the first test paid for it inside its
  // time limit and timed out under turbo's load. Open one here so every test starts warm.
  beforeAll(async () => {
    await (await openTestDatabase()).close()
  })

  // Halimat's rule (other-screens, "Weekly review after deleting"): the card shows as usual, and the review uses
  // nothing saved before the delete. No "Same as last week · {value}", no saved weeks; no trend exists yet (WeekStep).
  it('the weekly review: the card shows again, with no earlier answers to offer as "Same as last week"', async () => {
    const db = await openTestDatabase()
    await seedDatabase(db)
    const bus = createEraseBus(db)
    await mount(db, bus)
    expect(screen.getByTestId('probe.sameAsLastWeek')).toHaveTextContent('2,6')
    expect(screen.getByTestId('probe.review')).toHaveTextContent(/^saved:/)
    expect(screen.queryByTestId('home.review')).toBeNull()

    await act(async () => bus.erase())

    await waitFor(() => expect(screen.getByTestId('probe.weeks')).toHaveTextContent('0'))
    expect(screen.getByTestId('probe.sameAsLastWeek')).toHaveTextContent('null,null')
    expect(screen.getByTestId('probe.review')).toHaveTextContent(/^due:/)
    expect(screen.getByTestId('home.review')).toBeTruthy()
  })


  it('Home rescores straight away: Smoke-free, Body and Family are no longer measured, and the focus is gone', async () => {
    const db = await openTestDatabase()
    await seedDatabase(db)
    const bus = createEraseBus(db)
    await mount(db, bus)
    // Before: the onboarding answers score, the tobacco copy is stored and screen 8's focus is a real row.
    expect(screen.getByTestId('probe.smokeFree')).toHaveTextContent('measured')
    expect(screen.getByTestId('probe.body')).toHaveTextContent('measured')
    expect(screen.getByTestId('probe.family')).toHaveTextContent('measured')
    expect(screen.getByTestId('probe.focus')).toHaveTextContent('1')
    expect(await createTobaccoRepository(db).load()).not.toBeNull()

    await act(async () => bus.erase())

    await waitFor(() => expect(screen.getByTestId('probe.tobacco')).toHaveTextContent('none'))
    await waitFor(() => expect(screen.getByTestId('probe.smokeFree')).toHaveTextContent('not'))
    expect(screen.getByTestId('probe.body')).toHaveTextContent('not')
    expect(screen.getByTestId('probe.family')).toHaveTextContent('not')
    await waitFor(() => expect(screen.getByTestId('probe.focus')).toHaveTextContent('0'))
    expect(screen.getByTestId('home.focus.choose')).toBeTruthy()
    // Nothing was written back from memory: no new tobacco copy, no onboarding focus row.
    expect(await createTobaccoRepository(db).load()).toBeNull()
    expect(await createFocusRepository(db).listFocus('2020-01-01', '2030-01-01')).toEqual([])
  })

  it('after a restart nothing deleted comes back: no tobacco answer scores, no onboarding focus, no seeded week', async () => {
    const db = await openTestDatabase()
    await seedDatabase(db)
    const bus = createEraseBus(db)
    const first = await mount(db, bus)
    await act(async () => bus.erase())
    await waitFor(() => expect(screen.getByTestId('probe.smokeFree')).toHaveTextContent('not'))
    await first.unmount()

    await mount(db, createEraseBus(db))
    expect(screen.getByTestId('probe.smokeFree')).toHaveTextContent('not')
    expect(screen.getByTestId('probe.body')).toHaveTextContent('not')
    expect(screen.getByTestId('probe.focus')).toHaveTextContent('0')
    expect(screen.getByTestId('home.focus.choose')).toBeTruthy()
    expect(await createTobaccoRepository(db).load()).toBeNull()
    const answers = await storedAnswers(db)
    expect(answers).toMatchObject({ mainFocus: null, focusPillar: null, focusAction: null, reasons: [], alcohol: null })
    expect(answers.tobacco.status).toBeNull()
    expect(answers.baseline).toEqual(emptyBaseline)
    expect(answers.profile).toMatchObject({ birthYear: 1965, sex: 'male', heightCm: 175, weightKg: null, wheelchair: null, hideWeight: false })
    expect(await createWeeklyAnswersRepository(db).listWeeks('2020-01-01', '2030-01-01')).toEqual([])
    expect(await createFocusRepository(db).listFocus('2020-01-01', '2030-01-01')).toEqual([])
  })
})
